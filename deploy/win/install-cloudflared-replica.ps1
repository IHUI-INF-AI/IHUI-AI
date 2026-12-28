# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# 隧道第二连接器（HA 副本，计划任务 IHUI-Cloudflared-B）安装 / 卸载脚本 —— 幂等，可重复运行
#
# 为什么需要它（2026-12-24）：
#   单个 cloudflared 进程的 4 条边缘连接会整组掉线（近 24h 日志 116 次断连突发，多次整隧道失联
#   1~13 分钟），期间 Cloudflare 对整站回 530 报错页。Cloudflare 官方高可用做法是同一隧道同时挂
#   多个连接器（各自独立进程、独立连接），边缘会把请求分给仍健康的连接器；一个进程或一种传输
#   出问题（主连接器走 http2 到美国 lax PoP 的 TCP 路径抖动/本机 TLS 握手超时），另一个扛住。
#
# 做法：
#   · 与主任务 IHUI-Cloudflared 共用同一份配置与凭据（C:\ProgramData\cloudflared\ihui-prod.yml）；
#   · 独立日志 cloudflared-b.log、独立 metrics 端口 127.0.0.1:20242（主连接器为 20241）；
#   · 协议默认 quic（主连接器 http2），传输层互补，单协议被限速/丢包时不至于一起倒；
#   · SYSTEM 开机启动、失败 3×1 分钟自动重启，与主任务同规格；看门脚本同时看 20241 与 20242。
#
# 用法（管理员 / SYSTEM PowerShell）：
#   pwsh -File deploy/win/install-cloudflared-replica.ps1
#   pwsh -File deploy/win/install-cloudflared-replica.ps1 -Uninstall
param(
  [string]$TaskName = 'IHUI-Cloudflared-B',
  [string]$CloudflaredExe = 'C:\ProgramData\cloudflared\cloudflared.exe',
  [string]$ConfigPath = 'C:\ProgramData\cloudflared\ihui-prod.yml',
  [string]$LogPath = 'C:\ProgramData\cloudflared\cloudflared-b.log',
  [string]$MetricsAddr = '127.0.0.1:20242',
  [ValidateSet('quic', 'http2')][string]$Protocol = 'quic',
  # 空 = 沿用配置(IPv4)；'6' = 走 IPv6 边缘（与 IPv4 主连接器/副本走不同公网路径，跨境 IPv4 抖动时仍可用）
  [ValidateSet('', '4', '6', 'auto')][string]$EdgeIpVersion = '',
  [int]$ReadyWaitSec = 45,
  [switch]$Uninstall
)

$ErrorActionPreference = 'Stop'

if ($Uninstall) {
  & schtasks.exe /End /TN $TaskName 2>$null | Out-Null
  Start-Sleep -Seconds 2
  $out = & schtasks.exe /Delete /TN $TaskName /F 2>&1
  $out | ForEach-Object { Write-Output ([string]$_) }
  Write-Output ("UNINSTALL_RC=" + $LASTEXITCODE)
  exit $LASTEXITCODE
}

foreach ($p in @($CloudflaredExe, $ConfigPath)) {
  if (-not (Test-Path -LiteralPath $p)) { throw "缺少必要文件: $p" }
}
if ($MetricsAddr -notmatch '^127\.0\.0\.1:\d+$') { throw "MetricsAddr 必须是 127.0.0.1:<端口>: $MetricsAddr" }

$arguments = '--no-autoupdate --config "' + $ConfigPath + '" --logfile "' + $LogPath + '" --metrics ' + $MetricsAddr + ' --protocol ' + $Protocol
if ($EdgeIpVersion) { $arguments += ' --edge-ip-version ' + $EdgeIpVersion }
$arguments += ' tunnel run'

$xml = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Author>服务器\Administrator</Author>
    <Description>IHUI 隧道第二连接器（HA 副本，协议 $Protocol）：与主任务 IHUI-Cloudflared 共用同一隧道与配置，独立日志与 metrics 端口，防止单个 cloudflared 连接组整组掉线导致整站 530。</Description>
    <URI>\$TaskName</URI>
  </RegistrationInfo>
  <Principals>
    <Principal id="Author">
      <UserId>S-1-5-18</UserId>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <ExecutionTimeLimit>PT0S</ExecutionTimeLimit>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <RestartOnFailure>
      <Count>3</Count>
      <Interval>PT1M</Interval>
    </RestartOnFailure>
    <StartWhenAvailable>true</StartWhenAvailable>
    <IdleSettings>
      <Duration>PT10M</Duration>
      <WaitTimeout>PT1H</WaitTimeout>
      <StopOnIdleEnd>true</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
  </Settings>
  <Triggers>
    <BootTrigger>
      <Enabled>true</Enabled>
    </BootTrigger>
  </Triggers>
  <Actions Context="Author">
    <Exec>
      <Command>$([System.Security.SecurityElement]::Escape($CloudflaredExe))</Command>
      <Arguments>$([System.Security.SecurityElement]::Escape($arguments))</Arguments>
    </Exec>
  </Actions>
</Task>
"@

$tmp = Join-Path $env:TEMP ('ihui-cf-replica-' + [guid]::NewGuid().ToString('N') + '.xml')
[IO.File]::WriteAllText($tmp, $xml, [Text.Encoding]::Unicode)
Write-Output ("安装任务 " + $TaskName + "（协议 " + $Protocol + "，边缘IP版本 " + $(if ($EdgeIpVersion) { $EdgeIpVersion } else { '沿用配置' }) + "，metrics " + $MetricsAddr + "，日志 " + $LogPath + "）")
& schtasks.exe /End /TN $TaskName 2>$null | Out-Null
Start-Sleep -Seconds 2
$createOut = & schtasks.exe /Create /TN $TaskName /XML $tmp /F 2>&1
Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
$createOut | ForEach-Object { Write-Output ([string]$_) }
if ($LASTEXITCODE -ne 0) {
  Write-Output ("CREATE_RC=" + $LASTEXITCODE)
  exit $LASTEXITCODE
}
& schtasks.exe /Run /TN $TaskName 2>&1 | ForEach-Object { Write-Output ([string]$_) }

$readyUrl = 'http://' + $MetricsAddr + '/ready'
$ready = '000'
$deadline = (Get-Date).AddSeconds($ReadyWaitSec)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 3
  $c = & 'C:\Windows\System32\curl.exe' -s -m 2 -o NUL -w '%{http_code}' $readyUrl 2>$null
  $t = ([string]$c).Trim()
  if ($t -eq '200') { $ready = '200'; break }
  if ($t) { $ready = $t }
}
Write-Output ("REPLICA_READY=" + $ready + " (" + $readyUrl + ")")
if ($ready -eq '200') {
  Write-Output 'RESULT=OK'
  exit 0
}
Write-Output 'RESULT=NOT_READY'
exit 1
