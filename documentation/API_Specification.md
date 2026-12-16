# Спецификация REST API FindSport

Версия API: `v1`. Полная машиночитаемая спецификация OpenAPI 3 хранится в `documentation/api/findsport-openapi.json`. Актуальная версия также доступна на работающем сервере: `GET /v3/api-docs` и Swagger UI `http://localhost:8080/swagger-ui.html`.

## Общие правила

| Правило | Описание |
|---|---|
| Базовый путь | `/api/v1` |
| Формат запросов и ответов | JSON (`application/json`), экспорт реестров — `text/csv; charset=UTF-8` (с UTF-8 BOM и защитой от CSV-инъекций), уведомления в реальном времени — `text/event-stream` (SSE) |
| Аутентификация | Серверная сессия Spring Session JDBC (`SESSION` cookie) после `POST /api/v1/auth/login` |
| Защита от CSRF | Cookie `XSRF-TOKEN` (`SameSite=Lax`) + заголовок `X-XSRF-TOKEN` (ТЗ п. 4.13.5) |
| Язык ответа | Заголовок `Accept-Language` (`ru` по умолчанию, поддерживается `en`), ТЗ п. 4.1.6 |
| Ошибки | Формат RFC 7807 (`application/problem+json`): `type`, `title`, `status`, `detail`, опционально `reason`, `lockedUntil`, `errors[{field, message}]` |
| Пагинация | Параметры `page` (с нуля) и `size`; в ответе `content[]`, `page`, `size`, `totalElements`, `totalPages` |
| Ограничение частоты | Bucket4j + Caffeine: до 5 отправок в минуту на защищённую форму с одного IP, затем блокировка на 60 минут (`429 Too Many Requests`, `Retry-After`) |

## Группы операций

### Публичные (доступны гостю)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET /api/v1/home` | Главная страница: ближайшие мероприятия, организации/тренеры, популярные виды спорта, области | 4.6.3 |
| `GET /api/v1/catalog` | Единый каталог мероприятий, организаций и тренеров: FTS + `pg_trgm` (нормализация «ё/е»), мультивыбор `sportId`, фасеты `countsByType` и `countsBySport`, сортировка (`NEWEST`, `DATE`, `PRICE`) | 4.6.4, 4.7 |
| `GET /api/v1/catalog/map` | Метки мероприятий с точными координатами площадки (или справочника населённых пунктов) и фильтрацией по `bbox` (`minLat`, `maxLat`, `minLon`, `maxLon`) | 4.6.2, 4.7.10 |
| `GET /api/v1/events`, `GET /api/v1/events/{id}` | Поиск и детальная карточка мероприятия (тарифы, свободные места, координаты, медиа) | 4.9.1–4.9.3 |
| `GET /api/v1/events/{id}/media/{mediaId}` | Скачивание фото или документа опубликованной карточки | 4.2.1 |
| `GET /api/v1/events/{id}/reviews` | Пагинированные опубликованные отзывы и средний рейтинг (`averageRating`) | 4.2.12 |
| `GET /api/v1/providers/{id}` | Публичная карточка организации или тренера | 4.10.4 |
| `GET /api/v1/recommendations` | Подборка мероприятий (персонализация по интересам и региону только при согласии) | 4.8 |
| `GET /api/v1/regions`, `GET /api/v1/sports`, `GET /api/v1/localities` | Системные справочники (области, виды спорта, населённые пункты РБ с координатами) | 4.5.3 |
| `GET /api/v1/system/status` | Публичный статус режима плановых работ и сообщение для баннера | 4.12.2 |

### Аутентификация и личный кабинет (`USER` и выше)

