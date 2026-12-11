package by.findsport.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Заявка на мероприятие (ТЗ п. 4.2.9): выбранное предложение и контактные данные для связи.
 * Телефон проверяется по формату белорусского номера, почта — по стандартному шаблону.
 */
public record BookingRequest(
        @NotNull(message = "Выберите вариант участия")
        Long offerId,
        @NotBlank(message = "Укажите имя")
        @Size(max = 100, message = "Слишком длинное имя")
        String contactName,
        @Pattern(regexp = "^\\+375[0-9]{9}$", message = "Телефон в формате +375XXXXXXXXX")
        String contactPhone,
        @Email(message = "Некорректный адрес электронной почты")
        @Size(max = 254, message = "Слишком длинный адрес")
        String contactEmail) {
}
