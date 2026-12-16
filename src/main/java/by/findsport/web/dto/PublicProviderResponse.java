package by.findsport.web.dto;

import by.findsport.domain.ProviderType;
import com.fasterxml.jackson.annotation.JsonInclude;
import java.math.BigDecimal;
import java.util.List;

/**
 * Публичная карточка организации или тренера (ТЗ п. 4.10.4, 4.10.6, 5.2).
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record PublicProviderResponse(
        Long id,
        ProviderType type,
        String name,
        String description,
        List<DictionaryItemResponse> sports,
        String region,
        AddressDto address,
        BigDecimal latitude,
        BigDecimal longitude,
        String serviceArea,
        String workingHours,
        String contactPhone,
        String contactEmail) {
}
