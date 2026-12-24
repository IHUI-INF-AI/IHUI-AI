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
# 同时把 cloudflared、本守护自身以及监听核心端口(443/1443/8443/8801/8802/8803/8842/8843/8851/8852)的
# 在线服务进程全部提到 High 优先级，避免并发构建(构建进程同样 High)与多会话满载时被饿死导致 502/断连。
# 另外每轮经 127.0.0.1:443 探一次入口转发器端到端健康（/api/health，Host: api.aizhs.top）：
# 连续 3 次异常先直连主源 1443 与备源 8443 分辨——主源健康而 443 不通 => 重启 IHUI-EDGE-FRONT；
# 主源端口在监听但 HTTPS 无响应(假死)且备源健康 => 重启 IHUI-LOCAL-EDGE；主源未监听且备源健康但 443 不通
# 说明转发器没切到备源 => 重启 IHUI-EDGE-FRONT；主备源同时异常则不盲目重启（交给 edge-bundle-watch 恢复边缘）。
# 与分钟级深度看门（watch-cloudflared-tunnel.ps1，负责真实公网探针、源站辨别、自动补装任务）互补：
# 本脚本只做本机 metrics 快速存活、443 入口链路健康、WEB/API 路由、AI 服务(8803)与蓝绿活跃色存活自愈
# （活跃色异常且备色健康时原子切流到备色并恢复旧色待命，避免重启活跃色造成中断），不探测公网、不自动补装任务。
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
  # 经 443 入口转发器的端到端健康探针及主/备源直连探针（用于区分转发器假死与后端不可用）
  [string]$EdgeProbeUrl = 'https://127.0.0.1/api/health',
  [string]$EdgeProbeHost = 'api.aizhs.top',
  [string]$EdgeLocalProbeUrl = 'https://127.0.0.1:1443/api/health',
  [string]$EdgeBackupProbeUrl = 'https://192.168.1.37:8443/api/health',
  [string]$EdgeBackupProbeHost = 'fast.aizhs.top',
  [string]$EdgeServiceName = 'IHUI-EDGE-FRONT',
  [string]$EdgeLocalServiceName = 'IHUI-LOCAL-EDGE',
  [int]$EdgeFailThreshold = 3,
  [int]$EdgeCooldownSec = 180,
  [int]$EdgeRestartWaitSec = 20,
  # 核心路由存活探针（路由自身 /__bg/status 不依赖后端，只判断路由进程是否僵死）
  [string]$WebRouterStatusUrl = 'http://127.0.0.1:8801/__bg/status',
  [string]$ApiRouterStatusUrl = 'http://127.0.0.1:8802/__bg/status',
  [string]$WebRouterServiceName = 'IHUI-WEB-ROUTER',
  [string]$ApiRouterServiceName = 'IHUI-API-ROUTER',
  [int]$RouterFailThreshold = 3,
  [int]$RouterCooldownSec = 180,
  [int]$RouterRestartWaitSec = 20,
  # AI 服务存活探针（8803 单实例，无蓝绿；进程僵死或端口无响应时重启服务）
  [string]$AiHealthUrl = 'http://127.0.0.1:8803/health',
  [string]$AiServiceName = 'IHUI-AI-SERVICE',
  # AI 服务进程刚重启(部署换码)时启动可能超过 RouterFailThreshold×IntervalSec，宽限期内不抢着重启，交由包装器看门狗接管
  [int]$AiStartupGraceSec = 180,
  # 8803 常驻入口转发器；它若意外退出(端口无监听)应重启转发器而不是重启后端
  [string]$AiFrontServiceName = 'IHUI-AI-FRONT',
  # Web/API 蓝绿活跃色自愈：活跃色异常且备色健康时原子切流到备色(不再重启活跃色造成中断)，双色皆挂时立即同时拉起双色并择活者切流
  [string]$WebBluegreenStatePath = 'C:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json',
  [string]$ApiBluegreenStatePath = 'C:\DevEnv\ihui-prod\deploy\run\api-bluegreen.json',
  # 用零依赖静态存活出口 /health（apps/web/app/health/route.ts），不用首页 SSR；首页在构建占满 CPU 时可能慢到数秒，会误报假死
  [string]$WebHealthPath = '/health',
  [string]$ApiHealthPath = '/api/health',
  [int]$BackendFailThreshold = 3,
  [int]$BackendCooldownSec = 180,
  [int]$BackendRestartWaitSec = 20,
  [switch]$SkipEdgeReachCheck,
  [switch]$SkipEdgeProbe,
  [switch]$SelfTest,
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

