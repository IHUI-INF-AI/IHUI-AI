# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 2026-12-09 立:API 实例「业务路由」自愈守护。
#
# 立因(实测):实例运行几分钟后 /api/auth/me 会挂 8s+，而同一时刻 /api/health
# 仍然 200/20ms —— 旧健康探针只探 health，永远发现不了这种「业务路由卡死」。
# 路由器侧已改探 /api/auth/me（10s 一次、2s 超时、发现卡就切另一色），但两色
# 同时进入卡顿周期时路由器只能 502。这里在服务层补最后一道闸：
#   每 30s 探一次 me（不带 cookie，预期 401——有响应即健康），
#   连续 2 次超时/无响应 ⇒ 只重启该色实例（nssm restart），健康实例不动。
# 两色同时卡时先重启蓝（主色），随后自身会 Sleep 30s 再评估，避免同时重启造成
# 服务空窗叠加。
#
# 判活口径:任何 1xx-5xx 的 HTTP 状态码都算「实例在正常处理路由」；
# 只有 curl 超时/连接失败（退出码非 0、无状态码）才算失败。
# 零成本:纯本机 PowerShell + curl，无外部依赖、不产生任何费用。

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

function Test-InstanceAlive([int]$Port) {
  $raw = & curl.exe -sS -m $ProbeTimeoutSec --noproxy '*' -o NUL -w '%{http_code}' "http://127.0.0.1:$Port/api/auth/me" 2>$null
  $code = ($raw | Out-String).Trim()
  return ($code -match '^[1-5][0-9][0-9]$')
}

function Restart-Instance([string]$Color) {
  $service = "IHUI-API-$($Color.ToUpper())"
  $status = (& $Nssm status $service | Out-String).Trim()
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

Write-WdLog "守护启动 interval=${IntervalSec}s timeout=${ProbeTimeoutSec}s threshold=$FailThreshold"

$fail = @{ blue = 0; green = 0 }

while ($true) {
  foreach ($color in @('blue', 'green')) {
    $port = $Ports[$color]
    if (Test-InstanceAlive $port) {
      if ($fail[$color] -gt 0) {
        Write-WdLog "$color 恢复响应 (port=$port)"
      }
      $fail[$color] = 0
    } else {
      $fail[$color]++
      Write-WdLog "$color 探活失败 ($($fail[$color])/$FailThreshold) port=$port"
      if ($fail[$color] -ge $FailThreshold) {
        Restart-Instance $color
        $fail[$color] = 0
        Start-Sleep -Seconds 30
      }
    }
  }
  Start-Sleep -Seconds $IntervalSec
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
