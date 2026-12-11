package by.findsport.web.mapper;

import by.findsport.domain.BookingStatus;
import by.findsport.domain.Language;

/** Подписи статусов заявки (ТЗ п. 4.2.11). */
public final class BookingStatusLabels {

    private BookingStatusLabels() {
    }

    public static String label(BookingStatus status, Language language) {
        boolean en = language == Language.EN;
        return switch (status) {
            case SUBMITTED -> en ? "Submitted" : "Отправлена";
            case CONFIRMED -> en ? "Confirmed" : "Подтверждена";
            case REJECTED -> en ? "Rejected" : "Отклонена";
            case CANCELLED_BY_USER -> en ? "Cancelled" : "Отменена";
        };
    }
}
