# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 语音大模型一键切换：本地 / 任意在线 provider。
#
# 为什么需要这个：语音首响是产品生命线，本地与在线的差别是数量级的（本地首块音频
# 0.55~0.9 秒，在线 1.7~3.2 秒）。但"用哪个"是产品判断，不是代码判断 —— 所以把
# 切换做成一条命令，谁都能在两边来回试，不用改代码、不用记 env 形状。
#
# 做法：语音链路只认一个 provider 名 `ihui_relay`（见 app/core/llm_direct.py 的
# `_DEFAULT_PROVIDER`）。本脚本把选中的真实 provider 的 api_base/api_key "借"到
# ihui_relay 名下，再改 LITELLM_MODEL 指向真实模型名。这样零代码改动、零新增依赖，
# 切回来也只是把同样的两个键改回去。
#
# 用法：
#   .\switch-voice-llm.ps1 -Status                     # 看现在用的是谁
#   .\switch-voice-llm.ps1 -Target local               # 切回本机 Qwen3-4B
#   .\switch-voice-llm.ps1 -Target online -Provider agnes -Model agnes-3.0-pro
param(
  [ValidateSet('local', 'online', 'status')]
  [string]$Target = 'status',
  [string]$Provider = 'agnes',
  [string]$Model = '',
  [switch]$NoRestart
)

$ErrorActionPreference = 'Stop'

# 自隐藏兜底：任何调用方以可见方式拉起时，先把自己的控制台窗口藏掉。
try {
  if (-not ('IHUI.ConsoleHide' -as [type])) {
    Add-Type -Namespace IHUI -Name ConsoleHide -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
'@
  }
  $h = [IHUI.ConsoleHide]::GetConsoleWindow()
  if ($h -ne [IntPtr]::Zero) { [void][IHUI.ConsoleHide]::ShowWindow($h, 0) }
} catch { }

$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path }
$VoiceRoot = $Root
if ($env:IHUI_VOICE_ROOT) {
  $VoiceRoot = $env:IHUI_VOICE_ROOT
} elseif (Test-Path -LiteralPath 'C:\IHUI-AI-voice-new\tools\llama\llama-server.exe') {
  $VoiceRoot = 'C:\IHUI-AI-voice-new'
}
# 运行中的代码在 voice-new 副本；配置也读那一份，否则改了不生效。
$EnvPath = if (Test-Path -LiteralPath (Join-Path $VoiceRoot 'apps\ai-service\.env')) {
  Join-Path $VoiceRoot 'apps\ai-service\.env'
} else {
  Join-Path $Root 'apps\ai-service\.env'
}
$LogDir = Join-Path $Root 'logs'
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

function Write-Log([string]$Text) {
  $line = "{0:o} {1}" -f (Get-Date), $Text
  Write-Host $line
  Add-Content -Path (Join-Path $LogDir 'voice-llm-switch.log') -Value $line
}

function Get-EnvLine([string]$Key) {
  $m = Select-String -LiteralPath $EnvPath -Pattern ('^{0}=' -f [regex]::Escape($Key)) -List
  if (-not $m) { return $null }
  return $m.Line
}

function Set-EnvLine([string]$Key, [string]$Value) {
  $lines = [System.Collections.Generic.List[string]](Get-Content -LiteralPath $EnvPath -Encoding UTF8)
  $found = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match ('^{0}=' -f [regex]::Escape($Key))) {
      $lines[$i] = "{0}={1}" -f $Key, $Value
      $found = $true
      break
    }
  }
  if (-not $found) { $lines.Add(("{0}={1}" -f $Key, $Value)) }
  # 统一 LF 无关：写回时用 UTF8 无 BOM（.env 解析器不接受 BOM 行）
  $utf8 = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllLines($EnvPath, $lines, $utf8)
}

function Get-Providers {
  $line = Get-EnvLine 'LLM_PROVIDERS'
  if (-not $line) { throw '.env 缺少 LLM_PROVIDERS' }
  $json = $line.Substring('LLM_PROVIDERS='.Length).Trim()
  return $json | ConvertFrom-Json -AsHashtable
}

