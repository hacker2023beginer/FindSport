package by.findsport.web.dto;

import by.findsport.web.validation.BelarusPhone;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/**
 * Заявка на мероприятие (ТЗ п. 4.2.9).
 */
public record BookingRequest(
        @NotNull(message = "Выберите вариант участия")
        Long offerId,
        @NotBlank(message = "Укажите имя")
        @Size(max = 100, message = "Слишком длинное имя")
        String contactName,
        @BelarusPhone
        String contactPhone,
        @Email(message = "Некорректный адрес электронной почты")
        @Size(max = 254, message = "Слишком длинный адрес")
        String contactEmail) {

    @AssertTrue(message = "Укажите телефон или электронную почту для связи")
    public boolean isContactPresent() {
        return (contactPhone != null && !contactPhone.isBlank())
                || (contactEmail != null && !contactEmail.isBlank());
    }
}
