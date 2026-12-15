package by.findsport.service.mail;

import by.findsport.config.AuthProperties;
import by.findsport.domain.Language;
import jakarta.mail.internet.MimeMessage;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSource;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSender;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

/**
 * Асинхронный отправитель локализованных HTML/текстовых писем (Thymeleaf + Spring Mail).
 * Недоступность SMTP журналируется и не влияет на основные транзакции (ТЗ п. 4.2.16).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class AsyncMailDispatcher {

    private final MailSender mailSender;
    private final TemplateEngine templateEngine;
    private final MessageSource messages;
    private final AuthProperties properties;

    @Async("mailTaskExecutor")
    public void sendAsync(String toEmail, Long userId, Language language, String subject,
                          String heading, String body, String actionUrl, String actionText, String note) {
        sendNow(toEmail, userId, language, subject, heading, body, actionUrl, actionText, note);
    }

    public boolean sendNow(String toEmail, Long userId, Language language, String subject,
                           String heading, String body, String actionUrl, String actionText, String note) {
        Locale locale = language == Language.EN ? Locale.ENGLISH : Locale.of("ru");
        String footer = messages.getMessage("mail.footer", null, locale);
        String plainText = buildPlainText(heading, body, actionUrl, note, footer);

        try {
            if (mailSender instanceof JavaMailSender javaMailSender) {
                Context context = new Context(locale);
                context.setVariable("lang", language == Language.EN ? "en" : "ru");
                context.setVariable("heading", heading);
                context.setVariable("body", body);
                context.setVariable("actionUrl", actionUrl);
                context.setVariable("actionText", actionText);
                context.setVariable("note", note);
                context.setVariable("footer", footer);
                String html = templateEngine.process("mail/action-email", context);

                MimeMessage mime = javaMailSender.createMimeMessage();
                MimeMessageHelper helper = new MimeMessageHelper(mime, true, "UTF-8");
                helper.setFrom(properties.mailFrom());
                helper.setTo(toEmail);
                helper.setSubject(subject);
                helper.setText(plainText, html);
                javaMailSender.send(mime);
            } else {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(properties.mailFrom());
                message.setTo(toEmail);
                message.setSubject(subject);
                message.setText(plainText);
                mailSender.send(message);
            }
            return true;
        } catch (MailException | jakarta.mail.MessagingException e) {
            log.error("Почтовый сервис недоступен, письмо «{}» для userId={} не отправлено: {}",
                    subject, userId, e.getMessage());
            return false;
        }
    }

    private static String buildPlainText(String heading, String body, String actionUrl, String note, String footer) {
        StringBuilder sb = new StringBuilder();
        sb.append(heading).append("\n\n").append(body);
        if (actionUrl != null && !actionUrl.isBlank()) {
            sb.append("\n\n").append(actionUrl);
        }
        if (note != null && !note.isBlank()) {
            sb.append("\n\n").append(note);
        }
        sb.append("\n\n").append(footer);
        return sb.toString();
    }
}
