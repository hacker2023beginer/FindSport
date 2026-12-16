package by.findsport.tools;

import by.findsport.domain.Address;
import by.findsport.domain.Booking;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventModeration;
import by.findsport.domain.EventOffer;
import by.findsport.domain.EventReview;
import by.findsport.domain.EventType;
import by.findsport.domain.LocalizedText;
import by.findsport.domain.Notification;
import by.findsport.domain.NotificationType;
import by.findsport.domain.Provider;
import by.findsport.domain.ProviderType;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.domain.User;
import by.findsport.domain.UserRole;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventOfferRepository;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.EventSpecifications;
import by.findsport.repository.NotificationRepository;
import by.findsport.repository.ProviderRepository;
import by.findsport.repository.RegionRepository;
import by.findsport.repository.SportRepository;
import by.findsport.repository.UserRepository;
import by.findsport.service.command.EventCommand;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Random;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import static by.findsport.repository.EventSpecifications.SEAT_TAKING_STATUSES;

/**
 * Генератор синтетических данных для проверки скорости поиска и каталога, а также для
 * демонстрационного стенда (ТЗ п. 4.12.5, п. 6.8 — нагрузочные испытания; план недели 5,
 * задача разработчика 7; план недели 9 — передача проекта).
 * <p>
 * Набор покрывает пользовательские сценарии целиком: опубликованные мероприятия с открытым
 * и закрытым приемом заявок, карточки в работе у поставщика, заявки во всех статусах, отзывы
 * (опубликованные и ожидающие модерации), избранное и уведомления. Генератор выключен по
 * умолчанию и включается только явным признаком {@code findsport.tools.seed.enabled=true}.
 * <p>
 * Запуск повторно не дублирует данные: мероприятия и отзывы создаются, только если их еще нет.
 */
@Slf4j
@Configuration
@EnableConfigurationProperties(SeedProperties.class)
class SeedConfiguration {
}

@Slf4j
@Component
@Order(2)
@ConditionalOnProperty(prefix = "findsport.tools.seed", name = "enabled", havingValue = "true")
@RequiredArgsConstructor
class SyntheticDataGenerator implements ApplicationRunner {

    private static final String[][] SPORT_NAMES = {
            {"Бег", "Running"},
            {"Плавание", "Swimming"},
            {"Баскетбол", "Basketball"},
            {"Велоспорт", "Cycling"},
            {"Теннис", "Tennis"},
            {"Йога", "Yoga"},
            {"Волейбол", "Volleyball"},
            {"Единоборства", "Combat sports"},
            {"Футбол", "Football"},
            {"Лыжный спорт", "Skiing"}};

    /** Вид спорта в предложном падеже: название мероприятия читается по-русски (было «по бег»). */
    private static final Map<String, String> SPORT_DATIVE = Map.of(
            "Бег", "бегу",
            "Плавание", "плаванию",
            "Баскетбол", "баскетболу",
            "Велоспорт", "велоспорту",
            "Теннис", "теннису",
            "Йога", "йоге",
            "Волейбол", "волейболу",
            "Единоборства", "единоборствам",
            "Футбол", "футболу",
            "Лыжный спорт", "лыжному спорту");

    private static final String[] TITLE_PREFIX = {
            "Открытый турнир", "Городской забег", "Тренировка выходного дня", "Кубок области",
            "Спортивный праздник", "Открытая тренировка", "Летний марафон", "Ночной забег",
            "Юношеские соревнования", "Лыжная гонка", "Весенний велопробег", "Турнир на пляже"};

    private static final String[] TITLE_SUFFIX = {
            "для любителей", "на открытом воздухе", "с разминкой", "с награждением",
            "для начинающих", "для всех возрастов", "с судейством", "для команд"};

    /** Населенные пункты из справочника: метки карты ставятся по ним (ТЗ п. 4.6.2). */
    private static final List<String> LOCALITIES = List.of(
            "Минск", "Брест", "Витебск", "Гомель", "Гродно", "Могилев",
            "Барановичи", "Бобруйск", "Лида", "Пинск", "Речица", "Слоним");

    /** Названия поставщиков: клубы и тренеры. */
    private static final String[][] PROVIDER_NAMES = {
            {"Беговой клуб «Старт»", "Running club Start"},
            {"Спортивная школа «Олимп»", "Sports school Olimp"},
            {"Анна Ковалёва", "Anna Kovaleva"},
            {"Дмитрий Соколов", "Dmitry Sokolov"},
            {"Плавательный центр «Волна»", "Swimming centre Volna"},
            {"Теннисный клуб «Болотный корт»", "Tennis club Court"},
            {"Велоклуб «Город»", "City cycling club"},
            {"Йога-студия «Тишина»", "Yoga studio Tishina"},
            {"Баскетбольный клуб «Мяч»", "Basketball club Myach"},
            {"Единоборства «Кулак»", "Combat sports Ruk"},
            {"Мария Орлова", "Maria Orlova"},
            {"Футбольная школа «Юность»", "Football school Yunost"}};

