# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$tmpDist = '.next-build'
$env:IHUI_BUILD_DIST = $tmpDist
$env:IHUI_TURBOPACK_ROOT = 'D:\'
$env:IHUI_SKIP_TS_CHECK = '1'
# 2026-12-15：Next 默认构建开始时 cleanDistDir，Windows 上删 <distDir>/types 稳定抛
# ENOTEMPTY(实测 12-15 06:28~06:45 连续多轮 rc=1)。本脚本每轮已自行 rd /s /q .next-build，
# 故显式关闭框架侧清理，避免"清不掉 → 整次构建被打断"。
$env:IHUI_SKIP_CLEAN_DIST = '1'
$env:NODE_OPTIONS = '--max-old-space-size=12288'
$nodeExe = 'D:\DevEnv\runtimes\node\node.exe'
$pwshExe = 'C:\Program Files\PowerShell\7\pwsh.exe'
$freezeState = 'D:\DevEnv\ihui-jobs\.hot-freeze.json'
$t0 = Get-Date

$lockPath = 'D:\DevEnv\ihui-jobs\.build.lock'
# 2026-12-13 改：构建锁从"文件独占句柄"换成"命名互斥体"。
# 立因（实测）：原实现靠 CreateNew 建锁、靠 Remove-Item 清锁；本机火绒(sysdiag)拦删除，
# 残留的 .build.lock 两个宽限轮都删不掉 ⇒ 每轮都走 'BUILD_LOCKED no-handle' exit 28，
# 部署环看着在跑、生产永不前进。命名互斥体是内核对象：进程活着就占着，进程消失即被系统
# 回收（AbandonedMutex），不存在"残留锁删不掉"这一形态，也不碰文件系统。
$buildMutex = New-Object System.Threading.Mutex($false, 'Global\IHUI-AUTO-BUILD-LOCK')
$lockHandle = $true   # 兼容 finally 的老判据：非空即"本进程持锁中"
$mutexGot = $false
try { $mutexGot = $buildMutex.WaitOne(3000) }
catch [System.Threading.AbandonedMutexException] { $mutexGot = $true }
if (-not $mutexGot) { Write-Output 'BUILD_LOCKED mutex-held'; exit 28 }
# 状态文件只为"人看得见谁在构建"：写失败不算错（覆盖写是放行面；新建被拦也不影响互斥语义）
try { [IO.File]::WriteAllText($lockPath, ($PID.ToString() + "`n" + (Get-Date -Format o)), [Text.UTF8Encoding]::new($false)) } catch { }
try {
  Set-Location 'D:\IHUI-AI'
  & 'C:\Program Files\Git\cmd\git.exe' -C 'D:\IHUI-AI' rev-parse HEAD
  # 0) 热文件冻结（v3.6）：生产构建源与并行会话共用一棵工作树，5 分钟内还在被写的源码
  #    会让 align 一直 exit 29 把构建饿死。这里先把它临时钉成 HEAD 版本（原稿完整备份），
  #    构建后再由 -Thaw 条件还原：构建期间没人再动 ⇒ 还原原稿；有人又写 ⇒ 保留对方新内容
  #    并判定本次产物不可信（exit 30 丢弃），绝不拿混合内容上线。
  & $pwshExe -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\freeze-hot-files.ps1' -Freeze
  if ($LASTEXITCODE -eq 26) { Write-Output 'BUILD_FREEZE_FAIL'; exit 26 }
  # 1) 构建源工作树对齐 HEAD（生产构建源长期滞后会让线上跑旧代码）
  $alignRc = 0
  for ($try = 1; $try -le 3; $try++) {
    & $pwshExe -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\align-worktree-head.ps1' -Strict
    $alignRc = $LASTEXITCODE
    if ($alignRc -ne 29) { break }
    # 对齐瞬间又冒出正在写的文件：再冻结一轮，最多 3 次
    & $pwshExe -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\freeze-hot-files.ps1' -Freeze
    if ($LASTEXITCODE -eq 26) { break }
  }
  if ($alignRc -eq 29) { Write-Output 'BUILD_DEFERRED_ACTIVE_WRITES'; exit 29 }
  if ($alignRc -ne 0) { Write-Output ('ALIGN_FAIL rc=' + $alignRc); exit 26 }
  & $pwshExe -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\normalize-app-index.ps1'
  # 2) 重建 dist 滞后的 workspace 包：web 端对这些包走 package.json exports→dist，
  #    dist 里没有新导出（如 FOCUS_RING_CLASS）会让 next build 直接编译失败。
  $pkgRoot = 'D:\IHUI-AI\packages'
  $rebuilt = @(); $skipped = @()
  foreach ($pd in Get-ChildItem $pkgRoot -Directory) {
    $distDir = Join-Path $pd.FullName 'dist'
    $srcDir = Join-Path $pd.FullName 'src'
    if (!(Test-Path $distDir) -or !(Test-Path $srcDir)) { continue }
    # 只重建「消费方走 dist」的包（main/exports 指向 dist/）；main 指向 src 的包（如 ui-react）由 web 直接编译源码，无需 dist
    $needsDist = $false
    $pjp = Join-Path $pd.FullName 'package.json'
    if (Test-Path $pjp) {
      try { $pj = Get-Content $pjp -Raw | ConvertFrom-Json; if (("$($pj.main)" -match 'dist/') -or ("$($pj.module)" -match 'dist/')) { $needsDist = $true } } catch { }
    }
    if (-not $needsDist) { continue }
    $sn = (Get-ChildItem $srcDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object LastWriteTime -Maximum).Maximum
    $dn = (Get-ChildItem $distDir -Recurse -File -ErrorAction SilentlyContinue | Measure-Object LastWriteTime -Maximum).Maximum
    if (-not ($sn -gt $dn)) { continue }
    Push-Location $pd.FullName
    $ab = 'D:\IHUI-AI\scripts\lib\atomic-build.mjs'
    $abArgs = @($ab, '-p', 'tsconfig.json')
    if (Test-Path (Join-Path $pd.FullName 'scripts\copy-assets.mjs')) { $abArgs += @('--copy-assets', 'scripts\copy-assets.mjs') }
    & $nodeExe @abArgs 2>&1 | Out-Null
    $rc = $LASTEXITCODE
    Pop-Location
    if ($rc -eq 0) { $rebuilt += $pd.Name } else { $skipped += ($pd.Name + ':' + $rc) }
  }
  Write-Output ('PKG_REBUILT=' + ($rebuilt -join ',') + ' SKIP=' + ($skipped -join ','))
  # 3) packages 源码 + dist 一起镜像到生产树（junction 指向生产树，dist 必须同源）
  & 'C:\Windows\System32\robocopy.exe' 'D:\IHUI-AI\packages' 'D:\DevEnv\ihui-prod\packages' /MIR /XD node_modules .git .turbo /NFL /NDL /NJH /R:1 /W:1 /MT:16 | Out-Null
  if ($LASTEXITCODE -ge 8) { Write-Output ('SYNC_FAIL rc=' + $LASTEXITCODE); exit 24 }
  # 4) 独立目录构建（不碰 .next-deploy，避开并发构建抢同一目录）
  Set-Location 'D:\IHUI-AI\apps\web'
  if (Test-Path $tmpDist) { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $tmpDist + '"') 2>&1 | Out-Null }
  & $nodeExe 'node_modules\next\dist\bin\next' build
  if ($LASTEXITCODE -ne 0) { Write-Output ('BUILD_FAIL rc=' + $LASTEXITCODE); exit 22 }
  if (-not (Test-Path (Join-Path $tmpDist 'BUILD_ID'))) { Write-Output 'BUILD_FAIL no-build-id'; exit 23 }
  $newBid = (Get-Content (Join-Path $tmpDist 'BUILD_ID') -Raw).Trim()
  # 5) 产物可信性闸：构建期间热文件若又被并行会话改写，本次产物可能混入半成品 ⇒ 丢弃不换位
  if (Test-Path $freezeState) {
    & $pwshExe -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\freeze-hot-files.ps1' -Thaw
    $thawRc = $LASTEXITCODE
    if ($thawRc -eq 31) {
      if (Test-Path $tmpDist) { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $tmpDist + '"') 2>&1 | Out-Null }
      Write-Output 'BUILD_DISCARDED_HOT_CHANGED'
      exit 30
    }
  }
  # 6) 原子替换 .next-deploy
  if (Test-Path '.next-deploy') {
    try { [IO.Directory]::Move((Join-Path (Get-Location) '.next-deploy'), (Join-Path (Get-Location) ('.next-deploy.prev-' + $stamp))) }
    catch {
      $empty = 'C:\Windows\Temp\ihui-empty-dir'
      if (!(Test-Path $empty)) { New-Item -ItemType Directory -Path $empty -Force | Out-Null }
      robocopy $empty '.next-deploy' /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
      & 'C:\Windows\System32\cmd.exe' /c 'rd /s /q ".next-deploy"' 2>&1 | Out-Null
    }
  }
  try { [IO.Directory]::Move((Join-Path (Get-Location) $tmpDist), (Join-Path (Get-Location) '.next-deploy')) }
  catch { Write-Output ('SWAP_FAIL ' + $_.Exception.Message); exit 25 }
  Get-ChildItem -Directory -Filter '.next-deploy.prev-*' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -Skip 2 | ForEach-Object { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $_.FullName + '"') 2>&1 | Out-Null }
  $elapsed = [int]((Get-Date) - $t0).TotalSeconds
  Write-Output ('BUILD_OK bid=' + $newBid + ' sec=' + $elapsed)
  exit 0
} finally {
  # 任何退出路径都要把冻结的热文件还原回并行会话的原稿（state 不在则自动 no-op）
  try {
    if (Test-Path $freezeState) {
      & $pwshExe -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\freeze-hot-files.ps1' -Thaw | Out-Null
    }
  } catch { }
  if ($lockHandle) { try { $buildMutex.ReleaseMutex() } catch { } ; try { $buildMutex.Dispose() } catch { } }
  # 不再 Remove-Item 锁文件：火绒拦删除，删不掉只会留个"谁在构建"的痕迹；互斥体已释放即代表锁已放。
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