function Get-CurlHttpCode([string[]]$CurlArgs, [int]$MaxSec) {
  $out = & 'C:\Windows\System32\curl.exe' -sS -k --noproxy '*' -m $MaxSec -o NUL -w '%{http_code}' @CurlArgs 2>$null
  $t = ([string]$out).Trim()
  if ($t -match '^\d{3}$') { return $t }
  return '000'
}

# 单次瞬时超时（并发构建/GC 抖动时实测出现过 1 次 000 随即恢复）不算故障：
# 首次非 200 立即复测一次，复测 200 直接按健康处理，只有连续两次失败才计入异常次数，
# 避免看门在部署高负载窗口误重启健康服务反而造成中断。
function Get-CurlHttpCodeConfirmed([string[]]$CurlArgs, [int]$MaxSec) {
  $first = Get-CurlHttpCode $CurlArgs $MaxSec
  if ($first -eq '200') { return $first }
  $second = Get-CurlHttpCode $CurlArgs $MaxSec
  if ($second -eq '200') { return $second }
  return $first
}

function Test-LocalPortOpen([int]$Port) {
  $c = $null
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $t = $c.ConnectAsync('127.0.0.1', $Port)
    if ($t.Wait(800) -and $c.Connected) { return $true }
  } catch {} finally { if ($c) { $c.Dispose() } }
  return $false
}

function Test-ServiceTransitioning([string]$Name) {
  try {
    $status = [string](Get-Service -Name $Name -ErrorAction Stop).Status
    return ($status -in @('StartPending', 'StopPending', 'Paused'))
  } catch { return $false }
}

function Test-ScheduledTaskNotRunning([string]$Name) {
  try {
    $state = [string](Get-ScheduledTask -TaskName $Name -ErrorAction Stop).State
    return ($state -notin @('Running', 'Queued', 'Unknown'))
  } catch { return $false }
}

