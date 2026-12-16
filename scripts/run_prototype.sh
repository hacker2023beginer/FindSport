#!/usr/bin/env bash
# Запуск контейнерного стенда FindSport одной командой (без тестовых данных по умолчанию).
#   bash scripts/run_prototype.sh
# Для создания начальной учетной записи администратора задайте ADMIN_EMAIL и ADMIN_PASSWORD.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prototype.yml)

echo "Сборка и запуск FindSport (PostgreSQL 17, Mailpit, Spring Boot + React)..."
"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d

cat <<'EOF'

Стенд FindSport запущен:
  Веб-приложение:   http://localhost:8080
  Документация API: http://localhost:8080/swagger-ui.html
  Состояние (Health): http://localhost:8080/actuator/health
  Почта (Mailpit):  http://localhost:8025

База данных содержит только системные справочники (области, населенные пункты РБ, базовые виды спорта).
Остановить стенд: docker compose -f docker-compose.yml -f docker-compose.prototype.yml down
EOF
