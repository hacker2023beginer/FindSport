# Развертывание FindSport

Требования: ТЗ п. 4.12.7 (контейнеризация Docker, PostgreSQL, Java), п. 4.12.6 (настраиваемые
пределы размеров файлов), п. 6.10 (развертывание документировано и по возможности автоматизировано),
п. 4.13.8–4.13.9 (секреты в окружении, передача данных по TLS).

## 1. Состав поставки

| Объект | Назначение |
|---|---|
| Исходный код и миграции | ветка `feature_task_prototype_week9`, каталог `src/main/resources/db/migration` (V1–V10) |
| Сборка | `pom.xml`, Maven 3.9+, JDK 21; многостадийная сборка образа — `Dockerfile` |
| Контейнеры | `docker-compose.yml`: PostgreSQL 17 и Mailpit; `docker-compose.prototype.yml` — стенд прототипа с приложением |
| Скрипты обслуживания | `scripts/backup.sh`, `scripts/restore.sh`, `scripts/load-test.js`, `scripts/check_static_js.py`, `scripts/make_presentation.py` |
| Скрипты запуска прототипа | `scripts/run_prototype.sh`, `scripts/run_prototype.ps1` |
| Конфигурация | `src/main/resources/application-example.yml` — образец с перечнем параметров |
| Документация | `documentation/`: руководства, спецификация API, отчеты по неделям, протоколы приемки |

### Готовый прототип

```bash
bash scripts/run_prototype.sh          # Linux / macOS
powershell -ExecutionPolicy Bypass -File scripts\run_prototype.ps1   # Windows
```

Стенд поднимает PostgreSQL, Mailpit и приложение в контейнере и наполняет базу
демонстрационными данными; адреса и учетные записи — в `README.md`.

## 2. Развертывание в тестовой среде

```bash
# 1. Конфигурация
cp src/main/resources/application-example.yml src/main/resources/application.yml

# 2. Зависимости
docker compose up -d

# 3. Сборка и запуск
mvn clean package
ADMIN_EMAIL=admin@findsport.by ADMIN_PASSWORD='Admin-pass-2026' java -jar target/findsport-0.0.1-SNAPSHOT.jar
```

Приложение доступно на `http://localhost:8080`, Swagger — `http://localhost:8080/swagger-ui.html`,
почтовый сервер (Mailpit) — `http://localhost:8025`.

## 3. Развертывание в промышленной среде

```bash
export DB_HOST=db.internal.by DB_NAME=findsport DB_USER=findsport DB_PASSWORD='<секрет>'
export MAIL_HOST=smtp.internal.by MAIL_PORT=587 MAIL_USERNAME='<логин>' MAIL_PASSWORD='<секрет>'
export MAIL_SMTP_AUTH=true MAIL_STARTTLS=true MAIL_FROM='no-reply@findsport.by'
export PUBLIC_BASE_URL=https://findsport.by
export SESSION_COOKIE_SECURE=true
export ADMIN_EMAIL='<первичный администратор>' ADMIN_PASSWORD='<пароль>'
export UPLOADS_DIR=/var/lib/findsport/uploads
# Демонстрационные данные в промышленной среде не создаются.
export SEED_ENABLED=false

java -jar findsport-0.0.1-SNAPSHOT.jar \
  --spring.datasource.url="jdbc:postgresql://${DB_HOST}:5432/${DB_NAME}" \
  --spring.datasource.username="${DB_USER}" --spring.datasource.password="${DB_PASSWORD}" \
  --spring.mail.host="${MAIL_HOST}" --spring.mail.port="${MAIL_PORT}"
```

> **Важно:** в конфигурации-образце (`application-example.yml`) генератор демонстрационных данных
> включён по умолчанию — так прототип готов к показу сразу после запуска. В промышленной
> среде обязательно задайте `SEED_ENABLED=false`, иначе в базу попадут синтетические
> мероприятия, поставщики и демонстрационные учетные записи.

Требования к среде:

| Требование | Значение |
|---|---|
| ОС и среда | Linux, JDK 21, контейнеризация Docker (п. 4.12.7) |
| База данных | PostgreSQL 17, миграции Flyway применяются при старте |
| Обратный прокси | HTTPS обязателен (п. 4.13.9); `SESSION_COOKIE_SECURE=true` |
| Хранилище файлов | `UPLOADS_DIR` вне каталогов приложения, включается в резервное копирование (п. 4.13.7) |
| Размеры файлов | Фото до 5 МБ, документы до 20 МБ, настраивается администратором (п. 4.12.6) |
| Ресурсы | Не менее 1000 активных сессий (п. 4.12.4) |
| Почта | SMTP с TLS; недоступность почты не влияет на основной сценарий (п. 4.2.16) |

## 4. Первый запуск

1. Убедиться, что схема создана: в логе `Started FindSportApplication`, применены миграции V1–V10.
2. Учетная запись администратора создается автоматически по `ADMIN_EMAIL` и `ADMIN_PASSWORD`
   (только при первом запуске).
3. Проверить `GET /actuator/health` — ожидается статус `UP`.
4. Проверить работоспособность: вход, поиск, подача заявки, модерация, выгрузка CSV.

## 5. Обновление версии

```bash
git fetch origin
git checkout feature_task_prototype_week9
git pull
mvn clean package
# остановка приложения, перезапуск, проверка /actuator/health
```

Миграции применяются автоматически при старте; откат выполняется восстановлением базы
из резервной копии (`scripts/restore.sh`).

## 6. Резервное копирование

Ежедневно по расписанию: `bash scripts/backup.sh` — копия базы данных и пользовательских файлов,
глубина хранения 14 копий. Проверка и порядок восстановления — `documentation/Backup_Restore.md`.

Целевые параметры: потеря данных не более 24 часов, восстановление работоспособности
не более 8 часов (ТЗ п. 4.12.9).

## 7. Проверка перед передачей в эксплуатацию

| Проверка | Команда |
|---|---|
| Автоматические тесты (117, требуется Docker) | `mvn test` |
| Синтаксис статических страниц | `python scripts/check_static_js.py` |
| Нагрузочное тестирование | `node scripts/load-test.js --requests 2000 --concurrency 50` |
| Резервная копия и восстановление | `bash scripts/backup.sh`, `bash scripts/restore.sh backups/<метка>` |
| Состояние приложения | `GET /actuator/health` |

## 8. Демонстрационные данные

Генератор включается только явным признаком и не влияет на обычную работу:

```bash
mvn spring-boot:run -Dspring-boot.run.arguments="--findsport.tools.seed.enabled=true --findsport.tools.seed.events=2000 --findsport.tools.seed.reviews=12"
```

Набор повторяет пользовательские сценарии: опубликованные мероприятия (в том числе с закрытым приемом
заявок и истекшим сроком регистрации), черновик и карточка на модерации, заявки во всех статусах,
отзывы (опубликованные и ожидающие решения), избранное и уведомления.

Демонстрационные учетные записи (пароль `Seed-123`): `user@findsport.by` — пользователь,
`moderator@findsport.by` — модератор, `seed-provider-0@example.by` … `seed-provider-19@example.by` —
поставщики, `admin@findsport.by` — администратор (создается по `ADMIN_EMAIL`/`ADMIN_PASSWORD`).

Повторный запуск генератора не дублирует данные: мероприятия и отзывы создаются, только если их
еще нет. Для полностью чистого демо-стенда удалите том базы данных:

```bash
docker compose down -v && docker compose up -d
```
