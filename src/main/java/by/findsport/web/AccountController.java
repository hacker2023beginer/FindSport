package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.UserProfileService;
import by.findsport.service.command.ProfileCommand;
import by.findsport.web.dto.MessageResponse;
import by.findsport.web.dto.PasswordChangeRequest;
import by.findsport.web.dto.PersonalDataExportResponse;
import by.findsport.web.dto.ProfileRequest;
import by.findsport.web.dto.ProfileResponse;
import by.findsport.web.dto.SettingsRequest;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Личный кабинет: профиль, настройки и согласия, пароль, экспорт и удаление (ТЗ п. 4.2.5, 4.10.1–4.10.2, 8.7).
 */
@Tag(name = "Личный кабинет", description = "Профиль, настройки, пароль, экспорт и удаление учетной записи")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/account")
@RequiredArgsConstructor
public class AccountController {

    private final UserProfileService profiles;

    @GetMapping("/profile")
    public ProfileResponse profile(Authentication auth, Locale locale) {
        return ApiMapper.profile(profiles.profile(auth.getName()), Language.from(locale));
    }

    @PutMapping("/profile")
    public ProfileResponse updateProfile(@Valid @RequestBody ProfileRequest request, Authentication auth,
                                         Locale locale) {
        var command = new ProfileCommand(
                Inputs.text(request.displayName()),
                Inputs.text(request.phone()),
                request.regionId(),
                request.sportIds(),
                request.preferredLanguage());
        return ApiMapper.profile(profiles.updateProfile(auth.getName(), command), Language.from(locale));
    }

    @Operation(summary = "Согласие на персонализацию и e-mail-уведомления")
    @PutMapping("/settings")
    public ProfileResponse updateSettings(@RequestBody SettingsRequest request, Authentication auth, Locale locale) {
        return ApiMapper.profile(profiles.updateSettings(auth.getName(), request.personalizationConsent(),
                request.emailNotifications()), Language.from(locale));
    }

    @PutMapping("/password")
    public MessageResponse changePassword(@Valid @RequestBody PasswordChangeRequest request,
                                          Authentication auth, HttpServletRequest httpRequest) {
        HttpSession session = httpRequest.getSession(false);
        String currentSessionId = session == null ? null : session.getId();
        profiles.changePassword(auth.getName(), request.currentPassword(), request.newPassword(), currentSessionId);
        return new MessageResponse("Пароль изменен");
    }

    @Operation(summary = "Выгрузка личных данных пользователя в JSON (ТЗ п. 8.7)")
    @GetMapping("/export")
    public ResponseEntity<PersonalDataExportResponse> exportData(Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        UserProfileService.PersonalDataExport data = profiles.exportPersonalData(auth.getName());
        PersonalDataExportResponse body = new PersonalDataExportResponse(
                data.exportedAt(),
                ApiMapper.profile(data.user(), language),
                data.favorites().stream()
                        .map(e -> new PersonalDataExportResponse.FavoriteItem(e.getId(), e.getTitle().get(language)))
                        .toList(),
                data.bookings().stream().map(b -> ApiMapper.booking(b, language)).toList(),
                data.reviews().stream().map(r -> ApiMapper.review(r, language)).toList(),
                data.notifications().stream().map(ApiMapper::notification).toList());
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"findsport-personal-data.json\"")
                .body(body);
    }

    @Operation(summary = "Удаление и анонимизация учетной записи (ТЗ п. 4.10.2)")
    @DeleteMapping
    @ResponseStatus(HttpStatus.ACCEPTED)
    public ProfileResponse requestDeletion(Authentication auth, Locale locale, HttpServletRequest httpRequest) {
        ProfileResponse response = ApiMapper.profile(profiles.requestDeletion(auth.getName()), Language.from(locale));
        HttpSession session = httpRequest.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return response;
    }
}
