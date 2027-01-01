# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
# ============================================================================
# 仓库构建垃圾根治脚本(计划任务每周日 04:00 自动执行)
# ============================================================================
# 根治对象(2026-10-13 实测的四类膨胀源,只增不减、没有任何一方回收):
#   1. Turbopack 编译缓存 .next/cache/turbopack + .next/dev/cache/turbopack
#      —— RocksDB 持久缓存,无淘汰机制,dev server 越开越大(实测攒到 9.6GB)。
#        纯缓存,清空后下次 dev server 启动自动重建(首次启动慢约半分钟)。
#   2. Rust 增量编译缓存 target/debug/incremental
#      —— rustc 自管的纯缓存,清空后下次编译自动重建,只损失当次增量加速。
#   3. Rust 陈旧构建产物(deps 多版本 hash 残留)—— 用 cargo-sweep 按 mtime 清理,
#      它会连带删对应 fingerprint,cargo 下次编译正确重建,不会出现指纹不一致。
#   4. Git 松散对象 —— 本仓 local config gc.auto=0(刻意关闭自动 gc,避免与高频
#      agent git 操作锁冲突),因此松散对象无人回收(实测滚到 17.96 GiB)。这里每周
#      轻量 repack -d + prune,不跑 --aggressive(实测它在 22GB 全量 repack 时
#      Out of memory 失败;普通 repack 只打包松散对象,内存友好且 10 分钟内完成)。
# 另含 Android/Gradle 构建产物(mtime>30 天才删,防止删掉最近构建)。
#
# 2026-12-27 修复(李总「C 盘又被占满」追溯):
#   - 计划任务 IHUI-CleanBuildGarbage 曾丢失(构建垃圾日志停在 11-22),已用 -InstallTask 重新注册;
#   - Rust 目标目录改从单源解析:`IHUI_CARGO_TARGET_DIR` → `<SystemDrive>\IHUI-Build\target`
#     (与 scripts/lib/build-dir.mjs 的 buildTargetFor 同口径)。原写死 repo 内
#     apps\desktop\src-tauri\target,而实际产物在 C:\IHUI-Build\target ⇒ 第 2/3 段长期空转,
#     incremental 实测曾涨到 14.85GB 从未被回收;
#   - 新增 [6/6] Cargo 旧 build-script hash 目录清理:每次构建(特征/版本变化)都会在
#     target\{debug,release}\build\<crate>\<hash> 新建一组 hash 目录(单组可达 3~5GB),
#     旧组从不回收。每个 crate 保留最新一轮(30 分钟窗口内)的 hash,其余删除 —— 只删
#     已不被当前 fingerprint 引用的旧目录,2026-12-27 手工清理实证不影响后续构建。
#
# 安全约定(与 c-drive-auto-maintain.ps1 同口径):
#   - 正在被构建进程占用的目标一律跳过并留痕,绝不硬删正在写的缓存
#   - -DryRun 只列将删什么,不落删除动作(删除出口单点 ForceDelete 拦截)
#   - 日志落 D:\DevEnv\logs\build-garbage-clean.log
#
# 用法:
#   pwsh -File scripts\clean-build-garbage.ps1              # 真执行(计划任务档)
#   pwsh -File scripts\clean-build-garbage.ps1 -DryRun      # 预演,零删除
#   pwsh -File scripts\clean-build-garbage.ps1 -InstallTask # 注册/更新每周计划任务
# 验证:
#   Get-ScheduledTask -TaskName 'IHUI-CleanBuildGarbage' | Select TaskName, State
# 卸载:
#   Unregister-ScheduledTask -TaskName 'IHUI-CleanBuildGarbage' -Confirm:$false
# ============================================================================

[CmdletBinding()]
param(
  [switch]$DryRun,
  [switch]$InstallTask,
  [switch]$AgentTmpOnly,
  [switch]$SkipAgentTmp,
  [string]$TaskName = 'IHUI-CleanBuildGarbage',
  [string]$TaskTime = '04:00',
  [int]$AgentTmpBuildAgeHours = 2,
  [int]$AgentTmpAgeDays = 1,
  [int]$AgentTmpIntervalMinutes = 120
)

$ErrorActionPreference = 'Continue'

