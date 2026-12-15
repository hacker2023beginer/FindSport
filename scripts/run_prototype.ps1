# Запуск контейнерного стенда FindSport (Windows PowerShell, без тестовых данных по умолчанию).
#   powershell -ExecutionPolicy Bypass -File scripts/run_prototype.ps1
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
Write-Host "База данных содержит только системные справочники (области, населенные пункты РБ, базовые виды спорта)."
Write-Host "Остановить стенд: docker compose -f docker-compose.yml -f docker-compose.prototype.yml down"
