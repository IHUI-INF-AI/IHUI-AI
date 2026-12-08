# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

﻿#requires -Version 7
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

# ── 真·无窗口拉起 ──
# 为什么不用 Start-Process:其 -WindowStyle Hidden 走的是 SW_HIDE,而 Windows 11 把默认终端
# 委派给 Windows Terminal 后,Terminal 会忽略 SW_HIDE 照样弹出可见窗口(本机 2026-12-05 实测:
# 每 5 分钟堆一个 pnpm dev 黑窗,25 分钟堆了 13 个)。
# CREATE_NO_WINDOW(0x08000000) 根本不创建控制台窗口,也就不经过任何终端宿主,
# 与"默认终端应用程序"这个系统设置彻底解耦 —— 代码层根治,不再依赖注册表兜底。
function Start-HiddenProcess {
  param(
    [Parameter(Mandatory)][string]$FilePath,
    [string[]]$ArgumentList = @(),
    [string]$WorkingDirectory = (Get-Location).Path,
    [Parameter(Mandatory)][string]$OutLog,
    [Parameter(Mandatory)][string]$ErrLog
  )
  $quoted = foreach ($a in $ArgumentList) {
    if ($a -match '[\s"]') { '"' + ($a -replace '"', '\"') + '"' } else { $a }
  }
  # 用 cmd 承载并自行追加重定向,避免 PS 管道的异步读事件随脚本退出而丢失日志
  $cmdLine = '/d /c ""' + $FilePath + '" ' + ($quoted -join ' ') + ' 1>> "' + $OutLog + '" 2>> "' + $ErrLog + '""'
  $psi = New-Object System.Diagnostics.ProcessStartInfo
  $psi.FileName = $env:ComSpec
  $psi.Arguments = $cmdLine
  $psi.WorkingDirectory = $WorkingDirectory
  $psi.UseShellExecute = $false
  $psi.CreateNoWindow = $true
  # 三流全部重定向:CreateNoWindow 保证不建控制台窗口(与默认终端设置无关),
  # 重定向再切断对父进程句柄的继承 —— 否则长期运行的 dev server 会让调用方的输出管道
  # 一直不关闭,supervisor 卡死在这个函数里不返回(2026-12-05 实测)。
  # cmd 内部已 1>>/2>> 落盘,这两个管道不会有数据,无需读取。
  $psi.RedirectStandardInput = $true
  $psi.RedirectStandardOutput = $true
  $psi.RedirectStandardError = $true
  $p = [System.Diagnostics.Process]::Start($psi)
  $p.StandardInput.Close()
  return $p.Id
}

# ── 已有同型实例就不再叠加 ──
# 2026-12-05 事故:api 因死链(apps/api/src/db/douyin-workspace-queries.ts 被误删)起不来,
# 端口永远不监听,supervisor 每 5 分钟又拉一个,半天堆了 13 个 node --watch 和 13 个黑窗。
# 只要还有实例活着就先交给它,连续失败由它自己的日志暴露,不再无脑叠进程。
function Test-ApiDevAlive {
  # 兼容两种拉起形态:supervisor 自己的 `node --watch-path=src --import tsx src/index.ts`,
  # 以及 dev-stack-launch.mjs 起的 `node --import tsx src/index.ts`(无 --watch-path)。
  # 早期只认前者,导致 dev-stack 已拉起的实例看不见,supervisor 又会叠一个。
  $p = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'tsx' -and $_.CommandLine -match 'src[\\/]index\.ts' }
  return [bool]$p
}

function Test-AiServiceAlive {
  $p = Get-CimInstance Win32_Process -Filter "Name IN ('python.exe','python3.exe')" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -match 'uvicorn' -and $_.CommandLine -match 'app\.main:app' }
  return [bool]$p
}

# ── api(8802):pnpm --filter @ihui/api dev(node --watch + tsx,与日常开发同形态)──
if (-not (Test-Port 8802)) {
  if (Test-ApiDevAlive) {
    Write-Output "[$Stamp] [supervisor] 8802 未监听但已有 api dev 实例存活,不重复拉起(查 .ihui-agent\logs 里的启动日志定位为何未监听)"
  } else {
    $pnpm = Get-Command pnpm.cmd -ErrorAction SilentlyContinue
    if (-not $pnpm) { $pnpm = Get-Command pnpm -ErrorAction SilentlyContinue }
    if ($pnpm) {
      $logTag = Get-Date -Format 'yyyyMMdd-HHmmss'
      $apiLog = Join-Path $LogDir "api-dev-$logTag.log"
      $apiPid = Start-HiddenProcess -FilePath $pnpm.Source `
        -ArgumentList '--filter','@ihui/api','dev' `
        -WorkingDirectory $Root `
        -OutLog $apiLog `
        -ErrLog (Join-Path $LogDir "api-dev-$logTag.err.log")
      Write-Output "[$Stamp] api 已拉起(PID $apiPid,日志: $apiLog)"
    } else {
      Write-Output "[$Stamp] [supervisor][ERROR] PATH 里找不到 pnpm,api 无法拉起"
    }
  }
}

# ── ai-service(8803):venv python -m uvicorn 优先,回落 uv run --no-sync uvicorn ──
# 2026-12-05:本机 uv 只装在第三方运行时目录、不在 PATH,直呼 uv 必失败;venv 是项目自带
# 等价入口(解析顺序与 scripts/ensure-ai-service-residency.mjs 的 pickRuntime 一致)。
if (-not (Test-Port 8803)) {
  if (Test-AiServiceAlive) {
    Write-Output "[$Stamp] [supervisor] 8803 未监听但已有 ai-service 实例存活,不重复拉起"
  } else {
    $aiDir = Join-Path $Root 'apps\ai-service'
    $logTag = Get-Date -Format 'yyyyMMdd-HHmmss'
    $aiLog = Join-Path $LogDir "ai-service-$logTag.log"
    $venvPy = Join-Path $aiDir '.venv\Scripts\python.exe'
    if (Test-Path -LiteralPath $venvPy) {
      $aiPid = Start-HiddenProcess -FilePath $venvPy `
        -ArgumentList '-m','uvicorn','app.main:app','--host','0.0.0.0','--port','8803' `
        -WorkingDirectory $aiDir `
        -OutLog $aiLog `
        -ErrLog (Join-Path $LogDir "ai-service-$logTag.err.log")
      Write-Output "[$Stamp] ai-service 已拉起(venv python,PID $aiPid,日志: $aiLog)"
    } else {
      $uv = Get-Command uv.exe -ErrorAction SilentlyContinue
      if (-not $uv) { $uv = Get-Command uv -ErrorAction SilentlyContinue }
      if ($uv) {
        $aiPid = Start-HiddenProcess -FilePath $uv.Source `
          -ArgumentList 'run','--no-sync','uvicorn','app.main:app','--host','0.0.0.0','--port','8803' `
          -WorkingDirectory $aiDir `
          -OutLog $aiLog `
          -ErrLog (Join-Path $LogDir "ai-service-$logTag.err.log")
        Write-Output "[$Stamp] ai-service 已拉起(uv,PID $aiPid,日志: $aiLog)"
      } else {
        Write-Output "[$Stamp] [supervisor][ERROR] venv python 与 uv 均不可用,ai-service 无法拉起"
      }
    }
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
