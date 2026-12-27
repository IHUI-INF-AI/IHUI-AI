# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7

# 一键启动 / 管理远程控制 Windows 被控端（后台常驻，不需要打开桌面端窗口）
# 用法：双击根目录「启动远程被控端.cmd」；换账号 -Setup；安装开机自启 -InstallAutostart
# 凭据保存在 %USERPROFILE%\.ihui\remote-host-cred.json（不进仓库）
param(
  [switch]$Setup,
  [switch]$InstallAutostart,
  [switch]$UninstallAutostart,
  [switch]$Status,
  [switch]$Stop,
  [ValidateSet('off', 'simulate', 'live')]
  [string]$PowerMode = 'off',
  [ValidateSet('during_remote', 'always', 'off')]
  [string]$AntiSleepPolicy = 'during_remote',
  [switch]$KeepDisplayAwake
)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$VenvPy = Join-Path $RepoRoot 'apps\desktop\remote-host\.venv\Scripts\pythonw.exe'
$HostPy = Join-Path $RepoRoot 'apps\desktop\remote-host\host.py'
$DaemonPy = Join-Path $RepoRoot 'apps\desktop\remote-host\daemon.py'
$DaemonPs1 = Join-Path $PSScriptRoot 'remote-host-daemon.ps1'
$DaemonVbs = Join-Path $PSScriptRoot 'remote-host-daemon.vbs'
$StateDir = Join-Path $env:USERPROFILE '.ihui'
$CredFile = Join-Path $StateDir 'remote-host-cred.json'
$CredStorePy = Join-Path $RepoRoot 'apps\desktop\remote-host\cred_store.py'
$CredPython = Join-Path $RepoRoot 'apps\desktop\remote-host\.venv\Scripts\python.exe'
$PowerConfigExplicit = $PSBoundParameters.ContainsKey('PowerMode') -or $PSBoundParameters.ContainsKey('AntiSleepPolicy') -or $PSBoundParameters.ContainsKey('KeepDisplayAwake')

function Get-CredPythonPath {
  if (Test-Path -LiteralPath $CredPython) { return $CredPython }
  $cmd = Get-Command python -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}

function Invoke-CredStore([string[]]$Arguments, [string]$InputText) {
  $py = Get-CredPythonPath
  if (-not $py) { throw '找不到 Python，无法使用 DPAPI 加密保存凭据（请确认 remote-host 虚拟环境已安装）' }
  $out = $InputText | & $py $CredStorePy @Arguments 2>&1
  if ($LASTEXITCODE -ne 0) { throw "凭据写入失败：$($out -join ' ')" }
  return ($out -join "`n").Trim()
}

function Read-CredSummary {
  try {
    return (Invoke-CredStore @('--summary-json') '') | ConvertFrom-Json
  } catch {
    return [pscustomobject]@{ present = $false; powerMode = 'off'; antiSleepPolicy = 'during_remote'; keepDisplayAwake = $false; hasPowerMode = $false; hostTokenMode = $false }
  }
}

function Save-CredPatch([hashtable]$Patch) {
  Invoke-CredStore @('--merge-stdin') ($Patch | ConvertTo-Json -Compress) | Out-Null
}
$LogDir = Join-Path $StateDir 'logs'
$LogFile = Join-Path $LogDir 'remote-host.log'
$ErrFile = Join-Path $LogDir 'remote-host.err.log'
$PairCodeFile = Join-Path $StateDir 'remote-host-pair-code.txt'
$TaskName = 'IHUI-RemoteHost'
$WatchdogTask = 'IHUI-RemoteHost-Watchdog'
$RunKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$RunValueName = 'IHUI-RemoteHost'

function Get-AutostartEntry {
  try {
    (Get-ItemProperty -Path $RunKey -Name $RunValueName -ErrorAction Stop).$RunValueName
  } catch {
    $null
  }
}

function Get-RemoteHostProcesses {
  Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -and $_.CommandLine -like "*$HostPy*" }
}

