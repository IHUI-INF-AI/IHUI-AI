#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 登录链路健康哨兵（零成本，纯本机）
# 目的：登录页依赖 /api/auth/oauth-status 决定"渲染哪些第三方按钮"。
# 该端点一旦因 Redis/PG 连接半开而挂死，前台表现就是"登录框一个按钮都没有"。
# 本脚本每 2 分钟探一次：本机 API + 公网 API + 公网首页；
# 连续 2 次不通才动服务（避免偶发抖动误重启）：本机不通→重启 IHUI-API-GREEN；
# 本机通但公网不通→重启 Cloudflared。
$ErrorActionPreference = 'Stop'
$log = 'D:\DevEnv\logs\login-health-watch.log'
$stateFile = 'D:\DevEnv\logs\login-health-watch.state.json'

function Write-Log([string]$msg) {
  $line = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + ' ' + $msg
  Add-Content -LiteralPath $log -Value $line -Encoding utf8
  if ((Get-Item -LiteralPath $log).Length -gt 512000) {
    $tail = Get-Content -LiteralPath $log -Tail 800
    Set-Content -LiteralPath $log -Value $tail -Encoding utf8
  }
}

function Probe([string]$url, [int]$timeoutSec) {
  $sw = [System.Diagnostics.Stopwatch]::StartNew()
  try {
    $r = Invoke-WebRequest -Uri $url -TimeoutSec $timeoutSec -UseBasicParsing
    $sw.Stop()
    return @{ ok = ($r.StatusCode -eq 200); ms = $sw.ElapsedMilliseconds; err = '' }
  } catch {
    $sw.Stop()
    return @{ ok = $false; ms = $sw.ElapsedMilliseconds; err = $_.Exception.Message }
  }
}

$state = @{ apiFail = 0; tunnelFail = 0 }
if (Test-Path -LiteralPath $stateFile) {
  try { $state = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json } catch {}
}

$local = Probe 'http://127.0.0.1:8843/api/auth/oauth-status' 6
$pubApi = Probe 'https://www.aizhs.top/api/auth/oauth-status' 12
$pubHome = Probe 'https://www.aizhs.top/' 12

# 本机健康 = 200 且 <5s（软超时兜底后正常应 <2s）
$localOk = $local.ok -and ($local.ms -lt 5000)
$pubOk = $pubApi.ok -and $pubHome.ok

if ($localOk) { $state.apiFail = 0 } else { $state.apiFail = [int]$state.apiFail + 1 }
if ($pubOk) { $state.tunnelFail = 0 } elseif ($localOk) { $state.tunnelFail = [int]$state.tunnelFail + 1 } else { $state.tunnelFail = 0 }

Write-Log ("local={0}/{1}ms publicApi={2}/{3}ms publicHome={4}/{5}ms apiFail={6} tunnelFail={7}" -f $local.ok, $local.ms, $pubApi.ok, $pubApi.ms, $pubHome.ok, $pubHome.ms, $state.apiFail, $state.tunnelFail)

if ($state.apiFail -ge 2) {
  Write-Log 'ACTION restart IHUI-API-GREEN (oauth-status 连续两次不通)'
  Restart-Service IHUI-API-GREEN -Force -ErrorAction Continue
  Start-Sleep -Seconds 12
  $after = Probe 'http://127.0.0.1:8843/api/auth/oauth-status' 8
  Write-Log ("AFTER restart ok={0} ms={1}" -f $after.ok, $after.ms)
  $state.apiFail = 0
} elseif ($state.tunnelFail -ge 2) {
  Write-Log 'ACTION restart Cloudflared (本机正常但公网连续两次不通)'
  Restart-Service Cloudflared -Force -ErrorAction Continue
  Start-Sleep -Seconds 6
  $after = Probe 'https://www.aizhs.top/' 12
  Write-Log ("AFTER tunnel ok={0} ms={1}" -f $after.ok, $after.ms)
  $state.tunnelFail = 0
}

$state | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding utf8
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
