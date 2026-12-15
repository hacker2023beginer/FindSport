package by.findsport.config;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.util.unit.DataSize;

/**
 * Базовые ограничения загружаемых файлов (ТЗ п. 4.11.6, 4.12.6, 4.13.7):
 * изображения JPG/PNG/WebP до 5 МБ, документы PDF/DOCX до 20 МБ.
 * Предельные размеры могут переопределяться администратором через настройки платформы.
 */
@ConfigurationProperties("findsport.uploads")
public record FileUploadProperties(
        @DefaultValue("1B") DataSize imageMinSize,
        @DefaultValue("5MB") DataSize imageMaxSize,
        @DefaultValue("20MB") DataSize documentMaxSize,
        @DefaultValue("10") int maxImagesPerEvent,
        @DefaultValue("5") int maxDocumentsPerEvent,
        @DefaultValue("5") int maxVideosPerEvent,
        @DefaultValue("data/uploads") Path storageDir) {
}
