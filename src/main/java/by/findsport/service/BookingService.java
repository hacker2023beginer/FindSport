package by.findsport.service;

import static by.findsport.repository.EventSpecifications.SEAT_TAKING_STATUSES;

import by.findsport.domain.Booking;
import by.findsport.domain.BookingStatus;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventOffer;
import by.findsport.domain.NotificationType;
import by.findsport.domain.User;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventOfferRepository;
import by.findsport.repository.EventRepository;
import by.findsport.service.command.BookingCommand;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.ForbiddenException;
import by.findsport.service.exception.InvalidReferenceException;
import by.findsport.service.exception.NotFoundException;
import jakarta.persistence.criteria.Predicate;
import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Заявки на мероприятия: подача под пессимистической блокировкой, отмена пользователем
 * и обработка организатором (ТЗ п. 4.2.5, 4.2.9–4.2.11, 4.9.6–4.9.7).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class BookingService {

    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(BookingStatus.SUBMITTED,
            BookingStatus.CONFIRMED);

    private final BookingRepository bookings;
    private final EventRepository events;
    private final EventOfferRepository offers;
    private final UserAccountService accounts;
    private final NotificationService notifications;
    private final Clock clock;

    public Booking submit(String userEmail, Long eventId, BookingCommand command) {
        User user = accounts.requireByEmail(userEmail);
        Event event = events.findByIdForUpdate(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (event.getStatus() != CardStatus.PUBLISHED || !event.hasConfirmedProvider()) {
            throw new NotFoundException("Мероприятие не найдено");
        }
        EventOffer offer = offers.findById(command.offerId())
                .filter(found -> found.getEvent().getId().equals(eventId))
                .orElseThrow(() -> new InvalidReferenceException("offerId", "Предложение не найдено"));
        String phone = normalizeBlank(command.contactPhone());
        String email = normalizeBlank(command.contactEmail());
        if (phone == null && email == null) {
            throw new FieldRejectedException("contactPhone", "Укажите телефон или электронную почту для связи");
        }
        OffsetDateTime now = OffsetDateTime.now(clock);
        long taken = bookings.countByEventIdAndStatusIn(eventId, SEAT_TAKING_STATUSES);
        if (!event.isRegistrationOpenAt(now, taken)) {
            throw new ConflictException(registrationClosedMessage(event, taken, now));
        }
        if (bookings.existsByEventIdAndUserIdAndStatusIn(eventId, user.getId(), ACTIVE_STATUSES)) {
            throw new ConflictException("Заявка на это мероприятие уже подана");
        }
        Booking booking = new Booking(event, user, offer, command.contactName().trim());
        booking.setContactPhone(phone);
        booking.setContactEmail(email);
        bookings.save(booking);

        String userEventTitle = event.getTitle().get(user.getPreferredLanguage());
        notifications.notifyLocalized(user, NotificationType.BOOKING_SUBMITTED,
                "notification.booking.submitted.title", new Object[]{userEventTitle},
                "notification.booking.submitted.body", null,
                "/events/" + eventId);

        User providerOwner = event.getProvider().getOwner();
        if (providerOwner != null && !providerOwner.getId().equals(user.getId())) {
            String providerEventTitle = event.getTitle().get(providerOwner.getPreferredLanguage());
            notifications.notifyLocalized(providerOwner, NotificationType.BOOKING_SUBMITTED,
                    "notification.booking.provider_new.title", new Object[]{providerEventTitle},
                    "notification.booking.provider_new.body", new Object[]{providerEventTitle, booking.getContactName()},
                    "/provider/bookings");
        }
        return booking;
    }

    public Booking cancel(String userEmail, Long bookingId) {
        User user = accounts.requireByEmail(userEmail);
        Booking booking = bookings.findByIdAndUserId(bookingId, user.getId())
                .orElseThrow(() -> new NotFoundException("Заявка не найдена"));
        if (!booking.isCancelable()) {
            throw new ConflictException("Эту заявку уже нельзя отменить");
        }
        booking.cancelByUser();
        Event event = booking.getEvent();
        String userTitle = event.getTitle().get(user.getPreferredLanguage());
        notifications.notifyLocalized(user, NotificationType.BOOKING_CANCELLED,
                "notification.booking.cancelled.title", new Object[]{userTitle},
                "notification.booking.cancelled.body", null,
                "/events/" + event.getId());

        User providerOwner = event.getProvider().getOwner();
        if (providerOwner != null && !providerOwner.getId().equals(user.getId())) {
            String ownerTitle = event.getTitle().get(providerOwner.getPreferredLanguage());
            notifications.notifyLocalized(providerOwner, NotificationType.BOOKING_CANCELLED,
                    "notification.booking.provider_cancelled.title", new Object[]{ownerTitle},
                    "notification.booking.provider_cancelled.body", new Object[]{ownerTitle, booking.getContactName()},
                    "/provider/bookings");
        }
        return booking;
    }

    @Transactional(readOnly = true)
    public Page<Booking> listOwn(String userEmail, int page, int size) {
        User user = accounts.requireByEmail(userEmail);
        return bookings.findByUserId(user.getId(),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
    }

    @Transactional(readOnly = true)
    public Page<Booking> listForProvider(String userEmail, Long eventId, int page, int size) {
        User user = accounts.requireByEmail(userEmail);
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        if (eventId != null) {
            Event event = events.findWithDetailsById(eventId)
                    .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
            if (!event.getProvider().isManageableBy(user)) {
                throw new ForbiddenException("Нет прав обрабатывать заявки по этому мероприятию");
            }
            return bookings.findByEventId(eventId, pageable);
        }
        if (user.canManageAnyCard()) {
            return bookings.findAllBy(pageable);
        }
        return bookings.findByEventProviderOwnerId(user.getId(), pageable);
    }

    @Transactional(readOnly = true)
    public Page<Booking> listForAdmin(BookingStatus status, Instant from, Instant to, Long providerId,
                                      int page, int size) {
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        Specification<Booking> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (status != null) {
                predicates.add(cb.equal(root.get("status"), status));
            }
            if (from != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), from));
            }
            if (to != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), to));
            }
            if (providerId != null) {
                predicates.add(cb.equal(root.get("event").get("provider").get("id"), providerId));
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
        return bookings.findAll(spec, pageable);
    }

    public Booking confirm(String userEmail, Long bookingId) {
        Booking booking = requireManageable(userEmail, bookingId);
        if (booking.getStatus() != BookingStatus.SUBMITTED) {
            throw new ConflictException("Заявка уже обработана");
        }
        booking.confirm();
        User participant = booking.getUser();
        String title = booking.getEvent().getTitle().get(participant.getPreferredLanguage());
        notifications.notifyLocalized(participant, NotificationType.BOOKING_CONFIRMED,
                "notification.booking.confirmed.title", new Object[]{title},
                "notification.booking.confirmed.body", null,
                "/events/" + booking.getEvent().getId());
        return booking;
    }

    public Booking reject(String userEmail, Long bookingId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new FieldRejectedException("reason", "Укажите причину отклонения");
        }
        Booking booking = requireManageable(userEmail, bookingId);
        if (!booking.isCancelable()) {
            throw new ConflictException("Заявка уже обработана");
        }
        String trimmed = reason.trim();
        booking.reject(trimmed);
        User participant = booking.getUser();
        String title = booking.getEvent().getTitle().get(participant.getPreferredLanguage());
        notifications.notifyLocalized(participant, NotificationType.BOOKING_REJECTED,
                "notification.booking.rejected.title", new Object[]{title},
                "notification.booking.rejected.body", new Object[]{title, trimmed},
                "/events/" + booking.getEvent().getId());
        return booking;
    }

    private Booking requireManageable(String userEmail, Long bookingId) {
        User user = accounts.requireByEmail(userEmail);
        Booking booking = bookings.findWithDetailsById(bookingId)
                .orElseThrow(() -> new NotFoundException("Заявка не найдена"));
        if (!booking.getEvent().getProvider().isManageableBy(user)) {
            throw new ForbiddenException("Нет прав обрабатывать заявки по этому мероприятию");
        }
        return booking;
    }

    private static String registrationClosedMessage(Event event, long taken, OffsetDateTime now) {
        if (event.isFinishedAt(now)) {
            return "Мероприятие уже завершилось";
        }
        if (event.getRegistrationDeadline() != null && !now.isBefore(event.getRegistrationDeadline())) {
            return "Срок окончания регистрации истек";
        }
        if (event.getParticipantLimit() != null && taken >= event.getParticipantLimit()) {
            return "Свободных мест не осталось: лимит участников — " + event.getParticipantLimit();
        }
        return "Регистрация на мероприятие закрыта";
    }

    private static String normalizeBlank(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
