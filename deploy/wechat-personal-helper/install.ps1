# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI-AI 个人微信只读小助手安装脚本（Windows）。
# 由平台连接器页生成一次性命令：下载小助手脚本、建独立 venv 并安装 wechatauto-replica、
# 用绑定码完成绑定，然后注册当前用户登录自启（pythonw 静默后台，不弹控制台窗口）。
param(
  [string]$ApiBase = '',
  [string]$Token = '',
  [string]$OwnerName = '',
  [int]$IntervalSeconds = 600,
  [switch]$NoStart
)

$ErrorActionPreference = 'Stop'
try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
} catch {}

# 平台下发安装脚本时只替换这一处默认地址；不要在其他判断里再写占位符，否则本地地址会被误判回退。
$DefaultApiBase = '__IHUI_API_BASE__'
if ([string]::IsNullOrWhiteSpace($ApiBase)) {
  $ApiBase = $DefaultApiBase
}
if ([string]::IsNullOrWhiteSpace($ApiBase) -or $ApiBase -notmatch '^https?://') {
  $ApiBase = 'https://www.aizhs.top'
}
$ApiBase = $ApiBase.Trim().TrimEnd('/')
if (-not $ApiBase.StartsWith('http://') -and -not $ApiBase.StartsWith('https://')) {
  throw 'ApiBase must start with http:// or https://'
}

$InstallDir = Join-Path $env:LOCALAPPDATA 'IHUI\personal-wechat-helper'
$VenvDir = Join-Path $InstallDir 'venv'
$VenvPython = Join-Path $VenvDir 'Scripts\python.exe'
$VenvPythonw = Join-Path $VenvDir 'Scripts\pythonw.exe'
$HelperScript = Join-Path $InstallDir 'personal_wechat_helper.py'
$FetchScript = Join-Path $InstallDir 'fetch_personal.py'

New-Item -ItemType Directory -Force -Path $InstallDir | Out-Null

function Find-HostPython {
  $candidates = @()
  if (Get-Command py -ErrorAction SilentlyContinue) {
    try {
      $exe = (& py -3 -c "import sys; print(sys.executable)" 2>$null | Select-Object -Last 1)
      if ($exe) { $candidates += [string]$exe.Trim() }
    } catch {}
  }
  foreach ($name in @('python', 'python3')) {
    $cmd = Get-Command $name -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source) { $candidates += [string]$cmd.Source }
  }
  foreach ($exe in $candidates) {
    if (-not (Test-Path -LiteralPath $exe)) { continue }
    try {
      $ver = (& $exe -c "import sys; print(sys.version_info[0]*100+sys.version_info[1])" 2>$null | Select-Object -Last 1)
      if ($ver -and [int]$ver -ge 310) { return $exe }
    } catch {}
  }
  return ''
}

Write-Host '[1/4] Downloading helper scripts...'
$files = @{
  'personal_wechat_helper.py' = Join-Path $InstallDir 'personal_wechat_helper.py'
  'fetch_personal.py' = Join-Path $InstallDir 'fetch_personal.py'
  'wechat-ocr.ps1' = Join-Path $InstallDir 'wechat-ocr.ps1'
}
foreach ($name in $files.Keys) {
  $url = "$ApiBase/api/wechat-hub/personal-secretary/helper/files/$name"
  Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $files[$name] -TimeoutSec 60
}

