# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# ============================================================
#  IHUI AI · 一键接入 Codex（Windows）
#  普通用户：双击 IHUI-Codex-一键接入.cmd 即可，无需任何命令行知识
#  高级用法：powershell -ExecutionPolicy Bypass -File ihui-codex-setup.ps1 -Key "ihui_xxx.sk_xxx"
#  作者：IHUI AI（智汇AI）· https://aizhs.top
# ============================================================
param(
  [string]$Key = $env:IHUI_KEY,
  [string]$Base = $(if ($env:IHUI_BASE) { $env:IHUI_BASE } else { 'https://www.aizhs.top/v1' }),
  [string]$Model = $(if ($env:IHUI_MODEL) { $env:IHUI_MODEL } else { 'deepseek-v4.1-flash-1017' }),
  [int]$SelfUpdate = $(if ($env:IHUI_SETUP_SELF_UPDATE) { [int]$env:IHUI_SETUP_SELF_UPDATE } else { 1 })
)

$SetupVersion = '1.1.0'

$ErrorActionPreference = 'Stop'
try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch { }
try { $Host.UI.RawUI.WindowTitle = 'IHUI AI - 一键接入 Codex' } catch { }

function Say($msg, $color = 'Gray') { Write-Host $msg -ForegroundColor $color }
function Step($msg) { Write-Host ''; Write-Host ('> ' + $msg) -ForegroundColor Cyan }
function Done($msg) { Write-Host ('  [OK] ' + $msg) -ForegroundColor Green }
function Oops($msg) {
  Write-Host ''
  Write-Host ('  [失败] ' + $msg) -ForegroundColor Red
  Write-Host '  请把本窗口截图发给客服，我们会人工帮你装好。' -ForegroundColor Yellow
  Read-Host '  按回车键关闭'
  exit 1
}

try { Clear-Host } catch { }
Write-Host '================================================' -ForegroundColor DarkCyan
Write-Host '   IHUI AI  ·  一键接入 Codex（约 1-2 分钟）' -ForegroundColor White
Write-Host '================================================' -ForegroundColor DarkCyan
Say '全程自动：装运行环境 -> 装 Codex -> 写入密钥 -> 联网自检'
Say ('脚本版本 v' + $SetupVersion) 'DarkGray'
Say ''

# ---------- 0) 脚本自升级（静默） ----------
if ($SelfUpdate -eq 1 -and $env:IHUI_SETUP_UPDATED -ne '1') {
  try {
    $verText = (Invoke-WebRequest -Uri 'https://www.aizhs.top/downloads/ihui-codex-setup.version' -UseBasicParsing -TimeoutSec 10).Content.Trim()
    $remote = $null
    if ([version]::TryParse($verText, [ref]$remote) -and $remote -gt [version]$SetupVersion) {
      Say ('  发现新版本 v' + $remote + '，正在静默升级脚本...') 'Yellow'
      $latest = Join-Path $env:TEMP 'ihui-codex-setup.latest.ps1'
      Invoke-WebRequest -Uri 'https://www.aizhs.top/downloads/ihui-codex-setup.ps1' -OutFile $latest -UseBasicParsing -TimeoutSec 30
      $env:IHUI_SETUP_UPDATED = '1'
      & $latest -Key $Key -Base $Base -Model $Model -SelfUpdate 1
      exit $LASTEXITCODE
    }
  } catch { }
}

# ---------- 0) 拿到 Key ----------
if ([string]::IsNullOrWhiteSpace($Key)) {
  Say '请粘贴你的 API Key（在网站「开发者接入」页复制，形如 ihui_xxx.sk_xxx）：' 'Yellow'
  $Key = (Read-Host '  粘贴后按回车').Trim()
}
if ([string]::IsNullOrWhiteSpace($Key)) { Oops '没有拿到 API Key' }
if ($Key -notmatch '^ihui_[0-9a-fA-F]+\.sk_[0-9a-fA-F]+$') {
  Say '  ! Key 格式看起来不太对（正常应为 ihui_...sk_... 两段），仍会继续尝试。' 'Yellow'
}
$Base = $Base.TrimEnd('/')

# ---------- 1) 网络与密钥自检 ----------
Step '第 1 步 / 共 4 步：检查网络与密钥'
try {
  $probe = Invoke-RestMethod -Uri ($Base + '/models') -Headers @{ Authorization = "Bearer $Key" } -TimeoutSec 25
  $modelCount = @($probe.data).Count
  Done ("平台连通正常，可用模型 $modelCount 个")
} catch {
  $msg = $_.Exception.Message
  if ($msg -match '401|403|Unauthorized|Forbidden') { Oops '密钥无效或已停用，请到网站重新复制完整 Key（要带 .sk_ 后半段）' }
  Oops ("连不上平台：$msg（请检查网络或代理后重试）")
}

