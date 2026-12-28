# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 公网直连边缘证书维护：用 Let's Encrypt DNS-01 免费签发/续期 fast.aizhs.top 与 www.aizhs.top，
# 成功后重启 IHUI-PUBLIC-EDGE。令牌只从环境变量或 deploy/cf-preferred-ip.env 读取，不写入仓库、不回显。
param(
  [switch]$Issue,
  [switch]$InstallTask,
  [string]$Domain = 'fast.aizhs.top',
  [string]$WwwDomain = 'www.aizhs.top',
  [string]$Email = 'admin@aizhs.top',
  [string]$LegoDir = '',
  [string]$ServiceName = 'IHUI-PUBLIC-EDGE',
  [string]$H3ServiceName = 'IHUI-PUBLIC-EDGE-H3'
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$repo = Split-Path -Parent (Split-Path -Parent $here)

function Get-Token {
  if ($env:CLOUDFLARE_DNS_API_TOKEN) { return $env:CLOUDFLARE_DNS_API_TOKEN.Trim() }
  $envFile = Join-Path $repo 'deploy\cf-preferred-ip.env'
  if (-not (Test-Path -LiteralPath $envFile)) { throw '缺少 Cloudflare 令牌：请设置 CLOUDFLARE_DNS_API_TOKEN 或补齐 deploy/cf-preferred-ip.env' }
  $line = Get-Content -LiteralPath $envFile | Where-Object { $_ -match '^CLOUDFLARE_API_TOKEN=' } | Select-Object -First 1
  if (-not $line) { throw 'deploy/cf-preferred-ip.env 未找到 CLOUDFLARE_API_TOKEN' }
  return (($line -split '=', 2)[1]).Trim()
}

function Resolve-Lego {
  $bin = Join-Path $here 'public-edge\bin\lego.exe'
  if (Test-Path -LiteralPath $bin) { return $bin }
  $zip = Join-Path $here 'public-edge\bin\lego.zip'
  New-Item -ItemType Directory -Force -Path (Split-Path -Parent $bin) | Out-Null
  $url = 'https://github.com/go-acme/lego/releases/download/v5.10.2/lego_v5.10.2_windows_amd64.zip'
  Invoke-WebRequest -Uri $url -OutFile $zip -TimeoutSec 180
  Expand-Archive -LiteralPath $zip -DestinationPath (Split-Path -Parent $bin) -Force
  Remove-Item -LiteralPath $zip -Force -ErrorAction SilentlyContinue
  if (-not (Test-Path -LiteralPath $bin)) { throw 'lego 下载后仍找不到可执行文件。' }
  return $bin
}

$token = Get-Token
$bin = Resolve-Lego
if (-not $LegoDir) { $LegoDir = Join-Path $here 'public-edge\lego' }
New-Item -ItemType Directory -Force -Path $LegoDir | Out-Null
$domains = @($Domain)
if ($WwwDomain) { $domains += $WwwDomain }

$cert = Join-Path $LegoDir "certificates\$Domain.crt"
$key = Join-Path $LegoDir "certificates\$Domain.key"
function Get-CertFingerprint {
  if (-not (Test-Path -LiteralPath $cert) -or -not (Test-Path -LiteralPath $key)) { return '' }
  return (Get-FileHash -LiteralPath $cert -Algorithm SHA256).Hash + '|' + (Get-FileHash -LiteralPath $key -Algorithm SHA256).Hash
}
$beforeFingerprint = Get-CertFingerprint

$env:CLOUDFLARE_DNS_API_TOKEN = $token
& $bin run --accept-tos --email $Email --dns cloudflare --domains ($domains -join ',') --path $LegoDir
if ($LASTEXITCODE -ne 0) { throw "lego 签发/续期失败，退出码 $LASTEXITCODE" }

if (-not (Test-Path -LiteralPath $cert) -or -not (Test-Path -LiteralPath $key)) { throw "证书文件不完整：$cert" }
$afterFingerprint = Get-CertFingerprint
$certChanged = [bool]$Issue -or (-not $beforeFingerprint) -or ($afterFingerprint -ne $beforeFingerprint)

if ($certChanged) {
  if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    Restart-Service -Name $ServiceName -Force
    Start-Sleep -Seconds 2
  }
  # HTTP/3(Caddy) 启动时把证书读进内存，不会自动跟随文件更新；仅证书内容变化后重启，避免每日无谓断流。
  if ($H3ServiceName -and (Get-Service -Name $H3ServiceName -ErrorAction SilentlyContinue)) {
    Restart-Service -Name $H3ServiceName -Force
    Start-Sleep -Seconds 2
    Write-Host "HTTP/3 边缘已重载证书：$H3ServiceName"
  }
  Write-Host "证书已就绪并应用：$cert"
} else {
  Write-Host "证书未到期，内容未变化，无需重启边缘服务：$cert"
}

if ($InstallTask) {
  $ps = Join-Path $env:ProgramFiles 'PowerShell\7\pwsh.exe'
  if (-not (Test-Path -LiteralPath $ps)) { $ps = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe' }
  $tr = '"' + $ps + '" -NoProfile -NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $PSCommandPath + '"'
  & schtasks.exe /Create /TN 'IHUI-PUBLIC-EDGE-RENEW' /TR $tr /SC DAILY /ST '03:20' /RU 'SYSTEM' /RL HIGHEST /F | Out-Host
  if ($LASTEXITCODE -ne 0) { throw "登记自动续期任务失败，schtasks 退出码 $LASTEXITCODE" }
  Write-Host '已登记每日 03:20 自动续期任务：IHUI-PUBLIC-EDGE-RENEW'
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
