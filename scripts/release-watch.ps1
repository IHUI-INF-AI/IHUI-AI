# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 自动发版驱动（v7，2026-12-15 收编入仓）
# 来源：C:\Users\Administrator\_release_watch.ps1（v7），收编后由计划任务 "\IHUI-AI release-watch"
# 经 release-watch-hidden.vbs 隐藏启动 —— 重启电脑后自动恢复，零控制台窗口。
#
# v6 实测：并发会话批量提交是"攒 10-80 个文件 → 一次性 commit"，构建面干净窗口只有几秒，
#       所以 2 秒轮询 git status（~200ms）抓窗口是对的。
# v6 缺陷（12-15 暴露）：构建面干净时每 2 秒都 spawn 一次发版脚本（含联网查 latest），
#       发版脚本走 skipped-same-version（版本未提升）→ 永远跳过 → 变成 30 次/分 的 spawn+联网风暴。
# v7 修正：
#   1) 上次结果 skipped-* 且 app-version.json 内容未变 ⇒ 本轮不调发版，sleep 10 秒再看（省 spawn/联网）；
#   2) app-version.json 一变化（有人提版本）⇒ 立刻重试发版；
#   3) 构建面出现新改动（脏）⇒ 等窗口，干净后调发版；
#   4) 单实例锁：计划任务重复拉起时只保留一个守望器。
# v8（12-15 收尾补）：
#   1) v7 的 $maxRounds=100000 按 2 秒/轮 ≈ 55 小时就自尽 —— 周末挂机两天守望器静默死亡且无自愈。
#      改为无限循环；进程若异常退出由 release-watch-hidden.vbs 的 Do 循环 10 秒后重启。
#   2) 构建面脏时会吞掉"版本已待发"事实（今天 512 项在飞即此场景）——脏分支里比对
#      app-version.json 与 state.lastVersion，不一致就在日志标 ⚠ 待发版本，人一眼看出为何没发。
#   3) 日志超过 5MB 滚动为 .1 备份，防脏状态每 60 秒一行把日志撑爆。
# 日志：C:\IHUI-AI\logs\release-watch.log
$ErrorActionPreference = 'Continue'
$log = 'C:\IHUI-AI\logs\release-watch.log'
function W($m) {
  try {
    if ((Test-Path $log) -and ((Get-Item $log).Length -gt 5MB)) {
      $bak = "$log.1"
      Remove-Item $bak -Force -ErrorAction SilentlyContinue
      Move-Item $log $bak -Force -ErrorAction SilentlyContinue
    }
  } catch {}
  Add-Content -Path $log -Value ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) -Encoding UTF8
}
Set-Location C:\IHUI-AI

# 单实例锁：计划任务可能重复拉起（onstart + 周期触发），只允许一个守望器。
$sameWatch = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'release-watch\.ps1' -and $_.ProcessId -ne $PID })
if ($sameWatch.Count -gt 0) { W ("已有守望器在运行(pid=" + $sameWatch[0].ProcessId + ")，本实例退出"); exit 0 }

W '==== autodrive start (v8: infinite-loop + pending-version hint) ===='

