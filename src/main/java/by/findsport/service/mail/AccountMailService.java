package by.findsport.service.mail;

import by.findsport.config.AuthProperties;
import by.findsport.domain.Language;
import by.findsport.domain.User;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.context.MessageSource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Письма учетной записи на языке пользователя (ТЗ п. 4.1.6, 4.2.2, 4.2.16).
 * Отправка выполняется асинхронно после фиксации транзакции БД.
 */
@Service
@RequiredArgsConstructor
public class AccountMailService {

    private final AsyncMailDispatcher dispatcher;
    private final MessageSource messages;
    private final AuthProperties properties;

    public void sendEmailVerificationAfterCommit(User user, String token) {
        Language lang = user.getPreferredLanguage();
        Locale locale = toLocale(lang);
        String link = link("/verify-email", token);
        String subject = messages.getMessage("mail.verify.subject", null, locale);
        String heading = messages.getMessage("mail.verify.heading", null, locale);
        String intro = messages.getMessage("mail.verify.intro", null, locale);
        String cta = messages.getMessage("mail.verify.cta", null, locale);
        String note = messages.getMessage("mail.verify.note",
                new Object[]{properties.emailVerificationTtl().toHours()}, locale);
        dispatchAfterCommit(user.getEmail(), user.getId(), lang, subject, heading, intro, link, cta, note);
    }

    public void sendPasswordResetAfterCommit(User user, String token) {
        Language lang = user.getPreferredLanguage();
        Locale locale = toLocale(lang);
        String link = link("/reset-password", token);
        String subject = messages.getMessage("mail.reset.subject", null, locale);
        String heading = messages.getMessage("mail.reset.heading", null, locale);
        String intro = messages.getMessage("mail.reset.intro", null, locale);
        String cta = messages.getMessage("mail.reset.cta", null, locale);
        String note = messages.getMessage("mail.reset.note",
                new Object[]{properties.passwordResetTtl().toMinutes()}, locale);
        dispatchAfterCommit(user.getEmail(), user.getId(), lang, subject, heading, intro, link, cta, note);
    }

    private void dispatchAfterCommit(String email, Long userId, Language lang, String subject,
                                     String heading, String body, String url, String cta, String note) {
        Runnable task = () -> dispatcher.sendAsync(email, userId, lang, subject, heading, body, url, cta, note);
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            task.run();
            return;
        }
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                task.run();
            }
        });
    }

    private String link(String path, String token) {
        return UriComponentsBuilder.fromUriString(properties.publicBaseUrl())
                .path(path)
                .queryParam("token", token)
                .toUriString();
    }

    private static Locale toLocale(Language lang) {
        return lang == Language.EN ? Locale.ENGLISH : Locale.of("ru");
    }
}
