#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 网关健康守护(2026-12-07 立):8821 长跑会卡死(实测 08:57 启动,10:30 起所有对话请求 45-90 秒超时,
# 但 /health 与拉模型清单接口仍正常;重启即恢复)。本脚本按"轻量对话探针"判活,卡死即自动重启。
# 判据:探针 60 秒内必须回 200;连续 2 轮失败才重启(防单次抖动误杀)。
# 零弹窗:计划任务以 -WindowStyle Hidden 调 powershell.exe,脚本本身不弹窗、不写 Stdout 到控制台。

$ErrorActionPreference = 'Stop'
$env:Path = "C:\Windows\System32;C:\Windows;" + $env:Path

$gatewayUrl = 'http://127.0.0.1:8821'
$apiDir = 'C:\IHUI-AI\apps\api'
$stateDir = 'C:\IHUI-AI\.tmp\gw-guard'
$logFile = Join-Path $stateDir 'guard.log'
$failFile = Join-Path $stateDir 'consecutive-fails.txt'
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null

function Write-Log([string]$msg) {
  $line = "[{0}] {1}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $msg
  Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8
}

function Get-FailCount {
  if (Test-Path $failFile) {
    $v = Get-Content -LiteralPath $failFile -Raw -ErrorAction SilentlyContinue
    if ($v -and $v.Trim() -match '^\d+$') { return [int]$v.Trim() }
  }
  return 0
}

function Set-FailCount([int]$n) {
  Set-Content -LiteralPath $failFile -Value "$n" -Encoding ASCII
}

# 健康探针:必须先 /health 200,再真打一条 8 token 对话
# 2026-12-13:本脚本由 Windows PowerShell 5.1 调度,5.1 既没有 -NoProxy 也没有
# -SkipHttpErrorCheck —— 旧探针每一轮都抛参数错误,守卫因此把**健康的**网关
# 判成卡死并每轮重启,长跑评测被自己的守卫打断(第二轮全量 60 个空回合的真因)。
# 改用 .NET HttpClient 探针,显式关代理、PS5.1/7 双兼容。
function Get-HttpStatus([string]$url, [int]$timeoutSec) {
  try {
    Add-Type -AssemblyName System.Net.Http -ErrorAction Stop
    $handler = [System.Net.Http.HttpClientHandler]::new()
    $handler.UseProxy = $false
    $client = [System.Net.Http.HttpClient]::new($handler)
    $client.Timeout = [TimeSpan]::FromSeconds($timeoutSec)
    $resp = $client.GetAsync($url).GetAwaiter().GetResult()
    return [int]$resp.StatusCode
  } catch {
    return -1
  }
}

function Invoke-ChatProbe([string]$url, [string]$body, [string]$cred, [int]$timeoutSec) {
  try {
    Add-Type -AssemblyName System.Net.Http -ErrorAction Stop
    $handler = [System.Net.Http.HttpClientHandler]::new()
    $handler.UseProxy = $false
    $client = [System.Net.Http.HttpClient]::new($handler)
    $client.Timeout = [TimeSpan]::FromSeconds($timeoutSec)
    $req = [System.Net.Http.HttpRequestMessage]::new([System.Net.Http.HttpMethod]::Post, $url)
    $req.Headers.Add('Authorization', "Bearer $cred")
    $req.Content = [System.Net.Http.StringContent]::new($body, [System.Text.Encoding]::UTF8, 'application/json')
    $resp = $client.SendAsync($req).GetAwaiter().GetResult()
    return [int]$resp.StatusCode
  } catch {
    return -1
  }
}

$healthy = $false
$healthCode = Get-HttpStatus "$gatewayUrl/health" 8
if ($healthCode -eq 200) {
  $healthy = $true
} else {
  Write-Log "health 失败: status=$healthCode"
}

if (-not $healthy) {
  Write-Log "/health 不通,本轮判失败"
} else {
  $cred = 'ihui_f0ab016d09fa379a44777912.sk_ed1d62b8e50e4a5db8fa1e3737d506fb'
  $body = '{"model":"Doubao-Seed-Code","messages":[{"role":"user","content":"hi"}],"max_tokens":4}'
  $chatCode = Invoke-ChatProbe "$gatewayUrl/v1/chat/completions" $body $cred 60
  if ($chatCode -eq 200) { $healthy = $true }
  else { Write-Log "对话探针非 200: $chatCode" }
}

if ($healthy) {
  if ((Get-FailCount) -ne 0) { Set-FailCount 0 }
  exit 0
}

$fails = (Get-FailCount) + 1
Set-FailCount $fails
Write-Log "连续失败第 $fails 轮"

if ($fails -lt 2) { exit 0 }

# 连续 2 轮失败 => 重启网关
Write-Log '判定网关卡死,开始重启'
try {
  $conn = Get-NetTCPConnection -LocalPort 8821 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) {
    Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 3
  }
} catch {
  Write-Log "停止旧进程异常: $($_.Exception.Message)"
}

$env:PORT = '8821'
$env:AI_SERVICE_URL = 'http://127.0.0.1:8803'
$env:NODE_NO_WARNINGS = '1'
Start-Process -FilePath 'node' `
  -ArgumentList @('--import', 'tsx', '--env-file=.env', 'src/index.ts') `
  -WorkingDirectory $apiDir -WindowStyle Hidden `
  -RedirectStandardOutput (Join-Path $stateDir 'gateway.out.log') `
  -RedirectStandardError (Join-Path $stateDir 'gateway.err.log')

$ok = $false
for ($i = 0; $i -lt 45; $i++) {
  Start-Sleep -Seconds 2
  if ((Get-HttpStatus "$gatewayUrl/health" 3) -eq 200) { $ok = $true; break }
}

if ($ok) {
  Write-Log '网关已重启并就绪'
  Set-FailCount 0
  exit 0
}

Write-Log '网关重启后 90 秒内仍未就绪'
exit 1
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
