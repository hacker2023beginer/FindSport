package by.findsport.service;

import by.findsport.config.AuthProperties;
import by.findsport.domain.User;
import by.findsport.repository.UserRepository;
import by.findsport.service.exception.LoginRejectedException;
import by.findsport.service.exception.LoginRejectedException.Reason;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Optional;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Проверка учетных данных при входе (ТЗ п. 4.2.2, 4.2.3, 4.5.1, 4.13.3).
 * Порядок: временное ограничение → пароль → удален/заблокирован → подтвержден e-mail → MFA (TOTP или резервный код).
 */
@Service
@Transactional(noRollbackFor = LoginRejectedException.class)
public class LoginService {

    private static final String BAD_CREDENTIALS = "Неверный e-mail или пароль";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final AuthProperties properties;
    private final SecurityAudit audit;
    private final MfaService mfa;
    private final Clock clock;
    private final String dummyHash;

    public LoginService(UserRepository users, PasswordEncoder passwordEncoder, AuthProperties properties,
                        SecurityAudit audit, MfaService mfa, Clock clock) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.properties = properties;
        this.audit = audit;
        this.mfa = mfa;
        this.clock = clock;
        this.dummyHash = passwordEncoder.encode("findsport-timing-equalizer");
    }

    public User authenticate(String email, String password) {
        return authenticate(email, password, null);
    }

    public User authenticate(String email, String password, String mfaCode) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        Optional<User> found = users.findByEmail(normalizedEmail);
        if (found.isEmpty()) {
            passwordEncoder.matches(password, dummyHash);
            audit.loginFailedUnknownAccount();
            throw new LoginRejectedException(Reason.BAD_CREDENTIALS, BAD_CREDENTIALS);
        }
        User user = found.get();
        Instant now = clock.instant();
        if (user.isLockedAt(now)) {
            audit.loginFailed(user, "LOCKED");
            throw locked(user.getLockedUntil());
        }
        if (!passwordEncoder.matches(password, user.getPasswordHash())) {
            registerFailure(user, now, Reason.BAD_CREDENTIALS, BAD_CREDENTIALS, "BAD_PASSWORD");
        }
        if (user.isDeleted()) {
            audit.loginFailed(user, "DELETED");
            throw new LoginRejectedException(Reason.BLOCKED, "Учетная запись удалена");
        }
        if (user.isBlocked()) {
            audit.loginFailed(user, "BLOCKED");
            throw new LoginRejectedException(Reason.BLOCKED,
                    "Учетная запись заблокирована администратором. Обратитесь в поддержку");
        }
        if (!user.isEmailVerified()) {
            audit.loginFailed(user, "EMAIL_NOT_VERIFIED");
            throw new LoginRejectedException(Reason.EMAIL_NOT_VERIFIED,
                    "Подтвердите e-mail по ссылке из письма. Письмо можно отправить повторно");
        }
        if (user.isMfaEnabled()) {
            if (mfaCode == null || mfaCode.isBlank()) {
                audit.loginFailed(user, "MFA_REQUIRED");
                throw new LoginRejectedException(Reason.MFA_REQUIRED,
                        "Введите 6-значный код из приложения-аутентификатора или резервный код");
            }
            if (!mfa.verifyCodeForUser(user, mfaCode, now)) {
                registerFailure(user, now, Reason.MFA_REQUIRED,
                        "Неверный код аутентификации. Проверьте время на устройстве и повторите", "MFA_INVALID");
            }
        }
        if (user.getFailedLoginAttempts() > 0 || user.getLockedUntil() != null) {
            users.resetFailedLogins(user.getId());
        }
        audit.loginSucceeded(user);
        return user;
    }

    private void registerFailure(User user, Instant now, Reason reason, String message, String auditCode) {
        users.incrementFailedLogins(user.getId());
        Instant until = now.plus(properties.lockoutDuration());
        if (users.lockIfThresholdReached(user.getId(), properties.maxFailedLogins(), until) > 0) {
            audit.accountLocked(user, until);
            throw locked(until);
        }
        audit.loginFailed(user, auditCode);
        throw new LoginRejectedException(reason, message);
    }

    private static LoginRejectedException locked(Instant until) {
        return new LoginRejectedException(Reason.LOCKED,
                "Вход временно ограничен из-за нескольких неудачных попыток. Повторите позже или восстановите "
                        + "доступ по e-mail", until);
    }
}
