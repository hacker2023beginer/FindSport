# FindSport

Веб-платформа поиска спортивных мероприятий, клубов, спортивных организаций и тренеров на территории Республики Беларусь.

## Архитектура и технологический стек

- **Backend:** Java 21, Spring Boot 3.5, Spring Security 6, Spring Data JPA, Spring Session JDBC, Flyway (13 миграций, `V1–V13`), Bucket4j + Caffeine (rate limiting), MapStruct, Thymeleaf (HTML-письма), Micrometer + Prometheus Actuator, OpenAPI 3 (Springdoc).
- **База данных:** PostgreSQL 17 (`pg_trgm`, полнотекстовый поиск `tsvector` с нормализацией «ё/е», географические справочники областей и населённых пунктов РБ, базовый справочник видов спорта).
- **Frontend:** React 19, TypeScript 5, Vite 6, Tailwind CSS v4, Radix UI, TanStack Query, React Router v7, Leaflet (OpenStreetMap с кластеризацией), Recharts, i18next (RU / EN), Sonner.
- **Тестирование и контроль качества:** JUnit 5, Testcontainers (PostgreSQL 17), JaCoCo (покрытие ~90% по строкам), Checkstyle (0 нарушений), Vitest + React Testing Library, k6 (нагрузочный профиль).

## Быстрый старт (Docker Compose)

Прототип запускается с включёнными демонстрационными данными (`SEED_ENABLED=true` по умолчанию) — сразу после старта на любой машине посетителям видны мероприятия, поставщики, заявки, отзывы и медиаматериалы (фото, видео, PDF). В промышленной среде генератор отключается: `SEED_ENABLED=false` (тогда создаются только системные справочники: 7 регионов, 150 населённых пунктов РБ из справочника V13, 14 базовых видов спорта и настройки платформы).

```bash
# Linux / macOS
ADMIN_EMAIL=admin@findsport.by ADMIN_PASSWORD='ChangeMe-2026' bash scripts/run_prototype.sh

# Windows PowerShell
$env:ADMIN_EMAIL="admin@findsport.by"; $env:ADMIN_PASSWORD="ChangeMe-2026"
powershell -ExecutionPolicy Bypass -File scripts\run_prototype.ps1
```

Или напрямую через Docker Compose:

```bash
docker compose -f docker-compose.yml -f docker-compose.prototype.yml up --build -d
```

| Сервис | Адрес |
|---|---|
| Веб-приложение (React SPA + REST API) | http://localhost:8080 |
| Документация API (Swagger UI) | http://localhost:8080/swagger-ui.html |
| OpenAPI 3 JSON | http://localhost:8080/v3/api-docs |
| Состояние сервиса (Health) | http://localhost:8080/actuator/health |
| Почта локально (Mailpit) | http://localhost:8025 |

Остановка стенда: `docker compose -f docker-compose.yml -f docker-compose.prototype.yml down`.

### Демонстрационные данные и учётные записи

Прототип (`docker compose -f docker-compose.yml -f docker-compose.prototype.yml`) создаёт 120 опубликованных мероприятий (плюс черновик и карточку на модерации), 12 профилей поставщиков, 6 заявок, 12 отзывов, а также 30 JPEG-постеров, 10 видеоссылок (YouTube/Vimeo) и 5 PDF-документов. Локальный запуск `mvn spring-boot:run` использует значения `application.yml` по умолчанию (2000 мероприятий, 20 поставщиков) — для облегчённого набора задайте `SEED_EVENTS=120 SEED_PROVIDERS=12`.

| Роль | E-mail | Пароль |
|---|---|---|
| Пользователь | `user@findsport.by` | `Seed-123` |
| Модератор | `moderator@findsport.by` | `Seed-123` |
| Поставщик | `seed-provider-0@example.by` | `Seed-123` |
| Администратор | `admin@findsport.by` | `ChangeMe-2026` |

## Локальная разработка (без сборки Docker-образа)

```bash
# 1. Инфраструктура (PostgreSQL 17 + Mailpit)
docker compose up -d

# 2. Сборка фронтенда в src/main/resources/static/ (или dev-сервер Vite с прокси)
cd frontend && npm ci && npm run build && cd ..
# для hot-reload интерфейса: cd frontend && npm run dev  (http://localhost:5173)

# 3. Запуск Spring Boot (с опциональным созданием первичного администратора)
ADMIN_EMAIL=admin@findsport.by ADMIN_PASSWORD='ChangeMe-2026' mvn spring-boot:run
```

