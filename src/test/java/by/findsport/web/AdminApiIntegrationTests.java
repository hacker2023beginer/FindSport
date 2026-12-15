package by.findsport.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.hamcrest.Matchers.startsWith;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.domain.UserRole;
import by.findsport.service.TotpService;
import java.time.Instant;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Административная панель: показатели, графики, безопасный CSV-экспорт, настройки, справочники и MFA.
 */
class AdminApiIntegrationTests extends CardApiTestSupport {

    private static final String ADMIN = "admin-panel@example.by";

    @Test
    void dashboardShowsCountersAndChartsForAdministrator() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        long eventId = publish(eventJson("Турнир для админки", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offerId\":" + firstOfferId(eventId)
                                + ",\"contactName\":\"Иван Иванов\",\"contactPhone\":\"+375291234567\"}"))
                .andExpect(status().isCreated());

        mvc.perform(get("/api/v1/admin/dashboard").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.events").value(1))
                .andExpect(jsonPath("$.publishedEvents").value(1))
                .andExpect(jsonPath("$.bookings").value(1))
                .andExpect(jsonPath("$.eventsBySport[0].count").value(1))
                .andExpect(jsonPath("$.eventsByRegion[0].count").value(1))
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
    void exportsReturnNonEmptyCsvAndNeutralizeFormulaInjection() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        long eventId = publish(eventJson("=CMD() Турнир для выгрузки", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"offerId\":" + firstOfferId(eventId)
                                + ",\"contactName\":\"+SUM(A1:A2)\",\"contactPhone\":\"+375291234567\"}"))
                .andExpect(status().isCreated());

        mvc.perform(get("/api/v1/admin/exports/events.csv").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(content().contentTypeCompatibleWith("text/csv"))
                .andExpect(content().string(startsWith("\uFEFF")))
                .andExpect(content().string(containsString("'=CMD() Турнир для выгрузки")));

        mvc.perform(get("/api/v1/admin/exports/bookings.csv").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(content().string(containsString("eventId")))
                .andExpect(content().string(containsString("'=CMD() Турнир для выгрузки")));
    }

    @Test
    void settingsAreUpdatedAndApplyToRuntimeBehavior() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);

        mvc.perform(put("/api/v1/admin/settings").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"key\":\"catalog.page_size\",\"value\":\"30\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$['catalog.page_size']").value("30"));

        mvc.perform(put("/api/v1/admin/settings/batch").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"review.auto_publish\":\"true\",\"maintenance.enabled\":\"true\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$['review.auto_publish']").value("true"))
                .andExpect(jsonPath("$['maintenance.enabled']").value("true"));

        // Баннер обслуживания виден публично
        mvc.perform(get("/api/v1/system/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.maintenanceMode").value(true));

        // Автопубликация отзывов реально работает без премодерации
        long eventId = publish(eventJson("Турнир авто-отзывы", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"body\":\"Мгновенный отзыв\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));
    }

    @Test
    void dictionariesCrudWorksForSportsAndLocalities() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);

        String sportResp = mvc.perform(post("/api/v1/admin/sports").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"curling\",\"name\":{\"ru\":\"Кёрлинг\",\"en\":\"Curling\"}}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.code").value("curling"))
                .andReturn().getResponse().getContentAsString();
        long sportId = idOf(sportResp);

        mvc.perform(put("/api/v1/admin/sports/{id}", sportId).with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"code\":\"curling\",\"name\":{\"ru\":\"Кёрлинг (обн.)\",\"en\":\"Curling\"}}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name.ru").value("Кёрлинг (обн.)"));

        mvc.perform(delete("/api/v1/admin/sports/{id}", sportId).with(as(ADMIN)))
                .andExpect(status().isNoContent());

        String locResp = mvc.perform(post("/api/v1/admin/localities").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"nameRu\":\"Тестовый город\",\"nameEn\":\"Test City\",\"regionCode\":\"MINSK\","
                                + "\"latitude\":53.9100,\"longitude\":27.5600}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.nameRu").value("Тестовый город"))
                .andReturn().getResponse().getContentAsString();
        long locId = idOf(locResp);

        mvc.perform(delete("/api/v1/admin/localities/{id}", locId).with(as(ADMIN)))
                .andExpect(status().isNoContent());
    }

    @Test
    void multiFactorAuthenticationSupportsQrRecoveryCodesReplayDefenseAndSecureDisable() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        TotpService totp = new TotpService();

        mvc.perform(get("/api/v1/account/mfa").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));

        String setupJson = mvc.perform(post("/api/v1/account/mfa/setup").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.qrDataUri").value(startsWith("data:image/png;base64,")))
                .andReturn().getResponse().getContentAsString();
        String secret = json.readTree(setupJson).get("secret").asText();

        // Неверный код включение не подтверждает
        mvc.perform(post("/api/v1/account/mfa/confirm").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"000000\"}"))
                .andExpect(status().isUnprocessableEntity());

        // Подтверждение выдает 8 резервных кодов
        String confirmCode = totp.code(secret, Instant.now());
        String confirmResp = mvc.perform(post("/api/v1/account/mfa/confirm").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"" + confirmCode + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(true))
                .andExpect(jsonPath("$.recoveryCodes.length()").value(8))
                .andReturn().getResponse().getContentAsString();
        String firstRecovery = json.readTree(confirmResp).get("recoveryCodes").get(0).asText();

        // Вход без кода отклоняется
        mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.reason").value("MFA_REQUIRED"));

        // Повторное использование только что подтвержденного TOTP-кода отклоняется (replay protection)
        mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD
                                + "\",\"mfaCode\":\"" + confirmCode + "\"}"))
                .andExpect(status().isUnauthorized());

        // Вход по одноразовому резервному коду проходит, но повторно тот же код не принимается
        mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD
                                + "\",\"mfaCode\":\"" + firstRecovery + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));

        mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ADMIN + "\",\"password\":\"" + PASSWORD
                                + "\",\"mfaCode\":\"" + firstRecovery + "\"}"))
                .andExpect(status().isUnauthorized());

        // Отключение MFA требует пароль или TOTP-код
        mvc.perform(delete("/api/v1/account/mfa").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"Wrong-pass1\"}"))
                .andExpect(status().isUnprocessableEntity());

        mvc.perform(delete("/api/v1/account/mfa").with(as(ADMIN))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"currentPassword\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.enabled").value(false));
    }

    @Test
    void healthEndpointIsAvailableToGuestAndPrometheusIsAdminOnly() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        mvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value(not(containsString("DOWN"))));
        mvc.perform(get("/actuator/prometheus"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void adminListsWorkWithoutOptionalFiltersOnPostgres() throws Exception {
        createUser(ADMIN, UserRole.ADMIN);
        mvc.perform(get("/api/v1/admin/users").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
        mvc.perform(get("/api/v1/admin/bookings").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
        mvc.perform(get("/api/v1/admin/reviews").with(as(ADMIN)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").isArray());
    }

    private long firstOfferId(long eventId) throws Exception {
        String response = mvc.perform(get("/api/v1/events/{id}", eventId))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("offers").get(0).get("id").asLong();
    }
}
