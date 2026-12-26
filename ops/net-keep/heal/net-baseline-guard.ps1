# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'SilentlyContinue'
$base = 'C:\ProgramData\ihui-net-heal'
$log = Join-Path $base 'net-baseline.log'
$stateFile = Join-Path $base 'baseline-state.json'
$warpCli = 'C:\Program Files\Cloudflare\Cloudflare WARP\warp-cli.exe'
$pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
if (-not (Test-Path -LiteralPath $pwsh)) { $pwsh = 'C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe' }
$script:fixed = New-Object System.Collections.Generic.List[string]
function Log($m){ Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "] " + $m) -Encoding UTF8 }
function Note-Fix($m){ Log $m; $script:fixed.Add($m) }
# 单实例锁：防止两个自愈实例同时重建（会互相删改、越修越乱）
$mut = New-Object System.Threading.Mutex($false, 'Global\IhuiNetBaselineGuard')
$got = $false
try { $got = $mut.WaitOne(3000) } catch { $got = $true }
if (-not $got) { Log '另一实例正在运行，本次跳过'; exit 0 }

function Get-WarpStateText { try { return ((& $warpCli status 2>&1 | Out-String) -replace "`r?`n",' ').Trim() } catch { return '' } }
function Test-WarpConnected {
  if (-not (Test-Path -LiteralPath $warpCli)) { return $false }
  $s = Get-WarpStateText
  return ($s -match 'Status update: Connected' -and $s -notmatch 'Connecting')
}
function Test-HealBusy {
  # warp-heal 正在测速/换点（持有 warp-heal.lock，15 分钟内）→ 让路，不要同时重置/重连 WARP
  $lk = 'C:\ProgramData\ihui-net-proxy\warp-heal.lock'
  if (Test-Path -LiteralPath $lk) {
    if (((Get-Date) - (Get-Item -LiteralPath $lk).LastWriteTime).TotalMinutes -lt 15) { return $true }
  }
  return $false
}
function Repair-Warp {
  if (-not (Test-Path -LiteralPath $warpCli)) { return $false }
  if (Test-WarpConnected) { return $true }
  Log ('WARP 未就绪，开始自愈。当前状态: ' + (Get-WarpStateText))
  try { & $warpCli --accept-tos disconnect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 2
  try { & $warpCli --accept-tos connect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 8
  if (Test-WarpConnected) { Note-Fix 'WARP 重连成功'; return $true }
  Log 'WARP 重连未成功，尝试重启 CloudflareWARP 服务'
  try { Restart-Service -Name CloudflareWARP -Force -ErrorAction Stop; Log 'CloudflareWARP 服务已重启' } catch { Log ('重启 CloudflareWARP 服务失败: ' + $_.Exception.Message) }
  Start-Sleep -Seconds 8
  try { & $warpCli --accept-tos connect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 10
  if (Test-WarpConnected) { Note-Fix 'WARP 服务重启后连接成功'; return $true }
  try { & $warpCli --accept-tos disconnect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 2
  Note-Fix ('WARP 自愈未成功，已断开 WARP 走直连兜底。状态: ' + (Get-WarpStateText))
  return $false
}

# ---------- 1) 计划任务三件套（缺谁补谁） ----------
$pr = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
function Ensure-Task($name, $scriptFile, $kind) {
  $t = Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
  if ($t) { return }
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $base $scriptFile) + '"')
  if ($kind -eq 'boot') {
    $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 25)
    $trg = New-ScheduledTaskTrigger -AtStartup; $trg.Delay = 'PT15S'
    $trgList = @($trg)
  } elseif ($kind -eq 'guard') {
    $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
    $trg = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5)
    $trg2 = New-ScheduledTaskTrigger -AtLogOn
    $trgList = @($trg, $trg2)
  } else {
    $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
    $trg = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(2) -RepetitionInterval (New-TimeSpan -Minutes 30)
    $trg2 = New-ScheduledTaskTrigger -AtStartup; $trg2.Delay = 'PT45S'
    $trgList = @($trg, $trg2)
  }
  Register-ScheduledTask -TaskName $name -Action $act -Trigger $trgList -Principal $pr -Settings $set -Force | Out-Null
  Note-Fix ('计划任务缺失已重建: ' + $name)
}
Ensure-Task 'NetKeep-BootHeal' 'net-boot-heal.ps1' 'boot'
Ensure-Task 'NetKeep-Guard' 'net-guard.ps1' 'guard'
Ensure-Task 'NetKeep-Baseline' 'net-baseline-guard.ps1' 'baseline'

