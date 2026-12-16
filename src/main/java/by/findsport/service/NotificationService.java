package by.findsport.service;

import by.findsport.domain.Language;
import by.findsport.domain.Notification;
import by.findsport.domain.NotificationType;
import by.findsport.domain.User;
import by.findsport.repository.NotificationRepository;
import by.findsport.service.exception.NotFoundException;
import by.findsport.service.mail.NotificationMailService;
import java.time.Clock;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * Уведомления пользователя внутри Платформы (включая SSE в реальном времени) и по электронной почте
 * на языке пользователя (ТЗ п. 4.2.11, 4.6.6, 4.2.16).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class NotificationService {

    private final NotificationRepository notifications;
    private final NotificationMailService mail;
    private final NotificationSseRegistry sse;
    private final MessageSource messages;
    private final Clock clock;

    /** Уведомление по ключам локализации на языке получателя. */
    public void notifyLocalized(User user, NotificationType type, String titleKey, Object[] titleArgs,
                                String bodyKey, Object[] bodyArgs, String link) {
        Locale locale = user.getPreferredLanguage() == Language.EN ? Locale.ENGLISH : Locale.of("ru");
        String title = messages.getMessage(titleKey, titleArgs, locale);
        String body = messages.getMessage(bodyKey, bodyArgs, locale);
        notify(user, type, title, body, link);
    }

    /** Уведомление в Платформе, SSE-пуш и (если разрешено) асинхронное письмо после коммита. */
    public void notify(User user, NotificationType type, String title, String body, String link) {
        Notification saved = notifications.save(new Notification(user, type, title, body, link));
        Long userId = user.getId();
        boolean sendMail = user.isEmailNotifications() && !user.isDeleted();
        String mailBody = body == null ? title : body;
        Runnable afterCommit = () -> {
            sse.push(userId, Map.of(
                    "id", saved.getId() == null ? 0L : saved.getId(),
                    "type", type.name(),
                    "title", title,
                    "body", mailBody,
                    "link", link == null ? "" : link));
            if (sendMail) {
                mail.sendAsync(user, title, mailBody, link);
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            afterCommit.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                afterCommit.run();
            }
        });
    }

    @Transactional(readOnly = true)
    public Page<Notification> list(Long userId, int page, int size) {
        return notifications.findByUserIdOrderByCreatedAtDesc(userId,
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("id"))));
    }

    @Transactional(readOnly = true)
    public long unreadCount(Long userId) {
        return notifications.countByUserIdAndReadAtIsNull(userId);
    }

    public void markRead(Long userId, Long notificationId) {
        Notification notification = notifications.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new NotFoundException("Уведомление не найдено"));
        notification.markRead(Instant.now(clock));
    }

    public void markAllRead(Long userId) {
        notifications.markAllRead(userId, Instant.now(clock));
    }
}
