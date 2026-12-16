package by.findsport.config;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Параметры регистрации, входа, MFA и восстановления доступа.
 */
@ConfigurationProperties("findsport.auth")
public record AuthProperties(
        @DefaultValue("5") int maxFailedLogins,
        @DefaultValue("15m") Duration lockoutDuration,
        @DefaultValue("30m") Duration adminSessionTimeout,
        @DefaultValue("24h") Duration emailVerificationTtl,
        @DefaultValue("1h") Duration passwordResetTtl,
        @DefaultValue("http://localhost:8080") String publicBaseUrl,
        @DefaultValue("no-reply@findsport.by") String mailFrom,
        @DefaultValue("dev-local-mfa-key-change-in-production-32b") String mfaEncryptionKey,
        @DefaultValue PublicForms publicForms) {

    /**
     * Более {@code maxRequests} отправок формы за {@code window} с одного адреса блокируют ее на {@code block}.
     */
    public record PublicForms(
            @DefaultValue("5") int maxRequests,
            @DefaultValue("1m") Duration window,
            @DefaultValue("1h") Duration block) {
    }
}
