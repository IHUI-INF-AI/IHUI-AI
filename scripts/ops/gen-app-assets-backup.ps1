#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 生成式应用资产双云备份：本机私有目录 -> 腾讯云 COS + Cloudflare R2（均为免费额度内）
# 设计：只读生产资产目录，不修改生产文件；rclone sync 保持远端镜像；日志与结果落在 D:\DevEnv\logs。
param(
    [string]$SourceDir = $(if ($env:GEN_APP_ASSET_DIR) { $env:GEN_APP_ASSET_DIR } else { 'D:\DevEnv\ihui-prod\apps\api\.data\gen-app-assets' }),
    [string]$LogDir = 'D:\DevEnv\logs',
    [string]$Rclone = 'D:\DevEnv\tools\rclone\rclone-v1.76.0-windows-amd64\rclone.exe',
    [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$log = Join-Path $LogDir "gen-app-assets-backup-$stamp.log"
$resultPath = Join-Path $LogDir 'gen-app-assets-backup-last.json'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Write-Log([string]$Message) {
    $line = "[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
    [Console]::WriteLine($line)
    Add-Content -LiteralPath $log -Value $line -Encoding utf8
}

function Invoke-RcloneSync {
    param(
        [string]$Name,
        [string]$Remote,
        [string[]]$ExtraArgs
    )
    $args = @('sync', $SourceDir, $Remote, '--transfers', '4', '--checkers', '8', '--retries', '3', '--low-level-retries', '5', '--log-level', 'INFO')
    if ($DryRun) { $args += '--dry-run' }
    $args += $ExtraArgs
    $started = Get-Date
    Write-Log "开始 $Name -> $Remote"
    $output = & $Rclone @args 2>&1
    $code = $LASTEXITCODE
    $output | ForEach-Object { Add-Content -LiteralPath $log -Value $_ -Encoding utf8 }
    $seconds = [math]::Round(((Get-Date) - $started).TotalSeconds, 1)
    Write-Log "完成 $Name exit=$code 用时=${seconds}s"
    return [pscustomobject]@{ name = $Name; remote = $Remote; exit = $code; seconds = $seconds }
}

if (-not (Test-Path -LiteralPath $Rclone)) { throw "rclone 不存在: $Rclone" }
if (-not (Test-Path -LiteralPath $SourceDir)) { throw "资产目录不存在: $SourceDir" }

$fileCount = (Get-ChildItem -LiteralPath $SourceDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object).Count
$totalBytes = (Get-ChildItem -LiteralPath $SourceDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object -Property Length -Sum).Sum
if ($null -eq $totalBytes) { $totalBytes = 0 }

Write-Log "源目录=$SourceDir 文件=$fileCount 字节=$totalBytes dryRun=$($DryRun.IsPresent)"

$results = @()
# COS：腾讯云 COS 走 virtual-host，已验证可直接同步
$results += Invoke-RcloneSync -Name 'tencent-cos' -Remote 'cos:ihui-genapp-assets-1367022840/gen-app-assets' -ExtraArgs @()
# R2：令牌为桶级对象读写，必须跳过桶存在性检查，否则 rclone 会尝试 CreateBucket 并收到 403
$results += Invoke-RcloneSync -Name 'cloudflare-r2' -Remote 'r2:ihui-genapp-assets/gen-app-assets' -ExtraArgs @('--s3-no-check-bucket')

$summary = [pscustomobject]@{
    timestamp = (Get-Date).ToString('o')
    source = $SourceDir
    files = $fileCount
    bytes = [int64]$totalBytes
    dryRun = $DryRun.IsPresent
    targets = $results
    ok = (($results | Where-Object { $_.exit -ne 0 }).Count -eq 0)
}
$summary | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $resultPath -Encoding utf8
Write-Log "结果=$resultPath ok=$($summary.ok)"

# 仅保留 30 天备份日志
Get-ChildItem -LiteralPath $LogDir -Filter 'gen-app-assets-backup-*.log' -File |
    Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-30) } |
    Remove-Item -Force -ErrorAction SilentlyContinue

if (-not $summary.ok) { exit 1 }
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
