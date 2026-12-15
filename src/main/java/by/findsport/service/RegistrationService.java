package by.findsport.service;

import by.findsport.config.AuthProperties;
import by.findsport.domain.TokenPurpose;
import by.findsport.domain.User;
import by.findsport.domain.UserRole;
import by.findsport.repository.UserRepository;
import by.findsport.service.command.RegistrationCommand;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.mail.AccountMailService;
import java.time.Clock;
import java.util.EnumSet;
import java.util.Locale;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Регистрация и подтверждение адреса e-mail (ТЗ п. 4.2.2, Приложение 3).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class RegistrationService {

    public static final Set<UserRole> SELF_REGISTRATION_ROLES = EnumSet.of(UserRole.USER, UserRole.PROVIDER);

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokens;
    private final AccountMailService mail;
    private final AuthProperties properties;
    private final SecurityAudit audit;
    private final Clock clock;

    public User register(RegistrationCommand command) {
        if (!SELF_REGISTRATION_ROLES.contains(command.role())) {
            throw new IllegalArgumentException("Роль недоступна при регистрации: " + command.role());
        }
        String normalizedEmail = command.email().trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmail(normalizedEmail)) {
            throw new ConflictException("Учетная запись с таким e-mail уже зарегистрирована");
        }
        User user = new User(normalizedEmail, passwordEncoder.encode(command.password()), command.role());
        user.setDisplayName(command.displayName());
        user.setPreferredLanguage(command.preferredLanguage());
        user.setConsentsAcceptedAt(clock.instant());
        users.save(user);
        audit.registered(user);
        String token = tokens.issue(user, TokenPurpose.EMAIL_VERIFICATION, properties.emailVerificationTtl());
        mail.sendEmailVerificationAfterCommit(user, token);
        return user;
    }

    public User verifyEmail(String token) {
        User user = tokens.consume(token, TokenPurpose.EMAIL_VERIFICATION);
        if (!user.isEmailVerified()) {
            user.setEmailVerified(true);
            audit.emailVerified(user);
        }
        return user;
    }

    public void resendVerification(String email) {
        String normalizedEmail = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        users.findByEmail(normalizedEmail)
                .filter(user -> !user.isEmailVerified() && !user.isBlocked() && !user.isDeleted())
                .ifPresent(user -> {
                    String token = tokens.issue(user, TokenPurpose.EMAIL_VERIFICATION,
                            properties.emailVerificationTtl());
                    mail.sendEmailVerificationAfterCommit(user, token);
                });
    }
}
