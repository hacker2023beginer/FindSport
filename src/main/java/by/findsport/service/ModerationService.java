package by.findsport.service;

import by.findsport.domain.Address;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventMedia;
import by.findsport.domain.EventModeration;
import by.findsport.domain.ModerationDecision;
import by.findsport.domain.NotificationType;
import by.findsport.domain.User;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventRepository;
import by.findsport.service.command.EventCommand;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.NotFoundException;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Панель модератора (ТЗ п. 4.5.4, 4.14.3): очередь, сравнение версий, одобрение и отклонение с причиной,
 * уведомление автора и участников.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ModerationService {

    private static final String OBJECT = "eventId";

    private final EventRepository events;
    private final EventModerationRepository moderations;
    private final UserAccountService accounts;
    private final CardSnapshotService snapshots;
    private final EventCardWriter writer;
    private final EventMediaService media;
    private final ModerationChecks checks;
    private final ModerationAudit audit;
    private final EventChangeNotifier changeNotifier;
    private final NotificationService notifications;
    private final Clock clock;

    @Transactional(readOnly = true)
    public Page<EventModeration> queue(int page, int size) {
        return moderations.findByDecisionIsNull(PageRequest.of(page, size, Sort.by("createdAt", "id")));
    }

    @Transactional(readOnly = true)
    public ModerationReview review(Long eventId) {
        Event event = requireEvent(eventId);
        EventModeration submission = requirePending(eventId);
        String approved = event.getStatus() == CardStatus.PUBLISHED
                ? snapshots.snapshot(EventCommand.of(event).normalized())
                : null;
        List<EventMedia> materials = media.listAll(eventId);
        return new ModerationReview(event, submission, approved,
                snapshots.changedFields(approved, submission.getSnapshot()), materials,
                checks.check(snapshots.read(submission.getSnapshot(), EventCommand.class), materials));
    }

    public Event approve(String moderatorEmail, Long eventId) {
        User moderator = accounts.requireByEmail(moderatorEmail);
        Event event = requireEvent(eventId);
        EventModeration submission = requirePending(eventId);
        if (!event.hasConfirmedProvider()) {
            throw new ConflictException("Профиль организатора не подтвержден — сначала одобрите профиль поставщика");
        }
        Instant now = clock.instant();
        boolean wasPublished = event.getStatus() == CardStatus.PUBLISHED;
        OffsetDateTime previousStart = event.getStartsAt();
        OffsetDateTime previousEnd = event.getEndsAt();
        Long previousRegionId = event.getRegion().getId();
        Address previousAddress = event.getAddress();
        submission.decide(ModerationDecision.APPROVED, null, moderator, now);
        writer.apply(event, snapshots.read(submission.getSnapshot(), EventCommand.class));
        media.publishPending(eventId, moderator);
        event.setStatus(CardStatus.PUBLISHED);
        event.setRejectionReason(null);
        if (event.getPublishedAt() == null) {
            event.setPublishedAt(now);
        }
        audit.approved(OBJECT, eventId, moderator);

        User owner = event.getProvider().getOwner();
        if (owner != null) {
            String ownerTitle = event.getTitle().get(owner.getPreferredLanguage());
            notifications.notifyLocalized(owner, NotificationType.MODERATION_DECISION,
                    "notification.moderation.approved.title", new Object[]{ownerTitle},
                    "notification.moderation.approved.body", new Object[]{ownerTitle},
                    "/events/" + eventId);
        }

        if (wasPublished) {
            notifyParticipants(event, previousStart, previousEnd, previousRegionId, previousAddress);
        }
        return event;
    }

    private void notifyParticipants(Event event, OffsetDateTime previousStart, OffsetDateTime previousEnd,
                                    Long previousRegionId, Address previousAddress) {
        boolean timeChanged = !Objects.equals(previousStart, event.getStartsAt())
                || !Objects.equals(previousEnd, event.getEndsAt());
        boolean placeChanged = !Objects.equals(previousRegionId, event.getRegion().getId())
                || !Objects.equals(previousAddress, event.getAddress());
        if (!timeChanged && !placeChanged) {
            return;
        }
        String changesRu = timeChanged && placeChanged ? "дата, время и место проведения"
                : timeChanged ? "дата и время проведения" : "место проведения";
        String changesEn = timeChanged && placeChanged ? "date, time, and location"
                : timeChanged ? "date and time" : "location";
        changeNotifier.notifyAboutChanges(event, changesRu, changesEn);
    }

    public Event reject(String moderatorEmail, Long eventId, String reason) {
        User moderator = accounts.requireByEmail(moderatorEmail);
        Event event = requireEvent(eventId);
        String trimmed = reason.trim();
        requirePending(eventId).decide(ModerationDecision.REJECTED, trimmed, moderator, clock.instant());
        if (event.getStatus() == CardStatus.ON_MODERATION) {
            event.setStatus(CardStatus.REJECTED);
            event.setRejectionReason(trimmed);
        }
        audit.rejected(OBJECT, eventId, moderator);

        User owner = event.getProvider().getOwner();
        if (owner != null) {
            String ownerTitle = event.getTitle().get(owner.getPreferredLanguage());
            notifications.notifyLocalized(owner, NotificationType.MODERATION_DECISION,
                    "notification.moderation.rejected.title", new Object[]{ownerTitle},
                    "notification.moderation.rejected.body", new Object[]{ownerTitle, trimmed},
                    "/provider/events");
        }
        return event;
    }

    @Transactional(readOnly = true)
    public List<EventModeration> history(Long eventId) {
        requireEvent(eventId);
        return moderations.findByEventIdOrderByIdDesc(eventId);
    }

    private Event requireEvent(Long eventId) {
        return events.findWithDetailsById(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
    }

    private EventModeration requirePending(Long eventId) {
        return moderations.findFirstByEventIdAndDecisionIsNull(eventId)
                .orElseThrow(() -> new ConflictException("Карточка не ожидает решения модератора"));
    }
}