### Основные маршруты веб-интерфейса (SPA)

- `/` — главная страница, быстрый поиск, популярные виды спорта, ближайшие мероприятия, рекомендации
- `/catalog` — единый каталог мероприятий, организаций и тренеров с многопараметрической фильтрацией (единые поисковые списки `Combobox`, мультивыбор видов спорта, нормализация цены и возраста, быстрый фильтр «Бесплатно») и сохранением фильтров в URL
- `/map` — интерактивная карта Беларуси OpenStreetMap с кластеризацией, точными координатами площадок и поиском в видимой области (`bbox`)
- `/events/:id` — карточка мероприятия, тарифы, свободные места, галерея, видео (YouTube/Vimeo/Google Drive), документы (PDF/DOCX), экспорт в календарь (`.ics`), заявка, избранное и отзывы
- `/providers/:id` — публичная карточка организации или тренера и предстоящие события
- `/account/*` — личный кабинет (профиль, интересы, согласия, заявки, избранное, уведомления с SSE в реальном времени, смена пароля, MFA, экспорт ПД в JSON, удаление/анонимизация учётной записи)
- `/provider/*` — кабинет поставщика (пошаговое создание профилей и мероприятий, визуальный конструктор режима работы с автогенерацией RU/EN, выбор населённого пункта РБ с автоподстановкой области и координат, опциональный сворачиваемый блок EN-перевода, загрузка медиа и отправка на модерацию в 1 клик, обработка заявок)
- `/moderation/*` — панель модератора (очереди мероприятий, поставщиков и отзывов, Diff-режим с локализованными названиями полей и расшифровкой справочников, автопроверки, журнал решений)
- `/admin/*` — панель администратора (KPI, графики Recharts, фильтруемый реестр пользователей, CRUD справочников видов спорта и населённых пунктов с подтверждением удаления, реестры заявок и отзывов с пагинацией, экспорт CSV с защитой от CSV-инъекций, типизированные настройки платформы, MFA)
- `/about`, `/contacts`, `/help`, `/privacy`, `/terms`, `/publishing-rules` — информационные и правовые страницы (с автоматической прокруткой в начало страницы и выделенной страницей 404)

### Справочник населённых пунктов и валидация

- В миграции `V13__localities_dictionary.sql` загружен справочник 150 городов и районных центров Беларуси (русские названия, область, координаты). В профилях поставщиков и карточках мероприятий населённый пункт выбирается только из списка с автоподстановкой области и координат; произвольный ввод отклоняется на клиенте и сервере (`address.locality`).
- Координаты площадок проверяются по контуру Беларуси (`BelarusOutline`, GADM 4.1): точку за пределами страны нельзя поставить на карте и отправить через API (`coordinatesInsideBelarus`).
- При регистрации имя пользователя/название организации обязательно; тумблеры «показывать телефон/e-mail» недоступны и сбрасываются, если контакт не указан (`phonePublicAllowed`, `emailPublicAllowed`).
- На интерактивной карте плашка атрибуции Leaflet в углу отключена; подпись об источниках OpenStreetMap вынесена под карту.
- Поля выбора даты и даты-времени поддерживают посимвольный ввод с клавиатуры в сегментах «мм / дд / гггг» (и в фильтре «Период проведения», и в форме мероприятия) без сброса значения при незавершённом вводе.

## Тестирование и проверки

```bash
# Бэкенд: 128 тестов на реальном PostgreSQL 17 (Testcontainers) + JaCoCo + Checkstyle
mvn -B test jacoco:report checkstyle:check

# Фронтенд: ESLint, Vitest + React Testing Library (22 теста), TypeScript и production-сборка
cd frontend && npm run lint && npm test && npm run build

# Нагрузочное тестирование (k6)
k6 run -e BASE_URL=http://localhost:8080 scripts/load-test.k6.js
```

## Медиафайлы и безопасность

