package by.findsport.service;

import by.findsport.config.FileUploadProperties;
import by.findsport.domain.CardStatus;
import by.findsport.domain.Event;
import by.findsport.domain.EventMedia;
import by.findsport.domain.MediaChange;
import by.findsport.domain.MediaType;
import by.findsport.domain.User;
import by.findsport.repository.EventMediaRepository;
import by.findsport.repository.EventModerationRepository;
import by.findsport.repository.EventRepository;
import by.findsport.service.command.UploadedFile;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.ForbiddenException;
import by.findsport.service.exception.NotFoundException;
import by.findsport.service.storage.FileStorage;
import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Locale;
import javax.imageio.ImageIO;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.InputStreamSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

/**
 * Фотографии (с удалением EXIF-метаданных), документы (PDF/DOCX) и видеоссылки карточки мероприятия
 * (ТЗ п. 4.1.7, 4.2.6, 4.12.6, 4.13.7).
 */
@Service
@RequiredArgsConstructor
@Transactional
public class EventMediaService {

    private static final int MAX_FILENAME_LENGTH = 255;

    private final EventRepository events;
    private final EventMediaRepository medias;
    private final EventModerationRepository moderations;
    private final UserAccountService accounts;
    private final FileStorage storage;
    private final FileUploadProperties uploadProperties;
    private final ModerationAudit audit;

    public EventMedia upload(String userEmail, Long eventId, UploadedFile file) {
        User user = accounts.requireByEmail(userEmail);
        Event event = loadForChange(eventId, user);
        enforceMediaLimit(eventId, file.type());

        EventMedia media = new EventMedia(event, file.type());
        if (file.type() == MediaType.IMAGE) {
            SanitizedImage sanitized = stripExifAndReencode(file);
            media.setStorageKey(storage.store("events/" + eventId, sanitized.extension(), sanitized.source()));
            media.setOriginalFilename(displayName(file.filename(), sanitized.extension()));
            media.setContentType(sanitized.contentType());
            media.setSizeBytes(sanitized.size());
        } else {
            String ext = resolveDocumentExtension(file);
            media.setStorageKey(storage.store("events/" + eventId, ext, file.content()));
            media.setOriginalFilename(displayName(file.filename(), ext));
            media.setContentType(file.contentType());
            media.setSizeBytes(file.size());
        }
        return attach(media, user);
    }

    public EventMedia addVideoLink(String userEmail, Long eventId, String url) {
        User user = accounts.requireByEmail(userEmail);
        Event event = loadForChange(eventId, user);
        enforceMediaLimit(eventId, MediaType.VIDEO_LINK);
        EventMedia media = new EventMedia(event, MediaType.VIDEO_LINK);
        media.setVideoUrl(url.trim());
        return attach(media, user);
    }

    public void remove(String userEmail, Long eventId, Long mediaId) {
        User user = accounts.requireByEmail(userEmail);
        loadForChange(eventId, user);
        EventMedia media = medias.findByIdAndEventId(mediaId, eventId)
                .orElseThrow(() -> new NotFoundException("Материал не найден"));
        switch (media.pendingChange()) {
            case ADDED -> delete(media, user);
            case UNCHANGED -> {
                media.setRemovalRequested(true);
                audit.mediaRemovalRequested(media, user);
            }
            case REMOVED -> throw new ConflictException("Материал уже отмечен к удалению");
        }
    }

    @Transactional(readOnly = true)
    public List<EventMedia> listAll(Long eventId) {
        return medias.findByEventIdOrderByIdAsc(eventId);
    }

    @Transactional(readOnly = true)
    public StoredMedia authorFile(String userEmail, Long eventId, Long mediaId) {
        loadManageable(eventId, accounts.requireByEmail(userEmail));
        return file(medias.findByIdAndEventId(mediaId, eventId).orElse(null));
    }

    @Transactional(readOnly = true)
    public StoredMedia publicFile(Long eventId, Long mediaId) {
        boolean published = events.findWithDetailsById(eventId)
                .map(e -> e.getStatus() == CardStatus.PUBLISHED && e.hasConfirmedProvider())
                .orElse(false);
        EventMedia media = published ? medias.findByIdAndEventId(mediaId, eventId).orElse(null) : null;
        return file(media != null && media.isPublished() ? media : null);
    }

    void publishPending(Long eventId, User moderator) {
        for (EventMedia media : medias.findByEventIdOrderByIdAsc(eventId)) {
            switch (media.pendingChange()) {
                case ADDED -> media.setPublished(true);
                case REMOVED -> delete(media, moderator);
                case UNCHANGED -> {
                }
            }
        }
    }

