package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.ReviewService;
import by.findsport.web.dto.PageResponse;
import by.findsport.web.dto.RejectRequest;
import by.findsport.web.dto.ReviewResponse;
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
 * Модерация отзывов (ТЗ п. 4.14.3): очередь, одобрение и отклонение с причиной.
 */
@Tag(name = "Модерация: отзывы", description = "Очередь отзывов, одобрение и отклонение")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/moderation/reviews")
@RequiredArgsConstructor
public class ReviewModerationController {

    private final ReviewService reviews;

    @Operation(summary = "Очередь отзывов на модерации")
    @GetMapping
    public PageResponse<ReviewResponse> queue(
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            Authentication auth, Locale locale) {
        Language language = Language.from(locale);
        return PageResponse.of(reviews.queue(page, size), review -> ApiMapper.review(review, language));
    }

    @Operation(summary = "Одобрить отзыв")
    @PostMapping("/{id}/approve")
    public ReviewResponse approve(@PathVariable Long id, Authentication auth, Locale locale) {
        return ApiMapper.review(reviews.approve(auth.getName(), id), Language.from(locale));
    }

    @Operation(summary = "Отклонить отзыв с указанием причины")
    @PostMapping("/{id}/reject")
    public ReviewResponse reject(@PathVariable Long id, @Valid @RequestBody RejectRequest request,
                                 Authentication auth, Locale locale) {
        return ApiMapper.review(reviews.reject(auth.getName(), id, request.reason()), Language.from(locale));
    }
}
