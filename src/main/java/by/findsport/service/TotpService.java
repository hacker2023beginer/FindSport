package by.findsport.service;

import dev.samstevens.totp.code.CodeGenerator;
import dev.samstevens.totp.code.DefaultCodeGenerator;
import dev.samstevens.totp.code.HashingAlgorithm;
import dev.samstevens.totp.exceptions.CodeGenerationException;
import dev.samstevens.totp.exceptions.QrGenerationException;
import dev.samstevens.totp.qr.QrData;
import dev.samstevens.totp.qr.QrGenerator;
import dev.samstevens.totp.qr.ZxingPngQrGenerator;
import dev.samstevens.totp.secret.DefaultSecretGenerator;
import dev.samstevens.totp.secret.SecretGenerator;
import dev.samstevens.totp.util.Utils;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.OptionalLong;
import org.springframework.stereotype.Service;

/**
 * Генерация, проверка (с защитой от replay и constant-time сравнением) и построение QR-кода TOTP (RFC 6238)
 * на базе стандартной библиотеки {@code dev.samstevens.totp} (ТЗ п. 4.13.3).
 */
@Service
public class TotpService {

    private static final int STEP_SECONDS = 30;
    private static final int DIGITS = 6;
    private static final int WINDOW = 1;
    private static final HashingAlgorithm ALGORITHM = HashingAlgorithm.SHA1;

    private final SecretGenerator secretGenerator = new DefaultSecretGenerator(32);
    private final CodeGenerator codeGenerator = new DefaultCodeGenerator(ALGORITHM, DIGITS);
    private final QrGenerator qrGenerator = new ZxingPngQrGenerator();

    public String generateSecret() {
        return secretGenerator.generate();
    }

    /** Код для указанного момента времени. */
    public String code(String secret, Instant moment) {
        long bucket = Math.floorDiv(moment.getEpochSecond(), STEP_SECONDS);
        try {
            return codeGenerator.generate(secret, bucket);
        } catch (CodeGenerationException e) {
            throw new IllegalStateException("Не удалось вычислить код аутентификации", e);
        }
    }

    /** Проверка кода без привязки к истории шагов. */
    public boolean verify(String secret, String code, Instant moment) {
        return findMatchingStep(secret, code, moment, null).isPresent();
    }

    /**
     * Проверяет TOTP-код в окне {@code [-1, +1]} шагов с constant-time сравнением и защитой от повторного
     * использования (принимает только шаг строго больше {@code lastAcceptedStep}).
     *
     * @return номер принятого 30-секундного шага либо {@link OptionalLong#empty()}
     */
    public OptionalLong findMatchingStep(String secret, String code, Instant moment, Long lastAcceptedStep) {
        if (secret == null || code == null || code.isBlank()) {
            return OptionalLong.empty();
        }
        String normalized = code.replaceAll("[\\s-]", "");
        if (normalized.length() != DIGITS) {
            return OptionalLong.empty();
        }
        long currentBucket = Math.floorDiv(moment.getEpochSecond(), STEP_SECONDS);
        byte[] providedBytes = normalized.getBytes(StandardCharsets.UTF_8);
        for (int shift = -WINDOW; shift <= WINDOW; shift++) {
            long candidateBucket = currentBucket + shift;
            if (lastAcceptedStep != null && candidateBucket <= lastAcceptedStep) {
                continue;
            }
            try {
                String expected = codeGenerator.generate(secret, candidateBucket);
                if (MessageDigest.isEqual(expected.getBytes(StandardCharsets.UTF_8), providedBytes)) {
                    return OptionalLong.of(candidateBucket);
                }
            } catch (CodeGenerationException e) {
                throw new IllegalStateException("Не удалось проверить код аутентификации", e);
            }
        }
        return OptionalLong.empty();
    }

    public String provisioningUri(String secret, String account, String issuer) {
        return buildQrData(secret, account, issuer).getUri();
    }

    /** Data URI PNG-изображения QR-кода для сканирования приложением-аутентификатором. */
    public String qrDataUri(String secret, String account, String issuer) {
        try {
            QrData data = buildQrData(secret, account, issuer);
            byte[] png = qrGenerator.generate(data);
            return Utils.getDataUriForImage(png, qrGenerator.getImageMimeType());
        } catch (QrGenerationException e) {
            throw new IllegalStateException("Не удалось сформировать QR-код MFA", e);
        }
    }

    private static QrData buildQrData(String secret, String account, String issuer) {
        return new QrData.Builder()
                .label(account)
                .secret(secret)
                .issuer(issuer)
                .algorithm(ALGORITHM)
                .digits(DIGITS)
                .period(STEP_SECONDS)
                .build();
    }
}
