package by.findsport.repository;

import by.findsport.domain.User;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.lang.Nullable;

public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    /** E-mail хранится в нижнем регистре — передавайте нормализованное значение. */
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** Профиль со всеми отображаемыми связями (п. 4.10.1). */
    @EntityGraph(attributePaths = {"region", "sportInterests"})
    Optional<User> findWithProfileByEmail(String email);

    /** Профиль с избранным для экспорта личных данных (п. 8.7). */
    @EntityGraph(attributePaths = {"region", "sportInterests", "favoriteEvents"})
    Optional<User> findWithExportDataByEmail(String email);

    Page<User> findAllByOrderByIdAsc(Pageable pageable);

    /** Фильтрованный реестр пользователей для административной панели (п. 4.5.1, 4.5.8). */
    @Override
    Page<User> findAll(@Nullable Specification<User> spec, Pageable pageable);

    /** Подписчики избранного: им сообщают о существенных изменениях карточки (п. 4.9.8). */
    @Query("select u from User u join u.favoriteEvents e where e.id = :eventId")
    List<User> findByFavoriteEventId(@Param("eventId") Long eventId);

    /**
     * Атомарно увеличивает счетчик неуспешных входов (п. 4.2.3): параллельные попытки
     * подбора пароля не теряют инкременты и не конфликтуют по {@code @Version}.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update User u set u.failedLoginAttempts = u.failedLoginAttempts + 1 where u.id = :id")
    void incrementFailedLogins(Long id);

    /** Ограничивает вход, если счетчик достиг порога; счетчик начинается заново после ограничения. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update User u set u.lockedUntil = :until, u.failedLoginAttempts = 0 "
            + "where u.id = :id and u.failedLoginAttempts >= :threshold")
    int lockIfThresholdReached(Long id, int threshold, Instant until);

    /** Сбрасывает и счетчик попыток, и истекшую блокировку. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update User u set u.failedLoginAttempts = 0, u.lockedUntil = null "
            + "where u.id = :id and (u.failedLoginAttempts > 0 or u.lockedUntil is not null)")
    void resetFailedLogins(Long id);
}
