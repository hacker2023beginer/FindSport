package by.findsport.web.dto;

import java.time.Instant;

/** Состояние многофакторной аутентификации пользователя (ТЗ п. 4.13.3). */
public record MfaStatusResponse(boolean enabled, Instant enabledAt, int recoveryCodesRemaining) {
}
