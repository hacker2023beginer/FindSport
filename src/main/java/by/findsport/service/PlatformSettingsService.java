package by.findsport.service;

import by.findsport.domain.Language;
import by.findsport.domain.PlatformSetting;
import by.findsport.repository.PlatformSettingRepository;
import by.findsport.service.exception.FieldRejectedException;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Настройки платформы (ТЗ п. 4.5.8, 4.12.2, 4.12.6): реальные рабочие параметры выдачи,
 * публикации отзывов, лимитов файлов и режима планового обслуживания.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class PlatformSettingsService {

    public static final String CATALOG_PAGE_SIZE = "catalog.page_size";
    public static final String REVIEW_AUTO_PUBLISH = "review.auto_publish";
    public static final String BOOKING_WINDOW_DAYS = "booking.window_days";
    public static final String UPLOADS_IMAGE_MAX_MB = "uploads.image_max_mb";
    public static final String UPLOADS_DOCUMENT_MAX_MB = "uploads.document_max_mb";
    public static final String MAINTENANCE_ENABLED = "maintenance.enabled";
    public static final String MAINTENANCE_MESSAGE_RU = "maintenance.message_ru";
    public static final String MAINTENANCE_MESSAGE_EN = "maintenance.message_en";

    private static final Set<String> BOOLEAN_KEYS = Set.of(REVIEW_AUTO_PUBLISH, MAINTENANCE_ENABLED);

    private final PlatformSettingRepository settings;

    @Transactional(readOnly = true)
    public Map<String, String> all() {
        Map<String, String> result = new LinkedHashMap<>();
        settings.findAll().stream()
                .sorted((a, b) -> a.getKey().compareTo(b.getKey()))
                .forEach(setting -> result.put(setting.getKey(), setting.getValue()));
        return result;
    }

    @Transactional(readOnly = true)
    public int intValue(String key, int fallback) {
        return settings.findById(key).map(setting -> {
            try {
                return Integer.parseInt(setting.getValue());
            } catch (NumberFormatException e) {
                return fallback;
            }
        }).orElse(fallback);
    }

    @Transactional(readOnly = true)
    public boolean booleanValue(String key, boolean fallback) {
        return settings.findById(key)
                .map(setting -> Boolean.parseBoolean(setting.getValue()))
                .orElse(fallback);
    }

    @Transactional(readOnly = true)
    public String stringValue(String key, String fallback) {
        return settings.findById(key).map(PlatformSetting::getValue).orElse(fallback);
    }

    @Transactional(readOnly = true)
    public int catalogPageSize() {
        int val = intValue(CATALOG_PAGE_SIZE, 20);
        return Math.max(5, Math.min(50, val));
    }

    @Transactional(readOnly = true)
    public boolean isReviewAutoPublish() {
        return booleanValue(REVIEW_AUTO_PUBLISH, false);
    }

    @Transactional(readOnly = true)
    public long imageMaxBytes(long fallbackBytes) {
        int mb = intValue(UPLOADS_IMAGE_MAX_MB, -1);
        return mb > 0 ? mb * 1024L * 1024L : fallbackBytes;
    }

    @Transactional(readOnly = true)
    public long documentMaxBytes(long fallbackBytes) {
        int mb = intValue(UPLOADS_DOCUMENT_MAX_MB, -1);
        return mb > 0 ? mb * 1024L * 1024L : fallbackBytes;
    }

    @Transactional(readOnly = true)
    public MaintenanceStatus maintenanceStatus(Language language) {
        boolean enabled = booleanValue(MAINTENANCE_ENABLED, false);
        String ru = stringValue(MAINTENANCE_MESSAGE_RU, "");
        String en = stringValue(MAINTENANCE_MESSAGE_EN, "");
        String localized = language == Language.EN && !en.isBlank() ? en : ru;
        return new MaintenanceStatus(enabled, localized);
    }

    public void set(String key, String value) {
        set(key, value, null);
    }

    public void set(String key, String value, Long updatedByUserId) {
        String cleanKey = key == null ? "" : key.trim();
        String cleanValue = value == null ? "" : value.trim();
        if (cleanKey.isEmpty() || cleanKey.length() > 100) {
            throw new FieldRejectedException("key", "Некорректное имя параметра");
        }
        validateValue(cleanKey, cleanValue);
        PlatformSetting setting = settings.findById(cleanKey).orElseGet(() -> new PlatformSetting(cleanKey, cleanValue));
        setting.setValue(cleanValue);
        setting.setUpdatedBy(updatedByUserId);
        settings.save(setting);
    }

    public void updateBatch(Map<String, String> updates, Long updatedByUserId) {
        for (Map.Entry<String, String> entry : updates.entrySet()) {
            set(entry.getKey(), entry.getValue(), updatedByUserId);
        }
    }

    private static void validateValue(String key, String value) {
        if (BOOLEAN_KEYS.contains(key)) {
            if (!"true".equalsIgnoreCase(value) && !"false".equalsIgnoreCase(value)) {
                throw new FieldRejectedException("value", "Допустимые значения: true или false");
            }
            return;
        }
        if (CATALOG_PAGE_SIZE.equals(key)) {
            requireIntRange(value, 5, 50, "Размер страницы должен быть от 5 до 50");
        } else if (BOOKING_WINDOW_DAYS.equals(key)) {
            requireIntRange(value, 1, 365, "Окно бронирования должно быть от 1 до 365 дней");
        } else if (UPLOADS_IMAGE_MAX_MB.equals(key)) {
            requireIntRange(value, 1, 10, "Максимальный размер изображения: от 1 до 10 МБ");
        } else if (UPLOADS_DOCUMENT_MAX_MB.equals(key)) {
            requireIntRange(value, 1, 25, "Максимальный размер документа: от 1 до 25 МБ");
        }
    }

    private static void requireIntRange(String raw, int min, int max, String message) {
        try {
            int parsed = Integer.parseInt(raw);
            if (parsed < min || parsed > max) {
                throw new FieldRejectedException("value", message);
            }
        } catch (NumberFormatException e) {
            throw new FieldRejectedException("value", message);
        }
    }

    public record MaintenanceStatus(boolean maintenanceMode, String message) {
    }
}
