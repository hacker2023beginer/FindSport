package by.findsport.service;

import by.findsport.config.SessionRevocationService;
import by.findsport.domain.Booking;
import by.findsport.domain.Event;
import by.findsport.domain.EventReview;
import by.findsport.domain.Notification;
import by.findsport.domain.User;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.MfaRecoveryCodeRepository;
import by.findsport.repository.NotificationRepository;
import by.findsport.repository.UserRepository;
import by.findsport.service.command.ProfileCommand;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.NotFoundException;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Личный кабинет: профиль, настройки и согласия, смена пароля, выгрузка персональных данных
 * и удаление/анонимизация учетной записи (ТЗ п. 4.2.5, 4.6.6, 4.10.1–4.10.2, 8.7).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class UserProfileService {

    private final UserRepository users;
    private final BookingRepository bookings;
    private final EventReviewRepository reviews;
    private final NotificationRepository notifications;
    private final MfaRecoveryCodeRepository recoveryCodes;
    private final ReferenceResolver references;
    private final PasswordEncoder passwordEncoder;
    private final SessionRevocationService sessionRevocation;
    private final SecurityAudit audit;
    private final Clock clock;

    @Transactional(readOnly = true)
    public User profile(String email) {
        return requireWithProfile(email);
    }

    public User updateProfile(String email, ProfileCommand command) {
        User user = requireWithProfile(email);
        user.setDisplayName(command.displayName());
        user.setPhone(command.phone());
        user.setRegion(command.regionId() == null ? null : references.region(command.regionId()));
        user.getSportInterests().clear();
        user.getSportInterests().addAll(references.sports(command.sportIds()));
        user.setPreferredLanguage(command.preferredLanguage());
        return user;
    }

    public User updateSettings(String email, boolean personalizationConsent, boolean emailNotifications) {
        User user = requireWithProfile(email);
        user.setPersonalizationConsent(personalizationConsent);
        user.setEmailNotifications(emailNotifications);
        return user;
    }

    public void changePassword(String email, String currentPassword, String newPassword) {
        changePassword(email, currentPassword, newPassword, null);
    }

    public void changePassword(String email, String currentPassword, String newPassword, String currentSessionId) {
        User user = requireWithProfile(email);
        if (!passwordEncoder.matches(currentPassword, user.getPasswordHash())) {
            throw new FieldRejectedException("currentPassword", "Неверный текущий пароль");
        }
        user.setPasswordHash(passwordEncoder.encode(newPassword));
        audit.passwordChanged(user);
        sessionRevocation.revokeForUser(user.getEmail(), currentSessionId);
    }

    /**
     * Удаление учетной записи (ТЗ п. 4.10.2): фиксирует дату, немедленно отзывает все сессии,
     * блокирует дальнейший вход и анонимизирует персональные данные.
     */
    public User requestDeletion(String email) {
        User user = requireWithProfile(email);
        Instant now = clock.instant();
        if (user.getDeletionRequestedAt() == null) {
            user.setDeletionRequestedAt(now);
            audit.deletionRequested(user);
        }
        String originalEmail = user.getEmail();
        user.setEmail("deleted-" + user.getId() + "@findsport.invalid");
        user.setDeletedAt(now);
        user.setBlocked(true);
        user.setDisplayName(null);
        user.setPhone(null);
        user.setRegion(null);
        user.getSportInterests().clear();
        user.setPersonalizationConsent(false);
        user.setEmailNotifications(false);
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        user.setMfaEnabledAt(null);
        user.setLastMfaStep(null);
        user.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
        recoveryCodes.deleteByUserId(user.getId());
        sessionRevocation.revokeAllForUser(originalEmail);
        return user;
    }

    /** Машиночитаемая выгрузка персональных данных пользователя (ТЗ п. 8.7). */
    @Transactional(readOnly = true)
    public PersonalDataExport exportPersonalData(String email) {
        User user = users.findWithExportDataByEmail(email)
                .orElseThrow(() -> new NotFoundException("Учетная запись не найдена"));
        List<Booking> userBookings = bookings.findByUserIdOrderByCreatedAtDesc(user.getId());
        List<EventReview> userReviews = reviews.findByUserIdOrderByCreatedAtDesc(user.getId());
        List<Notification> userNotifications = notifications.findByUserIdOrderByCreatedAtDesc(
                user.getId(), PageRequest.of(0, 500, Sort.by(Sort.Order.desc("createdAt")))).getContent();
        return new PersonalDataExport(
                clock.instant(),
                user,
                List.copyOf(user.getFavoriteEvents()),
                userBookings,
                userReviews,
                userNotifications);
    }

    private User requireWithProfile(String email) {
        return users.findWithProfileByEmail(email)
                .orElseThrow(() -> new NotFoundException("Учетная запись не найдена"));
    }

    public record PersonalDataExport(
            Instant exportedAt,
            User user,
            List<Event> favorites,
            List<Booking> bookings,
            List<EventReview> reviews,
            List<Notification> notifications) {
    }
}
