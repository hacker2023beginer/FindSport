package by.findsport.web;

import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.repository.RegionRepository;
import by.findsport.repository.SportRepository;
import by.findsport.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;

/**
 * Рекомендации (ТЗ п. 4.8.1–4.8.2): персонализация только при наличии согласия.
 */
class RecommendationApiIntegrationTests extends CardApiTestSupport {

    @Autowired
    UserRepository users;
    @Autowired
    RegionRepository regions;
    @Autowired
    SportRepository sports;

    @Test
    void guestReceivesGeneralRecommendations() throws Exception {
        publish(eventJson("Открытая тренировка", "+375291234567", "org@example.by"));

        mvc.perform(get("/api/v1/recommendations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void personalizationRequiresConsent() throws Exception {
        publish(eventJson("Открытая тренировка", "+375291234567", "org@example.by"));

        // Согласия нет — подборка общая
        mvc.perform(get("/api/v1/recommendations").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)));

        // Согласие дано и выбран вид спорта — подборка учитывает интересы
        mvc.perform(put("/api/v1/account/settings").with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"emailNotifications\":true,\"personalizationConsent\":true}"))
                .andExpect(status().isOk());
        mvc.perform(put("/api/v1/account/profile").with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Иван\",\"phone\":null,\"regionId\":null,\"sportIds\":["
                                + football.getId() + "],\"preferredLanguage\":\"RU\"}"))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/recommendations").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", not(hasSize(0))));
    }

    @Test
    void recommendationAlwaysPointsToEvent() throws Exception {
        publish(eventJson("Открытая тренировка", "+375291234567", "org@example.by"));

        mvc.perform(get("/api/v1/recommendations"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").isNumber())
                .andExpect(jsonPath("$[0].title").value("Открытая тренировка"))
                .andExpect(jsonPath("$[0].startsAt").isNotEmpty());
    }
}
