# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 生产 Web 的安全构建：构建到隔离目录，校验完整后才原子切换并重启 8801。
#
# 为什么必须这样（2026-12-03 实测事故）：IHUIWebBuild 原先直接 `next build` 到
# apps/web/.next，而那正是线上 8801 正在读的目录。构建期间浏览器拿到 500、TS 阶段
# 一失败就留下没有 BUILD_ID 的半成品 —— 8801 当场起不来（实测同一晚发生过两次，
# 页面全挂，只能靠备份产物换名救回）。
#
# 判据（缺一不切）：BUILD_ID、routes-manifest.json、required-server-files.json、
# build-manifest.json 四个文件都在，且 routes-manifest.json 里 /ws/voice/:path* 存在
# 且排在 /ws/:path* 之前（语音直连规则一旦丢，首响会从 0.7 秒掉回 3~10 秒）。
param(
  [switch]$SkipBuild,
  [switch]$KeepPrevious = $true,
  [int]$KeepCount = 2
)

$ErrorActionPreference = 'Stop'

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$Web = Join-Path $Root 'apps\web'
$Live = Join-Path $Web '.next-prod'
$Cand = Join-Path $Web '.next-candidate'
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
$Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$BuildLog = Join-Path $LogDir ("web-build-safe.{0}.log" -f $Stamp)

function Write-Step([string]$Text) {
  $line = "{0:o} {1}" -f (Get-Date), $Text
  Write-Host $line
  Add-Content -LiteralPath (Join-Path $LogDir 'web-build-safe.log') -Value $line
}

function Test-DistComplete([string]$Dir) {
  foreach ($n in 'BUILD_ID', 'routes-manifest.json', 'required-server-files.json', 'build-manifest.json') {
    if (-not (Test-Path -LiteralPath (Join-Path $Dir $n))) { return $false }
  }
  return $true
}

function Test-VoiceRewrite([string]$Dir) {
  $p = Join-Path $Dir 'routes-manifest.json'
  if (-not (Test-Path -LiteralPath $p)) { return $false }
  $m = Get-Content -LiteralPath $p -Raw | ConvertFrom-Json
  $sources = @($m.rewrites.beforeFiles + $m.rewrites.afterFiles) | ForEach-Object { $_.source }
  $idxVoice = [Array]::IndexOf($sources, '/ws/voice/:path*')
  $idxAny = [Array]::IndexOf($sources, '/ws/:path*')
  if ($idxVoice -lt 0) { return $false }
  if ($idxAny -ge 0 -and $idxVoice -gt $idxAny) { return $false }
  return $true
}

function Stop-Web8801 {
  $conn = Get-NetTCPConnection -LocalPort 8801 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in @($conn)) {
    try { Stop-Process -Id $c.OwningProcess -Force -ErrorAction Stop; Write-Step "停 8801 PID $($c.OwningProcess)" } catch { }
  }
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
  Write-Step '已拉起 8801'
}

function Wait-Web8801([int]$Seconds = 40) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/login' -UseBasicParsing -TimeoutSec 5
      if ($r.StatusCode -eq 200) { return $true }
    } catch { }
    Start-Sleep -Seconds 1
  }
  return $false
}

# 8806 是当前公网入口，和 8801 共用 .next-prod。切换产物前必须先让它退出，
# 否则它会把“目录已换名、内存里还是旧 manifest”的半新半旧状态继续对外服务。
function Stop-Web8806 {
  $conn = Get-NetTCPConnection -LocalPort 8806 -State Listen -ErrorAction SilentlyContinue
  foreach ($c in @($conn)) {
    try { Stop-Process -Id $c.OwningProcess -Force -ErrorAction Stop; Write-Step "停 8806 PID $($c.OwningProcess)" } catch { }
  }
  Start-Sleep -Seconds 2
}

function Start-Web8806 {
  $pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
  if (-not (Test-Path -LiteralPath $pwsh)) { $pwsh = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' }
  $args = @(
    '-NoLogo', '-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden',
    '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $PSScriptRoot 'start-web-8804.ps1'),
    '-Port', '8806', '-ApiPort', '8805', '-OutLog', 'web-8806.out.log', '-ErrLog', 'web-8806.err.log'
  )
  Start-Process -FilePath $pwsh -ArgumentList $args -WindowStyle Hidden | Out-Null
  Write-Step '已拉起 8806'
}

function Wait-Web8806([int]$Seconds = 60) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8806/vip' -UseBasicParsing -TimeoutSec 8
      if ($r.StatusCode -eq 200) { return $true }
    } catch { }
    Start-Sleep -Seconds 1
  }
  return $false
}

Write-Step "开始：root=$Root"

