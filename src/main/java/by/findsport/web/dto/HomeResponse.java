package by.findsport.web.dto;

import java.util.List;

/**
 * Данные главной страницы (ТЗ п. 4.6.3, 4.10.3): ближайшие мероприятия, организации и тренеры,
 * популярные виды спорта и регионы.
 */
public record HomeResponse(
        List<CatalogItemResponse> nearestEvents,
        List<CatalogItemResponse> featuredProviders,
        List<PopularSportResponse> popularSports,
        List<DictionaryItemResponse> regions) {
}
