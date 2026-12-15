package by.findsport.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Отзыв авторизованного пользователя о мероприятии (ТЗ п. 4.2.12).
 * Публикуется только после одобрения модератором (п. 4.14); до решения отзыв виден
 * только автору и модератору.
 */
@Getter
@Setter
@Entity
@Table(name = "event_review")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class EventReview extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "event_id", nullable = false)
    private Event event;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    /** Оценка от 1 до 5. */
    @Column(nullable = false)
    private short rating;

    @Column(nullable = false, length = 2000)
    private String body;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CardStatus status = CardStatus.ON_MODERATION;

    /** Причина отклонения показывается автору (п. 4.14.3). */
    @Column(name = "rejection_reason")
    private String rejectionReason;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "moderator_id")
    private User moderator;

    @Column(name = "decided_at")
    private Instant decidedAt;

    public EventReview(Event event, User user, short rating, String body) {
        this.event = event;
        this.user = user;
        this.rating = rating;
        this.body = body;
        this.status = CardStatus.ON_MODERATION;
    }

    /** Одобрение модератором — отзыв становится публичным (п. 4.14.3). */
    public void approve(User moderator, Instant moment) {
        this.status = CardStatus.PUBLISHED;
        this.moderator = moderator;
        this.decidedAt = moment;
        this.rejectionReason = null;
    }

    /** Автоматическая публикация при включенной настройке {@code review.auto_publish} (п. 4.2.12). */
    public void publishAutomatically(Instant moment) {
        this.status = CardStatus.PUBLISHED;
        this.moderator = null;
        this.decidedAt = moment;
        this.rejectionReason = null;
    }

    /** Отклонение с обязательной причиной (п. 4.14.3). */
    public void reject(User moderator, String reason, Instant moment) {
        this.status = CardStatus.REJECTED;
        this.rejectionReason = reason;
        this.moderator = moderator;
        this.decidedAt = moment;
    }
}
