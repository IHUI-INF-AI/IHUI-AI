# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 公网直连边缘安装器：把 fast.aizhs.top:8443 收敛到同机生产 Web 路由 127.0.0.1:8801。
# 只用于生产源站机；证书由 renew-public-edge.ps1 通过 Let's Encrypt DNS-01 免费签发。
# 服务由 NSSM 注册为 IHUI-PUBLIC-EDGE，随开机自启并自动重启。
param(
  [string]$ServiceName = 'IHUI-PUBLIC-EDGE',
  [string]$Domain = 'fast.aizhs.top',
  [int]$Port = 8443,
  [string]$ListenV4 = '',
  [string]$ListenV6 = '',
  [string]$UpstreamService = 'IHUI-WEB-ROUTER',
  [int]$UpstreamPort = 8801,
  [string]$NodeExe = '',
  [string]$CertDir = ''
)

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
. (Join-Path (Split-Path -Parent (Split-Path -Parent $here)) 'scripts\lib\nssm-path.ps1')
$script = Join-Path $here 'ihui-local-edge.mjs'
$nssm = Get-IhuiNssmExePath

function Assert-Admin {
  $id = [Security.Principal.WindowsIdentity]::GetCurrent()
  $p = New-Object Security.Principal.WindowsPrincipal($id)
  if (-not $p.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw '需要管理员权限运行。'
  }
}

function Resolve-Node {
  if ($NodeExe -and (Test-Path -LiteralPath $NodeExe)) { return $NodeExe }
  $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $fallback = 'D:\DevEnv\runtimes\node\node.exe'
  if (Test-Path -LiteralPath $fallback) { return $fallback }
  throw '找不到 node.exe；请用 -NodeExe 指定。'
}

function Resolve-ListenV4 {
  if ($ListenV4) { return $ListenV4 }
  $addresses = [System.Net.Dns]::GetHostAddresses([System.Net.Dns]::GetHostName()) |
    Where-Object { $_.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and $_.IPAddressToString -notlike '127.*' }
  $first = $addresses | Select-Object -First 1
  if (-not $first) { throw '找不到可用的内网 IPv4 地址；请用 -ListenV4 指定。' }
  return $first.IPAddressToString
}

function Ensure-H3Firewall {
  # Windows 防火墙弹窗点“取消”会留下 caddy.exe 入站阻止规则（仅 Public 档）；
  # 网络从专用切到公用后该规则优先于显式放行，公网 HTTP/3(UDP 8444) 会静默超时，这里幂等清理并确保放行规则存在。
  Get-NetFirewallRule -Direction Inbound -Action Block -ErrorAction SilentlyContinue |
    Where-Object { $_.DisplayName -eq 'caddy' } |
    ForEach-Object {
      $app = $_ | Get-NetFirewallApplicationFilter -ErrorAction SilentlyContinue
      if ($app -and $app.Program -match '(?i)\\caddy\.exe$') {
        Remove-NetFirewallRule -Name $_.Name -ErrorAction Stop
      }
    }
  $udpRule = Get-NetFirewallRule -DisplayName 'IHUI-ALLOW-PUBLIC-EDGE-8444-H3' -ErrorAction SilentlyContinue
  if (-not $udpRule) {
    New-NetFirewallRule -DisplayName 'IHUI-ALLOW-PUBLIC-EDGE-8444-H3' -Direction Inbound -Action Allow -Protocol UDP -LocalPort 8444 -Profile Any -ErrorAction Stop | Out-Null
  } else {
    Set-NetFirewallRule -Name $udpRule.Name -Enabled True -Action Allow -Profile Any -ErrorAction Stop
  }
}
Assert-Admin
Ensure-H3Firewall
if (-not (Test-Path -LiteralPath $script)) { throw "缺少 $script" }
if (-not (Test-Path -LiteralPath $nssm)) { throw "缺少 NSSM：$nssm" }
$NodeExe = Resolve-Node
$ListenV4 = Resolve-ListenV4
if (-not $CertDir) { $CertDir = Join-Path $here 'public-edge\lego\certificates' }
$cert = Join-Path $CertDir "$Domain.crt"
$key = Join-Path $CertDir "$Domain.key"
if (-not (Test-Path -LiteralPath $cert) -or -not (Test-Path -LiteralPath $key)) {
  throw "缺少 $Domain 证书：$cert；请先运行 renew-public-edge.ps1 -Issue"
}

# 公网 IPv4/IPv6 均通告 HTTP/3：IPv6 直达本机 Caddy UDP 8444；IPv4 经光猫 UDP 8443 转发到本机 8444，通告同端口 8443。
# 同时保留光猫 8444/UDP 直连规则兼容旧 Alt-Svc 缓存，两个入口都能命中同一 Caddy QUIC 监听。
$envs = @(
  "IHUI_LOCAL_EDGE_HOST_V4=$ListenV4",
  "IHUI_LOCAL_EDGE_HOST_V6=$($(if ($ListenV6) { $ListenV6 } else { 'off' }))",
  "IHUI_LOCAL_EDGE_PORT=$Port",
  "IHUI_LOCAL_EDGE_HOST=$Domain",
  "IHUI_LOCAL_EDGE_CERT_PEM=$cert",
  "IHUI_LOCAL_EDGE_KEY_PEM=$key",
  "IHUI_LOCAL_EDGE_UPSTREAM_PORT=$UpstreamPort",
  'IHUI_LOCAL_EDGE_H2=1',
  'IHUI_LOCAL_EDGE_ALT_SVC=h3=":8444"; ma=604800; persist=1',
  'IHUI_LOCAL_EDGE_ALT_SVC_V4=h3=":8444"; ma=604800; persist=1',
  'IHUI_LOCAL_EDGE_INTERNAL_PORT=8445',
  'UV_THREADPOOL_SIZE=16'
)

& $nssm stop $ServiceName 2>$null | Out-Null
& $nssm remove $ServiceName confirm 2>$null | Out-Null
& $nssm install $ServiceName $NodeExe $script
& $nssm set $ServiceName AppDirectory $here
& $nssm set $ServiceName AppStdout (Join-Path $here 'public-edge\public-edge.log')
& $nssm set $ServiceName AppStderr (Join-Path $here 'public-edge\public-edge.err')
& $nssm set $ServiceName AppExit Default Restart
& $nssm set $ServiceName AppRestartDelay 2000
& $nssm set $ServiceName AppStopMethodConsole 45000
& $nssm set $ServiceName Start SERVICE_AUTO_START
# 2026-12-24：备源公网边缘保持 HIGH 优先级，主源重启切入备源期间不被构建任务拖慢
& $nssm set $ServiceName AppPriority HIGH_PRIORITY_CLASS
& $nssm set $ServiceName AppEnvironmentExtra @envs
if ($UpstreamService) { sc.exe config $ServiceName depend= $UpstreamService | Out-Null }
New-Item -ItemType Directory -Force -Path (Join-Path $here 'public-edge') | Out-Null

& $nssm start $ServiceName
Start-Sleep -Seconds 3
$probe = "https://${Domain}:${Port}/api/health"
$r = curl.exe -sS --max-time 15 --resolve "${Domain}:${Port}:${ListenV4}" $probe 2>&1
if ($LASTEXITCODE -ne 0 -or $r -notmatch '"status"\s*:\s*"ok"') {
  throw "公网边缘健康检查失败：$r"
}
Write-Host "公网直连边缘已就绪：$probe"
Write-Host "监听 $ListenV4`:$Port -> 127.0.0.1:$UpstreamPort；证书 $cert"
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
