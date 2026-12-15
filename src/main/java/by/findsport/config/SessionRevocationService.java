package by.findsport.config;

import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.session.FindByIndexNameSessionRepository;
import org.springframework.session.Session;
import org.springframework.stereotype.Service;

/**
 * Мгновенный отзыв серверных сессий пользователя (Spring Session JDBC, ТЗ п. 4.2.4, 4.13.14)
 * при блокировке, смене роли, смене/сбросе пароля или удалении учетной записи.
 */
@Slf4j
@Service
public class SessionRevocationService {

    private final FindByIndexNameSessionRepository<? extends Session> sessionRepository;

    @Autowired(required = false)
    public SessionRevocationService(FindByIndexNameSessionRepository<? extends Session> sessionRepository) {
        this.sessionRepository = sessionRepository;
    }

    /** Удаляет все активные сессии пользователя по его e-mail (имени принципала). */
    public void revokeAllForUser(String email) {
        revokeForUser(email, null);
    }

    /** Удаляет все активные сессии пользователя, кроме указанной (например, текущей при смене пароля). */
    public void revokeForUser(String email, String keepSessionId) {
        if (sessionRepository == null || email == null || email.isBlank()) {
            return;
        }
        Map<String, ? extends Session> sessions = sessionRepository.findByPrincipalName(email);
        int revoked = 0;
        for (String sessionId : sessions.keySet()) {
            if (keepSessionId != null && keepSessionId.equals(sessionId)) {
                continue;
            }
            sessionRepository.deleteById(sessionId);
            revoked++;
        }
        if (revoked > 0) {
            log.info("Отозвано активных сессий: {}", revoked);
        }
    }
}
