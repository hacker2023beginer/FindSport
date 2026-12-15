package by.findsport.web.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

/** Создание или обновление населенного пункта администратором (ТЗ п. 4.5.3). */
public record AdminLocalityRequest(
        @NotBlank(message = "Укажите название на русском")
        @Size(max = 100)
        String nameRu,
        @Size(max = 100)
        String nameEn,
        @NotBlank(message = "Укажите код области")
        @Size(max = 50)
        String regionCode,
        @NotNull @DecimalMin("51.0") @DecimalMax("56.5")
        BigDecimal latitude,
        @NotNull @DecimalMin("23.0") @DecimalMax("33.5")
        BigDecimal longitude) {
}
