package by.findsport.repository;

import by.findsport.domain.Booking;
import by.findsport.domain.BookingStatus;
import java.util.Collection;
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

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {

    /** Количество занятых мест для проверки лимита участников (п. 4.9.7). */
    long countByEventIdAndStatusIn(Long eventId, Collection<BookingStatus> statuses);

    /** История заявок пользователя (п. 4.2.5). */
    @EntityGraph(attributePaths = {"event", "offer"})
    Page<Booking> findByUserId(Long userId, Pageable pageable);

    /** Все заявки пользователя для экспорта личных данных (п. 8.7). */
    @EntityGraph(attributePaths = {"event", "offer"})
    List<Booking> findByUserIdOrderByCreatedAtDesc(Long userId);

    /** Поступившие заявки на мероприятие для обработки поставщиком (п. 4.2.10). */
    @EntityGraph(attributePaths = {"event", "user", "offer"})
    Page<Booking> findByEventId(Long eventId, Pageable pageable);

    /** Заявки поставщика по всем его мероприятиям (п. 4.2.10, 4.6.7). */
    @EntityGraph(attributePaths = {"event", "user", "offer"})
    Page<Booking> findByEventProviderOwnerId(Long ownerId, Pageable pageable);

    /** Все заявки платформы — реестр администратора (п. 4.5.6, 4.5.8). */
    @EntityGraph(attributePaths = {"event", "event.provider", "user", "offer"})
    Page<Booking> findAllBy(Pageable pageable);

    /** Фильтрованный реестр заявок администратора по статусу, дате и поставщику (п. 4.5.8). */
    @Override
    @EntityGraph(attributePaths = {"event", "event.provider", "user", "offer"})
    Page<Booking> findAll(@Nullable Specification<Booking> spec, Pageable pageable);

    /**
     * Активная заявка пользователя на мероприятие: повторная подача запрещена (п. 4.2.9),
     * после отмены или отклонения заявку можно подать заново.
     */
    boolean existsByEventIdAndUserIdAndStatusIn(Long eventId, Long userId, Collection<BookingStatus> statuses);

    /** Количество заявок на предложение: предложение с заявками удалить нельзя (п. 4.2.10). */
    long countByOfferId(Long offerId);

    /** Пакетный подсчет заявок по предложениям без N+1. */
    @Query("select b.offer.id, count(b) from Booking b where b.offer.id in :offerIds group by b.offer.id")
    List<Object[]> countByOfferIdIn(@Param("offerIds") Collection<Long> offerIds);

    /** Счетчики реестра заявок для административной панели (п. 4.5.6). */
    long countByStatusIn(Collection<BookingStatus> statuses);

    /** Заявка с деталями для обработки организатором без LazyInitializationException. */
    @EntityGraph(attributePaths = {"event", "event.provider", "event.provider.owner", "user", "offer"})
    Optional<Booking> findWithDetailsById(Long id);

    /** Заявка пользователя по идентификатору — чужую заявку отменить нельзя. */
    @EntityGraph(attributePaths = {"event", "event.provider", "event.provider.owner", "user", "offer"})
    Optional<Booking> findByIdAndUserId(Long id, Long userId);

    /** Зарегистрированные участники мероприятия: им рассылается уведомление об изменении (п. 4.9.9). */
    @EntityGraph(attributePaths = {"user"})
    List<Booking> findByEventIdAndStatusIn(Long eventId, Collection<BookingStatus> statuses);
}
