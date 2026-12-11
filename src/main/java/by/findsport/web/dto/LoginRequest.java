package by.findsport.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Вход в систему (ТЗ п. 4.2.2). Код аутентификатора передается, когда для учетной записи
 * включена многофакторная аутентификация (п. 4.13.3).
 */
public record LoginRequest(@NotBlank @Size(max = 254) String email,
                            @NotBlank @Size(max = 200) String password,
                            @Size(max = 10, message = "Неверный код аутентификации")
                            String mfaCode) {
}
