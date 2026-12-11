package by.findsport.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.domain.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Административная панель: показатели, реестры, экспорт, настройки и МФА (ТЗ п. 4.5.6, 4.5.8, 4.13.3).
 */
class AdminApiIntegrationTests extends CardApiTestSupport {

    private static final String ADMIN = "admin-panel@example.by";

    @Test
    void dashboardShowsCountersForAdministrator() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        long eventId = publish(eventJson("Турнир для админки", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offerId\":" + firstOfferId(eventId)
                                + ",\"contactName\":\"Иван Иванов\",\"contactPhone\":\"+375291234567\"}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/admin/dashboard").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events").value(1))
                .andExpect(jsonPath("$.publishedEvents").value(1))
                .andExpect(jsonPath("$.bookings").value(1))
                .andExpect(jsonPath("$['settings']['catalog.page_size']").isNotEmpty());
    }

    @Test
    void dashboardIsNotAvailableToRegularUser() throws Exception {
        mvc.perform(get("/api/v1/admin/dashboard").with(as(USER)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/admin/dashboard"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void exportsReturnCsv() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        long eventId = publish(eventJson("Турнир для выгрузки", "+375291234567", "org@example.by"));

        mvc.perform(get("/api/v1/admin/exports/events.csv").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                // Метка порядка байтов UTF-8: без нее Excel открывает выгрузку в неверной кодировке.
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("﻿")))
                .andExpect(content().string(containsString("Турнир для выгрузки")));

        mvc.perform(get("/api/v1/admin/exports/bookings.csv").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("eventId")));
    }

    @Test
    void settingsAreUpdated() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);

        mvc.perform(put("/api/v1/admin/settings").with(as(ADMIN))
                        .param("key", "catalog.page_size").param("value", "30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$['catalog.page_size']").value("30"));

        mvc.perform(get("/api/v1/admin/settings").with(as(ADMIN)))
                .andExpect(jsonPath("$['catalog.page_size']").value("30"));
    }

    @Test
    void multiFactorAuthenticationIsEnabledAndCheckedOnLogin() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        String code = new by.findsport.service.TotpService().code(
                new by.findsport.service.TotpService().generateSecret(), java.time.Instant.now());

        mvc.perform(get("/api/v1/admin/mfa").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));

        String secret = mvc.perform(post("/api/v1/admin/mfa/setup").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String value = json.readTree(secret).get("secret").asText();

        // Неверный код включение не подтверждает
        mvc.perform(post("/api/v1/admin/mfa/confirm").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"000000\"}"))
                .andExpect(status().isForbidden());

        String valid = new by.findsport.service.TotpService().code(value, java.time.Instant.now());
        mvc.perform(post("/api/v1/admin/mfa/confirm").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + valid + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true));

        // Вход без кода отклоняется, с кодом — выполняется
        mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.reason").value("MFA_REQUIRED"));

        String fresh = new by.findsport.service.TotpService().code(value, java.time.Instant.now());
        mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD
                                + "\",\"mfaCode\":\"" + fresh + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));

        mvc.perform(get("/api/v1/admin/mfa").with(as(ADMIN)))
                .andExpect(jsonPath("$.enabled").value(true));
    }

    @Test
    void healthEndpointIsAvailableToGuest() throws Exception {
        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(not(containsString("DOWN"))));
    }

    private long firstOfferId(long eventId) throws Exception {
        String response = mvc.perform(get("/api/v1/events/{id}", eventId))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("offers").get(0).get("id").asLong();
    }
}
