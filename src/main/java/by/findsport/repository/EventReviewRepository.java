package by.findsport.repository;

import by.findsport.domain.CardStatus;
import by.findsport.domain.EventReview;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface EventReviewRepository extends JpaRepository<EventReview, Long> {

    /** Опубликованные отзывы мероприятия — публичная карточка (п. 4.2.12). */
    @EntityGraph(attributePaths = {"user"})
    List<EventReview> findByEventIdAndStatusOrderByCreatedAtDesc(Long eventId, CardStatus status);

    /** Отзыв пользователя на мероприятие: повторный отзыв не создается. */
    Optional<EventReview> findByEventIdAndUserId(Long eventId, Long userId);

    /** История отзывов пользователя. */
    @EntityGraph(attributePaths = {"event"})
    Page<EventReview> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    /** Очередь модерации: сначала самые ранние (п. 4.14.3). */
    @EntityGraph(attributePaths = {"event", "user"})
    Page<EventReview> findByStatusOrderByCreatedAtAsc(CardStatus status, Pageable pageable);

    /** Реестр отзывов для административной панели (п. 4.5.8). */
    @EntityGraph(attributePaths = {"event", "user"})
    Page<EventReview> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /** Счетчик отзывов в статусе (панель модерации и администратора). */
    long countByStatus(CardStatus status);
}
