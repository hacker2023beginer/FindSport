package by.findsport.repository;

import by.findsport.domain.CardStatus;
import by.findsport.domain.EventReview;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;

public interface EventReviewRepository extends JpaRepository<EventReview, Long>,
        JpaSpecificationExecutor<EventReview> {

    /** Опубликованные отзывы мероприятия — публичная карточка (п. 4.2.12). */
    @EntityGraph(attributePaths = {"event", "user"})
    Page<EventReview> findByEventIdAndStatus(Long eventId, CardStatus status, Pageable pageable);

    /** Все опубликованные отзывы мероприятия. */
    @EntityGraph(attributePaths = {"event", "user"})
    List<EventReview> findByEventIdAndStatusOrderByCreatedAtDesc(Long eventId, CardStatus status);

    /** Средняя оценка опубликованных отзывов мероприятия. */
    @Query("select avg(r.rating) from EventReview r where r.event.id = :eventId and r.status = 'PUBLISHED'")
    Double averagePublishedRating(@Param("eventId") Long eventId);

    /** Отзыв с деталями для модерации без LazyInitializationException. */
    @EntityGraph(attributePaths = {"event", "user", "moderator"})
    Optional<EventReview> findWithDetailsById(Long id);

    /** Отзыв пользователя на мероприятие: повторный отзыв не создается. */
    Optional<EventReview> findByEventIdAndUserId(Long eventId, Long userId);

    /** История отзывов пользователя. */
    @EntityGraph(attributePaths = {"event", "user"})
    Page<EventReview> findByUserId(Long userId, Pageable pageable);

    /** Все отзывы пользователя для экспорта личных данных (п. 8.7). */
    @EntityGraph(attributePaths = {"event", "user"})
    List<EventReview> findByUserIdOrderByCreatedAtDesc(Long userId);

    /** Очередь модерации (п. 4.14.3). */
    @EntityGraph(attributePaths = {"event", "user"})
    Page<EventReview> findByStatus(CardStatus status, Pageable pageable);

    /** Фильтрованный реестр отзывов для административной панели (п. 4.5.8). */
    @Override
    @EntityGraph(attributePaths = {"event", "user", "moderator"})
    Page<EventReview> findAll(@Nullable Specification<EventReview> spec, Pageable pageable);

    /** Счетчик отзывов в статусе (панель модерации и администратора). */
    long countByStatus(CardStatus status);
}
