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
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Заявки на мероприятия: подача, отмена пользователем и обработка организатором
 * (ТЗ п. 4.2.5, 4.2.9–4.2.10, 4.9.6–4.9.7).
 * <p>
 * Подача заявки выполняется под блокировкой строки мероприятия: одновременные заявки на последнее
 * место обрабатываются последовательно, поэтому лимит участников не превышается (п. 4.9.7, 4.1.10).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class BookingService {

    /** Заявка занимает место, пока она не отклонена и не отменена. */
    private static final List<BookingStatus> ACTIVE_STATUSES = List.of(BookingStatus.SUBMITTED,
            BookingStatus.CONFIRMED);

    private final BookingRepository bookings;
    private final EventRepository events;
    private final EventOfferRepository offers;
    private final UserAccountService accounts;
    private final NotificationService notifications;
    private final Clock clock;

    /**
     * Подача заявки (п. 4.2.9). Заявка фиксирует дату, выбранное предложение, контактные данные
     * и статус обработки. При достижении лимита или срока регистрации заявка не принимается
     * с понятным сообщением (п. 4.9.7).
     */
    public Booking submit(String userEmail, Long eventId, BookingCommand command) {
        User user = accounts.requireByEmail(userEmail);
        Event event = events.findByIdForUpdate(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (event.getStatus() != CardStatus.PUBLISHED) {
            throw new NotFoundException("Мероприятие не найдено");
        }
        EventOffer offer = offers.findById(command.offerId())
                .filter(found -> found.getEvent().getId().equals(eventId))
                .orElseThrow(() -> new InvalidReferenceException("offerId", "Предложение не найдено"));
        if (command.contactPhone() == null && command.contactEmail() == null) {
            throw new FieldRejectedException("contactPhone", "Укажите телефон или электронную почту для связи");
        }
        long taken = bookings.countByEventIdAndStatusIn(eventId, SEAT_TAKING_STATUSES);
        if (!event.isRegistrationOpenAt(OffsetDateTime.now(clock), taken)) {
            throw new ConflictException(registrationClosedMessage(event, taken));
        }
        if (bookings.existsByEventIdAndUserIdAndStatusIn(eventId, user.getId(), ACTIVE_STATUSES)) {
            throw new ConflictException("Заявка на это мероприятие уже подана");
        }
        Booking booking = new Booking(event, user, offer, command.contactName());
        booking.setContactPhone(command.contactPhone());
        booking.setContactEmail(command.contactEmail());
        bookings.save(booking);
        notifications.notify(user, NotificationType.BOOKING_SUBMITTED,
                "Заявка на «" + event.getTitle().getRu() + "» принята",
                "Заявка отправлена организатору. Ожидайте подтверждения — решение придет в уведомления "
                        + "и на электронную почту.",
                "/event.html?id=" + eventId);
        return booking;
    }

    /** Отмена заявки пользователем (п. 4.2.5): занятое место освобождается (п. 4.9.7). */
    public Booking cancel(String userEmail, Long bookingId) {
        User user = accounts.requireByEmail(userEmail);
        Booking booking = bookings.findByIdAndUserId(bookingId, user.getId())
                .orElseThrow(() -> new NotFoundException("Заявка не найдена"));
        if (!booking.isCancelable()) {
            throw new ConflictException("Заявку в статусе " + booking.getStatus() + " отменить нельзя");
        }
        booking.cancelByUser();
        notifications.notify(user, NotificationType.BOOKING_CANCELLED,
                "Заявка на «" + booking.getEvent().getTitle().getRu() + "» отменена",
                "Вы отменили заявку на участие. При желании можно подать ее снова, пока регистрация открыта.",
                "/event.html?id=" + booking.getEvent().getId());
        return booking;
    }

    /** История заявок пользователя (п. 4.2.5, 4.6.6). */
    @Transactional(readOnly = true)
    public Page<Booking> listOwn(String userEmail, int page, int size) {
        User user = accounts.requireByEmail(userEmail);
        return bookings.findByUserIdOrderByCreatedAtDesc(user.getId(),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"))));
    }

    /** Заявки организатора: по своему мероприятию или по всем своим мероприятиям (п. 4.2.10, 4.6.7). */
    @Transactional(readOnly = true)
    public Page<Booking> listForProvider(String userEmail, Long eventId, int page, int size) {
        User user = accounts.requireByEmail(userEmail);
        PageRequest pageable = PageRequest.of(page, size,
                Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
        if (eventId != null) {
            Event event = events.findById(eventId)
                    .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
            if (!event.getProvider().isManageableBy(user)) {
                throw new ForbiddenException("Нет прав обрабатывать заявки по этому мероприятию");
            }
            return bookings.findByEventIdOrderByCreatedAtDesc(eventId, pageable);
        }
        if (user.canManageAnyCard()) {
            return bookings.findAllByOrderByCreatedAtDesc(pageable);
        }
        return bookings.findByEventProviderOwnerIdOrderByCreatedAtDesc(user.getId(), pageable);
    }

    /** Подтверждение заявки организатором (п. 4.2.10): пользователь получает уведомление (п. 4.2.11). */
    public Booking confirm(String userEmail, Long bookingId) {
        Booking booking = requireManageable(userEmail, bookingId);
        booking.confirm();
        notifications.notify(booking.getUser(), NotificationType.BOOKING_CONFIRMED,
                "Заявка на «" + booking.getEvent().getTitle().getRu() + "» подтверждена",
                "Организатор подтвердил вашу заявку. Ждем вас на мероприятии.",
                "/event.html?id=" + booking.getEvent().getId());
        return booking;
    }

    /** Отклонение заявки организатором с обязательной причиной (п. 4.14.3): место освобождается. */
    public Booking reject(String userEmail, Long bookingId, String reason) {
        if (reason == null || reason.isBlank()) {
            throw new FieldRejectedException("reason", "Укажите причину отклонения");
        }
        Booking booking = requireManageable(userEmail, bookingId);
        booking.reject(reason.trim());
        notifications.notify(booking.getUser(), NotificationType.BOOKING_REJECTED,
                "Заявка на «" + booking.getEvent().getTitle().getRu() + "» отклонена",
                "Организатор отклонил заявку. Причина: " + reason.trim(),
                "/event.html?id=" + booking.getEvent().getId());
        return booking;
    }

    /** Заявка, чьи статусы вправе менять организатор мероприятия, модератор или администратор. */
    private Booking requireManageable(String userEmail, Long bookingId) {
        User user = accounts.requireByEmail(userEmail);
        Booking booking = bookings.findById(bookingId)
                .orElseThrow(() -> new NotFoundException("Заявка не найдена"));
        if (!booking.getEvent().getProvider().isManageableBy(user)) {
            throw new ForbiddenException("Нет прав обрабатывать заявки по этому мероприятию");
        }
        if (!booking.isCancelable()) {
            throw new ConflictException("Заявка уже обработана");
        }
        return booking;
    }

    /** Понятное объяснение, почему заявка не принимается (п. 4.9.7). */
    private static String registrationClosedMessage(Event event, long taken) {
        if (event.getParticipantLimit() != null && taken >= event.getParticipantLimit()) {
            return "Свободных мест не осталось: лимит участников — " + event.getParticipantLimit();
        }
        if (event.getRegistrationDeadline() != null) {
            return "Срок окончания регистрации истек";
        }
        if (event.isFinishedAt(OffsetDateTime.now())) {
            return "Мероприятие уже завершилось";
        }
        return "Регистрация на мероприятие закрыта";
    }
}
