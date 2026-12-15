package by.findsport.repository;

import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Пагинация выполняется по «плоскому» запросу, а коллекции догружаются вторым запросом
 * {@link #findWithDetailsByIdIn}: fetch join коллекций вместе с LIMIT привел бы к пагинации в памяти,
 * а ленивая загрузка в цикле — к N+1.
 */
public interface EventRepository extends JpaRepository<Event, Long>, JpaSpecificationExecutor<Event> {

    @EntityGraph(attributePaths = {"provider", "region", "sports", "offers"})
    List<Event> findWithDetailsByIdIn(Collection<Long> ids);

    @EntityGraph(attributePaths = {"provider", "region"})
    Page<Event> findAllWithProviderBy(Pageable pageable);

    @EntityGraph(attributePaths = {"provider", "provider.owner", "region", "sports", "offers"})
    Optional<Event> findWithDetailsById(Long id);

    @EntityGraph(attributePaths = {"provider"})
    List<Event> findByProviderIdAndStatus(Long providerId, CardStatus status);

    @EntityGraph(attributePaths = {"provider"})
    Page<Event> findByStatus(CardStatus status, Pageable pageable);

    /** Счетчик опубликованных карточек для административной панели (п. 4.5.6). */
    long countByStatus(CardStatus status);

    @EntityGraph(attributePaths = {"provider"})
    Page<Event> findByProviderOwnerId(Long ownerId, Pageable pageable);

    /** Опубликованные мероприятия поставщика — для показателя заявок в кабинете (п. 4.6.7). */
    @EntityGraph(attributePaths = {"provider", "offers"})
    List<Event> findByProviderIdAndStatusOrderByIdAsc(Long providerId, CardStatus status);

    /**
     * Блокировка строки мероприятия при подаче заявки: одновременные заявки на последнее место
     * обрабатываются последовательно, поэтому лимит участников не превышается (п. 4.9.7, 4.1.10).
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select e from Event e where e.id = :id")
    Optional<Event> findByIdForUpdate(@Param("id") Long id);
}