| Операция | Назначение | ТЗ |
|---|---|---|
| `POST /api/v1/auth/register` (`201`) | Регистрация с отправкой HTML/text письма подтверждения | 4.2.2 |
| `POST /api/v1/auth/email-verification`, `/resend` | Подтверждение e-mail и повторная отправка | 4.2.2 |
| `POST /api/v1/auth/login`, `/logout`, `GET /me` | Вход (с поддержкой TOTP и резервных кодов), выход, текущий пользователь | 4.2.2, 4.13.3 |
| `POST /api/v1/auth/password/forgot`, `/reset` | Восстановление пароля с отзывом всех прежних сессий | 4.2.2 |
| `GET,PUT /api/v1/account/profile` | Профиль, регион, интересы, язык интерфейса | 4.10.1 |
| `PUT /api/v1/account/settings` | Согласие на персонализацию и e-mail-уведомления | 4.8.1, 4.2.5 |
| `PUT /api/v1/account/password` | Смена пароля с отзывом остальных сессий | 4.10.2 |
| `GET /api/v1/account/export` | Машиночитаемая выгрузка персональных данных в JSON | 8.7 |
| `DELETE /api/v1/account` (`202`) | Необратимое удаление и анонимизация учётной записи с отзывом сессий | 4.10.2 |
| `GET,POST,DELETE /api/v1/account/mfa/**` | Управление TOTP MFA (QR PNG, 8 резервных кодов, защищённое отключение; роли `ADMIN` и `MODERATOR`) | 4.13.3 |
| `POST /api/v1/events/{eventId}/bookings` (`201`) | Подача заявки на участие (пессимистическая блокировка лимита мест) | 4.2.9 |
| `GET /api/v1/account/bookings`, `POST .../{bookingId}/cancel` | История и отмена своей заявки | 4.2.5 |
| `GET,POST,DELETE /api/v1/account/favorites` | Избранные мероприятия | 4.9.8 |
| `GET /api/v1/account/notifications`, `/unread-count`, `/stream`, `/{id}/read`, `/read-all` | Лента, счётчик, SSE-поток в реальном времени и отметка прочтения | 4.2.11, 4.6.6 |
| `POST /api/v1/events/{eventId}/reviews` (`201`), `DELETE /api/v1/events/{eventId}/reviews/{reviewId}` (`204`), `GET /api/v1/account/reviews` | Отправка, удаление и просмотр своих отзывов | 4.2.12 |

### Кабинет поставщика (`PROVIDER`, `MODERATOR`, `ADMIN`)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET,POST /api/v1/provider/profiles`, `GET,PUT .../{id}`, `POST .../{id}/submit`, `/archive` | Управление профилями организаций и тренеров | 4.2.6–4.2.8, 5.2 |
| `GET,POST /api/v1/provider/events`, `GET,PUT .../{id}`, `POST .../{id}/submit`, `/archive` | Управление мероприятиями (черновики, ревизии опубликованных, архив) | 4.2.6–4.2.8 |
| `POST /api/v1/provider/events/{id}/images`, `/documents`, `/videos`, `GET,DELETE .../media/{mediaId}` | Медиафайлы (JPG/PNG/WebP с очисткой EXIF, PDF/DOCX без макросов, YouTube/Vimeo/Google Drive) | 4.1.7, 4.13.7 |
| `GET /api/v1/provider/bookings`, `POST .../{bookingId}/confirm`, `/reject` | Просмотр, подтверждение и отклонение заявок участников | 4.2.10, 4.14.3 |

### Панель модератора (`MODERATOR`, `ADMIN`)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET /api/v1/moderation/events`, `/{id}`, `/{id}/history`, `POST /{id}/approve`, `/reject` | Очередь мероприятий, Diff-режим, автопроверки, журнал решений | 4.14.2–4.14.3 |
| `GET /api/v1/moderation/providers`, `/{id}`, `/{id}/history`, `POST /{id}/approve`, `/reject` | Подтверждение профилей организаций и тренеров | 4.10.5, 4.14.3 |
| `GET /api/v1/moderation/reviews`, `POST /{id}/approve`, `/reject` | Модерация отзывов | 4.2.12, 4.14.3 |

### Администрирование (`ADMIN`)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET /api/v1/admin/dashboard` | KPI, агрегации для графиков по видам спорта и областям, текущие настройки | 4.5.6 |
| `GET /api/v1/admin/users`, `PUT /{id}/role`, `POST /{id}/block`, `/unblock` | Фильтруемый реестр пользователей, смена роли и блокировка с отзывом сессий | 4.5.1–4.5.2 |
| `GET,POST,PUT,DELETE /api/v1/admin/sports/**`, `/localities/**` | Полный CRUD справочников видов спорта и населённых пунктов РБ | 4.5.3, 4.5.7 |
| `GET /api/v1/admin/bookings`, `/reviews` | Фильтруемые реестры заявок и отзывов | 4.5.6, 4.5.8 |
| `GET /api/v1/admin/exports/bookings.csv`, `/events.csv` | Безопасная выгрузка CSV (UTF-8 BOM, UTC+3, защита от формул) | 4.5.6, 4.5.8 |
| `GET,PUT /api/v1/admin/settings`, `PUT /api/v1/admin/settings/batch` | Типизированные настройки платформы | 4.5.8, 4.12.2, 4.12.6 |
| `GET,POST,DELETE /api/v1/admin/mfa/**` | Совместимый алиас управления MFA для администраторов | 4.13.3 |
| `GET /actuator/prometheus`, `/actuator/metrics`, `/actuator/info` | Метрики и наблюдаемость | 4.12.8 |
