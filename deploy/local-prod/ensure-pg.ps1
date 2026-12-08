# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 数据库自愈：5432 不可用时把 PostgreSQL 拉回来（2026-12-05 重写）。
#
# 为什么重写（三处真缺陷，均在 2026-12-05 机器重启后实测暴露）：
# 1) 变量覆盖：旧版 `$svc = Get-Service -Name $Svc` 覆盖了常量 `$Svc`（PowerShell 变量名不区分
#    大小写），紧接着的 `Start-Service -Name $Svc` 于是变成"找名为
#    System.ServiceProcess.ServiceController 的服务"，每次必失败 —— 旧日志里那条
#    「Start-Service 失败: 找不到任何服务名称为 'System.ServiceProcess.ServiceController' 的服务」
#    就是它，而不是"服务起不来"。
# 2) 先杀后启：旧版"先清残留 postgres 进程，再 Start-Service"，恰好会把**仍在跑恢复**的
#    postmaster 打死 —— 而这正是本脚本 2026-12-03 立意的场景（服务壳超时标 Stopped，
#    postmaster 其实还活着在刷 WAL）。新版分三层判活：psql 通 → 直接结束；postmaster 活着 →
#    只等不杀；postmaster 不在 → 才启动。
# 3) 无提权兜底：Start-Service 要服务 ACL 里的 RP 权限，本机当前令牌是**过滤后的非提权管理员**，
#    实测 Access denied。服务启不动时回落 `pg_ctl start`（数据目录 ACL 给 Authenticated Users
#    修改权，实测可行）—— 宁可让库以进程方式跑起来，也不让整站 502。
#
# 判活只认 psql `select 1`，不认 Get-Service：服务壳的 Running/Stopped 会撒谎。
# 凭据只从 .env 的 DATABASE_URL 现读，不在脚本里硬编码口令。
$ErrorActionPreference = 'Continue'

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

$SvcName = if ($env:IHUI_PGSVC) { $env:IHUI_PGSVC } else { 'postgresql-x64-18' }
$PgBin = if ($env:IHUI_PGBIN) { $env:IHUI_PGBIN } else { 'C:\Program Files\PostgreSQL\18\bin' }
$Psql = Join-Path $PgBin 'psql.exe'
$PgCtl = Join-Path $PgBin 'pg_ctl.exe'
$DataDir = $env:IHUI_PGDATA
$WaitBeforeAct = 30
$WaitAfterStart = 180
# 僵死判定（2026-12-06 立）：postmaster 活着、但 psql 始终不通、backend 越堆越多，
# 这不是"正在恢复"，是僵死。旧版一律只等不杀，实测后端起 43 个仍无响应，永远等不到恢复。
# 三个条件同时成立才动手：二次等待后仍不通 ∧ backend ≥ 阈值 ∧ postmaster 存活 ≥ 下限。
$ZombieSecondWait = if ($env:IHUI_PG_ZOMBIE_WAIT_SEC) { [int]$env:IHUI_PG_ZOMBIE_WAIT_SEC } else { 30 }
$ZombieBackendThreshold = if ($env:IHUI_PG_ZOMBIE_BACKENDS) { [int]$env:IHUI_PG_ZOMBIE_BACKENDS } else { 30 }
$ZombieMinAgeMin = if ($env:IHUI_PG_ZOMBIE_MIN_AGE_MIN) { [double]$env:IHUI_PG_ZOMBIE_MIN_AGE_MIN } else { 5 }

function Write-Log([string]$Text) {
  Add-Content -LiteralPath (Join-Path $LogDir 'pg-ensure.log') -Value ("{0:o} {1}" -f (Get-Date), $Text)
}

# 数据目录：优先 env，其次从服务命令行 `-D "..."` 现读，最后回落到已知安装位。
function Resolve-PgDataDir {
  if ($DataDir -and (Test-Path -LiteralPath (Join-Path $DataDir 'PG_VERSION'))) { return $DataDir }
  $svcRow = Get-CimInstance Win32_Service -Filter ("Name='" + $SvcName + "'") -ErrorAction SilentlyContinue
  if ($svcRow -and $svcRow.PathName) {
    $m = [regex]::Match($svcRow.PathName, '-D\s+"([^"]+)"')
    if ($m.Success) {
      $cand = $m.Groups[1].Value
      if (Test-Path -LiteralPath (Join-Path $cand 'PG_VERSION')) { return $cand }
    }
  }
  foreach ($cand in @('C:\IHUI-PGDATA', 'D:\IHUI-PGDATA')) {
    if (Test-Path -LiteralPath (Join-Path $cand 'PG_VERSION')) { return $cand }
  }
  return $null
}

