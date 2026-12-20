# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 隧道存活守护(2026-12-11 立,2026-12-14 升级为端到端判据;计划任务 IHUI-Tunnel-Legs-Guard 每 5 分钟经 wscript //B 隐藏执行)
#
# 为什么需要:双隧道(ihui-local2 主站 / 7c192d60 入口腿)是本机公网的全部出口,
# 进程崩溃后没有系统服务托管(nssm 旧服务保持 Stopped 不再使用),只能靠本脚本拉起;
# 原启动链只有登录时的 vbs 一次性拉起,运行中崩溃 = 公网全断直到下次登录。
#
# 2026-12-14 故障教训:进程活着不等于公网可用。当天 Cloudflare 的隧道 CNAME 被指到一条
# 已删除的隧道(675929a),两条隧道进程健在、metrics 全部 ready、本机 origin 也 200,
# 公网却整站 1033 持续数小时。原判据只看命令行特征,这种"活着的死隧道"完全看不见,
# 所以升级为三层判据 + 两级自愈:
#   L1 进程层:隧道进程在(进程缺失 -> 拉起)
#   L2 端点层:本机 origin 端口有响应(8801 web / 8805 api;不响应只记账,重启 web 不归本脚本)
#   L3 公网层:公网域名真回源返回 <400(绕开 CF 缓存与代理,避免被缓存骗成健康);
#      连续 2 轮失败才动手 —— 先 route dns 把 hostname 纠正到活跃隧道(DNS 被指到已删隧道的唯一出路),
#      纠正后仍不通说明隧道连接僵死(进程在但连接断),再整体重启两条隧道进程。
# 健康时零动作、零日志(不打扰在跑进程,不制造断流);失败计数落 state 文件,跨轮累计。
$ErrorActionPreference = 'Stop'
# PS 5.1 跑在 .NET Framework 上,默认 TLS 只有 1.0,访问 Cloudflare 会握手失败;
# 不显式升到 TLS 1.2 会让公网探测恒定判失败(假故障),进而误重启隧道。
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
# HttpClient 在 PS 5.1 里不是默认加载的程序集,不显式装载就 new 不出来(会报找不到类型)。
Add-Type -AssemblyName System.Net.Http -ErrorAction SilentlyContinue
$exe = 'C:\Program Files (x86)\cloudflared\cloudflared.exe'
$logDir = 'C:\IHUI-AI\logs'
$guardLog = Join-Path $logDir 'cloudflared-guard.log'
$stateFile = Join-Path $logDir 'cloudflared-guard-state.json'
# 主站隧道 = 本机专属出口,www/api/file 三个 hostname 的 DNS 都收敛到它
$primaryTunnel = 'ihui-local2'
$primaryCfg = 'C:\Users\Administrator\.cloudflared\ihui-local2.yml'
$legsCfg = 'C:\Users\Administrator\.cloudflared\ihui-legs.yml'
$probeHosts = @(
  @{ name = 'www'; url = 'https://www.aizhs.top/login' },
  @{ name = 'api'; url = 'https://api.aizhs.top/api/health' }
)
# 2026-12-14 二次收紧:原来探 www 首页(967KB)与 api 根路径(本来 404),
# 首页慢就误报、api 404 被当失败,两条判据都不成立。改成只探轻量且语义明确的路径:
# www 用登录页,api 用健康检查。ssh 的 ingress 是 ssh://127.0.0.1:22,不认 HTTP,
# 放在 L4 用一次真实连接判活。

function Write-GuardLog([string]$msg) {
  New-Item -ItemType Directory -Force -Path $logDir > $null
  Add-Content -LiteralPath $guardLog -Value "[$(Get-Date -Format o)] $msg" -Encoding UTF8
}

function Invoke-Probe([string]$uri, [int]$timeoutSec) {
  # 用 HttpClient 而不是 Invoke-WebRequest:PS 5.1 不认 -NoProxy,且会套系统代理,
  # 参数不兼容 + 代理兜圈会把健康的端点误判成故障,进而触发无谓的隧道重启。
  # UseProxy=false 让探测直连;必须带 UA,Cloudflare 对无 UA 的请求会直接挑战/拦截,
  # 那会把健康的公网误判成宕机。返回 0 表示连不上/超时。
  $handler = New-Object System.Net.Http.HttpClientHandler
  $handler.UseProxy = $false
  $handler.AllowAutoRedirect = $false
  $client = New-Object System.Net.Http.HttpClient($handler)
  $client.Timeout = [TimeSpan]::FromSeconds($timeoutSec)
  $null = $client.DefaultRequestHeaders.TryAddWithoutValidation('User-Agent', 'IHUI-TunnelGuard/1.0 (+https://aizhs.top)')
  $null = $client.DefaultRequestHeaders.TryAddWithoutValidation('Accept', 'text/html,application/json;q=0.9,*/*;q=0.8')
  try {
    $resp = $client.GetAsync($uri).GetAwaiter().GetResult()
    return [int]$resp.StatusCode
  } catch { return 0 } finally { $client.Dispose() }
}

