# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 评测专用 ai-service 实例（默认 8814）。
#
# 为什么需要它（2026-12-16 定）：
#   生产栈的 8803 由看门狗 + 签到常驻任务共同守护，而并行会话的构建/部署一持锁就会重启整套服务。
#   评估一条用例要跑 10~40 轮工具调用、好几分钟，几乎必然撞上一次重启 ⇒ 读数里塞满
#   WinError 10061「目标计算机积极拒绝」，看起来像模型不会调用工具，实际是评估被打断。
#   评测侧必须与部署侧解耦：独立端口、独立进程、独立日志，谁重启生产都不影响读数。
#
# 与生产实例的唯一差别是端口与调度开关（schedule_enabled=false，不重复跑定时任务）；
# 其余代码、.env、模型路由完全一致，所以读数对生产有代表性。
#
# 用法：pwsh -NoProfile -File deploy\local-prod\run-ai-eval.ps1 [-Port 8814]
#   - 已有实例在听该端口 ⇒ 让位退出 0
#   - 起不来会在 logs\ai-eval.err.log 里留 traceback

param(
  [int]$Port = 8814
)

$ErrorActionPreference = 'Stop'

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { 'C:\IHUI-AI' }
$AiDir = if ($env:IHUI_AI_ROOT) { $env:IHUI_AI_ROOT } else { Join-Path $Root 'apps\ai-service' }
$VenvRoot = Join-Path $AiDir '.venv'
$Python = Join-Path $VenvRoot 'Scripts\python.exe'
$LogDir = Join-Path $Root 'logs'
$OutLog = Join-Path $LogDir 'ai-eval.out.log'
$ErrLog = Join-Path $LogDir 'ai-eval.err.log'
$PidFile = Join-Path $LogDir 'ai-eval.pid'

function Get-PortOwnerPids([int]$port) {
  $owners = @()
  try {
    $owners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 })
  } catch { $owners = @() }
  if ($owners.Count -gt 0) { return $owners }
  $fallback = @()
  foreach ($line in @((& "$env:SystemRoot\System32\netstat.exe" -ano 2>$null) | Select-String ":$port " | Select-String 'LISTENING')) {
    $cols = ($line.ToString().Trim() -split '\s+')
    if ($cols.Count -ge 5 -and $cols[-1] -match '^\d+$') { $fallback += [int]$cols[-1] }
  }
  return @($fallback | Where-Object { $_ -gt 0 } | Select-Object -Unique)
}

if (-not (Test-Path -LiteralPath $Python)) { throw "run-ai-eval.ps1: Python 未找到：$Python" }
if (-not (Test-Path -LiteralPath (Join-Path $AiDir 'app\main.py'))) { throw "run-ai-eval.ps1: 找不到 app/main.py：$AiDir" }

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# 端口已有人在听 —— 无论是不是契约形态，评测实例都不去抢（这是专供端口，不做生产那套收敛）
if ((@(Get-PortOwnerPids $Port)).Count -gt 0) { exit 0 }

# 评测实例不挂定时任务：避免与生产实例重复跑签到、新闻刷新、全表同步
$env:SCHEDULE_ENABLED = 'false'
$env:CHECKIN_SCHEDULER_ENABLED = 'false'
$env:DB_SYNC_SCHEDULER_ENABLED = 'false'
$env:IHUI_EVAL_PORT = "$Port"
# 2026-12-17(P0-1 评测影子沙箱):via-agent 产品分评测要覆盖写盘/执行类用例而不碰仓库 ——
# 影子工作区由 golden runner 每用例清空重建;只有评测实例开这个开关,生产(8803)不开。
$env:AGENT_EVAL_SHADOW = '1'
# 评测实例只测主链：关闭成功后记忆提炼/GraphRAG/Skill 自进化/meta_learner 自评后台任务，
# 避免它们继续调用默认辅助模型制造噪声与拖慢进程退出。
$env:AGENT_POST_RUN_LEARNING_ENABLED = 'false'
if (-not $env:AGENT_EVAL_SHADOW_WORKSPACE) {
  $env:AGENT_EVAL_SHADOW_WORKSPACE = Join-Path $Root '.ihui-agent\state\fc-eval-workspace'
}
# 2026-12-20: 账号池网关全自动解析,不再写死 8802。
# 8802 是开发 API / 端口转发的入口,会被并发会话的 dev-stack 重启打断;8805 是长期
# 在线的生产 API。评测实例启动前统一调用共享解析器探测真实健康的 @ihui/api 账号池
# 网关(首选 8805,失败自动兜底 8802),并把 auto 交给 ai-service,让它在运行中连接
# 断开时也能自动重探切换,不再需要人手动改 --base-url。
if (-not $env:ACCOUNT_POOL_GATEWAY_BASE -or $env:ACCOUNT_POOL_GATEWAY_BASE -eq 'auto') {
  if ($env:IHUI_EVAL_ACCOUNT_POOL_BASE) {
    $gatewayBase = $env:IHUI_EVAL_ACCOUNT_POOL_BASE
    if ($gatewayBase -notmatch '/v1/?$') { $gatewayBase = $gatewayBase.TrimEnd('/') + '/v1' }
    $env:ACCOUNT_POOL_GATEWAY_BASE = $gatewayBase
  } else {
    $resolveCode = 1
    $resolved = $null
    Push-Location -LiteralPath $AiDir
    try {
      $resolved = & $Python -m app.core.account_pool_gateway --env-file (Join-Path $AiDir '.env') --timeout 2 2>$null
      $resolveCode = $LASTEXITCODE
    } finally {
      Pop-Location
    }
    if ($resolveCode -ne 0 -or -not $resolved) {
      throw 'run-ai-eval.ps1: 账号池网关自动探测失败（候选 8805/8802 均不可用）'
    }
    $env:ACCOUNT_POOL_GATEWAY_BASE = 'auto'
    Write-Output "account_pool_gateway=auto initial=$((@($resolved) | Select-Object -First 1).ToString().Trim())"
  }
}
# 评测实例固定走账号池 relay 通道:auto 会在运营池快照刷新后对 doubao 切到 pool 票,
# 而 pool 票不支持 admin 号池的 doubao/... 渠道句柄,表现为部分用例突然
# MODEL_NOT_CONFIGURED(2026-12-17 实测)。relay 用服务端 key 走同一 admin 号池,
# 全程一致;调用方显式给了 ACCOUNT_POOL_TRANSPORT 则尊重显式值。
if (-not $env:ACCOUNT_POOL_TRANSPORT) {
  $env:ACCOUNT_POOL_TRANSPORT = 'relay'
}

$args = @(
  '-m', 'uvicorn', 'app.main:app',
  '--app-dir', $AiDir,
  '--host', '127.0.0.1',
  '--port', "$Port",
  '--log-level', 'info'
)
$p = Start-Process -FilePath $Python -ArgumentList $args -WorkingDirectory $AiDir `
  -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput $OutLog -RedirectStandardError $ErrLog
Set-Content -LiteralPath $PidFile -Value $p.Id -Encoding ascii
Write-Output "started pid=$($p.Id) port=$Port"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
