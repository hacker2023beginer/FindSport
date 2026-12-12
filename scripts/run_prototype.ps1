<#
    Запуск готового прототипа FindSport: стенд с демонстрационными данными одной командой.
    Windows:  powershell -ExecutionPolicy Bypass -File scripts\run_prototype.ps1
    Linux/macOS: bash scripts/run_prototype.sh
#>
param(
    [switch]$Build,
    [int]$Events = 300
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host 'Запуск прототипа FindSport: сборка образа, запуск БД, почты и приложения...' -ForegroundColor Cyan

$compose = @('compose', '-f', 'docker-compose.yml', '-f', 'docker-compose.prototype.yml')
if ($Build) {
    & docker @compose build
} else {
    & docker @compose build
}
& docker @compose up -d

Write-Host ''
Write-Host 'Прототип запущен:' -ForegroundColor Green
Write-Host '  Приложение:      http://localhost:8080'
Write-Host '  Документация API: http://localhost:8080/swagger-ui.html'
Write-Host '  Почта (Mailpit): http://localhost:8025'
Write-Host ''
Write-Host 'Демонстрационные учетные записи (пароль Seed-123):'
Write-Host '  user@findsport.by          - пользователь: заявки, избранное, уведомления'
Write-Host '  moderator@findsport.by     - модератор: очередь карточек и отзывов'
Write-Host '  seed-provider-0@example.by - поставщик: кабинет, карточки, заявки участников'
Write-Host '  admin@findsport.by         - администратор: показатели, реестры, экспорт CSV'
Write-Host ''
Write-Host 'Остановить стенд:  docker compose -f docker-compose.yml -f docker-compose.prototype.yml down'
