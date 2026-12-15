package by.findsport.service;

import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventReview;
import by.findsport.domain.NotificationType;
import by.findsport.domain.User;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.ForbiddenException;
import by.findsport.service.exception.NotFoundException;
import jakarta.persistence.criteria.Predicate;
import java.time.Clock;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Отзывы авторизованных пользователей о мероприятиях (ТЗ п. 4.2.12, 4.14.3).
 * Учитывает административную настройку {@code review.auto_publish} и уведомляет автора о решении модератора.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ReviewService {

    private final EventReviewRepository reviews;
    private final EventRepository events;
    private final UserAccountService accounts;
    private final PlatformSettingsService settings;
    private final NotificationService notifications;
    private final Clock clock;

    public EventReview submit(String userEmail, Long eventId, short rating, String body) {
        User user = accounts.requireByEmail(userEmail);
        Event event = events.findWithDetailsById(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (event.getStatus() != CardStatus.PUBLISHED || !event.hasConfirmedProvider()) {
            throw new NotFoundException("Мероприятие не найдено");
        }
        if (rating < 1 || rating > 5) {
            throw new FieldRejectedException("rating", "Оценка должна быть от 1 до 5");
        }
        if (body == null || body.isBlank()) {
            throw new FieldRejectedException("body", "Напишите текст отзыва");
        }
        if (reviews.findByEventIdAndUserId(eventId, user.getId()).isPresent()) {
            throw new ConflictException("Вы уже оставляли отзыв об этом мероприятии");
        }
        EventReview review = new EventReview(event, user, rating, body.trim());
        if (settings.isReviewAutoPublish()) {
            review.publishAutomatically(Instant.now(clock));
        }
        return reviews.save(review);
    }

    @Transactional(readOnly = true)
    public Page<EventReview> published(Long eventId, int page, int size) {
        Event event = events.findWithDetailsById(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (event.getStatus() != CardStatus.PUBLISHED || !event.hasConfirmedProvider()) {
            throw new NotFoundException("Мероприятие не найдено");
        }
        return reviews.findByEventIdAndStatus(eventId, CardStatus.PUBLISHED,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
    }

    @Transactional(readOnly = true)
    public Double averageRating(Long eventId) {
        return reviews.averagePublishedRating(eventId);
    }

    @Transactional(readOnly = true)
    public Page<EventReview> own(String userEmail, int page, int size) {
        User user = accounts.requireByEmail(userEmail);
        return reviews.findByUserId(user.getId(),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
    }

    @Transactional(readOnly = true)
    public Page<EventReview> queue(int page, int size) {
        return reviews.findByStatus(CardStatus.ON_MODERATION,
                PageRequest.of(page, size, Sort.by(Sort.Order.asc("createdAt"), Sort.Order.asc("id"))));
    }

    public EventReview approve(String moderatorEmail, Long reviewId) {
        User moderator = accounts.requireByEmail(moderatorEmail);
        EventReview review = requirePending(reviewId);
        review.approve(moderator, Instant.now(clock));
        String title = review.getEvent().getTitle().get(review.getUser().getPreferredLanguage());
        notifications.notifyLocalized(review.getUser(), NotificationType.MODERATION_DECISION,
                "notification.review.approved.title", new Object[]{title},
                "notification.review.approved.body", new Object[]{title},
                "/events/" + review.getEvent().getId());
        return review;
    }

    public EventReview reject(String moderatorEmail, Long reviewId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new FieldRejectedException("reason", "Укажите причину отклонения");
        }
        User moderator = accounts.requireByEmail(moderatorEmail);
        EventReview review = requirePending(reviewId);
        String trimmed = reason.trim();
        review.reject(moderator, trimmed, Instant.now(clock));
        String title = review.getEvent().getTitle().get(review.getUser().getPreferredLanguage());
        notifications.notifyLocalized(review.getUser(), NotificationType.MODERATION_DECISION,
                "notification.review.rejected.title", new Object[]{title},
                "notification.review.rejected.body", new Object[]{title, trimmed},
                "/events/" + review.getEvent().getId());
        return review;
    }

    @Transactional(readOnly = true)
    public Page<EventReview> forAdmin(CardStatus status, Long moderatorId, Instant from, Instant to,
                                      int page, int size) {
        Specification<EventReview> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (moderatorId != null) {
                predicates.add(cb.equal(root.get("moderator").get("id"), moderatorId));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return reviews.findAll(spec,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
    }

    public void delete(String userEmail, Long reviewId) {
        User user = accounts.requireByEmail(userEmail);
        EventReview review = reviews.findWithDetailsById(reviewId)
                .orElseThrow(() -> new NotFoundException("Отзыв не найден"));
        if (!review.getUser().getId().equals(user.getId()) && !user.canManageAnyCard()) {
            throw new ForbiddenException("Нет прав удалить этот отзыв");
        }
        reviews.delete(review);
    }

    private EventReview requirePending(Long reviewId) {
        EventReview review = reviews.findWithDetailsById(reviewId)
                .orElseThrow(() -> new NotFoundException("Отзыв не найден"));
        if (review.getStatus() != CardStatus.ON_MODERATION) {
            throw new ConflictException("Отзыв уже рассмотрен");
        }
        return review;
    }
}
