package by.findsport.service;

import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.User;
import by.findsport.repository.EventRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.NotFoundException;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Избранные мероприятия пользователя (ТЗ п. 4.2.5, 4.6.6, 4.9.8).
 * В избранное добавляются только опубликованные карточки.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class FavoriteService {

    private final UserAccountService accounts;
    private final EventRepository events;

    /** Список избранного с полными данными карточек. */
    @Transactional(readOnly = true)
    public List<Event> list(String userEmail) {
        User user = accounts.requireByEmail(userEmail);
        List<Long> ids = user.getFavoriteEvents().stream().map(Event::getId).sorted().toList();
        if (ids.isEmpty()) {
            return List.of();
        }
        return events.findWithDetailsByIdIn(ids).stream()
                .filter(event -> event.getStatus() == CardStatus.PUBLISHED && event.hasConfirmedProvider())
                .sorted((left, right) -> right.getStartsAt().compareTo(left.getStartsAt()))
                .toList();
    }

    /** Добавление мероприятия в избранное (п. 4.9.8). */
    public void add(String userEmail, Long eventId) {
        User user = accounts.requireByEmail(userEmail);
        Event event = events.findById(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (event.getStatus() != CardStatus.PUBLISHED) {
            throw new ConflictException("В избранное можно добавить только опубликованное мероприятие");
        }
        if (user.getFavoriteEvents().stream().anyMatch(favorite -> favorite.getId().equals(eventId))) {
            throw new ConflictException("Мероприятие уже в избранном");
        }
        user.getFavoriteEvents().add(event);
    }

    /** Удаление мероприятия из избранного (п. 4.9.8). */
    public void remove(String userEmail, Long eventId) {
        User user = accounts.requireByEmail(userEmail);
        Event favorite = user.getFavoriteEvents().stream()
                .filter(event -> event.getId().equals(eventId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено в избранном"));
        user.getFavoriteEvents().remove(favorite);
    }
}
