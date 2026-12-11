package by.findsport.repository;

import by.findsport.domain.Notification;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

    /** Лента уведомлений пользователя (п. 4.6.6). */
    Page<Notification> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    /** Уведомление пользователя по идентификатору — чужое уведомление прочитать нельзя. */
    Optional<Notification> findByIdAndUserId(Long id, Long userId);

    /** Количество непрочитанных уведомлений. */
    long countByUserIdAndReadAtIsNull(Long userId);
}
