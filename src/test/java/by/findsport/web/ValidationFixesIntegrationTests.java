package by.findsport.web;

import static org.hamcrest.Matchers.hasItem;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Проверки исправленных дефектов: обязательное имя при регистрации, населенный пункт только из
 * справочника РБ, запрет публикации контакта без него, координаты только на территории Беларуси.
 */
class ValidationFixesIntegrationTests extends CardApiTestSupport {

    /** п. 4.2.2: имя/название при регистрации обязательно для пользователя и поставщика. */
    @Test
    void registrationRequiresDisplayName() throws Exception {
        String body = """
                {"email":"noname@example.by","password":"Secret-123","accountType":"USER",
                 "termsAccepted":true,"privacyPolicyAccepted":true}""";
        mvc.perform(post("/api/v1/auth/register").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].field", hasItem("displayName")));

        String forProvider = """
                {"email":"noname-provider@example.by","password":"Secret-123","displayName":"   ",
                 "accountType":"PROVIDER","termsAccepted":true,"privacyPolicyAccepted":true}""";
        mvc.perform(post("/api/v1/auth/register").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON).content(forProvider))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].field", hasItem("displayName")));
    }

    /** п. 4.2.6, 4.4.6: населенный пункт только из справочника Беларуси. */
    @Test
    void unknownLocalityIsRejectedForProfileAndEvent() throws Exception {
        String profile = """
                {"type":"ORGANIZATION","name":{"ru":"Клуб"},"description":{"ru":"Описание"},
                 "sportIds":[%d],"regionId":%d,"workingHours":{"ru":"Пн–Пт 9:00–18:00"},
                 "address":{"locality":"Мухосранск","street":"ул. Спортивная","building":"1"},
                 "contactEmail":"club@example.by"}""".formatted(football.getId(), minsk.getId());
        mvc.perform(post("/api/v1/provider/profiles").with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].field").value("address.locality"));

        String event = eventJson("Турнир", "+375291234567", "org@example.by")
                .replace("\"locality\":\"Минск\"", "\"locality\":\"Мухосранск\"");
        mvc.perform(post("/api/v1/provider/events").with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content(event))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[0].field").value("address.locality"));
    }

    /** п. 4.2.6: нельзя включить показ телефона, если телефон не указан. */
    @Test
    void publicPhoneRequiresPhone() throws Exception {
        String profile = """
                {"type":"ORGANIZATION","name":{"ru":"Клуб"},"description":{"ru":"Описание"},
                 "sportIds":[%d],"regionId":%d,"workingHours":{"ru":"Пн–Пт 9:00–18:00"},
                 "serviceArea":{"ru":"Минск"},"contactEmail":"club@example.by","phonePublic":true}"""
                .formatted(football.getId(), minsk.getId());
        mvc.perform(post("/api/v1/provider/profiles").with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content(profile))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].field", hasItem("phonePublicAllowed")));

        String withPhone = profile.replace("\"contactEmail\"", "\"contactPhone\":\"+375291234567\",\"contactEmail\"");
        mvc.perform(post("/api/v1/provider/profiles").with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content(withPhone))
                .andExpect(status().isCreated());
    }

    /** п. 4.7.10: точка за пределами Беларуси не принимается (Вильнюс в грубом прямоугольнике, но не в стране). */
    @Test
    void coordinatesOutsideBelarusAreRejected() throws Exception {
        String event = eventJson("Турнир за границей", "+375291234567", "org@example.by")
                .replaceFirst("\\{", "{\"latitude\":54.6872,\"longitude\":25.2797,");
        mvc.perform(post("/api/v1/provider/events").with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content(event))
                .andExpect(status().isUnprocessableEntity())
                .andExpect(jsonPath("$.errors[*].field", hasItem("coordinatesInsideBelarus")));
    }
}
