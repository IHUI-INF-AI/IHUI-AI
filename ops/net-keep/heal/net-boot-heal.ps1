# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

param([switch]$Once)
$ErrorActionPreference = 'SilentlyContinue'
$logDir = 'C:\ProgramData\ihui-net-heal'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'net-boot-heal.log'
$stateFile = Join-Path $logDir 'guard-state.json'
$warpCli = 'C:\Program Files\Cloudflare\Cloudflare WARP\warp-cli.exe'
function Get-WarpStateText {
  try { return ((& $warpCli status 2>&1 | Out-String) -replace "`r?`n",' ').Trim() } catch { return '' }
}
function Test-WarpConnected {
  if (-not (Test-Path -LiteralPath $warpCli)) { return $false }
  $s = Get-WarpStateText
  return ($s -match 'Status update: Connected' -and $s -notmatch 'Connecting')
}
function Test-HealBusy {
  # warp-heal 正在测速/换点（持有 warp-heal.lock，15 分钟内）→ 让路，不要同时重启服务/断开 WARP
  $lk = 'C:\ProgramData\ihui-net-proxy\warp-heal.lock'
  if (Test-Path -LiteralPath $lk) {
    if (((Get-Date) - (Get-Item -LiteralPath $lk).LastWriteTime).TotalMinutes -lt 15) { return $true }
  }
  return $false
}
function Repair-Warp {
  # 目标：要么把 WARP 连上（国外可用），要么彻底断开 WARP（保证国内直连一定能上网，避免 WARP 卡死堵死整机网络）
  if (-not (Test-Path -LiteralPath $warpCli)) { return $false }
  if (Test-WarpConnected) { return $true }
  Log ('WARP 未就绪，开始自愈。当前状态: ' + (Get-WarpStateText))
  try { & $warpCli --accept-tos disconnect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 2
  try { & $warpCli --accept-tos connect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 8
  if (Test-WarpConnected) { Log 'WARP 重连成功'; return $true }
  Log 'WARP 重连未成功，尝试重启 CloudflareWARP 服务'
  try { Restart-Service -Name CloudflareWARP -Force -ErrorAction Stop; Log 'CloudflareWARP 服务已重启' } catch { Log ('重启 CloudflareWARP 服务失败: ' + $_.Exception.Message) }
  Start-Sleep -Seconds 8
  try { & $warpCli --accept-tos connect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 10
  if (Test-WarpConnected) { Log 'WARP 服务重启后连接成功'; return $true }
  try { & $warpCli --accept-tos disconnect 2>&1 | Out-Null } catch {}
  Start-Sleep -Seconds 2
  Log ('WARP 自愈未成功，已断开 WARP 走直连兜底。状态: ' + (Get-WarpStateText))
  return $false
}
function Log($m){ Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "] " + $m) -Encoding UTF8 }

function Read-State {
  $st = @{ consecutiveFail = 0; lastReset = $null }
  if (Test-Path -LiteralPath $stateFile) {
    try { $j = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json; $st.consecutiveFail = [int]$j.consecutiveFail; $st.lastReset = $j.lastReset } catch {}
  }
  return $st
}
function Write-State($st){ try { ($st | ConvertTo-Json) | Set-Content -LiteralPath $stateFile -Encoding UTF8 } catch {} }

function Test-Online {
  try {
    $ips = [System.Net.Dns]::GetHostAddresses('www.baidu.com')
    if (-not $ips -or $ips.Count -eq 0) { return $false }
  } catch { return $false }
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $ar = $c.BeginConnect('223.5.5.5', 53, $null, $null)
    $ok = $ar.AsyncWaitHandle.WaitOne(1500)
    if ($ok -and $c.Connected) { $c.EndConnect($ar); $c.Close(); return $true }
    $c.Close(); return $false
  } catch { return $false }
}

if ($Once) { $r = Test-Online; Log ("手动检测: 连通=" + $r + " warp连通=" + (Test-WarpConnected)); Repair-Warp | Out-Null; Log ("修复后: 连通=" + (Test-Online) + " warp连通=" + (Test-WarpConnected)); exit 0 }

$deadline = (Get-Date).AddMinutes(15)
$failCount = 0
$resetCount = 0
$maxReset = 3
$lastWarpTry = [datetime]::MinValue
Log '开机网络自愈守护启动，观察 15 分钟'
# 开机阶段：给 WARP 服务最多 30 秒自行连上（开机会自动连接），连不上再出手自愈
for ($i = 0; $i -lt 6 -and -not (Test-WarpConnected); $i++) { Start-Sleep -Seconds 5 }
if (-not (Test-WarpConnected) -and -not (Test-HealBusy)) { Repair-Warp | Out-Null; $lastWarpTry = Get-Date }
while ((Get-Date) -lt $deadline) {
  if (Test-Online) {
    if ($failCount -gt 0) { Log ("连接恢复（此前连续失败 " + $failCount + " 次）") }
    $failCount = 0
    if (-not (Test-WarpConnected) -and ((Get-Date) - $lastWarpTry).TotalSeconds -ge 60 -and -not (Test-HealBusy)) { Repair-Warp | Out-Null; $lastWarpTry = Get-Date }
  } else {
    $failCount++
    Log ("连通性检测失败（连续第 " + $failCount + " 次）")
    if ($failCount -eq 1 -or $failCount -eq 2) {
      # 可能是 WARP 卡在连接中堵住网络：先处理 WARP，再复测；warp-heal 正在换点时让路，别抢着重启服务/断开
      if (Test-HealBusy) {
        Log '断网但 warp-heal 正在测速/换点（持有自愈锁），本轮跳过 WARP 自愈'
        Start-Sleep -Seconds 10
        continue
      }
      Repair-Warp | Out-Null; $lastWarpTry = Get-Date
      Start-Sleep -Seconds 3
      if (Test-Online) { Log '处理 WARP 后网络恢复'; $failCount = 0; Start-Sleep -Seconds 10; continue }
      Start-Sleep -Seconds 7
      continue
    }
    if ($failCount -ge 3) {
      $st = Read-State
      $last = $null
      if ($st.lastReset) { try { $last = [datetime]$st.lastReset } catch {} }
      if ($last -and ((Get-Date) - $last).TotalMinutes -lt 20) {
        Log '距上次重启网卡不足 20 分钟（巡检守护可能刚处理过），本次不重复操作'
      } elseif ($resetCount -ge $maxReset) {
        Log ("本次开机重启网卡已达上限 " + $maxReset + " 次，停止自动重启，仅记录")
      } else {
        $nic = Get-NetAdapter | Where-Object { $_.InterfaceDescription -match 'I225' } | Select-Object -First 1
        $name = if ($nic) { $nic.Name } else { '以太网' }
        Log ("连续 3 次失败，重启网卡自愈: " + $name)
        try { Restart-NetAdapter -Name $name -Confirm:$false -ErrorAction Stop; Log 'Restart-NetAdapter 完成' }
        catch {
          try { & netsh.exe interface set interface name="$name" admin=disable; Start-Sleep -Seconds 3; & netsh.exe interface set interface name="$name" admin=enable; Log 'netsh 启停网卡完成' } catch { Log ("网卡重启失败: " + $_.Exception.Message) }
        }
        & ipconfig.exe /flushdns | Out-Null
        $resetCount++
        $st.lastReset = (Get-Date).ToString('o')
        $st.consecutiveFail = 0
        Write-State $st
        Start-Sleep -Seconds 20
        $failCount = 0
        continue
      }
    }
  }
  Start-Sleep -Seconds 10
}
Log '观察期结束，守护退出'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
