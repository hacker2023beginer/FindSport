package by.findsport.service;

import by.findsport.config.SessionRevocationService;
import by.findsport.domain.User;
import by.findsport.domain.UserRole;
import by.findsport.repository.MfaRecoveryCodeRepository;
import by.findsport.repository.UserRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.NotFoundException;
import jakarta.persistence.criteria.Predicate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Административная часть: учетные записи, роли и мгновенный отзыв сессий (ТЗ п. 4.2.4, 4.5.1, 4.5.2).
 */
@Slf4j
@Service
@RequiredArgsConstructor
@Transactional
public class UserAdministrationService {

    private final UserRepository users;
    private final UserAccountService accounts;
    private final PasswordEncoder passwordEncoder;
    private final SessionRevocationService sessionRevocation;
    private final MfaRecoveryCodeRepository recoveryCodes;
    private final SecurityAudit audit;

    @Transactional(readOnly = true)
    public Page<User> list(int page, int size) {
        return list(null, null, null, page, size);
    }

    @Transactional(readOnly = true)
    public Page<User> list(UserRole role, Boolean blocked, String query, int page, int size) {
        String pattern = query == null || query.isBlank()
                ? null
                : "%" + query.trim().toLowerCase(Locale.ROOT) + "%";
        Specification<User> spec = (root, criteriaQuery, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (role != null) {
                predicates.add(cb.equal(root.get("role"), role));
            }
            if (blocked != null) {
                predicates.add(cb.equal(root.get("blocked"), blocked));
            }
            if (pattern != null) {
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("email")), pattern),
                        cb.like(cb.lower(cb.coalesce(root.get("displayName"), "")), pattern)));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return users.findAll(spec, PageRequest.of(page, size, Sort.by("id").ascending()));
    }

    public User changeRole(String adminEmail, Long userId, UserRole role) {
        User admin = accounts.requireByEmail(adminEmail);
        User target = requireUser(userId);
        rejectSelf(admin, target, "Нельзя изменить собственную роль");
        UserRole previous = target.getRole();
        if (previous != role) {
            target.setRole(role);
            if (!target.canUseMfa() && target.isMfaEnabled()) {
                target.setMfaEnabled(false);
                target.setMfaSecret(null);
                target.setMfaEnabledAt(null);
                target.setLastMfaStep(null);
                recoveryCodes.deleteByUserId(target.getId());
            }
            audit.roleChanged(admin, target, previous);
            sessionRevocation.revokeAllForUser(target.getEmail());
        }
        return target;
    }

    /** Блокировка и разблокировка (п. 4.5.1); при блокировке немедленно отзываются все активные сессии. */
    public User setBlocked(String adminEmail, Long userId, boolean blocked) {
        User admin = accounts.requireByEmail(adminEmail);
        User target = requireUser(userId);
        rejectSelf(admin, target, "Нельзя заблокировать собственную учетную запись");
        if (target.isBlocked() != blocked) {
            target.setBlocked(blocked);
            if (blocked) {
                sessionRevocation.revokeAllForUser(target.getEmail());
            } else {
                target.clearLoginFailures();
            }
            audit.blockChanged(admin, target);
        }
        return target;
    }

    public void ensureAdministrator(String email, String password) {
        String normalized = email.trim().toLowerCase(Locale.ROOT);
        if (users.existsByEmail(normalized)) {
            return;
        }
        User admin = new User(normalized, passwordEncoder.encode(password), UserRole.ADMIN);
        admin.setEmailVerified(true);
        users.save(admin);
        log.info("Создан первичный администратор userId={}", admin.getId());
    }

    private User requireUser(Long id) {
        return users.findById(id).orElseThrow(() -> new NotFoundException("Учетная запись не найдена"));
    }

    private static void rejectSelf(User admin, User target, String message) {
        if (admin.getId().equals(target.getId())) {
            throw new ConflictException(message);
        }
    }
}
