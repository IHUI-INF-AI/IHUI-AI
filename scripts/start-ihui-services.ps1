# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 计划任务实际用 Windows PowerShell 5.1 调起；保持 5.1 兼容
# 启动/自愈 IHUI api(8802) 与 ai-service(8803) —— 计划任务 IHUI-Services 的执行体。
# 立因(2026-11-30):本机两服务从未装成 Windows 服务,重启/登录后不运行 ⇒
# 号池的 10 分钟自动回灌腿(trae-session-sync 等)与保活 sweep 全部停摆,
# 本机登录账号丢失后无人自愈 —— 本次"掉号"事故的直接放大器。
# 设计:幂等。端口已在监听 ⇒ 什么都不做;不在 ⇒ 拉起对应进程(隐藏窗口,日志落盘)。
# 由计划任务在「登录时 + 每 5 分钟」反复调起,等价于一个极简 supervisor。
$ErrorActionPreference = 'Stop'
# 仓根自适应:经 C:\IHUI-AI 锚点或物理路径调起都能解析(不写死中文路径)
$Root = Split-Path -Parent $PSScriptRoot
$LogDir = Join-Path $Root '.ihui-agent\logs'
if (-not (Test-Path $LogDir)) { New-Item -ItemType Directory -Path $LogDir -Force | Out-Null }
$Stamp = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'

function Test-Port($p) {
  return [bool](Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)
}

