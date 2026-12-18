#!/usr/bin/env bash
# Запуск контейнерного стенда FindSport одной командой с демонстрационными данными.
#   bash scripts/run_prototype.sh
# Демонстрационные данные и учетные записи создаются автоматически при первом запуске.
# Администратор по умолчанию: admin@findsport.by / ChangeMe-2026 (переопределяется ADMIN_EMAIL, ADMIN_PASSWORD).
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prototype.yml)

echo "Сборка и запуск FindSport (PostgreSQL 17, Mailpit, Spring Boot + React)..."
"${COMPOSE[@]}" build
"${COMPOSE[@]}" up -d

cat <<'EOF'

Стенд FindSport запущен:
  Веб-приложение:     http://localhost:8080
  Документация API:   http://localhost:8080/swagger-ui.html
  Состояние (Health): http://localhost:8080/actuator/health
  Почта (Mailpit):    http://localhost:8025

Демонстрационные данные созданы автоматически (каталог, поставщики, отзывы, заявки).
Учетные записи (пароль Seed-123):
  user@findsport.by           - участник: заявки, избранное, уведомления
  moderator@findsport.by      - модератор: очередь карточек и отзывов
  seed-provider-0@example.by  - поставщик: профиль, мероприятия, заявки
  admin@findsport.by          - администратор: панель, реестры, настройки (пароль ChangeMe-2026)

Остановить стенд: docker compose -f docker-compose.yml -f docker-compose.prototype.yml down
EOF
