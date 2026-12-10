# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

param(
  [switch]$Strict
)
# 让 D:\IHUI-AI 工作树与当前 HEAD 对齐
# - 默认：只补不删（M/D 用 HEAD 版覆盖，A/?? 跳过）
# - -Strict：把 apps/ 与 packages/ 下未提交的源码类文件备份后移出工作树，让构建源严格等于 HEAD；
#   若发现最近 10 分钟内被写过的候选（有人正在编辑），输出 ACTIVE_WRITES 并 exit 29，不抢文件。
# 2026-12-11 立 v1；同日 v2 增 -Strict；v3 增活跃写入安全阀
$ErrorActionPreference = 'Stop'
$repo = 'D:\IHUI-AI'
$git = 'C:\Program Files\Git\cmd\git.exe'
$jobs = 'D:\DevEnv\ihui-jobs'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$bk = Join-Path $jobs ('backup\wt-align-' + $stamp)

function Test-PruneEligible([string]$rel) {
  $r = $rel -replace '\\', '/'
  # 只处理 web 构建实际会编译的路径；desktop/mobile-rn 等端不参与 next build，且含 Tauri 自动生成物
  if ($r -notmatch '^(apps/web|packages)/') { return $false }
  if ($r -match '(^|/)\.env') { return $false }
  if ($r -match '(^|/)(public|assets|static|fonts|images)/') { return $false }
  if ($r -match '(^|/)(node_modules|dist|\.next)') { return $false }
  if ($r -notmatch '\.(ts|tsx|js|jsx|mjs|cjs|css|scss|less|json|toml|vue|svelte)$') { return $false }
  return $true
}

$diff = & $git -C $repo diff --name-status HEAD 2>&1
$targets = @()
foreach ($line in $diff) {
  if (-not $line) { continue }
  $p = $line -split "`t"
  if ($p.Count -lt 2) { continue }
  if ($p[0] -like 'A*') { continue }
  $targets += $p[1]
}

if ($targets.Count -gt 0) {
  New-Item -ItemType Directory -Force -Path $bk | Out-Null
  $fail = @()
  foreach ($rel in $targets) {
    $dst = Join-Path $repo $rel
    if (Test-Path -LiteralPath $dst) {
      $bd = Join-Path $bk $rel
      New-Item -ItemType Directory -Force -Path (Split-Path $bd -Parent) | Out-Null
      Copy-Item -LiteralPath $dst -Destination $bd -Force -ErrorAction SilentlyContinue
    }
    $pd = Split-Path $dst -Parent
    if (!(Test-Path -LiteralPath $pd)) { New-Item -ItemType Directory -Force -Path $pd | Out-Null }
    $c = '"' + $git + '" -C "' + $repo + '" show "HEAD:' + $rel + '" > "' + $dst + '"'
    & 'C:\Windows\System32\cmd.exe' /c $c | Out-Null
    if ($LASTEXITCODE -ne 0) { $fail += $rel }
  }
  $stagedDel = & $git -C $repo diff --cached --name-only --diff-filter=D HEAD 2>&1
  foreach ($rel in $stagedDel) {
    if ($rel -and (Test-Path -LiteralPath (Join-Path $repo $rel))) { & $git -C $repo add -- $rel 2>&1 | Out-Null }
  }
}

$pruned = 0
$pruneFail = @()
if ($Strict) {
  $st = & $git -C $repo status --porcelain -uall 2>&1
  $cands = @()
  foreach ($line in $st) {
    if (-not $line) { continue }
    if ($line -match '^\?\?\s+(.+)$') { $cands += @{ kind = '??'; path = ($Matches[1].Trim().Trim('"')) } }
    elseif ($line -match '^A\s+(.+)$') { $cands += @{ kind = 'A'; path = ($Matches[1].Trim().Trim('"')) } }
  }
  $active = @()
  foreach ($c in $cands) {
    if (-not (Test-PruneEligible $c.path)) { continue }
    $abs = Join-Path $repo $c.path
    if (!(Test-Path -LiteralPath $abs)) { continue }
    $ageMin = ((Get-Date) - (Get-Item -LiteralPath $abs).LastWriteTime).TotalMinutes
    if ($ageMin -lt 5) { $active += $c.path }
  }
  if ($active.Count -gt 0) {
    Write-Output ('ACTIVE_WRITES n=' + $active.Count + ' sample=' + (($active | Select-Object -First 5) -join ','))
    exit 29
  }
  foreach ($c in $cands) {
    if (-not (Test-PruneEligible $c.path)) { continue }
    $abs = Join-Path $repo $c.path
    if (!(Test-Path -LiteralPath $abs)) { continue }
    $bd = Join-Path (Join-Path $bk 'untracked') $c.path
    New-Item -ItemType Directory -Force -Path (Split-Path $bd -Parent) | Out-Null
    try {
      Copy-Item -LiteralPath $abs -Destination $bd -Force
      if ($c.kind -eq 'A') { & $git -C $repo rm --cached --quiet -- $c.path 2>&1 | Out-Null }
      Remove-Item -LiteralPath $abs -Force
      $pruned++
    } catch { $pruneFail += ($c.path + ' :: ' + $_.Exception.Message) }
  }
  Write-Output ('UNTRACKED_PRUNED n=' + $pruned + ' fail=' + $pruneFail.Count + ' backup=' + (Join-Path $bk 'untracked'))
  if ($pruneFail.Count -gt 0) { $pruneFail | Select-Object -First 5 | ForEach-Object { Write-Output ('  PRUNE_FAIL ' + $_) }; exit 28 }
}

$broot = Join-Path $jobs 'backup'
if (Test-Path $broot) {
  Get-ChildItem $broot -Directory -Filter 'wt-align-*' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -Skip 8 |
    ForEach-Object { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $_.FullName + '"') 2>&1 | Out-Null }
}

if ($fail -and $fail.Count -gt 0) { Write-Output ('ALIGN_FAIL n=' + $fail.Count + ' files=' + ($fail -join ',')); exit 26 }
$remain = (& $git -C $repo diff --name-status HEAD 2>&1 | Where-Object { $_ -match '^[MD]' } | Measure-Object).Count
Write-Output ('ALIGN_OK n=' + $targets.Count + ' remain_md=' + $remain + ' pruned=' + $pruned + ' backup=' + $bk)
if ($remain -gt 0) { exit 27 }
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
