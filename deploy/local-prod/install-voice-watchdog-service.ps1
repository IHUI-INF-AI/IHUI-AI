# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​​​​‌‍‍​​‌‌​‌‍‌​‌​‌‌​​‍‍‌​​‌​‌‌‌‍‍​‌​‌​‌‌​‌‍‍‌‌​​‌‌​‌​‍‍‌​‌‌​‌‌‌‍‍‌​​​‌​​‍‍‌‌​‌‌​​‌‍‍​‌​‌‌​‌‌‌‌‍‍‌‌​​​​‌‍‌​‌‌‌​‌‌​​‍​‌​‍​​​‌‍‌​‌​​‌‌‌‌‍​‌‌​​​​‌‍​‌‌​‌‌​​‍​‌​​​​‌​‍​‌‌​​‌‌​‍‌​‌​​​‌​​‍​​‌​‌​​‌‍‌​‌​‌‌​‌‍​‌‌‌​‌​​‍‌‌​‌‌​‌​‍​‌​‌​​​​‍​‌‌​​‌‌​‍‌​​‍‌​‌​​‌​‍‌​‌‌​​‌‌‍​‌‌​​​‌​‍​​​‌‌​‍‌​‌​‌​‌​⁠

# 将语音自愈从任务计划程序迁到 NSSM 常驻服务（幂等，可重复执行）。
# 生产实测：SYSTEM 计划任务在会话 0 桌面堆紧张时会卡在进程启动阶段，2 分钟后被强杀；
# NSSM 常驻服务由 NSSM 启动单个长驻 pwsh 进程，不再每次另起控制台进程。
param(
  [string]$ServiceName = 'IHUI-VOICE-STACK',
  [string]$Nssm = '',
  [string]$Pwsh = ''
)

$ErrorActionPreference = 'Stop'
$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$Script = Join-Path $PSScriptRoot 'ensure-voice-stack-service.ps1'
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

if (-not $Nssm) {
  $candidates = @(
    'C:\DevEnv\tools\nssm\nssm-2.24\win64\nssm.exe',
    (Join-Path $Root 'tools\nssm\nssm-2.24\win64\nssm.exe')
  )
  $Nssm = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if (-not $Nssm -or -not (Test-Path -LiteralPath $Nssm)) { throw '找不到 nssm.exe，可用 -Nssm 指定路径' }
if (-not $Pwsh) {
  $cmd = Get-Command pwsh.exe -ErrorAction SilentlyContinue
  $Pwsh = if ($cmd) { $cmd.Source } else { 'C:\Program Files\PowerShell\7\pwsh.exe' }
}
if (-not (Test-Path -LiteralPath $Pwsh)) { throw "找不到 pwsh.exe: $Pwsh" }
if (-not (Test-Path -LiteralPath $Script)) { throw "找不到看护脚本: $Script" }

$exists = [bool](Get-Service -Name $ServiceName -ErrorAction SilentlyContinue)
if ($exists) {
  & $Nssm stop $ServiceName | Out-Null
  & $Nssm remove $ServiceName confirm | Out-Null
  Start-Sleep -Milliseconds 500
}

$argsLine = "-NoProfile -ExecutionPolicy Bypass -File `"$Script`" -IntervalSeconds 30"
& $Nssm install $ServiceName $Pwsh $argsLine | Out-Null
& $Nssm set $ServiceName AppDirectory $Root | Out-Null
& $Nssm set $ServiceName AppNoConsole 0 | Out-Null
& $Nssm set $ServiceName AppThrottle 1500 | Out-Null
& $Nssm set $ServiceName AppRestartDelay 2000 | Out-Null
& $Nssm set $ServiceName AppExit Default Restart | Out-Null
& $Nssm set $ServiceName AppStdout (Join-Path $LogDir 'voice-watchdog.out.log') | Out-Null
& $Nssm set $ServiceName AppStderr (Join-Path $LogDir 'voice-watchdog.err.log') | Out-Null
& $Nssm set $ServiceName Start SERVICE_AUTO_START | Out-Null
& $Nssm set $ServiceName DisplayName 'IHUI Voice Stack Watchdog' | Out-Null
& $Nssm set $ServiceName Description 'IHUI 实时语音栈常驻自愈（8808 健康探测与拉起）' | Out-Null

# 计划任务由常驻服务取代：留着会在会话 0 桌面堆紧张时继续卡死、每次最长占用 2 分钟。
foreach ($taskName in 'IHUI-Voice-Stack', 'IHUI-Voice-Stack-Boot') {
  $t = Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  if ($t) {
    Unregister-ScheduledTask -TaskName $taskName -Confirm:$false
    Write-Output ("removed scheduled task: " + $taskName)
  }
}

& $Nssm start $ServiceName | Out-Null
Write-Output ("service installed and started: " + $ServiceName)