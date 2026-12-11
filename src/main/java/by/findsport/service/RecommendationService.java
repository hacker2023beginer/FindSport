package by.findsport.service;

import by.findsport.domain.Event;
import by.findsport.domain.Sport;
import by.findsport.domain.User;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventSpecifications;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Рекомендации мероприятий (ТЗ п. 4.8.1, 4.8.2).
 * <p>
 * Персонализация применяется только при наличии согласия пользователя на нее (п. 4.8.1):
 * учитываются избранные виды спорта и выбранный регион. Без согласия выдается общая
 * подборка опубликованных мероприятий — карточка рекомендации всегда указывает на мероприятие (п. 4.8.2).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RecommendationService {

    private static final int DEFAULT_LIMIT = 8;

    private final EventRepository events;
    private final UserAccountService accounts;
    private final Clock clock;

    /** Персонализированная подборка: виды спорта и регион пользователя. */
    public List<Event> forUser(String userEmail, int limit) {
        User user = accounts.requireByEmail(userEmail);
        if (!user.isPersonalizationConsent()) {
            return popular(limit);
        }
        List<Long> sportIds = user.getSportInterests().stream().map(Sport::getId).toList();
        Long regionId = user.getRegion() == null ? null : user.getRegion().getId();
        List<Event> found = events.findAll(
                        EventSpecifications.recommended(sportIds, regionId, OffsetDateTime.now(clock)),
                        PageRequest.of(0, limit, Sort.by(Sort.Order.asc("startsAt"), Sort.Order.asc("id"))))
                .getContent();
        return found.isEmpty() ? popular(limit) : found;
    }

    /** Общая подборка: опубликованные предстоящие мероприятия (п. 4.8.2). */
    public List<Event> popular(int limit) {
        return events.findAll(EventSpecifications.published().and(EventSpecifications.notFinishedAt(
                        OffsetDateTime.now(clock))),
                PageRequest.of(0, limit, Sort.by(Sort.Order.asc("startsAt"), Sort.Order.asc("id")))).getContent();
    }

    /** Публичная подборка без персонализации — для гостя. */
    public List<Event> publicList(int limit) {
        return popular(limit);
    }
}