function Get-BasePythonW {
  $cfg = Join-Path $RepoRoot 'apps\desktop\remote-host\.venv\pyvenv.cfg'
  if (Test-Path -LiteralPath $cfg) {
    $homeLine = Get-Content -LiteralPath $cfg -ErrorAction SilentlyContinue |
      Where-Object { $_ -match '^\s*home\s*=' } | Select-Object -First 1
    if ($homeLine) {
      $pyHome = ($homeLine -split '=', 2)[1].Trim()
      $candidate = Join-Path $pyHome 'pythonw.exe'
      if (Test-Path -LiteralPath $candidate) { return $candidate }
    }
  }
  return $VenvPy
}

function Get-DaemonProcesses {
  Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe' OR Name='pwsh.exe' OR Name='powershell.exe'" -ErrorAction SilentlyContinue |
    Where-Object {
      $_.CommandLine -and (
        $_.CommandLine -like "*$DaemonPy*" -or $_.CommandLine -like "*$DaemonPs1*"
      )
    }
}

function Show-Status {
  $entry = Get-AutostartEntry
  if ($entry) {
    Write-Host "开机自启（当前用户登录启动项）：已安装 → $entry"
  } else {
    Write-Host '开机自启（当前用户登录启动项）：未安装（运行 -InstallAutostart 安装）'
  }
  $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($task) {
    Write-Host "（检测到旧版计划任务 $TaskName，状态 $($task.State)；当前以登录启动项为准，旧任务为单次过期触发器不会重复拉起）"
  }
  $wd = Get-ScheduledTask -TaskName $WatchdogTask -ErrorAction SilentlyContinue
  if ($wd) {
    Write-Host "防停看护任务（每分钟自愈）：已安装，状态 $($wd.State)"
  } else {
    Write-Host '防停看护任务（每分钟自愈）：未安装（运行 -InstallAutostart 安装）'
  }
  $credSummary = Read-CredSummary
  if ($credSummary.present) {
    $modeLabel = switch ($credSummary.powerMode) { 'live' { '真实模式' } 'simulate' { '模拟模式（不执行真实电源动作）' } default { '关闭（默认）' } }
    Write-Host "远程电源配置：模式=$modeLabel；防休眠=$($credSummary.antiSleepPolicy)；保持显示器亮=$($credSummary.keepDisplayAwake)"
  }
  $daemon = @(Get-DaemonProcesses)
  $hostp = @(Get-RemoteHostProcesses)
  Write-Host "守护进程：$(if ($daemon.Count) { '运行中 PID ' + ($daemon.ProcessId -join ',') } else { '未运行' })"
  Write-Host "被控进程：$(if ($hostp.Count) { '运行中 PID ' + ($hostp.ProcessId -join ',') } else { '未运行' })"
  if (Test-Path -LiteralPath $PairCodeFile) {
    $pc = @(Get-Content -LiteralPath $PairCodeFile -Encoding UTF8 -ErrorAction SilentlyContinue)
    if ($pc.Count -ge 2 -and $pc[0] -match '^[A-Z0-9]{8}$' -and $pc[1] -match '^\d+$') {
      $age = [int]((Get-Date).ToUniversalTime() - [DateTimeOffset]::FromUnixTimeSeconds([int64]$pc[1]).UtcDateTime).TotalSeconds
      if ($age -ge 0 -and $age -lt 300) {
        Write-Host "协助连接码：$($pc[0])（还剩 $([int](300 - $age)) 秒有效；手机与电脑不同账号时，在手机远控页点「用协助码连接」输入）"
      } else {
        Write-Host "协助连接码：$($pc[0]) 已过期（被控端联网后每 4 分钟自动刷新）"
      }
    }
  }
  if (Test-Path -LiteralPath $LogFile) {
    $online = Select-String -LiteralPath $LogFile -Pattern '设备已上线' -Encoding UTF8 | Select-Object -Last 1
    if ($online) { Write-Host "最近上线记录：$($online.Line)" }
    Write-Host '--- remote-host.log 末尾 ---'
    Get-Content -LiteralPath $LogFile -Tail 15 -Encoding UTF8 -ErrorAction SilentlyContinue
  } else {
    Write-Host "日志尚未生成：$LogFile"
  }
  if (Test-Path -LiteralPath $ErrFile) {
    $errSize = (Get-Item -LiteralPath $ErrFile).Length
    if ($errSize -gt 0) {
      Write-Host '--- remote-host.err.log 末尾 ---'
      Get-Content -LiteralPath $ErrFile -Tail 10 -Encoding UTF8 -ErrorAction SilentlyContinue
    }
  }
}

