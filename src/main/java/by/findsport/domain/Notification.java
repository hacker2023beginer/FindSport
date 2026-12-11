package by.findsport.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Уведомление пользователя внутри Платформы (ТЗ п. 4.6.6, 4.2.11).
 * Дублирует письмо, если пользователь разрешил уведомления по электронной почте (п. 4.2.5),
 * но остается доступным, когда почтовый сервис недоступен (п. 4.2.16).
 */
@Getter
@Setter
@Entity
@Table(name = "notification")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Notification extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private NotificationType type;

    @Column(nullable = false, length = 200)
    private String title;

    @Column
    private String body;

    /** Ссылка на объект, к которому относится уведомление (карточка мероприятия, заявка). */
    @Column(length = 300)
    private String link;

    /** Момент прочтения; {@code null} — уведомление не прочитано. */
    @Column(name = "read_at")
    private Instant readAt;

    public Notification(User user, NotificationType type, String title, String body, String link) {
        this.user = user;
        this.type = type;
        this.title = title;
        this.body = body;
        this.link = link;
    }

    public boolean isRead() {
        return readAt != null;
    }

    /** Отметка прочтения выполняется один раз: время прочтения не переписывается. */
    public void markRead(Instant moment) {
        if (readAt == null) {
            readAt = moment;
        }
    }
}
