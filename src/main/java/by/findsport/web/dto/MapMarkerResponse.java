package by.findsport.web.dto;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;

/**
 * Метка мероприятия на интерактивной карте (ТЗ п. 4.7.10).
 */
public record MapMarkerResponse(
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
