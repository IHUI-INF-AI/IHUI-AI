# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI Codex 一键接入脚本（面向非技术用户 · 全自动）
# 用法：powershell -ExecutionPolicy Bypass -Command "irm https://www.aizhs.top/downloads/ihui-codex-setup.ps1 -OutFile $env:TEMP\ihui-codex-setup.ps1; & $env:TEMP\ihui-codex-setup.ps1"
# 作用：自动安装 Node（缺则自动装）、安装 Codex CLI、写入配置、保存凭证、做一次真实调用验证。全程只需粘贴一次凭证。
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)

function Say([string]$Text, [string]$Color = 'Cyan') { Write-Host $Text -ForegroundColor $Color }
function Fail([string]$Text) { Write-Host "✖ $Text" -ForegroundColor Red; exit 1 }

Say '====================================================' 'DarkCyan'
Say '  智汇AI · Codex 一键接入（Windows · 全自动）' 'White'
Say '===================================================='
Say ''

# ── 1. 取接入凭证 ─────────────────────────────────────────────
Say '第 1 步：请粘贴你的「完整接入凭证」'
Say '（在我们平台的「开发者 → API 密钥」页面，创建/重置密钥后点复制；'
Say '  格式形如 ihui_xxxxxxxx.sk_yyyyyyyy，整段一次粘贴，右键即可粘贴）' 'Gray'
$credential = (Read-Host '凭证').Trim()
if (-not $credential) { Fail '没有输入凭证，已退出。' }
if ($credential -notmatch '^ihui_[0-9a-f]+\.sk_[0-9a-f]+$') {
  Fail '凭证格式不对。应为 ihui_xxxxxxxx.sk_yyyyyyyy 一整段（中间一个英文句点）。请回密钥页面重新复制「完整接入凭证」。'
}
Say '✔ 凭证格式正确' 'Green'
Say ''