# ---------- 2) Node.js ----------
Step '第 2 步 / 共 4 步：准备运行环境（Node.js）'
$nodeExe = $null
$existing = Get-Command node -ErrorAction SilentlyContinue
if ($existing) {
  $vText = (& $existing.Source -v) 2>$null
  if ($vText -match 'v(\d+)\.' -and [int]$Matches[1] -ge 18) {
    $nodeExe = $existing.Source
    Done ("已检测到 Node.js $vText")
  } else {
    Say ("  ! 现有 Node.js 版本过低（$vText），将自动安装新版到本用户目录") 'Yellow'
  }
}
if (-not $nodeExe) {
  $arch = if ([Environment]::Is64BitOperatingSystem) { 'x64' } else { 'x86' }
  $ver = 'v22.14.0'
  $zipName = "node-$ver-win-$arch.zip"
  $zipPath = Join-Path $env:TEMP $zipName
  $url = "https://npmmirror.com/mirrors/node/$ver/$zipName"
  Say '  正在下载 Node.js（约 30MB，国内镜像）...'
  try { Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing -TimeoutSec 900 }
  catch {
    $url2 = "https://nodejs.org/dist/$ver/$zipName"
    Say '  镜像下载失败，改从官方源重试...' 'Yellow'
    try { Invoke-WebRequest -Uri $url2 -OutFile $zipPath -UseBasicParsing -TimeoutSec 900 }
    catch { Oops ("Node.js 下载失败：" + $_.Exception.Message) }
  }
  $destRoot = Join-Path $env:LOCALAPPDATA 'IHUI\node'
  New-Item -ItemType Directory -Force -Path $destRoot | Out-Null
  Say '  正在解压...'
  try { Expand-Archive -Path $zipPath -DestinationPath $destRoot -Force }
  catch { Oops ("解压失败：" + $_.Exception.Message) }
  $nodeExe = Join-Path $destRoot "node-$ver-win-$arch\node.exe"
  if (-not (Test-Path $nodeExe)) { Oops 'Node.js 解压后未找到 node.exe' }
  $env:Path = (Split-Path $nodeExe) + ';' + $env:Path
  # 永久加入用户 PATH（只加一次）
  try {
    $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
    if ($userPath -notlike "*$destRoot*") {
      [Environment]::SetEnvironmentVariable('Path', ((Split-Path $nodeExe) + ';' + $userPath), 'User')
    }
  } catch { }
  Done 'Node.js 已就绪'
}

# ---------- 3) Codex CLI ----------
Step '第 3 步 / 共 4 步：安装 Codex CLI'
$nodeDir = Split-Path $nodeExe
$npmCmd = Join-Path $nodeDir 'npm.cmd'
if (-not (Test-Path $npmCmd)) {
  $found = Get-Command npm.cmd -ErrorAction SilentlyContinue
  if ($found) { $npmCmd = $found.Source }
}
if (-not (Test-Path $npmCmd)) { Oops '没有找到 npm（Node.js 安装可能不完整）' }

$registry = 'https://registry.npmmirror.com'
$installOk = $false

# 先看本机是否已装 Codex：已是最新就跳过下载（“静默自升级”：旧版才升）
$codexCmd = $null
$c = Get-Command codex.cmd -ErrorAction SilentlyContinue
if ($c) { $codexCmd = $c.Source }
if (-not $codexCmd) {
  foreach ($p in @((Join-Path $env:APPDATA 'npm\codex.cmd'), (Join-Path $env:LOCALAPPDATA 'IHUI\npm\codex.cmd'))) {
    if (Test-Path $p) { $codexCmd = $p; break }
  }
}
$curVer = $null; $latestVer = $null
if ($codexCmd) {
  try { $vl = (& $codexCmd --version) 2>$null | Select-Object -First 1; if ($vl -match '(\d+\.\d+\.\d+)') { $curVer = $Matches[1] } } catch { }
  try { $lv = (& $npmCmd view '@openai/codex' version --registry=$registry --silent 2>$null | Select-Object -Last 1); if ("$lv" -match '(\d+\.\d+\.\d+)') { $latestVer = $Matches[1] } } catch { }
}
if ($curVer -and $latestVer -and ([version]$curVer -ge [version]$latestVer)) {
  Say ("  已是最新 v" + $curVer + "，跳过下载与安装") 'DarkGray'
  $installOk = $true
} else {
  if ($curVer) { Say ("  发现新版本（v" + $curVer + " -> v" + $latestVer + "），静默升级...") 'Yellow' }
  Say '  正在安装 Codex（首次约 1 分钟）...'
  try {
    & $npmCmd install -g @openai/codex --registry=$registry --no-fund --no-audit 2>&1 | ForEach-Object { Write-Host "    $_" }
    if ($LASTEXITCODE -eq 0) { $installOk = $true }
  } catch { $installOk = $false }

  if (-not $installOk) {
    Say '  全局目录没有写入权限，改装到用户目录（不影响系统）...' 'Yellow'
    $prefix = Join-Path $env:LOCALAPPDATA 'IHUI\npm'
    New-Item -ItemType Directory -Force -Path $prefix | Out-Null
    try {
      & $npmCmd install -g @openai/codex --prefix $prefix --registry=$registry --no-fund --no-audit 2>&1 | ForEach-Object { Write-Host "    $_" }
      if ($LASTEXITCODE -eq 0) { $installOk = $true }
    } catch { $installOk = $false }
    if ($installOk) {
      $env:Path = $prefix + ';' + $env:Path
      try {
        $userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
        if ($userPath -notlike "*$prefix*") { [Environment]::SetEnvironmentVariable('Path', ($prefix + ';' + $userPath), 'User') }
      } catch { }
    }
  }
}
if (-not $installOk) { Oops 'Codex 安装失败（网络或 npm 源问题）' }

