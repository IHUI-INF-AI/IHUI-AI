#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new()
$OutputEncoding = [System.Text.UTF8Encoding]::new()
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$script = Join-Path $PSScriptRoot 'renew.js'
$logDir = 'D:\DevEnv\ihui-prod\logs\raccoon-keepalive'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'run.log'

function Write-Log([string]$msg) {
  "$(Get-Date -Format o) $msg" | Add-Content -LiteralPath $log -Encoding UTF8
}

function Test-Cdp {
  try {
    $null = Invoke-RestMethod 'http://127.0.0.1:9222/json/version' -TimeoutSec 2
    return $true
  } catch { return $false }
}

function Get-ChromePath {
  $candidates = @(
    (Get-ItemProperty 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe' -ErrorAction SilentlyContinue).'(default)',
    (Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe' -ErrorAction SilentlyContinue).'(default)',
    (Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'),
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
  ) | Where-Object { $_ -and (Test-Path -LiteralPath $_) }
  if (-not $candidates) { throw '找不到 Chrome' }
  return $candidates[0]
}

function Stop-Chrome {
  $cs = Get-Process chrome -ErrorAction SilentlyContinue
  if (-not $cs) { return }
  $cs | ForEach-Object { $_.CloseMainWindow() | Out-Null }
  Start-Sleep -Seconds 4
  $cs = Get-Process chrome -ErrorAction SilentlyContinue
  if ($cs) { $cs | Stop-Process -Force; Start-Sleep -Seconds 2 }
}

function Start-Chrome([string]$chrome, [string]$profile, [bool]$debug) {
  $chromeArgs = @("--user-data-dir=$profile", '--no-first-run', '--no-default-browser-check')
  if ($debug) { $chromeArgs = @('--remote-debugging-port=9222', '--remote-allow-origins=*') + $chromeArgs }
  else { $chromeArgs += '--restore-last-session' }
  Write-Log "CHROME $chrome ARGS $($chromeArgs -join ' ')"
  $p = Start-Process -FilePath $chrome -ArgumentList $chromeArgs -WindowStyle Normal -PassThru
  Write-Log "CHROME_PID $($p.Id)"
}

$node = @(
  $env:IHUI_NODE_BIN,
  'D:\DevEnv\runtimes\node\node.exe',
  (Get-Command node -ErrorAction SilentlyContinue).Source
) | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
if (-not $node) { Write-Log 'FATAL 找不到 node'; exit 1 }
$env:NODE_PATH = Join-Path $repoRoot 'node_modules'

try {
  $check = & $node $script --check 2>&1
  $checkCode = $LASTEXITCODE
  Write-Log "CHECK $check"
  if ($checkCode -eq 10) { exit 0 }
  if ($checkCode -ne 0) { Write-Log "FATAL 到期检查失败 code=$checkCode"; exit 1 }

  $chrome = Get-ChromePath
  $profile = Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data'
  $wasRunning = [bool](Get-Process chrome -ErrorAction SilentlyContinue)
  $startedChrome = $false

  if (-not (Test-Cdp)) {
    Write-Log '启动带调试端口的 Chrome'
    Stop-Chrome
    Start-Chrome -chrome $chrome -profile $profile -debug $true
    $startedChrome = $true
    $ok = $false
    for ($i = 0; $i -lt 20; $i++) {
      Start-Sleep -Seconds 1
      if (Test-Cdp) { $ok = $true; break }
    }
    if (-not $ok) { Write-Log 'FATAL Chrome 调试端口未就绪'; exit 1 }
  }

  & $node $script 2>&1 | ForEach-Object { Write-Log $_ }
  $code = $LASTEXITCODE
  Write-Log "RUN code=$code"

  if ($startedChrome) {
    Stop-Chrome
    if ($wasRunning) {
      Start-Chrome -chrome $chrome -profile $profile -debug $false
      Write-Log '已恢复普通 Chrome'
    }
  }
  exit $code
} catch {
  Write-Log "FATAL $($_.Exception.Message)"
  exit 1
}

# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