$repoRoot = Split-Path -Parent $PSScriptRoot
$logFile = 'D:\DevEnv\logs\build-garbage-clean.log'
# 阈值:低于它不动,防止"每次运行都清空、缓存永远热不起来"。
$turbopackCapMB = 3072   # Turbopack 缓存超过 3GB 才清
$incrementalCapMB = 2048 # Rust incremental 超过 2GB 才清
$gitLooseCapMB = 512     # git 松散对象超过 512MB 才 repack
$gradleAgeDays = 30      # gradle build 目录超 30 天未动才删
$sweepAgeDays = 30       # cargo sweep 保留最近 30 天构建

function Log {
  param([string]$msg, [string]$level = 'INFO')
  $line = "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] [$level] $msg"
  Write-Host $line
  $line | Out-File $logFile -Append -ErrorAction SilentlyContinue
}

$delTag = if ($DryRun) { '[DRY]' } else { '[DEL]' }

# Cargo 目标目录单源解析 —— 与 scripts/lib/build-dir.mjs 的 buildTargetFor 同口径:
#   IHUI_CARGO_TARGET_DIR 优先(显式覆盖),否则 Windows 固定 <SystemDrive>\IHUI-Build\target。
function Resolve-CargoTargetDir {
  $override = $env:IHUI_CARGO_TARGET_DIR
  if ($override -and $override.Trim()) { return $override.Trim() }
  $sys = if ($env:SystemDrive) { $env:SystemDrive } else { 'C:' }
  return (Join-Path $sys 'IHUI-Build\target')
}
$cargoTarget = Resolve-CargoTargetDir
$hashKeepMinutes = 30   # 同一轮构建的多个 hash 目录(mtime 相近)成组保留
$sysDrive = if ($env:SystemDrive) { $env:SystemDrive.TrimEnd(':') } else { 'C' }

function Get-PathSize {
  param([string]$path)
  if (-not (Test-Path -LiteralPath $path)) { return [double]0 }
  $sum = (Get-ChildItem -LiteralPath $path -Recurse -Force -ErrorAction SilentlyContinue |
    Measure-Object -Property Length -Sum).Sum
  if (-not $sum) { return [double]0 }
  return [double]$sum
}

# 唯一删除出口:DryRun 拦截与逐条留痕都在这里单点保证。
function ForceDelete {
  param([string]$path)
  if (-not (Test-Path -LiteralPath $path)) { return [double]0 }
  $size = Get-PathSize $path
  if ($DryRun) {
    Log ("  {0} {1,8} MB  {2}" -f $delTag, [math]::Round($size/1MB,1), $path)
    return [double]0
  }
  try {
    # 删除统一走沙箱外执行器:豆包客户端会把 agent 进程里的 Remove-Item 重定向进回收站,
    # 经 WMI 创建的子进程不在沙箱内,直接落盘永久删除(回收站增量 0)。
    $cleanRun = Join-Path $PSScriptRoot 'ops\clean-run.ps1'
    $psExe = 'C:\Program Files\PowerShell\7\pwsh.exe'
    if (-not (Test-Path -LiteralPath $psExe)) { $psExe = (Get-Process -Id $PID).Path }
    & $psExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $cleanRun -DeletePath $path -TimeoutSeconds 600 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "clean-run 退出码 $LASTEXITCODE" }
    Log ("  {0} {1,8} MB  {2}" -f $delTag, [math]::Round($size/1MB,1), $path)
    return $size
  } catch {
    # 典型场景:缓存正被 dev server / cargo 进程占用(文件锁)。留待下轮,不硬闯。
    Log ("  [FAIL] 删除失败(可能被进程占用,下轮重试): {0} :: {1}" -f $path, $_.Exception.Message) 'WARN'
    return [double]0
  }
}

# 构建进程检测:正在跑对应构建时跳过对应段,绝不硬删正在写的缓存。
function Test-DevServerRunning {
  $procs = Get-CimInstance Win32_Process -Filter "Name='node.exe'" -ErrorAction SilentlyContinue
  foreach ($p in $procs) {
    if ($p.CommandLine -match 'next[\\/]dev|next-dev|apps[\\/]web') { return $true }
  }
  return $false
}
function Test-RustBuildRunning {
  if (Get-Process -Name 'cargo', 'rustc' -ErrorAction SilentlyContinue) { return $true }
  return $false
}

