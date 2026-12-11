#!/usr/bin/env bash
# Резервное копирование платформы FindSport (ТЗ п. 4.1.11, 4.12.8–4.12.9).
# Создается копия базы данных (pg_dump) и пользовательских файлов (UPLOADS_DIR).
# Запуск: bash scripts/backup.sh [каталог_для_копий]
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKUP_DIR="${1:-$ROOT/backups}"
COMPOSE_FILE="$ROOT/docker-compose.yml"

DB_CONTAINER="${DB_CONTAINER:-findsport-postgres}"
DB_NAME="${DB_NAME:-findsport}"
DB_USER="${DB_USER:-findsport}"
UPLOADS_DIR="${UPLOADS_DIR:-$ROOT/data/uploads}"
KEEP_BACKUPS="${KEEP_BACKUPS:-14}"

STAMP="$(date +%Y%m%d-%H%M%S)"
TARGET="$BACKUP_DIR/$STAMP"

mkdir -p "$TARGET"

echo "Резервное копирование FindSport: $STAMP"

# 1. База данных.
if docker ps --format '{{.Names}}' | grep -q "^${DB_CONTAINER}$"; then
    docker exec "$DB_CONTAINER" pg_dump -U "$DB_USER" -d "$DB_NAME" --format=custom --file=/tmp/findsport.dump
    docker cp "${DB_CONTAINER}:/tmp/findsport.dump" "$TARGET/database.dump"
    docker exec "$DB_CONTAINER" rm -f /tmp/findsport.dump
    echo "  база данных: database.dump"
else
    echo "  ОШИБКА: контейнер $DB_CONTAINER не запущен" >&2
    exit 1
fi

# 2. Пользовательские файлы: фотографии и документы.
if [ -d "$UPLOADS_DIR" ]; then
    mkdir -p "$TARGET/uploads"
    cp -R "$UPLOADS_DIR/." "$TARGET/uploads/"
    echo "  файлы: uploads ($(find "$TARGET/uploads" -type f | wc -l))"
else
    echo "  файлы: каталог $UPLOADS_DIR отсутствует, пропущено"
fi

# 3. Описание состава копии.
cat > "$TARGET/manifest.txt" <<EOF
FindSport backup
Дата: $STAMP
База данных: $DB_NAME (контейнер $DB_CONTAINER)
Файлы: $UPLOADS_DIR
EOF

# 4. Хранение последних копий.
ls -1dt "$BACKUP_DIR"/*/ 2>/dev/null | tail -n +$((KEEP_BACKUPS + 1)) | while read -r old; do
    echo "  удаляется устаревшая копия: $old"
    rm -rf "$old"
done

echo "Готово: $TARGET"
