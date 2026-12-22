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

function Restart-WebLauncher([string]$Tag) {
  # 2026-12-16: 回滚与失败重启共用一条出口。日志按 Tag 分文件，避免和上一次启动进程
  # 继承的 stdout 句柄抢同一个文件（那正是让 Start-Process 直接抛错的原因）。
  $out = Join-Path $LogDir "release-$Tag.out.log"
  $err = Join-Path $LogDir "release-$Tag.err.log"
  $authPath = Join-Path $Root 'deploy\local-prod\run-web-prod-auth.ps1'
  Remove-Item Env:\IHUI_BUILD_DIST -ErrorAction SilentlyContinue
  Start-Process -FilePath 'C:\Program Files\PowerShell\7\pwsh.exe' -ArgumentList @('-NoLogo','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$authPath) -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err | Out-Null
}

$switched = $false
$stopped = $false

try {
  Set-Location $Root
  Write-ReleaseLog '===== release start ====='
  # 2026-12-16: 每次发布/回滚都会留一份 release-<用途>-<时间戳>.log 与 web-prod-<时间戳>.out.log
  # （后者是启动器遇到日志被占用时退让出来的），不剪会无限长。这里只保留最近 20/10 份。
  # 排除 release-prod* 是为了别把主日志 release-prod.log 和构建日志删掉。
  Get-ChildItem -LiteralPath $LogDir -Filter 'release-*.log' |
    Where-Object { $_.Name -notlike 'release-prod*' } |
    Sort-Object LastWriteTime -Descending | Select-Object -Skip 20 |
    Remove-Item -Force -ErrorAction SilentlyContinue
  Get-ChildItem -LiteralPath $LogDir -Filter 'web-prod-*.out.log' |
    Sort-Object LastWriteTime -Descending | Select-Object -Skip 10 |
    Remove-Item -Force -ErrorAction SilentlyContinue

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

  # 2026-12-16: 构建号 = 发版登记值，两端必须逐字一致。
  # web 端 check-update 把 NEXT_PUBLIC_APP_BUILD_NUMBER 上报为 buildNumber，服务端拿它与
  # app_versions 里 platform='web' 的 latest 行比较；不登记 ⇒ 该端点对 web 永远 hasUpdate=false
  # （本轮「桌面端移动端不弹更新」的根因就在这）。
  $appVersion = ''
  $verFile = Join-Path $Root 'app-version.json'
  if (Test-Path -LiteralPath $verFile) {
    try { $appVersion = [string](Get-Content -LiteralPath $verFile -Raw | ConvertFrom-Json).version } catch { }
  }
  # 2026-12-16 李总定档「对内对外只有一个版本」:Web 构建号不再取日期码 YYYYMMDDHH,
  # 改与安卓 versionCode 同一枚换算号(app-version.json → scripts/app-version-code.mjs;1.33.4 → 103304000)。
  # 三个端(app/android/web)从此共用同一串版本号、同一枚换算号,不再有第二套号段。
  $buildNumber = ''
  try { $buildNumber = (([string]((& node (Join-Path $Root 'scripts/app-version-code.mjs') 2>$null) | Select-Object -Last 1)).Trim()) } catch { }
  if ($buildNumber -notmatch '^\d+$' -or [int64]$buildNumber -le 0) { throw '取不到 Web 构建号(scripts/app-version-code.mjs 无输出),拒绝发布。' }

  # 安卓官网下载入口从唯一真源注入（与 build-web-safely.ps1 同源；避免 .env.production 旧相对路径盖住 fast 直连地址）。
  $legFile = Join-Path $Root 'scripts\data\mobile-download-leg.json'
  if (Test-Path -LiteralPath $legFile) {
    try {
      $leg = Get-Content -LiteralPath $legFile -Raw | ConvertFrom-Json
      if ($leg.downloadUrl) { $env:NEXT_PUBLIC_DOWNLOAD_APK_URL = [string]$leg.downloadUrl }
    } catch { }
  }

  if (-not $SkipBuild) {
    $distMain = Join-Path $Web '.next-main'
    if (Test-Path -LiteralPath $distMain) { Remove-Item -LiteralPath $distMain -Recurse -Force }
    $env:IHUI_BUILD_DIST = '.next-main'
    # 与下面登记用的是同一枚；next.config.ts 优先读它，读不到才按构建时刻现生成。
    $env:NEXT_PUBLIC_APP_BUILD_NUMBER = $buildNumber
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
  $stopped = $true
  # 2026-12-16: 目录交换前留 3 秒让构建进程释放文件句柄。上一轮实测「构建刚退出就 Move」，
  # 切上后首页 SSR 卡死 45 秒无响应、被健康检查判失败回滚；同代码另建一份产物实测首页 0.69s。
  Start-Sleep -Seconds 3
  if (Test-Path -LiteralPath (Join-Path $Web '.next-prod')) { Move-Item -LiteralPath (Join-Path $Web '.next-prod') -Destination $prevDir -Force }
  Move-Item -LiteralPath (Join-Path $Web '.next-main') -Destination (Join-Path $Web '.next-prod') -Force
  $switched = $true
  Write-ReleaseLog "switch: old=$oldBuild new=$newBuild backup=$prevDir"

  # 2026-12-12: 备份只留最近 2 份（每份约 600MB，无限积累会吃掉数 GB）。回滚只需一级。
  Get-ChildItem -LiteralPath $Web -Directory -Filter '.next-prod-prev-*' |
    Sort-Object Name | Select-Object -SkipLast 2 |
    ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue; Write-ReleaseLog "pruned backup $($_.Name)" }

  $auth = Join-Path $Root 'deploy\local-prod\run-web-prod-auth.ps1'
  if (-not (Test-Path -LiteralPath $auth)) { throw "缺少 web 生产启动器: $auth" }
  # 2026-12-16: 外层重定向不能用固定文件名 —— 上一次启动的进程继承的 stdout 句柄会一直占着
  # web-prod.out.log，Start-Process 当场抛「being used by another process」；而这一步发生时
  # 8801 已停、新构建已切上，服务就停在 DOWN（本轮实测踩到，线上断了约一分钟）。
  # 启动器自己的日志由 run-web-prod.ps1 负责，外层改成每次发布独立的带时间戳文件，
  # 只用来留「启动器一开始就崩」的现场。
  $webOut = Join-Path $LogDir "release-web-$stamp.out.log"
  $webErr = Join-Path $LogDir "release-web-$stamp.err.log"
  # 构建期的 IHUI_BUILD_DIST=.next-main 会被 Start-Process 继承；启动前必须清掉。
  Remove-Item Env:\IHUI_BUILD_DIST -ErrorAction SilentlyContinue
  Remove-Item Env:\IHUI_SKIP_TS_CHECK -ErrorAction SilentlyContinue
  # 构建号只属于本次构建；不清理会被下层启动器继承，下次构建可能读到旧值。
  Remove-Item Env:\NEXT_PUBLIC_APP_BUILD_NUMBER -ErrorAction SilentlyContinue
  $pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
  $proc = Start-Process -FilePath $pwsh -ArgumentList @('-NoLogo','-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$auth) -WindowStyle Hidden -RedirectStandardOutput $webOut -RedirectStandardError $webErr -PassThru
  Write-ReleaseLog "web launcher pid=$($proc.Id)"

  $ok = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 2
    try {
      # 2026-12-16: 旧判据打的是 /start —— 该路由早已删除（实测恒 404），于是每次发布都要空转
      # 60 秒、被判「健康检查失败」，把刚切好的新构建回滚掉：官方一键发布等于永久不可用。
      # 改为验新构建自带的静态资源：路径里就含本枚 BUILD_ID，200 即同时证明「服务起着」和
      # 「这一枚在服务」，比在首页 HTML 里找 id 更准；首页再补一次 200 证明页面能渲染。
      # -NoProxy：本机回环不能被系统代理劫走（代理一开，127.0.0.1 的请求也会被送进代理而失败）。
      $r = Invoke-WebRequest "http://127.0.0.1:8801/_next/static/$newBuild/_buildManifest.js" -UseBasicParsing -TimeoutSec 15 -NoProxy
      if ($r.StatusCode -eq 200 -and $r.Content.Length -gt 0) {
        # 变量名不能叫 $home：它是 PowerShell 只读内置变量（用户主目录），赋值必抛
        # 「Cannot overwrite variable HOME」，且会被外层 catch 吞掉，判据恒失败。
        $homepage = Invoke-WebRequest 'http://127.0.0.1:8801/' -UseBasicParsing -TimeoutSec 15 -NoProxy
        if ($homepage.StatusCode -eq 200) { $ok = $true; break }
      }
    } catch { }
  }
  if (-not $ok) {
    Write-ReleaseLog 'new build health failed; rollback'
    Stop-PortOwner 8801
    if (Test-Path -LiteralPath (Join-Path $Web '.next-prod')) { Remove-Item -LiteralPath (Join-Path $Web '.next-prod') -Recurse -Force }
    if (Test-Path -LiteralPath $prevDir) { Move-Item -LiteralPath $prevDir -Destination (Join-Path $Web '.next-prod') -Force }
    Restart-WebLauncher "rollback-$stamp"
    $switched = $false
    $stopped = $false
    throw "新构建未通过本机健康检查，已回滚到 $oldBuild"
  }
  Write-ReleaseLog "local health ok: $newBuild"

  if (-not $NoVerify) {
    $api = Invoke-WebRequest 'http://127.0.0.1:8801/api/health' -UseBasicParsing -TimeoutSec 10 -NoProxy
    if ($api.StatusCode -ne 200) { throw "本机 /api/health=$($api.StatusCode)" }
    $ready = Invoke-WebRequest 'http://127.0.0.1:8801/api/health/ready' -UseBasicParsing -TimeoutSec 10 -NoProxy
    if ($ready.StatusCode -ne 200) { throw "本机 /api/health/ready=$($ready.StatusCode)" }
    Write-ReleaseLog "local api health/ready ok"
  }

  # 只保留最近两份回滚构建，防磁盘无限增长。
  Get-ChildItem -LiteralPath $Web -Directory -Filter '.next-prod-prev-*' |
    Sort-Object LastWriteTime -Descending | Select-Object -Skip 2 | Remove-Item -Recurse -Force

  # 2026-12-16: 登记 web 平台 latest 行 —— 不登记则 check-update 无从比较，更新提示永不出现。
  # 失败只 warn 不阻塞发布（站点已经切好了，登记可事后补跑），但必须留痕。
  if ($appVersion -and $buildNumber) {
    try {
      $regArgs = @('scripts/register-app-version-latest.mjs','--platform','web','--version',$appVersion,'--build-number',$buildNumber,'--download-url','https://www.aizhs.top','--via','db','--apply')
      $dbUrl = ''
      $apiEnv = Join-Path $Root 'apps\api\.env'
      if (Test-Path -LiteralPath $apiEnv) {
        $line = Get-Content -LiteralPath $apiEnv | Where-Object { $_ -match '^\s*DATABASE_URL\s*=' } | Select-Object -First 1
        if ($line) { $dbUrl = ($line -replace '^\s*DATABASE_URL\s*=\s*','').Trim().Trim('"') }
      }
      if ($dbUrl) {
        $regArgs += @('--db-url', $dbUrl)
        Push-Location $Root
        try { $regOut = & node @regArgs 2>&1; $regCode = $LASTEXITCODE } finally { Pop-Location }
        Write-ReleaseLog "register web version exit=$regCode out=$($regOut | Out-String)"
        if ($regCode -ne 0) { Write-ReleaseLog 'WARN: web 版本登记失败（站点不受影响，可事后补跑）' }
      } else {
        Write-ReleaseLog 'WARN: 未取到 DATABASE_URL，跳过 web 版本登记'
      }
    } catch {
      Write-ReleaseLog "WARN: web 版本登记异常 $($_.Exception.Message)（站点不受影响）"
    }
  }

  Write-ReleaseLog "===== release done: $newBuild ====="
  Write-Output "RELEASE_OK build=$newBuild backup=$prevDir"
} catch {
  Write-ReleaseLog "RELEASE_FAILED: $($_.Exception.Message)"
  # 2026-12-16: 切过流之后任何一步抛错（起服务失败、api 校验失败等）都必须把上一份构建放回去
  # 并把服务拉起来 —— 否则线上直接停在 DOWN。旧版 catch 只写一行日志就 throw，
  # 实测「日志句柄冲突」那次 8801 一直没起来。
  if ($switched) {
    try {
      Write-ReleaseLog "failure after switch; restoring $oldBuild"
      Stop-PortOwner 8801
      $prodDir = Join-Path $Web '.next-prod'
      if (Test-Path -LiteralPath $prodDir) { Remove-Item -LiteralPath $prodDir -Recurse -Force }
      if (Test-Path -LiteralPath $prevDir) { Move-Item -LiteralPath $prevDir -Destination $prodDir -Force }
      Restart-WebLauncher "restore-$stamp"
      Write-ReleaseLog "restored $oldBuild (launcher restarted)"
    } catch {
      Write-ReleaseLog "restore failed: $($_.Exception.Message)"
    }
  } elseif ($stopped) {
    # 停过服务但还没切流就失败（例如 Move-Item 被占用）：此时 .next-prod 还是好的那份，
    # 只需要把服务重新拉起来，别动构建目录。
    try {
      Write-ReleaseLog 'failure after stop but before switch; restarting launcher'
      Restart-WebLauncher "restart-$stamp"
    } catch {
      Write-ReleaseLog "restart failed: $($_.Exception.Message)"
    }
  }
  throw
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
