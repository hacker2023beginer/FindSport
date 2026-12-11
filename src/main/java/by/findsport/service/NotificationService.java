package by.findsport.service;

import by.findsport.domain.Notification;
import by.findsport.domain.NotificationType;
import by.findsport.domain.User;
import by.findsport.repository.NotificationRepository;
import by.findsport.service.exception.NotFoundException;
import by.findsport.service.mail.NotificationMailService;
import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Уведомления пользователя внутри Платформы и письма о них (ТЗ п. 4.2.11, 4.6.6).
 * Письмо отправляется только после успешного сохранения заявки и только если пользователь
 * разрешил уведомления по электронной почте (п. 4.2.5); недоступность почты не влияет
 * на основной сценарий (п. 4.2.16).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

    private final NotificationRepository notifications;
    private final NotificationMailService mail;
    private final Clock clock;

    /** Уведомление в Платформе и, при разрешении пользователя, письмо (п. 4.2.11). */
    public void notify(User user, NotificationType type, String title, String body, String link) {
        notifications.save(new Notification(user, type, title, body, link));
        if (user.isEmailNotifications()) {
            sendAfterCommit(user, title, body == null ? title : body);
        }
    }

    @Transactional(readOnly = true)
    public Page<Notification> list(Long userId, int page, int size) {
        return notifications.findByUserIdOrderByCreatedAtDesc(userId,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notifications.countByUserIdAndReadAtIsNull(userId);
    }

    /** Отметка прочтения: чужое уведомление прочитать нельзя. */
    public void markRead(Long userId, Long notificationId) {
        Notification notification = notifications.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new NotFoundException("Уведомление не найдено"));
        notification.markRead(Instant.now(clock));
    }

    /** Отметка всех уведомлений прочитанными. */
    public void markAllRead(Long userId) {
        notifications.findByUserIdOrderByCreatedAtDesc(userId, PageRequest.of(0, 500)).forEach(
                notification -> notification.markRead(Instant.now(clock)));
    }

    /** Письмо уходит только после фиксации изменения в БД: откат транзакции письма не отменяет. */
    private void sendAfterCommit(User user, String title, String body) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            mail.send(user, title, body);
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                mail.send(user, title, body);
            }
        });
    }
}
