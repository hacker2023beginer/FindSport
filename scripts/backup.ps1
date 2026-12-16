# Резервное копирование платформы FindSport (Windows PowerShell, ТЗ п. 4.1.11, 4.12.8–4.12.9).
# Запуск: powershell -ExecutionPolicy Bypass -File scripts/backup.ps1 [каталог_для_копий]
param(
    [string]$BackupDir = (Join-Path (Split-Path -Parent $PSScriptRoot) "backups")
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$DbContainer = if ($env:DB_CONTAINER) { $env:DB_CONTAINER } else { "findsport-postgres" }
$DbName = if ($env:DB_NAME) { $env:DB_NAME } else { "findsport" }
$DbUser = if ($env:DB_USER) { $env:DB_USER } else { "findsport" }
$UploadsVolume = if ($env:UPLOADS_VOLUME) { $env:UPLOADS_VOLUME } else { "findsport-uploads" }
$UploadsDir = if ($env:UPLOADS_DIR) { $env:UPLOADS_DIR } else { Join-Path $Root "data/uploads" }
$KeepBackups = if ($env:KEEP_BACKUPS) { [int]$env:KEEP_BACKUPS } else { 14 }

$Stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$Target = Join-Path $BackupDir $Stamp
$TmpDump = "/tmp/findsport-$Stamp.dump"
New-Item -ItemType Directory -Force -Path $Target | Out-Null

Write-Host "Резервное копирование FindSport: $Stamp"

try {
    $running = docker ps --format "{{.Names}}"
    if ($running -notcontains $DbContainer) {
        throw "Контейнер $DbContainer не запущен"
    }
    docker exec $DbContainer pg_dump -U $DbUser -d $DbName --format=custom --file=$TmpDump
    docker cp "${DbContainer}:${TmpDump}" (Join-Path $Target "database.dump")
    Write-Host "  база данных: database.dump"
} finally {
    docker exec $DbContainer rm -f $TmpDump 2>$null | Out-Null
}

$volCheck = docker volume inspect $UploadsVolume 2>$null
if ($LASTEXITCODE -eq 0) {
    docker run --rm -v "${UploadsVolume}:/source:ro" -v "${Target}:/backup" alpine:3.21 `
        sh -c "tar -czf /backup/uploads.tar.gz -C /source ."
    Write-Host "  файлы (Docker volume $UploadsVolume): uploads.tar.gz"
} elseif (Test-Path $UploadsDir) {
    tar -czf (Join-Path $Target "uploads.tar.gz") -C $UploadsDir .
    Write-Host "  файлы ($UploadsDir): uploads.tar.gz"
} else {
    Write-Host "  файлы: хранилище не найдено, пропущено"
}

@(
    "FindSport backup"
    "Дата: $Stamp"
    "База данных: $DbName (контейнер $DbContainer)"
    "Хранилище файлов: volume=$UploadsVolume / dir=$UploadsDir"
) | Set-Content -Encoding UTF8 (Join-Path $Target "manifest.txt")

Get-ChildItem -Directory $BackupDir | Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepBackups | ForEach-Object {
    Write-Host "  удаляется устаревшая копия: $($_.FullName)"
    Remove-Item -Recurse -Force $_.FullName
}

Write-Host "Готово: $Target"
