# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 公网直连边缘证书维护：用 Let's Encrypt DNS-01 免费签发/续期 aizhs.top 与 *.aizhs.top 通配证书（覆盖全部子域），
# 成功后同步到 fast.aizhs.top.crt/.key 并重启 IHUI-PUBLIC-EDGE、HTTP/3 与直连 443 边缘。令牌只从环境变量或 deploy/cf-preferred-ip.env 读取，不写入仓库、不回显。
param(
  [switch]$Issue,
  [switch]$InstallTask,
  [string]$Domain = 'aizhs.top',
  [string]$WwwDomain = '',
  [string]$Email = 'admin@aizhs.top',
  [string]$LegoDir = '',
  [string]$ServiceName = 'IHUI-PUBLIC-EDGE',
  [string]$H3ServiceName = 'IHUI-PUBLIC-EDGE-H3',
  [string]$Direct443ServiceName = 'IHUI-PUBLIC-443'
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
$wildcard = "*.$Domain"
if ($domains -notcontains $wildcard) { $domains += $wildcard }
if ($WwwDomain -and ($domains -notcontains $WwwDomain)) { $domains += $WwwDomain }

# lego 按首个域名输出证书；现有 PUBLIC-EDGE / H3 / 直连 443 统一读取 fast.aizhs.top.crt/.key，
# 签发后同步覆盖这两个文件即可让全部边缘服务一起拿到通配证书，无需改动各服务环境变量。
$legoCert = Join-Path $LegoDir "certificates\$Domain.crt"
$legoKey = Join-Path $LegoDir "certificates\$Domain.key"
$cert = Join-Path $LegoDir 'certificates\fast.aizhs.top.crt'
$key = Join-Path $LegoDir 'certificates\fast.aizhs.top.key'
function Get-CertFingerprint {
  if (-not (Test-Path -LiteralPath $cert) -or -not (Test-Path -LiteralPath $key)) { return '' }
  return (Get-FileHash -LiteralPath $cert -Algorithm SHA256).Hash + '|' + (Get-FileHash -LiteralPath $key -Algorithm SHA256).Hash
}
$beforeFingerprint = Get-CertFingerprint

$env:CLOUDFLARE_DNS_API_TOKEN = $token
$legoArgs = @('run', '--accept-tos', '--email', $Email, '--dns', 'cloudflare', '--domains', ($domains -join ','), '--path', $LegoDir, '--dns.propagation.wait', '40s', '--no-random-sleep')
if ($Issue) { $legoArgs += '--force-cert-domains' }
& $bin @legoArgs
if ($LASTEXITCODE -ne 0) { throw "lego 签发/续期失败，退出码 $LASTEXITCODE" }

if (-not (Test-Path -LiteralPath $legoCert) -or -not (Test-Path -LiteralPath $legoKey)) { throw "证书文件不完整：$legoCert" }
Copy-Item -LiteralPath $legoCert -Destination $cert -Force
Copy-Item -LiteralPath $legoKey -Destination $key -Force
$afterFingerprint = Get-CertFingerprint
$certChanged = [bool]$Issue -or (-not $beforeFingerprint) -or ($afterFingerprint -ne $beforeFingerprint)

if ($certChanged) {
  if (Get-Service -Name $ServiceName -ErrorAction SilentlyContinue) {
    Restart-Service -Name $ServiceName -Force
    Start-Sleep -Seconds 2
  }
  # HTTP/3(Caddy) 与直连 443 入口启动时把证书读进内存，不会自动跟随文件更新；仅证书内容变化后重启，避免每日无谓断流。
  foreach ($name in @($H3ServiceName, $Direct443ServiceName)) {
    if ($name -and (Get-Service -Name $name -ErrorAction SilentlyContinue)) {
      Restart-Service -Name $name -Force
      Start-Sleep -Seconds 2
      Write-Host "边缘入口已重载证书：$name"
    }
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
