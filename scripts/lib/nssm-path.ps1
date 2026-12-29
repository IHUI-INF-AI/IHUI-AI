# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# scripts/lib/nssm-path.ps1 — nssm.exe 可执行路径的 PowerShell 唯一真相源（2026-12-27 定）。
# 与 scripts/lib/nssm-path.mjs 同一条解析口径：
#   环境变量覆盖（IHUI_NSSM_PATH > IHUI_NSSM > IHUI_NSSM_EXE）→ <DevEnv>/tools/nssm/nssm-2.24/win64/nssm.exe
# 盘符不写死；本文件位于 <repo>/scripts/lib，故仓库根 = 上两级，DevEnv 根 = 仓库根上一级（或 IHUI_DEVENV_ROOT）。
# 用法：. (Join-Path <repoRoot> 'scripts\lib\nssm-path.ps1'); $nssm = Get-IhuiNssmExePath
$script:IhuiNssmRepoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

function Get-IhuiNssmExePath {
  param([string]$RepoRoot = '')
  foreach ($name in @('IHUI_NSSM_PATH', 'IHUI_NSSM', 'IHUI_NSSM_EXE')) {
    $v = [Environment]::GetEnvironmentVariable($name)
    if ($v) { return $v.Trim() }
  }
  $root = if ($RepoRoot) { $RepoRoot } else { $script:IhuiNssmRepoRoot }
  $devenv = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT.Trim() } else { Split-Path -Parent ($root.TrimEnd('\', '/')) }
  return [System.IO.Path]::Combine($devenv, 'tools', 'nssm', 'nssm-2.24', 'win64', 'nssm.exe')
}
