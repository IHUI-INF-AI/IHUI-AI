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
# 旧逻辑单次 503 就重启隧道，一分钟内把正常连接打断成 502 / SSH 握手失败。改过一次为连续两轮。
# 事故背景 4（2026-12-23）：两轮仍太短。cloudflared 边缘连接抖动时约 20 秒内会自行重连，/ready 503
# 持续一两轮就被看成死腿；另一次 origin 短时 502（localReady=200，隧道本身正常）也被当成隧道故障
# 直接 /End 杀掉，反复造成 www 502/530 与 SSH 断连。本次收紧重启判据：
#   · 公网 5xx 源站类错误(500/502/503/504)且 localReady=200 ⇒ 只记日志，绝不重启 cloudflared；
#   · 公网全 200 而只有 localReady 异常 ⇒ 连续 LocalFailThreshold(默认 5)轮才重启，给自然重连留足窗口；
#   · 公网探针异常 ⇒ 连续 PublicFailThreshold(默认 2)轮且边缘 7844 可达、冷却 300s 后才重启。
# 事故背景 5（2026-12-24，两个根本问题一起修）：
#   ① 本机 hosts 把 *.aizhs.top 指向 127.0.0.1，旧「公网探针」其实一直打到本机边缘，隧道整组掉线、
#      readyConnections=0 时探针仍报 200，看门对隧道状态完全失明。现改用外部 DNS(1.1.1.1/223.5.5.5/8.8.8.8)
#      解析真实 Cloudflare 边缘 IP，再 curl --resolve 强制走公网边缘；另加本机源站直连探针(127.0.0.1:443+Host)
#      区分「源站挂了」与「隧道挂了」。
#   ② 单个 cloudflared 进程的 4 条边缘连接会整组掉线（近 24h 116 次断连突发，主连接器曾僵死约 6 分钟不自恢复）。
#      现同时看护同隧道的备用连接器，覆盖「协议(TCP/HTTP2 × UDP/QUIC) × IP 版本(IPv4/IPv6)」四条独立公网路径：
#      IHUI-Cloudflared(主, http2/IPv4)、IHUI-Cloudflared-B(quic/IPv4)、IHUI-Cloudflared-C(quic/IPv6)、
#      IHUI-Cloudflared-D(http2/IPv6)，见 install-cloudflared-replica.ps1。主连接器僵死时备用连接器照常服务，公网不中断；
#      任一连接器自身 /ready 连续 ReplicaFailThreshold(默认 3) 轮异常才重启，任务不存在时自动补装。
#      备用连接器在线时主连接器 localReady 连续 2 轮异常即重启（重启主连接器不影响在线的备用连接器）。
# 本脚本只做三件事：
#   1) 探真实公网(经 Cloudflare 边缘 IP) api/www 的 /api/health、本机源站直连、各连接器 metrics /ready；
#   2) 需重启时先测 Cloudflare 边缘 7844 端口是否可达，排除本机断网，避免无意义重启；
#   3) 冷却 CooldownSec(默认 300s)后 schtasks /End + /Run 重启对应连接器任务，并复测记录日志。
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
  [int]$ReplicaFailThreshold = 3,
  # 每项: <metrics /ready 地址>|<任务名>|<协议 quic|http2>|<自动补装时的 edge-ip-version，可空>
  [string[]]$ReplicaSpecs = @(
    'http://127.0.0.1:20242/ready|IHUI-Cloudflared-B|quic|',
    'http://127.0.0.1:20243/ready|IHUI-Cloudflared-C|quic|6',
    'http://127.0.0.1:20244/ready|IHUI-Cloudflared-D|http2|6'
  ),
  [string]$OriginProbeUrl = 'https://127.0.0.1/api/health',
  [string]$OriginProbeHost = 'api.aizhs.top',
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
function Get-CurlCode([string[]]$CurlArgs, [int]$MaxSec) {
  $out = & 'C:\Windows\System32\curl.exe' -sS -k --noproxy '*' -m $MaxSec -o NUL -w '%{http_code}' @CurlArgs 2>$null
  if ($null -eq $out) { return '000' }
  $t = ([string]$out).Trim()
  if ($t -match '^\d{3}$') { return $t }
  return '000'
}
function Get-ProbeCode([string]$u, [int]$MaxSec) {
  return Get-CurlCode @($u) $MaxSec
}
function Resolve-PublicIps([string]$hostName) {
  $ips = New-Object System.Collections.Generic.List[string]
  # 2027-01-02(根治看门误重启): 本机 TUN/NetAccel 会劫持 UDP/53 —— 实测 Resolve-DnsName
  # -Server 1.1.1.1 返回 hosts 里的 127.0.0.1(被下面过滤成空)→ 公网探针整轮 dns-fail →
  # 看门把健康隧道当故障每 300s 重启一次(每次中断都让公网 502，桌面端更新检查正好撞上)。
  # 优先走 DNS-over-HTTPS(HTTPS 不被 53 劫持)；DoH 也拿不到再退回原 UDP 解析。
  foreach ($doh in @('https://1.1.1.1/dns-query', 'https://dns.alidns.com/resolve')) {
    foreach ($qt in @('A', 'AAAA')) {
      try {
        $raw = & 'C:\Windows\System32\curl.exe' -sS -m 6 -H 'accept: application/dns-json' ($doh + '?name=' + $hostName + '&type=' + $qt) 2>$null
        if (-not $raw) { continue }
        $j = (($raw | ForEach-Object { [string]$_ }) -join '') | ConvertFrom-Json -ErrorAction Stop
        foreach ($ans in @($j.Answer)) {
          if ($ans -and $ans.data -and (($ans.type -eq 1) -or ($ans.type -eq 28))) { [void]$ips.Add([string]$ans.data) }
        }
      } catch {}
    }
    $clean = @($ips | Where-Object { $_ -and $_ -ne '127.0.0.1' -and $_ -ne '::1' } | Select-Object -Unique -First 4)
    if ($clean.Count -gt 0) { return $clean }
    $ips.Clear()
  }
  foreach ($srv in @('1.1.1.1', '223.5.5.5', '8.8.8.8')) {
    try {
      $rows = Resolve-DnsName -Name $hostName -Type A -Server $srv -DnsOnly -ErrorAction Stop 2>$null
      foreach ($r in ($rows | Where-Object { $_.QueryType -eq 'A' -and $_.IPAddress })) { [void]$ips.Add([string]$r.IPAddress) }
    } catch {}
    try {
      $rows = Resolve-DnsName -Name $hostName -Type AAAA -Server $srv -DnsOnly -ErrorAction Stop 2>$null
      foreach ($r in ($rows | Where-Object { $_.QueryType -eq 'AAAA' -and $_.IPAddress })) { [void]$ips.Add([string]$r.IPAddress) }
    } catch {}
    if ($ips.Count -gt 0) { break }
  }
  return @($ips | Where-Object { $_ -and $_ -ne '127.0.0.1' -and $_ -ne '::1' } | Select-Object -Unique -First 4)
}
# 本机 hosts 把 *.aizhs.top 指向 127.0.0.1（本机直连边缘）。直接 curl 公网域名只会打到本机边缘，
# 永远看不到 Cloudflare 隧道真实状态（2026-12-24 发现：隧道整组掉线、readyConnections=0 时旧探针仍报 200）。
# 公网探针必须用外部 DNS 解析真实 Cloudflare 边缘 IP，再 --resolve 强制走公网边缘；
# IPv4 与 IPv6 地址都试，任一边缘地址回 200 即算公网可用（跨境 IPv4 抖动时 IPv6 路径仍可承载）。
function Get-PublicProbeCode([string]$u, [int]$MaxSec) {
  try {
    $uri = [uri]$u
    $hostName = $uri.Host
    $port = if ($uri.Port -gt 0) { $uri.Port } else { 443 }
    $ips = @(Resolve-PublicIps $hostName)
    if ($ips.Count -eq 0) { return @{ code = '000'; note = 'dns-fail' } }
    $firstBad = $null
    foreach ($ip in $ips) {
      $isV6 = ([string]$ip) -match ':'
      $resolveTo = if ($isV6) { '[' + $ip + ']' } else { [string]$ip }
      $curlArgs = @()
      if ($isV6) { $curlArgs += '-6' }
      $curlArgs += @('--resolve', ('{0}:{1}:{2}' -f $hostName, $port, $resolveTo), $u)
      $code = Get-CurlCode $curlArgs $MaxSec
      if ($code -eq '200') { return @{ code = '200'; note = $ip } }
      if (-not $firstBad) { $firstBad = @{ code = $code; note = $ip } }
    }
    return $firstBad
  } catch {
    return @{ code = '000'; note = 'bad-url' }
  }
}
function Test-CloudflareEdgeTcp {
  foreach ($edgeIp in @('198.41.192.7', '2606:4700:a0::5')) {
    $c = $null
    try {
      $c = New-Object System.Net.Sockets.TcpClient
      $t = $c.ConnectAsync($edgeIp, 7844)
      if ($t.Wait(3000) -and $c.Connected) { return $true }
    } catch {} finally { if ($c) { $c.Dispose() } }
  }
  return $false
}
function Get-TunnelHealth {
  $parts = New-Object System.Collections.Generic.List[string]
  $codes = New-Object System.Collections.Generic.List[string]
  $dnsFailCount = 0
  foreach ($u in $ProbeUrls) {
    $r = Get-PublicProbeCode $u $TimeoutSec
    $c = [string]$r.code
    [void]$parts.Add("$u=$c@$($r.note)")
    [void]$codes.Add([string]$c)
    if ([string]$r.note -eq 'dns-fail') { $dnsFailCount++ }
  }
  $local = Get-ProbeCode $LocalReadyUrl $LocalTimeoutSec
  [void]$parts.Add("localReady=$local")
  # 本机源站直连探针（127.0.0.1:443 带 Host 头，不经 Cloudflare）：区分「源站挂了」与「隧道挂了」。
  $origin = 'skipped'
  if ($OriginProbeUrl) {
    $origin = Get-CurlCode @('-H', ('Host: ' + $OriginProbeHost), $OriginProbeUrl) $LocalTimeoutSec
    [void]$parts.Add("localOrigin=$origin")
  }
  $originBad = ($origin -ne 'skipped') -and ($origin -ne '200')
  $badList = New-Object System.Collections.Generic.List[string]
  $originCodes = @('500', '502', '503', '504')
  $hasPublicBad = $false
  $hasOriginBad = $false
  $hasNonOriginBad = $false
  $publicOkCount = 0
  foreach ($c in $codes) {
    if ($c -eq '200') { $publicOkCount++; continue }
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
    OriginBad = $originBad
    # 同一隧道承载多个域名时，单个域名探到 000 而其他域名 200：属于边缘/探针局部波动，
    # 不能据此重启主连接器（重启会造成不必要的连接重建窗口）。
    PartialPublic = ($hasPublicBad -and ($publicOkCount -gt 0))
    # 公网异常且本机源站直连也异常 -> 源站问题，重启 cloudflared 帮倒忙；
    # 或公网只是源站类 5xx 且本机源站/localReady 正常 -> 源站抖动，也不重启。
    OriginOnly = ($hasPublicBad -and (($originBad) -or ($hasOriginBad -and (-not $hasNonOriginBad) -and (-not $localBad))))
    # 2027-01-02: 探针自己 DNS 解析不出公网 IP(dns-fail)= 取不到输入 = 未判定，不是
    # 「公网挂了」。全部域名都 dns-fail 时不得据此重启隧道(§0.3 没判≠判过)。
    DnsUnjudged = ($dnsFailCount -gt 0 -and $dnsFailCount -eq $codes.Count)
  }
}
function Save-WatchState([int64]$t, [string]$r, [int]$localFailStreak = 0, [int]$publicFailStreak = 0) {
  try {
    $repObj = @{}
    foreach ($k in $replicaStates.Keys) {
      $repObj[$k] = @{ fs = [int]$replicaStates[$k].fs; rt = [int64]$replicaStates[$k].rt }
    }
    (@{ t = $t; r = $r; lf = $localFailStreak; pf = $publicFailStreak; replicas = $repObj } | ConvertTo-Json -Compress -Depth 5) |
      Set-Content -LiteralPath $StatePath -Encoding UTF8
  } catch {}
}
$now = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds()
$lastRestart = [int64]0
$lastResult = ''
$lastLocalFail = 0
$lastPublicFail = 0
$replicaStates = @{}
if (Test-Path $StatePath) {
  try {
    $raw = Get-Content -LiteralPath $StatePath -Raw | ConvertFrom-Json
    if ($raw) {
      $lastRestart = [int64]$raw.t
      $lastResult = [string]$raw.r
      if ($raw.PSObject.Properties.Name -contains 'lf') { $lastLocalFail = [int]$raw.lf }
      if ($raw.PSObject.Properties.Name -contains 'pf') { $lastPublicFail = [int]$raw.pf }
      if ($raw.PSObject.Properties.Name -contains 'replicas' -and $raw.replicas) {
        foreach ($p in $raw.replicas.PSObject.Properties) {
          $replicaStates[$p.Name] = @{ fs = [int]$p.Value.fs; rt = [int64]$p.Value.rt }
        }
      }
    }
  } catch {}
}
# 备用连接器（HA 副本：B 走 quic/IPv4、C 走 quic/IPv6，独立进程/独立连接/独立 metrics，与主连接器 http2/IPv4 共用同一隧道）。
# 它们挂了不影响主连接器，所以不等公网探针，只看自己的 metrics /ready：连续 ReplicaFailThreshold 轮异常才重启，
# 任务不存在时自动按规格调用安装脚本补装；重启某个副本期间其他连接器照常服务，不会造成整站 530。
function Invoke-ReplicaWatch([int64]$nowTs) {
  foreach ($spec in $ReplicaSpecs) {
    if (-not $spec) { continue }
    $f = $spec -split '\|'
    if ($f.Count -lt 2 -or -not $f[0] -or -not $f[1]) { continue }
    $readyUrl = $f[0]
    $repTask = $f[1]
    # 兼容两种规格格式：新 <url>|<task>|<protocol>|<edgeVer>；旧 <url>|<task>|<edgeVer>
    $repProto = 'quic'
    $edgeVer = ''
    if ($f.Count -gt 2 -and @('quic', 'http2') -contains $f[2]) {
      $repProto = $f[2]
      if ($f.Count -gt 3) { $edgeVer = $f[3] }
    } elseif ($f.Count -gt 2) {
      $edgeVer = $f[2]
    }
    $st = $replicaStates[$readyUrl]
    $failStreak = if ($st) { [int]$st.fs } else { 0 }
    $lastRepRestart = if ($st) { [int64]$st.rt } else { [int64]0 }
    $ready = Get-ProbeCode $readyUrl $LocalTimeoutSec
    if ($ready -eq '200') {
      if ($failStreak -gt 0) { Write-WatchLog ("备用连接器 " + $repTask + " 已恢复 ready=200（此前连续异常 " + $failStreak + " 轮）") }
      $replicaStates[$readyUrl] = @{ fs = 0; rt = $lastRepRestart }
      continue
    }
    $null = & schtasks.exe /Query /TN $repTask 2>$null
    if ($LASTEXITCODE -ne 0) {
      Write-WatchLog ("备用连接器任务 " + $repTask + " 不存在，尝试自动补装（ready=" + $ready + "）")
      $installer = Join-Path $PSScriptRoot 'install-cloudflared-replica.ps1'
      if (Test-Path -LiteralPath $installer) {
        $pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
        if (-not (Test-Path -LiteralPath $pwsh)) { $pwsh = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' }
        $u = [uri]$readyUrl
        $port = if ($u.Port -gt 0) { $u.Port } else { 20242 }
        $suffix = ($repTask -split '-')[-1].ToLower()
        $instArgs = @('-TaskName', $repTask, '-MetricsAddr', ('127.0.0.1:' + $port), '-LogPath', ('C:\ProgramData\cloudflared\cloudflared-' + $suffix + '.log'), '-Protocol', $repProto)
        if ($edgeVer) { $instArgs += @('-EdgeIpVersion', $edgeVer) }
        $instOut = & $pwsh -NoProfile -ExecutionPolicy Bypass -File $installer @instArgs 2>&1 | Select-Object -Last 2
        Write-WatchLog ("备用连接器自动补装结果: " + (($instOut | ForEach-Object { [string]$_ }) -join ' | '))
      } else {
        Write-WatchLog ("缺少备用连接器安装脚本 " + $installer)
      }
      $replicaStates[$readyUrl] = @{ fs = 0; rt = $lastRepRestart }
      continue
    }
    $streak = $failStreak + 1
    if ($streak -lt $ReplicaFailThreshold) {
      if ($failStreak -eq 0) { Write-WatchLog ("备用连接器 " + $repTask + " ready=" + $ready + " 连续异常 " + $streak + "/" + $ReplicaFailThreshold + "，观察中（其他连接器不受影响）") }
      $replicaStates[$readyUrl] = @{ fs = $streak; rt = $lastRepRestart }
      continue
    }
    if (($nowTs - $lastRepRestart) -lt $CooldownSec) {
      Write-WatchLog ("备用连接器 " + $repTask + " ready=" + $ready + " 连续 " + $streak + " 轮异常但冷却中(" + ($nowTs - $lastRepRestart) + "s < " + $CooldownSec + "s)，跳过重启")
      $replicaStates[$readyUrl] = @{ fs = 0; rt = $lastRepRestart }
      continue
    }
    Write-WatchLog ("备用连接器 " + $repTask + " ready=" + $ready + " 连续 " + $streak + " 轮异常 -> 重启计划任务 " + $repTask)
    & schtasks.exe /End /TN $repTask | Out-Null
    Start-Sleep -Seconds 2
    & schtasks.exe /Run /TN $repTask | Out-Null
    $ok = $false
    $final = $ready
    $deadline = (Get-Date).AddSeconds(30)
    while ((Get-Date) -lt $deadline) {
      Start-Sleep -Seconds 3
      $final = Get-ProbeCode $readyUrl $LocalTimeoutSec
      if ($final -eq '200') { $ok = $true; break }
    }
    if ($ok) { Write-WatchLog ("备用连接器 " + $repTask + " 重启后已恢复 ready=200") } else { Write-WatchLog ("备用连接器 " + $repTask + " 重启后仍异常 ready=" + $final) }
    $replicaStates[$readyUrl] = @{ fs = 0; rt = $nowTs }
  }
}
function Complete-WatchRun([int64]$mainRestartTs, [string]$result, [int]$localFailStreak, [int]$publicFailStreak) {
  Invoke-ReplicaWatch $now
  Save-WatchState $mainRestartTs $result $localFailStreak $publicFailStreak
  exit 0
}
function Get-AnyReplicaReady() {
  foreach ($spec in $ReplicaSpecs) {
    if (-not $spec) { continue }
    $f = $spec -split '\|'
    if ($f.Count -lt 1 -or -not $f[0]) { continue }
    if ((Get-ProbeCode $f[0] $LocalTimeoutSec) -eq '200') { return $true }
  }
  return $false
}
$health = Get-TunnelHealth
if ($health.DnsUnjudged -and (-not $health.LocalBad) -and (-not $health.OriginBad)) {
  # 公网探针拿不到公网 IP(dns-fail) 而本机 localReady/源站都正常：取不到输入=未判定，
  # 按 §0.3 不记绿也不冒红，更不重启(unjudged 绝不能变成「动手」)。2027-01-02 立。
  if ($lastResult -ne 'dnsfail') {
    Write-WatchLog ("公网探针 DNS 解析失败(dns-fail)，本轮未判定、不重启 -> " + $health.Detail)
  }
  Complete-WatchRun $lastRestart 'dnsfail' 0 0
}
if ($health.Healthy) {
  if ($lastResult -ne 'ok') { Write-WatchLog ("ok " + $health.Detail) }
  Complete-WatchRun $lastRestart 'ok' 0 0
}
if ($health.OriginOnly) {
  if ($lastResult -ne 'origin') {
    Write-WatchLog ("公网异常但本机源站直连异常或仅源站类 5xx，判定非隧道问题不重启 -> " + $health.Detail)
  }
  Complete-WatchRun $lastRestart 'origin' 0 0
}
if ($health.PartialPublic -and (-not $health.LocalBad) -and (-not $health.OriginBad)) {
  if ($lastResult -ne 'partial') {
    Write-WatchLog ("公网仅部分域名/边缘探针异常，其余域名与源站均正常，判定边缘探针波动不重启 -> " + $health.Detail)
  }
  Complete-WatchRun $lastRestart 'partial' 0 0
}
$localOnly = (-not $health.PublicBad) -and $health.LocalBad
$localFailStreak = if ($localOnly) { $lastLocalFail + 1 } else { 0 }
$publicFailStreak = if ($health.PublicBad) { $lastPublicFail + 1 } else { 0 }
# 主连接器 localReady 异常但公网正常：备用连接器在线时（它在扛流量）主连接器连续 2 轮异常就重启，
# 缩短主连接器僵死滞留时间；备用连接器都不在线时仍按 LocalFailThreshold(5) 轮，给自然重连留足窗口。
$localThreshold = $LocalFailThreshold
if ($localThreshold -gt 2 -and (Get-AnyReplicaReady)) { $localThreshold = 2 }
if ($localOnly -and $localFailStreak -lt $localThreshold) {
  if ($lastResult -ne 'localbad') {
    Write-WatchLog ("localReady 连续异常 $localFailStreak/$localThreshold 但公网正常，观察不重启 " + $health.Detail)
  }
  Complete-WatchRun $lastRestart 'localbad' $localFailStreak 0
}
if ((-not $localOnly) -and $health.PublicBad -and $publicFailStreak -lt $PublicFailThreshold) {
  if ($lastResult -ne 'publicbad') {
    Write-WatchLog ("公网探针连续异常 $publicFailStreak/$PublicFailThreshold，观察不重启 " + $health.Detail)
  }
  Complete-WatchRun $lastRestart 'publicbad' 0 $publicFailStreak
}
$badState = 'bad:' + $health.BadKey
if ($lastResult -ne $badState) { Write-WatchLog ("probe failed " + $health.Detail) }
if ((-not $SkipEdgeTcpCheck) -and (-not (Test-CloudflareEdgeTcp))) {
  Write-WatchLog ($health.Detail + " 但 Cloudflare 边缘 7844 不可达 -> 本机外网异常，跳过重启")
  Complete-WatchRun $lastRestart $badState $localFailStreak $publicFailStreak
}
if (($now - $lastRestart) -lt $CooldownSec) {
  Write-WatchLog ($health.Detail + " 冷却中(" + ($now - $lastRestart) + "s < " + $CooldownSec + "s)，跳过本轮重启")
  Complete-WatchRun $lastRestart $badState $localFailStreak $publicFailStreak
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
  Complete-WatchRun $now 'ok' 0 0
} else {
  Write-WatchLog ('重启后仍异常 ' + $health2.Detail)
  Complete-WatchRun $now ('bad:' + $health2.BadKey) 0 0
}
exit 0
