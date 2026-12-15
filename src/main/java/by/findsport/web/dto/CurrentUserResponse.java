package by.findsport.web.dto;

import by.findsport.domain.Language;
import by.findsport.domain.UserRole;

/** Текущая сессия пользователя (ТЗ Приложение 2). */
public record CurrentUserResponse(
        Long id,
        String email,
        UserRole role,
        String displayName,
        Language preferredLanguage,
        boolean mfaEnabled,
        boolean canUseMfa) {
}
