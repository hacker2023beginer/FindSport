package by.findsport.service.command;

import by.findsport.domain.CatalogObjectType;
import by.findsport.domain.EventType;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;

/**
 * Параметры каталога и интерактивной карты (ТЗ п. 4.6.2–4.6.4, 4.7, 4.9.4, 4.10.3).
 */
public record CatalogCriteria(
        String query,
        Set<CatalogObjectType> types,
        Long regionId,
        String city,
        Set<Long> sportIds,
        EventType eventType,
        Integer age,
        BigDecimal priceMin,
        BigDecimal priceMax,
        LocalDate dateFrom,
        LocalDate dateTo,
        boolean onlyWithFreeSeats,
        Long providerId,
        BigDecimal minLat,
        BigDecimal maxLat,
        BigDecimal minLon,
        BigDecimal maxLon) {

    public CatalogCriteria(String query, Set<CatalogObjectType> types, Long regionId, String city,
                           Set<Long> sportIds, EventType eventType, Integer age,
                           BigDecimal priceMin, BigDecimal priceMax, LocalDate dateFrom, LocalDate dateTo,
                           boolean onlyWithFreeSeats, Long providerId) {
        this(query, types, regionId, city, sportIds, eventType, age, priceMin, priceMax,
                dateFrom, dateTo, onlyWithFreeSeats, providerId, null, null, null, null);
    }

    public boolean eventsOnly() {
        return eventType != null || age != null || priceMin != null || priceMax != null
                || dateFrom != null || dateTo != null || onlyWithFreeSeats;
    }

    public boolean hasSports() {
        return sportIds != null && !sportIds.isEmpty();
    }
}
