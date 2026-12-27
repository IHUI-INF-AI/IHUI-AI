# IHUI AI 情报官 Skill 安装脚本（匿名只读，无付费、无遥测）
param(
  [ValidateSet('all', 'agents', 'claude')]
  [string]$Target = 'all',
  [string]$BaseUrl = 'https://www.aizhs.top'
)

$ErrorActionPreference = 'Stop'
if ($env:IHUI_NEWS_BASE) { $BaseUrl = $env:IHUI_NEWS_BASE }
if ($env:IHUI_NEWS_TARGET) { $Target = $env:IHUI_NEWS_TARGET }
$BaseUrl = $BaseUrl.TrimEnd('/')

$commonDir = Join-Path $HOME '.agents\skills\ihui-ai-news'
$claudeDir = Join-Path $HOME '.claude\skills\ihui-ai-news'
$tmpFile = Join-Path $env:TEMP ('ihui-ai-news-skill-' + [guid]::NewGuid().ToString('N') + '.md')

function Install-Skill([string]$dir) {
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  Copy-Item -LiteralPath $tmpFile -Destination (Join-Path $dir 'SKILL.md') -Force
  Write-Host "installed: $dir\SKILL.md"
}

try {
  try { [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12 } catch {}
  Invoke-WebRequest -Uri "$BaseUrl/api/news/agent/skill" -OutFile $tmpFile -UseBasicParsing
  $firstLine = Get-Content -LiteralPath $tmpFile -TotalCount 1
  if ($firstLine -ne '---') { throw 'Downloaded SKILL.md is invalid.' }

  if ($Target -in @('all', 'agents')) { Install-Skill $commonDir }

  if ($Target -eq 'claude') {
    Install-Skill $claudeDir
  } elseif ($Target -eq 'all') {
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $claudeDir) | Out-Null
    if (Test-Path -LiteralPath $claudeDir) { Remove-Item -LiteralPath $claudeDir -Recurse -Force }
    try {
      New-Item -ItemType SymbolicLink -Path $claudeDir -Target $commonDir -ErrorAction Stop | Out-Null
      Write-Host "linked: $claudeDir -> $commonDir"
    } catch {
      Install-Skill $claudeDir
    }
  }

  Write-Host 'Done. Open a new agent session and ask: What happened in AI this week?'
} finally {
  if (Test-Path -LiteralPath $tmpFile) { Remove-Item -LiteralPath $tmpFile -Force }
}