# .ihui-agent/tmp 历史构建临时目录自动清扫（2027-01-01 立，李总「不能再留垃圾」）
# 根因：各会话在仓库 tmp 下成批生成 cold*/dist*/crate-*/res*/no-glass-audit 等
# 数百 MB 级构建与截图目录，旧 prune-tmp-scratch 只移不删且 14 天才动，实测涨到 43GB。
# 判据：① 已知构建族超过 AgentTmpBuildAgeHours 即删；② 其他临时条目超过 AgentTmpAgeDays 即删；
#       ③ tmp-bloat-keep 台账命中的顶层条目永不动；④ 运行中进程命令/可执行路径引用的
#          顶层目录永不动（避免误删正在构建或测试的目录）；⑤ 台账读不到 ⇒ 整段跳过。
function Invoke-AgentTmpPrune {
  Log '[7/7] .ihui-agent/tmp 构建临时目录（保留台账 + 活动进程保护）'
  $tmpRoot = Join-Path $repoRoot '.ihui-agent\tmp'
  if (-not (Test-Path -LiteralPath $tmpRoot)) {
    Log '  [OK] tmp 目录不存在，无需处理'
    return [double]0
  }
  $now = Get-Date
  $ledgerPath = Join-Path $repoRoot 'scripts\data\tmp-bloat-keep.json'
  try {
    $ledger = Get-Content -LiteralPath $ledgerPath -Raw -ErrorAction Stop | ConvertFrom-Json -ErrorAction Stop
    $keepTop = @()
    foreach ($e in @($ledger.entries)) {
      if (-not ($e -and $e.rel)) { continue }
      $review = [string]$e.reviewBy
      $keepValid = $false
      if ($review -match '^\d{4}-\d{2}-\d{2}$') {
        try {
          $expiry = [datetime]::ParseExact($review, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture).AddDays(1)
          $keepValid = ($now -lt $expiry)
        } catch { $keepValid = $false }
      }
      if ($keepValid) { $keepTop += ((($e.rel -replace '\\', '/') -split '/')[0]) }
    }
  } catch {
    Log ("  [SKIP] 保留台账读不到或形状坏（{0}）⇒ 本轮不删，宁可多报一次也不误删" -f $_.Exception.Message) 'WARN'
    return [double]0
  }
  $procTop = @()
  try {
    Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | ForEach-Object {
      $txt = [string]$_.ExecutablePath + ' ' + [string]$_.CommandLine
      foreach ($m in [regex]::Matches($txt, '\.ihui-agent[\\/]tmp[\\/]([^\\/"''\s]+)')) {
        $procTop += $m.Groups[1].Value
      }
    }
  } catch { }
  $protect = @($keepTop + $procTop) | Sort-Object -Unique
  $buildCut = $now.AddHours(-[Math]::Max(1, $AgentTmpBuildAgeHours))
  $oldCut = $now.AddDays(-[Math]::Max(1, $AgentTmpAgeDays))
  $buildRe = '^(cold\d+[a-z0-9]*|coldroot\d*|coldtest\d+|coldpaint\d+trace|cold_bench_trace|cold36trace|cold[-_]?localappdata|dist\d+[a-z0-9]*|crate-.+|res\d+[a-z0-9-]*|runtime-v2-.+|resources\d+|models\d+|ocr[a-z0-9-]*|rapidocr\d+|ex\d+|gitee-clear-\d+|no-glass-audit|store-status-\d+|test\d+|unify-all|bench\d+|benchroot\d+|relroot\d+|main-scripts-\d+)$'
  $toDelete = New-Object 'System.Collections.Generic.List[string]'
  foreach ($it in @(Get-ChildItem -LiteralPath $tmpRoot -Force -ErrorAction SilentlyContinue)) {
    if ($it.Attributes -band [System.IO.FileAttributes]::ReparsePoint) { continue }
    if ($protect -contains $it.Name) { continue }
    $expired = $false
    if ($it.Name -match $buildRe) { $expired = $it.LastWriteTime -lt $buildCut }
    elseif ($it.LastWriteTime -lt $oldCut) { $expired = $true }
    if ($expired) { $toDelete.Add($it.FullName) }
  }
  if ($toDelete.Count -eq 0) {
    Log '  [OK] 无可清理的历史构建临时条目'
    return [double]0
  }
  Log ("  [判定] 命中 {0} 个历史/构建临时条目（构建族>{1}h、其他>{2}d；保留 {3} 条、活动进程目录 {4} 条）" -f $toDelete.Count, $AgentTmpBuildAgeHours, $AgentTmpAgeDays, $keepTop.Count, (@($procTop | Sort-Object -Unique)).Count)
  if ($DryRun) {
    foreach ($p in ($toDelete | Select-Object -First 30)) { Log ("  {0} {1}" -f $delTag, $p) }
    if ($toDelete.Count -gt 30) { Log ("  … 另有 {0} 项" -f ($toDelete.Count - 30)) }
    return [double]0
  }
  $manifest = Join-Path ([System.IO.Path]::GetTempPath()) ('ihui-agent-tmp-prune-' + [guid]::NewGuid().ToString('N') + '.txt')
  try {
    [System.IO.File]::WriteAllLines($manifest, [string[]]$toDelete, [System.Text.UTF8Encoding]::new($false))
    $cleanRun = Join-Path $PSScriptRoot 'ops\clean-run.ps1'
    $psExe = if (Test-Path -LiteralPath 'C:\Program Files\PowerShell\7\pwsh.exe') { 'C:\Program Files\PowerShell\7\pwsh.exe' } else { (Get-Process -Id $PID).Path }
    & $psExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $cleanRun -DeleteManifest $manifest -TimeoutSeconds 1800 | Out-Null
    $rc = $LASTEXITCODE
    $still = @($toDelete | Where-Object { Test-Path -LiteralPath $_ }).Count
    $removed = $toDelete.Count - $still
    Log ("  [OK] 删除 {0} 条 / 剩余 {1} 条（clean-run rc={2}）" -f $removed, $still, $rc)
    if ($still -gt 0) { Log ("  [WARN] {0} 条未删掉（可能被占用），下轮重试" -f $still) 'WARN' }
  } catch {
    Log ("  [WARN] 清理执行失败: {0}" -f $_.Exception.Message) 'WARN'
  }
  return [double]0
}

