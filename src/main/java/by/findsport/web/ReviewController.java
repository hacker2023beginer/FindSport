package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.ReviewService;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.dto.ReviewRequest;
import by.findsport.web.dto.ReviewResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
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
 * Отзывы о мероприятиях (ТЗ п. 4.2.12): публичный список опубликованных отзывов
 * и подача отзыва авторизованным пользователем.
 */
@Tag(name = "Отзывы", description = "Отзывы авторизованных пользователей о мероприятиях")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class ReviewController {

    private final ReviewService reviews;

    @Operation(summary = "Опубликованные отзывы мероприятия", description = "Доступны гостю")
    @GetMapping("/events/{eventId}/reviews")
    public List<ReviewResponse> published(@PathVariable Long eventId, Locale locale) {
        Language language = Language.from(locale);
        return reviews.published(eventId).stream()
                .map(review -> ApiMapper.review(review, language))
                .toList();
    }

    @Operation(summary = "Оставить отзыв", description = "Отзыв публикуется после одобрения модератором")
    @SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
    @PostMapping("/events/{eventId}/reviews")
    public ReviewResponse submit(@PathVariable Long eventId, @Valid @RequestBody ReviewRequest request,
                                 Authentication auth, Locale locale) {
        return ApiMapper.review(reviews.submit(auth.getName(), eventId, (short) request.rating(), request.body()),
                Language.from(locale));
    }

    @Operation(summary = "Мои отзывы")
    @SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
    @GetMapping("/account/reviews")
    public PageResponse<ReviewResponse> own(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        return PageResponse.of(reviews.own(auth.getName(), page, size), review -> ApiMapper.review(review, language));
    }
}
