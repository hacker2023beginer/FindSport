package by.findsport.service;

import static by.findsport.repository.EventSpecifications.SEAT_TAKING_STATUSES;

import by.findsport.domain.Event;
import by.findsport.domain.NotificationType;
import by.findsport.domain.User;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.UserRepository;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Уведомление участников и подписчиков избранного о существенных изменениях или архивировании
 * карточки мероприятия (ТЗ п. 4.9.8, 4.9.9, 4.5.5).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class EventChangeNotifier {

    private final BookingRepository bookings;
    private final UserRepository users;
    private final NotificationService notifications;

    public void notifyAboutChanges(Event event, String changesRu, String changesEn) {
        String link = "/events/" + event.getId();
        for (User recipient : uniqueRecipients(event)) {
            String title = event.getTitle().get(recipient.getPreferredLanguage());
            String changes = recipient.getPreferredLanguage() == by.findsport.domain.Language.EN ? changesEn : changesRu;
            notifications.notifyLocalized(recipient, NotificationType.EVENT_CHANGED,
                    "notification.event.changed.title", new Object[]{title},
                    "notification.event.changed.body", new Object[]{title, changes},
                    link);
        }
    }

    public void notifyAboutArchive(Event event) {
        for (User recipient : uniqueRecipients(event)) {
            String title = event.getTitle().get(recipient.getPreferredLanguage());
            notifications.notifyLocalized(recipient, NotificationType.EVENT_CHANGED,
                    "notification.event.archived.title", new Object[]{title},
                    "notification.event.archived.body", new Object[]{title},
                    "/account/bookings");
        }
    }

    private List<User> uniqueRecipients(Event event) {
        Set<Long> seen = new LinkedHashSet<>();
        java.util.ArrayList<User> recipients = new java.util.ArrayList<>();
        for (var booking : bookings.findByEventIdAndStatusIn(event.getId(), SEAT_TAKING_STATUSES)) {
            if (seen.add(booking.getUser().getId())) {
                recipients.add(booking.getUser());
            }
        }
        for (User subscriber : users.findByFavoriteEventId(event.getId())) {
            if (seen.add(subscriber.getId())) {
                recipients.add(subscriber);
            }
        }
        return recipients;
    }
}
