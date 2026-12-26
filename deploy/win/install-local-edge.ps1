# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 本机边缘加速器安装器（只用于生产源站机，不随客户端分发）
#
# 作用：让本机对 https://www.aizhs.top 的访问走 127.0.0.1:443 -> 127.0.0.1:8801，
#      绕开公网 Cloudflare 跨境链路；外网 DNS 与其它用户完全不受影响。
# 证书：本机自建根证书 + www.aizhs.top 叶证书，只把根证书加入本机“受信任的根证书颁发机构”。
# 服务：NSSM 注册 IHUI-LOCAL-EDGE，依赖 IHUI-WEB-ROUTER，随开机自启并自动重启。
#
# 用法（管理员 PowerShell）：
#   .\install-local-edge.ps1
#   .\install-local-edge.ps1 -Uninstall
param(
  [switch]$Uninstall,
  [switch]$ForceCert,
  [string]$NodeExe = '',
  [string]$ServiceName = 'IHUI-LOCAL-EDGE',
  [string]$UpstreamService = 'IHUI-WEB-ROUTER'
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$edgeDir = Join-Path $here 'local-edge'
$script = Join-Path $here 'ihui-local-edge.mjs'
$hosts = Join-Path $env:SystemRoot 'System32\drivers\etc\hosts'
. (Join-Path (Split-Path -Parent (Split-Path -Parent $here)) 'scripts\lib\nssm-path.ps1')
$nssm = Get-IhuiNssmExePath

if (-not $NodeExe) {
  foreach ($c in @((Join-Path $here '..\..\runtimes\node\node.exe'), 'C:\DevEnv\runtimes\node\node.exe', 'D:\DevEnv\runtimes\node\node.exe')) {
    if (Test-Path -LiteralPath $c) { $NodeExe = (Resolve-Path -LiteralPath $c).Path; break }
  }
  if (-not $NodeExe) {
    $cmd = Get-Command node -ErrorAction SilentlyContinue
    if ($cmd) { $NodeExe = $cmd.Source }
  }
}

function Assert-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw '需要管理员权限运行。'
  }
}

function Write-HostsText([string]$text) {
  # hosts 常被杀软/系统瞬时占用：直接 Set-Content 会先把目标截断成 0 字节，占锁时整份丢失。
  # 改为写临时文件后整份覆盖，并带重试。
  $lastErr = $null
  for ($i = 0; $i -lt 30; $i++) {
    try {
      $tmp = Join-Path $env:TEMP ('ihui-hosts-' + [guid]::NewGuid().ToString('N') + '.tmp')
      [IO.File]::WriteAllText($tmp, $text, [Text.Encoding]::ASCII)
      Copy-Item -LiteralPath $tmp -Destination $hosts -Force -ErrorAction Stop
      Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
      ipconfig /flushdns | Out-Null
      return
    } catch {
      $lastErr = $_
      Start-Sleep -Milliseconds 400
    }
  }
  throw "hosts 写入失败：$($lastErr.Exception.Message)"
}

function Remove-HostsBlock {
  $lines = @(Get-Content -LiteralPath $hosts -ErrorAction SilentlyContinue | Where-Object { $_ -notmatch 'IHUI-LOCAL-EDGE' })
  Write-HostsText (($lines -join "`r`n") + "`r`n")
}

if ($Uninstall) {
  Assert-Admin
  # 2026-12-24：443 常驻转发器一并卸载（它只在有 IHUI-LOCAL-EDGE 时才有意义）
  $frontSvcName = 'IHUI-EDGE-FRONT'
  if (Get-Service -Name $frontSvcName -ErrorAction SilentlyContinue) { & $nssm stop $frontSvcName 2>$null | Out-Null; & $nssm remove $frontSvcName confirm 2>$null | Out-Null }
  if (Test-Path $nssm) { & $nssm stop $ServiceName 2>$null | Out-Null; & $nssm remove $ServiceName confirm 2>$null | Out-Null }
  Remove-HostsBlock
  Write-Host 'IHUI 本机加速器已卸载；根证书保留，避免影响其它本机服务。'
  exit 0
}

Assert-Admin
if (-not (Test-Path $script)) { throw "缺少 $script" }
if (-not (Test-Path $NodeExe)) { throw "缺少 Node：$NodeExe" }
if (-not (Test-Path $nssm)) { throw "缺少 NSSM：$nssm" }
New-Item -ItemType Directory -Force -Path $edgeDir | Out-Null

$rootCrt = Join-Path $edgeDir 'root.cert.pem'
$leafCrt = Join-Path $edgeDir 'leaf.cert.pem'
$leafKey = Join-Path $edgeDir 'leaf.key.pem'
$pfx = Join-Path $edgeDir 'local-edge.pfx'
$passFile = Join-Path $edgeDir 'local-edge.pfx.pass'

if ($ForceCert) {
  foreach ($f in @($pfx, $rootCrt, $leafCrt, $leafKey)) {
    if (Test-Path -LiteralPath $f) { Remove-Item -LiteralPath $f -Force -ErrorAction SilentlyContinue }
  }
}