function Test-OriginPort([int]$port) {
  # 2026-12-14 二次收紧:8801 首页(967KB HTML)实测 11~14 秒,高峰能超过 45 秒 ——
  # 用 HTTP 探本机端口必然把「慢」误判成「死」,进而误判公网故障。
  # 本机这一层只判「端口的进程还在不在」,用 TCP 连接,毫秒级,不参与快慢判断。
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $iar = $c.BeginConnect('127.0.0.1', $port, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(3000)
    if ($ok) { $c.EndConnect($iar) }
    $c.Close()
    return $ok
  } catch { return $false }
}

function Test-PublicHost([string]$url) {
  # 判据是「有应答且不是网关错误」。只探轻量路径(登录页/健康检查),
  # 不探 967KB 的首页 —— 首页慢是渲染问题,不是隧道问题,混在一起会天天误报。
  # 502/503/504 是回源失败,520-524 是源站握手/超时,才是真故障信号;
  # 404 之类「服务活着但没这个路由」一律算活。
  $code = Invoke-Probe ($url + $(if ($url -match '\?') { '&' } else { '?' }) + 'guard=' + [guid]::NewGuid().ToString('N').Substring(0, 8)) 20
  if ($code -eq 0) { return $false }
  return (@(502, 503, 504, 520, 521, 522, 523, 524) -notcontains $code)
}

function Invoke-Cf([string[]]$cfArgs) {
  # cloudflared 在「已经指向本隧道」时会把 INF 写 stderr 并返回 exit 1,
  # 而 $ErrorActionPreference='Stop' 下 stderr 会被当成终止错误,
  # 整轮守护会在这里挂掉(2026-12-14 实测)。所以这里临时降到 Continue 并吞掉退出码。
  $prev = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    $out = (& $exe @cfArgs 2>&1 | ForEach-Object { "$_" }) -join ' '
    return @{ code = $LASTEXITCODE; out = ($out -replace '\s+', ' ').Trim() }
  } finally { $ErrorActionPreference = $prev }
}

function Test-TunnelProcess([string]$pattern) {
  return @(Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine -match $pattern }).Count -gt 0
}

function Start-Tunnel([string]$cfg, [string]$logName) {
  $logPath = Join-Path $logDir $logName
  . (Join-Path $PSScriptRoot '_log-rotation.ps1')
  [void](Rotate-LogFileIfLarge -Path $logPath -MaxBytes 50MB -Keep 1)
  Start-Process -FilePath $exe -ArgumentList 'tunnel', '--no-autoupdate', '--config', $cfg, '--logfile', $logPath, 'run' -WindowStyle Hidden
}

