package by.findsport.service;

import by.findsport.domain.CatalogObjectType;
import by.findsport.domain.EventOffer;
import by.findsport.domain.Language;
import by.findsport.repository.CatalogRepository;
import by.findsport.repository.CatalogRepository.CatalogPage;
import by.findsport.repository.CatalogRepository.CatalogRow;
import by.findsport.service.command.CatalogCriteria;
import by.findsport.service.command.CatalogSort;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Публичный каталог и интерактивная карта Платформы (ТЗ п. 4.6.2–4.6.4, 4.7, 4.9.4, 4.10.3).
 * Не зависит от слоя web/DTO — возвращает доменные проекции сервиса.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CatalogService {

    private final CatalogRepository catalog;
    private final PlatformSettingsService settings;
    private final Clock clock;

    public CatalogResult search(CatalogCriteria criteria, CatalogSort sort, int page, Integer requestedSize,
                                Language language) {
        int size = requestedSize == null ? settings.catalogPageSize() : Math.max(1, Math.min(50, requestedSize));
        OffsetDateTime now = OffsetDateTime.now(clock);
        CatalogPage found = catalog.findPage(criteria, sort, page, size, now);
        List<CatalogItemView> content = found.rows().stream()
                .map(row -> item(row, language))
                .toList();
        Map<CatalogObjectType, Long> byType = catalog.countByType(criteria, now);
        Map<Long, Long> bySport = catalog.countBySport(criteria, now);
        return new CatalogResult(content, page, size, found.totalElements(),
                totalPages(found.totalElements(), size), byType, bySport);
    }

    /** Облегченная выборка страницы без фасетных счетчиков (например, для главной страницы). */
    public List<CatalogItemView> pageItemsOnly(CatalogCriteria criteria, CatalogSort sort, int page, int size,
                                               Language language) {
        OffsetDateTime now = OffsetDateTime.now(clock);
        return catalog.findPage(criteria, sort, page, size, now).rows().stream()
                .map(row -> item(row, language))
                .toList();
    }

    public List<MapMarkerView> markers(CatalogCriteria criteria, Language language) {
        return catalog.findMarkers(criteria, OffsetDateTime.now(clock)).stream()
                .map(marker -> {
                    String address = String.join(", ", Stream.of(
                            marker.locality(), marker.street(), marker.building())
                            .filter(part -> part != null && !part.isBlank()).toList());
                    return new MapMarkerView(
                            marker.id(),
                            text(marker.titleRu(), marker.titleEn(), language),
                            marker.startsAt(),
                            marker.locality(),
                            text(marker.regionRu(), marker.regionEn(), language),
                            address,
                            marker.price(),
                            marker.price() == null ? null : EventOffer.CURRENCY,
                            localizedSports(marker.sportNamesRu(), marker.sportNamesEn(), language),
                            marker.imageMediaId() == null ? null
                                    : "/api/v1/events/%d/media/%d".formatted(marker.id(), marker.imageMediaId()),
                            marker.latitude(),
                            marker.longitude());
                })
                .toList();
    }

    private CatalogItemView item(CatalogRow row, Language language) {
        boolean event = row.type() == CatalogObjectType.EVENT;
        List<String> sports = localizedSports(row.sportNamesRu(), row.sportNamesEn(), language);
        String address = String.join(", ", Stream.of(
                text(row.regionRu(), row.regionEn(), language),
                row.district(),
                row.locality(),
                row.street(),
                row.building()).filter(part -> part != null && !part.isBlank()).toList());
        Integer freeSeats = row.participantLimit() == null
                ? null
                : (int) Math.max(0, row.participantLimit() - row.takenSeats());
        BigDecimal price = row.price();
        return new CatalogItemView(
                row.type(),
                row.id(),
                text(row.titleRu(), row.titleEn(), language),
                abbreviate(text(row.descriptionRu(), row.descriptionEn(), language)),
                sports,
                address,
                row.startsAt(),
                row.endsAt(),
                event ? row.format() : null,
                event ? text(row.organizerRu(), row.organizerEn(), language) : null,
                price,
                price == null ? null : EventOffer.CURRENCY,
                row.ageMin(),
                row.ageMax(),
                freeSeats,
                row.participantLimit(),
                row.imageMediaId() == null ? null
                        : "/api/v1/events/%d/media/%d".formatted(row.id(), row.imageMediaId()),
                row.publishedAt());
    }

    /** Поэлементный откат к русскому названию вида спорта при отсутствии EN-перевода (ТЗ п. 5.8). */
    private static List<String> localizedSports(List<String> ru, List<String> en, Language language) {
        if (ru == null || ru.isEmpty()) {
            return List.of();
        }
        List<String> result = new ArrayList<>(ru.size());
        for (int i = 0; i < ru.size(); i++) {
            String ruName = ru.get(i);
            String enName = en != null && i < en.size() ? en.get(i) : null;
            String chosen = language == Language.EN && enName != null && !enName.isBlank() ? enName : ruName;
            if (chosen != null && !chosen.isBlank()) {
                result.add(chosen);
            }
        }
        return result;
    }

    private static String text(String ru, String en, Language language) {
        if (language == Language.EN && en != null && !en.isBlank()) {
            return en;
        }
        return ru;
    }

    private static String abbreviate(String text) {
        if (text == null) {
            return null;
        }
        return text.length() <= 300 ? text : text.substring(0, 299) + "…";
    }

    private static int totalPages(long total, int size) {
        return (int) Math.ceil((double) total / size);
    }

    public record CatalogResult(
            List<CatalogItemView> content,
            int page,
            int size,
            long totalElements,
            int totalPages,
            Map<CatalogObjectType, Long> byType,
            Map<Long, Long> bySport) {
    }

    public record CatalogItemView(
            CatalogObjectType type,
            Long id,
            String title,
            String description,
            List<String> sports,
            String address,
            OffsetDateTime startsAt,
            OffsetDateTime endsAt,
            String format,
            String organizer,
            BigDecimal price,
            String currency,
            Integer ageMin,
            Integer ageMax,
            Integer freeSeats,
            Integer participantLimit,
            String imageUrl,
            OffsetDateTime publishedAt) {
    }

    public record MapMarkerView(
            Long id,
            String title,
            OffsetDateTime startsAt,
            String locality,
            String region,
            String address,
            BigDecimal price,
            String currency,
            List<String> sports,
            String imageUrl,
            BigDecimal latitude,
            BigDecimal longitude) {
    }
}
