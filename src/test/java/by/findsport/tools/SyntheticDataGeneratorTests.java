package by.findsport.tools;

import static org.assertj.core.api.Assertions.assertThat;

import by.findsport.TestcontainersConfiguration;
import by.findsport.domain.BookingStatus;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventReview;
import by.findsport.domain.MediaType;
import by.findsport.domain.ProviderType;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventMediaRepository;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventOfferRepository;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.LocalityRepository;
import by.findsport.repository.NotificationRepository;
import by.findsport.repository.ProviderRepository;
import by.findsport.repository.RegionRepository;
import by.findsport.repository.SportRepository;
import by.findsport.repository.UserRepository;
import by.findsport.service.storage.FileStorage;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.time.Clock;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;

/**
 * Генератор демонстрационных данных: проверяется состав набора и его повторяемость.
 * Данные создаются в транзакции теста и откатываются вместе с ним.
 */
@SpringBootTest
@Import(TestcontainersConfiguration.class)
@Transactional
class SyntheticDataGeneratorTests {

    @Autowired
    EventRepository events;
    @Autowired
    EventOfferRepository offers;
    @Autowired
    EventModerationRepository moderations;
    @Autowired
    ProviderRepository providers;
    @Autowired
    RegionRepository regions;
    @Autowired
    SportRepository sports;
    @Autowired
    UserRepository users;
    @Autowired
    BookingRepository bookings;
    @Autowired
    NotificationRepository notifications;
    @Autowired
    EventReviewRepository reviews;
    @Autowired
    EventMediaRepository media;
    @Autowired
    LocalityRepository localities;
    @Autowired
    FileStorage storage;
    @Autowired
    PasswordEncoder passwordEncoder;
    @Autowired
    ObjectMapper objectMapper;
    @Autowired
    Clock clock;

    @Test
    void generatorCreatesDemoScenario() {
        run(25, 3, 4);

        // Опубликованные мероприятия плюс черновик и карточка на модерации.
        assertThat(events.count()).isEqualTo(27);
        assertThat(events.findByStatus(CardStatus.PUBLISHED, PageRequest.of(0, 50)).getTotalElements()).isEqualTo(25);
        assertThat(events.findByStatus(CardStatus.DRAFT, PageRequest.of(0, 50)).getTotalElements()).isEqualTo(1);
        assertThat(events.findByStatus(CardStatus.ON_MODERATION, PageRequest.of(0, 50)).getTotalElements()).isEqualTo(1);
        // Карточка на модерации попадает в очередь модератора (п. 4.14.3).
        assertThat(moderations.count()).isEqualTo(1);

        // Название мероприятия читается по-русски: вид спорта в предложном падеже.
        assertThat(events.findAll().stream().map(event -> event.getTitle().getRu()))
                .allMatch(title -> !title.contains(" по бег в"))
                .anyMatch(title -> title.contains("по бегу") || title.contains("по плаванию")
                        || title.contains("по велоспорту") || title.contains("по теннису"));

        // Адреса и координаты берутся из справочника населенных пунктов (п. 4.2.6, 4.4.6).
        assertThat(localities.count()).isGreaterThan(100);
        assertThat(events.findAll()).allMatch(event -> event.getLatitude() != null && event.getLongitude() != null);

        // Демонстрационные материалы: фото, видео и документы на части карточек (п. 4.1.7).
        assertThat(media.findAll().stream().filter(m -> m.getType() == MediaType.IMAGE).count()).isPositive();
        assertThat(media.findAll().stream().filter(m -> m.getType() == MediaType.VIDEO_LINK).count()).isPositive();
        assertThat(media.findAll().stream().filter(m -> m.getType() == MediaType.DOCUMENT).count()).isPositive();
        assertThat(media.findAll().stream().filter(m -> m.getType() == MediaType.IMAGE))
                .allMatch(m -> storage.load(m.getStorageKey()).exists());

        // Клубы, школы и центры в демо-наборе — организации, а не тренеры.
        assertThat(providers.findAll())
                .filteredOn(p -> p.getType() == ProviderType.TRAINER)
                .allMatch(p -> !p.getName().getRu().contains("клуб")
                        && !p.getName().getRu().contains("школа")
                        && !p.getName().getRu().contains("центр"));

        // Демонстрационные учетные записи и их активность.
        assertThat(users.findByEmail("user@findsport.by")).isPresent();
        assertThat(users.findByEmail("moderator@findsport.by")).isPresent();
        assertThat(users.findByEmail("seed-provider-0@example.by")).isPresent();
        assertThat(notifications.count()).isPositive();
        assertThat(bookings.findByUserIdOrderByCreatedAtDesc(
                users.findByEmail("user@findsport.by").orElseThrow().getId()))
                .extracting(booking -> booking.getStatus())
                .contains(BookingStatus.SUBMITTED);

        // Отзывы: часть опубликована, часть ждет решения модератора.
        assertThat(reviews.count()).isEqualTo(4);
        assertThat(reviews.countByStatus(CardStatus.ON_MODERATION)).isPositive();
        assertThat(reviews.countByStatus(CardStatus.PUBLISHED)).isPositive();
    }

    @Test
    void generatorDoesNotDuplicateDataOnRepeatedRun() {
        run(10, 2, 3);
        long eventsAfterFirstRun = events.count();
        long reviewsAfterFirstRun = reviews.count();

        run(10, 2, 3);

        assertThat(events.count()).isEqualTo(eventsAfterFirstRun);
        assertThat(reviews.count()).isEqualTo(reviewsAfterFirstRun);
    }

    private void run(int eventCount, int providerCount, int reviewCount) {
        SeedProperties properties = new SeedProperties(true, eventCount, providerCount, "Seed-123",
                "user@findsport.by", 4, "moderator@findsport.by", reviewCount);
        SyntheticDataGenerator generator = new SyntheticDataGenerator(events, offers, moderations, media, providers,
                regions, sports, users, bookings, notifications, reviews, localities, storage, passwordEncoder,
                objectMapper, properties, clock);
        generator.run(null);
    }
}
