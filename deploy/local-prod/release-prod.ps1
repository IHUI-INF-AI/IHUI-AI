# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# © 2026 IHUI AI · 生产单源发布脚本（本机 Windows）
# 口径：本仓库（deploy/local-prod 上两级）是唯一生产源；只允许该仓库的 web/api 契约进程占用 8801/8802。
# 用法：
#   pwsh -File deploy/local-prod/release-prod.ps1
#   pwsh -File deploy/local-prod/release-prod.ps1 -SkipBuild   # 用已构建的 .next-main 切流
#   pwsh -File deploy/local-prod/release-prod.ps1 -SkipFetch   # 不拉远端，按当前工作树构建
param(
  [switch]$SkipBuild,
  [switch]$SkipFetch,
  [switch]$NoVerify
)

$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Web = Join-Path $Root 'apps\web'
$LogDir = Join-Path $Root 'logs'
$LogPath = Join-Path $LogDir 'release-prod.log'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Write-ReleaseLog([string]$Message) {
  $line = ('{0:o} {1}' -f (Get-Date), $Message)
  Add-Content -LiteralPath $LogPath -Value $line
}

function Invoke-Git([string[]]$Arguments) {
  $git = 'C:\Program Files\Git\cmd\git.exe'
  if (-not (Test-Path -LiteralPath $git)) { throw "git 不存在: $git" }
  $out = & $git -C $Root @Arguments 2>&1
  if ($LASTEXITCODE -ne 0) { throw "git $($Arguments -join ' ') 失败: $out" }
  return ($out | Out-String).Trim()
}

function Get-BuildId([string]$Dist) {
  $idFile = Join-Path $Dist 'BUILD_ID'
  if (-not (Test-Path -LiteralPath $idFile)) { throw "缺少 BUILD_ID: $idFile" }
  return (Get-Content -LiteralPath $idFile -Raw).Trim()
}

function Stop-PortOwner([int]$Port) {
  # 2026-12-14:生产机 pwsh 缺 NetTCPIP 模块时 Get-NetTCPConnection 直接不存在(实测),
  # 旧写法让整个发布在第一行就崩;这里补 netstat 兜底 —— 只读系统表,不受模块缺失影响。
  $owners = @()
  try {
    $owners = @(Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
      Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 })
  } catch {
    $owners = @()
  }
  if ($owners.Count -eq 0) {
    foreach ($line in @((& "$env:SystemRoot\System32\netstat.exe" -ano 2>$null) |
        Select-String ":$Port " | Select-String 'LISTENING')) {
      $cols = ($line.ToString().Trim() -split '\s+')
      if ($cols.Count -ge 5 -and $cols[-1] -match '^\d+$') { $owners += [int]$cols[-1] }
    }
    $owners = @($owners | Where-Object { $_ -gt 0 } | Select-Object -Unique)
  }
  foreach ($owner in $owners) {
    Stop-Process -Id $owner -Force -ErrorAction SilentlyContinue
    Write-ReleaseLog "stop port $Port pid=$owner"
  }
  Start-Sleep -Milliseconds 800
}