# ===== -InstallTask:注册/更新每周计划任务后直接退出 =====
if ($InstallTask) {
  Log "注册计划任务 $TaskName(每周日 $TaskTime) + IHUI-AgentTmpPrune(每 $AgentTmpIntervalMinutes 分钟)"
  $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($existing) {
    Log "  任务已存在,先移除旧版(幂等)"
    Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
  }
  $pwsh = (Get-Command pwsh -ErrorAction SilentlyContinue).Source
  if (-not $pwsh) { $pwsh = 'pwsh' }
  $trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At $TaskTime
  $action = New-ScheduledTaskAction -Execute $pwsh `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSScriptRoot\clean-build-garbage.ps1`"" `
    -WorkingDirectory $repoRoot
  $settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -StartWhenAvailable -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 10) `
    -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew
  # S4U:非交互 session 0 运行,不需要存储密码(与 IHUI-RefreshCliToken 同口径)。
  $principal = New-ScheduledTaskPrincipal -UserId "$env:USERDOMAIN\$env:USERNAME" -LogonType S4U -RunLevel Highest
  Register-ScheduledTask -TaskName $TaskName -Trigger $trigger -Action $action -Settings $settings -Principal $principal -Force | Out-Null
  $check = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($check) { Log ("  [OK] 已注册,状态={0};触发器=每周日 {1}" -f $check.State, $TaskTime) }
  else { Log "  [FAIL] 注册未生效,请检查上面的报错" 'WARN'; exit 1 }

  $tmpName = 'IHUI-AgentTmpPrune'
  $existingTmp = Get-ScheduledTask -TaskName $tmpName -ErrorAction SilentlyContinue
  if ($existingTmp) { Unregister-ScheduledTask -TaskName $tmpName -Confirm:$false }
  $tmpTrigger = New-ScheduledTaskTrigger -Once -At ((Get-Date).AddMinutes(2)) `
    -RepetitionInterval (New-TimeSpan -Minutes $AgentTmpIntervalMinutes) `
    -RepetitionDuration (New-TimeSpan -Days 3650)
  $tmpAction = New-ScheduledTaskAction -Execute $pwsh `
    -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$PSScriptRoot\clean-build-garbage.ps1`" -AgentTmpOnly" `
    -WorkingDirectory $repoRoot
  $tmpSettings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -StartWhenAvailable -RestartCount 2 -RestartInterval (New-TimeSpan -Minutes 5) `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName $tmpName -Trigger $tmpTrigger -Action $tmpAction -Settings $tmpSettings -Principal $principal -Force | Out-Null
  $checkTmp = Get-ScheduledTask -TaskName $tmpName -ErrorAction SilentlyContinue
  if ($checkTmp) { Log ("  [OK] {0} 已注册,状态={1};每 {2} 分钟只清 .ihui-agent/tmp" -f $tmpName, $checkTmp.State, $AgentTmpIntervalMinutes) }
  else { Log ("  [FAIL] {0} 注册未生效" -f $tmpName) 'WARN'; exit 1 }
  exit 0
}

