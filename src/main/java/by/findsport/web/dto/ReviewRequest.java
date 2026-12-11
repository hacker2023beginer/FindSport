package by.findsport.web.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Отзыв о мероприятии (ТЗ п. 4.2.12): оценка и текст. */
public record ReviewRequest(
        @Min(value = 1, message = "Оценка должна быть от 1 до 5")
        @Max(value = 5, message = "Оценка должна быть от 1 до 5")
        int rating,
        @NotBlank(message = "Напишите текст отзыва")
        @Size(max = 2000, message = "Слишком длинный отзыв")
        String body) {
}