function Show-Current {
  $line = Get-EnvLine 'LITELLM_MODEL'
  $relay = (Get-Providers)['ihui_relay']
  Write-Host ''
  Write-Host ("LITELLM_MODEL   = {0}" -f ($line -replace '^LITELLM_MODEL=', ''))
  Write-Host ("ihui_relay.base = {0}" -f $relay.api_base)
  $k = [string]$relay.api_key
  $mask = if ($k.Length -gt 10) { $k.Substring(0, 6) + '***' + $k.Substring($k.Length - 2) + " (len=$($k.Length))" } else { "(len=$($k.Length))" }
  Write-Host ("ihui_relay.key  = {0}" -f $mask)
  $mode = if ($relay.api_base -match '127\.0\.0\.1:8807') { '本地 Qwen3-4B（llama.cpp）' } else { '在线' }
  Write-Host ("当前模式        = {0}" -f $mode)
  Write-Host ''
}

function Restart-VoiceService {
  $conn = Get-NetTCPConnection -LocalPort 8808 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($conn) {
    $procId = $conn.OwningProcess
    Write-Log ("停 8808 (pid={0})" -f $procId)
    try { Stop-Process -Id $procId -Force -ErrorAction Stop } catch { Write-Log ("停 8808 失败: {0}" -f $_.Exception.Message) }
    Start-Sleep -Seconds 2
  }
  Write-Log '调 ensure-voice-stack 拉起 8808'
  & (Join-Path $PSScriptRoot 'ensure-voice-stack.ps1') | Out-Null
  # 等健康（模型要重新加载，给足 120 秒）
  $deadline = (Get-Date).AddSeconds(120)
  while ((Get-Date) -lt $deadline) {
    try {
      $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8808/health' -TimeoutSec 3 -UseBasicParsing
      if ($r.StatusCode -eq 200) { Write-Log '8808 已就绪'; return $true }
    } catch { }
    Start-Sleep -Seconds 2
  }
  Write-Log '8808 120 秒未就绪（看 logs\voice-service.err.log）'
  return $false
}

switch ($Target) {
  'status' {
    Show-Current
  }
  'local' {
    $provs = Get-Providers
    $prev = $provs['ihui_relay']
    $backup = '{0}.bak-{1}' -f $EnvPath, (Get-Date -Format 'HHmmss')
    Copy-Item -LiteralPath $EnvPath -Destination $backup -Force
    Write-Log ("备份 .env -> {0}" -f (Split-Path $backup -Leaf))

    $provs['ihui_relay'] = @{
      api_key      = 'sk-local-llama'
      api_base     = 'http://127.0.0.1:8807/v1'
      models       = @('local')
      default_model = 'local'
      enabled      = $true
    }
    Set-EnvLine 'LLM_PROVIDERS' ($provs | ConvertTo-Json -Depth 10 -Compress)
    Set-EnvLine 'LITELLM_MODEL' 'ihui_relay/local'
    Write-Log '配置已改为本地 Qwen3-4B'

    if (-not $NoRestart) { Restart-VoiceService | Out-Null }
    Show-Current
  }
  'online' {
    $provs = Get-Providers
    $src = $provs[$Provider]
    if (-not $src) { throw ("LLM_PROVIDERS 里没有 provider: {0}" -f $Provider) }
    if (-not $src.api_base -or -not $src.api_key) { throw ("provider {0} 缺 api_base 或 api_key" -f $Provider) }

    $realModel = if ($Model) { $Model } elseif ($src.default_model) { $src.default_model } elseif ($src.models) { @($src.models)[0] } else { throw ("provider {0} 没给模型名，用 -Model 指定" -f $Provider) }

    $backup = '{0}.bak-{1}' -f $EnvPath, (Get-Date -Format 'HHmmss')
    Copy-Item -LiteralPath $EnvPath -Destination $backup -Force
    Write-Log ("备份 .env -> {0}" -f (Split-Path $backup -Leaf))

    $provs['ihui_relay'] = @{
      api_key      = $src.api_key
      api_base     = $src.api_base
      models       = @($realModel)
      default_model = $realModel
      enabled      = $true
    }
    Set-EnvLine 'LLM_PROVIDERS' ($provs | ConvertTo-Json -Depth 10 -Compress)
    Set-EnvLine 'LITELLM_MODEL' ("ihui_relay/" + $realModel)
    Write-Log ("配置已改为在线 {0} / {1}" -f $Provider, $realModel)

    if (-not $NoRestart) { Restart-VoiceService | Out-Null }
    Show-Current
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
