package by.findsport.web.validation;

import java.util.Set;

/** Допустимые виды загружаемых файлов (ТЗ п. 4.1.7, 4.11.6, 4.12.6, 4.13.7). */
public enum FileKind {

    /** Изображения: JPG, PNG, WebP. */
    IMAGE(Set.of(".jpg", ".jpeg", ".png", ".webp"),
            Set.of("image/jpeg", "image/png", "image/webp")),

    /** Документы: PDF, DOCX (без макросов). */
    DOCUMENT(Set.of(".pdf", ".docx"),
            Set.of("application/pdf",
                    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"));

    private final Set<String> extensions;
    private final Set<String> contentTypes;

    FileKind(Set<String> extensions, Set<String> contentTypes) {
        this.extensions = extensions;
        this.contentTypes = contentTypes;
    }

    public Set<String> extensions() {
        return extensions;
    }

    public Set<String> contentTypes() {
        return contentTypes;
    }
}
