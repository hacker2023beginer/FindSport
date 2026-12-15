#!/usr/bin/env bash
# Резервное копирование платформы FindSport (ТЗ п. 4.1.11, 4.12.8–4.12.9).
# Создается копия базы данных (pg_dump) и пользовательских файлов (Docker volume или UPLOADS_DIR).
# Запуск: bash scripts/backup.sh [каталог_для_копий]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${1:-$ROOT/backups}"

DB_CONTAINER="${DB_CONTAINER:-findsport-postgres}"
DB_NAME="${DB_NAME:-findsport}"
DB_USER="${DB_USER:-findsport}"
UPLOADS_VOLUME="${UPLOADS_VOLUME:-findsport-uploads}"
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT/data/uploads}"
KEEP_BACKUPS="${KEEP_BACKUPS:-14}"

STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$BACKUP_DIR/$STAMP"
TMP_DUMP="/tmp/findsport-${STAMP}.dump"

cleanup() {
    if docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
        docker exec "$DB_CONTAINER" rm -f "$TMP_DUMP" >/dev/null 2>&1 || true
    fi
}
trap cleanup EXIT

mkdir -p "$TARGET"
echo "Резервное копирование FindSport: $STAMP"

# 1. База данных PostgreSQL
if docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
    docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --format=custom --file="$TMP_DUMP"
    docker cp "${DB_CONTAINER}:${TMP_DUMP}" "$TARGET/database.dump"
    echo "  база данных: database.dump"
else
    echo "  ОШИБКА: контейнер $DB_CONTAINER не запущен" >&2
    exit 1
fi

# 2. Пользовательские файлы: приоритетно Docker volume, иначе локальный каталог
if docker volume inspect "$UPLOADS_VOLUME" >/dev/null 2>&1; then
    docker run --rm -v "${UPLOADS_VOLUME}:/source:ro" -v "${TARGET}:/backup" alpine:3.21 \
        sh -c 'tar -czf /backup/uploads.tar.gz -C /source .'
    echo "  файлы (Docker volume $UPLOADS_VOLUME): uploads.tar.gz"
elif [ -d "$UPLOADS_DIR" ]; then
    tar -czf "$TARGET/uploads.tar.gz" -C "$UPLOADS_DIR" .
    echo "  файлы ($UPLOADS_DIR): uploads.tar.gz"
else
    echo "  файлы: хранилище не найдено, пропущено"
fi

# 3. Манифест копии
cat > "$TARGET/manifest.txt" <<EOF
FindSport backup
Дата: $STAMP
База данных: $DB_NAME (контейнер $DB_CONTAINER)
Хранилище файлов: volume=$UPLOADS_VOLUME / dir=$UPLOADS_DIR
EOF

# 4. Ротация старых копий
ls -1dt "$BACKUP_DIR"/*/ 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | while read -r old; do
    echo "  удаляется устаревшая копия: $old"
    rm -rf "$old"
done

echo "Готово: $TARGET"
