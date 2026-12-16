# Резервное копирование и восстановление FindSport

Требования: ТЗ п. 4.1.11 (резервное копирование БД и пользовательских файлов по расписанию и контролируемое восстановление), п. 4.12.8 (сбой бэкапа — событие P2), п. 4.12.9 (RPO ≤ 24 ч, RTO ≤ 8 ч).

## 1. Состав резервной копии

| Объект | Источник | Файл в архиве |
|---|---|---|
| База данных PostgreSQL 17 | контейнер `findsport-postgres`, `pg_dump --format=custom` | `backups/<метка>/database.dump` |
| Пользовательские файлы | Docker volume `findsport-uploads` (приоритетно) или каталог `UPLOADS_DIR` | `backups/<метка>/uploads.tar.gz` |
| Манифест копии | метаданные, дата и источники | `backups/<метка>/manifest.txt` |

## 2. Запуск скриптов

### Linux / macOS

```bash
# Создание копии (по умолчанию в ./backups, ротация 14 последних копий)
bash scripts/backup.sh

# Создание копии в указанный каталог
bash scripts/backup.sh /var/backups/findsport

# Восстановление из выбранной копии (автоматически завершает активные подключения к БД)
bash scripts/restore.sh backups/20261215-040000
```

### Windows PowerShell

```powershell
powershell -ExecutionPolicy Bypass -File scripts\backup.ps1
powershell -ExecutionPolicy Bypass -File scripts\restore.ps1 -Source backups\20261215-040000
```

Параметры переопределяются через переменные окружения: `DB_CONTAINER` (`findsport-postgres`), `DB_NAME` (`findsport`), `DB_USER` (`findsport`), `UPLOADS_VOLUME` (`findsport-uploads`), `UPLOADS_DIR` (`data/uploads`), `KEEP_BACKUPS` (`14`). В скриптах настроена автоматическая очистка временных файлов внутри контейнера (`trap ... EXIT` / `try ... finally`).

## 3. Регламент проверки восстановления

Восстановление проверяется перед вводом в эксплуатацию и не реже одного раза в квартал:
1. Выполнить `bash scripts/backup.sh`.
2. Проверить наличие `database.dump`, `uploads.tar.gz` и `manifest.txt`.
3. Выполнить `bash scripts/restore.sh backups/<метка>`.
4. Проверить `GET /actuator/health` (`UP`), доступность каталога, карточек с загруженными медиафайлами, заявок и отзывов.

## 4. Наблюдаемость

Отсутствие свежей копии (старше 24 часов) или ненулевой код возврата `backup.sh` классифицируется как инцидент приоритета P2 с уведомлением ответственного инженера в течение 2 часов (ТЗ п. 4.12.8).
