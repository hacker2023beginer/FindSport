package by.findsport.web.dto;

import java.time.Instant;

/** Отзыв о мероприятии (ТЗ п. 4.2.12). */
public record ReviewResponse(
        Long id,
        Long eventId,
        String eventTitle,
        String authorName,
        int rating,
        String body,
        String status,
        String statusLabel,
        String rejectionReason,
        Instant createdAt) {
}