    /** Участники, оставившие отзывы: в отзывах видны разные авторы. */
    private static final String[][] REVIEWERS = {
            {"Мария Соколова", "maria@example.by"},
            {"Пётр Иванов", "petr@example.by"},
            {"Ольга Новикова", "olga@example.by"},
            {"Сергей Кузнецов", "sergey@example.by"}};

    private static final String[] REVIEW_TEXTS = {
            "Отличная организация: заявку приняли сразу, место ждало с комментарием команды.",
            "Соревнования прошли по регламенту, судейство объективное, болельщики поддержали.",
            "Площадка удобная, но парковка переполнена — приезжайте заранее или транспортом.",
            "Тренировка насыщенная, инструктор дал много практики и разбор ошибок.",
            "Мероприятие понравилось, единственное замечание — не хватило времени на второй круг.",
            "Свежий воздух, живая музыка, вкусные награды. Придем снова."};

    private final EventRepository events;
    private final EventOfferRepository offers;
    private final EventModerationRepository moderations;
    private final ProviderRepository providers;
    private final RegionRepository regions;
    private final SportRepository sports;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final NotificationRepository notifications;
    private final EventReviewRepository reviews;
    private final PasswordEncoder passwordEncoder;
    private final ObjectMapper objectMapper;
    private final SeedProperties properties;
    private final Clock clock;

    /** Создает спортивный словарь, поставщиков, демонстрационные учетные записи и набор данных. */
    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        List<Sport> sportList = ensureSports();
        List<Region> regionList = regions.findAll();
        List<Provider> providerList = ensureProviders(regionList, sportList);
        User demoUser = ensureDemoUser();
        User moderator = ensureModerator();