# PATH 自愈(2026-12-15):agent 会话曾出现进程 PATH 被裁剪(System32/Git/nodejs 全丢)。
# 危害不是"跑不起来"而是"跑起来判错":`& git status` 失败返回空数组 ⇒ buildDirty=0
# ⇒ 把有未提交改动的工作树当成干净,直接对脏树发版。这里 ① 把必需目录补回 PATH,
# ② 解析出 git/pwsh 的绝对路径,下面每轮判定前显式确认可用,不可用就按"未判定"跳过。
foreach ($d in @("$env:SystemRoot\System32", "$env:SystemRoot\System32\Wbem", "$env:SystemRoot")) {
  if ((Test-Path -LiteralPath $d) -and (($env:PATH -split ';') -notcontains $d)) { $env:PATH = "$d;$env:PATH" }
}
$gitExe = (Get-Command git -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
$pwshExe = (Get-Command pwsh -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source
if (-not $pwshExe) { $pwshExe = (Get-Process -Id $PID).Path }
# PATH 全被裁剪时 Get-Command 也找不到 git(鸡生蛋),按常见安装位置现测兜底(存在才取)。
if (-not $gitExe) {
  foreach ($cand in @(
      "$env:ProgramFiles\Git\cmd\git.exe",
      "${env:ProgramFiles(x86)}\Git\cmd\git.exe",
      "$env:LOCALAPPDATA\Programs\Git\cmd\git.exe"
    )) {
    if ($cand -and (Test-Path -LiteralPath $cand)) { $gitExe = $cand; break }
  }
}
if ($gitExe) { $gitDir = Split-Path -Parent $gitExe; if (($env:PATH -split ';') -notcontains $gitDir) { $env:PATH = "$gitDir;$env:PATH" } }
# node 必须优先取「系统安装」那一份:守护进程若继承 agent 会话的 PATH,Get-Command 会先命中
# 会话沙箱里的临时 node(sandbox_runtime/...),那个 node 随会话消失 ⇒ 发版链下次就断。
$nodeExe = ''
foreach ($cand in @("$env:ProgramFiles\nodejs\node.exe", "$env:LOCALAPPDATA\Programs\nodejs\node.exe")) {
  if ($cand -and (Test-Path -LiteralPath $cand)) { $nodeExe = $cand; break }
}
if (-not $nodeExe) { $nodeExe = (Get-Command node -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1).Source }
if ($nodeExe) {
  $nodeDir = Split-Path -Parent $nodeExe
  if (($env:PATH -split ';') -notcontains $nodeDir) { $env:PATH = "$nodeDir;$env:PATH" }
}
W ("工具解析: git={0} pwsh={1} node={2}" -f $(if ($gitExe) { $gitExe } else { '(不可用)' }), $pwshExe, $(if ($nodeExe) { $nodeExe } else { '(不可用)' }))

$buildFacePattern = '^(apps/mobile-rn/(?!android/)|packages/(app|ui-native|shared|design-tokens)/|packages/i18n/(src/|messages/(shared|mobile-rn)/)|package\.json$|pnpm-lock\.yaml$|pnpm-workspace\.yaml$)'
$lastNote = ''
$skippedLast = $false
$lastVer = ''
$i = 0
while ($true) {
  $i++
  $running = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'mobile-release-on-clean-main' })
  if ($running.Count -gt 0) {
    # 构建中：每 20 秒看一次（构建 20+ 分钟）
    for ($k = 0; $k -lt 10; $k++) {
      Start-Sleep -Seconds 2
      $still = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'mobile-release-on-clean-main' })
      if ($still.Count -eq 0) { break }
    }
    continue
  }
  if (-not $gitExe -or -not (Test-Path -LiteralPath $gitExe)) {
    # 没判 ≠ 判过:读不到构建面就跳过,绝不让"空数组"冒充"构建面干净"。
    W ("轮次 {0}: git 不可用(PATH 被裁剪?)⇒ 本轮未判定跳过" -f $i)
    Start-Sleep -Seconds 10
    continue
  }
  $d = @(& $gitExe status --porcelain --untracked-files=no -- apps/mobile-rn packages/app packages/ui-native packages/shared packages/design-tokens packages/i18n package.json pnpm-lock.yaml pnpm-workspace.yaml 2>$null | Where-Object { $_ -ne '' })
  $buildDirty = @($d | Where-Object { ((($_ -replace '^..\s+', '').Trim('"')) -match $buildFacePattern) })
  if ($buildDirty.Count -gt 0) {
    # 脏状态下也要让人看出"有没有版本卡着在等窗口"
    $pending = ''
    try {
      $verFile = (Get-Content 'C:\IHUI-AI\app-version.json' -Raw -Encoding UTF8 | ConvertFrom-Json).version
      $stNow = Get-Content 'C:\IHUI-AI\.ihui-agent\state\mobile-release-auto\state.json' -Raw -Encoding UTF8 | ConvertFrom-Json
      $published = ([string]$stNow.lastVersion).Split('/')[0]
      if ($verFile -and $published -and ($verFile -ne $published)) { $pending = "  ⚠ 版本 $verFile 已待发（已发 $published），等窗口" }
    } catch {}
    $note = "轮次 ${i}: 构建面脏 $($buildDirty.Count) 项，等窗口$pending"
    if ($note -ne $lastNote -and $i % 30 -eq 0) { W $note }
    $lastNote = $note
    Start-Sleep -Seconds 2
    continue
  }
  # v7 退避：上次 skipped 且 app-version.json 未变 ⇒ 不重复调发版
  $verNow = ''
  try { $verNow = ((Get-Content 'C:\IHUI-AI\app-version.json' -Raw -Encoding UTF8) -replace '\s', '') } catch {}
  if ($skippedLast -and $verNow -eq $lastVer) {
    Start-Sleep -Seconds 10
    continue
  }
  # 构建面干净 ⇒ 叫发版
  $outFile = "C:\IHUI-AI\.ihui-agent\state\mobile-release-auto\watch-run-$(Get-Date -Format 'HHmmss').log"
  W ("轮次 {0}: 构建面干净，调发版（明细 {1}）" -f $i, (Split-Path -Leaf $outFile))
  & $pwshExe -NoProfile -File 'C:\IHUI-AI\scripts\mobile-release-on-clean-main.ps1' *> $outFile
  $code = $LASTEXITCODE
  $st = $null
  try { $st = Get-Content 'C:\IHUI-AI\.ihui-agent\state\mobile-release-auto\state.json' -Raw -Encoding UTF8 | ConvertFrom-Json } catch {}
  $res = if ($st) { [string]$st.lastResult } else { 'unknown' }
  $txt = ''
  try { $txt = Get-Content $outFile -Raw -Encoding UTF8 } catch {}
  if ($txt -match '已发布|已出包|published') { W ("轮次 {0}: ★ 发版成功" -f $i); $skippedLast = $false; Start-Sleep -Seconds 2; continue }
  if ($code -eq 0 -and ($res -match '^skipped' -or $res -eq 'no-change' -or $res -eq 'baseline-initialized' -or $res -eq 'no-mobile-change')) {
    if ($res -ne $lastNote) { W ("轮次 {0}: 跳过（{1}）" -f $i, $res) }
    $lastNote = $res
    $skippedLast = $true
    $lastVer = $verNow
  } else {
    W ("轮次 {0}: 发版返回 {1} / state={2}" -f $i, $code, $res)
    $skippedLast = $false
    if ($code -ne 0) { W '非跳过态失败，30 分钟后重试'; Start-Sleep -Seconds 1800 }
  }
  Start-Sleep -Seconds 2
}
W "==== autodrive end ===="
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
