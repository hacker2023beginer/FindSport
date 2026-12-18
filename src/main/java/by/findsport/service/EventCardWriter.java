package by.findsport.service;

import by.findsport.domain.Address;
import by.findsport.domain.BaseEntity;
import by.findsport.domain.Event;
import by.findsport.domain.EventOffer;
import by.findsport.domain.LocalizedText;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.repository.BookingRepository;
import by.findsport.service.command.EventCommand;
import by.findsport.service.command.OfferCommand;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.InvalidReferenceException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Применение версии карточки к сущности: при редактировании поставщиком и при одобрении правок модератором.
 */
@Component
@RequiredArgsConstructor
class EventCardWriter {

    private final ReferenceResolver references;
    private final BookingRepository bookings;

    void apply(Event event, EventCommand command) {
        event.setType(command.type());
        event.setTitle(command.title());
        event.setDescription(command.description());
        event.setConditions(command.conditions());
        event.setProgram(command.program());
        event.setSkillLevel(command.skillLevel());
        event.setStartsAt(command.startsAt());
        event.setEndsAt(command.endsAt());
        var region = references.region(command.regionId());
        requireDictionaryLocality(command, region);
        event.setRegion(region);
        event.setAddress(command.address());
        event.setLatitude(command.latitude());
        event.setLongitude(command.longitude());
        event.setAgeMin(command.ageMin());
        event.setAgeMax(command.ageMax());
        event.setParticipantLimit(command.participantLimit());
        event.setRegistrationDeadline(command.registrationDeadline());
        event.setContactPhone(command.contactPhone());
        event.setContactEmail(command.contactEmail());

        Set<Sport> sports = references.sports(command.sportIds());
        event.getSports().retainAll(sports);
        event.getSports().addAll(sports);

        mergeOffers(event, command);
    }

    void validate(Event event, EventCommand command) {
        var region = references.region(command.regionId());
        requireDictionaryLocality(command, region);
        references.sports(command.sportIds());
        existingOffers(event, command);
    }

    /** Населенный пункт адреса — только из справочника (ТЗ п. 4.2.6, 4.4.6). */
    private void requireDictionaryLocality(EventCommand command, Region region) {
        if (command.address() != null) {
            references.locality(command.address().getLocality(), region);
        }
    }

    /** Изменены поля, признаваемые существенными (ТЗ п. 4.14.1). */
    static boolean hasEssentialChanges(Event event, EventCommand command) {
        return !EssentialFields.of(event).equals(EssentialFields.of(command));
    }

    private void mergeOffers(Event event, EventCommand command) {
        Map<Long, EventOffer> existing = existingOffers(event, command);
        Set<EventOffer> result = new LinkedHashSet<>();
        Set<Long> used = new HashSet<>();
        for (OfferCommand offerCommand : command.offers()) {
            if (offerCommand.id() != null) {
                if (!used.add(offerCommand.id())) {
                    throw new FieldRejectedException("offers", "Повторяющийся идентификатор предложения: "
                            + offerCommand.id());
                }
                EventOffer offer = existing.get(offerCommand.id());
                offer.setTitle(offerCommand.title());
                offer.setPrice(offerCommand.price());
                result.add(offer);
                continue;
            }
            EventOffer match = matchByTitleAndPrice(event.getOffers(), offerCommand, used);
            if (match != null) {
                match.setTitle(offerCommand.title());
                match.setPrice(offerCommand.price());
                result.add(match);
                used.add(match.getId());
                continue;
            }
            result.add(new EventOffer(event, offerCommand.title(), offerCommand.price()));
        }

        List<EventOffer> toRemove = event.getOffers().stream()
                .filter(offer -> !result.contains(offer) && offer.getId() != null)
                .toList();
        if (!toRemove.isEmpty()) {
            Map<Long, Long> bookingCounts = new HashMap<>();
            List<Long> removedIds = toRemove.stream().map(BaseEntity::getId).toList();
            for (Object[] row : bookings.countByOfferIdIn(removedIds)) {
                bookingCounts.put(((Number) row[0]).longValue(), ((Number) row[1]).longValue());
            }
            for (EventOffer removed : toRemove) {
                if (bookingCounts.getOrDefault(removed.getId(), 0L) > 0) {
                    throw new ConflictException("Предложение «" + removed.getTitle().getRu()
                            + "» нельзя удалить: на него есть заявки участников");
                }
            }
        }
        event.getOffers().retainAll(result);
        event.getOffers().addAll(result);
    }

