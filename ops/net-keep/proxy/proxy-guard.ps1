# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'SilentlyContinue'
$dir = 'C:\ProgramData\ihui-net-proxy'
$log = Join-Path $dir 'guard.log'
$stateFile = Join-Path $dir 'guard-state.json'
$taskName = 'NetKeep-Proxy'
$port = 7890
function Log($m){ Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "] " + $m) -Encoding UTF8 }
# 进度记号：每到关键步骤就把“当前走到哪”覆盖写进 guard-step.txt（只留最后一步）
# 万一进程中途卡死或被任务上限终止，看这个文件就知道卡在哪一步（20:17 那几轮被超时终止且没留任何日志）
function Step([string]$s) { try { ("[" + (Get-Date -Format 'HH:mm:ss') + ' pid=' + $PID + '] ' + $s) | Set-Content -LiteralPath (Join-Path $dir 'guard-step.txt') -Encoding UTF8 } catch {} }
Step '开始：脚本已启动'

# 找到当前交互登录用户的注册表配置单元（系统代理是每个用户各自的）
$sid = $null
try {
  $owner = (Get-CimInstance Win32_ComputerSystem).UserName
  if ($owner) { $sid = (New-Object System.Security.Principal.NTAccount($owner)).Translate([System.Security.Principal.SecurityIdentifier]).Value }
} catch {}
if (-not $sid) { Log '无法定位当前用户 SID，跳过代理开关处理'; exit 0 }
$regPath = "Registry::HKEY_USERS\$sid\Software\Microsoft\Windows\CurrentVersion\Internet Settings"
Step '已定位当前用户'

# 后台测速/抓取进行中本周期直接跳过：那时带宽被跑满，探针超时会被误判成“代理挂了”，白重启一次
$busy = $false
try {
  $tc = New-Object System.Net.Sockets.TcpClient
  $iar = $tc.BeginConnect('127.0.0.1', 14000, $null, $null)
  if ($iar.AsyncWaitHandle.WaitOne(300) -and $tc.Connected) { $busy = $true }
  $tc.Close()
} catch {}
if ($busy) {
  # 14000 在监听，却已经没有任何节点测速进程（NodeRace 被超时终止后留下的孤儿测速实例）→ 清掉它。
  # 否则这里会永远“跳过健康检查”，看门狗等于失灵（2026-12-26 19:44 实际发生过一次）
  $raceAlive = $false
  try { $raceAlive = [bool](Get-CimInstance Win32_Process -Filter "Name='pwsh.exe'" | Where-Object { $_.CommandLine -match 'node-race' }) } catch {}
  if (-not $raceAlive) {
    Get-CimInstance Win32_Process -Filter "Name='sing-box.exe'" | Where-Object { $_.CommandLine -match 'nspeed-' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Start-Sleep -Milliseconds 600
    Log '发现孤儿测速实例占着 14000（已无测速进程），已清理并继续正常健康检查'
    $busy = $false
  }
}
if (-not $busy) {
  $hlock = Join-Path $dir 'harvest\harvest.lock'
  if (Test-Path -LiteralPath $hlock) {
    $age = ((Get-Date) - (Get-Item -LiteralPath $hlock).LastWriteTime).TotalMinutes
    if ($age -lt 45) { $busy = $true }
  }
}
Step ('忙碌检测完成：busy=' + $busy)
if ($busy) { Log '后台测速或抓取进行中（带宽被占满），本周期跳过健康检查'; exit 0 }

function Get-ProxyEnabled {
  try { $v = (Get-ItemProperty -LiteralPath $regPath -Name ProxyEnable -ErrorAction Stop).ProxyEnable; return ([int]$v -eq 1) } catch { return $false }
}
function Set-UserProxy([bool]$enable) {
  try {
    Set-ItemProperty -LiteralPath $regPath -Name ProxyEnable -Value ([int]$enable) -ErrorAction Stop
    if ($enable) {
      Set-ItemProperty -LiteralPath $regPath -Name ProxyServer -Value "127.0.0.1:$port" -ErrorAction Stop
      Set-ItemProperty -LiteralPath $regPath -Name ProxyOverride -Value '<local>' -ErrorAction Stop
    }
    return $true
  } catch { Log ('写系统代理开关失败: ' + $_.Exception.Message); return $false }
}
function Test-Port {
  $c = $null
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $ar = $c.BeginConnect('127.0.0.1', $port, $null, $null)
    $ok = $ar.AsyncWaitHandle.WaitOne(800) -and $c.Connected
  } catch { $ok = $false }
  if ($c) { try { $c.Close() } catch {} }
  return [bool]$ok
}

# 探针：curl 放到独立子进程里跑，带硬超时（到点直接 Kill），代理卡死时脚本绝不会被拖住
function Test-Proxy {
  try {
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = 'C:\Windows\System32\curl.exe'
    foreach ($a in @('-s','-o','NUL','-w','%{http_code}','-x',"http://127.0.0.1:$port",'--connect-timeout','3','--max-time','6','https://www.gstatic.com/generate_204')) { $psi.ArgumentList.Add([string]$a) }
    $psi.UseShellExecute = $false
    $psi.RedirectStandardOutput = $true
    $psi.CreateNoWindow = $true
    $p = [System.Diagnostics.Process]::Start($psi)
    if (-not $p.WaitForExit(9000)) { try { $p.Kill($true) } catch {}; return $false }
    $o = ''
    try { $o = $p.StandardOutput.ReadToEnd().Trim() } catch {}
    return ($o -eq '204')
  } catch { return $false }
}

