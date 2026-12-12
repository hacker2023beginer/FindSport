package by.findsport.tools;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Настройки генератора синтетических данных (план недели 5, задача разработчика 7).
 * Генератор включается только явным признаком {@code findsport.tools.seed.enabled=true};
 * по умолчанию выключен.
 *
 * @param events    число создаваемых мероприятий
 * @param providers число создаваемых профилей поставщиков
 * @param password  пароль учетных записей поставщиков
 * @param user      e-mail демонстрационного пользователя с заявками, избранным и уведомлениями
 * @param bookings  число заявок демонстрационного пользователя
 * @param moderator e-mail демонстрационного модератора
 * @param reviews   число создаваемых отзывов
 */
@ConfigurationProperties(prefix = "findsport.tools.seed")
public record SeedProperties(boolean enabled, int events, int providers, String password, String user, int bookings,
                              String moderator, int reviews) {

    public SeedProperties {
        if (events < 0) {
            events = 0;
        }
        if (providers < 1) {
            providers = 1;
        }
        if (password == null || password.isBlank()) {
            password = "Seed-123";
        }
        if (user == null || user.isBlank()) {
            user = "user@findsport.by";
        }
        if (bookings < 0) {
            bookings = 0;
        }
        if (moderator == null || moderator.isBlank()) {
            moderator = "moderator@findsport.by";
        }
        if (reviews < 0) {
            reviews = 0;
        }
    }
}
