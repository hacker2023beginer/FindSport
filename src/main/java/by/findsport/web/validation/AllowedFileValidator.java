package by.findsport.web.validation;

import by.findsport.config.FileUploadProperties;
import by.findsport.service.PlatformSettingsService;
import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Iterator;
import java.util.Locale;
import java.util.zip.ZipFile;
import javax.imageio.ImageIO;
import javax.imageio.ImageReader;
import javax.imageio.stream.ImageInputStream;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.multipart.MultipartFile;

/**
 * Проверка загружаемых файлов по расширению, MIME, динамическому лимиту размера из настроек платформы,
 * сигнатуре magic bytes и внутренней структуре (включая запрет макросов в DOCX, ТЗ п. 4.13.7).
 */
public class AllowedFileValidator implements ConstraintValidator<AllowedFile, MultipartFile> {

    private static final String DOCX_CONTENT_TYPES = "[Content_Types].xml";
    private static final String DOCX_MAIN_PART = "word/document.xml";
    private static final String DOCX_MACROS = "word/vbaProject.bin";

    private final FileUploadProperties limits;
    private final PlatformSettingsService settings;
    private FileKind kind;

    @Autowired
    public AllowedFileValidator(FileUploadProperties limits, PlatformSettingsService settings) {
        this.limits = limits;
        this.settings = settings;
    }

    /** Упрощенный конструктор для модульных тестов без Spring-контекста. */
    public AllowedFileValidator(FileUploadProperties limits) {
        this(limits, null);
    }

    @Override
    public void initialize(AllowedFile annotation) {
        this.kind = annotation.value();
    }

    @Override
    public boolean isValid(MultipartFile file, ConstraintValidatorContext context) {
        if (file == null || file.isEmpty()) {
            return reject(context, "Файл не передан");
        }
        String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase(Locale.ROOT);
        if (kind.extensions().stream().noneMatch(name::endsWith)) {
            return reject(context, "Допустимые расширения: " + String.join(", ", kind.extensions()));
        }
        String contentType = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT);
        if (!kind.contentTypes().contains(contentType)) {
            return reject(context, "Недопустимый тип содержимого файла");
        }
        long minBytes = kind == FileKind.IMAGE ? limits.imageMinSize().toBytes() : 1L;
        long maxBytes = kind == FileKind.IMAGE
                ? (settings != null ? settings.imageMaxBytes(limits.imageMaxSize().toBytes())
                : limits.imageMaxSize().toBytes())
                : (settings != null ? settings.documentMaxBytes(limits.documentMaxSize().toBytes())
                : limits.documentMaxSize().toBytes());
        if (file.getSize() < minBytes || file.getSize() > maxBytes) {
            long maxMb = Math.max(1L, maxBytes / (1024L * 1024L));
            return reject(context, "Размер файла не должен превышать %d МБ".formatted(maxMb));
        }
        if (!hasValidContent(file, name, contentType)) {
            return reject(context, "Содержимое файла не соответствует заявленному формату или содержит запрещенные элементы");
        }
        return true;
    }

    private boolean hasValidContent(MultipartFile file, String lowerName, String contentType) {
        return kind == FileKind.IMAGE
                ? isValidImage(file, lowerName, contentType)
                : isValidDocument(file, lowerName, contentType);
    }

    private static boolean isValidImage(MultipartFile file, String lowerName, String contentType) {
        byte[] header = readHeader(file, 12);
        if (header.length < 4) {
            return false;
        }
        String format;
        if ("image/jpeg".equals(contentType)) {
            if ((!lowerName.endsWith(".jpg") && !lowerName.endsWith(".jpeg"))
                    || !matches(header, 0, (byte) 0xFF, (byte) 0xD8, (byte) 0xFF)) {
                return false;
            }
            format = "jpeg";
        } else if ("image/png".equals(contentType)) {
            if (!lowerName.endsWith(".png") || header.length < 8 || !matches(header, 0,
                    (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)) {
                return false;
            }
            format = "png";
        } else if ("image/webp".equals(contentType)) {
            if (!lowerName.endsWith(".webp") || header.length < 12
                    || !new String(header, 0, 4, StandardCharsets.US_ASCII).equals("RIFF")
                    || !new String(header, 8, 4, StandardCharsets.US_ASCII).equals("WEBP")) {
                return false;
            }
            format = "webp";
        } else {
            return false;
        }
        return isReadableImage(file, format);
    }

    private static boolean isReadableImage(MultipartFile file, String formatName) {
        Iterator<ImageReader> readers = ImageIO.getImageReadersByFormatName(formatName);
        if (!readers.hasNext()) {
            return false;
        }
        ImageReader reader = readers.next();
        try (InputStream in = file.getInputStream();
             ImageInputStream image = ImageIO.createImageInputStream(in)) {
            if (image == null) {
                return false;
            }
            reader.setInput(image, true, true);
            return reader.getWidth(0) > 0 && reader.getHeight(0) > 0;
        } catch (IOException | RuntimeException e) {
            return false;
        } finally {
            reader.dispose();
        }
    }

    private static boolean isValidDocument(MultipartFile file, String lowerName, String contentType) {
        byte[] header = readHeader(file, 5);
        if ("application/pdf".equals(contentType) || lowerName.endsWith(".pdf")) {
            return header.length >= 5 && "%PDF-".equals(new String(header, 0, 5, StandardCharsets.US_ASCII));
        }
        if (header.length < 4 || !matches(header, 0, (byte) 0x50, (byte) 0x4B, (byte) 0x03, (byte) 0x04)) {
            return false;
        }
        return isSafeWordDocument(file);
    }

    /** Проверяет структуру DOCX и отклоняет документы с встроенными макросами (vbaProject.bin). */
    private static boolean isSafeWordDocument(MultipartFile file) {
        Path temp = null;
        try {
            temp = Files.createTempFile("findsport-docx-", ".tmp");
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, temp, StandardCopyOption.REPLACE_EXISTING);
            }
            try (ZipFile zip = new ZipFile(temp.toFile())) {
                if (zip.getEntry(DOCX_CONTENT_TYPES) == null || zip.getEntry(DOCX_MAIN_PART) == null) {
                    return false;
                }
                return zip.getEntry(DOCX_MACROS) == null;
            }
        } catch (IOException | RuntimeException e) {
            return false;
        } finally {
            if (temp != null) {
                try {
                    Files.deleteIfExists(temp);
                } catch (IOException ignored) {
                    // временный файл удалит ОС
                }
            }
        }
    }

    private static byte[] readHeader(MultipartFile file, int count) {
        try (InputStream in = file.getInputStream()) {
            return in.readNBytes(count);
        } catch (IOException e) {
            return new byte[0];
        }
    }

    private static boolean matches(byte[] bytes, int offset, int... expected) {
        if (bytes.length < offset + expected.length) {
            return false;
        }
        for (int i = 0; i < expected.length; i++) {
            if ((bytes[offset + i] & 0xFF) != (expected[i] & 0xFF)) {
                return false;
            }
        }
        return true;
    }

    private static boolean reject(ConstraintValidatorContext context, String message) {
        context.disableDefaultConstraintViolation();
        context.buildConstraintViolationWithTemplate(message).addConstraintViolation();
        return false;
    }
}
