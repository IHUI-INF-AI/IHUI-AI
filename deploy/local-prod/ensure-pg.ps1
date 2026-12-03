# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 数据库自愈：5432 不通时把 postgresql 服务拉回来。
#
# 为什么需要：2026-12-03 夜间 PG 在恢复态卡了二十多分钟（fsync 370 秒、startup 进程
# CPU 零增量），8802 的每个请求都报 `the database system is starting up`，全站 502。
# 服务壳在长恢复时会被服务管理器判超时标成 Stopped，但 postmaster 进程其实还在跑。
#
# 判活只认 psql `select 1`，不认 Get-Service —— 服务壳的 Running/Stopped 会撒谎。
# 处置只有一条：先等（恢复态可能自己在跑完），等不到就把残留进程清掉再 Start-Service。
$ErrorActionPreference = 'Continue'

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Psql = 'C:\Program Files\PostgreSQL\18\bin\psql.exe'
$Svc = 'postgresql-x64-18'

function Write-Log([string]$Text) {
  Add-Content -LiteralPath (Join-Path $LogDir 'pg-ensure.log') -Value ("{0:o} {1}" -f (Get-Date), $Text)
}

function Test-Pg {
  if (-not (Test-Path -LiteralPath $Psql)) { return $false }
  $env:PGPASSWORD = 'ihui_dev_d6412937d5e397bc'
  try {
    & $Psql -h 127.0.0.1 -U ihui -d ihui -t -c 'select 1' 2>$null | Out-Null
    return ($LASTEXITCODE -eq 0)
  } catch {
    return $false
  }
}

$Mutex = $null
$Held = $false
try { $Mutex = New-Object System.Threading.Mutex($false, 'Global\IHUIPgEnsure') } catch {
  try { $Mutex = New-Object System.Threading.Mutex($false, 'Local\IHUIPgEnsure') } catch { $Mutex = $null }
}
if ($Mutex) {
  try { $Held = $Mutex.WaitOne(0) } catch { $Held = $false }
  if (-not $Held) { exit 0 }
}

try {
  if (Test-Pg) { Write-Log 'ok'; exit 0 }

  # 不通：先看服务状态，给它一点时间自己恢复。
  $svc = Get-Service -Name $Svc -ErrorAction SilentlyContinue
  Write-Log ("5432 不通（服务状态: {0}），等 30 秒" -f $(if ($svc) { $svc.Status } else { '不存在' }))
  Start-Sleep -Seconds 30
  if (Test-Pg) { Write-Log 'ok（等待期间自行恢复）'; exit 0 }

  # 还不行：清掉残留 postgres 进程，再交给服务管理器拉起。
  # 只动本机 postgresql-x64-18 的进程，不碰其它实例。
  $procs = Get-CimInstance Win32_Process -Filter "Name='postgres.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like '*IHUI-PGDATA*' -or $_.CommandLine -like '*postgresql-x64-18*' }
  foreach ($p in $procs) {
    try { Stop-Process -Id $p.ProcessId -Force -ErrorAction Stop; Write-Log "停残留 postgres PID $($p.ProcessId)" } catch { }
  }
  Start-Sleep -Seconds 5
  try {
    Start-Service -Name $Svc -ErrorAction Stop
    Write-Log '已 Start-Service'
  } catch {
    Write-Log "Start-Service 失败: $($_.Exception.Message)"
  }

  # 恢复可能还要几十秒，最多等 180 秒。
  $deadline = (Get-Date).AddSeconds(180)
  while ((Get-Date) -lt $deadline) {
    if (Test-Pg) { Write-Log '恢复成功（select 1 通过）'; exit 0 }
    Start-Sleep -Seconds 10
  }
  Write-Log '180 秒仍未恢复 —— 需要人工介入'
  exit 2
} finally {
  if ($Mutex) {
    if ($Held) { try { [void]$Mutex.ReleaseMutex() } catch { } }
    try { $Mutex.Dispose() } catch { }
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
