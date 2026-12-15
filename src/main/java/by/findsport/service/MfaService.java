package by.findsport.service;

import by.findsport.domain.MfaRecoveryCode;
import by.findsport.domain.User;
import by.findsport.repository.MfaRecoveryCodeRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.ForbiddenException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.OptionalLong;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Управление многофакторной аутентификацией (TOTP + резервные коды) для администраторов и модераторов
 * (ТЗ п. 4.13.3).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class MfaService {

    private static final String ISSUER = "FindSport";
    private static final int RECOVERY_COUNT = 8;
    private static final String RECOVERY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    private final UserAccountService accounts;
    private final TotpService totp;
    private final SecretEncryptionService encryption;
    private final MfaRecoveryCodeRepository recoveryCodes;
    private final PasswordEncoder passwordEncoder;
    private final Clock clock;
    private final SecureRandom random = new SecureRandom();

    @Transactional(readOnly = true)
    public MfaStatus status(String email) {
        User user = requireEligible(email);
        int remaining = user.isMfaEnabled()
                ? recoveryCodes.findByUserIdAndUsedAtIsNull(user.getId()).size()
                : 0;
        return new MfaStatus(user.isMfaEnabled(), user.getMfaEnabledAt(), remaining);
    }

    /** Начало подключения MFA: генерирует секрет и QR-код; запрещено перезаписывать уже активную MFA. */
    public MfaSetup startSetup(String email) {
        User user = requireEligible(email);
        if (user.isMfaEnabled()) {
            throw new ConflictException("Многофакторная аутентификация уже включена. Сначала отключите текущую настройку.");
        }
        String secret = totp.generateSecret();
        user.setMfaSecret(encryption.encrypt(secret));
        user.setLastMfaStep(null);
        String uri = totp.provisioningUri(secret, user.getEmail(), ISSUER);
        String qrDataUri = totp.qrDataUri(secret, user.getEmail(), ISSUER);
        return new MfaSetup(secret, uri, qrDataUri);
    }

    /** Подтверждение подключения MFA первым кодом: возвращает одноразовые резервные коды (показываются 1 раз). */
    public MfaConfirmation confirmSetup(String email, String code) {
        User user = requireEligible(email);
        if (user.isMfaEnabled()) {
            throw new ConflictException("Многофакторная аутентификация уже включена.");
        }
        if (user.getMfaSecret() == null) {
            throw new ConflictException("Сначала начните настройку многофакторной аутентификации.");
        }
        String secret = encryption.decrypt(user.getMfaSecret());
        Instant now = clock.instant();
        OptionalLong matchedStep = totp.findMatchingStep(secret, code, now, null);
        if (matchedStep.isEmpty()) {
            throw new FieldRejectedException("code", "Неверный код из приложения-аутентификатора");
        }
        user.setMfaEnabled(true);
        user.setMfaEnabledAt(now);
        user.setLastMfaStep(matchedStep.getAsLong());

        recoveryCodes.deleteByUserId(user.getId());
        List<String> plainCodes = new ArrayList<>(RECOVERY_COUNT);
        for (int i = 0; i < RECOVERY_COUNT; i++) {
            String raw = generateRecoveryCode();
            plainCodes.add(raw);
            recoveryCodes.save(new MfaRecoveryCode(user, passwordEncoder.encode(normalizeRecovery(raw)), now));
        }
        return new MfaConfirmation(true, now, plainCodes);
    }

    /**
     * Отключение MFA требует повторного подтверждения: действующий пароль либо одноразовый код MFA.
     */
    public void disable(String email, String currentPassword, String code) {
        User user = requireEligible(email);
        if (!user.isMfaEnabled()) {
            return;
        }
        boolean verifiedByPassword = currentPassword != null && !currentPassword.isBlank()
                && passwordEncoder.matches(currentPassword, user.getPasswordHash());
        boolean verifiedByCode = code != null && !code.isBlank() && verifyCodeForUser(user, code, clock.instant());
        if (!verifiedByPassword && !verifiedByCode) {
            throw new FieldRejectedException("currentPassword",
                    "Для отключения MFA укажите действующий пароль или код из приложения-аутентификатора");
        }
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        user.setMfaEnabledAt(null);
        user.setLastMfaStep(null);
        recoveryCodes.deleteByUserId(user.getId());
    }

    /**
     * Проверка TOTP-кода (с защитой от replay) или одноразового резервного кода при входе.
     */
    public boolean verifyCodeForUser(User user, String code, Instant now) {
        if (!user.isMfaEnabled() || user.getMfaSecret() == null || code == null || code.isBlank()) {
            return false;
        }
        String secret = encryption.decrypt(user.getMfaSecret());
        OptionalLong matchedStep = totp.findMatchingStep(secret, code, now, user.getLastMfaStep());
        if (matchedStep.isPresent()) {
            user.setLastMfaStep(matchedStep.getAsLong());
            return true;
        }
        String normalized = normalizeRecovery(code);
        for (MfaRecoveryCode candidate : recoveryCodes.findByUserIdAndUsedAtIsNull(user.getId())) {
            if (passwordEncoder.matches(normalized, candidate.getCodeHash())) {
                candidate.setUsedAt(now);
                return true;
            }
        }
        return false;
    }

    private User requireEligible(String email) {
        User user = accounts.requireByEmail(email);
        if (!user.canUseMfa()) {
            throw new ForbiddenException("Многофакторная аутентификация доступна модераторам и администраторам");
        }
        return user;
    }

    private String generateRecoveryCode() {
        StringBuilder sb = new StringBuilder(9);
        for (int i = 0; i < 8; i++) {
            if (i == 4) {
                sb.append('-');
            }
            sb.append(RECOVERY_ALPHABET.charAt(random.nextInt(RECOVERY_ALPHABET.length())));
        }
        return sb.toString();
    }

    private static String normalizeRecovery(String code) {
        return code.trim().toUpperCase(Locale.ROOT).replaceAll("[\\s-]", "");
    }

    public record MfaStatus(boolean enabled, Instant enabledAt, int recoveryCodesRemaining) {
    }

    public record MfaSetup(String secret, String uri, String qrDataUri) {
    }

    public record MfaConfirmation(boolean enabled, Instant enabledAt, List<String> recoveryCodes) {
    }
}
