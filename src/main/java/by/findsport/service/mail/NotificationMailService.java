package by.findsport.service.mail;

import by.findsport.config.AuthProperties;
import by.findsport.domain.User;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSender;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.stereotype.Service;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * Письма-уведомления о заявках и изменениях карточек (ТЗ п. 4.2.11, 4.9.9).
 * Недоступность почтового сервиса не прерывает основной сценарий: ошибка журналируется,
 * уведомление остается в Платформе (п. 4.2.16).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationMailService {

    private final MailSender mailSender;
    private final AuthProperties properties;

    /** @return {@code true}, если письмо передано почтовому сервису */
    public boolean send(User user, String subject, String body) {
        SimpleMailMessage message = new SimpleMailMessage();
        message.setFrom(properties.mailFrom());
        message.setTo(user.getEmail());
        message.setSubject(subject);
        message.setText(body + "\n\n" + link());
        try {
            mailSender.send(message);
            return true;
        } catch (MailException e) {
            log.error("Почтовый сервис недоступен, уведомление «{}» для userId={} не отправлено: {}",
                    subject, user.getId(), e.getMessage());
            return false;
        }
    }

    private String link() {
        return UriComponentsBuilder.fromUriString(properties.publicBaseUrl())
                .path("/account.html")
                .toUriString();
    }
}
