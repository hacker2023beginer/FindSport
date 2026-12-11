package by.findsport.service;

import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventReview;
import by.findsport.domain.User;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.EventRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.ForbiddenException;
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
 * Отзывы авторизованных пользователей о мероприятиях (ТЗ п. 4.2.12).
 * Отзыв публикуется только после одобрения модератором (п. 4.14); автор видит
 * решение и причину отклонения.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class ReviewService {

    private final EventReviewRepository reviews;
    private final EventRepository events;
    private final UserAccountService accounts;
    private final Clock clock;

    /** Подача отзыва: отзыв сразу уходит на модерацию (п. 4.2.12, 4.14.1). */
    public EventReview submit(String userEmail, Long eventId, short rating, String body) {
        User user = accounts.requireByEmail(userEmail);
        Event event = events.findById(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (event.getStatus() != CardStatus.PUBLISHED) {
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
        return reviews.save(new EventReview(event, user, rating, body.trim()));
    }

    /** Опубликованные отзывы мероприятия — публичная карточка. */
    @Transactional(readOnly = true)
    public List<EventReview> published(Long eventId) {
        return reviews.findByEventIdAndStatusOrderByCreatedAtDesc(eventId, CardStatus.PUBLISHED);
    }

    /** История отзывов пользователя (п. 4.2.5). */
    @Transactional(readOnly = true)
    public Page<EventReview> own(String userEmail, int page, int size) {
        User user = accounts.requireByEmail(userEmail);
        return reviews.findByUserIdOrderByCreatedAtDesc(user.getId(),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"))));
    }

    /** Очередь модерации отзывов (п. 4.14.3). */
    @Transactional(readOnly = true)
    public Page<EventReview> queue(int page, int size) {
        return reviews.findByStatusOrderByCreatedAtAsc(CardStatus.ON_MODERATION,
                PageRequest.of(page, size, Sort.by(Sort.Order.asc("createdAt"))));
    }

    /** Одобрение отзыва модератором — отзыв становится публичным. */
    public EventReview approve(String moderatorEmail, Long reviewId) {
        User moderator = accounts.requireByEmail(moderatorEmail);
        EventReview review = requirePending(reviewId);
        review.approve(moderator, Instant.now(clock));
        return review;
    }

    /** Отклонение отзыва с обязательной причиной (п. 4.14.3). */
    public EventReview reject(String moderatorEmail, Long reviewId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new FieldRejectedException("reason", "Укажите причину отклонения");
        }
        User moderator = accounts.requireByEmail(moderatorEmail);
        EventReview review = requirePending(reviewId);
        review.reject(moderator, reason.trim(), Instant.now(clock));
        return review;
    }

    /** Реестр отзывов для административной панели (п. 4.5.8). */
    @Transactional(readOnly = true)
    public Page<EventReview> all(int page, int size) {
        return reviews.findAllByOrderByCreatedAtDesc(
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"))));
    }

    private EventReview requirePending(Long reviewId) {
        EventReview review = reviews.findById(reviewId)
                .orElseThrow(() -> new NotFoundException("Отзыв не найден"));
        if (review.getStatus() != CardStatus.ON_MODERATION) {
            throw new ConflictException("Отзыв уже рассмотрен");
        }
        return review;
    }

    /** Отзыв может удалить только автор или модератор. */
    public void delete(String userEmail, Long reviewId) {
        User user = accounts.requireByEmail(userEmail);
        EventReview review = reviews.findById(reviewId)
                .orElseThrow(() -> new NotFoundException("Отзыв не найден"));
        if (!review.getUser().getId().equals(user.getId()) && !user.canManageAnyCard()) {
            throw new ForbiddenException("Нет прав удалить этот отзыв");
        }
        reviews.delete(review);
    }
}
