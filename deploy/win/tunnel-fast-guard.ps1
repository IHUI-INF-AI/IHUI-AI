# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 隧道快速看门（常驻循环，计划任务 IHUI-Tunnel-FastGuard 以 SYSTEM 静默运行）
# 背景（2026-12-24）：本机并发构建/多会话高负载时，cloudflared 的 4 条边缘连接会整组掉线或
# 进程僵死但计划任务仍显示运行中；旧的分钟级看门要 2~5 分钟才重启，期间全站 502/530。
# 本守护每 10 秒直读四个连接器的本机 metrics /ready（127.0.0.1:20241~20244），
# 连续 3 次（约 30 秒）不是 200 就重启对应计划任务（主连接器 + B/C/D 三个备用连接器，
# 覆盖 HTTP2/IPv4、QUIC/IPv4、QUIC/IPv6、HTTP2/IPv6 四条独立路径），单个连接器故障不中断整站；
# 重启前先探测 Cloudflare 边缘 7844 是否可达，本机断网时不盲目重启；每个任务冷却 180 秒。
# 同时把 cloudflared 进程与本守护自身提到 AboveNormal 优先级，降低满负载时被构建任务饿死的概率。
# 与分钟级深度看门（watch-cloudflared-tunnel.ps1，负责真实公网探针、源站辨别、自动补装任务）互补：
# 本脚本只做本机 metrics 快速存活与重启，不探测公网、不自动补装任务。
param(
  [int]$IntervalSec = 10,
  [int]$ProbeTimeoutSec = 2,
  [int]$FailThreshold = 3,
  [int]$CooldownSec = 180,
  [int]$RestartWaitSec = 25,
  [string]$LogPath = 'C:\DevEnv\ihui-prod\logs\tunnel-fast-guard.log',
  [string]$StatePath = 'C:\DevEnv\ihui-prod\logs\tunnel-fast-guard.state',
  # 每项: <metrics /ready 地址>|<计划任务名>
  [string[]]$Connectors = @(
    'http://127.0.0.1:20241/ready|IHUI-Cloudflared',
    'http://127.0.0.1:20242/ready|IHUI-Cloudflared-B',
    'http://127.0.0.1:20243/ready|IHUI-Cloudflared-C',
    'http://127.0.0.1:20244/ready|IHUI-Cloudflared-D'
  ),
  [switch]$SkipEdgeReachCheck,
  [switch]$Once
)
$ErrorActionPreference = 'SilentlyContinue'

