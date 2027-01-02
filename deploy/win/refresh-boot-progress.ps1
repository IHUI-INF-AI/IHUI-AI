# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 开机进度页的状态刷新器：只读探测、只写 D:\DevEnv\state 的状态文件，不启动/停止任何服务。
# 每 2 分钟由计划任务 IHUI-Boot-Status-Refresh 运行；页面每 30 秒原地 refresh。

$ErrorActionPreference = 'Stop'
# Windows PowerShell 5.1 默认安全协议可能落回 TLS1.0，公网 HTTPS 探测会假失败（实测 Invoke-WebRequest 200 但脚本判 warn）。
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }

function Test-Tcp([int]$port) {
  try {
    $client = [Net.Sockets.TcpClient]::new()
    $client.Connect('127.0.0.1', $port)
    $client.Close()
    return $true
  } catch {
    return $false
  }
}

function Test-Http([string]$url) {
  try {
    return (Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 8).StatusCode -in 200, 204
  } catch {
    return $false
  }
}

$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$devenvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } elseif ([IO.Directory]::Exists('D:\DevEnv')) { 'D:\DevEnv' } else { Split-Path -Parent $repoRoot }
$stateDir = Join-Path $devenvRoot 'state'
New-Item -ItemType Directory -Force -Path $stateDir | Out-Null
$guardPath = Join-Path $stateDir 'production-guard.json'
$bootPath = Join-Path $stateDir 'boot-progress.json'
$now = (Get-Date).ToString('o')

$bluegreen = Get-Content (Join-Path $repoRoot 'deploy\run\web-bluegreen.json') -Raw -ErrorAction SilentlyContinue |
  ConvertFrom-Json
$active = if ($bluegreen.active -eq 'blue') { 'blue' } else { 'green' }
$webPort = if ($active -eq 'blue') { 8851 } else { 8852 }
$webService = if ($active -eq 'blue') { 'IHUI-WEB-BLUE' } else { 'IHUI-WEB-GREEN' }
$webRunning = (Get-Service -Name $webService -ErrorAction SilentlyContinue).Status -eq 'Running'
$webOk = $webRunning -and (Test-Http "http://127.0.0.1:$webPort/")

$postgres = Test-Tcp 8810
$apiBluegreen = Get-Content (Join-Path $repoRoot 'deploy\run\api-bluegreen.json') -Raw -ErrorAction SilentlyContinue |
  ConvertFrom-Json
$apiActive = if ($apiBluegreen.active -eq 'blue') { 'blue' } else { 'green' }
$apiPort = if ($apiActive -eq 'blue') { 8842 } else { 8843 }
$apiService = if ($apiActive -eq 'blue') { 'IHUI-API-BLUE' } else { 'IHUI-API-GREEN' }
$apiRunning = (Get-Service -Name $apiService -ErrorAction SilentlyContinue).Status -eq 'Running'
$api = $apiRunning -and (Test-Http "http://127.0.0.1:$apiPort/health")
$apiRouter = Test-Http 'http://127.0.0.1:8802/api/health'
$webRouter = Test-Http 'http://127.0.0.1:8801/'
$ai = Test-Tcp 8803
$tunnel = Test-Http 'https://www.aizhs.top/api/health'
$loopRunning = (Get-Service -Name IHUI-DEPLOYLOOP -ErrorAction SilentlyContinue).Status -eq 'Running'

