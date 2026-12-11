package by.findsport.service.command;

/**
 * Данные заявки на мероприятие (ТЗ п. 4.2.9): выбранное предложение и контактные данные.
 */
public record BookingCommand(Long offerId, String contactName, String contactPhone, String contactEmail) {
}
