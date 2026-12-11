package by.findsport.web.dto;

import java.math.BigDecimal;
import java.time.Instant;

/**
 * Заявка в кабинете пользователя или организатора (ТЗ п. 4.2.9–4.2.10, 4.6.6–4.6.7).
 */
public record BookingResponse(
        Long id,
        Long eventId,
        String eventTitle,
        String eventStartsAt,
        Long offerId,
        String offerTitle,
        BigDecimal price,
        String currency,
        String status,
        String statusLabel,
        String contactName,
        String contactPhone,
        String contactEmail,
        String rejectionReason,
        Instant createdAt,
        boolean cancelable) {
}
