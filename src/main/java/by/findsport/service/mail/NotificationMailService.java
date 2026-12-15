package by.findsport.service.mail;

import by.findsport.config.AuthProperties;
import by.findsport.domain.Language;
import by.findsport.domain.User;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Письма-уведомления о заявках, модерации и изменениях карточек (ТЗ п. 4.2.11, 4.9.9, 4.2.16).
 */
@Service
@RequiredArgsConstructor
public class NotificationMailService {

    private final AsyncMailDispatcher dispatcher;
    private final MessageSource messages;
    private final AuthProperties properties;

    public void sendAsync(User user, String subject, String body, String relativeLink) {
        Language lang = user.getPreferredLanguage();
        Locale locale = lang == Language.EN ? Locale.ENGLISH : Locale.of("ru");
        String cta = messages.getMessage("mail.notification.cta", null, locale);
        String url = buildUrl(relativeLink);
        dispatcher.sendAsync(user.getEmail(), user.getId(), lang, subject, subject, body, url, cta, null);
    }

    private String buildUrl(String relativeLink) {
        String path = (relativeLink == null || relativeLink.isBlank()) ? "/account/notifications" : relativeLink;
        return UriComponentsBuilder.fromUriString(properties.publicBaseUrl())
                .path(path.startsWith("/") ? path : "/" + path)
                .toUriString();
    }
}
