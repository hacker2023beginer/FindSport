package by.findsport.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Типизированный запрос обновления настройки платформы (ТЗ п. 4.5.8). */
public record AdminSettingUpdateRequest(
        @NotBlank @Size(max = 100) String key,
        @NotNull @Size(max = 500) String value) {
}
