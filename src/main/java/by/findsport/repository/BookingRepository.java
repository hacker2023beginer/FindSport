package by.findsport.repository;

import by.findsport.domain.Booking;
import by.findsport.domain.BookingStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BookingRepository extends JpaRepository<Booking, Long> {

    /** Количество занятых мест для проверки лимита участников (п. 4.9.7). */
    long countByEventIdAndStatusIn(Long eventId, Collection<BookingStatus> statuses);

    /** История заявок пользователя (п. 4.2.5). */
    @EntityGraph(attributePaths = {"event", "offer"})
    Page<Booking> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    /** Поступившие заявки на мероприятие для обработки поставщиком (п. 4.2.10). */
    @EntityGraph(attributePaths = {"user", "offer"})
    Page<Booking> findByEventIdOrderByCreatedAtDesc(Long eventId, Pageable pageable);

    /** Заявки поставщика по всем его мероприятиям (п. 4.2.10, 4.6.7). */
    @EntityGraph(attributePaths = {"event", "user", "offer"})
    Page<Booking> findByEventProviderOwnerIdOrderByCreatedAtDesc(Long ownerId, Pageable pageable);

    /** Все заявки платформы — реестр администратора (п. 4.5.6, 4.5.8). */
    @EntityGraph(attributePaths = {"event", "user", "offer"})
    Page<Booking> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /**
     * Активная заявка пользователя на мероприятие: повторная подача запрещена (п. 4.2.9),
     * после отмены или отклонения заявку можно подать заново.
     */
    boolean existsByEventIdAndUserIdAndStatusIn(Long eventId, Long userId, Collection<BookingStatus> statuses);

    /** Количество заявок на предложение: предложение с заявками удалить нельзя (п. 4.2.10). */
    long countByOfferId(Long offerId);

    /** Счетчики реестра заявок для административной панели (п. 4.5.6). */
    long countByStatusIn(Collection<BookingStatus> statuses);

    /** Заявка пользователя по идентификатору — чужую заявку отменить нельзя. */
    Optional<Booking> findByIdAndUserId(Long id, Long userId);

    /** Зарегистрированные участники мероприятия: им рассылается уведомление об изменении (п. 4.9.9). */
    @EntityGraph(attributePaths = {"user"})
    List<Booking> findByEventIdAndStatusIn(Long eventId, Collection<BookingStatus> statuses);
}
