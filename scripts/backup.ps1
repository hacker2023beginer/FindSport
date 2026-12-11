<#
    Резервное копирование платформы FindSport для Windows (ТЗ п. 4.1.11, 4.12.8).
    Аналог scripts/backup.sh: копия базы данных и пользовательских файлов.
    Запуск: powershell -ExecutionPolicy Bypass -File scripts/backup.ps1 [-BackupDir C:\backups\findsport]
#>
param(
    [string]$BackupDir,
    [string]$DbContainer = 'findsport-postgres',
    [string]$DbName = 'findsport',
    [string]$DbUser = 'findsport',
    [string]$UploadsDir,
    [int]$KeepBackups = 14
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
if (-not $BackupDir) {
    $BackupDir = Join-Path $root 'backups'
}
if (-not $UploadsDir) {
    $UploadsDir = Join-Path $root 'data\uploads'
}
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$target = Join-Path $BackupDir $stamp
New-Item -ItemType Directory -Path $target -Force | Out-Null

Write-Host "Резервное копирование FindSport: $stamp"

# 1. База данных.
$running = docker ps --format '{{.Names}}' | Where-Object { $_ -eq $DbContainer }
if (-not $running) {
    Write-Error "Контейнер $DbContainer не запущен"
}
docker exec $DbContainer pg_dump -U $DbUser -d $DbName --format=custom --file=/tmp/findsport.dump
if ($LASTEXITCODE -ne 0) { Write-Error 'Не удалось выгрузить базу данных' }
docker cp "${DbContainer}:/tmp/findsport.dump" (Join-Path $target 'database.dump') | Out-Null
docker exec $DbContainer rm -f /tmp/findsport.dump
Write-Host '  база данных: database.dump'

# 2. Пользовательские файлы.
if (Test-Path $UploadsDir) {
    $uploads = Join-Path $target 'uploads'
    New-Item -ItemType Directory -Path $uploads -Force | Out-Null
    Copy-Item -Path (Join-Path $UploadsDir '*') -Destination $uploads -Recurse -Force -ErrorAction SilentlyContinue
    $count = (Get-ChildItem $uploads -Recurse -File | Measure-Object).Count
    Write-Host "  файлы: uploads ($count)"
} else {
    Write-Host "  файлы: каталог $UploadsDir отсутствует, пропущено"
}

# 3. Описание состава копии.
@(
    'FindSport backup'
    "Дата: $stamp"
    "База данных: $DbName (контейнер $DbContainer)"
    "Файлы: $UploadsDir"
) | Set-Content -Path (Join-Path $target 'manifest.txt') -Encoding UTF8

# 4. Хранение последних копий.
Get-ChildItem $BackupDir -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    Select-Object -Skip $KeepBackups |
    ForEach-Object {
        Write-Host "  удаляется устаревшая копия: $($_.FullName)"
        Remove-Item $_.FullName -Recurse -Force
    }

Write-Host "Готово: $target"
