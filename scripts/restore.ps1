# Восстановление платформы FindSport из резервной копии (Windows PowerShell, ТЗ п. 4.1.11, 4.12.9).
# Запуск: powershell -ExecutionPolicy Bypass -File scripts/restore.ps1 backups\20261215-040000
param(
    [Parameter(Mandatory = $true)]
    [string]$Source
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$ResolvedSource = (Resolve-Path $Source).Path
$DbContainer = if ($env:DB_CONTAINER) { $env:DB_CONTAINER } else { "findsport-postgres" }
$DbName = if ($env:DB_NAME) { $env:DB_NAME } else { "findsport" }
$DbUser = if ($env:DB_USER) { $env:DB_USER } else { "findsport" }
$UploadsVolume = if ($env:UPLOADS_VOLUME) { $env:UPLOADS_VOLUME } else { "findsport-uploads" }
$UploadsDir = if ($env:UPLOADS_DIR) { $env:UPLOADS_DIR } else { Join-Path $Root "data/uploads" }
$TmpDump = "/tmp/findsport-restore.dump"

$DumpPath = Join-Path $ResolvedSource "database.dump"
if (-not (Test-Path $DumpPath)) {
    throw "В каталоге нет database.dump"
}

Write-Host "Восстановление FindSport из $ResolvedSource"

try {
    docker exec $DbContainer psql -U $DbUser -d postgres -c `
        "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DbName' AND pid <> pg_backend_pid();" | Out-Null
    docker exec $DbContainer psql -U $DbUser -d $DbName -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;" | Out-Null
    docker cp $DumpPath "${DbContainer}:${TmpDump}"
    docker exec $DbContainer pg_restore -U $DbUser -d $DbName --no-owner --no-privileges $TmpDump
    Write-Host "  база данных восстановлена"
} finally {
    docker exec $DbContainer rm -f $TmpDump 2>$null | Out-Null
}

$ArchivePath = Join-Path $ResolvedSource "uploads.tar.gz"
if (Test-Path $ArchivePath) {
    docker volume inspect $UploadsVolume 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) {
        docker run --rm -v "${UploadsVolume}:/target" -v "${ResolvedSource}:/backup:ro" alpine:3.21 `
            sh -c "rm -rf /target/* && tar -xzf /backup/uploads.tar.gz -C /target"
        Write-Host "  файлы восстановлены в Docker volume $UploadsVolume"
    } else {
        if (Test-Path $UploadsDir) { Remove-Item -Recurse -Force $UploadsDir }
        New-Item -ItemType Directory -Force -Path $UploadsDir | Out-Null
        tar -xzf $ArchivePath -C $UploadsDir
        Write-Host "  файлы восстановлены в $UploadsDir"
    }
}

Write-Host "Готово. Проверьте работу приложения: http://localhost:8080/actuator/health"
