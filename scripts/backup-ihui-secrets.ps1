# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

﻿#requires -Version 7
# IHUI 密钥备份 —— 计划任务 IHUI-Secrets-Backup 的执行体(每日 03:10)。
# 立因(2026-11-30 掉号事故复盘):11-27 库重建时 CREDENTIALS_ENCRYPTION_KEY 被换,
# 旧库 79 个号的凭证密文**永久解不开** —— 数据备份再多,密钥没备份等于没备份。
# 口径:只把 .env 三件套按时间戳目录轮转落 D:\DevEnv\backups\secrets(保留 30 份);
# 密钥指纹变了就写变更旗标,让人能第一时间发现"密钥被换、旧密文将作废"。
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $PSScriptRoot
# 经 C:\IHUI-AI 锚点(目录联接)调起时,$PSScriptRoot 的盘符是锚点盘而非真仓盘 ——
# 必须解析联接目标拿到物理仓根,否则备份会写到锚点盘(2026-11-30 实测踩到 C 盘)。
try {
  $item = Get-Item $Root
  if ($item.Target) { $Root = $item.Target | Select-Object -First 1 }
} catch { }
$DevEnvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } else { (Split-Path -Qualifier $Root) + '\DevEnv' }
$BackupRoot = Join-Path $DevEnvRoot 'backups\secrets'
if (-not (Test-Path $BackupRoot)) { New-Item -ItemType Directory -Path $BackupRoot -Force | Out-Null }

$files = @('.env', 'apps\api\.env', 'apps\ai-service\.env')
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$dest = Join-Path $BackupRoot "env-$Stamp"
New-Item -ItemType Directory -Path $dest -Force | Out-Null
$copied = 0
foreach ($f in $files) {
  $src = Join-Path $Root $f
  if (Test-Path $src) {
    Copy-Item $src (Join-Path $dest ($f -replace '[\\/]','_'))
    $copied++
  }
}

# ── 密钥指纹变更检测:与最近一份既有备份比 CREDENTIALS_ENCRYPTION_KEY ──
$curKey = $null
$apiEnv = Join-Path $Root 'apps\api\.env'
if (Test-Path $apiEnv) {
  $line = Get-Content $apiEnv -Encoding UTF8 | Where-Object { $_ -match '^CREDENTIALS_ENCRYPTION_KEY=' } | Select-Object -First 1
  if ($line) { $curKey = ($line -replace '^CREDENTIALS_ENCRYPTION_KEY=','').Trim() }
}
if ($curKey) {
  $hash = (Get-FileHash -InputStream ([IO.MemoryStream]::new([Text.Encoding]::UTF8.GetBytes($curKey)))).Hash
  $hashFile = Join-Path $BackupRoot 'key-fingerprint.txt'
  $old = if (Test-Path $hashFile) { (Get-Content $hashFile -TotalCount 1).Trim() } else { $null }
  if ($old -and $old -ne $hash) {
    $flag = Join-Path $BackupRoot 'KEY-ROTATED-FLAG.json'
    @{ at = (Get-Date -Format 'o'); note = 'CREDENTIALS_ENCRYPTION_KEY 指纹变化:旧密文(含号池凭证)将解不开,需确认是否有意轮换' } | ConvertTo-Json | Set-Content $flag -Encoding utf8
    Write-Output "[secrets-backup] ⚠ 检测到密钥轮换,已落旗标: $flag"
  }
  Set-Content -Path $hashFile -Value $hash -Encoding ascii
}

# ── 轮转:保留最近 30 份 env-* 目录 ──
$all = Get-ChildItem $BackupRoot -Directory -Filter 'env-*' | Sort-Object Name -Descending
if ($all.Count -gt 30) { $all | Select-Object -Skip 30 | Remove-Item -Recurse -Force }
Write-Output "[secrets-backup] 已备份 $copied 个 .env → $dest(轮转保留 30 份)"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
