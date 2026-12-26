#requires -Version 5.1
# 计划任务以本机自带 powershell.exe(5.1) 调用;本脚本语法按 5.1 兼容维护
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# sync-tencent-sms.ps1 — 腾讯短信模板审核通过自动回填(2026-12-06 立)
# 语义: 查腾讯模板状态 → 仅 StatusCode=0 的自动写两份 .env → 有变化才重启 API → 探活 → 写日志
# 幂等: 未通过不写、值未变不重启。计划任务每小时跑一次。
$ErrorActionPreference = 'Stop'
$repo  = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$devenv = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } elseif ([IO.Directory]::Exists('D:\DevEnv')) { 'D:\DevEnv' } else { Split-Path -Parent $repo }
$node  = Join-Path $devenv 'runtimes\node22-lts\node.exe'
$sync  = Join-Path $repo 'scripts\ops\sync-tencent-templates.mjs'
$log   = Join-Path $repo 'ops\sms-sync\tencent-sync.log'
$stamp = { (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') }

New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

try {
  $out  = & $node $sync 2>&1
  $text = ($out | Out-String)
  $changed = ($text -match 'updated\(|added')
  Add-Content -LiteralPath $log -Value ("[{0}] changed={1}`n{2}" -f (& $stamp), $changed, $text) -Encoding UTF8

  if ($changed) {
    . (Join-Path $PSScriptRoot '..\lib\nssm-path.ps1')
    & (Get-IhuiNssmExePath) restart IHUI-API-BLUE 2>&1 | Out-Null
    $ok = $false
    for ($i = 0; $i -lt 12; $i++) {
      Start-Sleep -Seconds 3
      try {
        $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8842/health' -TimeoutSec 5 -UseBasicParsing
        if ($r.StatusCode -eq 200) { $ok = $true; break }
      } catch { }
    }
    Add-Content -LiteralPath $log -Value ("[{0}] API 重启后健康={1}" -f (& $stamp), $ok) -Encoding UTF8
  }
  exit 0
} catch {
  Add-Content -LiteralPath $log -Value ("[{0}] 失败: {1}" -f (& $stamp), $_.Exception.Message) -Encoding UTF8
  exit 1
}

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