$checks = @(
  @{ key = 'postgres'; name = '数据库'; status = $(if ($postgres) { 'ok' } else { 'fail' }); detail = $(if ($postgres) { '连接正常' } else { '连接失败' }); action = ''; checkedAt = $now },
  @{ key = 'api'; name = '接口服务'; status = $(if ($api) { 'ok' } else { 'fail' }); detail = $(if ($api) { '健康检查通过' } else { '健康检查失败' }); action = ''; checkedAt = $now },
  @{ key = 'web'; name = '网页服务'; status = $(if ($webOk) { 'ok' } else { 'fail' }); detail = $(if ($webOk) { '当前生产实例响应正常' } else { "生产实例 $webPort 未响应" }); action = ''; checkedAt = $now },
  @{ key = 'api-router'; name = '接口路由'; status = $(if ($apiRouter) { 'ok' } else { 'fail' }); detail = $(if ($apiRouter) { '转发正常' } else { '转发失败' }); action = ''; checkedAt = $now },
  @{ key = 'web-router'; name = '网页路由'; status = $(if ($webRouter) { 'ok' } else { 'fail' }); detail = $(if ($webRouter) { '转发正常' } else { '转发失败' }); action = ''; checkedAt = $now },
  @{ key = 'ai'; name = '智能服务'; status = $(if ($ai) { 'ok' } else { 'fail' }); detail = $(if ($ai) { '服务运行正常' } else { '服务未监听' }); action = ''; checkedAt = $now },
  @{ key = 'tunnel'; name = '公网隧道'; status = $(if ($tunnel) { 'ok' } else { 'warn' }); detail = $(if ($tunnel) { '服务运行中' } else { '公网探测失败' }); action = ''; checkedAt = $now },
  @{ key = 'deploy-loop'; name = '自动部署'; status = 'ok'; detail = $(if ($loopRunning) { '自动部署运行中' } else { '手动模式，不阻塞主站' }); action = ''; checkedAt = $now }
)

$failed = @($checks | Where-Object { $_.status -eq 'fail' })
$warned = @($checks | Where-Object { $_.status -eq 'warn' })
# 系统自带 PowerShell 5.1 默认按本地代码页读无 BOM 的 UTF-8 文件,中文会被读坏导致 JSON 解析失败;
# 本脚本会被 powershell.exe 5.1 定时调用,读写一律显式 UTF-8(写回不带 BOM)。
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$existing = $null
if (Test-Path $guardPath) {
  try {
    $existing = [System.IO.File]::ReadAllText($guardPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
  } catch {
    $existing = $null
  }
}
$problems = @()
foreach ($item in @($failed + $warned)) {
  $problems += @{ level = $(if ($item.status -eq 'fail') { 'fail' } else { 'warn' }); text = $item.detail }
}

$summary = @{
  total = 8
  ok = @($checks | Where-Object { $_.status -eq 'ok' }).Count
  warn = $warned.Count
  fail = $failed.Count
  healed = 0
}
$guard = [ordered]@{
  schema = 1
  updatedAt = $now
  lastCheckAt = $now
  phase = $(if ($failed.Count -eq 0) { 'ready' } else { 'degraded' })
  checks = $checks
  problems = $problems
  lastHeal = $(if ($existing -and $existing.lastHeal) { $existing.lastHeal } else { @{} })
  summary = $summary
}
[System.IO.File]::WriteAllText($guardPath, [string]($guard | ConvertTo-Json -Depth 8), $utf8NoBom)

if (Test-Path $bootPath) {
  $boot = [System.IO.File]::ReadAllText($bootPath, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
  if ($null -eq $boot) {
    $boot = [pscustomobject]@{ schema = 1; bootAt = $now; phase = 'unknown'; checks = @(); problems = @(); summary = @{} }
  }
  $boot | Add-Member -NotePropertyName updatedAt -NotePropertyValue $now -Force
  $boot | Add-Member -NotePropertyName lastCheckAt -NotePropertyValue $now -Force
  try {
    $bootAt = [datetime]$boot.bootAt
    $uptimeSec = [int]((New-TimeSpan -Start $bootAt -End (Get-Date)).TotalSeconds)
    $boot | Add-Member -NotePropertyName uptimeSec -NotePropertyValue $uptimeSec -Force
  } catch { }
  $boot | ConvertTo-Json -Depth 8 | ForEach-Object { [System.IO.File]::WriteAllText($bootPath, [string]$_, $utf8NoBom) }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