    private static EventOffer matchByTitleAndPrice(Set<EventOffer> offers, OfferCommand command, Set<Long> used) {
        return offers.stream()
                .filter(offer -> offer.getId() != null && !used.contains(offer.getId()))
                .filter(offer -> offer.getTitle().getRu().equals(command.title().getRu()))
                .filter(offer -> offer.getPrice().compareTo(command.price()) == 0)
                .findFirst()
                .orElse(null);
    }

    private static Map<Long, EventOffer> existingOffers(Event event, EventCommand command) {
        Map<Long, EventOffer> existing = event.getOffers().stream()
                .filter(offer -> offer.getId() != null)
                .collect(Collectors.toMap(BaseEntity::getId, Function.identity()));
        command.offers().stream()
                .map(OfferCommand::id)
                .filter(id -> id != null && !existing.containsKey(id))
                .findFirst()
                .ifPresent(id -> {
                    throw new InvalidReferenceException("offers", "Предложение не найдено: " + id);
                });
        return existing;
    }

    private record OfferKey(LocalizedText title, BigDecimal price) {
        static OfferKey of(LocalizedText title, BigDecimal price) {
            return new OfferKey(title, price.setScale(2, RoundingMode.HALF_UP));
        }
    }

    private record EssentialFields(
            LocalizedText title,
            LocalizedText description,
            LocalizedText conditions,
            Instant startsAt,
            Instant endsAt,
            Long regionId,
            Address address,
            BigDecimal latitude,
            BigDecimal longitude,
            Integer ageMin,
            Integer ageMax,
            Integer participantLimit,
            Instant registrationDeadline,
            List<OfferKey> offers) {

        static EssentialFields of(Event event) {
            List<OfferKey> offerKeys = event.getOffers().stream()
                    .map(o -> OfferKey.of(o.getTitle(), o.getPrice()))
                    .sorted(Comparator.comparing(OfferKey::price).thenComparing(k -> k.title().getRu()))
                    .toList();
            return new EssentialFields(event.getTitle(), event.getDescription(), event.getConditions(),
                    toInstant(event.getStartsAt()), toInstant(event.getEndsAt()),
                    event.getRegion().getId(), event.getAddress(),
                    scaleCoord(event.getLatitude()), scaleCoord(event.getLongitude()),
                    event.getAgeMin(), event.getAgeMax(), event.getParticipantLimit(),
                    toInstant(event.getRegistrationDeadline()), offerKeys);
        }

        static EssentialFields of(EventCommand command) {
            List<OfferKey> offerKeys = command.offers().stream()
                    .map(o -> OfferKey.of(o.title(), o.price()))
                    .sorted(Comparator.comparing(OfferKey::price).thenComparing(k -> k.title().getRu()))
                    .toList();
            return new EssentialFields(command.title(), command.description(), command.conditions(),
                    toInstant(command.startsAt()), toInstant(command.endsAt()),
                    command.regionId(), command.address(),
                    scaleCoord(command.latitude()), scaleCoord(command.longitude()),
                    command.ageMin(), command.ageMax(), command.participantLimit(),
                    toInstant(command.registrationDeadline()), offerKeys);
        }

        private static Instant toInstant(OffsetDateTime value) {
            return value == null ? null : value.toInstant();
        }

        private static BigDecimal scaleCoord(BigDecimal value) {
            return value == null ? null : value.setScale(6, RoundingMode.HALF_UP);
        }
    }
}
