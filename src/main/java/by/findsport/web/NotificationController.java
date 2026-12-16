package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.service.NotificationService;
import by.findsport.service.NotificationSseRegistry;
import by.findsport.service.UserAccountService;
import by.findsport.web.dto.NotificationResponse;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.dto.UnreadCountResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

/**
 * Уведомления пользователя: лента, счетчик и поток реального времени SSE (ТЗ п. 4.2.11, 4.6.6).
 */
@Tag(name = "Личный кабинет: уведомления", description = "Лента уведомлений, SSE-поток и отметка прочтения")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/account/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notifications;
    private final NotificationSseRegistry sse;
    private final UserAccountService accounts;

    @Operation(summary = "Лента уведомлений")
    @GetMapping
    public PageResponse<NotificationResponse> list(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            Authentication auth) {
        Long userId = accounts.requireByEmail(auth.getName()).getId();
        return PageResponse.of(notifications.list(userId, page, size), ApiMapper::notification);
    }

    @Operation(summary = "Количество непрочитанных уведомлений")
    @GetMapping("/unread-count")
    public UnreadCountResponse unreadCount(Authentication auth) {
        return new UnreadCountResponse(notifications.unreadCount(accounts.requireByEmail(auth.getName()).getId()));
    }

    @Operation(summary = "Поток уведомлений в реальном времени (SSE)")
    @GetMapping(path = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter stream(Authentication auth) {
        Long userId = accounts.requireByEmail(auth.getName()).getId();
        return sse.register(userId);
    }

    @Operation(summary = "Отметить уведомление прочитанным")
    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable Long id, Authentication auth) {
        notifications.markRead(accounts.requireByEmail(auth.getName()).getId(), id);
    }

    @Operation(summary = "Отметить все уведомления прочитанными")
    @PostMapping("/read-all")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markAllRead(Authentication auth) {
        notifications.markAllRead(accounts.requireByEmail(auth.getName()).getId());
    }
}