function Stop-RemoteHost {
  $task = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
  if ($task -and $task.State -eq 'Running') {
    Stop-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
  foreach ($p in @(Get-DaemonProcesses)) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  foreach ($p in @(Get-RemoteHostProcesses)) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
}

function Install-Autostart {
  if (-not (Test-Path -LiteralPath $VenvPy) -or -not (Test-Path -LiteralPath $HostPy) -or -not (Test-Path -LiteralPath $DaemonPy)) {
    throw "找不到被控端程序：$DaemonPy / $HostPy / $VenvPy（需要先建 remote-host/.venv）"
  }
  if (-not (Test-Path -LiteralPath $CredFile)) {
    throw "找不到凭据：$CredFile（先运行一次 -Setup 或双击 启动远程被控端.cmd 完成配置）"
  }
  $basePythonW = Get-BasePythonW
  New-Item -ItemType Directory -Force -Path $LogDir | Out-Null
  $launch = "`"$basePythonW`" `"$DaemonPy`""
  if (-not (Test-Path -Path $RunKey)) { New-Item -Path $RunKey -Force | Out-Null }
  Set-ItemProperty -Path $RunKey -Name $RunValueName -Value $launch
  Write-Host "开机自启已安装：HKCU Run → $RunValueName（用户 $env:USERNAME 登录后自动无窗口后台运行）"
  try {
    & schtasks.exe /Create /TN $WatchdogTask /SC MINUTE /MO 1 /TR $launch /F | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "schtasks 退出码 $LASTEXITCODE" }
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
      -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero)
    Set-ScheduledTask -TaskName $WatchdogTask -Settings $settings | Out-Null
    Write-Host "防停看护已安装：计划任务 $WatchdogTask（每分钟检查，守护被杀后自动拉起）"
  } catch {
    Write-Host "防停看护任务安装失败（不影响手动运行）：$($_.Exception.Message)" -ForegroundColor Yellow
  }
  Stop-RemoteHost
  Start-Sleep -Seconds 1
  Start-Process -FilePath $basePythonW -ArgumentList "`"$DaemonPy`"" -WindowStyle Hidden
}

function Start-RemoteHost {
  if (-not (Test-Path -LiteralPath $DaemonPy)) { throw "找不到守护程序：$DaemonPy" }
  Start-Process -FilePath (Get-BasePythonW) -ArgumentList "`"$DaemonPy`"" -WindowStyle Hidden
}

function Wait-Online {
  param([int]$Seconds = 15)
  $deadline = (Get-Date).AddSeconds($Seconds)
  do {
    Start-Sleep -Seconds 2
    $hostp = @(Get-RemoteHostProcesses)
    if ($hostp.Count -gt 0 -and (Test-Path -LiteralPath $LogFile)) {
      $tail = Get-Content -LiteralPath $LogFile -Raw -Encoding UTF8 -ErrorAction SilentlyContinue
      if ($tail -match '设备已上线') { return $true }
    }
  } while ((Get-Date) -lt $deadline)
  return $false
}

if ($Status) {
  Show-Status
  exit 0
}
if ($UninstallAutostart) {
  Stop-RemoteHost
  Remove-ItemProperty -Path $RunKey -Name $RunValueName -ErrorAction SilentlyContinue
  & schtasks.exe /Delete /TN $WatchdogTask /F 2>$null | Out-Null
  Write-Host '开机自启已卸载（后台进程已停止）。'
  exit 0
}
if ($Stop) {
  Stop-RemoteHost
  Write-Host '被控端后台进程已停止。'
  exit 0
}

