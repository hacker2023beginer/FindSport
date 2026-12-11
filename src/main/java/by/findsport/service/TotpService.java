package by.findsport.service;

import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Locale;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.stereotype.Service;

/**
 * Генерация и проверка кодов многофакторной аутентификации (TOTP, RFC 6238) для
 * административных учетных записей (ТЗ п. 4.13.3). Реализация собственная: внешние
 * сервисы аутентификации в объем работ не входят (п. 8.6).
 */
@Service
public class TotpService {

    private static final String ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
    private static final int SECRET_BYTES = 20;
    private static final int STEP_SECONDS = 30;
    private static final int DIGITS = 6;
    /** Допустимое расхождение по времени: предыдущий и следующий шаг. */
    private static final int WINDOW = 1;

    private final SecureRandom random = new SecureRandom();

    /** Секрет для приложения-аутентификатора. */
    public String generateSecret() {
        byte[] bytes = new byte[SECRET_BYTES];
        random.nextBytes(bytes);
        StringBuilder result = new StringBuilder();
        int value = 0;
        int bits = 0;
        for (byte b : bytes) {
            value = (value << 8) | (b & 0xFF);
            bits += 8;
            while (bits >= 5) {
                result.append(ALPHABET.charAt((value >>> (bits - 5)) & 0x1F));
                bits -= 5;
            }
        }
        if (bits > 0) {
            result.append(ALPHABET.charAt((value << (5 - bits)) & 0x1F));
        }
        return result.toString();
    }

    /** Код для текущего 30-секундного шага. */
    public String code(String secret, Instant moment) {
        long counter = moment.getEpochSecond() / STEP_SECONDS;
        byte[] key = decode(secret);
        byte[] data = new byte[8];
        for (int i = 7; i >= 0; i--) {
            data[i] = (byte) (counter & 0xFF);
            counter >>= 8;
        }
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(key, "HmacSHA1"));
            byte[] hash = mac.doFinal(data);
            int offset = hash[hash.length - 1] & 0x0F;
            int binary = ((hash[offset] & 0x7F) << 24) | ((hash[offset + 1] & 0xFF) << 16)
                    | ((hash[offset + 2] & 0xFF) << 8) | (hash[offset + 3] & 0xFF);
            int code = binary % (int) Math.pow(10, DIGITS);
            return String.format(Locale.ROOT, "%0" + DIGITS + "d", code);
        } catch (Exception e) {
            throw new IllegalStateException("Не удалось вычислить код аутентификации", e);
        }
    }

    /** Проверка кода с допуском на одно шаговое окно в каждую сторону. */
    public boolean verify(String secret, String code, Instant moment) {
        if (secret == null || code == null || code.isBlank()) {
            return false;
        }
        String normalized = code.replace(" ", "");
        for (int shift = -WINDOW; shift <= WINDOW; shift++) {
            String expected = code(secret, moment.plusSeconds((long) shift * STEP_SECONDS));
            if (expected.equals(normalized)) {
                return true;
            }
        }
        return false;
    }

    /** Ссылка для добавления учетной записи в приложение-аутентификатор. */
    public String provisioningUri(String secret, String account, String issuer) {
        return "otpauth://totp/" + urlEncode(issuer + ":" + account)
                + "?secret=" + secret + "&issuer=" + urlEncode(issuer) + "&algorithm=SHA1&digits=" + DIGITS
                + "&period=" + STEP_SECONDS;
    }

    private static String urlEncode(String value) {
        return java.net.URLEncoder.encode(value, StandardCharsets.UTF_8).replace("+", "%20");
    }

    private static byte[] decode(String base32) {
        String normalized = base32.trim().toUpperCase(Locale.ROOT).replace("=", "");
        int bits = 0;
        int value = 0;
        byte[] result = new byte[normalized.length() * 5 / 8];
        int index = 0;
        for (char c : normalized.toCharArray()) {
            int position = ALPHABET.indexOf(c);
            if (position < 0) {
                continue;
            }
            value = (value << 5) | position;
            bits += 5;
            if (bits >= 8) {
                result[index++] = (byte) ((value >>> (bits - 8)) & 0xFF);
                bits -= 8;
            }
        }
        return result;
    }
}
