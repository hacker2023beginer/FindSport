package by.findsport;

import org.springframework.jdbc.core.JdbcTemplate;

/**
 * Очищает изменяемые таблицы между интеграционными тестами без оборачивания MockMvc в {@code @Transactional},
 * чтобы в тестах реально проверялись {@code open-in-view: false}, {@code afterCommit}-хуки и отзыв сессий.
 */
public class DatabaseCleaner {

    private final JdbcTemplate jdbc;

    public DatabaseCleaner(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public void clean() {
        jdbc.execute("""
                TRUNCATE TABLE
                    booking,
                    event_review,
                    event_media,
                    event_moderation,
                    event_offer,
                    event_sport,
                    user_favorite_event,
                    event,
                    provider_moderation,
                    provider_sport,
                    provider,
                    notification,
                    user_sport_interest,
                    user_token,
                    user_mfa_recovery_code,
                    users,
                    spring_session_attributes,
                    spring_session
                RESTART IDENTITY CASCADE
                """);
        jdbc.execute("""
                INSERT INTO platform_setting (key, value, version, updated_at, updated_by) VALUES
                    ('catalog.page_size', '20', 0, now(), NULL),
                    ('booking.window_days', '30', 0, now(), NULL),
                    ('review.auto_publish', 'false', 0, now(), NULL),
                    ('uploads.image_max_mb', '5', 0, now(), NULL),
                    ('uploads.document_max_mb', '20', 0, now(), NULL),
                    ('maintenance.enabled', 'false', 0, now(), NULL),
                    ('maintenance.message_ru', 'На платформе ведутся плановые технические работы.', 0, now(), NULL),
                    ('maintenance.message_en', 'Scheduled platform maintenance is in progress.', 0, now(), NULL)
                ON CONFLICT (key) DO UPDATE SET
                    value = EXCLUDED.value,
                    updated_at = now(),
                    updated_by = NULL
                """);
    }
}
