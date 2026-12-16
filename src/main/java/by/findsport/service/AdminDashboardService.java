package by.findsport.service;

import by.findsport.domain.BookingStatus;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Language;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.ProviderModerationRepository;
import by.findsport.repository.ProviderRepository;
import by.findsport.repository.UserRepository;
import jakarta.persistence.EntityManager;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Сводная аналитика и показатели для административной панели (ТЗ п. 4.5.6).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminDashboardService {

    private final UserRepository users;
    private final ProviderRepository providers;
    private final EventRepository events;
    private final BookingRepository bookings;
    private final EventReviewRepository reviews;
    private final EventModerationRepository eventModerations;
    private final ProviderModerationRepository providerModerations;
    private final PlatformSettingsService settings;
    private final EntityManager entityManager;

    public DashboardStats stats(Language language) {
        long pendingEvents = eventModerations.countByDecisionIsNull();
        long pendingProviders = providerModerations.countByDecisionIsNull();
        return new DashboardStats(
                users.count(),
                providers.count(),
                events.count(),
                events.countByStatus(CardStatus.PUBLISHED),
                bookings.count(),
                bookings.countByStatusIn(List.of(BookingStatus.SUBMITTED, BookingStatus.CONFIRMED)),
                reviews.count(),
                reviews.countByStatus(CardStatus.ON_MODERATION),
                pendingEvents + pendingProviders,
                pendingEvents,
                pendingProviders,
                settings.all(),
                eventsBySport(language),
                eventsByRegion(language));
    }

    private List<ChartPoint> eventsBySport(Language language) {
        String nameCol = language == Language.EN ? "coalesce(nullif(s.name_en, ''), s.name_ru)" : "s.name_ru";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery(
                "SELECT " + nameCol + " AS label, count(DISTINCT e.id) AS total "
                        + "FROM sport s "
                        + "LEFT JOIN event_sport es ON es.sport_id = s.id "
                        + "LEFT JOIN event e ON e.id = es.event_id AND e.status = 'PUBLISHED' "
                        + "GROUP BY s.id, " + nameCol + " "
                        + "ORDER BY total DESC, label ASC LIMIT 10").getResultList();
        List<ChartPoint> points = new ArrayList<>(rows.size());
        for (Object[] row : rows) {
            points.add(new ChartPoint((String) row[0], ((Number) row[1]).longValue()));
        }
        return points;
    }

    private List<ChartPoint> eventsByRegion(Language language) {
        String nameCol = language == Language.EN ? "coalesce(nullif(r.name_en, ''), r.name_ru)" : "r.name_ru";
        @SuppressWarnings("unchecked")
        List<Object[]> rows = entityManager.createNativeQuery(
                "SELECT " + nameCol + " AS label, count(e.id) AS total "
                        + "FROM region r "
                        + "LEFT JOIN event e ON e.region_id = r.id AND e.status = 'PUBLISHED' "
                        + "GROUP BY r.id, " + nameCol + " "
                        + "ORDER BY total DESC, label ASC").getResultList();
        List<ChartPoint> points = new ArrayList<>(rows.size());
        for (Object[] row : rows) {
            points.add(new ChartPoint((String) row[0], ((Number) row[1]).longValue()));
        }
        return points;
    }

    public record ChartPoint(String label, long count) {
    }

    public record DashboardStats(
            long usersTotal,
            long providersTotal,
            long eventsTotal,
            long eventsPublished,
            long bookingsTotal,
            long bookingsActive,
            long reviewsTotal,
            long reviewsPending,
            long moderationsPending,
            long eventModerationsPending,
            long providerModerationsPending,
            Map<String, String> settings,
            List<ChartPoint> eventsBySport,
            List<ChartPoint> eventsByRegion) {
    }
}
