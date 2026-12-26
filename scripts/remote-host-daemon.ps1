# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7

# IHUI 远程控制 Windows 被控端守护进程。
# 职责：无窗口后台拉起 host.py 并永久看护（退出/崩溃自动重启），无需打开桌面端窗口。
# 启动链：计划任务 IHUI-RemoteHost → wscript //B remote-host-daemon.vbs → pwsh -WindowStyle Hidden → pythonw host.py

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$VenvPy = Join-Path $RepoRoot 'apps\desktop\remote-host\.venv\Scripts\pythonw.exe'
$HostPy = Join-Path $RepoRoot 'apps\desktop\remote-host\host.py'
$RefreshScript = Join-Path $PSScriptRoot 'remote-host-refresh-token.mjs'
$StateDir = Join-Path $env:USERPROFILE '.ihui'
$CredFile = Join-Path $StateDir 'remote-host-cred.json'
$LogDir = Join-Path $StateDir 'logs'
$LogFile = Join-Path $LogDir 'remote-host.log'
$ErrFile = Join-Path $LogDir 'remote-host.err.log'
$KeepFile = Join-Path $LogDir 'remote-host.daemon.log'
$MutexName = 'IHUI-RemoteHost-Daemon'

function Read-Cred {
  try {
    return Get-Content -LiteralPath $CredFile -Raw -Encoding UTF8 | ConvertFrom-Json
  } catch {
    return $null
  }
}

function Resolve-NodeExe {
  $candidates = @(
    (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\nodejs\node.exe')
  )
  foreach ($p in $candidates) {
    if ($p -and (Test-Path -LiteralPath $p)) { return $p }
  }
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

function Update-HostToken([string]$reason) {
  if (-not (Test-Path -LiteralPath $RefreshScript)) {
    Add-Content -LiteralPath $KeepFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [daemon] 缺少凭据刷新脚本：$RefreshScript" -Encoding UTF8
    return $false
  }
  $node = Resolve-NodeExe
  if (-not $node) {
    Add-Content -LiteralPath $KeepFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [daemon] 找不到 node，无法刷新主机凭据" -Encoding UTF8
    return $false
  }
  $out = & $node $RefreshScript 2>&1
  Add-Content -LiteralPath $KeepFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [daemon] 刷新主机凭据（$reason）：$($out -join ' | ')" -Encoding UTF8
  return $LASTEXITCODE -eq 0
}

$cred = Read-Cred
$hostTokenMode = [bool]($cred -and $cred.hostTokenMode)
if ($hostTokenMode) {
  $expiresAt = 0
  try { $expiresAt = [int64]$cred.hostTokenExpiresAt } catch { $expiresAt = 0 }
  $needRefresh = (-not $cred.hostToken) -or ($expiresAt -le ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + 7 * 24 * 3600 * 1000))
  if ($needRefresh) {
    $okToken = Update-HostToken '启动前检查'
    if (-not $okToken) { exit 2 }
    $cred = Read-Cred
  }
} elseif (-not $cred -or -not $cred.account -or -not $cred.password) {
  $message = "凭据文件不存在或格式错误：$CredFile（先双击「启动远程被控端.cmd」完成一次配置）"
  Set-Content -LiteralPath $ErrFile -Value $message -Encoding UTF8 -ErrorAction SilentlyContinue
  exit 2
}
if (-not (Test-Path -LiteralPath $VenvPy) -or -not (Test-Path -LiteralPath $HostPy)) {
  $message = "找不到被控端程序：$VenvPy / $HostPy"
  Set-Content -LiteralPath $ErrFile -Value $message -Encoding UTF8 -ErrorAction SilentlyContinue
  exit 2
}
New-Item -ItemType Directory -Force -Path $StateDir, $LogDir | Out-Null
$deviceId = ($env:COMPUTERNAME.ToLower() + '-desktop')
$name = "$env:COMPUTERNAME 桌面"
$env:IHUI_REMOTE_ACCOUNT = if ($hostTokenMode) { '' } else { [string]$cred.account }
$env:IHUI_REMOTE_PASSWORD = if ($hostTokenMode) { '' } else { [string]$cred.password }
$env:IHUI_REMOTE_NO_POWER = if ($cred.noPower) { '1' } else { '' }
$env:PYTHONIOENCODING = 'utf-8'
$backoff = 3
$hadMutex = $false
$mutex = $null
try {
  $created = $false
  $mutex = [System.Threading.Mutex]::new($false, $MutexName, [ref]$created)
  $hadMutex = $mutex.WaitOne(0)
  if (-not $hadMutex) {
    Write-Output '守护进程已在运行，跳过重复启动'
    exit 0
  }
  while ($true) {
    $startedAt = Get-Date
    try {
      # 清掉上次守护进程异常退出遗留的孤儿主机（只匹配本仓库 host.py，不碰别的 python）
      Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine -like "*$HostPy*" } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
      if (Test-Path -LiteralPath $LogFile) {
        $size = (Get-Item -LiteralPath $LogFile).Length
        if ($size -gt 10MB) {
          Move-Item -LiteralPath $LogFile -Destination "$LogFile.1" -Force -ErrorAction SilentlyContinue
        }
      }
      $argList = @(
        $HostPy,
        '--api', 'https://fast.aizhs.top:8443,https://api.aizhs.top',
        '--ws', 'wss://fast.aizhs.top:8443,wss://api.aizhs.top',
        '--fps', '30', '--bitrate', '8', '--lanes', '3',
        '--name', ('"' + $name + '"'), '--device-id', $deviceId
      )
      if ($hostTokenMode) { $argList += @('--host-token-file', $CredFile) }
      $proc = Start-Process -FilePath $VenvPy -ArgumentList $argList -WindowStyle Hidden `
        -RedirectStandardOutput $LogFile -RedirectStandardError $ErrFile -PassThru
      Add-Content -LiteralPath $KeepFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [daemon] 启动被控端 PID=$($proc.Id) deviceId=$deviceId" -Encoding UTF8
      Wait-Process -Id $proc.Id -ErrorAction SilentlyContinue
      $code = $proc.ExitCode
      Add-Content -LiteralPath $KeepFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [daemon] 被控端退出 code=$code，准备重启" -Encoding UTF8
      if ($hostTokenMode -and ($code -eq 3 -or $code -eq 1 -or $code -eq 2)) {
        $expiresAt = 0
        try { $expiresAt = [int64](Read-Cred).hostTokenExpiresAt } catch { $expiresAt = 0 }
        if ($code -eq 3 -or $expiresAt -le ([DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds() + 7 * 24 * 3600 * 1000)) {
          $okToken = Update-HostToken "被控端退出 code=$code"
          if (-not $okToken) { Start-Sleep -Seconds 30 }
        }
      }
      if (((Get-Date) - $startedAt).TotalMinutes -gt 5) { $backoff = 3 }
    } catch {
      Add-Content -LiteralPath $KeepFile -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [daemon] 启动/看护失败：$($_.Exception.Message)" -Encoding UTF8
    }
    Start-Sleep -Seconds $backoff
    $backoff = [Math]::Min($backoff * 2, 60)
  }
} finally {
  if ($hadMutex -and $mutex) {
    try { $mutex.ReleaseMutex() } catch {}
  }
  if ($mutex) { $mutex.Dispose() }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
