package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.BookingStatus;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Language;
import by.findsport.service.AdminDashboardService;
import by.findsport.service.AdminExportService;
import by.findsport.service.BookingService;
import by.findsport.service.PlatformSettingsService;
import by.findsport.service.ReviewService;
import by.findsport.service.UserAccountService;
import by.findsport.web.dto.AdminDashboardResponse;
import by.findsport.web.dto.AdminSettingUpdateRequest;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.dto.ReviewResponse;
import by.findsport.web.mapper.ApiMapper;
import by.findsport.web.mapper.BookingStatusLabels;
import by.findsport.web.mapper.CatalogDtoMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.Instant;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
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
 * Административная панель (ТЗ п. 4.5.1–4.5.8): аналитика, фильтруемые реестры,
 * безопасный экспорт CSV и типизированные настройки платформы.
 */
@Tag(name = "Администрирование", description = "Счетчики, графики, реестры, экспорт CSV и настройки платформы")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminDashboardService dashboardService;
    private final AdminExportService exportService;
    private final BookingService bookingService;
    private final ReviewService reviewService;
    private final PlatformSettingsService settingsService;
    private final UserAccountService accounts;
    private final CatalogDtoMapper mapper;

    @Operation(summary = "Сводные показатели и графики аналитики")
    @GetMapping("/dashboard")
    public AdminDashboardResponse dashboard(Locale locale) {
        return mapper.toDashboard(dashboardService.stats(Language.from(locale)));
    }

    @Operation(summary = "Реестр заявок с фильтрацией по статусу, дате и поставщику (п. 4.5.6, 4.5.8)")
    @GetMapping("/bookings")
    public PageResponse<BookingAdminRow> bookings(
            @RequestParam(required = false) BookingStatus status,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(required = false) Long providerId,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(200) int size,
            Locale locale) {
        Language language = Language.from(locale);
        return PageResponse.of(bookingService.listForAdmin(status, from, to, providerId, page, size),
                booking -> new BookingAdminRow(
                        booking.getId(),
                        booking.getEvent().getId(),
                        booking.getEvent().getTitle().get(language),
                        booking.getEvent().getProvider().getName().get(language),
                        booking.getUser().getEmail(),
                        booking.getStatus().name(),
                        BookingStatusLabels.label(booking.getStatus(), language),
                        booking.getCreatedAt()));
    }

    @Operation(summary = "Экспорт реестра заявок в CSV (с защитой от CSV-инъекций)")
    @GetMapping("/exports/bookings.csv")
    public ResponseEntity<String> exportBookings() {
        return csvResponse(exportService.exportBookingsCsv(), "bookings.csv");
    }

    @Operation(summary = "Экспорт реестра мероприятий в CSV (с защитой от CSV-инъекций)")
    @GetMapping("/exports/events.csv")
    public ResponseEntity<String> exportEvents() {
        return csvResponse(exportService.exportEventsCsv(), "events.csv");
    }

    @Operation(summary = "Настройки платформы")
    @GetMapping("/settings")
    public Map<String, String> settings() {
        return settingsService.all();
    }

    @Operation(summary = "Изменить одну настройку платформы")
    @PutMapping("/settings")
    public Map<String, String> updateSetting(@Valid @RequestBody AdminSettingUpdateRequest request,
                                             Authentication auth) {
        Long adminId = accounts.requireByEmail(auth.getName()).getId();
        settingsService.set(request.key(), request.value(), adminId);
        return settingsService.all();
    }

    @Operation(summary = "Пакетное обновление настроек платформы")
    @PutMapping("/settings/batch")
    public Map<String, String> updateSettingsBatch(@RequestBody Map<String, String> updates, Authentication auth) {
        Long adminId = accounts.requireByEmail(auth.getName()).getId();
        settingsService.updateBatch(updates, adminId);
        return settingsService.all();
    }

    @Operation(summary = "Реестр отзывов с фильтрацией по статусу, модератору и дате (п. 4.5.8)")
    @GetMapping("/reviews")
    public PageResponse<ReviewResponse> reviews(
            @RequestParam(required = false) CardStatus status,
            @RequestParam(required = false) Long moderatorId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) Instant to,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "25") @Min(1) @Max(200) int size,
            Locale locale) {
        Language language = Language.from(locale);
        return PageResponse.of(reviewService.forAdmin(status, moderatorId, from, to, page, size),
                review -> ApiMapper.review(review, language));
    }

    public record BookingAdminRow(
            Long id,
            Long eventId,
            String eventTitle,
            String providerName,
            String userEmail,
            String status,
            String statusLabel,
            Instant createdAt) {
    }

    private static ResponseEntity<String> csvResponse(String content, String fileName) {
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fileName + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(content);
    }
}
