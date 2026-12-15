package by.findsport.config;

import by.findsport.domain.UserRole;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.annotation.web.configurers.RequestCacheConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.authentication.session.ChangeSessionIdAuthenticationStrategy;
import org.springframework.security.web.authentication.session.CompositeSessionAuthenticationStrategy;
import org.springframework.security.web.authentication.session.SessionAuthenticationStrategy;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfAuthenticationStrategy;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter;

/**
 * Аутентификация, защитные заголовки и доступ к API по матрице ролей (ТЗ Приложение 2, п. 4.13).
 */
@Configuration
@EnableConfigurationProperties({FileUploadProperties.class, AuthProperties.class})
public class SecurityConfig {

    private static final String USER = UserRole.USER.name();
    private static final String PROVIDER = UserRole.PROVIDER.name();
    private static final String MODERATOR = UserRole.MODERATOR.name();
    private static final String ADMIN = UserRole.ADMIN.name();

    private static final String CSP_POLICY =
            "default-src 'self'; "
            + "script-src 'self'; "
            + "style-src 'self' 'unsafe-inline'; "
            + "img-src 'self' data: blob: https://*.tile.openstreetmap.org https://tile.openstreetmap.org; "
            + "font-src 'self' data:; "
            + "connect-src 'self'; "
            + "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com "
            + "https://player.vimeo.com https://drive.google.com; "
            + "object-src 'none'; "
            + "base-uri 'self'; "
            + "frame-ancestors 'self'";

    @Bean
    public SecurityFilterChain apiSecurity(HttpSecurity http, CookieCsrfTokenRepository csrfTokens,
                                           SecurityContextRepository contexts,
                                           SecurityProblemHandlers problems,
                                           PublicFormRateLimitFilter rateLimit) throws Exception {
        http
                .csrf(csrf -> csrf
                        .csrfTokenRepository(csrfTokens)
                        .csrfTokenRequestHandler(plainCsrfTokenHandler()))
                .securityContext(context -> context.securityContextRepository(contexts))
                .requestCache(RequestCacheConfigurer::disable)
                .headers(headers -> headers
                        .contentSecurityPolicy(csp -> csp.policyDirectives(CSP_POLICY))
                        .referrerPolicy(referrer -> referrer
                                .policy(ReferrerPolicyHeaderWriter.ReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN))
                        .permissionsPolicyHeader(permissions -> permissions
                                .policy("geolocation=(self), camera=(), microphone=(), payment=()")))
                .authorizeHttpRequests(auth -> auth
                        // Публичный API: каталог, карта, события, поставщики, справочники, статус обслуживания
                        .requestMatchers(HttpMethod.GET,
                                "/api/v1/events", "/api/v1/events/*",
                                "/api/v1/events/*/media/*", "/api/v1/events/*/reviews",
                                "/api/v1/providers/*",
                                "/api/v1/catalog", "/api/v1/catalog/*",
                                "/api/v1/home", "/api/v1/recommendations",
                                "/api/v1/regions", "/api/v1/sports", "/api/v1/localities",
                                "/api/v1/system/status").permitAll()
                        // Публичные формы аутентификации
                        .requestMatchers(HttpMethod.POST,
                                "/api/v1/auth/register", "/api/v1/auth/login",
                                "/api/v1/auth/email-verification", "/api/v1/auth/email-verification/resend",
                                "/api/v1/auth/password/forgot", "/api/v1/auth/password/reset").permitAll()
                        // MFA для администратора и модератора
                        .requestMatchers("/api/v1/account/mfa/**").hasAnyRole(MODERATOR, ADMIN)
                        // Личный кабинет и пользовательские действия
                        .requestMatchers("/api/v1/auth/me", "/api/v1/account/**")
                        .hasAnyRole(USER, PROVIDER, MODERATOR, ADMIN)
                        .requestMatchers(HttpMethod.POST, "/api/v1/events/*/bookings", "/api/v1/events/*/reviews")
                        .hasAnyRole(USER, PROVIDER, MODERATOR, ADMIN)
                        // Управление карточками поставщика
                        .requestMatchers("/api/v1/provider/**").hasAnyRole(PROVIDER, MODERATOR, ADMIN)
                        // Панель модерации
                        .requestMatchers("/api/v1/moderation/**").hasAnyRole(MODERATOR, ADMIN)
                        // Административная панель
                        .requestMatchers("/api/v1/admin/**").hasRole(ADMIN)
                        // Все прочие API-эндпоинты требуют аутентификации
                        .requestMatchers("/api/**").authenticated()
                        // OpenAPI / Swagger UI
                        .requestMatchers("/swagger-ui.html", "/swagger-ui/**", "/v3/api-docs/**").permitAll()
                        // Мониторинг: health — гостю, metrics/prometheus/info — администратору
                        .requestMatchers("/actuator/health", "/actuator/health/**").permitAll()
                        .requestMatchers("/actuator/**").hasRole(ADMIN)
                        // Статика SPA и клиентские маршруты (защита данных выполняется на уровне API)
                        .requestMatchers(HttpMethod.GET, "/**").permitAll()
                        .requestMatchers("/error").permitAll()
                        .anyRequest().authenticated())
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint(problems)
                        .accessDeniedHandler(problems))
                .logout(logout -> logout
                        .logoutUrl("/api/v1/auth/logout")
                        .addLogoutHandler(problems)
                        .deleteCookies("SESSION", "JSESSIONID")
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .addFilterBefore(rateLimit, CsrfFilter.class)
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class)
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable);
        return http.build();
    }

    @Bean
    public FilterRegistrationBean<PublicFormRateLimitFilter> rateLimitFilterRegistration(
            PublicFormRateLimitFilter filter) {
        FilterRegistrationBean<PublicFormRateLimitFilter> registration = new FilterRegistrationBean<>(filter);
        registration.setEnabled(false);
        return registration;
    }

    @Bean
    public CookieCsrfTokenRepository csrfTokenRepository() {
        CookieCsrfTokenRepository repository = CookieCsrfTokenRepository.withHttpOnlyFalse();
        repository.setCookieCustomizer(cookie -> cookie.sameSite("Lax"));
        return repository;
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public SessionAuthenticationStrategy sessionAuthenticationStrategy(CookieCsrfTokenRepository csrfTokens) {
        CsrfAuthenticationStrategy csrf = new CsrfAuthenticationStrategy(csrfTokens);
        csrf.setRequestHandler(plainCsrfTokenHandler());
        return new CompositeSessionAuthenticationStrategy(List.of(new ChangeSessionIdAuthenticationStrategy(), csrf));
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    private static CsrfTokenRequestAttributeHandler plainCsrfTokenHandler() {
        return new CsrfTokenRequestAttributeHandler();
    }
}
