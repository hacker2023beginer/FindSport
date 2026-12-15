package by.findsport.web.dto;

/** Вид спорта с обеими языковыми версиями для администрирования справочника (ТЗ п. 4.5.3, 4.5.7). */
public record AdminSportResponse(Long id, String code, LocalizedTextDto name) {
}
