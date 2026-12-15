package by.findsport.service;

import by.findsport.config.AuthProperties;
import by.findsport.config.SessionRevocationService;
import by.findsport.domain.TokenPurpose;
import by.findsport.domain.User;
import by.findsport.repository.UserRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.mail.AccountMailService;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Восстановление доступа по ссылке из письма. Новый пароль снимает временное ограничение входа (п. 4.2.3),
 * подтверждает владение e-mail и отзывает все прежние сессии (п. 4.2.4), но не снимает блокировку администратора.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class PasswordRecoveryService {

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final AccountMailService mail;
    private final SessionRevocationService sessionRevocation;
    private final AuthProperties properties;
    private final SecurityAudit audit;

    public void requestReset(String email) {
        String normalized = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        users.findByEmail(normalized)
                .filter(user -> !user.isBlocked() && !user.isDeleted())
                .ifPresent(user -> {
                    audit.passwordResetRequested(user);
                    String token = tokens.issue(user, TokenPurpose.PASSWORD_RESET, properties.passwordResetTtl());
                    mail.sendPasswordResetAfterCommit(user, token);
                });
    }

    public void resetPassword(String token, String newPassword) {
        User user = tokens.consume(token, TokenPurpose.PASSWORD_RESET);
        if (user.isBlocked() || user.isDeleted()) {
            throw new ConflictException("Учетная запись заблокирована или удалена");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        user.setEmailVerified(true);
        user.clearLoginFailures();
        audit.passwordReset(user);
        sessionRevocation.revokeAllForUser(user.getEmail());
    }
}
