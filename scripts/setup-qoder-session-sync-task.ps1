# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
# setup-qoder-session-sync-task.ps1 — 历史兼容薄壳（2026-12-29 起不再注册 Windows 计划任务）。
# 号池保活 / 客户端会话回灌 / 跨环境同步 / 每日重提取统一由自有用户态守护进程
# scripts/pool-local-agent.mjs 承担（登录启动项拉起，进程内调度）。
# 旧参数 -Kind / -TaskName / -IntervalMinutes / -LogDir 保留兼容，但不再调用 schtasks。
#
# 用法:
#   pwsh -File scripts/setup-qoder-session-sync-task.ps1 -Kind qoder             # 安装并启动自有守护
#   pwsh -File scripts/setup-qoder-session-sync-task.ps1 -Kind workbuddy -CheckOnly # 只读检查
#   pwsh -File scripts/setup-qoder-session-sync-task.ps1 -Kind qoder -RunNow     # 立即跑该腿采集

param(
  [ValidateSet('qoder', 'workbuddy')]
  [string]$Kind = 'qoder',
  [string]$TaskName = '',
  [int]$IntervalMinutes = 10,
  [string]$ProjectRoot = (Split-Path -Parent $PSScriptRoot),
  [string]$LogDir = '',
  [switch]$CheckOnly,
  [switch]$RunNow
)

$ErrorActionPreference = 'Stop'

$KINDS = @{
  qoder     = @{ Script = 'sync-qoder-client-session.mjs' }
  workbuddy = @{ Script = 'sync-workbuddy-client-session.mjs' }
}
$cfg = $KINDS[$Kind]
$agent = Join-Path $ProjectRoot 'scripts\pool-local-agent.mjs'
if (-not (Test-Path -LiteralPath $agent)) {
  Write-Host "[$Kind-session-sync] 未判定: 自有守护脚本不存在: $agent" -ForegroundColor Yellow
  exit 2
}

$node = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $node) {
  Write-Host "[$Kind-session-sync] 未判定: PATH 中找不到 node" -ForegroundColor Yellow
  exit 2
}

# 明确退役旧计划任务名:不再创建/刷新任何 Windows 计划任务。
if ($TaskName) {
  Write-Host "[$Kind-session-sync] 说明: $TaskName 已退役,调度改由 pool-local-agent 进程内承担" -ForegroundColor Cyan
}

if ($RunNow) {
  $syncScript = Join-Path $ProjectRoot ('scripts\' + $cfg.Script)
  if (-not (Test-Path -LiteralPath $syncScript)) {
    Write-Host "[$Kind-session-sync] 未判定: 采集脚本不存在: $syncScript" -ForegroundColor Yellow
    exit 2
  }
  Write-Host "[$Kind-session-sync] 立即执行单腿采集(不经计划任务): $($cfg.Script)"
  & $node $syncScript --json
  exit $LASTEXITCODE
}

if (-not $CheckOnly) {
  & $node $agent --install
  if ($LASTEXITCODE -ne 0) { exit 1 }
  & $node $agent --start
  if ($LASTEXITCODE -ne 0) { exit 1 }
  Start-Sleep -Seconds 2
}

Write-Host "[$Kind-session-sync] 自有守护进程状态(不依赖 Windows 计划任务):"
$status = (& $node $agent --status) -join "`n"
Write-Host $status
if ($CheckOnly) {
  if ($status -match '运行=是') { exit 0 }
  Write-Host "[$Kind-session-sync] drift: 自有守护进程未运行" -ForegroundColor Red
  exit 1
}
exit 0
# ⁠​‌​​​‌​​​‍‍‌​​‌​​​‍‍‌​​‌​‌​‌‍‍‌​​‌​‌​‌‍‍​​‌‌​‌‌‍​‌‌​‌​‌‍‍‌​​‌​‌‌‌‍‍​​‌​​‌‌‌‍‌​​‌‌‌‌‍‍‌​‌‌​‌‌‌‍‌​​​‌‌​‌⁠