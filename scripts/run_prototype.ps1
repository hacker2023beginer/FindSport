# Запуск контейнерного стенда FindSport (Windows PowerShell) с демонстрационными данными.
#   powershell -ExecutionPolicy Bypass -File scripts/run_prototype.ps1
# Демонстрационные данные и учетные записи создаются автоматически при первом запуске.
# Администратор по умолчанию: admin@findsport.by / ChangeMe-2026 (переопределяется ADMIN_EMAIL, ADMIN_PASSWORD).
$ErrorActionPreference = "Stop"
Set-Location (Split-Path -Parent $PSScriptRoot)

Write-Host "Сборка и запуск FindSport (PostgreSQL 17, Mailpit, Spring Boot + React)..."
docker compose -f docker-compose.yml -f docker-compose.prototype.yml build
docker compose -f docker-compose.yml -f docker-compose.prototype.yml up -d

Write-Host ""
Write-Host "Стенд FindSport запущен:"
Write-Host "  Веб-приложение:     http://localhost:8080"
Write-Host "  Документация API:   http://localhost:8080/swagger-ui.html"
Write-Host "  Состояние (Health): http://localhost:8080/actuator/health"
Write-Host "  Почта (Mailpit):    http://localhost:8025"
Write-Host ""
Write-Host "Демонстрационные данные созданы автоматически (каталог, поставщики, отзывы, заявки)."
Write-Host "Учетные записи (пароль Seed-123):"
Write-Host "  user@findsport.by           - участник: заявки, избранное, уведомления"
Write-Host "  moderator@findsport.by      - модератор: очередь карточек и отзывов"
Write-Host "  seed-provider-0@example.by  - поставщик: профиль, мероприятия, заявки"
Write-Host "  admin@findsport.by          - администратор: панель, реестры, настройки (пароль ChangeMe-2026)"
Write-Host ""
Write-Host "Остановить стенд: docker compose -f docker-compose.yml -f docker-compose.prototype.yml down"
