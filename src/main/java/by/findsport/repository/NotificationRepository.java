package by.findsport.repository;

import by.findsport.domain.Notification;
import java.time.Instant;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /** Лента уведомлений пользователя (п. 4.6.6). */
    Page<Notification> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    /** Уведомление пользователя по идентификатору — чужое уведомление прочитать нельзя. */
    Optional<Notification> findByIdAndUserId(Long id, Long userId);

    /** Количество непрочитанных уведомлений. */
    long countByUserIdAndReadAtIsNull(Long userId);

    /** Отметка всех уведомлений прочитанными одним запросом: количество не ограничено. */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update Notification n set n.readAt = :moment where n.user.id = :userId and n.readAt is null")
    int markAllRead(@Param("userId") Long userId, @Param("moment") Instant moment);
}