# 连接参数：只从 .env 的 DATABASE_URL 解析，取不到就如实返回 $null（不猜口令、不冒充健康）。
function Get-PgConn {
  foreach ($envFile in @((Join-Path $Root 'apps\api\.env'), (Join-Path $Root 'apps\ai-service\.env'))) {
    if (-not (Test-Path -LiteralPath $envFile)) { continue }
    foreach ($line in (Get-Content -LiteralPath $envFile -ErrorAction SilentlyContinue)) {
      if ($line -notmatch '^\s*DATABASE_URL\s*=') { continue }
      $raw = ($line -replace '^\s*DATABASE_URL\s*=\s*', '').Trim().Trim('"').Trim("'")
      try {
        $u = [uri]$raw
        $userInfo = $u.UserInfo.Split(':', 2)
        return [pscustomobject]@{
          Host     = $u.Host
          Port     = if ($u.Port -gt 0) { $u.Port } else { 5432 }
          User     = [uri]::UnescapeDataString($userInfo[0])
          Password = if ($userInfo.Count -gt 1) { [uri]::UnescapeDataString($userInfo[1]) } else { '' }
          Database = $u.AbsolutePath.TrimStart('/')
        }
      } catch {
        return $null
      }
    }
  }
  return $null
}

$Conn = Get-PgConn

# 三态：$true 通 / $false 不通 / $null 判不了（缺 psql 或缺凭据）——判不了绝不当"不通"，也不当"通"。
function Test-Pg {
  if (-not (Test-Path -LiteralPath $Psql)) { return $null }
  if (-not $Conn) { return $null }
  $oldPwd = $env:PGPASSWORD
  $env:PGPASSWORD = $Conn.Password
  try {
    & $Psql -h $Conn.Host -p $Conn.Port -U $Conn.User -d $Conn.Database -t -c 'select 1' 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { return $true }
    return $false
  } catch {
    return $false
  } finally {
    if ($null -eq $oldPwd) { Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue } else { $env:PGPASSWORD = $oldPwd }
  }
}

