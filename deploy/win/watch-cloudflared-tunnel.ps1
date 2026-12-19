# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# R28：Cloudflared 隧道健康看门（每分钟一次，由计划任务 IHUI-Cloudflared-Watch 以 SYSTEM 静默运行）
# 事故背景 1：2026-12-18 生产机上 cloudflared 进程仍在、日志停在 Registered tunnel connection，
# 但 4 条 TCP 边缘连接全部变成 Bound 假死 → Cloudflare 对动态请求整站回 530 (error code 1033)，
# 旧 IHUI-TUNNEL-WATCH 看的是本机不存在的 nssm 服务，等于没看门。
# 事故背景 2：2026-12-19 19:16-19:20 本机 cloudflared 失联约 4 分钟，api.aizhs.top 返回 502/530，
# 但同隧道另一条腿仍在服务，原探针只测 https://www.aizhs.top/api/health 得 200 ⇒ 本机腿已死却未被发现。
# 本脚本只做三件事：
#   1) 同时探公网 api.aizhs.top 与 www.aizhs.top 的 /api/health（不走代理），并探本机 cloudflared metrics /ready；
#   2) 任一探针失败时先测 Cloudflare 边缘 7844 端口是否可达，排除本机断网，避免无意义重启；
#   3) 冷却 120s 后 schtasks /End + /Run 重启 IHUI-Cloudflared，并复测记录日志。
param(
  [string]$ProbeUrl = '',
  [string[]]$ProbeUrls = @('https://api.aizhs.top/api/health', 'https://www.aizhs.top/api/health'),
  [string]$LocalReadyUrl = 'http://127.0.0.1:20241/ready',
  [string]$TaskName = 'IHUI-Cloudflared',
  [int]$TimeoutSec = 8,
  [int]$LocalTimeoutSec = 4,
  [string]$LogPath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.log',
  [string]$StatePath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.state',
  [int]$CooldownSec = 120
)
if ($ProbeUrl) { $ProbeUrls = @($ProbeUrl) }
$ErrorActionPreference = 'SilentlyContinue'
function Write-WatchLog([string]$m) {
  $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m
  try {
    $dir = Split-Path -Parent $LogPath
    if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Add-Content -LiteralPath $LogPath -Value $line -Encoding UTF8
  } catch {}
}
function Get-ProbeCode([string]$u, [int]$MaxSec) {
  $code = & 'C:\Windows\System32\curl.exe' -sS -k --noproxy '*' -m $MaxSec -o NUL -w '%{http_code}' $u 2>$null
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
function Get-TunnelHealth {
  $parts = New-Object System.Collections.Generic.List[string]
  $bad = New-Object System.Collections.Generic.List[string]
  foreach ($u in $ProbeUrls) {
    $c = Get-ProbeCode $u $TimeoutSec
    [void]$parts.Add("$u=$c")
    if ($c -ne '200') { [void]$bad.Add("public:$c") }
  }
  $local = Get-ProbeCode $LocalReadyUrl $LocalTimeoutSec
  [void]$parts.Add("localReady=$local")
  if ($local -ne '200') { [void]$bad.Add("local:$local") }
  $badKey = ($bad -join '+')
  return @{ Healthy = ($badKey -eq ''); Detail = ($parts -join ' '); BadKey = $badKey }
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
$health = Get-TunnelHealth
if ($health.Healthy) {
  if ($lastResult -ne 'ok') { Write-WatchLog ("ok " + $health.Detail) }
  Save-WatchState $lastRestart 'ok'
  exit 0
}
$badState = 'bad:' + $health.BadKey
if ($lastResult -ne $badState) { Write-WatchLog ("probe failed " + $health.Detail) }
if (-not (Test-CloudflareEdgeTcp)) {
  Write-WatchLog ($health.Detail + " 但 Cloudflare 边缘 7844 不可达 -> 本机外网异常，跳过重启")
  Save-WatchState $lastRestart $badState
  exit 0
}
if (($now - $lastRestart) -lt $CooldownSec) {
  Write-WatchLog ($health.Detail + " 冷却中(" + ($now - $lastRestart) + "s < " + $CooldownSec + "s)，跳过本轮重启")
  Save-WatchState $lastRestart $badState
  exit 0
}
Write-WatchLog ($health.Detail + " -> 重启计划任务 " + $TaskName)
Save-WatchState $now ('restarting:' + $health.BadKey)
& schtasks.exe /End /TN $TaskName | Out-Null
Start-Sleep -Seconds 2
& schtasks.exe /Run /TN $TaskName | Out-Null
Start-Sleep -Seconds 12
$health2 = Get-TunnelHealth
if ($health2.Healthy) {
  Write-WatchLog ('重启后恢复 ' + $health2.Detail)
  Save-WatchState $now 'ok'
} else {
  Write-WatchLog ('重启后仍异常 ' + $health2.Detail)
  Save-WatchState $now ('bad:' + $health2.BadKey)
}
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
