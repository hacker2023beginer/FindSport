package by.findsport.web;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.domain.UserRole;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Заявки, избранное и уведомления на реальном PostgreSQL (ТЗ п. 4.2.5, 4.2.9–4.2.11,
 * 4.6.6–4.6.7, 4.9.6–4.9.9).
 */
class BookingApiIntegrationTests extends CardApiTestSupport {

    private static final String SECOND_USER = "second-user@example.by";

    @Test
    void userSubmitsBookingAndSeesItInHistory() throws Exception {
        long eventId = publish(eventJson("Открытый забег", "+375291234567", "org@example.by"));
        long offerId = firstOfferId(eventId);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", "ivan@example.by")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("SUBMITTED"))
                .andExpect(jsonPath("$.statusLabel").value("Отправлена"))
                .andExpect(jsonPath("$.eventTitle").value("Открытый забег"))
                .andExpect(jsonPath("$.contactName").value("Иван Иванов"))
                .andExpect(jsonPath("$.cancelable").value(true));

        mvc.perform(get("/api/v1/account/bookings").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].eventTitle").value("Открытый забег"));
    }

    @Test
    void repeatedBookingIsRejected() throws Exception {
        long eventId = publish(eventJson("Открытый забег", "+375291234567", "org@example.by"));
        long offerId = firstOfferId(eventId);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                .contentType(MediaType.APPLICATION_JSON)
                .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isCreated());

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("уже подана")));
    }

    @Test
    void bookingIsClosedWhenLimitIsReachedAndSeatIsFreedAfterCancel() throws Exception {
        long eventId = publish(eventJson("Турнир на одно место", "+375291234567", "org@example.by")
                .replace("\"participantLimit\":20", "\"participantLimit\":1"));
        long offerId = firstOfferId(eventId);
        createUser(SECOND_USER, UserRole.USER);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Первый участник", "+375291234567", null)))
                .andExpect(status().isCreated());

        // Второй участник не попадает на последнее место (п. 4.9.7)
        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(SECOND_USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Второй участник", "+375291234567", null)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("Свободных мест не осталось")));

        // Отмена освобождает место — заявку можно подать снова (п. 4.2.5)
        long bookingId = ownBookingId();
        mvc.perform(post("/api/v1/account/bookings/{id}/cancel", bookingId).with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED_BY_USER"));

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(SECOND_USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Второй участник", "+375291234567", null)))
                .andExpect(status().isCreated());
    }

    @Test
    void bookingIsClosedWhenRegistrationDeadlinePassed() throws Exception {
        OffsetDateTime past = OffsetDateTime.now(ZoneId.of("Europe/Minsk")).minusDays(1).withNano(0);
        long eventId = publish(eventJson("Забег с прошедшим сроком", "+375291234567", "org@example.by")
                .replace("\"participantLimit\":20",
                        "\"participantLimit\":20,\"registrationDeadline\":\"" + past + "\""));
        long offerId = firstOfferId(eventId);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value(containsString("Срок окончания регистрации")));
    }

    @Test
    void providerConfirmsAndRejectsBookings() throws Exception {
        long eventId = publish(eventJson("Турнир с заявками", "+375291234567", "org@example.by"));
        long offerId = firstOfferId(eventId);
        createUser(SECOND_USER, UserRole.USER);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isCreated());
        long bookingId = ownBookingId();

        mvc.perform(get("/api/v1/provider/bookings").with(as(PROVIDER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].contactName").value("Иван Иванов"));

        mvc.perform(post("/api/v1/provider/bookings/{id}/confirm", bookingId).with(as(PROVIDER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CONFIRMED"))
                .andExpect(jsonPath("$.statusLabel").value("Подтверждена"));

        // Уведомление о подтверждении пришло пользователю (п. 4.2.11)
        mvc.perform(get("/api/v1/account/notifications").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].type", hasItem("BOOKING_CONFIRMED")))
                .andExpect(jsonPath("$.content[0].read").value(false));

        // Отклонение с обязательной причиной (п. 4.14.3)
        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(SECOND_USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Пётр Петров", "+375291234567", null)))
                .andExpect(status().isCreated());
        long secondBookingId = bookingIdOf(SECOND_USER);
        mvc.perform(post("/api/v1/provider/bookings/{id}/reject", secondBookingId).with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"Мест больше нет\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Мест больше нет"));

        mvc.perform(post("/api/v1/provider/bookings/{id}/reject", secondBookingId).with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"  \"}"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void foreignUserCannotCancelBooking() throws Exception {
        long eventId = publish(eventJson("Турнир с заявками", "+375291234567", "org@example.by"));
        long offerId = firstOfferId(eventId);
        createUser(SECOND_USER, UserRole.USER);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isCreated());
        long bookingId = ownBookingId();

        mvc.perform(post("/api/v1/account/bookings/{id}/cancel", bookingId).with(as(SECOND_USER)))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/provider/bookings/{id}/confirm", bookingId).with(as(SECOND_USER)))
                .andExpect(status().isForbidden());
    }

    @Test
    void favoritesAreManagedAndOnlyPublishedEventsAreAdded() throws Exception {
        long eventId = publish(eventJson("Избранный забег", "+375291234567", "org@example.by"));

        mvc.perform(post("/api/v1/account/favorites/{id}", eventId).with(as(USER)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/account/favorites").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].title").value("Избранный забег"));

        // Повторное добавление и удаление
        mvc.perform(post("/api/v1/account/favorites/{id}", eventId).with(as(USER)))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/v1/account/favorites/{id}", eventId).with(as(USER)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/account/favorites").with(as(USER)))
                .andExpect(jsonPath("$", hasSize(0)));

        // Черновик в избранное не добавляется
        long draftId = createDraft(eventJson("Черновик", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/account/favorites/{id}", draftId).with(as(USER)))
                .andExpect(status().isConflict());
    }

    @Test
    void notificationsAreReadAndCounted() throws Exception {
        long eventId = publish(eventJson("Забег с уведомлениями", "+375291234567", "org@example.by"));
        long offerId = firstOfferId(eventId);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isCreated());

        mvc.perform(get("/api/v1/account/notifications/unread-count").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(1));

        long notificationId = notificationId();
        mvc.perform(post("/api/v1/account/notifications/{id}/read", notificationId).with(as(USER)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/account/notifications/unread-count").with(as(USER)))
                .andExpect(jsonPath("$.count").value(0));

        mvc.perform(post("/api/v1/account/notifications/read-all").with(as(USER)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/account/notifications").with(as(USER)))
                .andExpect(jsonPath("$.content[0].read").value(true));
    }

    @Test
    void participantsAreNotifiedAboutEssentialChanges() throws Exception {
        long eventId = publish(eventJson("Забег с правками", "+375291234567", "org@example.by"));
        long offerId = firstOfferId(eventId);
        createUser(SECOND_USER, UserRole.USER);

        mvc.perform(post("/api/v1/events/{id}/bookings", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(bookingJson(offerId, "Иван Иванов", "+375291234567", null)))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/v1/account/favorites/{id}", eventId).with(as(SECOND_USER)))
                .andExpect(status().isNoContent());

        // Существенные правки: новая дата проведения (п. 4.14.1)
        String changed = eventJson("Забег с правками", "+375291234567", "org@example.by")
                .replace(start.toString(), start.plusDays(3).toString())
                .replace(start.plusHours(4).toString(), start.plusDays(3).plusHours(4).toString());
        mvc.perform(put("/api/v1/provider/events/{id}", eventId).with(as(PROVIDER))
                        .contentType(MediaType.APPLICATION_JSON).content(changed))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/moderation/events/{id}/approve", eventId).with(as(MODERATOR)))
                .andExpect(status().isOk());

        // Участник с активной заявкой получил уведомление об изменении (п. 4.9.9)
        mvc.perform(get("/api/v1/account/notifications").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].type", hasItem("EVENT_CHANGED")));
        // Подписчик избранного тоже уведомлен (п. 4.9.8)
        mvc.perform(get("/api/v1/account/notifications").with(as(SECOND_USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[*].type", hasItem("EVENT_CHANGED")));
    }

    // ---------- Вспомогательные методы ----------

    private String bookingJson(long offerId, String name, String phone, String email) throws Exception {
        var body = json.createObjectNode()
                .put("offerId", offerId)
                .put("contactName", name);
        if (phone != null) {
            body.put("contactPhone", phone);
        }
        if (email != null) {
            body.put("contactEmail", email);
        }
        return json.writeValueAsString((com.fasterxml.jackson.databind.JsonNode) body);
    }

    private long firstOfferId(long eventId) throws Exception {
        String response = mvc.perform(get("/api/v1/events/{id}", eventId))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("offers").get(0).get("id").asLong();
    }

    private long ownBookingId() throws Exception {
        String response = mvc.perform(get("/api/v1/account/bookings").with(as(USER)))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("content").get(0).get("id").asLong();
    }

    private long bookingIdOf(String email) throws Exception {
        String response = mvc.perform(get("/api/v1/account/bookings").with(as(email)))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("content").get(0).get("id").asLong();
    }

    private long notificationId() throws Exception {
        String response = mvc.perform(get("/api/v1/account/notifications").with(as(USER)))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("content").get(0).get("id").asLong();
    }
}
