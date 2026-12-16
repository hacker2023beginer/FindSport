package by.findsport.service;

import by.findsport.config.FileUploadProperties;
import by.findsport.domain.EventMedia;
import by.findsport.domain.MediaChange;
import by.findsport.domain.MediaType;
import by.findsport.service.command.EventCommand;
import by.findsport.web.validation.FileKind;
import java.time.Clock;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Автоматические проверки отправки карточки по объектному составу модерации (ТЗ п. 4.14.2):
 * обязательные поля, дата проведения, форматы и размеры файлов (JPG/PNG/WebP, PDF/DOCX), видеоссылки.
 */
@Component
@RequiredArgsConstructor
class ModerationChecks {

    static final Pattern VIDEO_LINK = Pattern.compile(
            "^https://(www\\.)?(youtube\\.com|youtu\\.be|vimeo\\.com|drive\\.google\\.com)/[^\\s\"'<>]+$");

    private final FileUploadProperties limits;
    private final PlatformSettingsService settings;
    private final Clock clock;

    List<ModerationCheck> check(EventCommand version, List<EventMedia> media) {
        List<ModerationCheck> checks = new ArrayList<>();
        checks.add(requiredFields(version));
        checks.add(startsInFuture(version));
        List<EventMedia> resulting = media.stream().filter(m -> m.pendingChange() != MediaChange.REMOVED).toList();
        checks.add(files(resulting));
        checks.add(videoLinks(resulting));
        return checks;
    }

    private static ModerationCheck requiredFields(EventCommand version) {
        List<String> missing = new ArrayList<>();
        if (version.title() == null || isBlank(version.title().getRu())) {
            missing.add("название");
        }
        if (version.startsAt() == null) {
            missing.add("дата и время");
        }
        if (version.address() == null || isBlank(version.address().getLocality())) {
            missing.add("локация");
        }
        if (version.ageMin() == null && version.ageMax() == null) {
            missing.add("возрастной ценз");
        }
        return missing.isEmpty()
                ? new ModerationCheck("REQUIRED_FIELDS", true, "Обязательные поля заполнены")
                : new ModerationCheck("REQUIRED_FIELDS", false, "Не заполнено: " + String.join(", ", missing));
    }

    private ModerationCheck startsInFuture(EventCommand version) {
        boolean future = version.startsAt() != null && version.startsAt().isAfter(OffsetDateTime.now(clock));
        return new ModerationCheck("STARTS_IN_FUTURE", future,
                future ? "Мероприятие еще не началось" : "Дата начала уже прошла");
    }

    private ModerationCheck files(List<EventMedia> media) {
        List<String> invalid = media.stream()
                .filter(EventMedia::isFile)
                .filter(m -> !fileWithinLimits(m))
                .map(EventMedia::getOriginalFilename)
                .toList();
        long count = media.stream().filter(EventMedia::isFile).count();
        if (!invalid.isEmpty()) {
            return new ModerationCheck("FILES", false, "Не соответствуют формату или размеру: " + String.join(", ", invalid));
        }
        return new ModerationCheck("FILES", true, count == 0 ? "Файлов нет"
                : "Файлов: %d — формат и размер соответствуют требованиям".formatted(count));
    }

    private static ModerationCheck videoLinks(List<EventMedia> media) {
        List<EventMedia> videos = media.stream().filter(m -> m.getType() == MediaType.VIDEO_LINK).toList();
        boolean valid = videos.stream().allMatch(m -> VIDEO_LINK.matcher(m.getVideoUrl()).matches());
        return new ModerationCheck("VIDEO_LINKS", valid, videos.isEmpty() ? "Видеоссылок нет"
                : valid ? "Видеоссылки соответствуют поддерживаемым площадкам (YouTube, Vimeo, Google Drive)"
                : "Обнаружены неподдерживаемые видеоссылки");
    }

    private boolean fileWithinLimits(EventMedia media) {
        long size = media.getSizeBytes();
        String name = media.getOriginalFilename() == null ? "" : media.getOriginalFilename().toLowerCase(Locale.ROOT);
        String contentType = media.getContentType() == null ? "" : media.getContentType().toLowerCase(Locale.ROOT);
        if (media.getType() == MediaType.IMAGE) {
            long maxImg = settings != null
                    ? settings.imageMaxBytes(limits.imageMaxSize().toBytes())
                    : limits.imageMaxSize().toBytes();
            return size >= limits.imageMinSize().toBytes() && size <= maxImg
                    && FileKind.IMAGE.contentTypes().contains(contentType);
        }
        long maxDoc = settings != null
                ? settings.documentMaxBytes(limits.documentMaxSize().toBytes())
                : limits.documentMaxSize().toBytes();
        return size <= maxDoc && FileKind.DOCUMENT.extensions().stream().anyMatch(name::endsWith);
    }

    private static boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
