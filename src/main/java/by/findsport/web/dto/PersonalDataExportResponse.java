package by.findsport.web.dto;

import java.time.Instant;
import java.util.List;

/** Машиночитаемая выгрузка персональных данных пользователя в JSON (ТЗ п. 8.7). */
public record PersonalDataExportResponse(
        Instant exportedAt,
        ProfileResponse profile,
        List<FavoriteItem> favorites,
        List<BookingResponse> bookings,
        List<ReviewResponse> reviews,
        List<NotificationResponse> notifications) {

    public record FavoriteItem(Long eventId, String title) {
    }
}
