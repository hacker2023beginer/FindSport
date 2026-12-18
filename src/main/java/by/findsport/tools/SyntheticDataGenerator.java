package by.findsport.tools;

import by.findsport.domain.Address;
import by.findsport.domain.Booking;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventMedia;
import by.findsport.domain.EventModeration;
import by.findsport.domain.EventOffer;
import by.findsport.domain.EventReview;
import by.findsport.domain.EventType;
import by.findsport.domain.Locality;
import by.findsport.domain.LocalizedText;
import by.findsport.domain.MediaType;
import by.findsport.domain.Notification;
import by.findsport.domain.NotificationType;
import by.findsport.domain.Provider;
import by.findsport.domain.ProviderType;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.domain.User;
import by.findsport.domain.UserRole;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventMediaRepository;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventOfferRepository;
import by.findsport.repository.EventRepository;
import by.findsport.repository.EventReviewRepository;
import by.findsport.repository.EventSpecifications;
import by.findsport.repository.LocalityRepository;
import by.findsport.repository.NotificationRepository;
import by.findsport.repository.ProviderRepository;
import by.findsport.repository.RegionRepository;
import by.findsport.repository.SportRepository;
import by.findsport.repository.UserRepository;
import by.findsport.service.command.EventCommand;
import by.findsport.service.storage.FileStorage;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.awt.BasicStroke;
import java.awt.Color;
import java.awt.Font;
import java.awt.FontMetrics;
import java.awt.GradientPaint;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.geom.Ellipse2D;
import java.awt.geom.RoundRectangle2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import javax.imageio.ImageIO;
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
 * (опубликованные и ожидающие модерации), избранное, уведомления и демонстрационные медиа.
 * Генератор включен по умолчанию, чтобы демо-стенд был наполнен сразу после запуска на любой
 * машине; в промышленной среде его отключают признаком {@code SEED_ENABLED=false}.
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
    private static final Map<String, String> SPORT_DATIVE = Map.ofEntries(
            Map.entry("Бег", "бегу"),
            Map.entry("Плавание", "плаванию"),
            Map.entry("Баскетбол", "баскетболу"),
            Map.entry("Велоспорт", "велоспорту"),
            Map.entry("Теннис", "теннису"),
            Map.entry("Йога", "йоге"),
            Map.entry("Волейбол", "волейболу"),
            Map.entry("Единоборства", "единоборствам"),
            Map.entry("Футбол", "футболу"),
            Map.entry("Лыжный спорт", "лыжному спорту"),
            Map.entry("Фитнес", "фитнесу"),
            Map.entry("Хоккей", "хоккею"),
            Map.entry("Лёгкая атлетика", "лёгкой атлетике"),
            Map.entry("Триатлон", "триатлону"));

    private static final String[] TITLE_PREFIX = {
            "Открытый турнир", "Спортивный праздник", "Тренировка выходного дня", "Кубок области",
            "Городские соревнования", "Открытая тренировка", "Фестиваль спорта", "Первенство города",
            "Юношеские соревнования", "Выходная тренировка", "Открытый фестиваль", "Соревнования для всех"};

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

    /** Демонстрационные видео: публичные ссылки (YouTube, Vimeo) для проверки блока видео. */
    private static final String[] VIDEO_URLS = {
            "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
            "https://www.youtube.com/watch?v=jNQXAC9IVRw",
            "https://www.youtube.com/watch?v=ScMzIvxBSi4",
            "https://vimeo.com/76979871"};

    private final EventRepository events;
    private final EventOfferRepository offers;
    private final EventModerationRepository moderations;
    private final EventMediaRepository media;
    private final ProviderRepository providers;
    private final RegionRepository regions;
    private final SportRepository sports;
    private final UserRepository users;
    private final BookingRepository bookings;
    private final NotificationRepository notifications;
    private final EventReviewRepository reviews;
    private final LocalityRepository localities;
    private final FileStorage storage;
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
        List<Locality> localityList = localities.findAll();
        List<Provider> providerList = ensureProviders(regionList, sportList, localityList);
        User demoUser = ensureDemoUser();
        User moderator = ensureModerator();

        if (events.count() > 0) {
            log.info("Синтетические данные уже присутствуют (мероприятий: {}), создание пропущено",
                    events.count());
            if (media.count() == 0) {
                // База могла быть создана прежней версией генератора без медиаматериалов:
                // дополняем опубликованные карточки фото, видео и документами.
                createDemoMedia();
            }
        } else {
            createEvents(providerList, sportList, regionList, localityList);
            createDemoMedia();
        }
        createDemoActivity(demoUser, providerList);
        createReviews(demoUser, moderator);
    }

    // ------------------------------------------------------------------ справочники

    private List<Sport> ensureSports() {
        List<Sport> existing = sports.findAll();
        // Базовый справочник видов спорта уже создан миграцией V11 — дублировать его не нужно.
        if (!existing.isEmpty()) {
            return existing;
        }
        List<Sport> result = new ArrayList<>();
        for (int i = 0; i < SPORT_NAMES.length; i++) {
            String code = "SPORT_" + i;
            result.add(sports.save(new Sport(code,
                    new LocalizedText(SPORT_NAMES[i][0], SPORT_NAMES[i][1]))));
        }
        return result;
    }

    private List<Provider> ensureProviders(List<Region> regionList, List<Sport> sportList, List<Locality> localityList) {
        MinskPoint minsk = MinskPoint.from(localityList, regionList);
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
                        ProviderType type = isTrainerName(name[0])
                                ? ProviderType.TRAINER : ProviderType.ORGANIZATION;
                        Provider created = new Provider(owner, type);
                        created.setName(new LocalizedText(name[0], name[1]));
                        created.setDescription(new LocalizedText(
                                type == ProviderType.TRAINER
                                        ? "Индивидуальный тренер и открытые тренировки: опыт работы "
                                        + "со спортсменами разного уровня."
                                        : "Спортивный клуб и организация: открытые тренировки, турниры и секции.",
                                null));
                        created.setRegion(minsk.region());
                        created.setAddress(new Address(null, minsk.name(), "ул. Спортивная",
                                String.valueOf(index + 1)));
                        created.setLatitude(minsk.latitude());
                        created.setLongitude(minsk.longitude());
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

    /** Тренеры — только персональные имена из набора; клубы, школы и центры остаются организациями. */
    private static boolean isTrainerName(String nameRu) {
        return "Анна Ковалёва".equals(nameRu) || "Дмитрий Соколов".equals(nameRu) || "Мария Орлова".equals(nameRu);
    }

    /** Минск из справочника (для адреса и координат поставщиков); запасной вариант — произвольная область. */
    private record MinskPoint(Region region, String name, BigDecimal latitude, BigDecimal longitude) {
        static MinskPoint from(List<Locality> localityList, List<Region> regionList) {
            Locality minsk = localityList.stream()
                    .filter(l -> "MINSK".equals(l.getRegionCode()) && "Минск".equalsIgnoreCase(l.getNameRu()))
                    .findFirst().orElse(null);
            if (minsk != null) {
                Region region = regionList.stream()
                        .filter(r -> r.getCode().equals("MINSK")).findFirst()
                        .orElse(regionList.get(0));
                return new MinskPoint(region, "Минск", minsk.getLatitude(), minsk.getLongitude());
            }
            Region fallback = regionList.stream()
                    .filter(r -> r.getCode().equals("MINSK")).findFirst().orElse(regionList.get(0));
            return new MinskPoint(fallback, "Минск", null, null);
        }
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

    private void createEvents(List<Provider> providerList, List<Sport> sportList, List<Region> regionList,
                              List<Locality> localityList) {
        Random random = new Random(2026);
        OffsetDateTime now = OffsetDateTime.now(clock);
        Map<String, Region> regionsByCode = new HashMap<>();
        regionList.forEach(region -> regionsByCode.put(region.getCode(), region));
        List<Event> batch = new ArrayList<>();
        for (int i = 0; i < properties.events(); i++) {
            Provider provider = providerList.get(random.nextInt(providerList.size()));
            Sport sport = sportList.get(random.nextInt(sportList.size()));
            Region region;
            String localityName;
            BigDecimal latitude = null;
            BigDecimal longitude = null;
            if (!localityList.isEmpty()) {
                // Населенный пункт берется из справочника РБ: область и координаты — из него (п. 4.2.6, 4.4.6).
                Locality locality = localityList.get(random.nextInt(localityList.size()));
                Region byLocality = regionsByCode.get(locality.getRegionCode());
                if (byLocality != null) {
                    region = byLocality;
                    localityName = locality.getNameRu();
                    latitude = locality.getLatitude();
                    longitude = locality.getLongitude();
                } else {
                    region = regionList.get(random.nextInt(regionList.size()));
                    localityName = locality.getNameRu();
                }
            } else {
                region = regionList.get(random.nextInt(regionList.size()));
                localityName = LOCALITIES.get(random.nextInt(LOCALITIES.size()));
            }
            Event event = new Event(provider, EventType.values()[random.nextInt(EventType.values().length)]);
            String dative = SPORT_DATIVE.getOrDefault(sport.getName().getRu(), sport.getName().getRu().toLowerCase());
            event.setTitle(new LocalizedText(
                    TITLE_PREFIX[random.nextInt(TITLE_PREFIX.length)] + " по " + dative
                            + " в " + localityName + " — " + TITLE_SUFFIX[random.nextInt(TITLE_SUFFIX.length)],
                    sport.getName().getEn() + " event in " + localityName));
            event.setDescription(new LocalizedText(
                    "Открытое мероприятие для всех желающих: " + sport.getName().getRu().toLowerCase()
                            + " в " + localityName + ". Приходите поддержать спортсменов и познакомиться с командой.",
                    "Open event in " + localityName));
            event.setConditions(new LocalizedText("Регистрация на месте, форма свободная.", null));
            event.setStartsAt(now.plusDays(random.nextInt(120) + 1).withHour(9).withMinute(0).withSecond(0).withNano(0));
            event.setEndsAt(event.getStartsAt().plusHours(3));
            event.setRegion(region);
            event.setAddress(new Address(null, localityName, "ул. Спортивная",
                    String.valueOf(1 + random.nextInt(50))));
            event.setLatitude(latitude);
            event.setLongitude(longitude);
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
        createDraftCards(providerList, sportList, regionList, localityList);
    }

    /**
     * Фотографии, видеоссылки и документы для части мероприятий (ТЗ п. 4.1.7, 4.11.6):
     * на демо-карточках видны галерея, видео и документы. Файлы пишутся в хранилище
     * приложения, записи — опубликованы.
     */
    private void createDemoMedia() {
        List<Event> published = events.findAll(EventSpecifications.published(),
                PageRequest.of(0, 20, org.springframework.data.domain.Sort.by("id"))).getContent();
        if (published.isEmpty()) {
            return;
        }
        int index = 0;
        int imagesCreated = 0;
        int videosCreated = 0;
        int documentsCreated = 0;
        for (Event event : published) {
            int imageCount = index < 10 ? 2 : 1;
            for (int n = 1; n <= imageCount; n++) {
                if (attachImage(event, n)) {
                    imagesCreated++;
                }
            }
            if (index % 2 == 0) {
                attachVideo(event, index);
                videosCreated++;
            }
            if (index < 5) {
                if (attachDocument(event, index)) {
                    documentsCreated++;
                }
            }
            index++;
        }
        log.info("Созданы демонстрационные материалы: изображений {}, видео {}, документов {}",
                imagesCreated, videosCreated, documentsCreated);
    }

    private boolean attachImage(Event event, int variant) {
        try {
            byte[] bytes = renderPoster(event, variant);
            String key = storage.store("events/" + event.getId(), ".jpg",
                    () -> new ByteArrayInputStream(bytes));
            EventMedia image = new EventMedia(event, MediaType.IMAGE);
            image.setStorageKey(key);
            image.setOriginalFilename("poster-" + variant + ".jpg");
            image.setContentType("image/jpeg");
            image.setSizeBytes((long) bytes.length);
            image.setPublished(true);
            media.save(image);
            return true;
        } catch (RuntimeException e) {
            log.warn("Не удалось создать изображение для события {}: {}", event.getId(), e.getMessage());
            return false;
        }
    }

    private void attachVideo(Event event, int index) {
        EventMedia video = new EventMedia(event, MediaType.VIDEO_LINK);
        video.setVideoUrl(VIDEO_URLS[index % VIDEO_URLS.length]);
        video.setPublished(true);
        media.save(video);
    }

    private boolean attachDocument(Event event, int index) {
        try {
            byte[] bytes = renderPdf(event);
            String key = storage.store("events/" + event.getId(), ".pdf",
                    () -> new ByteArrayInputStream(bytes));
            EventMedia document = new EventMedia(event, MediaType.DOCUMENT);
            document.setStorageKey(key);
            document.setOriginalFilename("polozhenie-" + (index + 1) + ".pdf");
            document.setContentType("application/pdf");
            document.setSizeBytes((long) bytes.length);
            document.setPublished(true);
            media.save(document);
            return true;
        } catch (RuntimeException e) {
            log.warn("Не удалось создать документ для события {}: {}", event.getId(), e.getMessage());
            return false;
        }
    }

    /** Постер мероприятия: цветной градиент по виду спорта и крупный заголовок. */
    private static byte[] renderPoster(Event event, int variant) {
        int width = 960;
        int height = 600;
        BufferedImage image = new BufferedImage(width, height, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = image.createGraphics();
        try {
            g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
            g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
            Color[] palettes = {
                    new Color(0x0B, 0x3B, 0x8C), new Color(0x0E, 0x7C, 0x5A),
                    new Color(0x5B, 0x21, 0xB6), new Color(0xB5, 0x47, 0x08)};
            Color base = palettes[Math.floorMod(variant + event.getId().intValue(), palettes.length)];
            Color deep = base.darker().darker();
            g.setPaint(new GradientPaint(0, 0, deep, width, height, base));
            g.fillRect(0, 0, width, height);
            // Крупные полупрозрачные круги — декоративный фон постера.
            g.setColor(new Color(255, 255, 255, 26));
            g.fill(new Ellipse2D.Double(width - 330, -120, 460, 460));
            g.fill(new Ellipse2D.Double(-140, height - 260, 400, 400));
            g.setStroke(new BasicStroke(6f));
            g.setColor(new Color(255, 255, 255, 70));
            g.draw(new Ellipse2D.Double(width - 250, height - 220, 300, 300));
            g.draw(new RoundRectangle2D.Double(48, 48, width - 96, height - 96, 36, 36));

            String sport = event.getSports().isEmpty() ? "Спорт" : event.getSports().iterator().next().getName().getRu();
            String title = event.getTitle().getRu();
            if (title.length() > 58) {
                title = title.substring(0, 57) + "…";
            }
            g.setColor(new Color(255, 255, 255, 235));
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 52));
            FontMetrics fm = g.getFontMetrics();
            g.drawString(sport.toUpperCase(), 96, 160);
            g.setColor(Color.WHITE);
            g.setFont(new Font(Font.SANS_SERIF, Font.BOLD, 40));
            fm = g.getFontMetrics();
            drawWrapped(g, title, 96, 250, width - 192, fm.getHeight());
            g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 22));
            g.setColor(new Color(255, 255, 255, 210));
            g.drawString("FindSport · спортивная Беларусь", 96, height - 84);
            g.drawString(event.getAddress() == null ? "" : event.getAddress().getLocality(),
                    width - 96 - g.getFontMetrics().stringWidth(
                            event.getAddress() == null ? "" : event.getAddress().getLocality()),
                    height - 84);
        } finally {
            g.dispose();
        }
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            ImageIO.write(image, "jpg", out);
            return out.toByteArray();
        } catch (IOException e) {
            throw new IllegalStateException("Не удалось сформировать постер", e);
        }
    }

    private static void drawWrapped(Graphics2D g, String text, int x, int y, int maxWidth, int lineHeight) {
        StringBuilder line = new StringBuilder();
        int currentY = y;
        for (String word : text.split(" ")) {
            String candidate = line.isEmpty() ? word : line + " " + word;
            if (g.getFontMetrics().stringWidth(candidate) > maxWidth && !line.isEmpty()) {
                g.drawString(line.toString(), x, currentY);
                currentY += lineHeight;
                line = new StringBuilder(word);
            } else {
                line = new StringBuilder(candidate);
            }
        }
        if (!line.isEmpty()) {
            g.drawString(line.toString(), x, currentY);
        }
    }

    /** Простой PDF-документ «Положение о мероприятии» (ТЗ п. 4.1.7: документы в PDF). */
    private static byte[] renderPdf(Event event) {
        String title = sanitizePdfText(event.getTitle().getRu());
        String place = event.getAddress() == null ? "" : sanitizePdfText(event.getAddress().getLocality());
        String content = """
                BT /F1 20 Tf 56 780 Td (FindSport. %s) Tj ET
                BT /F1 14 Tf 56 740 Td (Polozhenie o meropriyatii: %s) Tj ET
                BT /F1 12 Tf 56 712 Td (Mesto provedeniya: %s) Tj ET
                BT /F1 12 Tf 56 690 Td (Nastoyashchiy dokument opisyvaet pravila uchastiya i programmu meropriyatiya.) Tj ET
                BT /F1 12 Tf 56 668 Td (Zaiavki primimayutsya na platforme FindSport do okonchaniya registratsii.) Tj ET
                """.formatted(place, title, place);
        byte[] stream = content.getBytes(StandardCharsets.US_ASCII);
        StringBuilder sb = new StringBuilder();
        sb.append("%PDF-1.4\n");
        int[] offsets = new int[6];
        offsets[1] = sb.length();
        sb.append("1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n");
        offsets[2] = sb.length();
        sb.append("2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n");
        offsets[3] = sb.length();
        sb.append("3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] ")
                .append("/Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >> endobj\n");
        offsets[4] = sb.length();
        sb.append("4 0 obj << /Length ").append(stream.length).append(" >> stream\n")
                .append(content).append("endstream endobj\n");
        offsets[5] = sb.length();
        sb.append("5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n");
        int xref = sb.length();
        sb.append("xref\n0 6\n0000000000 65535 f \n");
        for (int i = 1; i <= 5; i++) {
            sb.append(String.format("%010d 00000 n \n", offsets[i]));
        }
        sb.append("trailer << /Size 6 /Root 1 0 R >>\nstartxref\n").append(xref).append("\n%%EOF\n");
        return sb.toString().getBytes(StandardCharsets.US_ASCII);
    }

    /** Кириллица в базовых шрифтах PDF не начертывается: заменяем на русскую транслитерацию. */
    private static String sanitizePdfText(String value) {
        if (value == null) {
            return "";
        }
        String[][] map = {
                {"а", "a"}, {"б", "b"}, {"в", "v"}, {"г", "g"}, {"д", "d"}, {"е", "e"}, {"ё", "e"},
                {"ж", "zh"}, {"з", "z"}, {"и", "i"}, {"й", "y"}, {"к", "k"}, {"л", "l"}, {"м", "m"},
                {"н", "n"}, {"о", "o"}, {"п", "p"}, {"р", "r"}, {"с", "s"}, {"т", "t"}, {"у", "u"},
                {"ф", "f"}, {"х", "kh"}, {"ц", "ts"}, {"ч", "ch"}, {"ш", "sh"}, {"щ", "shch"},
                {"ъ", ""}, {"ы", "y"}, {"ь", ""}, {"э", "e"}, {"ю", "yu"}, {"я", "ya"}};
        StringBuilder out = new StringBuilder();
        for (char ch : value.toCharArray()) {
            String lower = String.valueOf(ch).toLowerCase();
            String replacement = null;
            for (String[] pair : map) {
                if (pair[0].equals(lower)) {
                    replacement = pair[1];
                    break;
                }
            }
            if (replacement == null) {
                replacement = (ch >= 32 && ch < 127) ? String.valueOf(ch) : "";
            } else if (Character.isUpperCase(ch)) {
                replacement = Character.toUpperCase(replacement.charAt(0)) + replacement.substring(1);
            }
            out.append(replacement);
        }
        return out.toString().replace("(", "").replace(")", "");
    }

    /**
     * Черновик и карточка, отправленная на модерацию: в кабинете поставщика и в очереди
     * модератора видны незавершенные публикации (ТЗ п. 4.2.7, 4.2.8).
     */
    private void createDraftCards(List<Provider> providerList, List<Sport> sportList, List<Region> regionList,
                                  List<Locality> localityList) {
        if (providerList.isEmpty()) {
            return;
        }
        Provider provider = providerList.get(0);
        Sport sport = sportList.get(0);
        Region region = regionList.stream().filter(r -> r.getCode().equals("MINSK")).findFirst()
                .orElse(regionList.get(0));
        MinskPoint minsk = MinskPoint.from(localityList, regionList);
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
        draft.setLatitude(minsk.latitude());
        draft.setLongitude(minsk.longitude());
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
        onModeration.setLatitude(minsk.latitude());
        onModeration.setLongitude(minsk.longitude());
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
