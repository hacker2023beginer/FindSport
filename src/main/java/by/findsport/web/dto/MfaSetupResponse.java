package by.findsport.web.dto;

/** Параметры подключения TOTP-приложения, включая QR-код PNG data URI (ТЗ п. 4.13.3). */
public record MfaSetupResponse(String secret, String uri, String qrDataUri) {
}
