package by.findsport.web.dto;

import by.findsport.domain.CatalogObjectType;
import by.findsport.domain.EventType;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.Set;
import org.springframework.format.annotation.DateTimeFormat;

/**
 * Параметры каталога и интерактивной карты из URL (ТЗ п. 4.7.2, 4.7.9–4.7.10, 4.9.4).
 * Поддерживает мультивыбор видов спорта ({@code ?sportId=1&sportId=2}) и область карты ({@code bbox}).
 */
public record CatalogSearchRequest(
        @Size(max = 100) String q,
        Set<CatalogObjectType> type,
        @Positive Long regionId,
        @Size(max = 100) String city,
        Set<@Positive Long> sportId,
        EventType format,
        @Min(0) @Max(120) Integer age,
        @DecimalMin("0") BigDecimal priceMin,
        @DecimalMin("0") BigDecimal priceMax,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateFrom,
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate dateTo,
        Boolean hasFreeSeats,
        String sort,
        @Min(0) Integer page,
        @Min(1) @Max(100) Integer size,
        @Positive Long providerId,
        @DecimalMin("50.0") @DecimalMax("57.0") BigDecimal minLat,
        @DecimalMin("50.0") @DecimalMax("57.0") BigDecimal maxLat,
        @DecimalMin("22.0") @DecimalMax("34.0") BigDecimal minLon,
        @DecimalMin("22.0") @DecimalMax("34.0") BigDecimal maxLon) {

    public int pageOrDefault() {
        return page == null ? 0 : page;
    }

    @AssertTrue(message = "Минимальная цена не может превышать максимальную")
    public boolean isPriceRangeValid() {
        return priceMin == null || priceMax == null || priceMin.compareTo(priceMax) <= 0;
    }

    @AssertTrue(message = "Дата начала периода не может быть позже даты окончания")
    public boolean isDateRangeValid() {
        return dateFrom == null || dateTo == null || !dateFrom.isAfter(dateTo);
    }
}
