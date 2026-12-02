# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 生产 Web 自愈：.next 产物被构建抽坏时，自动换回上一份完整产物并重启 8801。
#
# 为什么需要（2026-12-03 实测两次事故）：有并行会话直接 `next build` 写
# apps/web/.next，而那正是线上 8801 在读的目录。构建一旦失败或被打断，BUILD_ID /
# routes-manifest.json 就消失，8801 立刻起不来、页面全挂。这个哨兵只做一件事：
# 发现产物缺件就从 .next-prev-* 里挑最新一份完整的换回去；换不回来就先报日志。
#
# 幂等、只补缺：产物完整且 8801 在线时什么都不做；产物完整但 8801 掉线就拉起。
$ErrorActionPreference = 'Continue'

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$Web = Join-Path $Root 'apps\web'
$Live = Join-Path $Web '.next-prod'
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Write-Log([string]$Text) {
  Add-Content -LiteralPath (Join-Path $LogDir 'web-prod-ensure.log') -Value ("{0:o} {1}" -f (Get-Date), $Text)
}

# 互斥：同一时刻只允许一个实例改目录或动进程。
$Mutex = $null
$Held = $false
try { $Mutex = New-Object System.Threading.Mutex($false, 'Global\IHUIWebProdEnsure') } catch {
  try { $Mutex = New-Object System.Threading.Mutex($false, 'Local\IHUIWebProdEnsure') } catch { $Mutex = $null }
}
if ($Mutex) {
  try { $Held = $Mutex.WaitOne(0) } catch { $Held = $false }
  if (-not $Held) { exit 0 }
}

try {
  function Test-DistComplete([string]$Dir) {
    foreach ($n in 'BUILD_ID', 'routes-manifest.json', 'required-server-files.json', 'build-manifest.json') {
      if (-not (Test-Path -LiteralPath (Join-Path $Dir $n))) { return $false }
    }
    return $true
  }

  # 语音直连规则：缺了首响会从 0.7 秒掉回 3~10 秒（经 8802 桥接排队），
  # 所以只把带这条规则的产物算"可用备份"。
  function Test-VoiceRewrite([string]$Dir) {
    $p = Join-Path $Dir 'routes-manifest.json'
    if (-not (Test-Path -LiteralPath $p)) { return $false }
    try {
      $m = Get-Content -LiteralPath $p -Raw | ConvertFrom-Json
      $sources = @($m.rewrites.beforeFiles + $m.rewrites.afterFiles) | ForEach-Object { $_.source }
      $idxVoice = [Array]::IndexOf($sources, '/ws/voice/:path*')
      $idxAny = [Array]::IndexOf($sources, '/ws/:path*')
      if ($idxVoice -lt 0) { return $false }
      if ($idxAny -ge 0 -and $idxVoice -gt $idxAny) { return $false }
      return $true
    } catch { return $false }
  }

  function Get-Web8801Pid {
    $conn = Get-NetTCPConnection -LocalPort 8801 -State Listen -ErrorAction SilentlyContinue
    if ($conn) { return $conn.OwningProcess }
    return 0
  }

  function Stop-Web8801 {
    $id = Get-Web8801Pid
    if ($id) { try { Stop-Process -Id $id -Force -ErrorAction Stop; Write-Log "停 8801 PID $id" } catch { } }
    Start-Sleep -Seconds 2
  }

  function Start-Web8801 {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = "$env:ComSpec"
    $psi.Arguments = '/d /c start "" /b "C:\Program Files\PowerShell\7\pwsh.exe" -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + (Join-Path $PSScriptRoot 'run-web-prod-auth.ps1') + '" 1>>"' + (Join-Path $LogDir 'web-prod.out.log') + '" 2>>"' + (Join-Path $LogDir 'web-prod.err.log') + '"'
    $psi.WorkingDirectory = $Web
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    [void][System.Diagnostics.Process]::Start($psi)
    Write-Log '已拉起 8801'
  }

  function Test-Web8801Http {
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/login' -UseBasicParsing -TimeoutSec 6
      return ($r.StatusCode -eq 200)
    } catch { return $false }
  }

  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $liveOk = Test-DistComplete $Live
  $pid8801 = Get-Web8801Pid

  if ($liveOk) {
    if (-not $pid8801) {
      Write-Log '.next 完整但 8801 未监听，拉起'
      Start-Web8801
    } else {
      Write-Log 'ok'
    }
    exit 0
  }

  # 产物缺件：先从最近的备份里找一份完整的换回来。
  $bakDirs = Get-ChildItem -LiteralPath $Web -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like '.next-prod-prev-*' -or $_.Name -like '.next-pool-*' } |
    Sort-Object LastWriteTime -Descending
  $good = $null
  foreach ($d in $bakDirs) {
    if ((Test-DistComplete $d.FullName) -and (Test-VoiceRewrite $d.FullName)) { $good = $d; break }
  }
  if (-not $good) {
    Write-Log '.next 缺件，且没有可用的完整备份 —— 需要人工介入（跑 build-web-safely.ps1 重构建）'
    exit 2
  }

  Write-Log ".next-prod 缺件，用备份 $($good.Name) 恢复"
  Stop-Web8801
  try {
    if (Test-Path -LiteralPath $Live) {
      Rename-Item -LiteralPath $Live -NewName (".next-prod-corrupt-{0}" -f $stamp) -ErrorAction Stop
    }
    Rename-Item -LiteralPath $good.FullName -NewName '.next-prod' -ErrorAction Stop
  } catch {
    # 换不动也不能把站点扔在关着 —— 先把 8801 拉起来，下一轮再试。
    Write-Log "换名失败：$($_.Exception.Message)（先把 8801 拉起）"
    Start-Web8801
    exit 2
  }
  Start-Web8801
  if (Test-Web8801Http) { Write-Log '恢复成功，8801 /login 200' } else { Write-Log '已换产物但 8801 尚未响应（下一轮继续等）' }
} finally {
  if ($Mutex) {
    if ($Held) { try { [void]$Mutex.ReleaseMutex() } catch { } }
    try { $Mutex.Dispose() } catch { }
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
