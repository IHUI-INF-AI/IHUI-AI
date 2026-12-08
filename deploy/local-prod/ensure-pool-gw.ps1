# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 号池网关自愈：8813 不在听时把 pool-mini-gateway 拉回来（2026-12-05 立）。
#
# 为什么需要它：2026-12-05 18:19 机器重启后，8801/8802/8803 都自己回来了，唯独 8813 消失。
# 它是进程不是服务，也没有任何计划任务负责拉起 —— scripts\pool-gw-hidden.vbs 的头注写着
# 「Started by deploy\local-prod\ensure-prod-stack.ps1 when 8813 is not listening」，
# 但实测那份脚本里根本没有这段，全仓也没有第二处引用。重启一次就静默少一个端口。
#
# 判活三层（照 ensure-pg.ps1 的同一条口径）：
# 1) 端口在听 → 直接结束；
# 2) node 进程在、端口还没开（网关预热实测 10~14 秒）→ 只等不杀，等满超时判未判定；
# 3) 进程不在 → wscript //B 隐藏拉起，等到监听或超时。
#
# 零弹窗：拉起走 wscript //B（SW_HIDE），本脚本自身由计划任务
# IHUI-PoolGw-Ensure 经 pythonw.exe run-hidden.py 调起，桌面不会闪窗口。
#
# 退出码：0 = 在听（含本次拉起成功）；2 = 未判定（起不来 / 超时 / 缺启动器）。

param(
  [int]$Port = 8813,
  [int]$WaitSeconds = 45
)

$ErrorActionPreference = 'Stop'

# 仓库根从脚本自身位置推导，不写死盘符
$repo = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$vbs = Join-Path $repo 'scripts\pool-gw-hidden.vbs'
$logDir = Join-Path $repo 'logs'
$log = Join-Path $logDir 'pool-gw-ensure.log'

function Write-Log([string]$msg) {
  $line = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss') + ' ' + $msg
  if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
  Add-Content -LiteralPath $log -Value $line -Encoding utf8
  Write-Output $line
}

function Test-Listening([int]$p) {
  $c = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  return [bool]$c
}

function Trim-Log {
  if (Test-Path -LiteralPath $log) {
    $lines = @(Get-Content -LiteralPath $log -ErrorAction SilentlyContinue)
    if ($lines.Count -gt 2000) {
      $lines | Select-Object -Last 2000 | Set-Content -LiteralPath $log -Encoding utf8
    }
  }
}

if (Test-Listening $Port) {
  Write-Log ("ok 已在听 port={0}" -f $Port)
  Trim-Log
  exit 0
}

$procs = @(Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*pool-mini-gateway*' })

if ($procs.Count -gt 0) {
  $pids = ($procs | ForEach-Object { $_.ProcessId }) -join ','
  Write-Log ("wait 已有 node 进程 pid={0}，等端口 {1} 就绪" -f $pids, $Port)
  $deadline = (Get-Date).AddSeconds($WaitSeconds)
  while ((Get-Date) -lt $deadline) {
    if (Test-Listening $Port) {
      Write-Log ("ok 预热完成 port={0}" -f $Port)
      Trim-Log
      exit 0
    }
    Start-Sleep -Seconds 1
  }
  Write-Log ("fail 进程在但 {0} 秒内未监听 port={1}" -f $WaitSeconds, $Port)
  Trim-Log
  exit 2
}

if (-not (Test-Path -LiteralPath $vbs)) {
  Write-Log ("undetermined 缺启动器 {0}" -f $vbs)
  Trim-Log
  exit 2
}

Write-Log ("start {0} 不在听，wscript //B 隐藏拉起" -f $Port)
$wscript = Join-Path $env:SystemRoot 'System32\wscript.exe'
Start-Process -FilePath $wscript -ArgumentList @('//B', $vbs) -WindowStyle Hidden | Out-Null

$deadline = (Get-Date).AddSeconds($WaitSeconds)
while ((Get-Date) -lt $deadline) {
  if (Test-Listening $Port) {
    Write-Log ("ok 拉起成功 port={0}" -f $Port)
    Trim-Log
    exit 0
  }
  Start-Sleep -Seconds 1
}

Write-Log ("fail {0} 秒内未监听，查 .ihui-agent\state\pool-gw.log" -f $WaitSeconds)
Trim-Log
exit 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
