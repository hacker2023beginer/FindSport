package by.findsport.web.dto;

import java.util.List;

/** Страница опубликованных отзывов мероприятия со средней оценкой (ТЗ п. 4.2.12). */
public record EventReviewsResponse(
        List<ReviewResponse> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        Double averageRating) {
}