try {
  # ---- L1 进程层 ----
  $started = @()
  if (-not (Test-TunnelProcess 'ihui-local2\.yml')) { Start-Tunnel $primaryCfg 'cloudflared-local2.log'; $started += '主隧道 ihui-local2' }
  if (-not (Test-TunnelProcess 'ihui-legs\.yml')) { Start-Tunnel $legsCfg 'cloudflared-legs.log'; $started += '入口腿 7c192d60' }
  if ($started.Count -gt 0) { Write-GuardLog ("L1 进程缺失 -> 已拉起: " + ($started -join '、')) }

  # ---- L2 端点层(只记账) ----
  $webOk = Test-OriginPort 8801
  $apiOk = Test-OriginPort 8805
  if (-not $webOk) { Write-GuardLog 'L2 本机 8801(web) 无响应:origin 异常,需按 web 守护/部署文档处理' }
  if (-not $apiOk) { Write-GuardLog 'L2 本机 8805(api) 无响应:origin 异常,需按 api 守护/部署文档处理' }
  # 22 不是 HTTP,不能用 Invoke-Probe;单列一条只记账,好把「sshd 挂了」和「隧道挂了」分开。
  $sshPortOk = $false
  try { $sshPortOk = (Test-NetConnection -ComputerName 127.0.0.1 -Port 22 -InformationLevel Quiet -WarningAction SilentlyContinue) } catch { $sshPortOk = $false }
  if (-not $sshPortOk) { Write-GuardLog 'L2 本机 22(sshd) 无响应:ssh 登录不可能成功,先查 sshd 服务' }

  # ---- L3 公网层 ----
  $failed = @()
  foreach ($t in $probeHosts) { if (-not (Test-PublicHost $t.url)) { $failed += $t } }

  $failStreak = 0
  if (Test-Path -LiteralPath $stateFile) {
    try {
      $s = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json
      if ($null -ne $s.failStreak) { $failStreak = [int]$s.failStreak }
    } catch { $failStreak = 0 }
  }

  if ($failed.Count -eq 0) {
    if ($failStreak -ne 0) { Write-GuardLog "L3 公网已恢复(此前连续 $failStreak 轮失败)" }
    $failStreak = 0
  } else {
    $failStreak = $failStreak + 1
    $failNames = ($failed | ForEach-Object { $_.name }) -join ','
    Write-GuardLog "L3 公网不可达:$failNames (连续第 $failStreak 轮;本机 8801=$webOk 8805=$apiOk)"
    # 2026-12-14 收紧:原阈值 2 轮(10 分钟)太激进 —— 跨境链路 7~25 秒剧烈抖动,
    # 两轮恰好都撞上慢响应就会重启隧道,等于守护自己制造断网。改为 3 轮(15 分钟)。
    if ($failStreak -ge 3) {
      $stillBad = @()
      foreach ($h in $failed) {
        $r = Invoke-Cf @('tunnel', 'route', 'dns', '--overwrite-dns', $primaryTunnel, $h.name)
        Write-GuardLog "自愈 DNS: $($h.name) -> $primaryTunnel | exit=$($r.code) | $($r.out)"
      }
      Start-Sleep -Seconds 6
      foreach ($h in $failed) { if (-not (Test-PublicHost $h.url)) { $stillBad += $h.name } }
      if ($stillBad.Count -gt 0) {
        # 2026-12-14 补的关键保护:如果本机两条腿都不应答,故障在 origin 不在隧道,
        # 重启隧道只会白断一次公网(2026-12-14 实测撞上 8801 重启窗口,差点被误判成隧道僵死)。
        if (-not $webOk -and -not $apiOk) {
          Write-GuardLog "自愈跳过: 本机 8801/8805 均无响应,故障在 origin 不在隧道,重启隧道无意义(需查 web/api 守护)"
        } else {
          Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Where-Object { $_.CommandLine -and ($_.CommandLine -match 'ihui-local2\.yml' -or $_.CommandLine -match 'ihui-legs\.yml') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
          Start-Sleep -Seconds 3
          Start-Tunnel $primaryCfg 'cloudflared-local2.log'
          Start-Tunnel $legsCfg 'cloudflared-legs.log'
          Write-GuardLog "自愈重启: DNS 已指对但公网仍不可达($($stillBad -join ',')),判定隧道连接僵死,已重启两条隧道进程"
        }
      } else {
        Write-GuardLog '自愈成功:DNS 纠正后公网已回源,无需重启隧道'
      }
    }
  }

  @{ failStreak = $failStreak; lastRunAt = (Get-Date -Format o) } | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8

  # ---- L4 ssh 层(2026-12-14 新增) ----
  # ssh.aizhs.top 与 www 共用 ihui-local2 隧道,但 ingress 是 ssh://127.0.0.1:22,
  # HTTP 探不了(ssh 不认 HTTP,必然 400 以上)。这里用一次真实非交互登录判活:
  # 失败时先按与 www 同源的病灶纠正 DNS,再复测一次;仍失败只记日志不重启隧道
  # (常见于 authorized_keys 丢失/sshd 未起,重启隧道治不了,日志里点名该看 10.9)。
  if ($sshPortOk) {
    $sshOk = $false
    try {
      $r = & ssh -o BatchMode=yes -o ConnectTimeout=30 -o StrictHostKeyChecking=accept-new prod 'echo GUARD_SSH_OK' 2>&1
      $sshOk = (($r | Out-String) -match 'GUARD_SSH_OK')
    } catch { $sshOk = $false }
    if (-not $sshOk) {
      Write-GuardLog 'L4 ssh 探测失败:先纠正 ssh.aizhs.top 的 DNS'
      $dnsR = Invoke-Cf @('tunnel', 'route', 'dns', '--overwrite-dns', $primaryTunnel, 'ssh.aizhs.top')
      Write-GuardLog ("L4 DNS 纠正: exit=$($dnsR.code) | $($dnsR.out)")
      Start-Sleep -Seconds 5
      try {
        $r2 = & ssh -o BatchMode=yes -o ConnectTimeout=30 -o StrictHostKeyChecking=accept-new prod 'echo GUARD_SSH_OK' 2>&1
        if ((($r2 | Out-String) -match 'GUARD_SSH_OK')) {
          Write-GuardLog 'L4 ssh 自愈成功:DNS 纠正后已可登录'
        } else {
          Write-GuardLog 'L4 ssh 仍不可用:隧道与 DNS 均已纠正,请查 administrators_authorized_keys / known_hosts(RUNBOOK 10.9)'
        }
      } catch {
        Write-GuardLog "L4 ssh 复测异常: $($_.Exception.Message)"
      }
    }
  }
  exit 0
} catch {
  Write-GuardLog "守护执行失败: $($_.Exception.Message)"
  exit 1
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
