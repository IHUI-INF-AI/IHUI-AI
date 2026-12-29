#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 2026-12-09 立:API 实例「进程 + 业务」双层自愈守护。
#
# 立因(实测两轮):
#   ① 实例运行几分钟后 /api/auth/me 挂 8s+，同一时刻 /api/health 仍 200/20ms ——
#     只探 health 发现不了「业务路由卡死」。
#   ② 反过来的坑:启动窗口内 under-pressure 会对业务路由回 503(实测 /api/auth/me
#      在启动第 1 秒返回 FST_UNDER_PRESSURE),若守护按 me 判死活,就会把一个
#      「正在正常 warmup」的实例反复重启,越重启越起不来。
#
# 因此判据拆成两层:
#   - /api/health :判进程存活。health 不查业务表、启动窗口也 200 ⇒ 它挂=进程真死。
#   - /api/auth/me:判业务链路。401 即健康;失败只记录,绝不据此重启。
# 只有 health 连续 2 次失败才重启该色;启动中的实例(START_PENDING)直接跳过本轮。
#
# 判活口径:任何 1xx-5xx 的 HTTP 状态码都算「在正常处理路由」;curl 超时/连接失败才算失败。
# 零成本:纯本机 PowerShell + curl,无外部依赖、不产生任何费用。

$ErrorActionPreference = 'SilentlyContinue'

$Nssm = 'C:\windows\system32\nssm.exe'
$LogPath = 'D:\DevEnv\logs\svc-api-watchdog.log'
$IntervalSec = 30
$ProbeTimeoutSec = 2.5
$FailThreshold = 2
$Ports = @{ blue = 8842; green = 8843 }

function Write-WdLog([string]$Message) {
  $line = '[{0}] {1}' -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Message
  Add-Content -LiteralPath $LogPath -Value $line -Encoding utf8
}

function Test-Http([int]$Port, [string]$Path) {
  $raw = & curl.exe -sS -m $ProbeTimeoutSec --noproxy '*' -o NUL -w '%{http_code}' "http://127.0.0.1:$Port$Path" 2>$null
  $code = ($raw | Out-String).Trim()
  return ($code -match '^[1-5][0-9][0-9]$')
}

function Get-SvcStatus([string]$Color) {
  $service = "IHUI-API-$($Color.ToUpper())"
  return (& $Nssm status $service | Out-String).Trim()
}

function Restart-Instance([string]$Color) {
  $service = "IHUI-API-$($Color.ToUpper())"
  $status = Get-SvcStatus $Color
  Write-WdLog "重启 $Color (service=$service status=$status)"
  if ($status -eq 'SERVICE_RUNNING' -or $status -eq 'SERVICE_START_PENDING') {
    & $Nssm restart $service | Out-Null
  } elseif ($status -eq 'SERVICE_STOPPED') {
    & $Nssm start $service | Out-Null
  }
}

if (-not (Test-Path -LiteralPath (Split-Path -Parent $LogPath))) {
  New-Item -ItemType Directory -Path (Split-Path -Parent $LogPath) -Force | Out-Null
}

Write-WdLog "守护启动 interval=${IntervalSec}s timeout=${ProbeTimeoutSec}s threshold=$FailThreshold mode=health+me"

$fail = @{ blue = 0; green = 0 }

while ($true) {
  foreach ($color in @('blue', 'green')) {
    $port = $Ports[$color]
    $status = Get-SvcStatus $color

    # 启动/停止过渡期不探活:此刻 503 是 warmup 的正常表现,不是故障。
    if ($status -ne 'SERVICE_RUNNING') {
      Write-WdLog "$color 跳过本轮(status=$status)"
      continue
    }

    if (-not (Test-Http $port '/api/health')) {
      $fail[$color]++
      Write-WdLog "$color 进程探活失败 ($($fail[$color])/$FailThreshold) port=$port"
      if ($fail[$color] -ge $FailThreshold) {
        Restart-Instance $color
        $fail[$color] = 0
        Start-Sleep -Seconds 30
      }
    } else {
      if ($fail[$color] -gt 0) {
        Write-WdLog "$color 进程恢复响应 (port=$port)"
        $fail[$color] = 0
      }
      if (-not (Test-Http $port '/api/auth/me')) {
        Write-WdLog "$color 业务探活失败(仅记录,不重启) port=$port"
      }
    }
  }
  Start-Sleep -Seconds $IntervalSec
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
