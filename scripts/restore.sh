#!/usr/bin/env bash
# Восстановление платформы FindSport из резервной копии (ТЗ п. 4.1.11, 4.12.9).
# Запуск: bash scripts/restore.sh backups/20261215-040000
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="${1:-}"
if [ -z "$SOURCE" ] || [ ! -d "$SOURCE" ]; then
    echo "Укажите каталог копии: bash scripts/restore.sh backups/20261215-040000" >&2
    exit 1
fi
SOURCE="$(cd "$SOURCE" && pwd)"

DB_CONTAINER="${DB_CONTAINER:-findsport-postgres}"
DB_NAME="${DB_NAME:-findsport}"
DB_USER="${DB_USER:-findsport}"
UPLOADS_VOLUME="${UPLOADS_VOLUME:-findsport-uploads}"
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT/data/uploads}"
TMP_DUMP="/tmp/findsport-restore.dump"

cleanup() {
    if docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
        docker exec "$DB_CONTAINER" rm -f "$TMP_DUMP" >/dev/null 2>&1 || true
    fi
}
trap cleanup EXIT

if [ ! -f "$SOURCE/database.dump" ]; then
    echo "В каталоге нет database.dump" >&2
    exit 1
fi

if ! docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
    echo "Контейнер $DB_CONTAINER не запущен — запустите docker compose up -d" >&2
    exit 1
fi

echo "Восстановление FindSport из $SOURCE"

# 1. Завершение активных подключений и восстановление БД
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d postgres -c \
    "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${DB_NAME}' AND pid <> pg_backend_pid();" >/dev/null
docker exec "$DB_CONTAINER" psql -U "$DB_USER" -d "$DB_NAME" -c \
    "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" >/dev/null
docker cp "$SOURCE/database.dump" "${DB_CONTAINER}:${TMP_DUMP}"
docker exec "$DB_CONTAINER" pg_restore -U "$DB_USER" -d "$DB_NAME" --no-owner --no-privileges "$TMP_DUMP"
echo "  база данных восстановлена"

# 2. Восстановление пользовательских файлов
if [ -f "$SOURCE/uploads.tar.gz" ]; then
    if docker volume inspect "$UPLOADS_VOLUME" >/dev/null 2>&1; then
        docker run --rm -v "${UPLOADS_VOLUME}:/target" -v "${SOURCE}:/backup:ro" alpine:3.21 \
            sh -c 'rm -rf /target/* && tar -xzf /backup/uploads.tar.gz -C /target'
        echo "  файлы восстановлены в Docker volume $UPLOADS_VOLUME"
    else
        rm -rf "$UPLOADS_DIR"
        mkdir -p "$UPLOADS_DIR"
        tar -xzf "$SOURCE/uploads.tar.gz" -C "$UPLOADS_DIR"
        echo "  файлы восстановлены в $UPLOADS_DIR"
    fi
elif [ -d "$SOURCE/uploads" ]; then
    rm -rf "$UPLOADS_DIR"
    mkdir -p "$UPLOADS_DIR"
    cp -R "$SOURCE/uploads/." "$UPLOADS_DIR/"
    echo "  файлы восстановлены из каталога uploads"
fi

echo "Готово. Проверьте работу приложения: http://localhost:8080/actuator/health"
