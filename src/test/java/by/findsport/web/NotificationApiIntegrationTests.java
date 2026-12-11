package by.findsport.web;

import static org.hamcrest.Matchers.greaterThan;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.domain.Notification;
import by.findsport.domain.NotificationType;
import by.findsport.repository.NotificationRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

/**
 * Уведомления пользователя (ТЗ п. 4.2.11, 4.6.6): лента, счетчик и отметка прочтения.
 * Отдельная проверка объема: отметка «прочитать все» не должна ограничиваться сотнями записей.
 */
class NotificationApiIntegrationTests extends CardApiTestSupport {

    @Autowired
    NotificationRepository notifications;

    @Test
    void allNotificationsAreMarkedReadRegardlessOfCount() throws Exception {
        var user = users.findByEmail(USER).orElseThrow();
        for (int i = 0; i < 600; i++) {
            notifications.save(new Notification(user, NotificationType.SYSTEM, "Уведомление " + i, null, null));
        }

        mvc.perform(get("/api/v1/account/notifications/unread-count").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(greaterThan(500)));

        mvc.perform(post("/api/v1/account/notifications/read-all").with(as(USER)))
                .andExpect(status().isNoContent());

        mvc.perform(get("/api/v1/account/notifications/unread-count").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.count").value(0));
    }

    @Test
    void notificationOfAnotherUserCannotBeRead() throws Exception {
        var user = users.findByEmail(USER).orElseThrow();
        Notification notification = notifications.save(new Notification(user, NotificationType.SYSTEM,
                "Личное уведомление", null, null));

        mvc.perform(post("/api/v1/account/notifications/{id}/read", notification.getId()).with(as(MODERATOR)))
                .andExpect(status().isNotFound());
    }

    @Test
    void feedReturnsNotificationsOfCurrentUserOnly() throws Exception {
        var user = users.findByEmail(USER).orElseThrow();
        notifications.save(new Notification(user, NotificationType.BOOKING_SUBMITTED, "Моя заявка", null, null));

        mvc.perform(get("/api/v1/account/notifications").with(as(MODERATOR)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
        mvc.perform(get("/api/v1/account/notifications").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].type").value("BOOKING_SUBMITTED"));
    }
}
