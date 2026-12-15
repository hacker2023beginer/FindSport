package by.findsport.web;

import static org.hamcrest.Matchers.hasSize;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import by.findsport.domain.UserRole;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/**
 * Отзывы о мероприятиях: модерация перед публикацией, пагинация, средний рейтинг и удаление (ТЗ п. 4.2.12, 4.14.3).
 */
class ReviewApiIntegrationTests extends CardApiTestSupport {

    @Test
    void reviewIsPublishedOnlyAfterModerationAndAverageRatingIsReturned() throws Exception {
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));

        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"body\":\"Отличное мероприятие, все пришли\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("ON_MODERATION"))
                .andExpect(jsonPath("$.rating").value(5));

        // До решения модератора отзыв не виден гостю
        mvc.perform(get("/api/v1/events/{id}/reviews", eventId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(0)))
                .andExpect(jsonPath("$.totalElements").value(0));

        long reviewId = reviewId();
        mvc.perform(post("/api/v1/moderation/reviews/{id}/approve", reviewId).with(as(MODERATOR)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PUBLISHED"));

        mvc.perform(get("/api/v1/events/{id}/reviews", eventId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content", hasSize(1)))
                .andExpect(jsonPath("$.averageRating").value(5.0))
                .andExpect(jsonPath("$.content[0].rating").value(5))
                .andExpect(jsonPath("$.content[0].body").value("Отличное мероприятие, все пришли"));

        // Автор может удалить свой отзыв
        mvc.perform(delete("/api/v1/events/{eventId}/reviews/{id}", eventId, reviewId).with(as(USER)))
                .andExpect(status().isNoContent());
        mvc.perform(get("/api/v1/events/{id}/reviews", eventId))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0));
    }

    @Test
    void secondReviewOfSameEventIsRejected() throws Exception {
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));

        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":4,\"body\":\"Хорошо\"}"))
                .andExpect(status().isCreated());

        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":3,\"body\":\"Еще раз\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void rejectedReviewKeepsReasonAndIsNotPublished() throws Exception {
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));

        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":1,\"body\":\"Спорный отзыв\"}"))
                .andExpect(status().isCreated());
        long reviewId = reviewId();

        mvc.perform(post("/api/v1/moderation/reviews/{id}/reject", reviewId).with(as(MODERATOR))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"  \"}"))
                .andExpect(status().isUnprocessableEntity());

        mvc.perform(post("/api/v1/moderation/reviews/{id}/reject", reviewId).with(as(MODERATOR))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"reason\":\"Оскорбление участников\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("REJECTED"))
                .andExpect(jsonPath("$.rejectionReason").value("Оскорбление участников"));

        mvc.perform(get("/api/v1/events/{id}/reviews", eventId))
                .andExpect(jsonPath("$.content", hasSize(0)));

        mvc.perform(get("/api/v1/account/reviews").with(as(USER)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].status").value("REJECTED"))
                .andExpect(jsonPath("$.content[0].rejectionReason").value("Оскорбление участников"));
    }

    @Test
    void onlyModeratorDecidesReview() throws Exception {
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"body\":\"Отлично\"}"))
                .andExpect(status().isCreated());
        long reviewId = reviewId();

        mvc.perform(post("/api/v1/moderation/reviews/{id}/approve", reviewId).with(as(USER)))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/moderation/reviews").with(as(USER)))
                .andExpect(status().isForbidden());
    }

    @Test
    void reviewRequiresAuthentication() throws Exception {
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(csrf())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"body\":\"Отлично\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void reviewIsRejectedWhenRatingIsOutOfRange() throws Exception {
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":9,\"body\":\"Отлично\"}"))
                .andExpect(status().isUnprocessableEntity());
    }

    @Test
    void userRoleCannotModerateButAdminCan() throws Exception {
        createUser("admin-review@example.by", UserRole.ADMIN);
        long eventId = publish(eventJson("Турнир с отзывами", "+375291234567", "org@example.by"));
        mvc.perform(post("/api/v1/events/{id}/reviews", eventId).with(as(USER))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"rating\":5,\"body\":\"Отлично\"}"))
                .andExpect(status().isCreated());
        long reviewId = reviewId();
        mvc.perform(post("/api/v1/moderation/reviews/{id}/approve", reviewId).with(as("admin-review@example.by")))
                .andExpect(status().isOk());
    }

    private long reviewId() throws Exception {
        String response = mvc.perform(get("/api/v1/account/reviews").with(as(USER)))
                .andReturn().getResponse().getContentAsString();
        return json.readTree(response).get("content").get(0).get("id").asLong();
    }
}
