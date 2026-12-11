package by.findsport.web.dto;

import java.util.Map;

/** Сводные показатели платформы для административной панели (ТЗ п. 4.5.6, 4.5.8). */
public record AdminDashboardResponse(
        long users,
        long providers,
        long events,
        long publishedEvents,
        long bookings,
        long pendingBookings,
        long reviews,
        long pendingReviews,
        long pendingModerations,
        Map<String, String> settings) {
}
