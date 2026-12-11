package by.findsport.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Настройка платформы (ТЗ п. 4.5.8): административные параметры выдачи и правил публикации.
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

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    public PlatformSetting(String key, String value) {
        this.key = key;
        this.value = value;
    }
}
