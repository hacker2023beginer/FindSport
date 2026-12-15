package by.findsport.config;

import by.findsport.service.SecurityAudit;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.ConsumptionProbe;
import io.github.bucket4j.TimeMeter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Защита публичных и чувствительных форм аутентификации от автоматизированных отправок и перебора
 * на базе Bucket4j + Caffeine (ТЗ п. 4.2.14): ограниченный по памяти кэш, потокобезопасность,
 * учет доверенного обратного прокси ({@code server.forward-headers-strategy: framework}).
 */
@Component
public class PublicFormRateLimitFilter extends OncePerRequestFilter {

    static final Set<String> PROTECTED_FORMS = Set.of(
            "/api/v1/auth/register",
            "/api/v1/auth/login",
            "/api/v1/auth/email-verification",
            "/api/v1/auth/email-verification/resend",
            "/api/v1/auth/password/forgot",
            "/api/v1/auth/password/reset",
            "/api/v1/account/password",
            "/api/v1/account/mfa/confirm",
            "/api/v1/admin/mfa/confirm");

    private static final long MAX_CACHE_ENTRIES = 50_000L;

    private final AuthProperties.PublicForms limits;
    private final Clock clock;
    private final ObjectMapper json;
    private final SecurityAudit audit;
    private final MessageSource messages;
    private final Cache<String, RateEntry> entries;

    public PublicFormRateLimitFilter(AuthProperties properties, Clock clock, ObjectMapper json,
                                     SecurityAudit audit, MessageSource messages) {
        this.limits = properties.publicForms();
        this.clock = clock;
        this.json = json;
        this.audit = audit;
        this.messages = messages;
        Duration ttl = limits.block().plus(limits.window()).plusMinutes(5);
        this.entries = Caffeine.newBuilder()
                .maximumSize(MAX_CACHE_ENTRIES)
                .expireAfterAccess(ttl)
                .build();
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !HttpMethod.POST.matches(request.getMethod()) || !PROTECTED_FORMS.contains(request.getRequestURI());
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Instant now = clock.instant();
        String form = request.getRequestURI();
        String key = request.getRemoteAddr() + ' ' + form;
        RateEntry entry = entries.get(key, k -> new RateEntry(newBucket(limits, clock)));

        Instant blockedUntil = entry.blockedUntil.get();
        if (blockedUntil != null && now.isBefore(blockedUntil)) {
            reject(request, response, Duration.between(now, blockedUntil));
            return;
        }
        if (blockedUntil != null && !now.isBefore(blockedUntil)) {
            entry.blockedUntil.compareAndSet(blockedUntil, null);
            entry.resetBucket(newBucket(limits, clock));
        }

        ConsumptionProbe probe = entry.bucket.tryConsumeAndReturnRemaining(1);
        if (!probe.isConsumed()) {
            Instant until = now.plus(limits.block());
            if (entry.blockedUntil.compareAndSet(null, until)) {
                audit.rateLimited(form);
            }
            reject(request, response, Duration.between(now, until));
            return;
        }

        response.setHeader("X-RateLimit-Remaining", String.valueOf(probe.getRemainingTokens()));
        chain.doFilter(request, response);
    }

    /** Сброс счетчиков — для тестов и ручной разблокировки. */
    public void reset() {
        entries.invalidateAll();
    }

    private static Bucket newBucket(AuthProperties.PublicForms limits, Clock clock) {
        Bandwidth bandwidth = Bandwidth.builder()
                .capacity(limits.maxRequests())
                .refillIntervally(limits.maxRequests(), limits.window())
                .build();
        TimeMeter timeMeter = new TimeMeter() {
            @Override
            public long currentTimeNanos() {
                Instant instant = clock.instant();
                return instant.getEpochSecond() * 1_000_000_000L + instant.getNano();
            }

            @Override
            public boolean isWallClockBased() {
                return true;
            }
        };
        return Bucket.builder().withCustomTimePrecision(timeMeter).addLimit(bandwidth).build();
    }

    private void reject(HttpServletRequest request, HttpServletResponse response, Duration retryAfter)
            throws IOException {
        Locale locale = resolveLocale(request);
        long minutes = Math.max(1, (long) Math.ceil(retryAfter.toSeconds() / 60.0));
        String title = messages.getMessage("error.rate_limit.title", null, locale);
        String detail = messages.getMessage("error.rate_limit.detail", new Object[]{minutes}, locale);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, detail);
        problem.setTitle(title);
        response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
        response.setHeader(HttpHeaders.RETRY_AFTER, String.valueOf(Math.max(1, TimeUnit.SECONDS.convert(retryAfter))));
        response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        json.writeValue(response.getOutputStream(), problem);
    }

    private static Locale resolveLocale(HttpServletRequest request) {
        String header = request.getHeader(HttpHeaders.ACCEPT_LANGUAGE);
        if (header != null && header.toLowerCase(Locale.ROOT).startsWith("en")) {
            return Locale.ENGLISH;
        }
        return Locale.of("ru");
    }

    private static final class RateEntry {
        private volatile Bucket bucket;
        private final AtomicReference<Instant> blockedUntil = new AtomicReference<>();

        RateEntry(Bucket bucket) {
            this.bucket = bucket;
        }

        void resetBucket(Bucket replacement) {
            this.bucket = replacement;
        }
    }
}