# ── 2. 检查/自动安装 Node ────────────────────────────────────
Say '第 2 步：检查 Node.js 环境（Codex 的运行环境）'
$node = Get-Command node -ErrorAction SilentlyContinue
$npm = Get-Command npm -ErrorAction SilentlyContinue
if (-not $node -or -not $npm) {
  Say '未检测到 Node.js，正在为你自动安装（约 1-3 分钟，请勿关闭窗口）…' 'Yellow'
  $installed = $false
  $winget = Get-Command winget -ErrorAction SilentlyContinue
  if ($winget) {
    Say '  → 使用系统自带的应用安装器（winget）安装 Node.js LTS…' 'Gray'
    & winget install --id OpenJS.NodeJS.LTS -e --silent --accept-package-agreements --accept-source-agreements 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { $installed = $true }
  }
  if (-not $installed) {
    try {
      Say '  → 正在从 Node.js 官网下载安装包…' 'Gray'
      $idx = Invoke-RestMethod -Uri 'https://nodejs.org/dist/index.json' -TimeoutSec 90
      $lts = $idx | Where-Object { $_.lts -ne $false } | Select-Object -First 1
      if (-not $lts) { throw '未能获取 Node.js LTS 版本号' }
      $msi = Join-Path $env:TEMP ("node-" + $lts.version + "-x64.msi")
      Invoke-WebRequest -Uri ("https://nodejs.org/dist/" + $lts.version + "/" + (Split-Path $msi -Leaf)) -OutFile $msi -UseBasicParsing -TimeoutSec 600
      Say '  → 正在静默安装（约 1-2 分钟）…' 'Gray'
      Start-Process msiexec.exe -ArgumentList ("/i `"" + $msi + "`" /qn /norestart") -Wait
      $installed = $true
    } catch { $installed = $false }
  }
  # 刷新当前进程 PATH，让新装的 node 立即可用
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  $node = Get-Command node -ErrorAction SilentlyContinue
  $npm = Get-Command npm -ErrorAction SilentlyContinue
  if (-not $node -or -not $npm) {
    Say '自动安装未成功（可能被安全软件拦截或网络受限）。' 'Red'
    Say '请手动安装 Node.js LTS（免费，一路下一步即可）：https://nodejs.org/zh-cn/download' 'Yellow'
    Say '装好后关闭本窗口，再重新运行本脚本即可。' 'Yellow'
    Start-Process 'https://nodejs.org/zh-cn/download'
    exit 1
  }
  Say '✔ Node.js 自动安装完成' 'Green'
}
Say ("✔ Node {0} / npm {1}" -f (& node -v), (& npm -v)) 'Green'
Say ''

# ── 3. 安装 Codex CLI ────────────────────────────────────────
Say '第 3 步：安装 Codex 命令行工具（首次约 1-2 分钟，请耐心等待）'
$codex = Get-Command codex -ErrorAction SilentlyContinue
if ($codex) {
  Say ("✔ 已安装：" + (& codex --version 2>$null)) 'Green'
} else {
  & npm install -g @openai/codex
  if ($LASTEXITCODE -ne 0) {
    # 国内网络 npm 官方源常超时:自动切国内镜像重试一次(2026-12-06)
    Say '  → 官方源安装未成功，切换国内镜像重试…' 'Gray'
    & npm install -g @openai/codex --registry=https://registry.npmmirror.com
    if ($LASTEXITCODE -ne 0) { Fail 'Codex 安装失败。请检查网络后重试，或联系客服。' }
  }
  $codex = Get-Command codex -ErrorAction SilentlyContinue
  if (-not $codex) { Fail '安装完成但找不到 codex 命令。请关闭本窗口重开后再试。' }
  Say ("✔ 安装成功：" + (& codex --version 2>$null)) 'Green'
}
Say ''

# ── 4. 写入 Codex 配置 ───────────────────────────────────────
Say '第 4 步：写入配置'
$codexDir = Join-Path $env:USERPROFILE '.codex'
New-Item -ItemType Directory -Force -Path $codexDir | Out-Null
$cfgPath = Join-Path $codexDir 'config.toml'
if ((Test-Path $cfgPath) -and -not ((Get-Content $cfgPath -Raw) -match '由一键脚本生成')) {
  # 已有非本脚本生成的配置:先备份再写,不让用户丢自己的设置(2026-12-06)
  Copy-Item -LiteralPath $cfgPath -Destination ($cfgPath + '.bak') -Force
  Say '  → 检测到已有配置文件，已备份为 config.toml.bak' 'Gray'
}
$cfg = @"
# 智汇AI 网关 · Codex 配置（由一键脚本生成）
# 默认模型；切换：codex --model <模型名>，全部可用模型见 https://www.aizhs.top/v1/models
model = "deepseek-v4.1-flash-1017"
model_provider = "ihui"

[model_providers.ihui]
name = "IHUI Gateway"
base_url = "https://www.aizhs.top/v1"
env_key = "IHUI_API_KEY"
wire_api = "responses"
"@
Set-Content -LiteralPath $cfgPath -Value $cfg -Encoding UTF8
Say "✔ 已写入 $cfgPath" 'Green'

# ── 5. 保存凭证到用户环境变量 ─────────────────────────────────
Say '第 5 步：保存凭证（写进当前用户环境变量，不写进任何文件）'
[Environment]::SetEnvironmentVariable('IHUI_API_KEY', $credential, 'User')
$env:IHUI_API_KEY = $credential
Say '✔ 已保存（新开的终端才会生效）' 'Green'
Say ''

# ── 6. 真实调用验证 ──────────────────────────────────────────
Say '第 6 步：做一次真实调用验证（约 10-30 秒）'
$verify = & $env:ComSpec /c "echo. | codex exec --skip-git-repo-check --config project_doc_max_bytes=0 ""只回复四个字:接入成功"" 2>&1"
$text = ($verify -join "`n")
if ($text -match '接入成功') {
  Say ''
  Say '====================================================' 'DarkGreen'
  Say '  ✔ 接入成功！你的 Codex 已经连上智汇AI 模型。' 'Green'
  Say '====================================================' 'DarkGreen'
  Say ''
  Say '以后怎么用：'
  Say '  1) 打开「终端」或 PowerShell'
  Say '  2) 直接输入：codex'
  Say '  3) 第一次使用若提示登录，选 "Use API key" 并粘贴你的凭证（或直接回车，脚本已配好）' 'Gray'
  Say ''
  Say '常用命令：'
  Say '  codex                 # 进入交互式对话'
  Say '  codex exec "你的问题"  # 一次性提问'
  Say '  codex --model <模型名> # 切换模型'
  Say ''
  Say '查看平台全部可用模型（把凭证换成你自己的）：'
  Say '  curl https://www.aizhs.top/v1/models -H "Authorization: Bearer <完整接入凭证>"' 'Gray'
} else {
  Say ''
  Say '⚠ 配置已写入，但验证调用没有拿到预期回复。' 'Yellow'
  Say '常见原因：网络波动 / 模型额度临时紧张 / 本机装有很旧的 Codex 版本。' 'Yellow'
  Say '你可以：' 'Yellow'
  Say '  1) 运行  npm i -g @openai/codex@latest  升级到最新版后，重新运行本脚本' 'Yellow'
  Say '  2) 或稍后打开新终端直接运行 codex 试一下；若持续失败，把下面这段发给客服：' 'Yellow'
  Say ($text.Substring([Math]::Max(0, $text.Length - 600))) 'DarkGray'
}
Say ''
Say '按回车退出...'
[void](Read-Host)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
