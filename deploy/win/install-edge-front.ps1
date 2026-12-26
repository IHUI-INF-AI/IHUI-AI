# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 443 入口转发器（IHUI-EDGE-FRONT）安装 / 切换脚本 —— 幂等，可重复运行
#
# 作用：
#   1) 给 IHUI-LOCAL-EDGE 配置内部端口 IHUI_LOCAL_EDGE_PORT=1443（NSSM AppEnvironmentExtra，保留其它已有变量）；
#   2) 注册/更新常驻四层 TCP 转发器服务 IHUI-EDGE-FRONT（ihui-edge-front.mjs）：
#        监听 127.0.0.1:443 与 [::1]:443，主源 127.0.0.1:1443(IHUI-LOCAL-EDGE)，
#        备源 192.168.1.37:8443(IHUI-PUBLIC-EDGE)；某个源重启时自动切到另一个活源。
#   3) 按「停旧入口 → 起转发器 → 起本机边缘」顺序切换，等 443 与 1443 都进入监听并做一次健康检查。
#
# 为什么需要它（2026-12-24）：边缘代码更新时 edge-bundle-watch 会 stop→start IHUI-LOCAL-EDGE，
#   期间 443 无人监听 2~5 秒，cloudflared 直连 127.0.0.1:443 被拒 ⇒ Cloudflare 报错页。
#   443 由本转发器常驻持有后，边缘重启期间新连接自动走备源，不再断流。
#
# 用法（管理员 / SYSTEM PowerShell）：
#   pwsh -File deploy/win/install-edge-front.ps1
#   pwsh -File deploy/win/install-edge-front.ps1 -SkipHealthCheck
param(
  [string]$NodeExe = '',
  [string]$LocalEdgeService = 'IHUI-LOCAL-EDGE',
  [string]$FrontService = 'IHUI-EDGE-FRONT',
  [int]$LocalEdgePort = 1443,
  [string]$Backends = '127.0.0.1:1443,192.168.1.37:8443',
  [switch]$SkipHealthCheck
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $here '..\..')).Path
. (Join-Path $repoRoot 'scripts\lib\nssm-path.ps1')
$frontScript = Join-Path $here 'ihui-edge-front.mjs'
$nssm = Get-IhuiNssmExePath
$logDir = Join-Path $repoRoot 'logs'
$frontOut = Join-Path $logDir 'edge-front.log'
$frontErr = Join-Path $logDir 'edge-front.err'

function Assert-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw '需要管理员权限运行（本脚本会改服务与注册表）。' }
}

function Get-Svc([string]$Name) { Get-Service -Name $Name -ErrorAction SilentlyContinue }

function Wait-PortListen([int]$Port, [int]$TimeoutSec) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    $hit = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) { return $true }
    Start-Sleep -Milliseconds 400
  }
  return $false
}

function Wait-PortFree([int]$Port, [int]$TimeoutSec) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    $hit = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $hit) { return $true }
    Start-Sleep -Milliseconds 150
  }
  return $false
}

function Stop-IhuiSvc([string]$Name, [int]$TimeoutSec = 25) {
  $svc = Get-Svc $Name
  if (-not $svc -or $svc.Status -eq 'Stopped') { return $true }
  & sc.exe stop $Name | Out-Null
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 400
    $cur = Get-Svc $Name
    if (-not $cur -or $cur.Status -eq 'Stopped') { return $true }
  }
  # 兜底：优雅停止超时则强制结束服务进程树（与 edge-bundle-watch 同口径）
  try {
    $qx = (& sc.exe queryex $Name 2>$null) -join "`n"
    $m = [regex]::Match($qx, 'PID\s*:\s*(\d+)')
    if ($m.Success -and [int]$m.Groups[1].Value -gt 0) { & taskkill.exe /F /T /PID $m.Groups[1].Value | Out-Null }
    Start-Sleep -Milliseconds 800
  } catch {}
  $cur = Get-Svc $Name
  return (-not $cur -or $cur.Status -eq 'Stopped')
}

function Start-IhuiSvc([string]$Name, [int]$TimeoutSec = 20) {
  $svc = Get-Svc $Name
  if (-not $svc) { throw "服务不存在: $Name" }
  if ($svc.Status -eq 'Running') { return $true }
  & sc.exe start $Name | Out-Null
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 400
    $cur = Get-Svc $Name
    if ($cur -and $cur.Status -eq 'Running') { return $true }
  }
  return $false
}

Assert-Admin
if (-not (Test-Path -LiteralPath $frontScript)) { throw "缺少转发器脚本: $frontScript" }
if (-not (Test-Path -LiteralPath $nssm)) { throw "缺少 NSSM: $nssm" }
if (-not $NodeExe) {
  foreach ($c in @((Join-Path $repoRoot 'runtimes\node\node.exe'), 'C:\DevEnv\runtimes\node\node.exe', 'D:\DevEnv\runtimes\node\node.exe')) {
    if (Test-Path -LiteralPath $c) { $NodeExe = (Resolve-Path -LiteralPath $c).Path; break }
  }
  if (-not $NodeExe) {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { $NodeExe = $cmd.Source }
  }
}
if (-not $NodeExe -or -not (Test-Path -LiteralPath $NodeExe)) { throw "找不到 node.exe: $NodeExe" }
New-Item -ItemType Directory -Force -Path $logDir | Out-Null

