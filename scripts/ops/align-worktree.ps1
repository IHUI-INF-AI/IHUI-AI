<#
.SYNOPSIS
  开机后一键把工作区对齐到远端 main。
.DESCRIPTION
  场景：Windows 上文件句柄长期未释放（Next/TS/构建进程、Defender 扫描等），
  会让 git 无法覆盖工作区文件，表现为 reset --hard 报
  "unable to create file ...: File exists" 或 "Could not reset index file"。
  重启后所有句柄消失，本脚本一条命令完成对齐。

  为什么必须重启：DeletePending 状态的文件在当前进程生命周期内删不掉，
  Remove-Item / [IO.File]::Delete 都会"报告成功但文件仍在"。

.NOTES
  由 2026-12-15 排查得出。配合 scripts/git-write-lock.mjs 使用，避免与自动提交腿抢锁。
#>
[CmdletBinding()]
param(
  [string]$RepoRoot = 'D:\IHUI-AI',
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $RepoRoot

Write-Host '[1/4] 读取远端 main ...' -ForegroundColor Cyan
git --no-optional-locks fetch origin main --quiet
if ($LASTEXITCODE -ne 0) { throw 'fetch origin main 失败' }

$remote = ((git --no-optional-locks rev-parse origin/main) -join '').Trim()
$local = ((git --no-optional-locks rev-parse HEAD) -join '').Trim()
Write-Host "  本地 HEAD = $($local.Substring(0,11))"
Write-Host "  远端 main = $($remote.Substring(0,11))"

if ($local -eq $remote) {
  Write-Host '[2/4] 已一致，无需对齐' -ForegroundColor Green
} else {
  Write-Host '[2/4] 对齐工作区 ...' -ForegroundColor Cyan
  if ($DryRun) {
    Write-Host "  预演：将执行 reset --hard $($remote.Substring(0,11))" -ForegroundColor Yellow
  } else {
    git --no-optional-locks reset --hard origin/main
    if ($LASTEXITCODE -ne 0) { throw 'reset --hard 失败：可能仍有句柄未释放，请重启后再试' }
  }
}

Write-Host '[3/4] 清理残留锁 ...' -ForegroundColor Cyan
$gd = ((git --no-optional-locks rev-parse --git-dir) -join '').Trim()
foreach ($name in @('index.lock', 'index.ihui-work.lock')) {
  $p = Join-Path $gd $name
  if (Test-Path -LiteralPath $p) {
    $dst = Join-Path $env:TEMP "$name.$(Get-Date -Format 'HHmmss')"
    Move-Item -LiteralPath $p -Destination $dst -Force -ErrorAction SilentlyContinue
    Write-Host "  已移走 $name"
  }
}

Write-Host '[4/4] 最终状态 ...' -ForegroundColor Cyan
$st = @(git --no-optional-locks status --porcelain 2>&1 | Where-Object { $_ -match '\S' })
Write-Host "  HEAD = $(((git --no-optional-locks rev-parse --short HEAD) -join '').Trim())"
Write-Host "  工作区剩余改动 = $($st.Count)"
if ($st.Count -gt 0) {
  $st | Group-Object { if ($_.StartsWith('??')) { '未跟踪' } else { '已跟踪变动' } } |
    ForEach-Object { Write-Host "    $($_.Name): $($_.Count)" }
  Write-Host '  仍有改动：若是句柄锁，重启后重跑本脚本即可清零' -ForegroundColor Yellow
} else {
  Write-Host '  工作区已干净' -ForegroundColor Green
}