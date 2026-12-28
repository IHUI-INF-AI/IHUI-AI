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
  # 2026-12-15 修（实测事故）：next 在「编译」阶段就把上面 4 个标志文件写好了，
  # 「生成静态页」阶段被杀时会留下看着完整、实则缺 server/preview-props.json 的半成品。
  # 旧判据把它当完整候选直接上线 ⇒ 8801 报 ENOENT 起不来 ⇒ 回滚白跑一轮。
  # 现在要求「构建跑到最后」的三件套，外加本脚本构建成功后才写的 .build-complete 标记。
  if (-not (Test-Path -LiteralPath (Join-Path $Dir '.build-complete'))) { return $false }
  foreach ($p in 'server\preview-props.json', 'prerender-manifest.json') {
    if (-not (Test-Path -LiteralPath (Join-Path $Dir $p))) { return $false }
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

# 已有一份完整候选时不要重跑 20 分钟构建：上一次可能已经构建成功，
# 只是在“切换后健康检查”阶段被判失败。此时保留候选、直接走切换流程，
# 既能在 40 秒冷启动超时后重试，也能在构建进程被杀后接着发布。
if (-not $SkipBuild -and (Test-Path -LiteralPath $Cand) -and (Test-DistComplete $Cand)) {
  if (Test-VoiceRewrite $Cand) {
    $SkipBuild = $true
    $candId = (Get-Content -LiteralPath (Join-Path $Cand 'BUILD_ID') -Raw).Trim()
    Write-Step "发现完整候选产物 BUILD_ID=$candId，跳过重建（resume）"
  } else {
    Write-Step '候选产物缺少语音直连规则，丢弃并重建'
    Remove-Item -LiteralPath $Cand -Recurse -Force -ErrorAction SilentlyContinue
  }
}

function Stop-Web8801 {
  $conn = Get-NetTCPConnection -LocalPort 8801 -State Listen -ErrorAction SilentlyContinue
  $failed = @()
  foreach ($c in @($conn)) {
    try { Stop-Process -Id $c.OwningProcess -Force -ErrorAction Stop; Write-Step "停 8801 PID $($c.OwningProcess)" } catch { $failed += "PID $($c.OwningProcess): $($_.Exception.Message)" }
  }
  Start-Sleep -Seconds 2
  # 2026-12-11 立（实测事故）：杀不掉必须显式失败。
  # 病灶：原实现 catch { } 静默吞掉「拒绝访问」，旧进程继续服务 8801，新进程绑定失败，
  # 随后 Wait-Web8801 探到旧进程的 200 ⇒ 脚本误报「新产物上线成功」。
  # 实测两次：10:35 / 10:44 两次构建产物都正确，但线上一直是 10:22 启动的旧代码
  # （8 个页面 title 仍是中文），直到用 UAC 提权结束 PID 才真上线。
  $still = Get-NetTCPConnection -LocalPort 8801 -State Listen -ErrorAction SilentlyContinue
  if ($still) {
    $pids = (@($still) | ForEach-Object { $_.OwningProcess }) -join ','
    throw "Stop-Web8801: 8801 仍被占用（PID=$pids），拒绝继续切换。失败明细: $($failed -join '; ')。请提权结束该进程后重跑（start-process pwsh -Verb RunAs -ArgumentList 'Stop-Process -Id <pid> -Force'）。"
  }
  if ($failed.Count -gt 0) { throw "Stop-Web8801: 结束进程报错: $($failed -join '; ')" }
}

function Start-Web8801 {
  # 2026-12-15 修（实测事故，第三次构建 c47b 被误杀 20 分钟）：
  # 原实现 `cmd /d /c start "" /b pwsh ... 1>>out 2>>err` 在 CreateNoWindow 的 cmd 下
  # `start /b` 没有可依附的控制台，子进程 stdout 句柄失效 —— node 写日志即同步阻塞，
  # 进程在、端口 Listen、事件循环冻死、日志不增长，Wait-Web8801 判「起不来」并回滚。
  # 改为 Start-Process 直启 pwsh（-WindowStyle Hidden，符合零弹窗铁律），
  # 输出由 run-web-prod.ps1 自己打开句柄落盘，不再依赖外部重定向。
  $pwshExe = 'C:\Program Files\PowerShell\7\pwsh.exe'
  if (-not (Test-Path -LiteralPath $pwshExe)) { throw "Start-Web8801: pwsh 不存在: $pwshExe" }
  $auth = Join-Path $PSScriptRoot 'run-web-prod-auth.ps1'
  if (-not (Test-Path -LiteralPath $auth)) { throw "Start-Web8801: 启动器不存在: $auth" }
  $p = Start-Process -FilePath $pwshExe -WindowStyle Hidden -PassThru -ArgumentList @(
    '-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', $auth
  )
  $script:WebLauncherPid = $p.Id
  Write-Step "已拉起 8801（启动器 PID $($p.Id)）"
}

function Wait-Web8801([int]$Seconds = 120) {
  # -NoProxy: Invoke-WebRequest 默认走系统代理设置，代理一开就会把本机 127.0.0.1 也送进代理，
  # 拿到代理返回的非 200 / 超时，误判「新产物起不来」。本机健康探针必须直连。
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/login' -UseBasicParsing -TimeoutSec 5 -NoProxy
      if ($r.StatusCode -eq 200) { return $true }
    } catch { }
    Start-Sleep -Seconds 1
  }
  return $false
}