        if (events.count() > 0) {
            log.info("Синтетические данные уже присутствуют (мероприятий: {}), создание пропущено",
                    events.count());
        } else {
            createEvents(providerList, sportList, regionList);
        }
        createDemoActivity(demoUser, providerList);
        createReviews(demoUser, moderator);
    }

    // ------------------------------------------------------------------ справочники

    private List<Sport> ensureSports() {
        List<Sport> existing = sports.findAll();
        List<Sport> result = new ArrayList<>(existing);
        for (int i = 0; i < SPORT_NAMES.length; i++) {
            String code = "SPORT_" + i;
            boolean present = existing.stream().anyMatch(sport -> sport.getCode().equals(code));
            if (!present) {
                result.add(sports.save(new Sport(code,
                        new LocalizedText(SPORT_NAMES[i][0], SPORT_NAMES[i][1]))));
            }
        }
        return result;
    }

    private List<Provider> ensureProviders(List<Region> regionList, List<Sport> sportList) {
        List<Provider> result = new ArrayList<>();
        for (int i = 0; i < properties.providers(); i++) {
            final int index = i;
            String email = "seed-provider-" + index + "@example.by";
            String[] name = PROVIDER_NAMES[index % PROVIDER_NAMES.length];
            User owner = users.findByEmail(email).orElseGet(() -> {
                User created = new User(email, passwordEncoder.encode(properties.password()), UserRole.PROVIDER);
                created.setEmailVerified(true);
                created.setDisplayName(name[0]);
                return users.save(created);
            });
            Provider provider = providers.findByOwnerIdAndNameRu(owner.getId(), name[0])
                    .orElseGet(() -> {
                        Provider created = new Provider(owner,
                                index % 3 == 0 ? ProviderType.TRAINER : ProviderType.ORGANIZATION);
                        created.setName(new LocalizedText(name[0], name[1]));
                        created.setDescription(new LocalizedText(
                                created.getType() == ProviderType.TRAINER
                                        ? "Индивидуальный тренер и открытые тренировки: опыт работы "
                                        + "со спортсменами разного уровня."
                                        : "Спортивный клуб и организация: открытые тренировки, турниры и секции.",
                                null));
                        created.setRegion(regionList.get(index % regionList.size()));
                        created.setAddress(new Address(null, "Минск", "ул. Спортивная",
                                String.valueOf(index + 1)));
                        created.setWorkingHours(new LocalizedText("Ежедневно 9:00–21:00", null));
                        created.setContactEmail(email);
                        created.setContactPhone("+375291234567");
                        created.getSports().add(sportList.get(index % sportList.size()));
                        created.setStatus(CardStatus.PUBLISHED);
                        created.setPublishedAt(OffsetDateTime.now(clock).minusSeconds(index * 3600L).toInstant());
                        return providers.save(created);
                    });
            result.add(provider);
        }
        return result;
    }

    /** Демонстрационный пользователь: заявки, избранное, уведомления (ТЗ п. 4.2.5, 4.6.6). */
    private User ensureDemoUser() {
        String email = properties.user().toLowerCase();
        return users.findByEmail(email).orElseGet(() -> {
            User created = new User(email, passwordEncoder.encode(properties.password()), UserRole.USER);
            created.setEmailVerified(true);
            created.setDisplayName("Иван Иванов");
            created.setPhone("+375291234567");
            return users.save(created);
        });
    }

    /** Демонстрационный модератор: панель модератора с непустой очередью отзывов. */
    private User ensureModerator() {
        String email = properties.moderator().toLowerCase();
        return users.findByEmail(email).orElseGet(() -> {
            User created = new User(email, passwordEncoder.encode(properties.password()), UserRole.MODERATOR);
            created.setEmailVerified(true);
            created.setDisplayName("Мария Модератор");
            return users.save(created);
        });
    }

    // ------------------------------------------------------------------ мероприятия

    private void createEvents(List<Provider> providerList, List<Sport> sportList, List<Region> regionList) {
        Random random = new Random(2026);
        OffsetDateTime now = OffsetDateTime.now(clock);
        List<Event> batch = new ArrayList<>();
        for (int i = 0; i < properties.events(); i++) {
            Provider provider = providerList.get(random.nextInt(providerList.size()));
            Sport sport = sportList.get(random.nextInt(sportList.size()));
            Region region = regionList.get(random.nextInt(regionList.size()));
            String locality = LOCALITIES.get(random.nextInt(LOCALITIES.size()));
            Event event = new Event(provider, EventType.values()[random.nextInt(EventType.values().length)]);
            String dative = SPORT_DATIVE.getOrDefault(sport.getName().getRu(), sport.getName().getRu().toLowerCase());
            event.setTitle(new LocalizedText(
                    TITLE_PREFIX[random.nextInt(TITLE_PREFIX.length)] + " по " + dative
                            + " в " + locality + " — " + TITLE_SUFFIX[random.nextInt(TITLE_SUFFIX.length)],
                    sport.getName().getEn() + " event in " + locality));
            event.setDescription(new LocalizedText(
                    "Открытое мероприятие для всех желающих: " + sport.getName().getRu().toLowerCase()
                            + " в " + locality + ". Приходите поддержать спортсменов и познакомиться с командой.",
                    "Open event in " + locality));
            event.setConditions(new LocalizedText("Регистрация на месте, форма свободная.", null));
            event.setStartsAt(now.plusDays(random.nextInt(120) + 1).withHour(9).withMinute(0).withSecond(0).withNano(0));
            event.setEndsAt(event.getStartsAt().plusHours(3));
            event.setRegion(region);
            event.setAddress(new Address(null, locality, "ул. Спортивная",
                    String.valueOf(1 + random.nextInt(50))));
            event.setAgeMin(6 + random.nextInt(30));
            event.setAgeMax(event.getAgeMin() + random.nextInt(20));
            // Часть мероприятий — с жестким лимитом: видно закрытую регистрацию (п. 4.9.7).
            event.setParticipantLimit(i % 7 == 0 ? 2 : random.nextInt(60) + 20);
            // Часть мероприятий — с уже истекшим сроком регистрации (п. 4.9.6).
            if (i % 11 == 0) {
                event.setRegistrationDeadline(now.minusDays(random.nextInt(10) + 1));
            } else {
                event.setRegistrationDeadline(event.getStartsAt().minusDays(random.nextInt(3) + 1));
            }
            event.setContactPhone("+375291234567");
            event.getSports().add(sport);
            event.setStatus(CardStatus.PUBLISHED);
            event.setPublishedAt(now.minusSeconds(random.nextInt(2_000_000)).toInstant());
            batch.add(event);
            if (batch.size() >= 500) {
                persist(batch);
            }
        }
        persist(batch);
        createDraftCards(providerList, sportList, regionList);
    }

    /**
     * Черновик и карточка, отправленная на модерацию: в кабинете поставщика и в очереди
     * модератора видны незавершенные публикации (ТЗ п. 4.2.7, 4.2.8).
     */
    private void createDraftCards(List<Provider> providerList, List<Sport> sportList, List<Region> regionList) {
        if (providerList.isEmpty()) {
            return;
        }
        Provider provider = providerList.get(0);
        Sport sport = sportList.get(0);
        Region region = regionList.get(0);
        OffsetDateTime now = OffsetDateTime.now(clock);

        Event draft = new Event(provider, EventType.TRAINING);
        draft.setTitle(new LocalizedText("Утренняя тренировка по " + SPORT_DATIVE.get(sport.getName().getRu())
                + " (черновик)", null));
        draft.setDescription(new LocalizedText("Черновик карточки: описание и программа уточняются.", null));
        draft.setConditions(new LocalizedText("Форма свободная, заявка по адресу организатора.", null));
        draft.setStartsAt(now.plusDays(12).withHour(7).withMinute(0).withSecond(0).withNano(0));
        draft.setEndsAt(draft.getStartsAt().plusHours(2));
        draft.setRegion(region);
        draft.setAddress(new Address(null, "Минск", "ул. Спортивная", "12"));
        draft.setAgeMin(14);
        draft.setAgeMax(60);
        draft.setParticipantLimit(15);
        draft.setContactPhone("+375291234567");
        draft.getSports().add(sport);
        draft.setStatus(CardStatus.DRAFT);
        events.save(draft);
        EventOffer draftOffer = offers.save(new EventOffer(draft, new LocalizedText("Участие", "Participation"),
                BigDecimal.valueOf(20)));
        draft.getOffers().add(draftOffer);

        Event onModeration = new Event(provider, EventType.MASTER_CLASS);
        onModeration.setTitle(new LocalizedText("Открытая мастерская по " + SPORT_DATIVE.get(sport.getName().getRu())
                + " (на модерации)", null));
        onModeration.setDescription(new LocalizedText("Карточка отправлена на модерацию: ожидает решения.", null));
        onModeration.setConditions(new LocalizedText("Количество мест ограничено, заявка по ссылке.", null));
        onModeration.setStartsAt(now.plusDays(20).withHour(11).withMinute(0).withSecond(0).withNano(0));
        onModeration.setEndsAt(onModeration.getStartsAt().plusHours(2));
        onModeration.setRegion(region);
        onModeration.setAddress(new Address(null, "Минск", "ул. Спортивная", "14"));
        onModeration.setAgeMin(16);
        onModeration.setAgeMax(45);
        onModeration.setParticipantLimit(10);
        onModeration.setContactPhone("+375291234567");
        onModeration.getSports().add(sport);
        onModeration.setStatus(CardStatus.ON_MODERATION);
        events.save(onModeration);
        EventOffer modOffer = offers.save(new EventOffer(onModeration, new LocalizedText("Участие", "Participation"),
                BigDecimal.valueOf(25)));
        onModeration.getOffers().add(modOffer);
        submitForModeration(onModeration, provider.getOwner());
    }

    /**
     * Карточка, отправленная на модерацию, попадает в очередь панели модератора (ТЗ п. 4.14.3):
     * снимок версии сохраняется так же, как при отправке поставщиком.
     */
    private void submitForModeration(Event event, User submittedBy) {
        try {
            String snapshot = objectMapper.writeValueAsString(EventCommand.of(event).normalized());
            moderations.save(new EventModeration(event, submittedBy, snapshot));
        } catch (JsonProcessingException e) {
            log.warn("Не удалось сформировать снимок карточки для очереди модерации: {}", e.getMessage());
        }
    }

    private void persist(List<Event> batch) {
        if (batch.isEmpty()) {
            return;
        }
        List<Event> saved = events.saveAll(batch);
        for (Event event : saved) {
            // Разброс цен: часть мероприятий бесплатна — фильтр «Только бесплатные» тоже проверяем.
            int price = event.getId() % 5 == 0 ? 0 : 15 + (int) (event.getId() % 85);
            EventOffer offer = new EventOffer(event, new LocalizedText("Участие", null),
                    BigDecimal.valueOf(price));
            offers.save(offer);
            // Предложение добавляется и в коллекцию карточки: в пределах одной транзакции
            // карточка остается управляемой, и ее коллекция должна быть полной.
            event.getOffers().add(offer);
            if (event.getId() % 4 == 0) {
                EventOffer extra = new EventOffer(event, new LocalizedText("Участие с экипировкой", null),
                        BigDecimal.valueOf(price + 15));
                offers.save(extra);
                event.getOffers().add(extra);
            }
        }
        batch.clear();
    }

    // ------------------------------------------------------------------ активность пользователя

    /**
     * Заявки демонстрационного пользователя во всех статусах, избранное и уведомления
     * (ТЗ п. 4.2.5, 4.2.11, 4.6.6): на них проверяются кабинет пользователя, обработка заявок
     * организатором и рассылка уведомлений.
     */
    private void createDemoActivity(User user, List<Provider> providerList) {
        if (properties.bookings() == 0 || providerList.isEmpty() || bookings.count() > 0) {
            return;
        }
        // Заявки демонстрационного пользователя относятся к мероприятиям первого поставщика:
        // их видно в его кабинете (п. 4.6.7). Если у него нет опубликованных карточек —
        // берём любые опубликованные, чтобы демонстрация была возможна в любой базе.
        List<Event> published = events.findByProviderIdAndStatusOrderByIdAsc(
                providerList.get(0).getId(), CardStatus.PUBLISHED);
        if (published.isEmpty()) {
            published = events.findAll(EventSpecifications.published(), PageRequest.of(0, 50)).getContent();
        }
        if (published.isEmpty()) {
            return;
        }
        Random random = new Random(77);
        int created = 0;
        for (Event event : published) {
            if (created >= properties.bookings()) {
                break;
            }
            if (event.getOffers().isEmpty() || bookings.existsByEventIdAndUserIdAndStatusIn(
                    event.getId(), user.getId(), SEAT_TAKING_STATUSES)) {
                continue;
            }
            Booking booking = new Booking(event, user, event.getOffers().iterator().next(), "Иван Иванов");
            booking.setContactPhone("+375291234567");
            booking.setContactEmail(user.getEmail());
            if (created % 3 == 2) {
                booking.reject("Мест больше нет");
                notifications.save(new Notification(user, NotificationType.BOOKING_REJECTED,
                        "Заявка на «" + event.getTitle().getRu() + "» отклонена",
                        "Организатор отклонил заявку. Причина: мест больше нет",
                        "/events/" + event.getId()));
            } else if (created % 3 == 1) {
                booking.confirm();
                notifications.save(new Notification(user, NotificationType.BOOKING_CONFIRMED,
                        "Заявка на «" + event.getTitle().getRu() + "» подтверждена",
                        "Организатор подтвердил вашу заявку. Ждем вас на мероприятии.",
                        "/events/" + event.getId()));
            } else {
                notifications.save(new Notification(user, NotificationType.BOOKING_SUBMITTED,
                        "Заявка на «" + event.getTitle().getRu() + "» принята",
                        "Заявка отправлена организатору. Ожидайте подтверждения.",
                        "/events/" + event.getId()));
            }
            bookings.save(booking);
            if (created % 2 == 0) {
                user.getFavoriteEvents().add(event);
            }
            created++;
        }
        notifications.save(new Notification(user, NotificationType.EVENT_CHANGED,
                "Дата и время мероприятия изменились",
                "Организатор перенес мероприятие. Посмотрите новые условия участия.",
                "/account/notifications"));
        users.save(user);
    }

    // ------------------------------------------------------------------ отзывы

    /**
     * Отзывы о мероприятиях: опубликованные видны в публичной карточке, ожидающие — в очереди
     * модерации (ТЗ п. 4.2.12, 4.14.3).
     */
    private void createReviews(User demoUser, User moderator) {
        if (properties.reviews() == 0 || reviews.count() > 0) {
            return;
        }
        List<Event> published = events.findAll(EventSpecifications.published(), PageRequest.of(0, 40)).getContent();
        if (published.isEmpty()) {
            return;
        }
        Random random = new Random(31);
        List<User> reviewers = new ArrayList<>();
        reviewers.add(demoUser);
        for (String[] reviewer : REVIEWERS) {
            reviewers.add(users.findByEmail(reviewer[1]).orElseGet(() -> {
                User created = new User(reviewer[1], passwordEncoder.encode(properties.password()), UserRole.USER);
                created.setEmailVerified(true);
                created.setDisplayName(reviewer[0]);
                return users.save(created);
            }));
        }
        int created = 0;
        for (Event event : published) {
            if (created >= properties.reviews()) {
                break;
            }
            User author = reviewers.get(random.nextInt(reviewers.size()));
            EventReview review = new EventReview(event, author, (short) (3 + random.nextInt(3)),
                    REVIEW_TEXTS[random.nextInt(REVIEW_TEXTS.length)]);
            if (created % 4 == 3) {
                // Отзыв, ожидающий решения модератора: он попадает в очередь панели модератора.
                reviews.save(review);
            } else {
                review.approve(moderator, OffsetDateTime.now(clock).toInstant());
                reviews.save(review);
            }
            created++;
        }
        log.info("Создано отзывов: {}", created);
    }
}
