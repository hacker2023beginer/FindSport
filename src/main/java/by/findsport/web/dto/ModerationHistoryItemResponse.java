package by.findsport.web.dto;

import by.findsport.domain.ModerationDecision;
import java.time.Instant;

/**
 * Запись журнала модерации (ТЗ п. 4.13.4): отправка и решение с читаемым именем участника.
 */
public record ModerationHistoryItemResponse(
        Long submissionId,
        Instant submittedAt,
        Long submittedById,
        String submittedByName,
        ModerationDecision decision,
        String reason,
        Long moderatorId,
        String moderatorName,
        Instant decidedAt) {
}