function Write-WebLogTail([int]$Lines = 25) {
  # 健康检查失败时把 node 输出尾部带进构建日志，避免下次只能靠猜「卡死还是崩溃」。
  $p = Join-Path $LogDir 'web-prod.out.log'
  if (Test-Path -LiteralPath $p) {
    Write-Step "—— web-prod.out.log 尾部 $Lines 行 ——"
    foreach ($l in (Get-Content -LiteralPath $p -Tail $Lines -ErrorAction SilentlyContinue)) { Write-Step "  $l" }
  } else {
    Write-Step '—— web-prod.out.log 不存在（启动器可能根本没跑起来）——'
  }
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
  $env:NEXT_TELEMETRY_DISABLED = '1'
  $env:NODE_OPTIONS = '--max-old-space-size=12288'
  # 类型检查交给提交链与 CI；生产打包必须能出完整产物，TS 存量错不该拦住上线。
  $env:IHUI_SKIP_TS_CHECK = '1'
  Write-Step '开始 next build（隔离目录 .next-candidate）'
  $node = 'C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2-6\node.exe'
  if (-not (Test-Path -LiteralPath $node)) { $node = 'C:\Program Files\nodejs\node.exe' }
  if (-not (Test-Path -LiteralPath $node)) { throw 'build-web-safely: 找不到 node' }
  # 单一版本真源：Web 构建号与版本展示不允许再读 .env.local 里的历史值。
  # 构建号 = app-version.json 经 scripts/app-version-code.mjs 换算（1.33.4 → 103304000）。
  $env:NODE_ENV = 'production'
  $buildNumber = (([string](& $node (Join-Path $Root 'scripts\app-version-code.mjs') 2>$null) | Select-Object -Last 1)).Trim()
  if ($buildNumber -notmatch '^\d+$' -or [int64]$buildNumber -le 0) { throw 'build-web-safely: app-version-code.mjs 取不到构建号，拒绝构建。' }
  $env:NEXT_PUBLIC_APP_BUILD_NUMBER = $buildNumber
  # 安卓下载展示同样从单源 JSON + 发布指针读取，避免本地 env 残留旧 APK 版本/旧地址。
  $legFile = Join-Path $Root 'scripts\data\mobile-download-leg.json'
  if (Test-Path -LiteralPath $legFile) {
    try {
      $leg = Get-Content -LiteralPath $legFile -Raw | ConvertFrom-Json
      if ($leg.downloadUrl) { $env:NEXT_PUBLIC_DOWNLOAD_APK_URL = [string]$leg.downloadUrl }
    } catch { }
  }
  $ptrFile = Join-Path $Root 'deploy\server-root\downloads\mobile\ihui-ai-latest.apk.redirect.json'
  if (Test-Path -LiteralPath $ptrFile) {
    try {
      $ptr = Get-Content -LiteralPath $ptrFile -Raw | ConvertFrom-Json
      if ($ptr.version) { $env:NEXT_PUBLIC_DOWNLOAD_APK_VERSION = [string]$ptr.version }
      if ($ptr.publishedAt) {
        $env:NEXT_PUBLIC_DOWNLOAD_APK_RELEASE_DATE = ([DateTime]$ptr.publishedAt).ToLocalTime().ToString('yyyy-MM-dd')
      }
    } catch { }
  }
  # 生产构建直接调 next build，不会自动执行 apps/web 的 prebuild。
  # @lobehub/ui 的 lucide-react 依赖边会被 pnpm 周期性重指回 1.x，
  # 导致 next build 桶优化取不到 ChevronDown 等图标、产物能生成但 8801 起不来。
  # 这里显式执行同一份自愈脚本，保证“安全构建”与 pnpm build 的预构建行为一致。
  Write-Step '预检：修复 @lobehub/ui 的 lucide-react 依赖边'
  Push-Location $Web
  try {
    & $node 'scripts\ensure-lobehub-lucide.mjs' *>> $BuildLog
    if ($LASTEXITCODE -ne 0) { throw "ensure-lobehub-lucide 失败（码 $LASTEXITCODE），见 $BuildLog" }
  } finally {
    Pop-Location
  }
  $sw = [Diagnostics.Stopwatch]::StartNew()
  Push-Location $Web
  try {
    & $node 'node_modules\next\dist\bin\next' build --webpack *> $BuildLog
    $code = $LASTEXITCODE
  } finally {
    Pop-Location
    Remove-Item Env:\IHUI_BUILD_DIST -ErrorAction SilentlyContinue
    Remove-Item Env:\NEXT_PUBLIC_APP_BUILD_NUMBER -ErrorAction SilentlyContinue
    Remove-Item Env:\NEXT_PUBLIC_DOWNLOAD_APK_URL -ErrorAction SilentlyContinue
    Remove-Item Env:\NEXT_PUBLIC_DOWNLOAD_APK_VERSION -ErrorAction SilentlyContinue
    Remove-Item Env:\NEXT_PUBLIC_DOWNLOAD_APK_RELEASE_DATE -ErrorAction SilentlyContinue
  }
  Write-Step ("构建结束：码 $code，耗时 {0:N1} 分钟" -f ($sw.Elapsed.TotalMinutes))
  if ($code -ne 0) { throw "next build 失败（码 $code），线上 .next 未改动，日志 $BuildLog" }
  # 构建真正跑到底才写完成标记：供下次「复用候选」判据用（见 Test-DistComplete）。
  # 先写标记再校验，校验不过时整份候选会被 throw 拦住、不会上线。
  $builtId = (Get-Content -LiteralPath (Join-Path $Cand 'BUILD_ID') -Raw -ErrorAction SilentlyContinue)
  Set-Content -LiteralPath (Join-Path $Cand '.build-complete') -Value (("BUILD_ID={0};finished={1:o}" -f "$builtId".Trim(), (Get-Date))) -Encoding utf8
}