# 探针连试 3 次（间隔 2 秒）都失败才算真挂：偶发拥塞、单次抖动不再触发无谓重启
function Test-Health([int]$tries) {
  if (-not (Test-Port)) { return $false }
  for ($i = 1; $i -le $tries; $i++) {
    if (Test-Proxy) { return $true }
    if ($i -lt $tries) { Start-Sleep -Seconds 2 }
  }
  return $false
}

# 故障快照：真挂的时候先把 sing-box 的进程状态和管理口响应记进日志，方便事后查明根因
function Get-HangSnapshot {
  $parts = @()
  try {
    $p = Get-CimInstance Win32_Process -Filter "Name='sing-box.exe'" | Sort-Object CreationDate | Select-Object -First 1
    if ($p) {
      $cpu = [math]::Round(([double]$p.KernelModeTime + [double]$p.UserModeTime) / 1e7, 1)
      $parts += ('pid=' + $p.ProcessId + ' 起于 ' + $p.CreationDate.ToString('HH:mm:ss') + ' CPU=' + $cpu + 's 内存=' + [math]::Round($p.WorkingSetSize / 1MB) + 'MB 线程=' + $p.ThreadCount + ' 句柄=' + $p.HandleCount)
    } else { $parts += '无 sing-box 进程' }
  } catch { $parts += '进程信息读取失败' }
  try {
    $r = Invoke-WebRequest -Uri 'http://127.0.0.1:9090/proxies/auto' -TimeoutSec 3 -UseBasicParsing
    $parts += ('9090 管理口有响应(' + $r.StatusCode + ')')
  } catch { $parts += '9090 管理口无响应' }
  return ($parts -join '；')
}

function Start-Proxy {
  Get-Process sing-box -ErrorAction SilentlyContinue | Stop-Process -Force
  # 等旧进程真正退出、让出 7890 端口和 cache.db 锁（最多 5 秒）
  $gone = $false
  for ($i = 0; $i -lt 10; $i++) {
    Start-Sleep -Milliseconds 500
    if (-not (Get-Process sing-box -ErrorAction SilentlyContinue)) { $gone = $true; break }
  }
  if (-not $gone) {
    # 卡在僵尸态退不掉：把任务实例停掉清状态，再等 4 秒；还不行就留给下一轮，别硬起新实例去抢锁
    try { Stop-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue } catch {}
    for ($i = 0; $i -lt 8; $i++) {
      Start-Sleep -Milliseconds 500
      if (-not (Get-Process sing-box -ErrorAction SilentlyContinue)) { $gone = $true; break }
    }
    if (-not $gone) { Log '旧 sing-box 进程卡死未退出（僵尸态），已停掉任务实例，下一轮再拉起'; return }
  }
  try { Start-ScheduledTask -TaskName $taskName -ErrorAction Stop } catch { Log ('启动代理任务失败: ' + $_.Exception.Message) }
}

$st = @{ fail = 0; fallback = $false }
if (Test-Path -LiteralPath $stateFile) {
  try { $j = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json; $st.fail = [int]$j.fail; $st.fallback = [bool]$j.fallback } catch {}
}

if (-not (Test-Port)) {
  Log '代理端口 7890 未监听，尝试拉起 sing-box'
  Start-Proxy
  Start-Sleep -Seconds 5
}

Step '开始健康检查'
$healthy = Test-Health 3
Step ('健康检查完成 healthy=' + $healthy)

if ($healthy) {
  if ($st.fallback) {
    if (Set-UserProxy $true) { Log '代理已恢复，重新开启系统代理（浏览器恢复走免费节点自动择优）' }
    $st.fallback = $false
  }
  if ($st.fail -gt 0) { Log ('代理已恢复正常（此前连续失败 ' + $st.fail + ' 次）') }
  $st.fail = 0
} else {
  $st.fail = [int]$st.fail + 1
  Log ('代理健康检查失败（连续第 ' + $st.fail + ' 次）')
  Log ('故障快照: ' + (Get-HangSnapshot))
  if ($st.fail -le 3) {
    Log '尝试重启 sing-box'
    Start-Proxy
    Start-Sleep -Seconds 5
    if (Test-Health 2) { Log '重启后代理已恢复'; $st.fail = 0 }
  }
  if ($st.fail -gt 0 -and $st.fail -le 3) {
    # 重启后还是不通：多半是当前选中的节点突然不行了（重启 sing-box 会从缓存里恢复同一个旧节点，换了也白换）
    # → 立刻催一次节点测速重选最快节点，不用干等 15 分钟那一轮
    try { Start-ScheduledTask -TaskName 'NetKeep-NodeRace' -ErrorAction Stop; Log '重启后仍不通，已催一次节点测速立刻重选节点' } catch { Log ('催节点测速失败: ' + $_.Exception.Message) }
  }
  if ($st.fail -ge 4 -and -not $st.fallback) {
    if (Set-UserProxy $false) {
      $st.fallback = $true
      Log '连续 4 次不可用，已关闭系统代理：浏览器自动退回 WARP 兜底，国内直连不受影响'
    }
  }
}
try { ($st | ConvertTo-Json) | Set-Content -LiteralPath $stateFile -Encoding UTF8 } catch {}
Step ('本轮结束 healthy=' + $healthy + ' fail=' + $st.fail)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
