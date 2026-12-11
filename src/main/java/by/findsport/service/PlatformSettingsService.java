package by.findsport.service;

import by.findsport.domain.PlatformSetting;
import by.findsport.repository.PlatformSettingRepository;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Настройки платформы (ТЗ п. 4.5.8): административные параметры выдачи и правил публикации.
 */
@Service
@RequiredArgsConstructor
@Transactional
public class PlatformSettingsService {

    /** Размер страницы выдачи каталога по умолчанию. */
    public static final String CATALOG_PAGE_SIZE = "catalog.page_size";
    /** Публикация отзывов без модерации — по умолчанию выключена (п. 4.2.12). */
    public static final String REVIEW_AUTO_PUBLISH = "review.auto_publish";
    /** Срок подачи заявок по умолчанию, дней. */
    public static final String BOOKING_WINDOW_DAYS = "booking.window_days";

    private final PlatformSettingRepository settings;

    @Transactional(readOnly = true)
    public Map<String, String> all() {
        Map<String, String> result = new LinkedHashMap<>();
        settings.findAll().forEach(setting -> result.put(setting.getKey(), setting.getValue()));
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

    public void set(String key, String value) {
        PlatformSetting setting = settings.findById(key).orElseGet(() -> new PlatformSetting(key, value));
        setting.setValue(value);
        settings.save(setting);
    }
}
