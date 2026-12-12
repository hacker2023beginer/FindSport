#!/usr/bin/env bash
# Запуск готового прототипа FindSport: стенд с демонстрационными данными одной командой.
#   bash scripts/run_prototype.sh
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prototype.yml)

echo "Запуск прототипа FindSport: сборка образа, запуск БД, почты и приложения..."
"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d

cat <<'EOF'

Прототип запущен:
  Приложение:       http://localhost:8080
  Документация API: http://localhost:8080/swagger-ui.html
  Почта (Mailpit):  http://localhost:8025

Демонстрационные учетные записи (пароль Seed-123):
  user@findsport.by          - пользователь: заявки, избранное, уведомления
  moderator@findsport.by     - модератор: очередь карточек и отзывов
  seed-provider-0@example.by - поставщик: кабинет, карточки, заявки участников
  admin@findsport.by         - администратор: показатели, реестры, экспорт CSV

Остановить стенд: docker compose -f docker-compose.yml -f docker-compose.prototype.yml down
EOF