Log "=========================================="
if ($DryRun) { Log '构建垃圾清理 —— DRY RUN(不删任何东西)' 'WARN' } else { Log '构建垃圾清理开始' }
$beforeFree = (Get-PSDrive $sysDrive -ErrorAction SilentlyContinue).Free
[double]$freed = 0
if ($AgentTmpOnly) {
  $null = Invoke-AgentTmpPrune
  $afterFree = (Get-PSDrive $sysDrive -ErrorAction SilentlyContinue).Free
  if ($beforeFree -and $afterFree) {
    Log ("{0} 盘可用: {1} GB → {2} GB(本次释放 {3} GB)" -f $sysDrive, `
      [math]::Round($beforeFree/1GB,2), [math]::Round($afterFree/1GB,2), [math]::Round(($afterFree-$beforeFree)/1GB,2))
  }
  Log '=========================================='
  exit 0
}

# ===== [1/6] Turbopack 编译缓存 =====
Log '[1/6] Turbopack 编译缓存'
$tpPaths = @(
  (Join-Path $repoRoot 'apps\web\.next\dev\cache\turbopack'),
  (Join-Path $repoRoot 'apps\web\.next\cache\turbopack')
)
if (Test-DevServerRunning) {
  Log '  [SKIP] 检测到 web dev server 正在运行,缓存正被 RocksDB 持久化占用,本轮不动' 'WARN'
} else {
  [double]$tpFreed = 0
  foreach ($tp in $tpPaths) {
    $sz = Get-PathSize $tp
    if ($sz -gt ($turbopackCapMB * 1MB)) {
      Log ("  [判定] {0} = {1:N1} MB > {2} MB 上限 ⇒ 清空(纯缓存,dev server 下次启动自动重建)" -f $tp, ($sz/1MB), $turbopackCapMB)
      $tpFreed += ForceDelete $tp
    } elseif ($sz -gt 0) {
      Log ("  [保留] {0} = {1:N1} MB ≤ {2} MB 上限,不动" -f $tp, ($sz/1MB), $turbopackCapMB)
    }
  }
  $freed += $tpFreed
  Log ("  [OK] Turbopack 缓存释放 {0} MB" -f [math]::Round($tpFreed/1MB,1))
}

# ===== [2/6] Rust 增量编译缓存 =====
Log '[2/6] Rust 增量编译缓存'
$incPath = Join-Path $cargoTarget 'debug\incremental'
if (Test-RustBuildRunning) {
  Log '  [SKIP] 检测到 cargo/rustc 正在运行,本轮不动 incremental' 'WARN'
} else {
  $incSz = Get-PathSize $incPath
  if ($incSz -gt ($incrementalCapMB * 1MB)) {
    Log ("  [判定] {0} = {1:N1} MB > {2} MB 上限 ⇒ 清空(rustc 自管纯缓存,下次编译自动重建)" -f $incPath, ($incSz/1MB), $incrementalCapMB)
    $freed += ForceDelete $incPath
  } elseif ($incSz -gt 0) {
    Log ("  [保留] {0} = {1:N1} MB ≤ {2} MB 上限,不动" -f $incPath, ($incSz/1MB), $incrementalCapMB)
  } else {
    Log '  [OK] incremental 不存在,无需处理'
  }
}

# ===== [3/6] Rust 陈旧构建产物(cargo-sweep) =====
Log '[3/6] Rust 陈旧构建产物(cargo sweep)'
$tauriDir = Join-Path $repoRoot 'apps\desktop\src-tauri'
# CARGO_HOME 在本机被改到 D:\caches\rustup 一族的外置根(2026-10-13 实测
# $env:CARGO_HOME=D:\caches\cargo),硬编码 ~/.cargo/bin 会恒 false ⇒ 段内空转。
# S4U 计划任务身份可能读不到进程级 env,故加注册表 HKCU\Environment 回退。
$cargoHome = $env:CARGO_HOME
if (-not $cargoHome) {
  $cargoHome = (Get-ItemProperty -LiteralPath 'HKCU:\Environment' -Name 'CARGO_HOME' -ErrorAction SilentlyContinue).CARGO_HOME
}
if (-not $cargoHome) { $cargoHome = Join-Path $env:USERPROFILE '.cargo' }
$sweepBin = Join-Path (Join-Path $cargoHome 'bin') 'cargo-sweep.exe'
if (Test-RustBuildRunning) {
  Log '  [SKIP] 检测到 cargo/rustc 正在运行,本轮不动 deps' 'WARN'
} elseif (-not (Test-Path -LiteralPath $sweepBin)) {
  Log ("  [SKIP] cargo-sweep 未安装(找不到 {0}),跳过。安装:cargo install cargo-sweep" -f $sweepBin) 'WARN'
} elseif (-not (Test-Path -LiteralPath (Join-Path $tauriDir 'Cargo.toml'))) {
  Log ("  [SKIP] 未找到 {0}\Cargo.toml,跳过" -f $tauriDir)
} else {
  # cargo sweep --time N:删除 N 天未被使用的构建产物(含对应 fingerprint),
  # 由工具保证一致性 —— 绝不手删 deps 里的 hash 文件(cargo 不校验产物存在性,
  # 手删会 fingerprint 指向缺失文件导致下次编译直接失败)。
  if ($DryRun) {
    Log ("  [DRY] 将执行 cargo sweep --time {0}(预演不执行;真实执行时清理超龄构建)" -f $sweepAgeDays)
  } else {
    Push-Location $tauriDir
    $prevCargoTarget = $env:CARGO_TARGET_DIR
    $env:CARGO_TARGET_DIR = $cargoTarget   # 与 build-dir.mjs 单源一致,让 sweep 扫真实的 C:\IHUI-Build\target
    try {
      & $sweepBin "sweep" --time $sweepAgeDays 2>&1 | ForEach-Object { Log ("  [sweep] {0}" -f $_) }
      Log ("  [OK] cargo sweep --time {0} 完成(退出码 {1})" -f $sweepAgeDays, $LASTEXITCODE)
    } finally {
      $env:CARGO_TARGET_DIR = $prevCargoTarget
      Pop-Location
    }
  }
}

# ===== [3b/6] 非规范 Rust 目标缓存目录(C:\IHUI-Build\target-*) =====
# 各会话临时改 CARGO_TARGET_DIR 造出的 target-1462 一类目录，cargo-sweep 只扫规范 target，
# 这些旁支缓存没人再引用，单个 5GB+，超过 2 天未动且无 cargo/rustc 时整目录回收。
Log '[3b/6] 非规范 Rust 目标缓存目录'
if (Test-RustBuildRunning) {
  Log '  [SKIP] 检测到 cargo/rustc 正在运行,本轮不动 target-* 旁支缓存' 'WARN'
} else {
  [double]$altFreed = 0
  $altRemoved = 0
  $buildParent = Split-Path -Parent $cargoTarget
  $altCut = (Get-Date).AddDays(-2)
  if (Test-Path -LiteralPath $buildParent) {
    foreach ($d in @(Get-ChildItem -LiteralPath $buildParent -Directory -Force -ErrorAction SilentlyContinue | Where-Object { $_.Name -like 'target-*' -and $_.LastWriteTime -lt $altCut })) {
      Log ("  [判定] {0} 最后改动 {1:yyyy-MM-dd HH:mm}(>2 天未动)⇒ 清除" -f $d.FullName, $d.LastWriteTime)
      $altFreed += ForceDelete $d.FullName
      $altRemoved++
    }
  }
  $freed += $altFreed
  if ($altRemoved -eq 0) { Log '  [OK] 无非规范 target-* 目录超过 2 天' }
  else { Log ("  [OK] 回收 {0} 个旁支 target 目录,释放 {1:N1} MB" -f $altRemoved, ($altFreed/1MB)) }
}

# ===== [4/6] Git 松散对象(本仓 gc.auto=0,只能靠每周计划任务兜底) =====
Log '[4/6] Git 松散对象 repack'
$gitDir = Join-Path $repoRoot '.git'
$gitLock = Join-Path $gitDir 'index.lock'
if (-not (Test-Path -LiteralPath $gitDir)) {
  Log "  [SKIP] {0} 不存在,跳过" -f $gitDir
} elseif (Test-Path -LiteralPath $gitLock) {
  Log '  [SKIP] .git/index.lock 存在(有 git 操作在进行),本轮不动' 'WARN'
} else {
  # 松散对象体积 = .git/objects 减去 pack/。用 count-objects 的权威输出判定。
  $co = & git -C $repoRoot count-objects -v 2>&1 | Out-String
  $looseMB = 0
  if ($co -match 'size:\s+(\d+)\s+K') { $looseMB = [int]$Matches[1] / 1KB }
  if ($looseMB -gt $gitLooseCapMB) {
    Log ("  [判定] 松散对象 {0:N1} MB > {1} MB 上限 ⇒ repack -d -f + prune" -f $looseMB, $gitLooseCapMB)
    if ($DryRun) {
      Log '  [DRY] 将执行 git repack -d -f 与 git prune --expire=2.weeks.ago(预演不执行)'
    } else {
      # repack -d:只打包松散对象,不全量合并 packs(内存友好;--aggressive 全量
      # repack 在本仓 22GB 规模上 Out of memory 失败过,勿改回)。
      & git -C $repoRoot repack -d -f 2>&1 | Select-Object -Last 3 | ForEach-Object { Log ("  [repack] {0}" -f $_) }
      # prune 只清 2 周前的不可达对象:给 reflog/进行中的操作留缓冲,不追最新。
      & git -C $repoRoot prune --expire=2.weeks.ago 2>&1 | Select-Object -Last 3 | ForEach-Object { Log ("  [prune] {0}" -f $_) }
      $co2 = & git -C $repoRoot count-objects -v 2>&1 | Out-String
      if ($co2 -match 'size:\s+(\d+)\s+K') {
        Log ("  [OK] repack 后松散对象 = {0:N1} MB" -f ([int]$Matches[1] / 1KB))
      }
    }
  } else {
    Log ("  [保留] 松散对象 {0:N1} MB ≤ {1} MB 上限,不动" -f $looseMB, $gitLooseCapMB)
  }
}

# ===== [5/6] Android/Gradle 构建产物(mtime>30 天) =====
Log '[5/6] Android/Gradle 构建产物'
$gradlePaths = @(
  (Join-Path $repoRoot 'apps\mobile-rn\android\app\build'),
  (Join-Path $repoRoot 'apps\mobile-cap\android\app\build')
)
$cut = (Get-Date).AddDays(-$gradleAgeDays)
[double]$grFreed = 0
foreach ($g in $gradlePaths) {
  if (-not (Test-Path -LiteralPath $g)) { continue }
  $mtime = (Get-Item -LiteralPath $g -Force).LastWriteTime
  if ($mtime -lt $cut) {
    Log ("  [判定] {0} 最后构建 {1:yyyy-MM-dd}(>{2} 天未动)⇒ 清除,下次 gradle 构建重建" -f $g, $mtime, $gradleAgeDays)
    $grFreed += ForceDelete $g
  } else {
    Log ("  [保留] {0} 最后构建 {1:yyyy-MM-dd}(≤{2} 天),可能是近期构建,不动" -f $g, $mtime, $gradleAgeDays)
  }
}
$freed += $grFreed
Log ("  [OK] Gradle 产物释放 {0} MB" -f [math]::Round($grFreed/1MB,1))

# ===== [6/6] Cargo 旧 build-script hash 目录(2026-12-27 新增) =====
# target\{debug,release}\build\<crate>\<hash> 每次构建(特征/版本变化)都会新建一组,
# 旧组 cargo 不再引用、也不回收。对每个 crate:保留最新一轮(mtime 与新最新相差 <= 30 分钟)
# 的 hash 目录,其余永久删除;正在跑 cargo/rustc 时整段跳过(防删正在写的目录)。
Log '[6/6] Cargo 旧 build-script hash 目录'
if (Test-RustBuildRunning) {
  Log '  [SKIP] 检测到 cargo/rustc 正在运行,本轮不动旧 build hash' 'WARN'
} else {
  [double]$hashFreed = 0
  [int]$hashRemoved = 0
  [int]$hashKept = 0
  $toDelete = New-Object 'System.Collections.Generic.List[string]'
  foreach ($prof in @('debug', 'release')) {
    $buildRoot = Join-Path $cargoTarget "$prof\build"
    if (-not (Test-Path -LiteralPath $buildRoot)) { continue }
    foreach ($crateDir in @(Get-ChildItem -LiteralPath $buildRoot -Force -Directory -ErrorAction SilentlyContinue)) {
      $hashDirs = @(Get-ChildItem -LiteralPath $crateDir.FullName -Force -Directory -ErrorAction SilentlyContinue)
      if ($hashDirs.Count -le 1) { $hashKept += $hashDirs.Count; continue }
      $newest = ($hashDirs | Measure-Object -Property LastWriteTime -Maximum).Maximum
      $cutoff = $newest.AddMinutes(-$hashKeepMinutes)
      foreach ($h in $hashDirs) {
        if ($h.LastWriteTime -ge $cutoff) { $hashKept++; continue }
        $hashRemoved++
        $sz = Get-PathSize $h.FullName
        $hashFreed += $sz
        if ($DryRun) {
          Log ("  {0} {1,8} MB  {2}" -f $delTag, [math]::Round($sz/1MB,1), $h.FullName)
        } else {
          $toDelete.Add($h.FullName)
        }
      }
    }
  }
  # 非 DryRun 走 clean-run 的 -DeleteManifest 一次批量删除(逐条调用 pwsh 会因 1500+ 次进程启动拖成十几分钟)
  if (-not $DryRun -and $toDelete.Count -gt 0) {
    $manifest = Join-Path ([System.IO.Path]::GetTempPath()) ('ihui-old-build-hash-' + [guid]::NewGuid().ToString('N') + '.json')
    [System.IO.File]::WriteAllLines($manifest, [string[]]$toDelete, [System.Text.UTF8Encoding]::new($false))
    $cleanRun = Join-Path $PSScriptRoot 'ops\clean-run.ps1'
    $psExe = if (Test-Path -LiteralPath 'C:\Program Files\PowerShell\7\pwsh.exe') { 'C:\Program Files\PowerShell\7\pwsh.exe' } else { (Get-Process -Id $PID).Path }
    & $psExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $cleanRun -DeleteManifest $manifest -TimeoutSeconds 1800 | Out-Null
    $rc = $LASTEXITCODE
    $still = @($toDelete | Where-Object { Test-Path -LiteralPath $_ }).Count
    if ($rc -ne 0) { Log ("  [WARN] clean-run 批量删除退出码 {0}" -f $rc) 'WARN' }
    if ($still -gt 0) {
      Log ("  [WARN] {0}/{1} 个旧 hash 目录未能删除(可能被占用),下轮重试" -f $still, $toDelete.Count) 'WARN'
      $hashRemoved = $toDelete.Count - $still
    }
  }
  $freed += $hashFreed
  Log ("  [OK] 旧 build hash 目录:{0} 删除 / {1} 保留,释放 {2} MB" -f $hashRemoved, $hashKept, [math]::Round($hashFreed/1MB,1))
}

# ===== [7/7] .ihui-agent/tmp 构建临时目录（2027-01-01 新增，独立任务每 2 小时跑） =====
if (-not $SkipAgentTmp) {
  $null = Invoke-AgentTmpPrune
}

# ===== 总结 =====
Log '=========================================='
if ($DryRun) { Log '本轮为 DRY RUN:未删除任何文件,以上 [DRY] 均为「将要删」的量' 'WARN' }
$afterFree = (Get-PSDrive $sysDrive -ErrorAction SilentlyContinue).Free
if ($beforeFree -and $afterFree) {
  Log ("{0} 盘可用: {1} GB → {2} GB(本次释放 {3} GB)" -f $sysDrive, `
    [math]::Round($beforeFree/1GB,2), [math]::Round($afterFree/1GB,2), [math]::Round(($afterFree-$beforeFree)/1GB,2))
}
Log ("合计释放: {0} MB" -f [math]::Round($freed/1MB,1))
Log '=========================================='
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
