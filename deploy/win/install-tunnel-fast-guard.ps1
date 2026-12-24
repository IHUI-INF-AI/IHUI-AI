# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 隧道快速看门常驻任务（IHUI-Tunnel-FastGuard）安装 / 卸载脚本 —— 幂等，可重复运行
# 作用：以 SYSTEM 开机启动并常驻运行 deploy/win/tunnel-fast-guard.ps1（每 10 秒直读四个连接器
# 的 metrics /ready，连续 30 秒异常即重启对应计划任务；同时经 127.0.0.1:443 探入口转发器端到端
# 健康，连续异常且主/备源任一健康时重启 IHUI-EDGE-FRONT 服务），把故障恢复时间压到约半分钟；
# 同时守护 Web(8801)/API(8802) 路由、AI 服务(8803)与 Web/API 蓝绿活跃色，任务每 2 分钟重复触发（防重入）实现看门自身异常退出后的自动拉起。
# 用法：
#   pwsh -File deploy/win/install-tunnel-fast-guard.ps1
#   pwsh -File deploy/win/install-tunnel-fast-guard.ps1 -Uninstall
param(
  [string]$TaskName = 'IHUI-Tunnel-FastGuard',
  [string]$ScriptPath = (Join-Path $PSScriptRoot 'tunnel-fast-guard.ps1'),
  [string]$PwshPath = 'C:\Program Files\PowerShell\7\pwsh.exe',
  [int]$IntervalSec = 10,
  [int]$FailThreshold = 3,
  [int]$CooldownSec = 180,
  [int]$ReadyWaitSec = 12,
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

foreach ($p in @($ScriptPath, $PwshPath)) {
  if (-not (Test-Path -LiteralPath $p)) { throw "缺少必要文件: $p" }
}

$arguments = '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $ScriptPath + '" -IntervalSec ' + $IntervalSec + ' -FailThreshold ' + $FailThreshold + ' -CooldownSec ' + $CooldownSec
$xml = @"
<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <Author>服务器\Administrator</Author>
    <Description>IHUI 隧道与入口快速看门常驻任务：每 10 秒直读四个 cloudflared 连接器 metrics /ready，连续异常约 30 秒即重启对应任务；并经 443 入口探健康，按主/备源探针分辨重启 IHUI-EDGE-FRONT 或假死的 IHUI-LOCAL-EDGE；同时探测 Web(8801)/API(8802) 路由 /__bg/status、AI 服务(8803，IHUI-AI-SERVICE) /health 以及 Web/API 蓝绿活跃色端口健康，僵死时自动重启对应服务（双色皆挂时连续拉起活跃色与备色），并把 cloudflared、看门自身与核心在线服务进程提升为 High 优先级；任务每 2 分钟重复触发并 IgnoreNew 防重入，看门异常退出后可在 2 分钟内自动恢复。</Description>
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
      <StopOnIdleEnd>false</StopOnIdleEnd>
      <RestartOnIdle>false</RestartOnIdle>
    </IdleSettings>
  </Settings>
  <Triggers>
    <BootTrigger>
      <Enabled>true</Enabled>
      <Repetition>
        <Interval>PT2M</Interval>
        <StopAtDurationEnd>false</StopAtDurationEnd>
      </Repetition>
    </BootTrigger>
  </Triggers>
  <Actions Context="Author">
    <Exec>
      <Command>$([System.Security.SecurityElement]::Escape($PwshPath))</Command>
      <Arguments>$([System.Security.SecurityElement]::Escape($arguments))</Arguments>
    </Exec>
  </Actions>
</Task>
"@

$tmp = Join-Path $env:TEMP ('ihui-fast-guard-' + [guid]::NewGuid().ToString('N') + '.xml')
[IO.File]::WriteAllText($tmp, $xml, [Text.Encoding]::Unicode)
Write-Output ("安装常驻任务 " + $TaskName + "（每 " + $IntervalSec + "s 探测，连续 " + $FailThreshold + " 次异常重启，冷却 " + $CooldownSec + "s）")
& schtasks.exe /End /TN $TaskName 2>$null | Out-Null
Start-Sleep -Seconds 2
$createOut = & schtasks.exe /Create /TN $TaskName /XML $tmp /F 2>&1
Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
$createOut | ForEach-Object { Write-Output ([string]$_) }
if ($LASTEXITCODE -ne 0) {
  Write-Output ("CREATE_RC=" + $LASTEXITCODE)
  exit $LASTEXITCODE
}
$logPath = 'C:\DevEnv\ihui-prod\logs\tunnel-fast-guard.log'
$prevLines = if (Test-Path -LiteralPath $logPath) { @(Get-Content -LiteralPath $logPath -ErrorAction SilentlyContinue).Count } else { 0 }
& schtasks.exe /Run /TN $TaskName 2>&1 | ForEach-Object { Write-Output ([string]$_) }

$alive = $false
$deadline = (Get-Date).AddSeconds($ReadyWaitSec)
while ((Get-Date) -lt $deadline) {
  Start-Sleep -Seconds 2
  if (Test-Path -LiteralPath $logPath) {
    $all = @(Get-Content -LiteralPath $logPath -ErrorAction SilentlyContinue)
    if ($all.Count -gt $prevLines) {
      $fresh = @($all | Select-Object -Skip $prevLines) -join "`n"
      if ($fresh -match 'fast-guard started') { $alive = $true; break }
    }
  }
}
Write-Output ("FASTGUARD_STARTED=" + $(if ($alive) { '1' } else { '0' }))
if ($alive) {
  Write-Output 'RESULT=OK'
  exit 0
}
Write-Output 'RESULT=NOT_STARTED'
exit 1
