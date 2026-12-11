package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.BookingStatus;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Language;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.ProviderRepository;
import by.findsport.repository.UserRepository;
import by.findsport.service.PlatformSettingsService;
import by.findsport.web.dto.AdminDashboardResponse;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.dto.ReviewResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Административная панель (ТЗ п. 4.5.1–4.5.8): сводные счетчики, реестры, экспорт данных
 * и настройки платформы. Доступна только администратору.
 */
@Tag(name = "Администрирование", description = "Счетчики, реестры, экспорт и настройки платформы")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ISO_LOCAL_DATE_TIME;

    private final UserRepository users;
    private final ProviderRepository providers;
    private final EventRepository events;
    private final BookingRepository bookings;
    private final EventReviewRepository reviews;
    private final EventModerationRepository moderations;
    private final PlatformSettingsService settings;

    @Operation(summary = "Сводные показатели платформы")
    @GetMapping("/dashboard")
    public AdminDashboardResponse dashboard() {
        return new AdminDashboardResponse(
                users.count(),
                providers.count(),
                events.count(),
                events.countByStatus(CardStatus.PUBLISHED),
                bookings.count(),
                bookings.countByStatusIn(List.of(BookingStatus.SUBMITTED, BookingStatus.CONFIRMED)),
                reviews.count(),
                reviews.countByStatus(CardStatus.ON_MODERATION),
                moderations.countByDecisionIsNull(),
                settings.all());
    }

    @Operation(summary = "Реестр заявок", description = "Регистрации на мероприятия (п. 4.5.6)")
    @GetMapping("/bookings")
    public PageResponse<BookingAdminRow> bookings(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
        return PageResponse.of(bookings.findAllByOrderByCreatedAtDesc(
                        PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt")))),
                booking -> new BookingAdminRow(
                        booking.getId(),
                        booking.getEvent().getId(),
                        booking.getEvent().getTitle().getRu(),
                        booking.getUser().getEmail(),
                        booking.getStatus().name(),
                        booking.getCreatedAt()));
    }

    @Operation(summary = "Экспорт реестра заявок в CSV")
    @GetMapping("/exports/bookings.csv")
    public ResponseEntity<String> exportBookings() {
        StringBuilder csv = new StringBuilder("id;eventId;event;user;status;createdAt\n");        bookings.findAllByOrderByCreatedAtDesc(PageRequest.of(0, 1000)).forEach(booking -> csv
                .append(booking.getId()).append(';')
                .append(booking.getEvent().getId()).append(';')
                .append(csv(booking.getEvent().getTitle().getRu())).append(';')
                .append(csv(booking.getUser().getEmail())).append(';')
                .append(booking.getStatus().name()).append(';')
                .append(booking.getCreatedAt() == null ? "" : DATE_TIME.format(booking.getCreatedAt()))
                .append('\n'));
        return csv(csv.toString(), "bookings.csv");
    }

    @Operation(summary = "Экспорт реестра мероприятий в CSV")
    @GetMapping("/exports/events.csv")
    public ResponseEntity<String> exportEvents() {
        StringBuilder csv = new StringBuilder("id;title;status;provider;startsAt;freeSeats\n");
        events.findAll(PageRequest.of(0, 1000, Sort.by(Sort.Order.asc("id")))).forEach(event -> csv
                .append(event.getId()).append(';')
                .append(csv(event.getTitle().getRu())).append(';')
                .append(event.getStatus().name()).append(';')
                .append(csv(event.getProvider().getName().getRu())).append(';')
                .append(event.getStartsAt() == null ? "" : DATE_TIME.format(event.getStartsAt())).append(';')
                .append(event.getParticipantLimit() == null ? "" : event.getParticipantLimit())
                .append('\n'));
        return csv(csv.toString(), "events.csv");
    }

    @Operation(summary = "Настройки платформы")
    @GetMapping("/settings")
    public Map<String, String> settings() {
        return settings.all();
    }

    @Operation(summary = "Изменить настройку платформы")
    @PutMapping("/settings")
    public Map<String, String> updateSetting(@RequestParam String key, @RequestParam String value) {
        settings.set(key, value);
        return settings.all();
    }

    @Operation(summary = "Реестр отзывов", description = "Фильтрация по статусам (п. 4.5.8)")
    @GetMapping("/reviews")
    public PageResponse<ReviewResponse> reviews(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "50") @Min(1) @Max(200) int size) {
        return PageResponse.of(reviews.findAllByOrderByCreatedAtDesc(
                        PageRequest.of(page, size, Sort.by(Sort.Order.desc("createdAt")))),
                review -> ApiMapper.review(review, Language.RU));
    }

    /** Заявка в административном реестре. */
    public record BookingAdminRow(Long id, Long eventId, String eventTitle, String userEmail, String status,
                                  java.time.Instant createdAt) {
    }

    private static ResponseEntity<String> csv(String body, String fileName) {
        // Метка порядка байтов UTF-8: без нее Excel открывает выгрузку в неверной кодировке.
        String content = "﻿" + body;
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(content);
    }

    /** Значение поля кавычками и переносами строк не ломает выгрузку. */
    private static String csv(String value) {
        String text = value == null ? "" : value.replace("\"", "\"\"");
        return "\"" + text.replace("\r", " ").replace("\n", " ") + "\"";
    }
}
