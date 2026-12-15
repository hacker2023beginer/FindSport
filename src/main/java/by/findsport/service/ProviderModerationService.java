package by.findsport.service;

import by.findsport.domain.CardStatus;
import by.findsport.domain.ModerationDecision;
import by.findsport.domain.NotificationType;
import by.findsport.domain.Provider;
import by.findsport.domain.ProviderModeration;
import by.findsport.domain.User;
import by.findsport.repository.ProviderModerationRepository;
import by.findsport.repository.ProviderRepository;
import by.findsport.service.command.ProviderCommand;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.NotFoundException;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Подтверждение профилей организаций и тренеров модератором (ТЗ п. 4.10.5, 4.14.3).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ProviderModerationService {

    private static final String OBJECT = "providerId";

    private final ProviderRepository providers;
    private final ProviderModerationRepository moderations;
    private final UserAccountService accounts;
    private final CardSnapshotService snapshots;
    private final ProviderCardWriter writer;
    private final ModerationAudit audit;
    private final NotificationService notifications;
    private final Clock clock;

    @Transactional(readOnly = true)
    public Page<ProviderModeration> queue(int page, int size) {
        return moderations.findByDecisionIsNull(PageRequest.of(page, size, Sort.by("createdAt", "id")));
    }

    @Transactional(readOnly = true)
    public ProviderModerationReview review(Long providerId) {
        Provider provider = requireProvider(providerId);
        ProviderModeration submission = requirePending(providerId);
        String approved = provider.getStatus() == CardStatus.PUBLISHED
                ? snapshots.snapshot(ProviderCommand.of(provider).normalized())
                : null;
        return new ProviderModerationReview(provider, submission, approved,
                snapshots.changedFields(approved, submission.getSnapshot()));
    }

    public Provider approve(String moderatorEmail, Long providerId) {
        User moderator = accounts.requireByEmail(moderatorEmail);
        Provider provider = requireProvider(providerId);
        ProviderModeration submission = requirePending(providerId);
        Instant now = clock.instant();
        submission.decide(ModerationDecision.APPROVED, null, moderator, now);
        writer.apply(provider, snapshots.read(submission.getSnapshot(), ProviderCommand.class));
        provider.setStatus(CardStatus.PUBLISHED);
        provider.setRejectionReason(null);
        if (provider.getPublishedAt() == null) {
            provider.setPublishedAt(now);
        }
        audit.approved(OBJECT, providerId, moderator);

        User owner = provider.getOwner();
        if (owner != null) {
            String title = provider.getName().get(owner.getPreferredLanguage());
            notifications.notifyLocalized(owner, NotificationType.MODERATION_DECISION,
                    "notification.moderation.approved.title", new Object[]{title},
                    "notification.moderation.approved.body", new Object[]{title},
                    "/providers/" + providerId);
        }
        return provider;
    }

    public Provider reject(String moderatorEmail, Long providerId, String reason) {
        User moderator = accounts.requireByEmail(moderatorEmail);
        Provider provider = requireProvider(providerId);
        String trimmed = reason.trim();
        requirePending(providerId).decide(ModerationDecision.REJECTED, trimmed, moderator, clock.instant());
        if (provider.getStatus() == CardStatus.ON_MODERATION) {
            provider.setStatus(CardStatus.REJECTED);
            provider.setRejectionReason(trimmed);
        }
        audit.rejected(OBJECT, providerId, moderator);

        User owner = provider.getOwner();
        if (owner != null) {
            String title = provider.getName().get(owner.getPreferredLanguage());
            notifications.notifyLocalized(owner, NotificationType.MODERATION_DECISION,
                    "notification.moderation.rejected.title", new Object[]{title},
                    "notification.moderation.rejected.body", new Object[]{title, trimmed},
                    "/provider/profiles");
        }
        return provider;
    }

    @Transactional(readOnly = true)
    public List<ProviderModeration> history(Long providerId) {
        requireProvider(providerId);
        return moderations.findByProviderIdOrderByIdDesc(providerId);
    }

    private Provider requireProvider(Long providerId) {
        return providers.findWithDetailsById(providerId)
                .orElseThrow(() -> new NotFoundException("Профиль поставщика не найден"));
    }

    private ProviderModeration requirePending(Long providerId) {
        return moderations.findFirstByProviderIdAndDecisionIsNull(providerId)
                .orElseThrow(() -> new ConflictException("Профиль не ожидает решения модератора"));
    }
}