- **Изображения:** JPG, PNG, WebP до 5 МБ (настраивается администратором), проверка расширений/MIME/magic bytes/декодирования, автоматическая очистка EXIF-метаданных.
- **Документы:** PDF, DOCX до 20 МБ (настраивается администратором), запрет VBA-макросов (`vbaProject.bin`).
- **Видео:** публичные ссылки на YouTube, Vimeo и Google Drive.
- **Сессии и доступ:** Spring Session JDBC с мгновенным отзывом сессий при блокировке, смене роли, смене/сбросе пароля и удалении аккаунта; сокращённый таймаут 30 минут для администраторов и модераторов; CSRF (`XSRF-TOKEN` / `X-XSRF-TOKEN`); Bucket4j + Caffeine rate limiting; CSP, `Referrer-Policy`, `Permissions-Policy`.
- **MFA (TOTP, RFC 6238):** доступна администраторам и модераторам, генерация QR-кода, шифрование секрета AES-256-GCM в БД, защита от повторного использования шага (replay protection), 8 одноразовых резервных кодов.

## Резервное копирование и восстановление

```bash
bash scripts/backup.sh                             # копия БД (pg_dump) и пользовательских файлов
bash scripts/restore.sh backups/20261215-040000    # восстановление БД и файлов
```

Для Windows доступны PowerShell-версии `scripts/backup.ps1` и `scripts/restore.ps1`. Подробнее: [documentation/Backup_Restore.md](documentation/Backup_Restore.md).

## Переменные окружения

| Переменная | По умолчанию | Назначение |
|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD` | `localhost`, `5432`, `findsport`, `findsport`, `findsport_dev` | Параметры подключения к PostgreSQL 17 |
| `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_SMTP_AUTH`, `MAIL_STARTTLS` | `localhost`, `1025`, пусто, `false` | Конфигурация SMTP |
| `MAIL_FROM` | `no-reply@findsport.by` | Адрес отправителя писем |
| `PUBLIC_BASE_URL` | `http://localhost:8080` | Публичный URL приложения для ссылок в письмах |
| `SESSION_COOKIE_SECURE` | `false` | Установить `true` при работе по HTTPS |
| `MFA_ENCRYPTION_KEY` | dev-ключ по умолчанию | Ключ AES-256-GCM для шифрования TOTP-секретов (обязательно задать в production) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | пусто | Создание первичного администратора при первом запуске |
| `UPLOADS_DIR` | `data/uploads` | Каталог хранения загруженных файлов (вне каталогов приложения) |
| `SEED_ENABLED` | `true` | Генератор демонстрационных данных (включён по умолчанию, чтобы стенд был виден на любой машине; в промышленной среде задайте `false`). Дополнительно: `SEED_EVENTS`, `SEED_PROVIDERS`, `SEED_BOOKINGS`, `SEED_REVIEWS`, `SEED_USER`, `SEED_MODERATOR` |

## Документация проекта

- Техническое задание (Markdown и Word): [REQUIREMENTS.md](REQUIREMENTS.md), [documentation/FindSport_Professional_TZ_.docx](documentation/FindSport_Professional_TZ_.docx)
- План разработки и реализации: [documentation/Plan.md](documentation/Plan.md)
- Спецификация REST API и OpenAPI 3: [documentation/API_Specification.md](documentation/API_Specification.md), [documentation/api/findsport-openapi.json](documentation/api/findsport-openapi.json)
- Руководство пользователя: [documentation/User_Guide.md](documentation/User_Guide.md)
- Руководство администратора: [documentation/Admin_Guide.md](documentation/Admin_Guide.md)
- Развертывание и эксплуатация: [documentation/Deployment.md](documentation/Deployment.md)
- Резервное копирование и восстановление: [documentation/Backup_Restore.md](documentation/Backup_Restore.md)
- Итоговый отчёт, ретроспектива и приёмочные документы: [documentation/Final_Report_Weeks_1-9.md](documentation/Final_Report_Weeks_1-9.md), [documentation/Retrospective_Weeks_1-9.md](documentation/Retrospective_Weeks_1-9.md), [documentation/Acceptance_Act.md](documentation/Acceptance_Act.md), [documentation/Acceptance_Week8_Protocol.md](documentation/Acceptance_Week8_Protocol.md)
- Отчёты по этапам: [documentation/Week5_Search_Catalog_Map.md](documentation/Week5_Search_Catalog_Map.md), [documentation/Week6_Bookings_Notifications.md](documentation/Week6_Bookings_Notifications.md), [documentation/Week7_Reviews_Admin_Localization.md](documentation/Week7_Reviews_Admin_Localization.md)
