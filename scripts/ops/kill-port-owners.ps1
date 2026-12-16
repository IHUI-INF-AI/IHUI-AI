#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 端口监听者盘点 / 回收（2026-12-15 立）
#
# 为什么要有这个：
#   Windows 允许同一端口被多个进程同时监听（SO_REUSEADDR）。实测 8801 上挂了两个
#   next dev，其中一个在系统会话（Session 0）里跑旧代码，浏览器请求随机落到它上面，
#   于是"代码改了、进程也重启了，页面还是旧内容"，排查时被误判成编译缓存没刷新。
#
# 用法：
#   pwsh -File scripts/ops/kill-port-owners.ps1 -Port 8801            # 只盘点，不动手（默认）
#   pwsh -File scripts/ops/kill-port-owners.ps1 -Port 8801 -Apply      # 逐个结束
#
# 判据：只有 -Apply 才 kill；系统会话里的进程需要管理员权限，脚本会点名而不是硬试。

[CmdletBinding()]
param(
  [Parameter(Mandatory = $true)][int]$Port,
  [switch]$Apply
)

$ErrorActionPreference = 'Stop'

function Get-Listeners([int]$p) {
  if (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue) {
    $conn = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
    if ($conn) { return @($conn | ForEach-Object { [int]$_.OwningProcess } | Where-Object { $_ -gt 0 } | Sort-Object -Unique) }
    return @()
  }
  $owners = @()
  foreach ($line in (netstat -ano | Select-String -Pattern ":$p\s+.*LISTENING")) {
    $parts = ($line.Line -split '\s+') | Where-Object { $_ }
    if ($parts.Count -lt 5) { continue }
    $v = 0
    if ([int]::TryParse([string]$parts[-1], [ref]$v) -and $v -gt 0) { $owners += $v }
  }
  return @($owners | Sort-Object -Unique)
}

$owners = @(Get-Listeners $Port)
if ($owners.Count -eq 0) {
  Write-Host "端口 $Port 当前没有监听者。" -ForegroundColor DarkGray
  exit 0
}

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole(
  [Security.Principal.WindowsBuiltInRole]::Administrator
)

Write-Host "端口 $Port 的监听者（$($owners.Count) 个）:" -ForegroundColor Cyan
$rows = @()
foreach ($ownerPid in $owners) {
  $proc = Get-Process -Id $ownerPid -ErrorAction SilentlyContinue
  if (-not $proc) { continue }
  $session = ''
  try { $session = [string]$proc.SessionId } catch { $session = '?' }
  $started = '未知'
  try { $started = $proc.StartTime.ToString('MM-dd HH:mm:ss') } catch { $started = '读不到(需管理员)' }
  $cmd = ''
  try {
    $cmd = (Get-CimInstance Win32_Process -Filter "ProcessId=$ownerPid" -ErrorAction Stop).CommandLine
  } catch {
    $cmd = '读不到(需管理员)'
  }
  if ($cmd -and $cmd.Length -gt 150) { $cmd = $cmd.Substring(0, 150) + '…' }
  $rows += [pscustomobject]@{
    PID     = $ownerPid
    Process = $proc.ProcessName
    Session = $session
    Started = $started
    Command = $cmd
  }
}
$rows | Format-Table -AutoSize -Wrap | Out-String -Width 200 | Write-Host

if (-not $Apply) {
  Write-Host '以上只是盘点。要结束它们，加 -Apply 再跑一次。' -ForegroundColor DarkGray
  exit 0
}

$failed = @()
foreach ($row in $rows) {
  try {
    Stop-Process -Id $row.PID -Force -ErrorAction Stop
    Write-Host "已结束 PID=$($row.PID)" -ForegroundColor Green
  } catch {
    $failed += $row.PID
    Write-Host "结束失败 PID=$($row.PID)：$($_.Exception.Message)" -ForegroundColor Yellow
  }
}

Start-Sleep -Seconds 2
$left = @(Get-Listeners $Port)
if ($left.Count -eq 0) {
  Write-Host "端口 $Port 已清空。" -ForegroundColor Green
  exit 0
}

Write-Host "端口 $Port 仍被 PID=$($left -join ',') 占用。" -ForegroundColor Red
if (-not $isAdmin) {
  Write-Host '当前不是管理员会话 —— 系统会话（Session 0）里的进程只有管理员能停：' -ForegroundColor Yellow
  Write-Host '  以管理员身份打开 PowerShell 后再跑一次本脚本（带 -Apply）。' -ForegroundColor Yellow
} else {
  Write-Host '已是管理员仍清不掉，说明该进程被服务/守护拉起：先停对应服务，或重启机器后再跑。' -ForegroundColor Yellow
}
exit 1
