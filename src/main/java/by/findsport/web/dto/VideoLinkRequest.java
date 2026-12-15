package by.findsport.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Видеоматериал: ссылка на YouTube, Vimeo или Google Drive (ТЗ п. 4.1.7, 4.14.2). */
public record VideoLinkRequest(
        @NotBlank(message = "Укажите ссылку на видео")
        @Size(max = 2048)
        @Pattern(regexp = "^https://(www\\.)?(youtube\\.com|youtu\\.be|vimeo\\.com|drive\\.google\\.com)/[^\\s\"'<>]+$",
                message = "Допускаются ссылки на YouTube, Vimeo или Google Drive")
        String url) {
}
