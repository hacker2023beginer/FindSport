package by.findsport.web.dto;

import jakarta.validation.constraints.Size;

/** Подтверждение отключения MFA: действующий пароль или одноразовый код (ТЗ п. 4.13.3). */
public record MfaDisableRequest(
        @Size(max = 128) String currentPassword,
        @Size(max = 20) String code) {
}