# ---------- 2) 网卡 / DNS ----------
$nic = Get-NetAdapter | Where-Object { $_.InterfaceDescription -match 'I225' } | Select-Object -First 1
if ($nic) {
  if ($nic.Status -ne 'Up') { Note-Fix ('网卡状态异常(' + $nic.Status + ')，重启网卡'); Restart-NetAdapter -Name $nic.Name -Confirm:$false }
  $dv = (Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceName -match 'I225' } | Select-Object -First 1).DriverVersion
  if ($dv -and $dv -notlike '1.1.4.43*') { Log ('警告: 网卡驱动版本与基线不符: ' + $dv + '（基线 1.1.4.43）') }
  $sd = Get-NetAdapterAdvancedProperty -Name $nic.Name -RegistryKeyword '*SpeedDuplex'
  if ($sd -and ([string]$sd.RegistryValue) -ne '6') { Set-NetAdapterAdvancedProperty -Name $nic.Name -RegistryKeyword '*SpeedDuplex' -RegistryValue 6 -NoRestart; Note-Fix '网卡速率双工被改动，已恢复 1.0Gbps 全双工' }
  $ss = Get-NetAdapterAdvancedProperty -Name $nic.Name -RegistryKeyword '*SelectiveSuspend'
  if ($ss -and ([string]$ss.RegistryValue) -ne '0') { Set-NetAdapterAdvancedProperty -Name $nic.Name -RegistryKeyword '*SelectiveSuspend' -RegistryValue 0 -NoRestart; Note-Fix '网卡选择性暂停被打开，已恢复禁用' }
  try {
    $pms = Get-CimInstance -Namespace root/wmi -ClassName MSPower_DeviceEnable -ErrorAction Stop | Where-Object { $_.InstanceName -match 'e2f' }
    foreach ($x in $pms) { if ($x.Enable -eq $true) { Set-CimInstance -InputObject $x -Property @{ Enable = $false } -ErrorAction Stop; Note-Fix '网卡“允许计算机关闭此设备”被打开，已恢复禁用' } }
  } catch {}
  $d4 = (Get-DnsClientServerAddress -InterfaceAlias $nic.Name -AddressFamily IPv4).ServerAddresses
  if (($d4 -join ',') -ne '223.5.5.5,223.6.6.6,119.29.29.29') { Set-DnsClientServerAddress -InterfaceAlias $nic.Name -ServerAddresses @('223.5.5.5','223.6.6.6','119.29.29.29'); Note-Fix ('网卡 IPv4 DNS 被改动，已恢复（原值: ' + ($d4 -join ',') + '）') }
  $d6 = (Get-DnsClientServerAddress -InterfaceAlias $nic.Name -AddressFamily IPv6).ServerAddresses
  if (($d6 -join ',') -ne '2400:3200::1,2400:3200:baba::1') { Set-DnsClientServerAddress -InterfaceAlias $nic.Name -ServerAddresses @('2400:3200::1','2400:3200:baba::1'); Note-Fix '网卡 IPv6 DNS 被改动，已恢复' }
}

