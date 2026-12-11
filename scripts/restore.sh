#!/usr/bin/env bash
# Восстановление платформы FindSport из резервной копии (ТЗ п. 4.1.11, 4.12.9).
# Запуск: bash scripts/restore.sh backups/20261211-040000
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="${1:-}"
if [ -z "$SOURCE" ] || [ ! -d "$SOURCE" ]; then
    echo "Укажите каталог копии: bash scripts/restore.sh backups/20261211-040000" >&2
    exit 1
fi

DB_CONTAINER="${DB_CONTAINER:-findsport-postgres}"
DB_NAME="${DB_NAME:-findsport}"
DB_USER="${DB_USER:-findsport}"
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT/data/uploads}"

if [ ! -f "$SOURCE/database.dump" ]; then
    echo "В каталоге нет database.dump" >&2
    exit 1
fi

echo "Восстановление FindSport из $SOURCE"

if ! docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
    echo "  контейнер $DB_CONTAINER не запущен — запустите docker compose up -d" >&2
    exit 1
fi

# 1. База данных: очистка схемы и загрузка копии.
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"
docker cp "$SOURCE/database.dump" "${DB_CONTAINER}:/tmp/findsport.dump"
docker exec "$DB_CONTAINER" pg_restore -U "$DB_USER" -d "$DB_NAME" --clean --if-exists /tmp/findsport.dump
docker exec "$DB_CONTAINER" rm -f /tmp/findsport.dump
echo "  база данных восстановлена"

# 2. Пользовательские файлы.
if [ -d "$SOURCE/uploads" ]; then
    rm -rf "$UPLOADS_DIR"
    mkdir -p "$UPLOADS_DIR"
    cp -R "$SOURCE/uploads/." "$UPLOADS_DIR/"
    echo "  файлы восстановлены: $(find "$UPLOADS_DIR" -type f | wc -l)"
fi

echo "Готово. Проверьте работу приложения: http://localhost:8080"
