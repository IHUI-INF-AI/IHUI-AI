# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​​​​‌‍‍​​‌‌​‌‍‌​‌​‌‌​​‍‍‌​​‌​‌‌‌‍‍​‌​‌​‌‌​‌‍‍‌‌​​‌‌​‌​‍‍‌​‌‌​‌‌‌‍‍‌​​​‌​​‍‍‌‌​‌‌​​‌‍‍​‌​‌‌​‌‌‌‌‍‍‌‌​​​​‌‍‌​‌‌‌​‌‌​​‍​‌​‍​​​‌‍‌​‌​​‌‌‌‌‍​‌‌​​​​‌‍​‌‌​‌‌​​‍​‌​​​​‌​‍​‌‌​​‌‌​‍‌​‌​​​‌​​‍​​‌​‌​​‌‍‌​‌​‌‌​‌‍​‌‌‌​‌​​‍‌‌​‌‌​‌​‍​‌​‌​​​​‍​‌‌​​‌‌​‍‌​​‍‌​‌​​‌​‍‌​‌‌​​‌‌‍​‌‌​​​‌​‍​​​​‌‌​‍‌​‌​‌​‌​⁠

# 语音栈常驻看护入口（NSSM 服务 IHUI-VOICE-STACK 调用）。
#
# 为什么不再用任务计划程序：2026-12-28 现场实测生产机 SYSTEM 计划任务在会话 0
# 桌面堆紧张时，多个任务（含本语音自愈）会卡在新进程启动阶段（1~3 线程、0 CPU），
# 直到 PT2M 被任务计划程序以 0x41306 强杀，8808 掉线时根本拉不起来。
# 改为 NSSM 常驻服务后由 NSSM 拉起单个长驻 PowerShell 7 进程，进程内每 30 秒调用
# 一次 ensure-voice-stack.ps1（单次自愈逻辑唯一真相源不变），不再依赖计划任务启动。
param(
  [int]$IntervalSeconds = 30
)

$ErrorActionPreference = 'Continue'
$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$One = Join-Path $PSScriptRoot 'ensure-voice-stack.ps1'
if ($env:IHUI_VOICE_WATCH_INTERVAL_SECONDS) {
  try { $IntervalSeconds = [Math]::Max(10, [int]$env:IHUI_VOICE_WATCH_INTERVAL_SECONDS) } catch { }
}
if ($IntervalSeconds -lt 10) { $IntervalSeconds = 10 }

function Rotate-WatchLog {
  $file = Join-Path $LogDir 'voice-stack.log'
  try {
    if ((Test-Path -LiteralPath $file) -and (Get-Item -LiteralPath $file).Length -gt 5MB) {
      $archive = Join-Path $LogDir 'archive'
      New-Item -ItemType Directory -Force -Path $archive | Out-Null
      $dest = Join-Path $archive ('voice-stack.{0}.log' -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
      Move-Item -LiteralPath $file -Destination $dest -Force
      Get-ChildItem -LiteralPath $archive -Filter 'voice-stack.*.log' |
        Sort-Object LastWriteTime -Descending | Select-Object -Skip 10 | Remove-Item -Force
    }
  } catch { }
}

while ($true) {
  Rotate-WatchLog
  try {
    & $One
  } catch {
    try {
      Add-Content -LiteralPath (Join-Path $LogDir 'voice-stack.log') -Value (
        "{0:o} watchdog error: {1}" -f (Get-Date), $_.Exception.Message
      )
    } catch { }
  }
  Start-Sleep -Seconds $IntervalSeconds
}