    boolean hasPendingChanges(Long eventId) {
        return medias.findByEventIdOrderByIdAsc(eventId).stream()
                .anyMatch(media -> media.pendingChange() != MediaChange.UNCHANGED);
    }

    private void enforceMediaLimit(Long eventId, MediaType type) {
        long activeCount = medias.findByEventIdOrderByIdAsc(eventId).stream()
                .filter(m -> m.getType() == type && !m.isRemovalRequested())
                .count();
        int max = switch (type) {
            case IMAGE -> uploadProperties.maxImagesPerEvent();
            case DOCUMENT -> uploadProperties.maxDocumentsPerEvent();
            case VIDEO_LINK -> uploadProperties.maxVideosPerEvent();
        };
        if (activeCount >= max) {
            throw new ConflictException("Достигнут предел количества материалов этого типа (" + max + ")");
        }
    }

    /** Перекодирование изображения для удаления EXIF/GPS-метаданных и потенциальных polyglot-данных. */
    private static SanitizedImage stripExifAndReencode(UploadedFile file) {
        String ct = file.contentType() == null ? "image/jpeg" : file.contentType().toLowerCase(Locale.ROOT);
        boolean keepAlpha = "image/png".equals(ct) || "image/webp".equals(ct);
        try (InputStream in = file.content().getInputStream()) {
            BufferedImage decoded = ImageIO.read(in);
            if (decoded == null) {
                throw new ConflictException("Не удалось обработать изображение");
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (keepAlpha) {
                ImageIO.write(decoded, "png", out);
                byte[] bytes = out.toByteArray();
                return new SanitizedImage(".png", "image/png", bytes.length, () -> new ByteArrayInputStream(bytes));
            }
            BufferedImage rgb = new BufferedImage(decoded.getWidth(), decoded.getHeight(), BufferedImage.TYPE_INT_RGB);
            Graphics2D g = rgb.createGraphics();
            g.setColor(Color.WHITE);
            g.fillRect(0, 0, decoded.getWidth(), decoded.getHeight());
            g.drawImage(decoded, 0, 0, null);
            g.dispose();
            ImageIO.write(rgb, "jpg", out);
            byte[] bytes = out.toByteArray();
            return new SanitizedImage(".jpg", "image/jpeg", bytes.length, () -> new ByteArrayInputStream(bytes));
        } catch (IOException e) {
            throw new ConflictException("Не удалось обработать изображение");
        }
    }

    private static String resolveDocumentExtension(UploadedFile file) {
        String ct = file.contentType() == null ? "" : file.contentType().toLowerCase(Locale.ROOT);
        if ("application/pdf".equals(ct)
                || (file.filename() != null && file.filename().toLowerCase(Locale.ROOT).endsWith(".pdf"))) {
            return ".pdf";
        }
        return ".docx";
    }

    private EventMedia attach(EventMedia media, User user) {
        EventMedia saved = medias.save(media);
        audit.mediaAdded(saved, user);
        return saved;
    }

    private void delete(EventMedia media, User user) {
        medias.delete(media);
        if (media.isFile()) {
            storage.deleteAfterCommit(media.getStorageKey());
        }
        audit.mediaDeleted(media, user);
    }

    private StoredMedia file(EventMedia media) {
        if (media == null || !media.isFile()) {
            throw new NotFoundException("Файл не найден");
        }
        return new StoredMedia(media, storage.load(media.getStorageKey()));
    }

    private Event loadForChange(Long eventId, User user) {
        Event event = loadManageable(eventId, user);
        if (!event.isEditable()) {
            throw new ConflictException("Материалы карточки в текущем статусе изменять нельзя");
        }
        if (moderations.findFirstByEventIdAndDecisionIsNull(eventId).isPresent()) {
            throw new ConflictException("Изменения карточки на модерации — дождитесь решения модератора");
        }
        return event;
    }

    private Event loadManageable(Long eventId, User user) {
        Event event = events.findWithDetailsById(eventId)
                .orElseThrow(() -> new NotFoundException("Мероприятие не найдено"));
        if (!event.getProvider().isManageableBy(user)) {
            throw new ForbiddenException("Нет прав на управление этой карточкой");
        }
        return event;
    }

    private static String displayName(String filename, String extension) {
        String name = StringUtils.getFilename(StringUtils.cleanPath(filename == null ? "" : filename.replace('\\', '/')));
        name = name == null ? "" : name.replaceAll("\\p{Cntrl}", "").trim();
        if (name.isEmpty()) {
            return "file" + extension;
        }
        return name.length() <= MAX_FILENAME_LENGTH ? name : name.substring(name.length() - MAX_FILENAME_LENGTH);
    }

    private record SanitizedImage(String extension, String contentType, long size, InputStreamSource source) {
    }
}
