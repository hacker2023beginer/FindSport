<#
    Восстановление платформы FindSport из резервной копии для Windows (ТЗ п. 4.1.11, 4.12.9).
    Аналог scripts/restore.sh.
    Запуск: powershell -ExecutionPolicy Bypass -File scripts/restore.ps1 -Source backups\20261211-030000
#>
param(
    [Parameter(Mandatory = $true)][string]$Source,
    [string]$DbContainer = 'findsport-postgres',
    [string]$DbName = 'findsport',
    [string]$DbUser = 'findsport',
    [string]$UploadsDir
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
if (-not $UploadsDir) {
    $UploadsDir = Join-Path $root 'data\uploads'
}

if (-not (Test-Path $Source)) {
    Write-Error "Каталог копии не найден: $Source"
}
$dump = Join-Path $Source 'database.dump'
if (-not (Test-Path $dump)) {
    Write-Error 'В каталоге нет database.dump'
}

Write-Host "Восстановление FindSport из $Source"

$running = docker ps --format '{{.Names}}' | Where-Object { $_ -eq $DbContainer }
if (-not $running) {
    Write-Error "Контейнер $DbContainer не запущен — выполните docker compose up -d"
}

# 1. База данных: очистка схемы и загрузка копии.
docker exec $DbContainer psql -U $DbUser -d $DbName -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' | Out-Null
docker cp $dump "${DbContainer}:/tmp/findsport.dump" | Out-Null
docker exec $DbContainer pg_restore -U $DbUser -d $DbName --clean --if-exists /tmp/findsport.dump | Out-Null
docker exec $DbContainer rm -f /tmp/findsport.dump
Write-Host '  база данных восстановлена'

# 2. Пользовательские файлы.
$uploads = Join-Path $Source 'uploads'
if (Test-Path $uploads) {
    if (Test-Path $UploadsDir) {
        Remove-Item $UploadsDir -Recurse -Force
    }
    New-Item -ItemType Directory -Path $UploadsDir -Force | Out-Null
    Copy-Item -Path (Join-Path $uploads '*') -Destination $UploadsDir -Recurse -Force -ErrorAction SilentlyContinue
    $count = (Get-ChildItem $UploadsDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object).Count
    Write-Host "  файлы восстановлены: $count"
}

Write-Host 'Готово. Проверьте работу приложения: http://localhost:8080'
