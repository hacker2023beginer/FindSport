package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.BookingService;
import by.findsport.web.dto.BookingResponse;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.dto.RejectRequest;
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
 * Обработка заявок организатором (ТЗ п. 4.2.10, 4.6.7): список поступивших заявок,
 * подтверждение и отклонение с обязательной причиной.
 */
@Tag(name = "Кабинет поставщика: заявки",
        description = "Заявки на мероприятия поставщика: подтверждение и отклонение")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/provider/bookings")
@RequiredArgsConstructor
public class ProviderBookingController {

    private final BookingService bookings;

    @Operation(summary = "Заявки на мероприятия поставщика",
            description = "Без параметра eventId — заявки по всем мероприятиям поставщика")
    @GetMapping
    public PageResponse<BookingResponse> list(
            @RequestParam(required = false) Long eventId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        return PageResponse.of(bookings.listForProvider(auth.getName(), eventId, page, size),
                booking -> ApiMapper.booking(booking, language));
    }

    @Operation(summary = "Подтвердить заявку")
    @PostMapping("/{bookingId}/confirm")
    public BookingResponse confirm(@PathVariable Long bookingId, Authentication auth, Locale locale) {
        return ApiMapper.booking(bookings.confirm(auth.getName(), bookingId), Language.from(locale));
    }

    @Operation(summary = "Отклонить заявку с указанием причины")
    @PostMapping("/{bookingId}/reject")
    public BookingResponse reject(@PathVariable Long bookingId, @Valid @RequestBody RejectRequest request,
                                  Authentication auth, Locale locale) {
        return ApiMapper.booking(bookings.reject(auth.getName(), bookingId, request.reason()),
                Language.from(locale));
    }
}
