# Спецификация API FindSport

Версия API: `v1`. Полная машиночитаемая спецификация OpenAPI 3 — `documentation/api/findsport-openapi.json`
(83 операции, 73 пути, 21 группа). Актуальная версия публикуется на работающем сервере:
`GET /v3/api-docs`, интерфейс — `http://localhost:8080/swagger-ui.html`.

## Общие правила

| Правило | Описание |
|---|---|
| Базовый путь | `/api/v1` |
| Формат запросов и ответов | JSON (`Content-Type: application/json`), выгрузка реестров — `text/csv` |
| Аутентификация | Сессия `JSESSIONID` после `POST /api/v1/auth/login` |
| Защита от подделки запросов | Cookie `XSRF-TOKEN` + заголовок `X-XSRF-TOKEN` (ТЗ п. 4.13.5) |
| Язык ответа | Заголовок `Accept-Language` (`ru` по умолчанию), ТЗ п. 4.1.6 |
| Ошибки | Формат RFC 7807 (`ProblemDetail`): `detail`, `title`, `errors[]` с указанием полей (ТЗ п. 4.4.2) |
| Пагинация | Параметры `page` (с нуля) и `size`; в ответе `totalElements`, `totalPages`, `content[]` |
| Ограничение частоты | Публичные формы: не более 5 отправок в минуту, блокировка на час (ТЗ п. 4.2.14) |

## Группы операций

### Публичные (доступны гостю)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET /api/v1/home` | Главная страница: ближайшие мероприятия, виды спорта, регионы | 4.6.3 |
| `GET /api/v1/catalog` | Единая выдача мероприятий, организаций и тренеров с фильтрами и сортировкой | 4.6.4, 4.7 |
| `GET /api/v1/catalog/map` | Метки мероприятий по координатам населенного пункта | 4.6.2, 4.9.3 |
| `GET /api/v1/events` | Поиск предстоящих мероприятий | 4.9.1–4.9.2 |
| `GET /api/v1/events/{id}` | Карточка мероприятия: условия, программа, цены, свободные места | 4.9.3 |
| `GET /api/v1/events/{id}/media/{mediaId}` | Фото или документ опубликованной карточки | 4.2.1 |
| `GET /api/v1/events/{id}/reviews` | Опубликованные отзывы о мероприятии | 4.2.12 |
| `GET /api/v1/providers/{id}` | Публичная карточка организации или тренера | 4.10.4 |
| `GET /api/v1/recommendations` | Подборка мероприятий (персонализация — по согласию) | 4.8 |
| `GET /api/v1/regions`, `GET /api/v1/sports` | Справочники | 4.5.3 |

### Учетная запись (роль пользователя)

| Операция | Назначение | ТЗ |
|---|---|---|
| `POST /api/v1/auth/register` | Регистрация (подтверждение e-mail) | 4.2.2 |
| `POST /api/v1/auth/email-verification` | Подтверждение адреса | 4.2.2 |
| `POST /api/v1/auth/email-verification/resend` | Повторное письмо | 4.2.2 |
| `POST /api/v1/auth/login` | Вход (при включенной МФА — с кодом) | 4.2.2, 4.13.3 |
| `POST /api/v1/auth/logout` | Выход | 4.2.4 |
| `GET /api/v1/auth/me` | Текущий пользователь | 4.13.1 |
| `POST /api/v1/auth/password/forgot`, `/reset` | Восстановление доступа | 4.2.2 |
| `GET,PUT /api/v1/account/profile` | Профиль: имя, телефон, регион, интересы, язык | 4.10.1 |
| `PUT /api/v1/account/settings` | Согласия и уведомления | 4.8.1, 4.2.5 |
| `PUT /api/v1/account/password` | Смена пароля | 4.10.2 |
| `DELETE /api/v1/account` | Запрос удаления учетной записи | 4.10.2 |
| `GET /api/v1/account/bookings` | История заявок | 4.2.5 |
| `POST /api/v1/account/bookings/{bookingId}/cancel` | Отмена своей заявки | 4.2.5 |
| `GET,POST,DELETE /api/v1/account/favorites` | Избранное | 4.9.8 |
| `GET /api/v1/account/notifications` | Лента уведомлений | 4.2.11, 4.6.6 |
| `GET /api/v1/account/notifications/unread-count` | Счетчик непрочитанных | 4.6.6 |
| `POST /api/v1/account/notifications/{id}/read`, `/read-all` | Отметка прочтения | 4.6.6 |
| `GET /api/v1/account/reviews` | Свои отзывы и решения по ним | 4.2.12 |
| `POST /api/v1/events/{eventId}/bookings` | Подача заявки на мероприятие | 4.2.9 |
| `POST /api/v1/events/{eventId}/reviews` | Отзыв о мероприятии (на модерацию) | 4.2.12 |

