# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 2026-12-09 立,同日 15:10 修正:判据从「health 2.5s 超时即重启」改为「端口真死才重启」。
#
# 事故链(2026-12-09 实测,日志 svc-api-watchdog.log):
#   12:18–13:21 期间本脚本按「curl 2.5s 超时 + 连续 2 次失败」判死,重启蓝绿实例 17 次。
#   每次重启触发优雅关停(bullmq/scheduler 各 5s 超时)约 10–15s,期间路由器仍把流量
#   打向该色 ⇒ 用户看到「网络连接异常/网关超时」。健康实例被当成死实例反复重启,
#   越重启越慢,形成周期性窗口。
#   判据错在:把「响应慢」当成「进程死」。重启只能治「进程不在」,治不了「进程忙」。
#
# 现在的三层判据:
#   1) TCP 端口连不上(真死)      ⇒ 连续 3 轮(约 90s)才重启;路由器本就按连接失败切色。
#   2) TCP 可连但 /api/health 超时 ⇒ 只记录「响应慢」;连续 30 分钟(60 轮)才重启一次。
#   3) /api/auth/me 失败          ⇒ 只记录,永不据此重启。
# 预算:每色每 60 分钟最多重启 1 次(状态文件落盘),任何抖动都不会再变成重启循环。
# 零成本:纯本机 PowerShell + curl,无外部依赖、不产生任何费用。

$ErrorActionPreference = 'SilentlyContinue'

. (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'scripts\lib\nssm-path.ps1')
$Nssm = Get-IhuiNssmExePath
$LogPath = 'D:\DevEnv\logs\svc-api-watchdog.log'
$StatePath = 'D:\DevEnv\ihui-prod\deploy\run\api-watchdog-state.json'
$IntervalSec = 30
$HttpTimeoutSec = 6
$DeadThreshold = 3
$ZombieThreshold = 60
$RestartCooldownMin = 60
$Ports = @{ blue = 8842; green = 8843 }

function Write-WdLog([string]$Message) {
  $line = '[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -LiteralPath $LogPath -Value $line -Encoding utf8
}

function Test-Tcp([int]$Port) {
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $iar = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
    if (-not $iar.AsyncWaitHandle.WaitOne(1500, $false)) { return $false }
    $client.EndConnect($iar)
    return $true
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

function Test-Http([int]$Port, [string]$Path) {
  $raw = & curl.exe -sS -m $HttpTimeoutSec --noproxy '*' -o NUL -w '%{http_code}' "http://127.0.0.1:$Port$Path" 2>$null
  $code = ($raw | Out-String).Trim()
  return ($code -match '^[1-5][0-9][0-9]$')
}

function Get-SvcStatus([string]$Color) {
  $service = "IHUI-API-$($Color.ToUpper())"
  return (& $Nssm status $service | Out-String).Trim()
}

function Read-RestartState {
  $state = @{}
  if (Test-Path -LiteralPath $StatePath) {
    try {
      $obj = Get-Content -LiteralPath $StatePath -Raw -Encoding UTF8 | ConvertFrom-Json
      foreach ($color in @('blue', 'green')) {
        if ($obj.$color) { $state[$color] = [datetime]::Parse([string]$obj.$color) }
      }
    } catch {}
  }
  return $state
}

function Save-RestartState($state) {
  $obj = @{}
  foreach ($key in $state.Keys) { $obj[$key] = $state[$key].ToString('o') }
  $obj | ConvertTo-Json | Set-Content -LiteralPath $StatePath -Encoding utf8
}

function Restart-Instance([string]$Color) {
  $service = "IHUI-API-$($Color.ToUpper())"
  $state = Read-RestartState
  $last = $state[$Color]
  if ($last -and ((Get-Date) - $last).TotalMinutes -lt $RestartCooldownMin) {
    Write-WdLog ("{0} 需要重启但预算用尽(上次 {1},冷却 {2} 分钟),跳过" -f $Color, $last.ToString('HH:mm:ss'), $RestartCooldownMin)
    return $false
  }
  $status = Get-SvcStatus $Color
  Write-WdLog "重启 $Color (service=$service status=$status)"
  if ($status -eq 'SERVICE_RUNNING' -or $status -eq 'SERVICE_START_PENDING') {
    & $Nssm restart $service | Out-Null
  } elseif ($status -eq 'SERVICE_STOPPED') {
    & $Nssm start $service | Out-Null
  } else {
    return $false
  }
  $state[$Color] = Get-Date
  Save-RestartState $state
  return $true
}

if (-not (Test-Path -LiteralPath (Split-Path -Parent $LogPath))) {
  New-Item -ItemType Directory -Path (Split-Path -Parent $LogPath) -Force | Out-Null
}
if (-not (Test-Path -LiteralPath (Split-Path -Parent $StatePath))) {
  New-Item -ItemType Directory -Path (Split-Path -Parent $StatePath) -Force | Out-Null
}

Write-WdLog "守护启动 interval=${IntervalSec}s httpTimeout=${HttpTimeoutSec}s deadThreshold=$DeadThreshold zombieThreshold=$ZombieThreshold cooldown=${RestartCooldownMin}min mode=tcp+health"

$dead = @{ blue = 0; green = 0 }
$slow = @{ blue = 0; green = 0 }

while ($true) {
  foreach ($color in @('blue', 'green')) {
    $port = $Ports[$color]
    $status = Get-SvcStatus $color

    # 启动/停止过渡期不探活:此刻 503 是 warmup 的正常表现,不是故障。
    if ($status -ne 'SERVICE_RUNNING') {
      Write-WdLog "$color 跳过本轮(status=$status)"
      $dead[$color] = 0
      $slow[$color] = 0
      continue
    }

    if (-not (Test-Tcp $port)) {
      $dead[$color]++
      $slow[$color] = 0
      Write-WdLog "$color 端口不可连 ($($dead[$color])/$DeadThreshold) port=$port"
      if ($dead[$color] -ge $DeadThreshold) {
        if (Restart-Instance $color) { Start-Sleep -Seconds 45 }
        $dead[$color] = 0
      }
      continue
    }

    $dead[$color] = 0
    if (-not (Test-Http $port '/api/health')) {
      $slow[$color]++
      Write-WdLog "$color health 超时 ($($slow[$color])/$ZombieThreshold,仅记录) port=$port"
      if ($slow[$color] -ge $ZombieThreshold) {
        if (Restart-Instance $color) { Start-Sleep -Seconds 45 }
        $slow[$color] = 0
      }
    } else {
      if ($slow[$color] -gt 0) {
        Write-WdLog "$color health 恢复响应 (port=$port)"
        $slow[$color] = 0
      }
      if (-not (Test-Http $port '/api/auth/me')) {
        Write-WdLog "$color 业务探活失败(仅记录,不重启) port=$port"
      }
    }
  }
  Start-Sleep -Seconds $IntervalSec
}