try {
  Set-Location $Root
  Write-ReleaseLog '===== release start ====='

  if (-not $SkipFetch) {
    [void](Invoke-Git @('fetch', 'origin', 'main'))
    [void](Invoke-Git @('fetch', 'gitee', 'main'))
    $origin = Invoke-Git @('rev-parse', 'origin/main')
    $gitee = Invoke-Git @('rev-parse', 'gitee/main')
    if ($origin -ne $gitee) {
      throw "双远端 main 不同源: origin=$origin gitee=$gitee"
    }
    Write-ReleaseLog "remote main same: $origin"
  }

  $head = Invoke-Git @('rev-parse', 'HEAD')
  Write-ReleaseLog "worktree HEAD: $head"

  if (-not $SkipBuild) {
    $distMain = Join-Path $Web '.next-main'
    if (Test-Path -LiteralPath $distMain) { Remove-Item -LiteralPath $distMain -Recurse -Force }
    $env:IHUI_BUILD_DIST = '.next-main'
    $env:NODE_ENV = 'production'
    # 2026-12-12: 构建期 tsc 在大仓上即使 24GB 堆也会 OOM（实测三次）。类型门禁由独立
    # `pnpm turbo typecheck` 负责，构建期不再重复全量 tsc；开关本体见 apps/web/next.config.ts L103。
    $env:IHUI_SKIP_TS_CHECK = '1'
    $pnpm = (Get-Command pnpm -ErrorAction Stop).Source
    Push-Location $Web
    try {
      & $pnpm run build 2>&1 | Tee-Object -FilePath (Join-Path $LogDir 'release-prod-build.log')
      if ($LASTEXITCODE -ne 0) { throw "web build 失败 exit=$LASTEXITCODE" }
    } finally {
      Pop-Location
    }
    if (-not (Test-Path -LiteralPath (Join-Path $distMain 'BUILD_ID'))) { throw '构建完成但没有 .next-main/BUILD_ID' }
    Write-ReleaseLog "build ok: $(Get-BuildId $distMain)"
  }

  $newBuild = Get-BuildId (Join-Path $Web '.next-main')
  $oldBuild = Get-BuildId (Join-Path $Web '.next-prod')
  $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
  $prevDir = Join-Path $Web ".next-prod-prev-$stamp"

  Stop-PortOwner 8801
  if (Test-Path -LiteralPath (Join-Path $Web '.next-prod')) { Move-Item -LiteralPath (Join-Path $Web '.next-prod') -Destination $prevDir -Force }
  Move-Item -LiteralPath (Join-Path $Web '.next-main') -Destination (Join-Path $Web '.next-prod') -Force
  Write-ReleaseLog "switch: old=$oldBuild new=$newBuild backup=$prevDir"

  # 2026-12-12: 备份只留最近 2 份（每份约 600MB，无限积累会吃掉数 GB）。回滚只需一级。
  Get-ChildItem -LiteralPath $Web -Directory -Filter '.next-prod-prev-*' |
    Sort-Object Name | Select-Object -SkipLast 2 |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue; Write-ReleaseLog "pruned backup $($_.Name)" }

  $auth = Join-Path $Root 'deploy\local-prod\run-web-prod-auth.ps1'
  if (-not (Test-Path -LiteralPath $auth)) { throw "缺少 web 生产启动器: $auth" }
  $webOut = Join-Path $LogDir 'web-prod.out.log'
  $webErr = Join-Path $LogDir 'web-prod.err.log'
  # 构建期的 IHUI_BUILD_DIST=.next-main 会被 Start-Process 继承；启动前必须清掉。
  Remove-Item Env:\IHUI_BUILD_DIST -ErrorAction SilentlyContinue
  Remove-Item Env:\IHUI_SKIP_TS_CHECK -ErrorAction SilentlyContinue
  $pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
  $proc = Start-Process -FilePath $pwsh -ArgumentList @('-NoLogo','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$auth) -WindowStyle Hidden -RedirectStandardOutput $webOut -RedirectStandardError $webErr -PassThru
  Write-ReleaseLog "web launcher pid=$($proc.Id)"

  $ok = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 2
    try {
      $r = Invoke-WebRequest 'http://127.0.0.1:8801/start' -UseBasicParsing -TimeoutSec 5
      if ($r.StatusCode -eq 200 -and $r.Content.Contains($newBuild)) { $ok = $true; break }
    } catch { }
  }
  if (-not $ok) {
    Write-ReleaseLog 'new build health failed; rollback'
    Stop-PortOwner 8801
    if (Test-Path -LiteralPath (Join-Path $Web '.next-prod')) { Remove-Item -LiteralPath (Join-Path $Web '.next-prod') -Recurse -Force }
    if (Test-Path -LiteralPath $prevDir) { Move-Item -LiteralPath $prevDir -Destination (Join-Path $Web '.next-prod') -Force }
    Remove-Item Env:\IHUI_BUILD_DIST -ErrorAction SilentlyContinue
    Start-Process -FilePath $pwsh -ArgumentList @('-NoLogo','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$auth) -WindowStyle Hidden -RedirectStandardOutput $webOut -RedirectStandardError $webErr | Out-Null
    throw "新构建未通过本机健康检查，已回滚到 $oldBuild"
  }
  Write-ReleaseLog "local health ok: $newBuild"

  if (-not $NoVerify) {
    $api = Invoke-WebRequest 'http://127.0.0.1:8801/api/health' -UseBasicParsing -TimeoutSec 10
    if ($api.StatusCode -ne 200) { throw "本机 /api/health=$($api.StatusCode)" }
    $ready = Invoke-WebRequest 'http://127.0.0.1:8801/api/health/ready' -UseBasicParsing -TimeoutSec 10
    if ($ready.StatusCode -ne 200) { throw "本机 /api/health/ready=$($ready.StatusCode)" }
    Write-ReleaseLog "local api health/ready ok"
  }

  # 只保留最近两份回滚构建，防磁盘无限增长。
  Get-ChildItem -LiteralPath $Web -Directory -Filter '.next-prod-prev-*' |
    Sort-Object LastWriteTime -Descending | Select-Object -Skip 2 | Remove-Item -Recurse -Force

  Write-ReleaseLog "===== release done: $newBuild ====="
  Write-Output "RELEASE_OK build=$newBuild backup=$prevDir"
} catch {
  Write-ReleaseLog "RELEASE_FAILED: $($_.Exception.Message)"
  throw
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