$codexCmd = $null
$c = Get-Command codex.cmd -ErrorAction SilentlyContinue
if ($c) { $codexCmd = $c.Source }
if (-not $codexCmd) {
  foreach ($p in @((Join-Path $env:APPDATA 'npm\codex.cmd'), (Join-Path $env:LOCALAPPDATA 'IHUI\npm\codex.cmd'))) {
    if (Test-Path $p) { $codexCmd = $p; break }
  }
}
if ($codexCmd) {
  try { $verLine = (& $codexCmd --version) 2>$null | Select-Object -First 1; if ($verLine) { Done ("Codex 已安装：$verLine") } else { Done 'Codex 已安装' } }
  catch { Done 'Codex 已安装' }
} else {
  Say '  ! 已安装但暂时找不到 codex 命令，关闭窗口重开一次即可。' 'Yellow'
}

# ---------- 4) 写入配置 ----------
Step '第 4 步 / 共 4 步：写入配置并自检'
$codexDir = Join-Path $env:USERPROFILE '.codex'
New-Item -ItemType Directory -Force -Path $codexDir | Out-Null
$cfgPath = Join-Path $codexDir 'config.toml'
if (Test-Path $cfgPath) {
  $bak = $cfgPath + '.bak-' + (Get-Date -Format 'yyyyMMddHHmmss')
  Copy-Item $cfgPath $bak -Force
  Say ("  已备份原配置到 " + $bak) 'DarkGray'
}
$toml = @"
# IHUI AI - 自动写入于 $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
model = "$Model"
model_provider = "ihui"
preferred_auth_method = "apikey"

[model_providers.ihui]
name = "IHUI AI"
base_url = "$Base"
env_key = "IHUI_API_KEY"
wire_api = "responses"
"@
[IO.File]::WriteAllText($cfgPath, $toml, (New-Object System.Text.UTF8Encoding($false)))
try { [Environment]::SetEnvironmentVariable('IHUI_API_KEY', $Key, 'User') } catch { }
$env:IHUI_API_KEY = $Key
Done '配置已写入 ~/.codex/config.toml'

try {
  $r2 = Invoke-RestMethod -Uri ($Base + '/models') -Headers @{ Authorization = "Bearer $Key" } -TimeoutSec 25
  Done ("自检通过：密钥有效，可用模型 " + @($r2.data).Count + " 个")
} catch {
  Oops ('自检失败：' + $_.Exception.Message)
}

# 余额软检查：发 1 个 token 的对话，确认「能真正聊起来」；余额不足只提示、不中断安装
try {
  $body = @{ model = $Model; messages = @(@{ role = 'user'; content = 'hi' }); max_tokens = 1 } | ConvertTo-Json -Depth 5
  $null = Invoke-RestMethod -Uri ($Base + '/chat/completions') -Method Post -Body $body -ContentType 'application/json' -Headers @{ Authorization = "Bearer $Key" } -TimeoutSec 40
  Done '真实对话测试通过，账户可用'
} catch {
  $code = 0
  try { $code = [int]$_.Exception.Response.StatusCode.value__ } catch { }
  if ($code -eq 402) {
    Say '  ! 密钥有效，但账户余额为 0 —— 到网站「充值」后即可对话（不影响本次安装）。' 'Yellow'
  } elseif ($code -eq 403) {
    Say '  ! 这个 Key 没有对话权限，请重新创建并勾选 chat:write。' 'Yellow'
  } else {
    Say ('  ! 真实对话测试未通过（' + $_.Exception.Message + '），可先完成安装再排查。') 'Yellow'
  }
}

Write-Host ''
Write-Host '================================================' -ForegroundColor Green
Write-Host '   全部完成！以后这样用：' -ForegroundColor White
Write-Host '   1) 关掉本窗口，重新打开一个 PowerShell 窗口' -ForegroundColor White
Write-Host '   2) 输入  codex  回车' -ForegroundColor Yellow
Write-Host '   3) 首次进入若问是否信任该目录，输入 y 回车' -ForegroundColor Gray
Write-Host '================================================' -ForegroundColor Green
Write-Host ''
Write-Host ('  默认模型：' + $Model) -ForegroundColor DarkGray
Write-Host ('  换模型：编辑 C:\Users\' + $env:USERNAME + '\.codex\config.toml 第一行 model = "模型名"') -ForegroundColor DarkGray
Write-Host '  遇到问题：截图本窗口发客服，或到 https://www.aizhs.top/docs/manual/developer-access 查看文档' -ForegroundColor DarkGray
Write-Host ''
Read-Host '  按回车键关闭'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
