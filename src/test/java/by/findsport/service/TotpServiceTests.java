package by.findsport.service;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.OptionalLong;
import org.junit.jupiter.api.Test;

/**
 * Коды многофакторной аутентификации (TOTP, RFC 6238), QR-код и защита от replay (ТЗ п. 4.13.3).
 */
class TotpServiceTests {

    private final TotpService totp = new TotpService();

    @Test
    void generatedSecretIsAcceptedByAuthenticator() {
        String secret = totp.generateSecret();

        assertThat(secret).hasSize(32);
        assertThat(totp.code(secret, Instant.now())).hasSize(6).matches("\\d{6}");
    }

    @Test
    void codeIsVerifiedForCurrentStepAndReplayIsRejected() {
        String secret = totp.generateSecret();
        Instant now = Instant.now();
        String code = totp.code(secret, now);

        OptionalLong accepted = totp.findMatchingStep(secret, code, now, null);
        assertThat(accepted).isPresent();
        // Повторное использование того же шага запрещено (replay protection)
        assertThat(totp.findMatchingStep(secret, code, now, accepted.getAsLong())).isEmpty();
    }

    @Test
    void codeOfPreviousAndNextStepIsAccepted() {
        String secret = totp.generateSecret();
        Instant now = Instant.now();

        assertThat(totp.verify(secret, totp.code(secret, now.minusSeconds(30)), now)).isTrue();
        assertThat(totp.verify(secret, totp.code(secret, now.plusSeconds(30)), now)).isTrue();
    }

    @Test
    void wrongCodeIsRejected() {
        String secret = totp.generateSecret();
        Instant now = Instant.now();

        assertThat(totp.verify(secret, "000000", now)).isFalse();
        assertThat(totp.verify(secret, "", now)).isFalse();
        assertThat(totp.verify(secret, null, now)).isFalse();
        assertThat(totp.verify(null, "123456", now)).isFalse();
    }

    @Test
    void codeChangesWithTimeStep() {
        String secret = totp.generateSecret();
        Instant now = Instant.now();

        assertThat(totp.code(secret, now)).isNotEqualTo(totp.code(secret, now.plusSeconds(600)));
    }

    @Test
    void provisioningUriAndQrDataUriAreGenerated() {
        String secret = totp.generateSecret();

        String uri = totp.provisioningUri(secret, "admin@findsport.by", "FindSport");
        String qr = totp.qrDataUri(secret, "admin@findsport.by", "FindSport");

        assertThat(uri).startsWith("otpauth://totp/");
        assertThat(uri).contains(secret);
        assertThat(uri).contains("FindSport");
        assertThat(qr).startsWith("data:image/png;base64,");
    }
}
