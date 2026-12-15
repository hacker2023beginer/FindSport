package by.findsport.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Настройка платформы (ТЗ п. 4.5.8, 4.12.2, 4.12.6): административные параметры выдачи,
 * правил публикации, лимитов файлов и режима обслуживания.
 */
@Getter
@Setter
@Entity
@Table(name = "platform_setting")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class PlatformSetting {

    @Id
    @Column(name = "key", length = 100)
    private String key;

    @Column(nullable = false, length = 500)
    private String value;

    @Version
    @Column(nullable = false)
    private Long version;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @Column(name = "updated_by")
    private Long updatedBy;

    public PlatformSetting(String key, String value) {
        this.key = key;
        this.value = value;
        this.updatedAt = Instant.now();
    }

    @PrePersist
    @PreUpdate
    void touch() {
        this.updatedAt = Instant.now();
    }
}
