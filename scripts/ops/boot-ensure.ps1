#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 开机自足腿(2026-12-13 立)。
# 背景:服务都是 LocalSystem + Auto,但两处会留洞 ——
#   ① 蓝绿"活跃色"是 Manual(绿),机器重启后它不会自己起来,而 router 已经指向它 ⇒ 全站 502;
#   ② PostgreSQL 主进程是孤儿进程(父已退出),重启后只能靠 IHUI-PG 服务壳把库拉起。
# 本腿在开机 45 秒后把"核心服务 + 当前活跃色 + 数据库"逐一点名核对,不是 Running 就拉起,
# 并把每一步写进日志。由计划任务 IHUI-Boot-Ensure(SYSTEM/ONSTART)调用,不需要任何人登录。
param([switch]$Once)
$ErrorActionPreference = 'SilentlyContinue'
$log = 'D:\DevEnv\logs\svc-boot-ensure.log'
function W($m) { ('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m) | Out-File -LiteralPath $log -Append -Encoding UTF8 }
$nssm = 'C:\Windows\System32\nssm.exe'

function Ensure-Svc([string]$name, [string]$why) {
  $s = Get-CimInstance Win32_Service -Filter "Name='$name'"
  if (-not $s) { W "$name 不存在($why),跳过"; return }
  if ($s.State -eq 'Running') { return }
  W "$name 状态=$($s.State)($why),拉起"
  & $nssm start $name | Out-Null
  Start-Sleep -Seconds 3
  $s2 = Get-CimInstance Win32_Service -Filter "Name='$name'"
  W "$name 拉起后=$($s2.State)"
}

W '=== 开机自足检查 START ==='
if (-not $Once) { Start-Sleep -Seconds 45 }

$core = @(
  'IHUI-API-ROUTER', 'IHUI-API-BLUE', 'IHUI-WEB-ROUTER', 'IHUI-WEB-BLUE',
  'IHUI-API-WATCHDOG', 'IHUI-DEPLOYLOOP', 'IHUI-DEPLOYLOOP-WATCH',
  'IHUI-GIT-GUARD', 'IHUI-GUARD-PACEMAKER', 'IHUI-MONITOR',
  'IHUI-TUNNEL-WATCH', 'Cloudflared', 'CloudflaredApi',
  'ihui-promtail', 'IHUI-REDIS', 'IHUI-AI-SERVICE',
  'IHUI-LOGIN-WATCH', 'IHUI-Firewall-Watchdog', 'IHUI-IMAGE-CDN', 'IHUI-RSSHUB'
)
foreach ($n in $core) { Ensure-Svc $n '核心服务' }

# 蓝绿活跃色:Manual 的活跃色不会随开机启动,必须按状态文件点名拉起
$pairs = @(
  @{ json = 'D:\DevEnv\ihui-prod\deploy\run\api-bluegreen.json'; svc = @{ blue = 'IHUI-API-BLUE'; green = 'IHUI-API-GREEN' } },
  @{ json = 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json'; svc = @{ blue = 'IHUI-WEB-BLUE'; green = 'IHUI-WEB-GREEN' } }
)
foreach ($p in $pairs) {
  if (-not (Test-Path -LiteralPath $p.json)) { W ("蓝绿状态文件缺失: " + $p.json); continue }
  $active = (Get-Content -LiteralPath $p.json -Raw | ConvertFrom-Json).active
  if ($p.svc.ContainsKey($active)) { Ensure-Svc $p.svc[$active] "当前活跃色=$active" }
  else { W ("蓝绿状态值异常: " + $active) }
}

# 数据库:8810 不监听就把服务壳拉起(独立进程死后唯一的启动路径)
$listen = (netstat -ano | Select-String ':8810\s+.*LISTENING' | Measure-Object).Count
if ($listen -eq 0) {
  W '8810 未监听,拉起 IHUI-PG'
  & $nssm start IHUI-PG | Out-Null
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 2
    if ((netstat -ano | Select-String ':8810\s+.*LISTENING' | Measure-Object).Count -gt 0) { break }
  }
  $listen = (netstat -ano | Select-String ':8810\s+.*LISTENING' | Measure-Object).Count
}
W ("数据库 8810 监听=" + $listen)

W '=== 开机自足检查 DONE ==='
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
