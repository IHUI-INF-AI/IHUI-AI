# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# R28：Cloudflared 隧道健康看门（每分钟一次，由计划任务 IHUI-Cloudflared-Watch 以 SYSTEM 静默运行）
# 事故背景 1：2026-12-18 生产机上 cloudflared 进程仍在、日志停在 Registered tunnel connection，
# 但 4 条 TCP 边缘连接全部变成 Bound 假死 → Cloudflare 对动态请求整站回 530 (error code 1033)，
# 旧 IHUI-TUNNEL-WATCH 看的是本机不存在的 nssm 服务，等于没看门。
# 事故背景 2：2026-12-19 19:16-19:20 本机 cloudflared 失联约 4 分钟，api.aizhs.top 返回 502/530，
# 但同隧道另一条腿仍在服务，原探针只测 https://www.aizhs.top/api/health 得 200 ⇒ 本机腿已死却未被发现。
# 事故背景 3：2026-12-21 生产机 QUIC 腿抖动时公网两个探针都 200，只有本机 metrics /ready 瞬时 503；
# 旧逻辑单次 503 就重启隧道，一分钟内把正常连接打断成 502 / SSH 握手失败。现改为公网正常时
# localReady 连续两轮失败才重启，既保留本机腿已死兜底，又不再被单次抖动误伤。
# 本脚本只做三件事：
#   1) 同时探公网 api.aizhs.top 与 www.aizhs.top 的 /api/health（不走代理），并探本机 cloudflared metrics /ready；
#   2) 任一探针失败时先测 Cloudflare 边缘 7844 端口是否可达，排除本机断网，避免无意义重启；
#   3) 冷却 120s 后 schtasks /End + /Run 重启 IHUI-Cloudflared，并复测记录日志。
# R28：Cloudflared 隧道健康看门（每分钟一次，由计划任务 IHUI-Cloudflared-Watch 以 SYSTEM 静默运行）
# 事故背景 1：2026-12-18 生产机上 cloudflared 进程仍在、日志停在 Registered tunnel connection，
# 但 4 条 TCP 边缘连接全部变成 Bound 假死 → Cloudflare 对动态请求整站回 530 (error code 1033)，
# 旧 IHUI-TUNNEL-WATCH 看的是本机不存在的 nssm 服务，等于没看门。
# 事故背景 2：2026-12-19 19:16-19:20 本机 cloudflared 失联约 4 分钟，api.aizhs.top 返回 502/530，
# 但同隧道另一条腿仍在服务，原探针只测 https://www.aizhs.top/api/health 得 200 ⇒ 本机腿已死却未被发现。
# 事故背景 3：2026-12-21 生产机 QUIC 腿抖动时公网两个探针都 200，只有本机 metrics /ready 瞬时 503；
# 旧逻辑单次 503 就重启隧道，一分钟内把正常连接打断成 502 / SSH 握手失败。改过一次为连续两轮。
# 事故背景 4（2026-12-23）：两轮仍太短。cloudflared 边缘连接抖动时约 20 秒内会自行重连，/ready 503
# 持续一两轮就被看成死腿；另一次 origin 短时 502（localReady=200，隧道本身正常）也被当成隧道故障
# 直接 /End 杀掉，反复造成 www 502/530 与 SSH 断连。本次收紧重启判据：
#   · 公网 5xx 源站类错误(500/502/503/504)且 localReady=200 ⇒ 只记日志，绝不重启 cloudflared；
#   · 公网全 200 而只有 localReady 异常 ⇒ 连续 LocalFailThreshold(默认 5)轮才重启，给自然重连留足窗口；
#   · 公网探针异常 ⇒ 连续 PublicFailThreshold(默认 2)轮且边缘 7844 可达、冷却 300s 后才重启。
# 本脚本只做三件事：
#   1) 同时探公网 api.aizhs.top 与 www.aizhs.top 的 /api/health（不走代理），并探本机 cloudflared metrics /ready；
#   2) 需重启时先测 Cloudflare 边缘 7844 端口是否可达，排除本机断网，避免无意义重启；
#   3) 冷却 CooldownSec(默认 300s)后 schtasks /End + /Run 重启 IHUI-Cloudflared，并复测记录日志。
param(
  [string]$ProbeUrl = '',
  [string[]]$ProbeUrls = @('https://api.aizhs.top/api/health', 'https://www.aizhs.top/api/health'),
  [string]$LocalReadyUrl = 'http://127.0.0.1:20241/ready',
  [string]$TaskName = 'IHUI-Cloudflared',
  [int]$TimeoutSec = 8,
  [int]$LocalTimeoutSec = 4,
  [string]$LogPath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.log',
  [string]$StatePath = 'C:\DevEnv\ihui-prod\logs\cloudflared-watch.state',
  [int]$CooldownSec = 300,
  [int]$LocalFailThreshold = 5,
  [int]$PublicFailThreshold = 2,
  [int]$RestartWaitSec = 15,
  [switch]$SkipEdgeTcpCheck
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
  $codes = New-Object System.Collections.Generic.List[string]
  foreach ($u in $ProbeUrls) {
    $c = Get-ProbeCode $u $TimeoutSec
    [void]$parts.Add("$u=$c")
    [void]$codes.Add([string]$c)
  }
  $local = Get-ProbeCode $LocalReadyUrl $LocalTimeoutSec
  [void]$parts.Add("localReady=$local")
  $badList = New-Object System.Collections.Generic.List[string]
  $originCodes = @('500', '502', '503', '504')
  $hasPublicBad = $false
  $hasOriginBad = $false
  $hasNonOriginBad = $false
  foreach ($c in $codes) {
    if ($c -eq '200') { continue }
    $hasPublicBad = $true
    [void]$badList.Add("public:$c")
    if ($originCodes -contains $c) { $hasOriginBad = $true } else { $hasNonOriginBad = $true }
  }
  $localBad = ($local -ne '200')
  if ($localBad) { [void]$badList.Add("local:$local") }
  $badKey = ($badList -join '+')
  return @{
    Healthy = ($badKey -eq '')
    Detail = ($parts -join ' ')
    BadKey = $badKey
    PublicBad = $hasPublicBad
    LocalBad = $localBad
    # 公网只是源站 5xx 且 localReady=200：隧道连接正常，重启 cloudflared 只会帮倒忙。
    OriginOnly = ($hasPublicBad -and $hasOriginBad -and (-not $hasNonOriginBad) -and (-not $localBad))
  }
}
function Save-WatchState([int64]$t, [string]$r, [int]$localFailStreak = 0, [int]$publicFailStreak = 0) {
  try {
    (@{ t = $t; r = $r; lf = $localFailStreak; pf = $publicFailStreak } | ConvertTo-Json -Compress) |
      Set-Content -LiteralPath $StatePath -Encoding UTF8
  } catch {}
}
$now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$lastRestart = [int64]0
$lastResult = ''
$lastLocalFail = 0
$lastPublicFail = 0
if (Test-Path $StatePath) {
  try {
    $raw = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    if ($raw) {
      $lastRestart = [int64]$raw.t
      $lastResult = [string]$raw.r
      if ($raw.PSObject.Properties.Name -contains 'lf') { $lastLocalFail = [int]$raw.lf }
      if ($raw.PSObject.Properties.Name -contains 'pf') { $lastPublicFail = [int]$raw.pf }
    }
  } catch {}
}
$health = Get-TunnelHealth
if ($health.Healthy) {
  if ($lastResult -ne 'ok') { Write-WatchLog ("ok " + $health.Detail) }
  Save-WatchState $lastRestart 'ok' 0 0
  exit 0
}
if ($health.OriginOnly) {
  if ($lastResult -ne 'origin') {
    Write-WatchLog ("公网源站 5xx 但隧道 localReady=200，判定源站抖动不重启 -> " + $health.Detail)
  }
  Save-WatchState $lastRestart 'origin' 0 0
  exit 0
}
$localOnly = (-not $health.PublicBad) -and $health.LocalBad
$localFailStreak = if ($localOnly) { $lastLocalFail + 1 } else { 0 }
$publicFailStreak = if ($health.PublicBad) { $lastPublicFail + 1 } else { 0 }
if ($localOnly -and $localFailStreak -lt $LocalFailThreshold) {
  if ($lastResult -ne 'localbad') {
    Write-WatchLog ("localReady 连续异常 $localFailStreak/$LocalFailThreshold 但公网正常，观察不重启 " + $health.Detail)
  }
  Save-WatchState $lastRestart 'localbad' $localFailStreak 0
  exit 0
}
if ((-not $localOnly) -and $health.PublicBad -and $publicFailStreak -lt $PublicFailThreshold) {
  if ($lastResult -ne 'publicbad') {
    Write-WatchLog ("公网探针连续异常 $publicFailStreak/$PublicFailThreshold，观察不重启 " + $health.Detail)
  }
  Save-WatchState $lastRestart 'publicbad' 0 $publicFailStreak
  exit 0
}
$badState = 'bad:' + $health.BadKey
if ($lastResult -ne $badState) { Write-WatchLog ("probe failed " + $health.Detail) }
if ((-not $SkipEdgeTcpCheck) -and (-not (Test-CloudflareEdgeTcp))) {
  Write-WatchLog ($health.Detail + " 但 Cloudflare 边缘 7844 不可达 -> 本机外网异常，跳过重启")
  Save-WatchState $lastRestart $badState $localFailStreak $publicFailStreak
  exit 0
}
if (($now - $lastRestart) -lt $CooldownSec) {
  Write-WatchLog ($health.Detail + " 冷却中(" + ($now - $lastRestart) + "s < " + $CooldownSec + "s)，跳过本轮重启")
  Save-WatchState $lastRestart $badState $localFailStreak $publicFailStreak
  exit 0
}
Write-WatchLog ($health.Detail + " -> 重启计划任务 " + $TaskName)
Save-WatchState $now ('restarting:' + $health.BadKey) 0 0
& schtasks.exe /End /TN $TaskName | Out-Null
Start-Sleep -Seconds 2
& schtasks.exe /Run /TN $TaskName | Out-Null
Start-Sleep -Seconds $RestartWaitSec
$health2 = Get-TunnelHealth
if ($health2.Healthy -or $health2.OriginOnly) {
  Write-WatchLog ('重启后恢复 ' + $health2.Detail)
  Save-WatchState $now 'ok' 0 0
} else {
  Write-WatchLog ('重启后仍异常 ' + $health2.Detail)
  Save-WatchState $now ('bad:' + $health2.BadKey) 0 0
}
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
