package by.findsport.web.dto;

import java.time.Instant;
import java.util.List;

/** Результат подтверждения MFA: включает одноразовые резервные коды (показываются один раз). */
public record MfaConfirmResponse(boolean enabled, Instant enabledAt, List<String> recoveryCodes) {
}