### Кабинет поставщика (роль поставщика)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET,POST /api/v1/provider/profiles` | Профили организаций и тренеров | 4.2.6, 5.2 |
| `GET,PUT /api/v1/provider/profiles/{id}` | Просмотр и правка профиля | 4.2.6 |
| `POST /api/v1/provider/profiles/{id}/submit`, `/archive` | Отправка на модерацию и архивирование | 4.2.7, 4.2.8 |
| `GET,POST /api/v1/provider/events` | Мероприятия поставщика | 4.2.6 |
| `GET,PUT /api/v1/provider/events/{id}` | Просмотр и правка карточки | 4.2.6 |
| `POST /api/v1/provider/events/{id}/submit` | Отправка на модерацию | 4.2.7 |
| `POST /api/v1/provider/events/{id}/archive` | Архивирование | 4.2.8 |
| `POST /api/v1/provider/events/{id}/images`, `/documents`, `/videos` | Медиаматериалы | 4.1.7 |
| `GET,DELETE /api/v1/provider/events/{id}/media/{mediaId}` | Просмотр и удаление материала | 4.1.7 |
| `GET /api/v1/provider/bookings` | Заявки участников | 4.2.10 |
| `POST /api/v1/provider/bookings/{bookingId}/confirm`, `/reject` | Подтверждение и отклонение заявки | 4.2.10, 4.14.3 |

### Модерация (роль модератора и администратора)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET /api/v1/moderation/events`, `/providers` | Очередь на проверку | 4.14.3 |
| `GET /api/v1/moderation/events/{id}`, `/providers/{id}` | Diff-режим и результаты проверок | 4.14.3 |
| `POST /api/v1/moderation/events/{id}/approve`, `/reject` | Одобрение и отклонение с причиной | 4.14.3 |
| `GET /api/v1/moderation/events/{id}/history` | Журнал решений | 4.13.4 |
| `GET /api/v1/moderation/reviews` | Очередь отзывов | 4.2.12 |
| `POST /api/v1/moderation/reviews/{id}/approve`, `/reject` | Решение по отзыву | 4.14.3 |

### Администрирование (роль администратора)

| Операция | Назначение | ТЗ |
|---|---|---|
| `GET /api/v1/admin/dashboard` | Показатели платформы | 4.5.6 |
| `GET /api/v1/admin/bookings` | Реестр регистраций на мероприятия | 4.5.6 |
| `GET /api/v1/admin/reviews` | Реестр отзывов | 4.5.8 |
| `GET /api/v1/admin/exports/bookings.csv`, `/events.csv` | Выгрузка реестров | 4.5.6, 4.5.8 |
| `GET,PUT /api/v1/admin/settings` | Настройки платформы | 4.5.8 |
| `GET /api/v1/admin/users` | Учетные записи | 4.5.1 |
| `POST /api/v1/admin/users/{id}/block`, `/unblock` | Блокировка и разблокировка | 4.5.1 |
| `PUT /api/v1/admin/users/{id}/role` | Назначение роли | 4.5.2 |
| `GET,POST,DELETE /api/v1/admin/mfa` | Многофакторная аутентификация | 4.13.3 |

## Примеры запросов

```bash
# Поиск с фильтрами и сортировкой по дате
curl "http://localhost:8080/api/v1/catalog?city=Минск&sportId=1&sort=DATE&size=20"

# Подача заявки (нужна сессия и CSRF-токен)
curl -X POST http://localhost:8080/api/v1/events/42/bookings \
  -H 'Content-Type: application/json' -H 'X-XSRF-TOKEN: <token>' \
  -b 'JSESSIONID=<session>' \
  -d '{"offerId":7,"contactName":"Иван Иванов","contactPhone":"+375291234567"}'

# Ошибка 409 при исчерпании лимита участников
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Свободных мест не осталось: лимит участников — 20"
}
```
