#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 一键启动远程控制被控端（Windows）
# 用法：双击根目录「启动远程被控端.cmd」；换自己的账号：右键 cmd 以管理员运行并加参数 -Setup
# 凭据保存在 %USERPROFILE%\.ihui\remote-host-cred.json（不进仓库）
param([switch]$Setup)

$ErrorActionPreference = 'Stop'
$RepoRoot = Split-Path -Parent $PSScriptRoot
$VenvPy = Join-Path $RepoRoot 'apps\desktop\remote-host\.venv\Scripts\pythonw.exe'
$HostPy = Join-Path $RepoRoot 'apps\desktop\remote-host\host.py'
$StateDir = Join-Path $env:USERPROFILE '.ihui'
$CredFile = Join-Path $StateDir 'remote-host-cred.json'
$LogDir = Join-Path $StateDir 'logs'
$LogFile = Join-Path $LogDir 'remote-host.log'
$ErrFile = Join-Path $LogDir 'remote-host.err.log'
New-Item -ItemType Directory -Force -Path $StateDir, $LogDir | Out-Null

if (-not (Test-Path -LiteralPath $VenvPy)) {
  throw "找不到被控端 Python：$VenvPy（需要先建 remote-host/.venv 并安装 aiortc）"
}

$running = Get-CimInstance Win32_Process -Filter "Name='pythonw.exe' OR Name='python.exe'" -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -like '*remote-host*host.py*' }
if ($running -and -not $Setup) {
  Write-Host "被控端已在运行（PID $(($running.ProcessId) -join ',')），无需重复启动。"
  Write-Host "日志：$LogFile"
  exit 0
}
if ($running -and $Setup) {
  Write-Host "先停掉正在运行的被控端（PID $(($running.ProcessId) -join ',')）…"
  $running | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Seconds 2
}

$cred = $null
if ((Test-Path -LiteralPath $CredFile) -and -not $Setup) {
  $cred = Get-Content -LiteralPath $CredFile -Raw -Encoding UTF8 | ConvertFrom-Json
}
if (-not $cred) {
  $account = Read-Host '登录账号（邮箱/手机号）'
  $secure = Read-Host '登录密码' -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
    [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  $cred = [pscustomobject]@{ account = $account; password = $plain }
  $cred | ConvertTo-Json | Set-Content -LiteralPath $CredFile -Encoding UTF8
  icacls $CredFile /inheritance:r /grant:r "$($env:USERNAME):(R,W)" | Out-Null
  Write-Host "凭据已保存：$CredFile"
}

$deviceId = ($env:COMPUTERNAME.ToLower() + '-desktop')
$name = "$env:COMPUTERNAME 桌面"

$env:IHUI_REMOTE_ACCOUNT = $cred.account
$env:IHUI_REMOTE_PASSWORD = $cred.password
$env:PYTHONIOENCODING = 'utf-8'
$argList = @(
  $HostPy,
  '--api', 'https://api.aizhs.top',
  '--ws', 'wss://api.aizhs.top',
  '--fps', '30', '--bitrate', '8', '--lanes', '1',
  '--name', ('"' + $name + '"'), '--device-id', $deviceId
)
Start-Process -FilePath $VenvPy -ArgumentList $argList -WindowStyle Hidden -RedirectStandardOutput $LogFile -RedirectStandardError $ErrFile
Write-Host "被控端已在后台启动：$name（$deviceId）"
Write-Host "日志：$LogFile"
Start-Sleep -Seconds 8
$tail = Get-Content -LiteralPath $LogFile -Tail 60 -ErrorAction SilentlyContinue
if ($tail -match '设备已上线') {
  Write-Host "设备已上线。打开 https://www.aizhs.top/remote 用同一账号登录，点设备即可连接。" -ForegroundColor Green
} else {
  Write-Host "暂未看到上线日志，排查：$LogFile / $ErrFile" -ForegroundColor Yellow
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
