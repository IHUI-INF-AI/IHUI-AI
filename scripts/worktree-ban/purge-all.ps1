#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'Continue'
$repo = 'C:\IHUI-AI'
$ts = (Get-Date).ToString('yyyyMMddHHmmss')
$targets = @(
  'C:\IHUI-AI-deploy2',
  'C:\IHUI-Dock3',
  'D:\IHUI-AI-free-tokens-20261130',
  'D:\IHUI-AI-personal-hub-20261130',
  'D:\IHUI-AI-pool-final',
  'D:\IHUI-AI-release-a4',
  'D:\IHUI-AI-release-main',
  'D:\IHUI-AI-ui-gate-20261130'
)

foreach ($wt in $targets) {
  Write-Output "================ $wt ================"
  if (-not (Test-Path -LiteralPath $wt)) { Write-Output '  目录不存在，跳过'; continue }
  $branch = (git -C $wt rev-parse --abbrev-ref HEAD 2>$null)
  $head = (git -C $wt rev-parse HEAD 2>$null)
  $dirty = (git -C $wt status --porcelain --untracked-files=no 2>$null | Measure-Object).Count
  $untracked = (git -C $wt status --porcelain --untracked-files=all 2>$null | Measure-Object).Count
  Write-Output "  branch=$branch head=$head dirty=$dirty all=$untracked"

  $wipTag = "lost-commit/wip-$($wt -replace '[^A-Za-z0-9]+','-')-$ts"
  if ($untracked -gt 0) {
    git -C $wt add -A 2>$null | Out-Null
    $stashSha = (git -C $wt stash create 2>$null)
    if ($stashSha) {
      git -C $repo tag --force $wipTag $stashSha 2>$null | Out-Null
      Write-Output "  现场已保活: $wipTag -> $stashSha"
    } else {
      Write-Output '  stash create 无输出（可能无改动）'
    }
  }
  $headTag = "lost-commit/head-$($wt -replace '[^A-Za-z0-9]+','-')-$ts"
  if ($head) { git -C $repo tag --force $headTag $head 2>$null | Out-Null; Write-Output "  HEAD 已保活: $headTag" }

  $rm = git -C $repo worktree remove --force --force $wt 2>&1
  if ($LASTEXITCODE -ne 0) {
    Write-Output "  git remove 失败: $rm"
    if (Test-Path -LiteralPath $wt) {
      Remove-Item -LiteralPath $wt -Recurse -Force -ErrorAction SilentlyContinue
    }
  }
  git -C $repo worktree prune 2>$null | Out-Null
  Write-Output "  目录是否还在: $(Test-Path -LiteralPath $wt)"
}
Write-Output '================ 最终 worktree 列表 ================'
git -C $repo worktree list
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