# ── api(8802):pnpm --filter @ihui/api dev(node --watch + tsx,与日常开发同形态)──
if (-not (Test-Port 8802)) {
  # 单实例保护：已有 api dev 根进程时不再叠加；不主动杀，避免误伤 node --watch 的短暂重启。
  $apiRoots = @(Get-CimInstance Win32_Process -Filter "Name = 'cmd.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine -match '@ihui/api dev' })
  if ($apiRoots.Count -gt 1) {
    $newest = $apiRoots | Sort-Object CreationDate -Descending | Select-Object -First 1
    foreach ($r in $apiRoots | Where-Object { $_.ProcessId -ne $newest.ProcessId }) {
      Write-Output "[$Stamp] 清理重复 api 进程 PID=$($r.ProcessId)"
      & taskkill.exe /PID $r.ProcessId /T /F 2>$null | Out-Null
    }
    $apiRoots = @($newest)
  }
  $apiInProgress = $false
  if ($apiRoots.Count -eq 1) {
    Write-Output "[$Stamp] api 已在运行/启动中(8802 未监听),跳过本次拉起"
    $apiInProgress = $true
  }
  if (-not $apiInProgress) {
    $pnpm = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
    if (-not $pnpm) { $pnpm = Get-Command pnpm -ErrorAction SilentlyContinue }
    if ($pnpm) {
      $logTag = Get-Date -Format 'yyyyMMdd-HHmmss'
      $apiLog = Join-Path $LogDir "api-dev-$logTag.log"
      Start-Process -FilePath $pnpm.Source -ArgumentList '--filter','@ihui/api','dev' `
        -WorkingDirectory $Root -WindowStyle Hidden `
        -RedirectStandardOutput $apiLog -RedirectStandardError (Join-Path $LogDir "api-dev-$logTag.err.log") | Out-Null
      Write-Output "[$Stamp] api 已拉起(日志: $apiLog)"
    } else {
      Write-Output "[$Stamp] [supervisor][ERROR] PATH 里找不到 pnpm,api 无法拉起"
    }
  }
}

# ── ai-service(8803):uv run --no-sync uvicorn(必须 --no-sync,见项目记忆)──
if (-not (Test-Port 8803)) {
  $uv = Get-Command uv.exe -ErrorAction SilentlyContinue
  if (-not $uv) { $uv = Get-Command uv -ErrorAction SilentlyContinue }
  if ($uv) {
    $aiDir = Join-Path $Root 'apps\ai-service'
    $logTag = Get-Date -Format 'yyyyMMdd-HHmmss'
    $aiLog = Join-Path $LogDir "ai-service-$logTag.log"
    Start-Process -FilePath $uv.Source -ArgumentList 'run','--no-sync','uvicorn','app.main:app','--host','0.0.0.0','--port','8803' `
      -WorkingDirectory $aiDir -WindowStyle Hidden `
      -RedirectStandardOutput $aiLog -RedirectStandardError (Join-Path $LogDir "ai-service-$logTag.err.log") | Out-Null
    Write-Output "[$Stamp] ai-service 已拉起(日志: $aiLog)"
  } else {
    Write-Output "[$Stamp] [supervisor][ERROR] PATH 里找不到 uv,ai-service 无法拉起"
  }
}

# ── 日志轮转:每类保留最近 20 份,防 supervisor 自身把盘写肥 ──
foreach ($pat in 'api-dev-*.log','api-dev-*.err.log','ai-service-*.log','ai-service-*.err.log') {
  $old = Get-ChildItem $LogDir -Filter $pat -ErrorAction SilentlyContinue | Sort-Object Name -Descending
  if ($old.Count -gt 20) { $old | Select-Object -Skip 20 | Remove-Item -Force -ErrorAction SilentlyContinue }
}

# (2026-11-30 掉号事故的教训:数据没了,进程却"健康"地空转,没有任何一层喊出来)
if (Test-Port 8802) {
  try {
    $envFile = Join-Path $Root 'apps\api\.env'
    # 显式 UTF8:PS5.1 默认 ANSI/GBK 解码会把中文注释行的换行吞成尾字节,下一行被并进注释(2026-11-30 实测)
    $dbUrl = (Get-Content $envFile -Encoding UTF8 | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1) -replace '^DATABASE_URL=',''
    if ($dbUrl) {
      $node = (Get-Command node -ErrorAction SilentlyContinue).Source
      if ($node) {
        $probeMjs = @'
import fs from 'node:fs'
const envFile = process.env.IHUI_ENV_FILE
const url = process.env.IHUI_DB_URL || fs.readFileSync(envFile, 'utf8').match(/^DATABASE_URL=(.+)$/m)[1].trim()
const pg = (await import(process.env.IHUI_PG_MOD)).default
const sql = pg(url, { max: 1 })
const r = await sql`SELECT count(*)::int n FROM ai_relay_account_pool WHERE is_enabled`
console.log('ENABLED=' + r[0].n)
await sql.end()
process.exit(0)
'@
        $probePath = Join-Path $LogDir 'pool-empty-probe.mjs'
        [IO.File]::WriteAllText($probePath, $probeMjs)
        $pgMod = Get-ChildItem (Join-Path $Root 'node_modules\.pnpm') -Directory -Filter 'postgres@*' | Select-Object -First 1
        if ($pgMod) {
          $env:IHUI_ENV_FILE = $envFile
          $env:IHUI_PG_MOD = 'file:///' + ((Join-Path $pgMod.FullName 'node_modules\postgres\src\index.js') -replace '\\','/')
          $out = (& $node $probePath 2>&1 | Out-String)
          $m = [regex]::Match($out, 'ENABLED=(\d+)')
          if ($m.Success) {
            $n = [int]$m.Groups[1].Value
            $flag = Join-Path $Root '.ihui-agent\state\pool-empty-warning.json'
            if ($n -eq 0) {
              $payload = @{ at = (Get-Date -Format 'o'); enabledAccounts = 0; why = 'api 在跑但号池 0 个启用号,疑似库被重建/数据丢失' } | ConvertTo-Json
              $st = Split-Path $flag
              if (-not (Test-Path $st)) { New-Item -ItemType Directory -Path $st -Force | Out-Null }
              Set-Content -Path $flag -Value $payload -Encoding utf8
              Write-Output "[$Stamp] [supervisor][WARN] 号池 0 启用号 —— 已落 $flag"
            } elseif (Test-Path $flag) {
              Remove-Item $flag -Force  # 恢复即清旗
            }
          }
        }
      }
    }
  } catch {
    Write-Output "[$Stamp] [supervisor] 号池空转自检异常(不影响拉起): $($_.Exception.Message)"
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
