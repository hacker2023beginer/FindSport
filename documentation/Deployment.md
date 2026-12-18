# Развертывание и эксплуатация FindSport

Требования: ТЗ п. 4.12.7 (контейнеризация Docker, PostgreSQL 17, Java 21), п. 4.12.6 (настраиваемые лимиты файлов), п. 4.13.8–4.13.9 (секреты через переменные окружения, TLS), п. 6.10 (документированное и автоматизированное развертывание).

## 1. Состав поставки

| Компонент | Описание |
|---|---|
| Backend + миграции БД | Java 21, Spring Boot 3.5, `pom.xml`, Flyway `src/main/resources/db/migration` (V1–V13), Checkstyle `config/checkstyle/checkstyle.xml` |
| Frontend SPA | React 19 + TypeScript + Vite + Tailwind CSS v4 (`frontend/`), собирается в `src/main/resources/static/` |
| Контейнеризация | Многостадийный `Dockerfile` (`node:22-alpine` → `maven:3.9-eclipse-temurin-21` → `eclipse-temurin:21-jre` с `HEALTHCHECK`), `docker-compose.yml`, `docker-compose.prototype.yml` |
| CI/CD | `.github/workflows/ci.yml` (фронтенд lint/test/build, бэкенд Checkstyle + Testcontainers + JaCoCo, сборка Docker-образа) |
| Скрипты эксплуатации | `scripts/run_prototype.sh` / `.ps1`, `scripts/backup.sh` / `.ps1`, `scripts/restore.sh` / `.ps1`, `scripts/load-test.k6.js` |
| Конфигурация | `src/main/resources/application.yml` (env-driven) и образец `src/main/resources/application-example.yml` |

По умолчанию **генератор демонстрационных данных включён (`SEED_ENABLED=true`)** — при первом запуске применяются миграции V1–V13 и создаются системные справочники (7 регионов, 150 населённых пунктов РБ из справочника V13, 14 базовых видов спорта, настройки платформы), а также демонстрационный набор: 120 мероприятий (в `docker-compose.prototype.yml`), 12 поставщиков, 6 заявок, 12 отзывов, 30 JPEG-фотографий, 10 видеоссылок и 5 PDF-документов. Для промышленной среды генератор обязательно отключается: `SEED_ENABLED=false`.

Демонстрационные учётные записи (пароль `Seed-123`; администратор — `ChangeMe-2026`): `user@findsport.by`, `moderator@findsport.by`, `seed-provider-0@example.by`, `admin@findsport.by`.

## 2. Запуск в Docker (одна команда)

```bash
# Linux / macOS
ADMIN_EMAIL=admin@findsport.by ADMIN_PASSWORD='ChangeMe-2026' bash scripts/run_prototype.sh

# Windows PowerShell
$env:ADMIN_EMAIL="admin@findsport.by"; $env:ADMIN_PASSWORD="ChangeMe-2026"
powershell -ExecutionPolicy Bypass -File scripts\run_prototype.ps1
```

Или напрямую:

```bash
docker compose -f docker-compose.yml -f docker-compose.prototype.yml up --build -d
```

- Приложение: `http://localhost:8080`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- Health: `http://localhost:8080/actuator/health`
- Mailpit (локальный просмотр писем): `http://localhost:8025`

## 3. Локальный запуск без сборки Docker-образа

```bash
docker compose up -d
cd frontend && npm ci && npm run build && cd ..
ADMIN_EMAIL=admin@findsport.by ADMIN_PASSWORD='ChangeMe-2026' mvn spring-boot:run
```

Для разработки интерфейса с мгновенной перезагрузкой используйте `cd frontend && npm run dev` (`http://localhost:5173`, запросы `/api` и `/actuator` проксируются на `http://localhost:8080`).

## 4. Развертывание в промышленной среде

```bash
export DB_HOST=db.internal.by DB_PORT=5432 DB_NAME=findsport DB_USERNAME=findsport DB_PASSWORD='<секрет>'
export MAIL_HOST=smtp.internal.by MAIL_PORT=587 MAIL_USERNAME='<логин>' MAIL_PASSWORD='<секрет>'
export MAIL_SMTP_AUTH=true MAIL_STARTTLS=true MAIL_FROM='no-reply@findsport.by'
export PUBLIC_BASE_URL=https://findsport.by
export SESSION_COOKIE_SECURE=true
export MFA_ENCRYPTION_KEY='<случайная строка не менее 32 символов>'
export ADMIN_EMAIL='admin@findsport.by' ADMIN_PASSWORD='<стойкий пароль>'
export UPLOADS_DIR=/var/lib/findsport/uploads
export SEED_ENABLED=false

java -jar findsport-1.0.0.jar
```

### Обязательные требования промышленной среды

| Параметр | Значение |
|---|---|
| TLS / HTTPS | Терминация TLS на обратном прокси (Nginx/Caddy/Traefik), `SESSION_COOKIE_SECURE=true`, заголовки `X-Forwarded-For` и `X-Forwarded-Proto` обрабатываются через `server.forward-headers-strategy: framework` |
| Сессии | Хранятся в PostgreSQL (`SPRING_SESSION`), поддерживается горизонтальное масштабирование и мгновенный отзыв |
| Хранилище файлов | Том `/var/lib/findsport/uploads` вне каталога приложения, включается в резервное копирование |
| Секреты | Все пароли и `MFA_ENCRYPTION_KEY` задаются исключительно через переменные окружения / менеджер секретов |
| Резервное копирование | Ежедневный запуск `scripts/backup.sh` (RPO ≤ 24 ч, RTO ≤ 8 ч, глубина 14 копий) |

## 5. Чек-лист проверки перед вводом в эксплуатацию

| Проверка | Команда |
|---|---|
| Автотесты бэкенда + JaCoCo + Checkstyle | `mvn -B test jacoco:report checkstyle:check` (128 тестов) |
| Тесты, линтинг и сборка фронтенда | `cd frontend && npm run lint && npm test && npm run build` |
| Сборка Docker-образа | `docker build -t findsport:1.0.0 .` |
| Нагрузочный профиль (k6) | `k6 run -e BASE_URL=http://localhost:8080 scripts/load-test.k6.js` |
| Проверка бэкапа и восстановления | `bash scripts/backup.sh` → `bash scripts/restore.sh backups/<метка>` |
| Состояние и метрики | `GET /actuator/health` (`UP`), `GET /actuator/prometheus` (с правами `ADMIN`) |