function Invoke-EdgeFrontWatch([int64]$nowTs) {
  if ($SkipEdgeProbe) { return $false }
  $key = '__edge__'
  $st = $states[$key]
  $fail = if ($st) { [int]$st.fs } else { 0 }
  $lastRestart = if ($st) { [int64]$st.rt } else { [int64]0 }
  $noted = if ($st) { [bool]$st.el } else { $false }
  $code = Get-CurlHttpCodeConfirmed @('-H', ('Host: ' + $EdgeProbeHost), $EdgeProbeUrl) 3
  if ($code -eq '200') {
    if ($fail -gt 0 -or $noted) {
      Write-GuardLog ("入口转发器 443 链路已恢复 health=200（此前连续异常 " + $fail + " 次）")
      $states[$key] = @{ fs = 0; rt = $lastRestart; el = $false }
      return $true
    }
    return $false
  }
  $streak = $fail + 1
  $edgePort = ([uri]$EdgeProbeUrl).Port
  $edgePortMissing = $false
  if (($edgePort -gt 0) -and (-not (Test-ServiceTransitioning $EdgeServiceName))) {
    try { $edgePortMissing = (-not (Test-LocalPortOpen $edgePort)) } catch { $edgePortMissing = $false }
  }
  if ($edgePortMissing) {
    Write-GuardLog ("入口转发器 443 端口无监听，跳过观察阈值直接处理")
    $streak = $EdgeFailThreshold
  }
  if ($streak -lt $EdgeFailThreshold) {
    if ($fail -eq 0) { Write-GuardLog ("入口转发器 443 链路 health=" + $code + " 连续异常 1/" + $EdgeFailThreshold + "，观察中") }
    $states[$key] = @{ fs = $streak; rt = $lastRestart; el = $false }
    return $true
  }
  if (($nowTs - $lastRestart) -lt $EdgeCooldownSec) {
    if ($fail -lt $EdgeFailThreshold) {
      Write-GuardLog ("入口转发器 443 链路 health=" + $code + " 仍异常，重启冷却中(" + ($nowTs - $lastRestart) + "s < " + $EdgeCooldownSec + "s)，跳过")
    }
    $states[$key] = @{ fs = $EdgeFailThreshold; rt = $lastRestart; el = $noted }
    return $true
  }
  $localCode = Get-CurlHttpCodeConfirmed @('-H', ('Host: ' + $EdgeProbeHost), $EdgeLocalProbeUrl) 2
  $backupCode = Get-CurlHttpCodeConfirmed @('-H', ('Host: ' + $EdgeBackupProbeHost), $EdgeBackupProbeUrl) 2
  if (($localCode -ne '200') -and ($backupCode -ne '200')) {
    if (-not $noted) {
      Write-GuardLog ("入口 443 链路 health=" + $code + " 异常，主源1443=" + $localCode + "、备源8443=" + $backupCode + " 也异常，判定非入口转发器问题，跳过重启")
    }
    $states[$key] = @{ fs = $EdgeFailThreshold; rt = $lastRestart; el = $true }
    return $true
  }
  $targetSvc = $EdgeServiceName
  $targetProbeUrl = $EdgeProbeUrl
  $targetProbeHost = $EdgeProbeHost
  $reason = ''
  if ($localCode -eq '200') {
    $reason = '主源1443健康、备源8443=' + $backupCode + '，但443入口链路仍异常，判定入口转发器假死'
  } elseif ($backupCode -eq '200') {
    if (Test-LocalPortOpen 1443) {
      # 端口在监听(TCP 握手成功)但 HTTPS 探针不通 => 主源进程假死；重启主源而不是转发器
      $targetSvc = $EdgeLocalServiceName
      $targetProbeUrl = $EdgeLocalProbeUrl
      $targetProbeHost = $EdgeProbeHost
      $reason = '主源1443端口仍在监听但HTTP无响应(疑似主源假死)、备源8443健康'
    } else {
      $reason = '主源1443未监听(重启/退出中)、备源8443健康，但443入口链路未切到备源，判定入口转发器假死'
    }
  }
  Write-GuardLog ("入口转发器 443 链路 health=" + $code + " 连续 " + $streak + " 次异常（主源1443=" + $localCode + "、备源8443=" + $backupCode + "）：" + $reason + " -> 重启服务 " + $targetSvc)
  try { Restart-Service -Name $targetSvc -Force -ErrorAction Stop | Out-Null } catch { Write-GuardLog ("重启服务 " + $targetSvc + " 失败: " + $_.Exception.Message) }
  $ok = $false
  $final = $code
  $deadline = (Get-Date).AddSeconds($EdgeRestartWaitSec)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 2
    $final = Get-CurlHttpCode @('-H', ('Host: ' + $targetProbeHost), $targetProbeUrl) 3
    if ($final -eq '200') { $ok = $true; break }
  }
  if ($ok) { Write-GuardLog ("服务 " + $targetSvc + " 重启后探针已恢复 200") } else { Write-GuardLog ("服务 " + $targetSvc + " 重启后探针仍未恢复 health=" + $final) }
  $states[$key] = @{ fs = 0; rt = $nowTs; el = $false }
  return $true
}