if (-not (Test-Path $pfx)) {
  if (-not (Get-Command openssl -ErrorAction SilentlyContinue)) {
    foreach ($p in @('C:\Program Files\Git\usr\bin\openssl.exe', 'C:\Program Files\Git\mingw64\bin\openssl.exe', 'C:\Program Files\OpenSSL-Win64\bin\openssl.exe')) {
      if (Test-Path -LiteralPath $p) { $env:PATH = (Split-Path -Parent $p) + ';' + $env:PATH; break }
    }
  }
  if (-not (Get-Command openssl -ErrorAction SilentlyContinue)) { throw '需要 openssl 生成本机证书。' }
  Push-Location $edgeDir
  $prevEap = $ErrorActionPreference
  $ErrorActionPreference = 'Continue'
  try {
    @'
[req]
distinguished_name=dn
x509_extensions=v3_ca
prompt=no
[dn]
CN=IHUI Local Edge Root
[v3_ca]
basicConstraints=critical,CA:TRUE
keyUsage=critical,keyCertSign,cRLSign
subjectKeyIdentifier=hash
'@ | Set-Content -LiteralPath 'root.cnf' -Encoding ascii
    @'
[req]
distinguished_name=dn
prompt=no
[dn]
CN=www.aizhs.top
[v3_leaf]
basicConstraints=critical,CA:FALSE
keyUsage=critical,digitalSignature,keyEncipherment
extendedKeyUsage=serverAuth
subjectAltName=DNS:www.aizhs.top,DNS:api.aizhs.top
subjectKeyIdentifier=hash
authorityKeyIdentifier=keyid,issuer
'@ | Set-Content -LiteralPath 'leaf.cnf' -Encoding ascii
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $pwBytes = New-Object byte[] 24
    $rng.GetBytes($pwBytes)
    $pw = [Convert]::ToBase64String($pwBytes)
    Set-Content -LiteralPath $passFile -Value $pw -Encoding ascii -NoNewline
    openssl req -x509 -newkey rsa:2048 -sha256 -days 3650 -nodes -keyout root.key.pem -out root.cert.pem -config root.cnf 2>$null
    openssl req -newkey rsa:2048 -sha256 -nodes -keyout leaf.key.pem -out leaf.csr.pem -config leaf.cnf 2>$null
    openssl x509 -req -in leaf.csr.pem -CA root.cert.pem -CAkey root.key.pem -CAcreateserial -out leaf.cert.pem -days 1825 -sha256 -extfile leaf.cnf -extensions v3_leaf 2>$null
    openssl pkcs12 -export -out local-edge.pfx -inkey leaf.key.pem -in leaf.cert.pem -certfile root.cert.pem -passout "file:local-edge.pfx.pass" 2>$null
  } finally { Pop-Location; $ErrorActionPreference = $prevEap }
  if (-not (Test-Path -LiteralPath $pfx)) { throw 'openssl 生成本机证书失败（未产出 local-edge.pfx）。' }
  # 重新签发时先清掉旧根证书（同名 CN），避免本机信任库里残留多张旧根。
  Get-ChildItem Cert:\LocalMachine\Root | Where-Object { $_.Subject -eq 'CN=IHUI Local Edge Root' } | Remove-Item -Force -ErrorAction SilentlyContinue
  certutil -addstore -f Root $rootCrt | Out-Null
  icacls $edgeDir /inheritance:r /grant:r 'SYSTEM:(OI)(CI)F' 'Administrators:(OI)(CI)F' | Out-Null
}

$ErrorActionPreference = 'Continue'
& $nssm stop $ServiceName 2>$null | Out-Null
& $nssm remove $ServiceName confirm 2>$null | Out-Null
& $nssm install $ServiceName $NodeExe $script
& $nssm set $ServiceName AppDirectory $here
& $nssm set $ServiceName AppStdout (Join-Path $edgeDir 'local-edge.log')
& $nssm set $ServiceName AppStderr (Join-Path $edgeDir 'local-edge.log.err')
& $nssm set $ServiceName AppExit Default Restart
& $nssm set $ServiceName AppRestartDelay 2000
& $nssm set $ServiceName AppStopMethodConsole 45000
& $nssm set $ServiceName Start SERVICE_AUTO_START
# 2026-12-24：主源本机边缘保持 HIGH 优先级，机器满负载/并发构建时仍优先响应 443 转发
& $nssm set $ServiceName AppPriority HIGH_PRIORITY_CLASS
# 2026-12-24：443 改由常驻转发器 IHUI-EDGE-FRONT 持有；本机加速器监听内部端口 1443（转发器主源）。
& $nssm set $ServiceName AppEnvironmentExtra "IHUI_LOCAL_EDGE_PORT=1443"
# 2026-12-21: 不再设置对 IHUI-WEB-ROUTER 的服务依赖。Windows 会在 router 重启时级联停掉
# 依赖服务,把 443 本机入口一起打死(健康门禁/缓存预热全 unknown);本机加速器自身会重试上游。
$ErrorActionPreference = 'Stop'

Remove-HostsBlock
$hostLines = @(Get-Content -LiteralPath $hosts -ErrorAction SilentlyContinue)
$hostLines += @('', '127.0.0.1 www.aizhs.top # IHUI-LOCAL-EDGE', '::1 www.aizhs.top # IHUI-LOCAL-EDGE', '127.0.0.1 api.aizhs.top # IHUI-LOCAL-EDGE', '::1 api.aizhs.top # IHUI-LOCAL-EDGE')
Write-HostsText (($hostLines -join "`r`n") + "`r`n")
# 2026-12-24：443 由 IHUI-EDGE-FRONT 常驻转发器持有（1443 主源 + 8443 备源），按统一脚本完成注册与切换。
$frontInstaller = Join-Path $here 'install-edge-front.ps1'
if (Test-Path -LiteralPath $frontInstaller) {
  & $frontInstaller -NodeExe $NodeExe -LocalEdgeService $ServiceName
} else {
  & $nssm start $ServiceName
  Start-Sleep -Seconds 2
}
try {
  $r = Invoke-WebRequest -Uri 'https://www.aizhs.top/api/health' -TimeoutSec 10 -UseBasicParsing
  Write-Host "IHUI 本机加速器已就绪：HTTP $($r.StatusCode)，$(($r.Content).Trim())"
} catch {
  throw "本机加速器启动后健康检查失败：$($_.Exception.Message)"
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
