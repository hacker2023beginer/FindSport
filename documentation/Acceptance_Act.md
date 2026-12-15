# Акт приёмки веб-платформы FindSport (v1.0.0)

**г. Минск, 15 декабря 2026 г.**

Веб-платформа поиска спортивных мероприятий, организаций и тренеров на территории Республики Беларусь («Платформа FindSport»), разработанная в соответствии с техническим заданием (`REQUIREMENTS.md` / `documentation/FindSport_Professional_TZ_.docx`), прошла комплексные приёмочные испытания и готова к вводу в опытную эксплуатацию.

## 1. Состав поставки

| Параметр | Значение |
|---|---|
| Версия поставки | `1.0.0` |
| Backend | Java 21, Spring Boot 3.5, Spring Security 6, Spring Session JDBC, Flyway (`V1`–`V12`), MapStruct, Bucket4j, Micrometer Prometheus |
| Frontend | React 19, TypeScript 5, Vite 6, Tailwind CSS v4, Radix UI, TanStack Query, Leaflet (OpenStreetMap), Recharts, i18next (RU/EN) |
| Инфраструктура | Многостадийный `Dockerfile` с `HEALTHCHECK`, `docker-compose.yml`, `docker-compose.prototype.yml`, `.github/workflows/ci.yml` |
| Эксплуатационные скрипты | `scripts/run_prototype.sh` / `.ps1`, `scripts/backup.sh` / `.ps1`, `scripts/restore.sh` / `.ps1`, `scripts/load-test.k6.js` |
| Документация | `REQUIREMENTS.md`, `documentation/FindSport_Professional_TZ_.docx`, `documentation/Plan.md`, `User_Guide.md`, `Admin_Guide.md`, `Deployment.md`, `Backup_Restore.md`, `API_Specification.md`, `documentation/api/findsport-openapi.json` |

## 2. Результаты проверок и испытаний

| Вид испытаний | Результат |
|---|---|
| Автоматические тесты бэкенда (`mvn -B test`) | **124 / 124 пройдены** на реальном PostgreSQL 17 (Testcontainers) без `@Transactional` на MockMvc, включая многопоточный тест бронирования последнего места, тест отзыва JDBC-сессий и регрессионную проверку фильтров на PostgreSQL |
| Покрытие кода и стиль (`jacoco:report`, `checkstyle:check`) | **89,8 % покрытия по строкам**, **0 нарушений Checkstyle** |
| Тесты и сборка фронтенда (`npm run lint && npm test && npm run build`) | **20 / 20 тестов Vitest пройдены**, 0 ошибок ESLint и TypeScript; сквозной сценарий проверен в Chromium без ошибок консоли и сети |
| Сборка и запуск контейнерного стенда | Успешная 3-стадийная сборка Docker, чистый старт без синтетических данных (`SEED_ENABLED=false`), `GET /actuator/health` → `UP` |
| Проверки безопасности | BCrypt, Spring Session JDBC с мгновенным отзывом, MFA (TOTP + AES-256-GCM + QR + 8 резервных кодов + replay defense), CSRF, Bucket4j rate limit, CSP, очистка EXIF, запрет VBA-макросов в DOCX, защита от CSV-инъекций |

## 3. Решение

1. Платформа FindSport v1.0.0 соответствует требованиям утверждённого технического задания.
2. Открытых критических и блокирующих дефектов нет.
3. Платформа рекомендована к вводу в опытную эксплуатацию с соблюдением регламента резервного копирования и промышленной конфигурации (`documentation/Deployment.md`).

## 4. Подписи

| Роль | Фамилия, инициалы | Подпись | Дата |
|---|---|---|---|
| Руководитель разработки | ____________________ | __________ | __________ |
| Представитель заказчика | ____________________ | __________ | __________ |
