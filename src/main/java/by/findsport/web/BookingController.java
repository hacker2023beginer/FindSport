package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.BookingService;
import by.findsport.service.command.BookingCommand;
import by.findsport.web.dto.BookingRequest;
import by.findsport.web.dto.BookingResponse;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Заявки пользователя на мероприятия (ТЗ п. 4.2.9, 4.2.5, 4.6.6):
 * подача заявки из карточки мероприятия, история заявок и отмена своей заявки.
 */
@Tag(name = "Заявки", description = "Подача заявки на мероприятие, история заявок и отмена")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class BookingController {

    private final BookingService bookings;

    @Operation(summary = "Подать заявку на мероприятие",
            description = "Заявка фиксирует выбранное предложение и контактные данные. "
                    + "При достижении лимита участников или срока регистрации возвращается 409")
    @PostMapping("/events/{eventId}/bookings")
    public BookingResponse submit(@PathVariable Long eventId, @Valid @RequestBody BookingRequest request,
                                  Authentication auth, Locale locale) {
        BookingCommand command = new BookingCommand(request.offerId(), request.contactName(),
                request.contactPhone(), request.contactEmail());
        return ApiMapper.booking(bookings.submit(auth.getName(), eventId, command), Language.from(locale));
    }

    @Operation(summary = "История заявок пользователя")
    @GetMapping("/account/bookings")
    public PageResponse<BookingResponse> own(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        return PageResponse.of(bookings.listOwn(auth.getName(), page, size),
                booking -> ApiMapper.booking(booking, language));
    }

    @Operation(summary = "Отменить свою заявку",
            description = "Отмененная заявка освобождает место для других участников")
    @PostMapping("/account/bookings/{bookingId}/cancel")
    public BookingResponse cancel(@PathVariable Long bookingId, Authentication auth, Locale locale) {
        return ApiMapper.booking(bookings.cancel(auth.getName(), bookingId), Language.from(locale));
    }
}
