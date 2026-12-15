package by.findsport.web.dto;

import java.math.BigDecimal;

/** Населенный пункт Республики Беларусь с координатами (ТЗ п. 4.4.6, 4.5.3). */
public record LocalityResponse(
        Long id,
        String name,
        String nameRu,
        String nameEn,
        String regionCode,
        BigDecimal latitude,
        BigDecimal longitude) {
}
