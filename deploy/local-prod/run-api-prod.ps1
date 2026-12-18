# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 本机生产 API 启动器（Windows 服务/手动均可调用）。
# 读取 apps/api/.env + apps/api/.env.production.local，强制生产档位。
$ErrorActionPreference = 'Stop'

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

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { 'C:\IHUI-AI' }
$ApiRoot = if ($env:IHUI_API_ROOT) {
  $env:IHUI_API_ROOT
} elseif (Test-Path -LiteralPath 'C:\IHUI-AI\.tmp\prod-api-wt\apps\api\src\index.ts') {
  'C:\IHUI-AI\.tmp\prod-api-wt\apps\api'
} else {
  Join-Path $Root 'apps\api'
}
$Node = 'C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2-6\node.exe'
if (-not (Test-Path -LiteralPath $Node)) {
  $Node = 'C:\Program Files\nodejs\node.exe'
}
if (-not (Test-Path -LiteralPath $Node)) {
  throw "run-api-prod.ps1: Node 未找到"
}

$envFile = Join-Path $ApiRoot '.env.production.local'
$baseEnvFile = Join-Path $ApiRoot '.env'

# 8801 的 /api 反代目标是 8802（构建产物写死），而 8802 是 Windows portproxy
# 指向 8805 API。IP Helper（iphlpsvc）停掉后 portproxy 监听会消失，页面所有 /api
# 都变成 429/连接拒绝；API 启动时顺手把这条依赖服务拉起来，避免“API 活着但网页全挂”。
$iphlp = Get-Service -Name 'iphlpsvc' -ErrorAction SilentlyContinue
if ($iphlp -and $iphlp.Status -ne 'Running') {
  try {
    Start-Service -Name 'iphlpsvc' -ErrorAction Stop
    Write-Host "[IHUI-API] 已启动 IP Helper（恢复 8802 → 8805 端口转发）"
  } catch {
    Write-Host "[IHUI-API] IP Helper 启动失败：$($_.Exception.Message)"
  }
}
# portproxy 规则在 IP Helper 重启后会从监听表消失（规则仍在配置里）。
# 显式重挂一次 8802 → 8805，保证 8801 构建产物里的 /api 反代目标始终可达。
try {
  & netsh interface portproxy delete v4tov4 listenport=8802 listenaddress=127.0.0.1 *> $null
  & netsh interface portproxy add v4tov4 listenport=8802 listenaddress=127.0.0.1 connectport=8805 connectaddress=127.0.0.1 *> $null
  Write-Host '[IHUI-API] 已重挂 8802 → 8805 端口转发'
} catch {
  Write-Host "[IHUI-API] 8802 端口转发重挂失败：$($_.Exception.Message)"
}
# 启动前先清掉调用方可能带进来的旧鉴权/连接变量。否则 Node 的 dotenv 不会覆盖
# 已存在的进程变量,生产进程会继承旧 JWT_SECRET,和 ai-service 签不出同一张内部票。
foreach ($key in @('JWT_SECRET', 'AGENT_WEBHOOK_SECRET', 'INTERNAL_SERVICE_AUTH_MODE', 'DATABASE_URL', 'DATABASE_APP_URL', 'REDIS_URL')) {
  [Environment]::SetEnvironmentVariable($key, $null, 'Process')
}
# 先读开发档 .env(数据库、JWT、Redis 等共用配置),再读生产档覆盖。
# 两个文件都按“文件值优先”写入进程环境,避免继承旧值。
foreach ($file in @($baseEnvFile, $envFile)) {
  if (Test-Path -LiteralPath $file) {
    Get-Content -LiteralPath $file | ForEach-Object {
      $line = $_.Trim()
      if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
        $idx = $line.IndexOf('=')
        $key = $line.Substring(0, $idx).Trim()
        $value = $line.Substring($idx + 1).Trim()
        [Environment]::SetEnvironmentVariable($key, $value, 'Process')
      }
    }
  }
}

$env:NODE_ENV = 'production'
$env:ZCODE_RUNTIME_ENV = 'production'
# .env 里这一项可能是空值；空字符串会绕过 zod 的默认值，生产档必须在
# ticket/dual/legacy 中选一个。生产启动器固定落 ticket（与 ai-service 内部票同档）。
if (-not $env:INTERNAL_SERVICE_AUTH_MODE) {
  $env:INTERNAL_SERVICE_AUTH_MODE = 'ticket'
}
$port = if ($env:IHUI_API_PORT) { [int]$env:IHUI_API_PORT } else { 8802 }
$env:PORT = "$port"

# 启动前清端口（2026-12-06 立）：旧 api 若在系统会话(Session 0)里跑，本脚本的调用者
# 用系统级计划任务时拥有完整令牌才能停它；留着它会让新进程 EADDRINUSE 直接起不来，
# 而站点表现为「进程换了、代码没换」，排查时极难对上号。与 ensure-web-prod 的 Stop-Web8801 同款。
$existing = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
if ($existing) {
  foreach ($ownerPid in ($existing.OwningProcess | Select-Object -Unique)) {
    try {
      Stop-Process -Id $ownerPid -Force -ErrorAction Stop
      Write-Host "[IHUI-API] 停旧 $port PID $ownerPid"
    } catch {
      Write-Host "[IHUI-API] 停旧 $port PID $ownerPid 失败: $($_.Exception.Message)"
    }
  }
  Start-Sleep -Seconds 2
}

$indexTs = Join-Path $ApiRoot 'src\index.ts'
if (-not (Test-Path -LiteralPath $indexTs)) {
  throw "run-api-prod.ps1: API 入口不存在: $indexTs"
}
Set-Location $ApiRoot
Write-Host "[IHUI-API] production start root=$ApiRoot port=$port node=$Node"
& $Node --import tsx $indexTs
exit $LASTEXITCODE
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