# 二、校验
if (-not (Test-DistComplete $Cand)) { throw '候选产物不完整（缺 BUILD_ID / routes-manifest / required-server-files / build-manifest）' }
if (-not (Test-VoiceRewrite $Cand)) { throw '候选产物的 routes-manifest 缺 /ws/voice/:path* 或排在 /ws/:path* 之后' }
# 产物自洽（2026-12-15 立）：标志文件 + 静态块数量 + 每个有客户端组件的路由都有 page-*.js。
# 事故背景：半成品候选看着完整，上线后页面全部停在骨架屏，接口却仍是 200。
$nodeCheck = 'C:\Users\Administrator\.workbuddy\binaries\node\versions\22.22.2-6\node.exe'
if (-not (Test-Path -LiteralPath $nodeCheck)) { $nodeCheck = 'C:\Program Files\nodejs\node.exe' }
& $nodeCheck (Join-Path $Root 'scripts\check-next-build-integrity.mjs') --dist '.next-candidate' *>> $BuildLog
if ($LASTEXITCODE -ne 0) { throw "候选产物自洽校验未通过（码 $LASTEXITCODE），见 $BuildLog" }
Write-Step '候选产物自洽校验通过'
$bid = (Get-Content -LiteralPath (Join-Path $Cand 'BUILD_ID') -Raw).Trim()
Write-Step "候选校验通过：BUILD_ID=$bid"