if ($InstallAutostart) {
  Install-Autostart
  if (Wait-Online 15) {
    Write-Host '设备已上线：打开 https://www.aizhs.top/remote 或手机端「远程控制」即可看到这台电脑。' -ForegroundColor Green
  } else {
    Write-Host "暂未看到上线日志，排查：$LogFile / $ErrFile" -ForegroundColor Yellow
  }
  exit 0
}

$running = @(Get-RemoteHostProcesses)
$daemon = @(Get-DaemonProcesses)
if (($running -or $daemon) -and -not $Setup -and -not $PowerConfigExplicit) {
  Write-Host "被控端已在后台运行（被控 PID $(($running.ProcessId) -join ',')，守护 PID $(($daemon.ProcessId) -join ',')），无需重复启动。"
  Write-Host '运行 -Status 可查看日志；-Stop 停止；-InstallAutostart 安装开机自启。'
  exit 0
}
if (($running -or $daemon) -and ($Setup -or $PowerConfigExplicit)) {
  Write-Host '先停掉正在运行的被控端…'
  Stop-RemoteHost
  Start-Sleep -Seconds 1
}

$credExists = Test-Path -LiteralPath $CredFile
$existingSummary = if ($credExists) { Read-CredSummary } else { $null }
if (-not $credExists -or $Setup) {
  $account = Read-Host '登录账号（邮箱/手机号）'
  $secure = Read-Host '登录密码' -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  $effectivePowerMode = if ($PowerConfigExplicit) { $PowerMode } elseif ($existingSummary -and $existingSummary.hasPowerMode) { [string]$existingSummary.powerMode } else { 'off' }
  $effectiveAntiSleep = if ($PowerConfigExplicit) { $AntiSleepPolicy } elseif ($existingSummary -and $existingSummary.hasPowerMode) { [string]$existingSummary.antiSleepPolicy } else { 'during_remote' }
  $effectiveKeepDisplay = if ($PowerConfigExplicit) { [bool]$KeepDisplayAwake } elseif ($existingSummary -and $existingSummary.hasPowerMode) { [bool]$existingSummary.keepDisplayAwake } else { $false }
  $newCred = [ordered]@{
    account = $account
    password = $plain
    powerMode = $effectivePowerMode
    antiSleepPolicy = $effectiveAntiSleep
    keepDisplayAwake = $effectiveKeepDisplay
  }
  Invoke-CredStore @('--write-stdin') ($newCred | ConvertTo-Json -Compress) | Out-Null
  Write-Host "凭据已使用 Windows DPAPI 加密保存（仅当前用户可解密）：$CredFile"
} elseif ($PowerConfigExplicit) {
  Save-CredPatch @{
    powerMode = $PowerMode
    antiSleepPolicy = $AntiSleepPolicy
    keepDisplayAwake = [bool]$KeepDisplayAwake
    _remove = @('noPower')
  }
  Write-Host "远程电源配置已更新（重启后生效）：模式=$PowerMode；防休眠=$AntiSleepPolicy；保持显示器亮=$([bool]$KeepDisplayAwake)"
} elseif (-not $existingSummary.hasPowerMode) {
  Save-CredPatch @{
    powerMode = 'off'
    antiSleepPolicy = 'during_remote'
    keepDisplayAwake = $false
    _remove = @('noPower')
  }
}

if (-not (Get-AutostartEntry)) {
  Install-Autostart
} else {
  Start-RemoteHost
}
if (Wait-Online 15) {
  Write-Host '设备已在后台上线：打开 https://www.aizhs.top/remote 用同一账号登录，或手机端「远程控制」点这台电脑即可。' -ForegroundColor Green
} else {
  Write-Host "暂未看到上线日志，排查：$LogFile / $ErrFile" -ForegroundColor Yellow
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
