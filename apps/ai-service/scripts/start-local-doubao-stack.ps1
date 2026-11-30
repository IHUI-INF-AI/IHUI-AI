# 启动「本机豆包账号 → IHUI AI 对话」本地栈。
#
# 只负责补缺失进程，不杀已有实例：
#   8808  豆包桥（apps/ai-service/scripts/local_doubao_bridge.py）
#   8825  专用 ai-service（D:\IHUI-Work\ma-api，加载 doubao-web/豆包）
#   8824  UI→AI 鉴权桥（apps/ai-service/scripts/local_ui_auth_bridge.py，指向 8825）
#   8826  UI→API 鉴权桥（同一脚本，指向 8812；总管产物面板/会话列表走这条）
#
# 前提：8802（C:\IHUI-AI API，账号池）与 8813（Web）已存在；本脚本不启动它们。
# 依赖 PostgreSQL：pg 服务未运行时会先拉起。
$ErrorActionPreference = 'Stop'

$Root = (Resolve-Path (Join-Path $PSScriptRoot '..\..\..')).Path
$AiDir = Join-Path $Root 'apps\ai-service'
$Python = Join-Path $AiDir '.venv\Scripts\python.exe'
$PythonW = Join-Path $AiDir '.venv\Scripts\pythonw.exe'
$LogDir = Join-Path $Root '.tmp'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$EnvFile = Join-Path $AiDir '.env'
$EnvMap = @{}
foreach ($line in Get-Content -LiteralPath $EnvFile) {
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        $EnvMap[$matches[1]] = $matches[2].Trim()
    }
}
$providers = $EnvMap['LLM_PROVIDERS'] | ConvertFrom-Json
$Doubao = $providers.doubao_web
if (-not $Doubao) { throw '.env 的 LLM_PROVIDERS 缺少 doubao_web' }
$ApiKey = [string]$Doubao.api_key
$ApiSecret = [string]$EnvMap['DOUBAO_WEB_API_SECRET']
$JwtSecret = [string]$EnvMap['JWT_SECRET']
if (-not $ApiKey) { throw '.env 的 doubao_web.api_key 为空' }
if (-not $ApiSecret) { throw '.env 的 DOUBAO_WEB_API_SECRET 为空' }

function Test-Port([int]$Port) {
    return [bool](Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)
}

$pg = Get-Service postgresql-x64-18 -ErrorAction SilentlyContinue
if ($pg -and $pg.Status -ne 'Running') {
    Start-Service postgresql-x64-18
}
for ($i = 0; $i -lt 30; $i++) {
    if (Test-Port 5432) { break }
    Start-Sleep -Seconds 1
}

if (-not (Test-Port 8802)) { Write-Warning '8802 (C:\IHUI-AI API 账号池) 未运行，豆包桥会 502' }
if (-not (Test-Port 8812)) { Write-Warning '8812 (D:\IHUI-Work API) 未运行，总管工具面不可用' }
if (-not (Test-Port 8813)) { Write-Warning '8813 (Web) 未运行，UI 无法验收' }

# 8808 豆包桥
if (-not (Test-Port 8808)) {
    $env:DOUBAO_BRIDGE_API_KEY = $ApiKey
    $env:DOUBAO_BRIDGE_API_SECRET = $ApiSecret
    Start-Process -FilePath $PythonW -ArgumentList (Join-Path $AiDir 'scripts\local_doubao_bridge.py') `
        -WorkingDirectory $Root -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'doubao-bridge.out.log') `
        -RedirectStandardError (Join-Path $LogDir 'doubao-bridge.err.log')
}

# 8825 专用 AI 服务
if (-not (Test-Port 8825)) {
    $env:DOUBAO_WEB_API_SECRET = $ApiSecret
    Start-Process -FilePath $PythonW -ArgumentList @(
        '-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', '8825'
    ) -WorkingDirectory $AiDir -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'ai-8825.out.log') `
        -RedirectStandardError (Join-Path $LogDir 'ai-8825.err.log')
}

# 8824 UI 鉴权桥：令牌过期就重签；桥已在跑则不动，避免打断页面
$TokenFile = Join-Path $LogDir 'jwt-long.txt'
$NeedToken = $true
if (Test-Path -LiteralPath $TokenFile) {
    $age = (Get-Date) - (Get-Item -LiteralPath $TokenFile).LastWriteTime
    if ($age.TotalDays -lt 29) { $NeedToken = $false }
}
if ($NeedToken) {
    if (-not $JwtSecret) { throw '.env 的 JWT_SECRET 为空，无法签本地 UI 令牌' }
    $env:JWT_SECRET = $JwtSecret
    if ($EnvMap['LOCAL_UI_USER_ID']) { $env:LOCAL_UI_USER_ID = [string]$EnvMap['LOCAL_UI_USER_ID'] }
    & $Python (Join-Path $AiDir 'scripts\make_local_jwt.py') $TokenFile | Out-Null
}
$env:UI_AI_BRIDGE_UPSTREAM = 'http://127.0.0.1:8825'
$env:UI_AI_BRIDGE_TOKEN_FILE = $TokenFile
$env:UI_AI_BRIDGE_PORT = '8824'
if (-not (Test-Port 8824)) {
    Start-Process -FilePath $PythonW -ArgumentList (Join-Path $AiDir 'scripts\local_ui_auth_bridge.py') `
        -WorkingDirectory $Root -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'ui-ai-bridge.out.log') `
        -RedirectStandardError (Join-Path $LogDir 'ui-ai-bridge.err.log')
}

# 8826 UI→API 鉴权桥：总管产物面板、会话列表等 /api 请求走 8812；浏览器旧 cookie 过期时
# 由本地 JWT 覆盖 Authorization，避免右侧出现「登录已过期 / Failed to fetch」。
$env:UI_AI_BRIDGE_UPSTREAM = 'http://127.0.0.1:8812'
$env:UI_AI_BRIDGE_TOKEN_FILE = $TokenFile
$env:UI_AI_BRIDGE_PORT = '8826'
if (-not (Test-Port 8826)) {
    Start-Process -FilePath $PythonW -ArgumentList (Join-Path $AiDir 'scripts\local_ui_auth_bridge.py') `
        -WorkingDirectory $Root -WindowStyle Hidden `
        -RedirectStandardOutput (Join-Path $LogDir 'ui-api-bridge.out.log') `
        -RedirectStandardError (Join-Path $LogDir 'ui-api-bridge.err.log')
}

Start-Sleep -Seconds 3
foreach ($p in 8808, 8825, 8824, 8826) {
    if (Test-Port $p) { Write-Output ("{0} listening" -f $p) } else { Write-Output ("{0} NOT listening" -f $p) }
}
