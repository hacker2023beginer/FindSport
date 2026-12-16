package by.findsport.web.dto;

/** Публичный статус режима обслуживания платформы (ТЗ п. 4.12.2). */
public record SystemStatusResponse(boolean maintenanceMode, String message) {
}
