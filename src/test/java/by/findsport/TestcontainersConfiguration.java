package by.findsport;

import java.util.concurrent.Executor;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

/**
 * Тестовая инфраструктура: изолированный PostgreSQL 17, синхронный исполнитель писем и перехватчик писем.
 */
@TestConfiguration(proxyBeanMethods = false)
public class TestcontainersConfiguration {

    @Bean
    @ServiceConnection
    PostgreSQLContainer<?> postgresContainer() {
        return new PostgreSQLContainer<>(DockerImageName.parse("postgres:17-alpine"))
                .withEnv("TZ", "Europe/Minsk")
                .withEnv("PGTZ", "Europe/Minsk");
    }

    @Bean
    @Primary
    CapturingMailSender mailSender() {
        return new CapturingMailSender();
    }

    @Bean(name = "mailTaskExecutor")
    @Primary
    Executor syncMailTaskExecutor() {
        return Runnable::run;
    }

    @Bean
    DatabaseCleaner databaseCleaner(JdbcTemplate jdbc) {
        return new DatabaseCleaner(jdbc);
    }
}