function Write-GuardLog([string]$m) {
  $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m
  try {
    $dir = Split-Path -Parent $LogPath
    if ($dir -and -not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    Add-Content -LiteralPath $LogPath -Value $line -Encoding UTF8
  } catch {}
}

$script:HttpClient = $null
function Get-ConnectorReady([string]$url) {
  try {
    if (-not $script:HttpClient) {
      $handler = New-Object System.Net.Http.HttpClientHandler
      $handler.UseProxy = $false
      $client = New-Object System.Net.Http.HttpClient($handler)
      $client.Timeout = [TimeSpan]::FromSeconds($ProbeTimeoutSec)
      $script:HttpClient = $client
    }
    $resp = $script:HttpClient.GetAsync($url).GetAwaiter().GetResult()
    $code = [int]$resp.StatusCode
    $body = $resp.Content.ReadAsStringAsync().GetAwaiter().GetResult()
    $resp.Dispose()
    if ($code -ne 200) { return @{ Ok = $false; Code = [string]$code; Rc = -1 } }
    $rc = -1
    try {
      $j = $body | ConvertFrom-Json
      if ($j -and ($j.PSObject.Properties.Name -contains 'readyConnections')) { $rc = [int]$j.readyConnections }
    } catch {}
    $ok = ($rc -lt 0) -or ($rc -ge 1)
    return @{ Ok = $ok; Code = [string]$code; Rc = $rc }
  } catch {
    return @{ Ok = $false; Code = '000'; Rc = -1 }
  }
}

function Test-CloudflareEdgeTcp {
  foreach ($edgeIp in @('198.41.192.7', '2606:4700:a0::5')) {
    $c = $null
    try {
      $c = New-Object System.Net.Sockets.TcpClient
      $t = $c.ConnectAsync($edgeIp, 7844)
      if ($t.Wait(1500) -and $c.Connected) { return $true }
    } catch {} finally { if ($c) { $c.Dispose() } }
  }
  return $false
}

function Optimize-ProcessPriority {
  try {
    $self = Get-Process -Id $PID
    if ($self -and $self.PriorityClass -ne 'AboveNormal') { $self.PriorityClass = 'AboveNormal' }
  } catch {}
  foreach ($p in (Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue)) {
    try { if ($p.PriorityClass -ne 'AboveNormal') { $p.PriorityClass = 'AboveNormal' } } catch {}
  }
}

$states = @{}
if (Test-Path -LiteralPath $StatePath) {
  try {
    $raw = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    if ($raw) {
      foreach ($p in $raw.PSObject.Properties) {
        $states[$p.Name] = @{ fs = [int]$p.Value.fs; rt = [int64]$p.Value.rt; el = [bool]$p.Value.el }
      }
    }
  } catch {}
}
function Save-GuardState {
  try {
    $obj = @{}
    foreach ($k in $states.Keys) { $obj[$k] = @{ fs = [int]$states[$k].fs; rt = [int64]$states[$k].rt; el = [bool]$states[$k].el } }
    ($obj | ConvertTo-Json -Compress -Depth 4) | Set-Content -LiteralPath $StatePath -Encoding UTF8
  } catch {}
}

Optimize-ProcessPriority
Write-GuardLog ("fast-guard started pid=" + $PID + " interval=" + $IntervalSec + "s threshold=" + $FailThreshold + " cooldown=" + $CooldownSec + "s connectors=" + $Connectors.Count)
while ($true) {
  try {
    Optimize-ProcessPriority
    $now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
    $dirty = $false
    foreach ($spec in $Connectors) {
      if (-not $spec) { continue }
      $f = $spec -split '\|'
      if ($f.Count -lt 2 -or -not $f[0] -or -not $f[1]) { continue }
      $readyUrl = $f[0]
      $task = $f[1]
      $st = $states[$task]
      $fail = if ($st) { [int]$st.fs } else { 0 }
      $lastRestart = if ($st) { [int64]$st.rt } else { [int64]0 }
      $edgeNoted = if ($st) { [bool]$st.el } else { $false }
      $r = Get-ConnectorReady $readyUrl
      if ($r.Ok) {
        if ($fail -gt 0 -or $edgeNoted) {
          Write-GuardLog ("连接器 " + $task + " 已恢复 ready=200" + $(if ($r.Rc -ge 0) { " (readyConnections=" + $r.Rc + ")" } else { '' }))
        }
        if ($fail -ne 0 -or $edgeNoted) { $dirty = $true }
        $states[$task] = @{ fs = 0; rt = $lastRestart; el = $false }
        continue
      }
      $streak = $fail + 1
      if ($streak -lt $FailThreshold) {
        if ($fail -eq 0) {
          Write-GuardLog ("连接器 " + $task + " /ready=" + $r.Code + " 连续异常 1/" + $FailThreshold + "，快速看门观察中")
        }
        $states[$task] = @{ fs = $streak; rt = $lastRestart; el = $false }
        $dirty = $true
        continue
      }
      if (($now - $lastRestart) -lt $CooldownSec) {
        if ($fail -lt $FailThreshold) {
          Write-GuardLog ("连接器 " + $task + " /ready=" + $r.Code + " 仍异常，重启冷却中(" + ($now - $lastRestart) + "s < " + $CooldownSec + "s)，跳过")
        }
        $states[$task] = @{ fs = $FailThreshold; rt = $lastRestart; el = $edgeNoted }
        $dirty = $true
        continue
      }
      if ((-not $SkipEdgeReachCheck) -and (-not (Test-CloudflareEdgeTcp))) {
        if (-not $edgeNoted) {
          Write-GuardLog ("连接器 " + $task + " /ready=" + $r.Code + " 异常但 Cloudflare 边缘 7844 不可达(本机外网问题)，跳过重启")
        }
        $states[$task] = @{ fs = $FailThreshold; rt = $lastRestart; el = $true }
        $dirty = $true
        continue
      }
      Write-GuardLog ("连接器 " + $task + " /ready=" + $r.Code + " 连续 " + $streak + " 次(约 " + ($streak * $IntervalSec) + "s)异常 -> 重启计划任务 " + $task)
      & schtasks.exe /End /TN $task 2>$null | Out-Null
      Start-Sleep -Seconds 2
      & schtasks.exe /Run /TN $task 2>$null | Out-Null
      $ok = $false
      $final = $r
      $deadline = (Get-Date).AddSeconds($RestartWaitSec)
      while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 2
        $final = Get-ConnectorReady $readyUrl
        if ($final.Ok) { $ok = $true; break }
      }
      if ($ok) {
        Write-GuardLog ("连接器 " + $task + " 重启后已恢复 ready=200")
      } else {
        Write-GuardLog ("连接器 " + $task + " 重启后仍未就绪 ready=" + $final.Code)
      }
      $states[$task] = @{ fs = 0; rt = $now; el = $false }
      $dirty = $true
      if ($Once) { break }
    }
    if ($dirty) { Save-GuardState }
  } catch {
    Write-GuardLog ("fast-guard loop error: " + [string]$_.Exception.Message)
  }
  if ($Once) { break }
  Start-Sleep -Seconds $IntervalSec
}
exit 0
