package by.findsport.service;

import by.findsport.domain.CatalogObjectType;
import by.findsport.domain.Language;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.repository.CatalogRepository;
import by.findsport.repository.SportRepository;
import by.findsport.service.CatalogService.CatalogItemView;
import by.findsport.service.command.CatalogCriteria;
import by.findsport.service.command.CatalogSort;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Главная страница Платформы: ближайшие мероприятия, организации и тренеры,
 * популярные виды спорта и регионы (ТЗ п. 4.6.3, 4.10.3).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class HomeService {

    private static final int NEAREST_EVENTS = 6;
    private static final int FEATURED_PROVIDERS = 6;
    private static final int POPULAR_SPORTS = 8;

    private final CatalogService catalog;
    private final CatalogRepository catalogRepository;
    private final SportRepository sports;
    private final DictionaryService dictionaries;
    private final Clock clock;

    public HomeData home(Language language) {
        CatalogCriteria eventsOnly = new CatalogCriteria(null, Set.of(CatalogObjectType.EVENT),
                null, null, null, null, null, null, null, null, null, false, null);
        CatalogCriteria providersOnly = new CatalogCriteria(null,
                Set.of(CatalogObjectType.ORGANIZATION, CatalogObjectType.TRAINER),
                null, null, null, null, null, null, null, null, null, false, null);

        List<CatalogItemView> nearest = catalog.pageItemsOnly(eventsOnly, CatalogSort.DATE, 0, NEAREST_EVENTS, language);
        List<CatalogItemView> providers = catalog.pageItemsOnly(providersOnly, CatalogSort.NEWEST, 0,
                FEATURED_PROVIDERS, language);
        Map<Long, Long> counts = catalogRepository.countBySport(eventsOnly, OffsetDateTime.now(clock));
        List<PopularSportView> popular = popularSports(counts, language);
        List<Region> regions = dictionaries.regions();
        return new HomeData(nearest, providers, popular, regions);
    }

    private List<PopularSportView> popularSports(Map<Long, Long> counts, Language language) {
        List<Sport> all = sports.findAll();
        List<PopularSportView> result = new ArrayList<>(all.size());
        for (Sport sport : all) {
            long count = counts.getOrDefault(sport.getId(), 0L);
            result.add(new PopularSportView(sport.getId(), sport.getCode(),
                    sport.getName().get(language), count));
        }
        result.sort(Comparator.comparingLong(PopularSportView::eventCount).reversed()
                .thenComparing(PopularSportView::name));
        return result.size() > POPULAR_SPORTS ? result.subList(0, POPULAR_SPORTS) : result;
    }

    public record PopularSportView(Long id, String code, String name, long eventCount) {
    }

    public record HomeData(
            List<CatalogItemView> nearestEvents,
            List<CatalogItemView> featuredProviders,
            List<PopularSportView> popularSports,
            List<Region> regions) {
    }
}