# ---------- 3) WARP 服务 / 模式 / 排除表 ----------
$svc = Get-Service -Name CloudflareWARP -ErrorAction SilentlyContinue
if (-not $svc) { Log '严重: CloudflareWARP 服务不存在（需重装 WARP）' }
else {
  if ($svc.StartType -ne 'Automatic') { Set-Service -Name CloudflareWARP -StartupType Automatic; Note-Fix 'WARP 服务启动类型被改，已恢复自动' }
  if ($svc.Status -ne 'Running') { Start-Service -Name CloudflareWARP; Start-Sleep -Seconds 3; Note-Fix 'WARP 服务未运行，已启动' }
  & sc.exe failure CloudflareWARP reset= 900 actions= restart/5000/restart/15000/restart/30000/restart/60000/restart/120000 | Out-Null
  $setTxt = (& $warpCli settings list 2>&1 | Out-String)
  if ($setTxt -notmatch 'TunnelOnly') { & $warpCli mode tunnel_only | Out-Null; Start-Sleep -Seconds 2; Note-Fix 'WARP 模式被改，已恢复 TunnelOnly（DNS 走国内、国外流量走 WARP）' }
  # 排除表核对：以 WARP 配置文件 settings.json 为准（断开时 tunnel dump 为空，不能据此判断）
  $setFile = 'C:\ProgramData\Cloudflare\settings.json'
  $haveSet = New-Object 'System.Collections.Generic.HashSet[string]'
  try { $js = Get-Content -LiteralPath $setFile -Raw -Encoding UTF8 | ConvertFrom-Json; foreach ($e in $js.excluded_ips) { [void]$haveSet.Add([string]$e[0]) } } catch {}
  if ($haveSet.Count -eq 0 -and (Test-WarpConnected)) {
    $dump = (& $warpCli tunnel dump 2>&1 | Out-String)
    foreach ($m in [regex]::Matches($dump, '(?m)^\s*(\d+\.\d+\.\d+\.\d+/\d+|[0-9a-fA-F:]+/\d+)\s*$')) { [void]$haveSet.Add($m.Groups[1].Value) }
  }
  $hasCf = $haveSet.Contains('198.41.192.0/24') -and $haveSet.Contains('2606:4700:a8::/48')
  $xpList = @(Get-Content (Join-Path $base 'baseline\warp-exclude.txt') | ForEach-Object { $_.Trim() } | Where-Object { $_ })
  $xpMissing = @($xpList | Where-Object { -not $haveSet.Contains($_) }).Count
  $healBusy = Test-HealBusy
  if ((-not $hasCf -or $xpMissing -gt 0) -and -not $healBusy) {
    Log ('WARP 排除表异常(缺失=' + $xpMissing + ' 条, CF段=' + $hasCf + ')，按基线重建')
    & $warpCli disconnect 2>&1 | Out-Null; Start-Sleep -Seconds 2
    & $warpCli tunnel ip reset 2>&1 | Out-Null; Start-Sleep -Seconds 2
    $list = Get-Content (Join-Path $base 'baseline\warp-exclude.txt')
    $okc = 0
    foreach ($r in $list) { $o = (& $warpCli tunnel ip add-range $r 2>&1 | Out-String); if ($o -match 'Success') { $okc++ } }
    Note-Fix ('WARP 排除表已按基线重建: ' + $okc + '/' + $list.Count + ' 条')
    Start-Sleep -Seconds 1
  }
  if ($healBusy -and ((-not $hasCf) -or ($xpMissing -gt 0))) { Log 'WARP 排除表异常，但 warp-heal 正在测速/换点（持有自愈锁），本轮暂不重建' }
  if (-not (Test-WarpConnected)) {
    if ($healBusy) { Log 'WARP 未连接，但 warp-heal 正在测速/换点（持有自愈锁），本轮跳过 WARP 自愈' }
    else { Repair-Warp | Out-Null }
  }
}

# ---------- 4) NRPT：被墙域名走 1.1.1.1 解析 ----------
$regPath = 'SYSTEM\CurrentControlSet\Services\Dnscache\Parameters\DnsPolicyConfig'
$regFull = 'HKLM\SYSTEM\CurrentControlSet\Services\Dnscache\Parameters\DnsPolicyConfig'
function Get-IhuiNrptStat {
  $r = [Microsoft.Win32.Registry]::LocalMachine.OpenSubKey($regPath, $false)
  $c = 0; $b = 0
  if ($r) { foreach ($n in $r.GetSubKeyNames()) { $k = $r.OpenSubKey($n, $false); if ($k.GetValue('Comment') -eq 'IHUI-CFDNS') { $c++; if ($k.GetValueKind('Name') -ne [Microsoft.Win32.RegistryValueKind]::MultiString) { $b++ } }; $k.Close() }; $r.Close() }
  return @{ count = $c; bad = $b }
}
$stN = Get-IhuiNrptStat
$cnt = $stN.count
if (($cnt -lt 4300) -or ($stN.bad -gt 0)) {
  Log ('NRPT 异常: count=' + $cnt + ' badType=' + $stN.bad + '，按基线整表重建')
  $regFile = Join-Path $base 'baseline\rpt-baseline.reg'
  & reg.exe delete $regFull /f 2>&1 | Out-Null
  & reg.exe import $regFile 2>&1 | Out-Null
  $stN = Get-IhuiNrptStat
  $cnt = $stN.count
  Note-Fix ('NRPT 规则已按基线重建: ' + $cnt + ' 条（坏类型 ' + $stN.bad + '）')
  try {
    Add-DnsClientNrptRule -Namespace '.ihui-baseline-reload.invalid' -NameServers '1.1.1.1' -Comment 'IHUI-TEMP' -ErrorAction SilentlyContinue | Out-Null
    $rr = @(Get-DnsClientNrptRule -ErrorAction SilentlyContinue | Where-Object { $_.Comment -eq 'IHUI-TEMP' })
    foreach ($x in $rr) { Remove-DnsClientNrptRule -Name $x.Name -Force -ErrorAction SilentlyContinue }
  } catch {}
  & ipconfig.exe /flushdns | Out-Null
}
# ---------- 5) 心跳 ----------
$summary = @{ time = (Get-Date).ToString('o'); warpConnected = (Test-WarpConnected); nrpt = $cnt; fixed = @($script:fixed) }
try { ($summary | ConvertTo-Json -Depth 3) | Set-Content -LiteralPath $stateFile -Encoding UTF8 } catch {}
if ($script:fixed.Count -gt 0) { Log ('本轮自愈完成: ' + ($script:fixed -join ' | ')) } else { Log '基线自检通过，无需修复' }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
