package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.RecommendationService;
import by.findsport.web.dto.EventListItemResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Рекомендации мероприятий (ТЗ п. 4.8): для авторизованного пользователя учитываются
 * избранные виды спорта и регион — только при наличии согласия на персонализацию (п. 4.8.1).
 */
@Tag(name = "Рекомендации", description = "Подборка мероприятий с учетом интересов и региона")
@RestController
@RequestMapping("/api/v1/recommendations")
@RequiredArgsConstructor
public class RecommendationController {

    private final RecommendationService recommendations;

    @Operation(summary = "Рекомендуемые мероприятия",
            description = "Гостю — общая подборка; авторизованному пользователю — с учетом "
                    + "избранных видов спорта и региона, если дано согласие на персонализацию")
    @GetMapping
    public List<EventListItemResponse> list(
            @RequestParam(defaultValue = "8") @Min(1) @Max(50) int limit,
            Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        var events = auth == null || !auth.isAuthenticated()
                ? recommendations.publicList(limit)
                : recommendations.forUser(auth.getName(), limit);
        return events.stream().map(event -> ApiMapper.eventListItem(event, language)).toList();
    }
}
