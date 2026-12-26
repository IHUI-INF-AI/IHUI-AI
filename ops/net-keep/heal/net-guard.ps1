# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'SilentlyContinue'
$logDir = 'C:\ProgramData\ihui-net-heal'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir 'net-guard.log'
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

$st = @{ consecutiveFail = 0; lastReset = $null }
if (Test-Path -LiteralPath $stateFile) {
  try { $j = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json; $st.consecutiveFail = [int]$j.consecutiveFail; $st.lastReset = $j.lastReset } catch {}
}

if (Test-Online) {
  if ($st.consecutiveFail -gt 0) { Log ("连通恢复（此前连续失败 " + $st.consecutiveFail + " 次）") }
  $st.consecutiveFail = 0
  if (-not (Test-WarpConnected)) {
    if (Test-HealBusy) { Log 'warp-heal 正在测速/换点（持有自愈锁），本轮跳过 WARP 自愈' }
    else { Repair-Warp | Out-Null }
  }
} else {
  $st.consecutiveFail = [int]$st.consecutiveFail + 1
  Log ("巡检发现断网（连续第 " + $st.consecutiveFail + " 次）")
  # 先看是不是 WARP 卡住堵网：处理 WARP 后复测
  if (-not (Test-WarpConnected)) {
    if (Test-HealBusy) {
      Log '断网但 warp-heal 正在测速/换点（持有自愈锁），本轮跳过 WARP 自愈'
    } else {
      Repair-Warp | Out-Null
      Start-Sleep -Seconds 3
      if (Test-Online) { Log '处理 WARP 后网络已恢复'; $st.consecutiveFail = 0 }
    }
  }
  if ($st.consecutiveFail -ge 3) {
    $last = $null
    if ($st.lastReset) { try { $last = [datetime]$st.lastReset } catch {} }
    if ($last -and ((Get-Date) - $last).TotalMinutes -lt 20) {
      Log '距上次重启网卡不足 20 分钟，本次不重复操作'
    } else {
      $nic = Get-NetAdapter | Where-Object { $_.InterfaceDescription -match 'I225' } | Select-Object -First 1
      if ($nic) {
        Log ("连续 3 次断网，重启网卡自愈: " + $nic.Name + "（当前状态 " + $nic.Status + "）")
        try { Restart-NetAdapter -Name $nic.Name -Confirm:$false -ErrorAction Stop; Log 'Restart-NetAdapter 完成' }
        catch {
          try { & netsh.exe interface set interface name="$($nic.Name)" admin=disable; Start-Sleep -Seconds 3; & netsh.exe interface set interface name="$($nic.Name)" admin=enable; Log 'netsh 启停网卡完成' }
          catch { Log ("重启网卡异常: " + $_.Exception.Message) }
        }
        & ipconfig.exe /flushdns | Out-Null
        $st.lastReset = (Get-Date).ToString('o')
        $st.consecutiveFail = 0
      }
    }
  }
}
($st | ConvertTo-Json) | Set-Content -LiteralPath $stateFile -Encoding UTF8

# 基线守护心跳检查：若超过 45 分钟没跑过（例如其计划任务被删），直接补跑一次
try {
  $hb = 'C:\ProgramData\ihui-net-heal\baseline-state.json'
  $stale = $true
  if (Test-Path -LiteralPath $hb) { if (((Get-Date) - (Get-Item -LiteralPath $hb).LastWriteTime).TotalMinutes -lt 45) { $stale = $false } }
  if ($stale -and (Test-Path -LiteralPath 'C:\ProgramData\ihui-net-heal\net-baseline-guard.ps1')) { & 'C:\ProgramData\ihui-net-heal\net-baseline-guard.ps1' }
} catch {}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
