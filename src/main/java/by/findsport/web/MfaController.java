package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.User;
import by.findsport.domain.UserRole;
import by.findsport.repository.UserRepository;
import by.findsport.service.TotpService;
import by.findsport.service.UserAccountService;
import by.findsport.service.exception.ForbiddenException;
import by.findsport.service.exception.NotFoundException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.Clock;
import java.time.Instant;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Многофакторная аутентификация административных учетных записей (ТЗ п. 4.13.3).
 * Включение выполняется администратором по собственному решению: платформа предоставляет
 * возможность ее включить, а не требует ее для всех.
 */
@Tag(name = "Администрирование: МФА", description = "Включение и отключение многофакторной аутентификации")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/admin/mfa")
@RequiredArgsConstructor
public class MfaController {

    private final TotpService totp;
    private final UserRepository users;
    private final UserAccountService accounts;
    private final Clock clock;

    @Operation(summary = "Состояние многофакторной аутентификации")
    @GetMapping
    public Map<String, Object> status(Authentication auth) {
        User user = accounts.requireByEmail(auth.getName());
        return Map.of("enabled", user.isMfaEnabled(),
                "supported", true,
                "requiredForRole", user.getRole() == UserRole.ADMIN);
    }

    @Operation(summary = "Начать включение: выдается секрет и ссылка для приложения-аутентификатора")
    @PostMapping("/setup")
    public Map<String, String> setup(Authentication auth) {
        User user = accounts.requireByEmail(auth.getName());
        String secret = totp.generateSecret();
        user.setMfaSecret(secret);
        users.save(user);
        return Map.of("secret", secret,
                "uri", totp.provisioningUri(secret, user.getEmail(), "FindSport"));
    }

    @Operation(summary = "Подтвердить включение кодом из приложения")
    @PostMapping("/confirm")
    public Map<String, Object> confirm(@Valid @RequestBody MfaCodeRequest request, Authentication auth) {
        User user = accounts.requireByEmail(auth.getName());
        if (user.getMfaSecret() == null) {
            throw new NotFoundException("Сначала запросите секрет для настройки");
        }
        if (!totp.verify(user.getMfaSecret(), request.code(), Instant.now(clock))) {
            throw new ForbiddenException("Неверный код аутентификации");
        }
        user.setMfaEnabled(true);
        user.setMfaEnabledAt(Instant.now(clock));
        users.save(user);
        return Map.of("enabled", true);
    }

    @Operation(summary = "Отключить многофакторную аутентификацию")
    @DeleteMapping
    public Map<String, Object> disable(Authentication auth) {
        User user = accounts.requireByEmail(auth.getName());
        user.setMfaEnabled(false);
        user.setMfaSecret(null);
        user.setMfaEnabledAt(null);
        users.save(user);
        return Map.of("enabled", false);
    }

    /** Код подтверждения включения. */
    public record MfaCodeRequest(@NotBlank @Size(max = 10) String code) {
    }
}
