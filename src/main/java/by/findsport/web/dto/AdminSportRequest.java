package by.findsport.web.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Создание или обновление вида спорта администратором (ТЗ п. 4.5.3, 4.5.7). */
public record AdminSportRequest(
        @NotBlank(message = "Укажите код вида спорта")
        @Size(min = 2, max = 50)
        @Pattern(regexp = "^[a-z0-9_-]+$", message = "Только строчные латинские буквы, цифры, «-» и «_»")
        String code,
        @NotNull @Valid LocalizedTitleInput name) {
}
