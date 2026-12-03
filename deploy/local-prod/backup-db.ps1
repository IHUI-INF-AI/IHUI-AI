# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI PostgreSQL 全库物理备份
# 采用 pg_basebackup 的 tar.gz + WAL stream，避免 pg_dump 全表锁触发 max_locks_per_transaction 上限。
# 依赖：C:\ProgramData\ihui\pgpass.conf 中的 ihui_backup 账号（REPLICATION 权限）。
$ErrorActionPreference = 'Stop'

$pgBase = 'C:\Program Files\PostgreSQL\18\bin\pg_basebackup.exe'
$backupRoot = 'D:\IHUI-BACKUPS\base'
$logDir = 'C:\IHUI-AI\logs'
$logFile = Join-Path $logDir 'db-backup.log'
$keepCount = 14
$minFreeGB = 20

New-Item -ItemType Directory -Path $backupRoot -Force | Out-Null
New-Item -ItemType Directory -Path $logDir -Force | Out-Null

function Write-BackupLog([string]$message) {
    $line = '[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $message
    Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8
}

Write-BackupLog "ENTRY pid=$PID user=$env:USERNAME"

# 日志自身限长，避免再次出现超大日志
if (Test-Path -LiteralPath $logFile) {
    $logSize = (Get-Item -LiteralPath $logFile).Length
    if ($logSize -gt 10MB) {
        Move-Item -LiteralPath $logFile -Destination ($logFile + '.old') -Force
    }
}

$freeGB = [math]::Round((Get-PSDrive D).Free / 1GB, 2)
if ($freeGB -lt $minFreeGB) {
    Write-BackupLog "SKIP free=${freeGB}GB below ${minFreeGB}GB"
    exit 1
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupDir = Join-Path $backupRoot "ihui-base-$stamp"
$env:PGPASSFILE = 'C:\ProgramData\ihui\pgpass.conf'

try {
    New-Item -ItemType Directory -Path $backupDir -Force | Out-Null
    Write-BackupLog "START dir=$backupDir free=${freeGB}GB"

    $output = & $pgBase -h 127.0.0.1 -p 5432 -U ihui_backup -D $backupDir `
        -F t -z -X stream --checkpoint=fast 2>&1
    $rc = $LASTEXITCODE

    if ($rc -ne 0) {
        if ($output) { Write-BackupLog ($output | Out-String) }
        throw "pg_basebackup exit=$rc"
    }

    foreach ($name in @('base.tar.gz', 'pg_wal.tar.gz', 'backup_manifest')) {
        $path = Join-Path $backupDir $name
        if (-not (Test-Path -LiteralPath $path)) { throw "missing $name" }
        if ((Get-Item -LiteralPath $path).Length -le 0) { throw "empty $name" }
    }

    $totalMB = [math]::Round(((Get-ChildItem -LiteralPath $backupDir -File | Measure-Object Length -Sum).Sum / 1MB), 1)
    Write-BackupLog "OK dir=$backupDir totalMB=$totalMB"

    # 只删除本脚本命名空间里超期的备份，不碰用户其他文件
    Get-ChildItem -LiteralPath $backupRoot -Directory -Filter 'ihui-base-*' |
        Sort-Object Name -Descending |
        Select-Object -Skip $keepCount |
        ForEach-Object {
            Remove-Item -LiteralPath $_.FullName -Recurse -Force
            Write-BackupLog "PRUNE $($_.Name)"
        }

    exit 0
}
catch {
    $msg = $_.Exception.Message
    Write-BackupLog "FAIL dir=$backupDir error=$msg"
    if (Test-Path -LiteralPath $backupDir) {
        Remove-Item -LiteralPath $backupDir -Recurse -Force -ErrorAction SilentlyContinue
    }
    exit 1
}
finally {
    Remove-Item Env:PGPASSFILE -ErrorAction SilentlyContinue
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