# ── ① 本机边缘加速器改到内部端口（保留已有其它环境变量）─────────────────────────────
$leSvc = Get-Svc $LocalEdgeService
if (-not $leSvc) { throw "服务不存在: $LocalEdgeService（先运行 install-local-edge.ps1）" }
$leKey = "HKLM:\SYSTEM\CurrentControlSet\Services\$LocalEdgeService\Parameters"
$leEnvRaw = @()
try { $leEnvRaw = @((Get-ItemProperty -LiteralPath $leKey -Name AppEnvironmentExtra -ErrorAction SilentlyContinue).AppEnvironmentExtra) } catch {}
$leEnv = @($leEnvRaw | Where-Object { $_ -and "$_".Trim() -and $_ -notmatch '^IHUI_LOCAL_EDGE_PORT=' })
$leEnv += "IHUI_LOCAL_EDGE_PORT=$LocalEdgePort"
& $nssm set $LocalEdgeService AppEnvironmentExtra @leEnv | Out-Null
Write-Host "IHUI-LOCAL-EDGE 内部端口已设为 $LocalEdgePort（AppEnvironmentExtra=$($leEnv -join '; ')）"

# ── ② 注册 / 更新入口转发器服务 ─────────────────────────────────────────────────
$frontEnv = @(
  'IHUI_EDGE_FRONT_LISTEN=127.0.0.1:443,::1:443',
  "IHUI_EDGE_FRONT_BACKENDS=$Backends"
)
$existingFront = Get-Svc $FrontService
if (-not $existingFront) {
  & $nssm install $FrontService $NodeExe $frontScript | Out-Null
  Write-Host "已新建服务 $FrontService"
} else {
  & $nssm set $FrontService Application $NodeExe | Out-Null
  & $nssm set $FrontService AppParameters $frontScript | Out-Null
  Write-Host "已更新服务 $FrontService 的程序与参数"
}
& $nssm set $FrontService AppDirectory $here | Out-Null
& $nssm set $FrontService AppStdout $frontOut | Out-Null
& $nssm set $FrontService AppStderr $frontErr | Out-Null
& $nssm set $FrontService AppEnvironmentExtra @frontEnv | Out-Null
& $nssm set $FrontService AppExit Default Restart | Out-Null
& $nssm set $FrontService AppRestartDelay 2000 | Out-Null
& $nssm set $FrontService AppStopMethodConsole 5000 | Out-Null
& $nssm set $FrontService Start SERVICE_AUTO_START | Out-Null
# 2026-12-24：并发构建/多会话把 CPU 打满时，443 入口转发器必须优先拿到调度，避免蓝绿切换瞬间也被饿死（保持 HIGH）
& $nssm set $FrontService AppPriority HIGH_PRIORITY_CLASS | Out-Null

# ── ③ 切换顺序（把 443 空窗压到最短）：
#    停旧转发器 → 发 sc stop 本机边缘（它 server.close 后立刻释放 443，但可能还要排空在飞请求）→
#    等 443 一释放马上起转发器 → 等本机边缘进程退出 → 以 1443 端口起回本机边缘
if (Get-Svc $FrontService) {
  if (-not (Stop-IhuiSvc $FrontService 10)) { Write-Host 'WARN 旧转发器未在时限内停止，继续切换' }
}
if ((Get-Svc $LocalEdgeService).Status -ne 'Stopped') {
  & sc.exe stop $LocalEdgeService | Out-Null
}
if (-not (Wait-PortFree 443 15)) { throw '443 仍被其它进程占用，无法启动入口转发器' }
if (-not (Start-IhuiSvc $FrontService)) { throw "无法启动 $FrontService（日志: $frontOut / $frontErr）" }
if (-not (Wait-PortListen 443 15)) { throw "转发器已启动但 443 未进入监听（日志: $frontOut / $frontErr）" }
Write-Host '入口转发器已监听 443'

# 旧本机边缘可能还在排空连接：等它彻底 Stopped 再按 1443 拉起（期间 443 已由转发器接管，新连接走备源）
$leStopDeadline = (Get-Date).AddSeconds(40)
while ((Get-Date) -lt $leStopDeadline) {
  $cur = Get-Svc $LocalEdgeService
  if (-not $cur -or $cur.Status -eq 'Stopped') { break }
  Start-Sleep -Milliseconds 400
}
if ((Get-Svc $LocalEdgeService).Status -ne 'Stopped') {
  # 排空超时：强制结束进程树，避免新实例抢占失败
  $qx = ((& sc.exe queryex $LocalEdgeService 2>$null) -join "`n")
  $m = [regex]::Match($qx, 'PID\s*:\s*(\d+)')
  if ($m.Success -and [int]$m.Groups[1].Value -gt 0) { & taskkill.exe /F /T /PID $m.Groups[1].Value | Out-Null }
  Start-Sleep -Milliseconds 800
}
if (-not (Start-IhuiSvc $LocalEdgeService)) { throw "无法启动 $LocalEdgeService" }
if (-not (Wait-PortListen $LocalEdgePort 25)) { throw "$LocalEdgeService 已启动但 $LocalEdgePort 未进入监听" }
Write-Host "本机边缘加速器已监听 $LocalEdgePort"

# ── ④ 健康检查（走 443 转发链，-k 兼容切到备源时的证书域名差异）────────────────────
if (-not $SkipHealthCheck) {
  $ok = $false
  for ($i = 1; $i -le 8; $i++) {
    try {
      $code = (& curl.exe -sk -m 8 -o NUL -w '%{http_code}' 'https://www.aizhs.top/api/health' 2>$null | Out-String).Trim()
      if ($code -eq '200') { $ok = $true; break }
    } catch {}
    Start-Sleep -Seconds 1
  }
  if (-not $ok) { throw '转发链健康检查未通过（https://www.aizhs.top/api/health 未返回 200）' }
  Write-Host '健康检查通过：https://www.aizhs.top/api/health = 200'
}
Write-Host 'IHUI-EDGE-FRONT 就绪：443 -> 主源 127.0.0.1:1443 / 备源 192.168.1.37:8443'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