Write-Host '[2/4] Preparing isolated Python environment...'
$hostPython = Find-HostPython
if (-not $hostPython -and -not (Test-Path -LiteralPath $VenvPython)) {
  # 普通用户电脑常常没装 Python：尝试用系统自带的 winget 静默装一份当前用户级免费 Python。
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Write-Host '[2/4] Python 3.10+ not found. Installing free Python 3.12 via winget (current user)...'
    try {
      & winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements *> $null
    } catch {}
    $candidates = Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Programs\Python') -Filter 'python.exe' -Recurse -ErrorAction SilentlyContinue |
      Where-Object { $_.FullName -match 'Python3\d+' } |
      Sort-Object FullName -Descending
    foreach ($c in $candidates) {
      try {
        $ver = (& $c.FullName -c "import sys; print(sys.version_info[0]*100+sys.version_info[1])" 2>$null | Select-Object -Last 1)
        if ($ver -and [int]$ver -ge 310) { $hostPython = $c.FullName; break }
      } catch {}
    }
  }
}
if (-not $hostPython -and -not (Test-Path -LiteralPath $VenvPython)) {
  throw 'Python 3.10+ was not found and automatic install failed. Install Python 3.10+ from python.org (free), then rerun this command.'
}
if (-not (Test-Path -LiteralPath $VenvPython)) {
  & $hostPython -m venv $VenvDir
  if ($LASTEXITCODE -ne 0) { throw "Failed to create venv: $VenvDir" }
}
if (-not (Test-Path -LiteralPath $VenvPythonw)) {
  # Windows 上 venv 刚建完时文件落盘可能比进程退出晚半拍，给最多 10 秒余量再判缺件。
  for ($i = 0; $i -lt 20 -and -not (Test-Path -LiteralPath $VenvPythonw); $i++) {
    Start-Sleep -Milliseconds 500
  }
}
if (-not (Test-Path -LiteralPath $VenvPythonw)) {
  throw "venv is incomplete (pythonw.exe missing): $VenvDir"
}

$hasWechatauto = $false
try {
  & $VenvPython -c "import wechatauto" 2>$null
  $hasWechatauto = ($LASTEXITCODE -eq 0)
} catch {}
if (-not $hasWechatauto) {
  Write-Host '[3/4] Installing wechatauto-replica (reads local WeChat 4.x database, read-only)...'
  & $VenvPython -m pip install --disable-pip-version-check --quiet --upgrade pip
  & $VenvPython -m pip install --disable-pip-version-check --quiet "wechatauto-replica>=1.3.0.2"
  if ($LASTEXITCODE -ne 0) { throw 'Failed to install wechatauto-replica. Check network and retry.' }
  & $VenvPython -c "import wechatauto" 2>$null
  if ($LASTEXITCODE -ne 0) { throw 'wechatauto-replica installed but import failed.' }
} else {
  Write-Host '[3/4] wechatauto-replica already installed, skip.'
}

if (-not [string]::IsNullOrWhiteSpace($Token)) {
  Write-Host '[4/4] Binding helper to your IHUI-AI account...'
  $bindArgs = @($HelperScript, 'bind', '--api', $ApiBase, '--token', $Token.Trim(), '--interval', "$IntervalSeconds")
  if (-not [string]::IsNullOrWhiteSpace($OwnerName)) {
    $bindArgs += @('--name', $OwnerName)
  }
  & $VenvPython @bindArgs
  if ($LASTEXITCODE -ne 0) { throw 'Bind failed. Generate a new binding code in IHUI-AI connectors page and retry.' }
} else {
  Write-Host '[4/4] No token passed. Run the bind command from the IHUI-AI connectors page after install.'
}

if (-not $NoStart) {
  $runKey = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
  $command = '"' + $VenvPythonw + '" "' + $HelperScript + '" run'
  $watchdogCommand = '"' + $VenvPythonw + '" "' + $HelperScript + '" watchdog'
  New-Item -Path $runKey -Force | Out-Null
  Set-ItemProperty -Path $runKey -Name 'IHUI-PersonalWechatHelper' -Value $command
  Set-ItemProperty -Path $runKey -Name 'IHUI-PersonalWechatHelperWatchdog' -Value $watchdogCommand

  try {
    Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
      Where-Object { $_.CommandLine -and $_.CommandLine.Contains($HelperScript) -and ($_.CommandLine.Contains('run') -or $_.CommandLine.Contains('watchdog')) } |
      ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  } catch {}

  Start-Process -FilePath $VenvPythonw -ArgumentList @($HelperScript, 'run') -WindowStyle Hidden
  Start-Process -FilePath $VenvPythonw -ArgumentList @($HelperScript, 'watchdog') -WindowStyle Hidden
}

Write-Host ''
Write-Host 'IHUI-AI personal WeChat helper is ready.'
Write-Host ("Install dir : " + $InstallDir)
Write-Host ("Log file    : " + (Join-Path $env:APPDATA 'IHUI\personal-wechat-helper\helper.log'))
Write-Host 'The helper runs silently in background, uploads today summary every 10 minutes, and sends an auto keepalive heartbeat to WeChat ClawBot when needed.'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
