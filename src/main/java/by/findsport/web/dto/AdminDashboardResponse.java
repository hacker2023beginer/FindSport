package by.findsport.web.dto;

import java.util.List;
import java.util.Map;

/** Сводные показатели и графики аналитики для административной панели (ТЗ п. 4.5.6, 4.5.8). */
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
        long pendingEventModerations,
        long pendingProviderModerations,
        Map<String, String> settings,
        List<ChartPoint> eventsBySport,
        List<ChartPoint> eventsByRegion) {

    public record ChartPoint(String label, long count) {
    }
}
