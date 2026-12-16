package by.findsport.web;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.domain.User;
import by.findsport.domain.UserRole;
import jakarta.servlet.http.Cookie;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MvcResult;

/**
 * Конкурентная запись на последнее место, немедленный отзыв JDBC-сессий, защита каталога от коллизий ID,
 * архивирование поставщика и поиск с нормализацией «ё/е» и bbox на карте.
 */
class ConcurrencyAndSecurityIntegrationTests extends CardApiTestSupport {

    @Test
    void tenConcurrentThreadsBookingLastSeatAllowStrictlyOneSuccess() throws Exception {
        long eventId = publish(eventJson("Финальный старт на 1 место", "+375291234567", "org@example.by")
                .replace("\"participantLimit\":20", "\"participantLimit\":1"));
        String eventJsonResp = mvc.perform(get("/api/v1/events/{id}", eventId))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        long offerId = json.readTree(eventJsonResp).get("offers").get(0).get("id").asLong();

        int threads = 10;
        List<String> emails = new ArrayList<>();
        for (int i = 0; i < threads; i++) {
            String email = "racer-" + i + "@example.by";
            createUser(email, UserRole.USER);
            emails.add(email);
        }

        CountDownLatch ready = new CountDownLatch(threads);
        CountDownLatch startGate = new CountDownLatch(1);
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        try {
            List<Future<Integer>> futures = new ArrayList<>();
            for (int i = 0; i < threads; i++) {
                String email = emails.get(i);
                int idx = i;
                Callable<Integer> task = () -> {
                    ready.countDown();
                    startGate.await(5, TimeUnit.SECONDS);
                    String body = "{\"offerId\":" + offerId
                            + ",\"contactName\":\"Racer " + idx
                            + "\",\"contactPhone\":\"+375291234567\"}";
                    return mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(email))
                                    .contentType(MediaType.APPLICATION_JSON).content(body))
                            .andReturn().getResponse().getStatus();
                };
                futures.add(pool.submit(task));
            }
            assertThat(ready.await(5, TimeUnit.SECONDS)).isTrue();
            startGate.countDown();

            List<Integer> statuses = new ArrayList<>();
            for (Future<Integer> f : futures) {
                statuses.add(f.get(15, TimeUnit.SECONDS));
            }
            long createdCount = statuses.stream().filter(s -> s == 201).count();
            long conflictCount = statuses.stream().filter(s -> s == 409).count();
            assertThat(createdCount).isEqualTo(1);
            assertThat(conflictCount).isEqualTo(threads - 1);
        } finally {
            pool.shutdownNow();
        }
    }

    @Test
    void adminBlockingOrChangingRoleImmediatelyRevokesJdbcSessions() throws Exception {
        createUser("sec-admin@example.by", UserRole.ADMIN);
        User victim = createUser("sec-victim@example.by", UserRole.USER);

        MvcResult loginResult = mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sec-victim@example.by\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        Cookie victimCookie = Arrays.stream(loginResult.getResponse().getCookies())
                .filter(c -> c.getName().equals("JSESSIONID") || c.getName().equals("SESSION"))
                .reduce((previous, next) -> next)
                .orElseThrow();

        // Сессия активна до блокировки
        mvc.perform(get("/api/v1/account/profile").cookie(victimCookie))
                .andExpect(status().isOk());

        // Администратор блокирует пользователя — JDBC-сессия отзывается мгновенно
        mvc.perform(post("/api/v1/admin/users/{id}/block", victim.getId()).with(as("sec-admin@example.by")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.blocked").value(true));

        mvc.perform(get("/api/v1/account/profile").cookie(victimCookie))
                .andExpect(status().isUnauthorized());

        // Разблокировка, повторный вход, затем смена роли тоже отзывает старую сессию
        mvc.perform(post("/api/v1/admin/users/{id}/unblock", victim.getId()).with(as("sec-admin@example.by")))
                .andExpect(status().isOk());
        MvcResult reLogin = mvc.perform(post("/api/v1/auth/login").with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"sec-victim@example.by\",\"password\":\"" + PASSWORD + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        Cookie secondCookie = Arrays.stream(reLogin.getResponse().getCookies())
                .filter(c -> c.getName().equals("JSESSIONID") || c.getName().equals("SESSION"))
                .reduce((previous, next) -> next)
                .orElseThrow();

        mvc.perform(put("/api/v1/admin/users/{id}/role", victim.getId()).with(as("sec-admin@example.by"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"role\":\"PROVIDER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("PROVIDER"));

        mvc.perform(get("/api/v1/account/profile").cookie(secondCookie))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void archivingProviderHidesItsEventsAndSportFacetCountsEventAndProviderSeparately() throws Exception {
        // ID провайдера = 1 и ID первого события = 1 — проверяем отсутствие коллизии в countBySport
        long eventId = publish(eventJson("Могилёвский кубок", "+375291234567", "org@example.by"));
        assertThat(eventId).isEqualTo(provider.getId());

        // Оба объекта (Provider #1 и Event #1) имеют вид спорта football -> count должен быть 2, а не 1!
        mvc.perform(get("/api/v1/catalog"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.countsBySport['" + football.getId() + "']").value(2));

        // Поиск с «е» находит «Могилёвский кубок» с «ё»
        mvc.perform(get("/api/v1/catalog").param("q", "Могилевский"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Могилёвский кубок"));

        // Фильтрация карты по bbox (Минск внутри, Брест снаружи)
        mvc.perform(get("/api/v1/catalog/map")
                        .param("minLat", "53.5").param("maxLat", "54.2")
                        .param("minLon", "27.0").param("maxLon", "28.0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1));
        mvc.perform(get("/api/v1/catalog/map")
                        .param("minLat", "51.8").param("maxLat", "52.3")
                        .param("minLon", "23.4").param("maxLon", "24.2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        // Архивирование поставщика скрывает его мероприятия из публичного каталога и карты
        mvc.perform(post("/api/v1/provider/profiles/{id}/archive", provider.getId()).with(as(PROVIDER)))
                .andExpect(status().isOk());

        mvc.perform(get("/api/v1/catalog"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/v1/catalog/map"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }
}