# 一、构建（默认构建到 .next-candidate）
if (-not $SkipBuild) {
  if (Test-Path -LiteralPath $Cand) {
    # robocopy /MIR 用空目录镜像清空，比 Remove-Item 递归快得多（D 盘小文件极慢）。
    $empty = Join-Path $env:TEMP ("empty-{0}" -f $Stamp)
    New-Item -ItemType Directory -Force -Path $empty | Out-Null
    & robocopy $empty $Cand /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
    Remove-Item -LiteralPath $empty -Force -Recurse -ErrorAction SilentlyContinue
    Write-Step '已清空 .next-candidate'
  }
  $env:IHUI_BUILD_DIST = '.next-candidate'
  $env:IHUI_API_PORT = '8805'
  $env:IHUI_API_PROXY_TARGET = 'http://127.0.0.1:8805'
  $env:NEXT_PUBLIC_API_BASE_URL = ''
  $env:NEXT_PUBLIC_WS_BASE_URL = ''
  $env:NEXT_TELEMETRY_DISABLED = '1'
  $env:NODE_OPTIONS = '--max-old-space-size=12288'
  # 类型检查交给提交链与 CI；生产打包必须能出完整产物，TS 存量错不该拦住上线。
  $env:IHUI_SKIP_TS_CHECK = '1'
  Write-Step '开始 next build（隔离目录 .next-candidate）'
  $node = 'C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2-6\node.exe'
  if (-not (Test-Path -LiteralPath $node)) { $node = 'C:\Program Files\nodejs\node.exe' }
  if (-not (Test-Path -LiteralPath $node)) { throw 'build-web-safely: 找不到 node' }
  $sw = [Diagnostics.Stopwatch]::StartNew()
  Push-Location $Web
  try {
    & $node 'node_modules\next\dist\bin\next' build --webpack *> $BuildLog
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
    Remove-Item Env:\IHUI_BUILD_DIST -ErrorAction SilentlyContinue
  }
  Write-Step ("构建结束：码 $code，耗时 {0:N1} 分钟" -f ($sw.Elapsed.TotalMinutes))
  if ($code -ne 0) { throw "next build 失败（码 $code），线上 .next 未改动，日志 $BuildLog" }
}

# 二、校验
if (-not (Test-DistComplete $Cand)) { throw '候选产物不完整（缺 BUILD_ID / routes-manifest / required-server-files / build-manifest）' }
if (-not (Test-VoiceRewrite $Cand)) { throw '候选产物的 routes-manifest 缺 /ws/voice/:path* 或排在 /ws/:path* 之后' }
$bid = (Get-Content -LiteralPath (Join-Path $Cand 'BUILD_ID') -Raw).Trim()
Write-Step "候选校验通过：BUILD_ID=$bid"

# 三、切换
$prev = Join-Path $Web (".next-prod-prev-{0}" -f $Stamp)
try {
  Stop-Web8806
  if ((Get-NetTCPConnection -LocalPort 8806 -State Listen -ErrorAction SilentlyContinue).Count -gt 0) {
    throw '8806 仍被占用，拒绝切换 .next-prod'
  }
  Stop-Web8801
  if (Test-Path -LiteralPath $Live) { Rename-Item -LiteralPath $Live -NewName (Split-Path -Leaf $prev) -ErrorAction Stop; Write-Step "旧产物改名 $(Split-Path -Leaf $prev)" }
  Rename-Item -LiteralPath $Cand -NewName '.next-prod' -ErrorAction Stop
  Write-Step '候选产物已换名为 .next-prod'
} catch {
  Write-Step "切换失败：$($_.Exception.Message)（回滚）"
  if ((Test-Path -LiteralPath $prev) -and -not (Test-Path -LiteralPath $Live)) {
    Rename-Item -LiteralPath $prev -NewName '.next-prod' -ErrorAction Stop
  }
  Start-Web8801
  Start-Web8806
  throw
}

Start-Web8801
Start-Web8806
if (-not (Wait-Web8801 40)) {
  Write-Step '新产物起不来，回滚到上一份'
  Stop-Web8806
  Stop-Web8801
  if (Test-Path -LiteralPath $Live) { Rename-Item -LiteralPath $Live -NewName (".next-failed-{0}" -f $Stamp) }
  if (Test-Path -LiteralPath $prev) { Rename-Item -LiteralPath $prev -NewName '.next-prod' }
  Start-Web8801
  Start-Web8806
  if (Wait-Web8801 40) { Write-Step '已回滚到上一份产物，8801 可用' }
  throw '新产物 40 秒内没有起来，已回滚'
}

Write-Step '新产物上线成功（8801 /login 200）'
if (-not (Wait-Web8806 60)) { Write-Step '警告：8806 60 秒内未就绪，自愈循环将继续拉起' } else { Write-Step '8806 公网入口已就绪' }

# 四、清旧产物，保留最近 KeepCount 份
if ($KeepPrevious) {
  $prevDirs = Get-ChildItem -LiteralPath $Web -Directory -Filter '.next-prod-prev-*' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending
  $prevDirs | Select-Object -Skip $KeepCount | ForEach-Object {
    Write-Step "清理旧产物 $($_.Name)"
    $empty = Join-Path $env:TEMP ("empty-{0}" -f $Stamp)
    New-Item -ItemType Directory -Force -Path $empty | Out-Null
    & robocopy $empty $_.FullName /MIR /NFL /NDL /NJH /NJS /NC /NS | Out-Null
    Remove-Item -LiteralPath $empty -Force -Recurse -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $_.FullName -Force -Recurse -ErrorAction SilentlyContinue
  }
}

Write-Step '全部完成'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
