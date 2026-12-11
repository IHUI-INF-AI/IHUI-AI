# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 8803(ai-service) 交付自检:跑没跑、跑的是哪份代码、号池视觉档在不在。
#
# 为什么需要它:ai-service 是「改了不重启就继续跑旧代码」的形态,
# /api/ai-marking/models 里带 build(本文件 mtime)与 source(pool/catalog),
# 一眼就能对上「线上代码 == 工作区代码」,不用去翻进程和日志。
#
# 用法:pwsh -File deploy\local-prod\verify-ai-prod.ps1

$ErrorActionPreference = 'Stop'
$Port = 8803
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$ApiDir = Join-Path $Root 'apps\api'
$AiFile = Join-Path $Root 'apps\ai-service\app\routers\ai_marking.py'

$listener = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -First 1
if (-not $listener) {
    Write-Host ("[FAIL] {0} 没有实例在听" -f $Port)
    exit 1
}

$token = $null
if (Test-Path -LiteralPath $ApiDir) {
    Push-Location $ApiDir
    try {
        $token = (& npx tsx --env-file=.env -e "import { getSystemAccessToken } from './src/utils/system-access-token.ts'; getSystemAccessToken().then(t=>console.log(t))" 2>$null | Select-Object -Last 1)
    } finally {
        Pop-Location
    }
}
if (-not $token) {
    Write-Host '[FAIL] 拿不到系统访问令牌,无法自检(检查 apps/api/.env)'
    exit 2
}

$payload = Invoke-RestMethod -Uri ("http://127.0.0.1:{0}/api/ai-marking/models" -f $Port) `
    -Headers @{ Authorization = "Bearer $token" } -TimeoutSec 60

$fileTime = if (Test-Path -LiteralPath $AiFile) { (Get-Item -LiteralPath $AiFile).LastWriteTime } else { $null }
# Invoke-RestMethod 会把 ISO 时间串自动转成 DateTime,所以比时间点而不是比字符串
$buildTime = $null
try { if ($payload.build) { $buildTime = [datetime]$payload.build } } catch { $buildTime = $null }

$poolIds = @($payload.models | Where-Object { $_.source -eq 'pool' } | ForEach-Object { $_.id })
$buildText = if ($buildTime) { $buildTime.ToString('yyyy-MM-dd HH:mm:ss') } else { 'unknown' }
$fileText = if ($fileTime) { $fileTime.ToString('yyyy-MM-dd HH:mm:ss') } else { 'unknown' }
Write-Host ("pid={0} build={1} 工作区={2}" -f $listener.OwningProcess, $buildText, $fileText)
Write-Host ("号池视觉档 {0} 个: {1}" -f $poolIds.Count, ($poolIds -join ', '))

$fresh = $buildTime -and $fileTime -and ([math]::Abs(($buildTime - $fileTime).TotalSeconds) -le 2)
if (-not $fresh) {
    Write-Host '[WARN] 线上 build 与工作区文件时间不一致:改动没装车,跑 restart-ai-prod.ps1'
    exit 3
}
if ($poolIds.Count -eq 0) {
    Write-Host '[WARN] 清单里没有号池档:检查 ai_model_config 的视觉探测状态与数据库连通'
    exit 4
}
Write-Host '[OK] 线上代码与工作区一致,且号池视觉档已生效'
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
