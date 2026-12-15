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
# 日志：C:\IHUI-AI\logs\release-watch.log
$ErrorActionPreference = 'Continue'
$log = 'C:\IHUI-AI\logs\release-watch.log'
function W($m) { Add-Content -Path $log -Value ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $m) -Encoding UTF8 }
Set-Location C:\IHUI-AI

# 单实例锁：计划任务可能重复拉起（onstart + 周期触发），只允许一个守望器。
$sameWatch = @(Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'" -ErrorAction SilentlyContinue | Where-Object { $_.CommandLine -match 'release-watch\.ps1' -and $_.ProcessId -ne $PID })
if ($sameWatch.Count -gt 0) { W ("已有守望器在运行(pid=" + $sameWatch[0].ProcessId + ")，本实例退出"); exit 0 }

W '==== autodrive start (v7: skip-backoff) ===='
$buildFacePattern = '^(apps/mobile-rn/(?!android/)|packages/(app|ui-native|shared|design-tokens)/|packages/i18n/(src/|messages/(shared|mobile-rn)/)|package\.json$|pnpm-lock\.yaml$|pnpm-workspace\.yaml$)'
$maxRounds = 100000
$lastNote = ''
$skippedLast = $false
$lastVer = ''
for ($i = 1; $i -le $maxRounds; $i++) {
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
  $d = @(& git status --porcelain --untracked-files=no -- apps/mobile-rn packages/app packages/ui-native packages/shared packages/design-tokens packages/i18n package.json pnpm-lock.yaml pnpm-workspace.yaml 2>$null | Where-Object { $_ -ne '' })
  $buildDirty = @($d | Where-Object { ((($_ -replace '^..\s+', '').Trim('"')) -match $buildFacePattern) })
  if ($buildDirty.Count -gt 0) {
    $note = "轮次 ${i}: 构建面脏 $($buildDirty.Count) 项，等窗口"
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
  & pwsh -NoProfile -File 'C:\IHUI-AI\scripts\mobile-release-on-clean-main.ps1' *> $outFile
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