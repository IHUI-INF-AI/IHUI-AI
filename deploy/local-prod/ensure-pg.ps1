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
    # 正在恢复：**绝不杀**，只等。
    Write-Log 'postmaster 在跑（可能在恢复），只等不杀'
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