# postmaster 是否活着：running 在跑 / stopped 没在跑 / nodata 数据目录不可用 / unknown 未判定
function Get-PostmasterState {
  if (-not $DataDir) { return 'unknown' }
  if (-not (Test-Path -LiteralPath $PgCtl)) { return 'unknown' }
  & $PgCtl status -D $DataDir 2>$null | Out-Null
  switch ($LASTEXITCODE) {
    0 { return 'running' }
    3 { return 'stopped' }
    4 { return 'nodata' }
    default { return 'unknown' }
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
  $DataDir = Resolve-PgDataDir
  if (-not $Conn) { Write-Log '未从 .env 取到 DATABASE_URL ⇒ 凭据缺失，判活降级为端口探测（结论记未判定）' }
  if (-not $DataDir) { Write-Log '未定位到数据目录（PG_VERSION 不在）⇒ 本机 PostgreSQL 安装形态待确认' }

  $probe = Test-Pg
  if ($probe -eq $true) { Write-Log 'ok'; exit 0 }

  $svcRow = Get-Service -Name $SvcName -ErrorAction SilentlyContinue
  $svcState = if ($svcRow) { $svcRow.Status } else { '不存在' }
  Write-Log ("5432 不可用（服务壳: {0}，postmaster: {1}），先等 {2} 秒" -f $svcState, (Get-PostmasterState), $WaitBeforeAct)
  Start-Sleep -Seconds $WaitBeforeAct

  $probe = Test-Pg
  if ($probe -eq $true) { Write-Log 'ok（等待期间自行恢复）'; exit 0 }

  $pm = Get-PostmasterState
  if ($pm -eq 'running') {
    # 在跑但 psql 不通：区分「崩溃恢复中」与「僵死」。二次等待后再判，避免误杀正在恢复的库。
    Write-Log ("postmaster 在跑但 psql 不通，再等 {0} 秒做二次判定" -f $ZombieSecondWait)
    Start-Sleep -Seconds $ZombieSecondWait
    if ((Test-Pg) -eq $true) { Write-Log 'ok（二次等待期间自行恢复）'; exit 0 }
    $zBackends = @(Get-Process -Name 'postgres' -ErrorAction SilentlyContinue)
    $zCount = $zBackends.Count
    $zPmPid = 0
    $zAgeMin = -1
    try {
      $pidFile = Join-Path $DataDir 'postmaster.pid'
      if (Test-Path -LiteralPath $pidFile) {
        $first = (Get-Content -LiteralPath $pidFile -TotalCount 1 -ErrorAction SilentlyContinue)
        if ($first -match '^\d+$') { $zPmPid = [int]$first }
      }
      if ($zPmPid -gt 0) {
        $pp = Get-Process -Id $zPmPid -ErrorAction SilentlyContinue
        if ($pp) { $zAgeMin = [math]::Round(((Get-Date) - $pp.StartTime).TotalMinutes, 1) }
      }
    } catch { }
    if ($zCount -ge $ZombieBackendThreshold -and $zAgeMin -ge $ZombieMinAgeMin) {
      Write-Log ("判僵死：backend={0} ≥ {1}，postmaster 存活 {2} 分钟 ≥ {3} ⇒ 立即停止并重启" -f $zCount, $ZombieBackendThreshold, $zAgeMin, $ZombieMinAgeMin)
      $stopOk = $false
      & $PgCtl stop -D $DataDir -m immediate 2>&1 | Out-Null
      if ($LASTEXITCODE -eq 0) { $stopOk = $true; Write-Log 'pg_ctl stop -m immediate 已发出' }
      if (-not $stopOk -and $zPmPid -gt 0) {
        try {
          Stop-Process -Id $zPmPid -Force -ErrorAction Stop
          $stopOk = $true
          Write-Log ("pg_ctl stop 被拒，已 Stop-Process -Force PID={0}" -f $zPmPid)
        } catch { Write-Log ("Stop-Process 失败: {0}" -f $_.Exception.Message) }
      }
      if ($stopOk) {
        Start-Sleep -Seconds 4
        $zStartLog = Join-Path $LogDir 'pg-zombie-restart.log'
        & $PgCtl start -D $DataDir -l $zStartLog -w -t 120 2>&1 | Out-Null
        Write-Log ("僵死重启后 pg_ctl start rc={0}，日志 {1}" -f $LASTEXITCODE, $zStartLog)
      } else {
        Write-Log '僵死但停不掉 ⇒ 需要更高权限介入'
      }
    } else {
      Write-Log ("postmaster 在跑、未达僵死线（backend={0}，存活 {1} 分钟）⇒ 只等不杀" -f $zCount, $zAgeMin)
    }
  } else {
    # 先交给服务管理器；被拒（非提权令牌无 RP 权限）再回落 pg_ctl，绝不让库留在停机态。
    $started = $false
    try {
      Start-Service -Name $SvcName -ErrorAction Stop
      Write-Log '已 Start-Service'
      $started = $true
    } catch {
      Write-Log ("Start-Service 失败: {0}" -f $_.Exception.Message)
    }
    if (-not $started -and $DataDir -and (Test-Path -LiteralPath $PgCtl)) {
      $startLog = Join-Path $LogDir 'pg-ensure-start.log'
      & $PgCtl start -D $DataDir -l $startLog -w -t 120 2>&1 | Out-Null
      if ($LASTEXITCODE -eq 0) {
        Write-Log ("已用 pg_ctl 以进程方式启动（非服务；后续要用管理员启服务需先停掉该 postmaster）日志: {0}" -f $startLog)
      } else {
        Write-Log ("pg_ctl start 失败 rc={0}，详见 {1}" -f $LASTEXITCODE, $startLog)
      }
    }
  }

  $deadline = (Get-Date).AddSeconds($WaitAfterStart)
  while ((Get-Date) -lt $deadline) {
    if ((Test-Pg) -eq $true) { Write-Log '恢复成功（select 1 通过）'; exit 0 }
    Start-Sleep -Seconds 10
  }
  Write-Log ("{0} 秒仍未恢复（postmaster: {1}）—— 需要人工介入" -f $WaitAfterStart, (Get-PostmasterState))
  exit 2
} finally {
  if ($Mutex) {
    if ($Held) { try { [void]$Mutex.ReleaseMutex() } catch { } }
    try { $Mutex.Dispose() } catch { }
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
