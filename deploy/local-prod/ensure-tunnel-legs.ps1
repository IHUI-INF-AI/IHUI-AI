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
$probeHosts = @('www.aizhs.top')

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
  # 8801 的 Next 首屏 HTML 有 700KB 级别,冷态首字节慢,给足 20 秒,只判"能应答"不判快慢。
  $code = Invoke-Probe "http://127.0.0.1:$port/" 20
  return ($code -gt 0 -and $code -lt 500)
}

function Test-PublicHost([string]$name) {
  $code = Invoke-Probe "https://$name/?guard=$([guid]::NewGuid().ToString('N').Substring(0, 8))" 25
  return ($code -gt 0 -and $code -lt 400)
}

function Test-TunnelProcess([string]$pattern) {
  return @(Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Where-Object { $_.CommandLine -and $_.CommandLine -match $pattern }).Count -gt 0
}

function Start-Tunnel([string]$cfg, [string]$logName) {
  Start-Process -FilePath $exe -ArgumentList 'tunnel', '--no-autoupdate', '--config', $cfg, '--logfile', (Join-Path $logDir $logName), 'run' -WindowStyle Hidden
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

  # ---- L3 公网层 ----
  $failed = @()
  foreach ($h in $probeHosts) { if (-not (Test-PublicHost $h)) { $failed += $h } }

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
    Write-GuardLog "L3 公网不可达:$($failed -join ',') (连续第 $failStreak 轮;本机 8801=$webOk 8805=$apiOk)"
    if ($failStreak -ge 2) {
      $stillBad = @()
      foreach ($h in $failed) {
        $out = & $exe tunnel route dns --overwrite-dns $primaryTunnel $h 2>&1 | Select-Object -Last 1
        Write-GuardLog "自愈 DNS: $h -> $primaryTunnel | $($out -replace '\s+', ' ')"
      }
      Start-Sleep -Seconds 6
      foreach ($h in $failed) { if (-not (Test-PublicHost $h)) { $stillBad += $h } }
      if ($stillBad.Count -gt 0) {
        Get-CimInstance Win32_Process -Filter "Name='cloudflared.exe'" | Where-Object { $_.CommandLine -and ($_.CommandLine -match 'ihui-local2\.yml' -or $_.CommandLine -match 'ihui-legs\.yml') } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
        Start-Sleep -Seconds 3
        Start-Tunnel $primaryCfg 'cloudflared-local2.log'
        Start-Tunnel $legsCfg 'cloudflared-legs.log'
        Write-GuardLog "自愈重启: DNS 已指对但公网仍不可达($($stillBad -join ',')),判定隧道连接僵死,已重启两条隧道进程"
      } else {
        Write-GuardLog '自愈成功:DNS 纠正后公网已回源,无需重启隧道'
      }
    }
  }

  @{ failStreak = $failStreak; lastRunAt = (Get-Date -Format o) } | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
  exit 0
} catch {
  Write-GuardLog "守护执行失败: $($_.Exception.Message)"
  exit 1
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
