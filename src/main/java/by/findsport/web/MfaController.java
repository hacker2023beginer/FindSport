package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.service.MfaService;
import by.findsport.web.dto.MfaConfirmResponse;
import by.findsport.web.dto.MfaDisableRequest;
import by.findsport.web.dto.MfaSetupResponse;
import by.findsport.web.dto.MfaStatusResponse;
import by.findsport.web.mapper.CatalogDtoMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Многофакторная аутентификация (TOTP + QR-код + резервные коды) для администраторов и модераторов
 * (ТЗ п. 4.13.3). Доступна по {@code /api/v1/account/mfa} и {@code /api/v1/admin/mfa}.
 */
@Tag(name = "Безопасность: MFA", description = "Подключение TOTP по QR-коду, резервные коды и защищенное отключение")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping({"/api/v1/account/mfa", "/api/v1/admin/mfa"})
@RequiredArgsConstructor
public class MfaController {

    private final MfaService mfa;
    private final CatalogDtoMapper mapper;

    @Operation(summary = "Состояние MFA и число оставшихся резервных кодов")
    @GetMapping
    public MfaStatusResponse status(Authentication auth) {
        return mapper.toMfaStatus(mfa.status(auth.getName()));
    }

    @Operation(summary = "Начать настройку MFA: секрет, otpauth URI и PNG QR-код")
    @PostMapping("/setup")
    public MfaSetupResponse setup(Authentication auth) {
        return mapper.toMfaSetup(mfa.startSetup(auth.getName()));
    }

    @Operation(summary = "Подтвердить подключение MFA первым кодом и получить резервные коды")
    @PostMapping("/confirm")
    public MfaConfirmResponse confirm(@Valid @RequestBody MfaCodeRequest request, Authentication auth) {
        return mapper.toMfaConfirm(mfa.confirmSetup(auth.getName(), request.code()));
    }

    @Operation(summary = "Отключить MFA (требует подтверждения паролем или действующим кодом)")
    @DeleteMapping
    public MfaStatusResponse disable(@Valid @RequestBody MfaDisableRequest request, Authentication auth) {
        mfa.disable(auth.getName(), request.currentPassword(), request.code());
        return mapper.toMfaStatus(mfa.status(auth.getName()));
    }

    public record MfaCodeRequest(@NotBlank @Size(max = 20) String code) {
    }
}