# 三、切换
$prev = Join-Path $Web (".next-prod-prev-{0}" -f $Stamp)
try {
  Stop-Web8801
  $renamed = $false
  if (Test-Path -LiteralPath $Live) {
    try {
      Rename-Item -LiteralPath $Live -NewName (Split-Path -Leaf $prev) -ErrorAction Stop
      $renamed = $true
      Write-Step "旧产物改名 $(Split-Path -Leaf $prev)"
    } catch {
      # 有别的 next 实例(dev/其他端口)持有文件句柄时，目录改名必报 Access to the path is denied。
      # 退化路径(2026-12-15 实测可用)：直接 robocopy /MIR 覆盖，不整体改名。
      Write-Step "旧产物改名被占用（$($_.Exception.Message)），改用 robocopy /MIR 覆盖"
    }
  }
  if ($renamed) {
    Rename-Item -LiteralPath $Cand -NewName '.next-prod' -ErrorAction Stop
    Write-Step '候选产物已换名为 .next-prod'
  } else {
    & robocopy $Cand $Live /MIR /R:1 /W:1 /NFL /NDL /NJH /NJS /NP | Out-Null
    if (-not (Test-Path -LiteralPath (Join-Path $Live 'BUILD_ID'))) { throw 'robocopy 覆盖后 .next-prod 缺 BUILD_ID' }
    Write-Step '候选产物已覆盖 .next-prod（未改名）'
  }
} catch {
  Write-Step "切换失败：$($_.Exception.Message)（回滚）"
  if ((Test-Path -LiteralPath $prev) -and -not (Test-Path -LiteralPath $Live)) {
    Rename-Item -LiteralPath $prev -NewName '.next-prod' -ErrorAction Stop
  }
  Start-Web8801
  throw
}

Start-Web8801
if (-not (Wait-Web8801 180)) {
  Write-WebLogTail 25
  Write-Step '新产物起不来，回滚到上一份'
  Stop-Web8801
  if (Test-Path -LiteralPath $Live) { Rename-Item -LiteralPath $Live -NewName (".next-failed-{0}" -f $Stamp) }
  if (Test-Path -LiteralPath $prev) { Rename-Item -LiteralPath $prev -NewName '.next-prod' }
  Start-Web8801
  if (Wait-Web8801 180) { Write-Step '已回滚到上一份产物，8801 可用' }
  throw '新产物 120 秒内没有起来，已回滚'
}

Write-Step '新产物上线成功（8801 /login 200）'

# 三·五、路由冒烟（2026-12-15 立）
# 只判 200 抓不到「SSR 抛错 + 骨架屏兜住」这类故障：必须读服务端 err 日志增量。
$errLog = Get-ChildItem -LiteralPath $LogDir -Filter 'web-prod-*.err.log' -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
if ($errLog) {
  & $nodeCheck (Join-Path $Root 'scripts\check-web-routes-smoke.mjs') --errlog $errLog.FullName *>> $BuildLog
  $smokeCode = $LASTEXITCODE
} else {
  Write-Step '未找到本次 web-prod 错误日志，路由冒烟跳过（未判定，不记绿）'
  $smokeCode = 2
}
if ($smokeCode -ne 0) {
  Write-Step "路由冒烟未通过（码 $smokeCode），回滚到上一份产物，详见 $BuildLog"
  Stop-Web8801
  if (Test-Path -LiteralPath $Live) { Rename-Item -LiteralPath $Live -NewName (".next-failed-{0}" -f $Stamp) -ErrorAction SilentlyContinue }
  if (Test-Path -LiteralPath $prev) { Rename-Item -LiteralPath $prev -NewName '.next-prod' -ErrorAction SilentlyContinue }
  Start-Web8801
  throw '路由冒烟发现页面不可用，已回滚'
}
Write-Step '路由冒烟通过'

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
