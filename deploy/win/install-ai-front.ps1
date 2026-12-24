# IHUI-AI-FRONT 安装 / 切换脚本 —— 幂等，可重复运行
#
# 作用：
#   AI 后端(IHUI-AI-SERVICE)迁到内部端口 8813，由常驻四层 TCP 转发器 IHUI-AI-FRONT 持有 8803；
#   AI 服务重启期间，新连接在转发器排队等待后端就绪后原样转发，不再直接连接失败返回 502。
#
# 用法（管理员 / SYSTEM PowerShell）：
#   pwsh -File deploy/win/install-ai-front.ps1
#   pwsh -File deploy/win/install-ai-front.ps1 -SkipHealthCheck
param(
  [string]$NodeExe = '',
  [string]$AiService = 'IHUI-AI-SERVICE',
  [string]$FrontService = 'IHUI-AI-FRONT',
  [int]$FrontPort = 8803,
  [int]$BackendPort = 8813,
  [switch]$SkipHealthCheck
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $here '..\..')).Path
$frontScript = Join-Path $here 'ihui-ai-front.mjs'
$aiScript = Join-Path $repoRoot 'deploy\prod-bundle\svc\run-ai.ps1'
$nssm = Join-Path $env:SystemRoot 'System32\nssm.exe'
if (-not (Test-Path -LiteralPath $nssm)) { $nssm = 'C:\DevEnv\tools\nssm\win64\nssm.exe' }
$logDir = Join-Path $repoRoot 'logs'
$frontOut = Join-Path $logDir 'ai-front.log'
$frontErr = Join-Path $logDir 'ai-front.err'

function Get-Svc([string]$Name) { Get-Service -Name $Name -ErrorAction SilentlyContinue }
function Wait-PortListen([int]$Port, [int]$TimeoutSec) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    $hit = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($hit) { return $true }
    Start-Sleep -Milliseconds 300
  }
  return $false
}
function Wait-PortFree([int]$Port, [int]$TimeoutSec) {
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    $hit = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if (-not $hit) { return $true }
    Start-Sleep -Milliseconds 200
  }
  return $false
}
function Stop-IhuiSvc([string]$Name, [int]$TimeoutSec = 15) {
  $svc = Get-Svc $Name
  if (-not $svc -or $svc.Status -eq 'Stopped') { return $true }
  & $nssm stop $Name | Out-Null
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 300
    $cur = Get-Svc $Name
    if (-not $cur -or $cur.Status -eq 'Stopped') { return $true }
  }
  try { Stop-Service -Name $Name -Force -ErrorAction SilentlyContinue } catch {}
  $deadline = (Get-Date).AddSeconds(6)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 300
    $cur = Get-Svc $Name
    if (-not $cur -or $cur.Status -eq 'Stopped') { return $true }
  }
  return $false
}
function Start-IhuiSvc([string]$Name, [int]$TimeoutSec = 20) {
  $svc = Get-Svc $Name
  if (-not $svc) { throw "服务不存在: $Name" }
  if ($svc.Status -eq 'Running') { return $true }
  & $nssm start $Name | Out-Null
  $deadline = (Get-Date).AddSeconds($TimeoutSec)
  while ((Get-Date) -lt $deadline) {
    Start-Sleep -Milliseconds 300
    $cur = Get-Svc $Name
    if ($cur -and $cur.Status -eq 'Running') { return $true }
  }
  return $false
}

if (-not (Test-Path -LiteralPath $frontScript)) { throw "缺少转发器脚本: $frontScript" }
if (-not (Test-Path -LiteralPath $nssm)) { throw "缺少 NSSM: $nssm" }
if (-not (Test-Path -LiteralPath $aiScript)) { throw "缺少 AI 启动脚本: $aiScript" }
$aiBody = Get-Content -LiteralPath $aiScript -Raw
if ($aiBody -notmatch "'--port',\s*'$BackendPort'" -or $aiBody -notmatch "127\.0\.0\.1:$BackendPort/health") {
  throw "AI 启动脚本尚未改到后端端口 $BackendPort（需先把两份 run-ai.ps1 的 uvicorn 端口与看门狗地址改为 $BackendPort）"
}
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

# ── ① 注册 / 更新 AI 入口转发器服务 ─────────────────────────────────────────────
$frontEnv = @(
  "IHUI_AI_FRONT_LISTEN=127.0.0.1:$FrontPort",
  "IHUI_AI_FRONT_BACKEND=127.0.0.1:$BackendPort"
)
$existingFront = Get-Svc $FrontService
$frontWasRunning = [bool]($existingFront -and $existingFront.Status -eq 'Running')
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
& $nssm set $FrontService AppPriority HIGH_PRIORITY_CLASS | Out-Null

# ── ② 切换：转发器常驻 8803，AI 后端使用 8813 ──────────────────────────────────
if (-not $frontWasRunning) {
  if (-not (Stop-IhuiSvc $AiService 20)) { throw "无法停止 $AiService" }
  if (-not (Wait-PortFree $FrontPort 15)) { throw "$FrontPort 仍被占用，无法启动 $FrontService" }
  if (-not (Start-IhuiSvc $FrontService 20)) { throw "无法启动 $FrontService（日志: $frontOut / $frontErr）" }
  if (-not (Wait-PortListen $FrontPort 15)) { throw "转发器已启动但 $FrontPort 未进入监听（日志: $frontOut / $frontErr）" }
  Write-Host "AI 入口转发器已监听 $FrontPort -> $BackendPort"
} else {
  Write-Host "AI 入口转发器 $FrontService 已在运行，保持常驻不中断"
}
if (-not (Start-IhuiSvc $AiService 20)) { throw "无法启动 $AiService" }
if (-not (Wait-PortListen $BackendPort 30)) { throw "$AiService 已启动但 $BackendPort 未进入监听" }
Write-Host "AI 后端已监听 $BackendPort"

# ── ③ 健康检查（必须走 8803 转发链，验证转发器与后端同时可用）─────────────────────
if (-not $SkipHealthCheck) {
  $ok = $false
  $lastErr = ''
  for ($i = 1; $i -le 60; $i++) {
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$FrontPort/health" -UseBasicParsing -TimeoutSec 4 -ErrorAction Stop
      if ([int]$resp.StatusCode -eq 200) { $ok = $true; break }
      $lastErr = "status=$([int]$resp.StatusCode)"
    } catch {
      $lastErr = $_.Exception.Message
    }
    Start-Sleep -Milliseconds 800
  }
  if (-not $ok) { throw "AI 转发链健康检查未通过(http://127.0.0.1:$FrontPort/health: $lastErr)" }
  Write-Host "健康检查通过：http://127.0.0.1:$FrontPort/health = 200"
}
Write-Host "IHUI-AI-FRONT 就绪：$FrontPort -> $BackendPort"