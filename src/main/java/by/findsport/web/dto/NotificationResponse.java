package by.findsport.web.dto;

import java.time.Instant;

/**
 * Уведомление пользователя (ТЗ п. 4.6.6): текст, ссылка на объект и признак прочтения.
 */
public record NotificationResponse(
        Long id,
        String type,
        String title,
        String body,
        String link,
        Instant createdAt,
        boolean read) {
}
