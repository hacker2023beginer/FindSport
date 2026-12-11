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
 * Уведомление о существенных изменениях карточки мероприятия: зарегистрированные участники
 * и подписчики избранного узнают об изменении даты, времени или места (ТЗ п. 4.9.8, 4.9.9).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class EventChangeNotifier {

    private final BookingRepository bookings;
    private final UserRepository users;
    private final NotificationService notifications;

    /**
     * @param changes описание изменений для пользователя, например «дата и время проведения»
     */
    public void notifyAboutChanges(Event event, String changes) {
        String title = "Мероприятие «" + event.getTitle().getRu() + "» изменено";
        String body = "Организатор изменил " + changes + ". Посмотрите новые условия участия.";
        String link = "/event.html?id=" + event.getId();
        Set<Long> notified = new LinkedHashSet<>();
        for (User participant : participants(event)) {
            notifications.notify(participant, NotificationType.EVENT_CHANGED, title, body, link);
            notified.add(participant.getId());
        }
        for (User subscriber : subscribers(event)) {
            if (notified.add(subscriber.getId())) {
                notifications.notify(subscriber, NotificationType.EVENT_CHANGED, title, body, link);
            }
        }
    }

    /** Участники с активной заявкой (п. 4.9.9). */
    private List<User> participants(Event event) {
        return bookings.findByEventIdAndStatusIn(event.getId(), SEAT_TAKING_STATUSES).stream()
                .map(booking -> booking.getUser())
                .toList();
    }

    /** Подписчики избранного (п. 4.9.8). */
    private List<User> subscribers(Event event) {
        return users.findByFavoriteEventId(event.getId());
    }
}
