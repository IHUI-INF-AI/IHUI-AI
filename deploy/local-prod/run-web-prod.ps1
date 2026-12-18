# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 本机生产 Web 启动器（Windows 服务/手动均可调用）。
# 要求 apps/web/.next 已由 scripts/build-next-prod.ps1 完成生产构建。
$ErrorActionPreference = 'Stop'

# 生产实例独占一个产物目录 .next-prod（2026-12-03 定案）。
# 为什么不再用默认 .next：并行会话直接 `next build`（默认输出就是 apps/web/.next）
# 会在线上服务脚下抽地板，实测两次把 BUILD_ID/routes-manifest 抽空、8801 当场起不来。
# 物理分目录后，任何人的构建写 .next 都与线上无关；本实例只认 .next-prod，
# 由 deploy/local-prod/build-web-safely.ps1 校验完整后原子切换进来。
$env:IHUI_BUILD_DIST = '.next-prod'

# 自隐藏兜底：不管调用方用什么方式拉起（Start-Process 只要带 -RedirectStandard* 就会强制新建
# 可见控制台、-WindowStyle Hidden 被忽略），第一个动作就把自己的控制台窗口藏起来，
# 桌面上不再留下 pwsh 黑框。GetConsoleWindow 为 0 表示本就没有控制台（CreateNoWindow），直接跳过。
try {
  if (-not ('IHUI.ConsoleHide' -as [type])) {
    Add-Type -Namespace IHUI -Name ConsoleHide -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
'@
  }
  $h = [IHUI.ConsoleHide]::GetConsoleWindow()
  if ($h -ne [IntPtr]::Zero) { [void][IHUI.ConsoleHide]::ShowWindow($h, 0) }
} catch { }

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$Node = 'C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2-6\node.exe'
if (-not (Test-Path -LiteralPath $Node)) {
  $Node = 'C:\Program Files\nodejs\node.exe'
}
if (-not (Test-Path -LiteralPath $Node)) {
  throw "run-web-prod.ps1: Node 未找到"
}

$web = Join-Path $Root 'apps\web'
if (-not (Test-Path -LiteralPath (Join-Path $web '.next-prod\BUILD_ID'))) {
  throw "run-web-prod.ps1: .next-prod/BUILD_ID 不存在，请先运行 deploy/local-prod/build-web-safely.ps1"
}

$port = if ($env:IHUI_WEB_PORT) { [int]$env:IHUI_WEB_PORT } else { 8801 }
$hostAddr = if ($env:IHUI_WEB_HOST) { $env:IHUI_WEB_HOST } else { '0.0.0.0' }

# 浏览器端同源：/api 与 /ws 由 next start 的 rewrites 反代到 API。
# 注意：rewrites 的 destination 在 `next build` 时就被写进 routes-manifest.json，
# 启动时再改 IHUI_API_PROXY_TARGET 不会生效（2026-12-07 实测：web 8804 仍把 /api
# 打到旧 8802，新接口 404，页面却看起来正常）。这里按 API 端口算出期望值并核对
# 构建产物，对不上直接拒绝启动，避免“进程换了、代码没换”的假切换。
$apiPort = if ($env:IHUI_API_PORT) { [int]$env:IHUI_API_PORT } else { 8802 }
# 反代目标以显式 IHUI_API_PROXY_TARGET 为准，否则按 API 端口推导；两者必须与构建产物
# 完全一致。此前只用端口推导，导致调用方明明传了 8805 目标，仍被按默认 8802 判失败。
$expectedApiBase = if ($env:IHUI_API_PROXY_TARGET) {
  $env:IHUI_API_PROXY_TARGET.TrimEnd('/')
} else {
  "http://127.0.0.1:$apiPort"
}
$env:IHUI_API_PROXY_TARGET = $expectedApiBase
$routesManifest = Join-Path $web '.next-prod\routes-manifest.json'
if (Test-Path -LiteralPath $routesManifest) {
  $manifest = Get-Content -LiteralPath $routesManifest -Raw | ConvertFrom-Json
  $apiRule = @($manifest.rewrites.beforeFiles + $manifest.rewrites.afterFiles) |
    Where-Object { $_.source -eq '/api/:path*' } | Select-Object -First 1
  $expectedDestination = "$expectedApiBase/api/:path*"
  if (-not $apiRule -or $apiRule.destination -ne $expectedDestination) {
    throw "run-web-prod.ps1: .next-prod 的 /api 反代目标是 '$($apiRule.destination)'，与期望 '$expectedDestination' 不一致。请用 IHUI_API_PROXY_TARGET=$expectedApiBase 重新构建后再启动。"
  }
}

# 显式清空旧构建可能残留的绝对 API 地址；真实构建期值由 scripts/build-next-prod.ps1 负责。
$env:NEXT_PUBLIC_API_BASE_URL = ''
$env:NEXT_PUBLIC_WS_BASE_URL = ''

$nextBin = Join-Path $web 'node_modules\next\dist\bin\next'
if (-not (Test-Path -LiteralPath $nextBin)) {
  throw "run-web-prod.ps1: Next 启动器不存在: $nextBin"
}
Set-Location $web

# 2026-12-15 立（实测事故）：node 的标准输出必须在本层落盘，不能指望上层调用方的
# `cmd /c start /b ... 1>>out` 重定向。那次 `start /b` 拿不到可依附的控制台，子进程
# stdout 句柄失效，node 写第一行日志就同步阻塞 —— 进程在、端口 Listen、事件循环冻死、
# 日志不增长，健康检查因此判「新产物起不来」并回滚，把完全正常的产物误杀。
# 现在由本脚本自己打开追加句柄，进程生命周期内一直有效。
$logDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$outLog = Join-Path $logDir 'web-prod.out.log'
# 2026-12-15 实测事故：上一个实例（或任何继承 stdout 句柄的残留进程）没退干净时，
# `*>> $outLog` 会在打开句柄那一步抛 "being used by another process"，
# 整个启动器还没执行到 node 就退出 —— 端口没人监听，线上直接不可用。
# 日志文件名不该成为服务可用性的前置条件：能写原名就写，写不了退到带时间戳的名字。
try {
  $probe = [System.IO.File]::Open($outLog, 'OpenOrCreate', 'Write', 'None')
  $probe.Close()
} catch {
  $outLog = Join-Path $logDir (('web-prod-{0}.out.log') -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
  Write-Host "[IHUI-WEB] 旧日志被占用，本次改写 $outLog"
}
Write-Host "[IHUI-WEB] production start root=$Root host=$hostAddr port=$port"
Write-Host "[IHUI-WEB] dist=$env:IHUI_BUILD_DIST log=$outLog"
& $Node $nextBin start -H $hostAddr -p $port *>> $outLog
exit $LASTEXITCODE
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