function Invoke-RouterWatch([string]$key, [string]$label, [string]$probeUrl, [string]$serviceName, [int64]$nowTs) {
  $st = $states[$key]
  $fail = if ($st) { [int]$st.fs } else { 0 }
  $lastRestart = if ($st) { [int64]$st.rt } else { [int64]0 }
  $code = Get-CurlHttpCodeConfirmed @('-H', 'Host: 127.0.0.1', $probeUrl) 3
  if ($code -eq '200') {
    if ($fail -gt 0) {
      Write-GuardLog ($label + " 状态探针已恢复 health=200（此前连续异常 " + $fail + " 次）")
      $states[$key] = @{ fs = 0; rt = $lastRestart; el = $false }
      return $true
    }
    return $false
  }
  $streak = $fail + 1
  $aiFrontMissing = $false
  if ($serviceName -eq $AiServiceName -and $AiFrontServiceName) {
    try {
      $aiPort = ([uri]$AiHealthUrl).Port
      $aiListeners = @([System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | Where-Object { $_.Port -eq $aiPort })
      $aiFrontMissing = (($aiListeners.Count -eq 0) -and (-not (Test-ServiceTransitioning $AiFrontServiceName)))
    } catch { $aiFrontMissing = $false }
  }
  if ($aiFrontMissing) {
    Write-GuardLog ($label + " 端口无监听(AI 入口转发器可能已退出) 跳过观察阈值直接处理")
    $streak = $RouterFailThreshold
  }
  $servicePortMissing = $false
  if ($serviceName -ne $AiServiceName) {
    try {
      $servicePort = ([uri]$probeUrl).Port
      if (($servicePort -gt 0) -and (-not (Test-LocalPortOpen $servicePort)) -and (-not (Test-ServiceTransitioning $serviceName))) {
        $servicePortMissing = $true
      }
    } catch { $servicePortMissing = $false }
  }
  if ($servicePortMissing) {
    Write-GuardLog ($label + " 端口无监听，跳过观察阈值直接处理")
    $streak = $RouterFailThreshold
  }
  if ($streak -lt $RouterFailThreshold) {
    if ($fail -eq 0) { Write-GuardLog ($label + " 状态探针 health=" + $code + " 连续异常 1/" + $RouterFailThreshold + "，观察中") }
    $states[$key] = @{ fs = $streak; rt = $lastRestart; el = $false }
    return $true
  }
  if (($nowTs - $lastRestart) -lt $RouterCooldownSec) {
    $states[$key] = @{ fs = $RouterFailThreshold; rt = $lastRestart; el = $false }
    return $true
  }
  if ($serviceName -eq $AiServiceName -and $AiStartupGraceSec -gt 0 -and (-not $aiFrontMissing)) {
    $inStartupGrace = $false
    try {
      $wmiSvc = Get-CimInstance Win32_Service -Filter "Name='$serviceName'" -ErrorAction Stop
      $svcPid = [int]$wmiSvc.ProcessId
      if ($svcPid -gt 0) {
        $svcProc = Get-Process -Id $svcPid -ErrorAction Stop
        $svcAge = ((Get-Date) - $svcProc.StartTime).TotalSeconds
        if ($svcAge -lt $AiStartupGraceSec) {
          $inStartupGrace = $true
          Write-GuardLog ($label + " 服务进程仅启动 " + [int]$svcAge + "s(≤" + $AiStartupGraceSec + "s 启动宽限),暂不重启,交由包装器看门狗接管")
          $states[$key] = @{ fs = ($RouterFailThreshold - 1); rt = $lastRestart; el = $false }
        }
      }
    } catch {}
    if ($inStartupGrace) { return $true }
  }
  if ($serviceName -eq $AiServiceName -and $AiFrontServiceName) {
    $frontProbeOk = $false
    $frontAlive = $true
    try {
      $aiPort = ([uri]$AiHealthUrl).Port
      $frontListeners = @([System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners() | Where-Object { $_.Port -eq $aiPort })
      $frontProbeOk = $true
      $frontAlive = ($frontListeners.Count -gt 0)
    } catch {}
    if ($frontProbeOk -and -not $frontAlive) {
      Write-GuardLog ($label + " 端口无监听(AI 入口转发器可能已退出) -> 重启服务 " + $AiFrontServiceName)
      try { Restart-Service -Name $AiFrontServiceName -Force -ErrorAction Stop | Out-Null } catch { Write-GuardLog ("重启服务 " + $AiFrontServiceName + " 失败: " + $_.Exception.Message) }
      $ok = $false
      $final = $code
      $deadline = (Get-Date).AddSeconds($RouterRestartWaitSec)
      while ((Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 2
        $final = Get-CurlHttpCode @('-H', 'Host: 127.0.0.1', $probeUrl) 3
        if ($final -eq '200') { $ok = $true; break }
      }
      if ($ok) { Write-GuardLog ("服务 " + $AiFrontServiceName + " 重启后状态探针已恢复 200") } else { Write-GuardLog ("服务 " + $AiFrontServiceName + " 重启后状态探针仍未恢复 health=" + $final) }
      $states[$key] = @{ fs = 0; rt = $nowTs; el = $false }
      return $true
    }
  }
  Write-GuardLog ($label + " 状态探针 health=" + $code + " 连续 " + $streak + " 次异常 -> 重启服务 " + $serviceName)
  try { Restart-Service -Name $serviceName -Force -ErrorAction Stop | Out-Null } catch { Write-GuardLog ("重启服务 " + $serviceName + " 失败: " + $_.Exception.Message) }
  $ok = $false
  $final = $code
  $deadline = (Get-Date).AddSeconds($RouterRestartWaitSec)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 2
    $final = Get-CurlHttpCode @('-H', 'Host: 127.0.0.1', $probeUrl) 3
    if ($final -eq '200') { $ok = $true; break }
  }
  if ($ok) { Write-GuardLog ("服务 " + $serviceName + " 重启后状态探针已恢复 200") } else { Write-GuardLog ("服务 " + $serviceName + " 重启后状态探针仍未恢复 health=" + $final) }
  $states[$key] = @{ fs = 0; rt = $nowTs; el = $false }
  return $true
}

function Write-BluegreenActiveAtomic([string]$statePath, [string]$expectedActive, [string]$nextActive) {
  $tmp = ''
  try {
    $fresh = Get-Content -LiteralPath $statePath -Raw -ErrorAction Stop | ConvertFrom-Json
    if (-not $fresh) { return $false }
    if ([string]$fresh.active -ne $expectedActive) { return $false }
    if ($nextActive -notin @('blue', 'green')) { return $false }
    $next = [ordered]@{
      active = $nextActive
      blue = [int]$fresh.blue
      green = [int]$fresh.green
      updatedAt = (Get-Date).ToString('yyyy-MM-ddTHH:mm:ss.fffzzz')
    }
    $tmp = $statePath + '.tmp-' + $PID + '-' + (Get-Random)
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($tmp, ($next | ConvertTo-Json -Compress), $enc)
    [System.IO.File]::Move($tmp, $statePath, $true)
    $tmp = ''
    return $true
  } catch {
    Write-GuardLog ("原子写蓝绿状态失败(" + $statePath + "): " + $_.Exception.Message)
    return $false
  } finally {
    if ($tmp) { try { Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue } catch {} }
  }
}

function Get-ActiveColorRecoveryAction([int]$Streak, [int]$Threshold, [string]$OtherCode) {
  if ($Streak -lt $Threshold) { return 'observe' }
  if ($OtherCode -eq '200') { return 'failover' }
  return 'restart-both'
}

function Invoke-ActiveColorWatch([string]$key, [string]$label, [string]$statePath, [string]$healthPath, [string]$servicePrefix, [int64]$nowTs) {
  $st = $states[$key]
  $fail = if ($st) { [int]$st.fs } else { 0 }
  $lastRestart = if ($st) { [int64]$st.rt } else { [int64]0 }
  $state = $null
  try { $state = Get-Content -LiteralPath $statePath -Raw -ErrorAction Stop | ConvertFrom-Json } catch {}
  if (-not $state) { return $false }
  $active = if ($state.active -eq 'green') { 'green' } else { 'blue' }
  $other = if ($active -eq 'blue') { 'green' } else { 'blue' }
  $activePort = [int]$state.$active
  $otherPort = [int]$state.$other
  if ($activePort -lt 1 -or $activePort -gt 65535) { return $false }
  $activeSvc = $servicePrefix + $active.ToUpperInvariant()
  $code = Get-CurlHttpCodeConfirmed @('-H', 'Host: 127.0.0.1', ('http://127.0.0.1:' + $activePort + $healthPath)) 3
  if ($code -eq '200') {
    if ($fail -gt 0) {
      Write-GuardLog ($label + " " + $active + "(" + $activePort + ") 已恢复 health=200（此前连续异常 " + $fail + " 次）")
      $states[$key] = @{ fs = 0; rt = $lastRestart; el = $false }
      return $true
    }
    return $false
  }
  $streak = $fail + 1
  $activePortMissing = $false
  try { $activePortMissing = (-not (Test-LocalPortOpen $activePort)) } catch { $activePortMissing = $false }
  if ($activePortMissing) {
    Write-GuardLog ($label + " " + $active + "(" + $activePort + ") 端口无监听，跳过观察阈值直接处理")
    $streak = $BackendFailThreshold
  }
  if ($streak -lt $BackendFailThreshold) {
    if ($fail -eq 0) { Write-GuardLog ($label + " " + $active + "(" + $activePort + ") 健康探针 health=" + $code + " 连续异常 1/" + $BackendFailThreshold + "，观察中") }
    $states[$key] = @{ fs = $streak; rt = $lastRestart; el = $false }
    return $true
  }
  $otherCode = '000'
  if ($otherPort -gt 0 -and $otherPort -lt 65536) {
    $otherCode = Get-CurlHttpCodeConfirmed @('-H', 'Host: 127.0.0.1', ('http://127.0.0.1:' + $otherPort + $healthPath)) 3
  }
  $otherSvc = $servicePrefix + $other.ToUpperInvariant()
  $action = Get-ActiveColorRecoveryAction $streak $BackendFailThreshold $otherCode
  if ($action -eq 'failover') {
    Write-GuardLog ($label + " " + $active + "(" + $activePort + ") 连续 " + $streak + " 次异常(备色 " + $other + "(" + $otherPort + ")=" + $otherCode + ") -> 原子切流到健康备色（不重启活跃色）")
    if (-not (Write-BluegreenActiveAtomic $statePath $active $other)) {
      Write-GuardLog ($label + " 原子切流跳过：状态文件已被其他流程更新或写入失败，下轮复查")
      $states[$key] = @{ fs = $streak; rt = $lastRestart; el = $false }
      return $true
    }
    Write-GuardLog ($label + " 已切流 active " + $active + " -> " + $other + "（router 1s 内生效）")
    if (-not (Test-ServiceTransitioning $activeSvc)) {
      try {
        $oldStatus = [string](Get-Service -Name $activeSvc -ErrorAction Stop).Status
        if ($oldStatus -eq 'Stopped') {
          Start-Service -Name $activeSvc -ErrorAction Stop
          Write-GuardLog ($label + " 旧活跃色 " + $activeSvc + " 已拉起为待命")
        } elseif ($oldStatus -eq 'Running') {
          Restart-Service -Name $activeSvc -Force -ErrorAction Stop
          Write-GuardLog ($label + " 旧活跃色 " + $activeSvc + " 已重启为待命")
        }
      } catch { Write-GuardLog ($label + " 旧活跃色 " + $activeSvc + " 待命恢复失败: " + $_.Exception.Message) }
    }
    $states[$key] = @{ fs = 0; rt = $nowTs; el = $false }
    return $true
  }
  if (($nowTs - $lastRestart) -lt $BackendCooldownSec) {
    if ($fail -lt $BackendFailThreshold) {
      Write-GuardLog ($label + " 双色均异常，重启冷却中(" + ($nowTs - $lastRestart) + "s < " + $BackendCooldownSec + "s)，跳过")
    }
    $states[$key] = @{ fs = $BackendFailThreshold; rt = $lastRestart; el = $false }
    return $true
  }
  Write-GuardLog ($label + " 双色均异常(" + $active + "(" + $activePort + ")=" + $code + "、备色 " + $other + "(" + $otherPort + ")=" + $otherCode + ") -> 立即重启双色服务 " + $activeSvc + " / " + $otherSvc)
  try { Restart-Service -Name $activeSvc -Force -ErrorAction Stop | Out-Null } catch { Write-GuardLog ("重启服务 " + $activeSvc + " 失败: " + $_.Exception.Message) }
  try { Restart-Service -Name $otherSvc -Force -ErrorAction Stop | Out-Null } catch { Write-GuardLog ("重启服务 " + $otherSvc + " 失败: " + $_.Exception.Message) }
  $recovered = ''
  $final = $code
  $otherFinal = $otherCode
  $deadline = (Get-Date).AddSeconds($BackendRestartWaitSec * 2)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Seconds 2
    $final = Get-CurlHttpCode @('-H', 'Host: 127.0.0.1', ('http://127.0.0.1:' + $activePort + $healthPath)) 3
    if ($final -eq '200') { $recovered = 'active'; break }
    $otherFinal = Get-CurlHttpCode @('-H', 'Host: 127.0.0.1', ('http://127.0.0.1:' + $otherPort + $healthPath)) 3
    if ($otherFinal -eq '200') { $recovered = 'standby'; break }
  }
  if ($recovered -eq 'standby') {
    if (Write-BluegreenActiveAtomic $statePath $active $other) {
      Write-GuardLog ($label + " 双色恢复中仅备色健康 -> 已切流 active " + $active + " -> " + $other)
    } else {
      Write-GuardLog ($label + " 双色恢复仅备色健康，但原子切流失败，等待下轮复查")
    }
  }
  if ($recovered) {
    $recoveredHealth = if ($recovered -eq 'standby') { $otherFinal } else { $final }
    Write-GuardLog ($label + " 双色重启后已恢复健康(" + $recovered + " health=" + $recoveredHealth + ")")
  } else {
    Write-GuardLog ($label + " 双色重启后仍未恢复 active=" + $active + " health=" + $final + " 备色=" + $otherFinal)
  }
  $states[$key] = @{ fs = 0; rt = $nowTs; el = $false }
  return $true
}

$CoreServicePorts = @(443, 1443, 8443, 8801, 8802, 8803, 8842, 8843, 8851, 8852)

function Optimize-ProcessPriority {
  try { $self = Get-Process -Id $PID; if ($self.PriorityClass -ne 'High') { $self.PriorityClass = 'High' } } catch {}
  foreach ($p in (Get-Process -Name 'cloudflared' -ErrorAction SilentlyContinue)) {
    try { if ($p.PriorityClass -ne 'High') { $p.PriorityClass = 'High' } } catch {}
  }
  try {
    $seen = @{}
    $rows = & "$env:SystemRoot\System32\netstat.exe" -ano -p tcp 2>$null
    foreach ($row in $rows) {
      if ($row -match '^\s*TCP\s+\S+:(\d+)\s+\S+\s+LISTENING\s+(\d+)\s*$') {
        $port = [int]$Matches[1]; $procId = [int]$Matches[2]
        if (($CoreServicePorts -contains $port) -and ($procId -gt 4) -and ($procId -ne $PID) -and (-not $seen.ContainsKey($procId))) {
          $seen[$procId] = $true
          try {
            $pr = Get-Process -Id $procId -ErrorAction Stop
            if ($pr.PriorityClass -ne 'High') { $pr.PriorityClass = 'High' }
          } catch {}
        }
      }
    }
  } catch {}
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

if ($SelfTest) {
  $ok = $true
  $tmpDir = Join-Path $env:TEMP ('ihui-fast-guard-selftest-' + [guid]::NewGuid().ToString('N'))
  try {
    New-Item -ItemType Directory -Path $tmpDir -Force | Out-Null
    $st = Join-Path $tmpDir 'web-bluegreen.json'
    $enc = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($st, '{"active":"green","blue":8851,"green":8852,"updatedAt":"2026-12-24T00:00:00.000+08:00"}', $enc)
    if (-not (Write-BluegreenActiveAtomic $st 'green' 'blue')) { $ok = $false; Write-Output 'SELFTEST_FAIL=atomic-return' }
    $j = Get-Content -LiteralPath $st -Raw | ConvertFrom-Json
    $rawSt = Get-Content -LiteralPath $st -Raw
    if ($j.active -ne 'blue' -or [int]$j.blue -ne 8851 -or [int]$j.green -ne 8852 -or ($rawSt -notmatch '"updatedAt":"\d{4}-\d{2}-\d{2}T')) { $ok = $false; Write-Output 'SELFTEST_FAIL=atomic-content' }
    if (Write-BluegreenActiveAtomic $st 'green' 'blue') { $ok = $false; Write-Output 'SELFTEST_FAIL=stale-expectation' }
    if ((Get-ActiveColorRecoveryAction 3 3 '200') -ne 'failover') { $ok = $false; Write-Output 'SELFTEST_FAIL=decision-failover' }
    if ((Get-ActiveColorRecoveryAction 2 3 '200') -ne 'observe') { $ok = $false; Write-Output 'SELFTEST_FAIL=decision-observe' }
    if ((Get-ActiveColorRecoveryAction 3 3 '503') -ne 'restart-both') { $ok = $false; Write-Output 'SELFTEST_FAIL=decision-restart-both' }
    if (-not $ok) { exit 1 }
    Write-Output 'SELFTEST=OK'
    exit 0
  } catch {
    Write-Output ('SELFTEST_ERR=' + $_.Exception.Message)
    exit 1
  } finally {
    Remove-Item -LiteralPath $tmpDir -Recurse -Force -ErrorAction SilentlyContinue
  }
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
      if (-not $r.Ok) {
        $r2 = Get-ConnectorReady $readyUrl
        if ($r2.Ok) { $r = $r2 }
      }
      if ($r.Ok) {
        if ($fail -gt 0 -or $edgeNoted) {
          Write-GuardLog ("连接器 " + $task + " 已恢复 ready=200" + $(if ($r.Rc -ge 0) { " (readyConnections=" + $r.Rc + ")" } else { '' }))
        }
        if ($fail -ne 0 -or $edgeNoted) { $dirty = $true }
        $states[$task] = @{ fs = 0; rt = $lastRestart; el = $false }
        continue
      }
      $streak = $fail + 1
      if (Test-ScheduledTaskNotRunning $task) {
        Write-GuardLog ("连接器 " + $task + " 计划任务未运行且 /ready=" + $r.Code + "，跳过观察阈值立即处理")
        $streak = $FailThreshold
      }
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
    if (Invoke-EdgeFrontWatch $now) { $dirty = $true }
    if (Invoke-RouterWatch '__webrouter__' 'Web 路由(8801)' $WebRouterStatusUrl $WebRouterServiceName $now) { $dirty = $true }
    if (Invoke-RouterWatch '__apirouter__' 'API 路由(8802)' $ApiRouterStatusUrl $ApiRouterServiceName $now) { $dirty = $true }
    if (Invoke-RouterWatch '__aiservice__' 'AI 服务(8803)' $AiHealthUrl $AiServiceName $now) { $dirty = $true }
    if (Invoke-ActiveColorWatch '__webactive__' 'Web 活跃色' $WebBluegreenStatePath $WebHealthPath 'IHUI-WEB-' $now) { $dirty = $true }
    if (Invoke-ActiveColorWatch '__apiactive__' 'API 活跃色' $ApiBluegreenStatePath $ApiHealthPath 'IHUI-API-' $now) { $dirty = $true }
    if ($dirty) { Save-GuardState }
  } catch {
    Write-GuardLog ("fast-guard loop error: " + [string]$_.Exception.Message)
  }
  if ($Once) { break }
  Start-Sleep -Seconds $IntervalSec
}
exit 0
