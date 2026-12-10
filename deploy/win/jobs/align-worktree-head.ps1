# 让 D:\IHUI-AI 工作树与当前 HEAD 对齐（只补不删；被覆盖的文件先备份）
# 2026-12-11 立：生产构建源长期滞后于 HEAD，线上跑的是陈旧工作树快照。
$ErrorActionPreference = 'Stop'
$repo = 'D:\IHUI-AI'
$git = 'C:\Program Files\Git\cmd\git.exe'
$jobs = 'D:\DevEnv\ihui-jobs'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$bk = Join-Path $jobs ('backup\wt-align-' + $stamp)
$diff = & $git -C $repo diff --name-status HEAD 2>&1
$targets = @()
foreach ($line in $diff) {
  if (-not $line) { continue }
  $p = $line -split "`t"
  if ($p.Count -lt 2) { continue }
  if ($p[0] -like 'A*') { continue }
  $targets += $p[1]
}
if ($targets.Count -eq 0) { Write-Output 'ALIGN_OK n=0'; exit 0 }
New-Item -ItemType Directory -Force -Path $bk | Out-Null
$fail = @()
foreach ($rel in $targets) {
  $dst = Join-Path $repo $rel
  if (Test-Path $dst) {
    $bd = Join-Path $bk $rel
    New-Item -ItemType Directory -Force -Path (Split-Path $bd -Parent) | Out-Null
    Copy-Item -LiteralPath $dst -Destination $bd -Force -ErrorAction SilentlyContinue
  }
  $pd = Split-Path $dst -Parent
  if (!(Test-Path $pd)) { New-Item -ItemType Directory -Force -Path $pd | Out-Null }
  $c = '"' + $git + '" -C "' + $repo + '" show "HEAD:' + $rel + '" > "' + $dst + '"'
  & 'C:\Windows\System32\cmd.exe' /c $c | Out-Null
  if ($LASTEXITCODE -ne 0) { $fail += $rel }
}
# 索引里被标删、工作树已恢复的，补回索引（否则 diff HEAD 仍判删除）
$stagedDel = & $git -C $repo diff --cached --name-only --diff-filter=D HEAD 2>&1
foreach ($rel in $stagedDel) {
  if ($rel -and (Test-Path (Join-Path $repo $rel))) { & $git -C $repo add -- $rel 2>&1 | Out-Null }
}
# 备份目录只留最近 8 份
$broot = Join-Path $jobs 'backup'
if (Test-Path $broot) {
  Get-ChildItem $broot -Directory -Filter 'wt-align-*' -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -Skip 8 |
    ForEach-Object { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $_.FullName + '"') 2>&1 | Out-Null }
}
if ($fail.Count -gt 0) { Write-Output ('ALIGN_FAIL n=' + $fail.Count + ' files=' + ($fail -join ',')); exit 26 }
$remain = (& $git -C $repo diff --name-status HEAD 2>&1 | Where-Object { $_ -match '^[MD]' } | Measure-Object).Count
Write-Output ('ALIGN_OK n=' + $targets.Count + ' remain_md=' + $remain + ' backup=' + $bk)
if ($remain -gt 0) { exit 27 }
exit 0
