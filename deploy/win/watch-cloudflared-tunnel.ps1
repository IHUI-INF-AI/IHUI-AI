# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# R28：Cloudflared 隧道健康看门（每分钟一次，由计划任务 IHUI-Cloudflared-Watch 以 SYSTEM 静默运行）
# 事故背景：2026-12-18 生产机上 cloudflared 进程仍在、日志停在 Registered tunnel connection，
# 但 4 条 TCP 边缘连接全部变成 Bound 假死 → Cloudflare 对动态请求整站回 530 (error code 1033)，
# 旧 IHUI-TUNNEL-WATCH 看的是本机不存在的 nssm 服务，等于没看门。本脚本只做三件事：
#   1) 用真实公网路径探针（默认 https://www.aizhs.top/api/health，不走代理）判定隧道是否可用；
#   2) 失败时先测 Cloudflare 边缘 7844 端口是否可达，排除本机断网，避免无意义重启；
#   3) 冷却 120s 后 schtasks /End + /Run 重启 IHUI-Cloudflared，并复测记录日志。
param(
  [string]$ProbeUrl = 'https://www.aizhs.top/api/health',
  [string]$TaskName = 'IHUI-Cloudflared',
  [int]$TimeoutSec = 8,
  [string]$LogPath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.log',
  [string]$StatePath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.state',
  [int]$CooldownSec = 120
)
$ErrorActionPreference = 'SilentlyContinue'
function Write-WatchLog([string]$m) {
  $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m
  try {
    $dir = Split-Path -Parent $LogPath
    if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Add-Content -LiteralPath $LogPath -Value $line -Encoding UTF8
  } catch {}
}
function Get-ProbeCode([string]$u) {
  $code = & 'C:\Windows\System32\curl.exe' -sS -k --noproxy '*' -m $TimeoutSec -o NUL -w '%{http_code}' $u 2>$null
  if ($null -eq $code) { return '000' }
  $t = ([string]$code).Trim()
  if ($t -match '^\d{3}$') { return $t }
  return '000'
}
function Test-CloudflareEdgeTcp {
  $c = $null
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $t = $c.ConnectAsync('198.41.192.7', 7844)
    if ($t.Wait(3000) -and $c.Connected) { return $true }
    return $false
  } catch { return $false } finally { if ($c) { $c.Dispose() } }
}
function Save-WatchState([int64]$t, [string]$r) {
  try { (@{ t = $t; r = $r } | ConvertTo-Json -Compress) | Set-Content -LiteralPath $StatePath -Encoding UTF8 } catch {}
}
$now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$lastRestart = [int64]0
$lastResult = ''
if (Test-Path $StatePath) {
  try {
    $raw = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    if ($raw) { $lastRestart = [int64]$raw.t; $lastResult = [string]$raw.r }
  } catch {}
}
$code = Get-ProbeCode $ProbeUrl
if ($code -eq '200') {
  if ($lastResult -ne 'ok') { Write-WatchLog ("ok probe=200 url=" + $ProbeUrl) }
  Save-WatchState $lastRestart 'ok'
  exit 0
}
if ($lastResult -ne ('bad:' + $code)) { Write-WatchLog ("probe failed code=" + $code + " url=" + $ProbeUrl) }
if (-not (Test-CloudflareEdgeTcp)) {
  Write-WatchLog ("probe=" + $code + " 但 Cloudflare 边缘 7844 不可达 -> 本机外网异常，跳过重启")
  Save-WatchState $lastRestart ('bad:' + $code)
  exit 0
}
if (($now - $lastRestart) -lt $CooldownSec) {
  Write-WatchLog ("probe=" + $code + " 冷却中(" + ($now - $lastRestart) + "s < " + $CooldownSec + "s)，跳过本轮重启")
  Save-WatchState $lastRestart ('bad:' + $code)
  exit 0
}
Write-WatchLog ("probe=" + $code + " -> 重启计划任务 " + $TaskName)
Save-WatchState $now ('restarting:' + $code)
& schtasks.exe /End /TN $TaskName | Out-Null
Start-Sleep -Seconds 2
& schtasks.exe /Run /TN $TaskName | Out-Null
Start-Sleep -Seconds 12
$code2 = Get-ProbeCode $ProbeUrl
if ($code2 -eq '200') {
  Write-WatchLog '重启后恢复 probe=200'
  Save-WatchState $now 'ok'
} else {
  Write-WatchLog ('重启后仍异常 probe=' + $code2)
  Save-WatchState $now ('bad:' + $code2)
}
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
