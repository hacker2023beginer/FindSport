package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.FavoriteService;
import by.findsport.web.dto.EventListItemResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Избранные мероприятия пользователя (ТЗ п. 4.2.5, 4.6.6, 4.9.8).
 */
@Tag(name = "Личный кабинет: избранное", description = "Добавление и удаление мероприятий в избранном")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/account/favorites")
@RequiredArgsConstructor
public class FavoriteController {

    private final FavoriteService favorites;

    @Operation(summary = "Избранные мероприятия")
    @GetMapping
    public List<EventListItemResponse> list(Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        return favorites.list(auth.getName()).stream()
                .map(event -> ApiMapper.eventListItem(event, language))
                .toList();
    }

    @Operation(summary = "Добавить мероприятие в избранное")
    @PostMapping("/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void add(@PathVariable Long eventId, Authentication auth) {
        favorites.add(auth.getName(), eventId);
    }

    @Operation(summary = "Удалить мероприятие из избранного")
    @DeleteMapping("/{eventId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@PathVariable Long eventId, Authentication auth) {
        favorites.remove(auth.getName(), eventId);
    }
}
