package by.findsport.service;

import by.findsport.domain.BaseEntity;
import by.findsport.domain.Event;
import by.findsport.domain.Sport;
import by.findsport.domain.User;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventSpecifications;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Рекомендации мероприятий (ТЗ п. 4.8.1, 4.8.2): загрузка с деталями (без LazyInitializationException).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class RecommendationService {

    private final EventRepository events;
    private final UserAccountService accounts;
    private final Clock clock;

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
        return found.isEmpty() ? popular(limit) : hydrateInOrder(found);
    }

    public List<Event> popular(int limit) {
        List<Event> found = events.findAll(
                        EventSpecifications.published().and(EventSpecifications.notFinishedAt(OffsetDateTime.now(clock))),
                        PageRequest.of(0, limit, Sort.by(Sort.Order.asc("startsAt"), Sort.Order.asc("id"))))
                .getContent();
        return hydrateInOrder(found);
    }

    public List<Event> publicList(int limit) {
        return popular(limit);
    }

    private List<Event> hydrateInOrder(List<Event> shallow) {
        if (shallow.isEmpty()) {
            return List.of();
        }
        List<Long> ids = shallow.stream().map(BaseEntity::getId).toList();
        Map<Long, Event> detailed = events.findWithDetailsByIdIn(ids).stream()
                .collect(Collectors.toMap(BaseEntity::getId, Function.identity()));
        return ids.stream().map(detailed::get).filter(Objects::nonNull).toList();
    }
}
