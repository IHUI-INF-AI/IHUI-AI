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
# 2026-12-17 机主重装后单实例形态:Web/API/AI 由计划任务直跑(127.0.0.1:8801/8802/8803),
# 隧道直连三端口;旧的蓝绿路由栈不再默认拉起(避免抢占 8802 端口与重复起容器)。
$ErrorActionPreference = 'SilentlyContinue'
$repoRoot = Split-Path -Parent (Split-Path -Parent (Split-Path -Parent $PSScriptRoot))
$devenvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } elseif ([IO.Directory]::Exists('D:\DevEnv')) { 'D:\DevEnv' } else { Split-Path -Parent $repoRoot }
$logDir = Join-Path $devenvRoot 'logs'
if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Force -Path $logDir | Out-Null }
$log = Join-Path $logDir 'svc-boot-ensure.log'
function W($m) { ('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m) | Out-File -LiteralPath $log -Append -Encoding UTF8 }
$nssm = 'C:\Windows\System32\nssm.exe'
if (-not (Test-Path -LiteralPath $nssm)) {
  $hit = Get-ChildItem (Join-Path $devenvRoot 'tools\nssm') -Recurse -Filter 'nssm.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($hit) { $nssm = $hit.FullName }
}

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

function Ensure-PortTask([int]$port, [string]$taskName) {
  $listen = Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($listen) { return }
  W "端口 $port 未监听,拉起计划任务 $taskName"
  Start-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 2
    if (Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue) { break }
  }
  $ok = [bool](Get-NetTCPConnection -State Listen -LocalPort $port -ErrorAction SilentlyContinue | Select-Object -First 1)
  W "端口 $port 拉起后监听=$ok"
}

W '=== 开机自足检查 START ==='
if (-not $Once) { Start-Sleep -Seconds 45 }

foreach ($n in @('IHUI-PG', 'IHUI-MONITOR', 'ihui-promtail', 'IHUI-RSSHUB')) { Ensure-Svc $n '基础服务' }

# 核心三端口:计划任务直跑的单实例入口,端口没人听就点名拉起
Ensure-PortTask 8801 'IHUI-WEB'
Ensure-PortTask 8802 'IHUI-API'
Ensure-PortTask 8803 'IHUI-AI-SERVICE'
Ensure-PortTask 8811 'IHUI-REDIS'

W '=== 开机自足检查 DONE ==='
