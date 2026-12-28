# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'SilentlyContinue'
$dir = 'C:\ProgramData\ihui-net-proxy'
$log = Join-Path $dir 'warp-heal.log'
$stateFile = Join-Path $dir 'warp-heal-state.json'
$healLock = Join-Path $dir 'warp-heal.lock'
$warp = 'C:\Program Files\Cloudflare\Cloudflare WARP\warp-cli.exe'
$curl = 'C:\Windows\System32\curl.exe'
$testUrl = 'https://ash-speed.hetzner.com/100MB.bin'
$endpoints = @('162.159.198.2:443', '162.159.198.1:443', '[2606:4700:103::2]:443')
$minMbps = 15

function Log([string]$m) { Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "] " + $m) -Encoding UTF8 }

function Test-Busy {
  # 免费节点抓取（harvest.lock 45 分钟内）或节点测速（14000 口）在跑 → 带宽被占，测速结果不可信，本轮不折腾 WARP
  $hlock = Join-Path $dir 'harvest\harvest.lock'
  if (Test-Path -LiteralPath $hlock) {
    if (((Get-Date) - (Get-Item -LiteralPath $hlock).LastWriteTime).TotalMinutes -lt 45) { return $true }
  }
  try {
    $tc = New-Object System.Net.Sockets.TcpClient
    $iar = $tc.BeginConnect('127.0.0.1', 14000, $null, $null)
    $ok = $iar.AsyncWaitHandle.WaitOne(300) -and $tc.Connected
    $tc.Close()
    if ($ok) { return $true }
  } catch {}
  return $false
}

function Touch-HealLock {
  # 自愈锁：本轮在动 WARP（重连/换点）期间，net-guard / net-baseline-guard 看到它就让路，别同时重启服务/断开 WARP
  try { Set-Content -LiteralPath $healLock -Value ((Get-Date).ToString('o') + ' pid=' + $PID) -Encoding UTF8 } catch {}
}

function Done {
  Remove-Item -LiteralPath $healLock -Force -ErrorAction SilentlyContinue
  exit 0
}

function Get-WarpStatus {
  $o = (& $warp status 2>&1 | Out-String)
  $flat = (($o -replace '\s+', ' ').Trim())
  # 注意：不能用 -match 'Connected'，因为 Disconnected 里也含 connected 这几个字母，会把“已断开”误判成“已连接”
  return @{ connected = ($flat -match 'Status update: Connected'); unstable = ($flat -match 'unstable'); raw = $flat }
}

function Get-WarpSpeed {
  $a = @('-s', '-o', 'NUL', '-w', '%{http_code} %{size_download} %{time_total}', '--max-time', '5', '--range', '0-41943039', $testUrl)
  $o = (& $curl @a 2>$null | Out-String).Trim()
  $p = $o -split '\s+'
  if ($p.Count -lt 3) { return 0 }
  if ($p[0] -ne '200' -and $p[0] -ne '206') { return 0 }
  $bytes = [double]$p[1]; $t = [double]$p[2]
  if ($t -le 0 -or $bytes -lt 50000) { return 0 }
  return [math]::Round(($bytes * 8 / $t / 1e6), 1)
}

function Measure-Best {
  # 连测两次取较大值，避免单次抖动把好线路误判成坏线路
  $a = Get-WarpSpeed
  $b = Get-WarpSpeed
  if ($b -gt $a) { return $b } else { return $a }
}

function Wait-Connected([int]$seconds) {
  $deadline = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $deadline) {
    if ((Get-WarpStatus).connected) { return $true }
    Start-Sleep -Seconds 2
  }
  return $false
}

function Wait-Ready([int]$seconds) {
  # 等到进入 Connected 后再静置 5 秒确认没掉回 Connecting，才认为隧道可用
  if (-not (Wait-Connected $seconds)) { return $false }
  Start-Sleep -Seconds 5
  return (Get-WarpStatus).connected
}

function Reconnect {
  Touch-HealLock
  & $warp disconnect 2>&1 | Out-Null
  Start-Sleep -Seconds 2
  & $warp connect 2>&1 | Out-Null
  return (Wait-Ready 90)
}

# 2026-12-26 实撞（第 2 轮）：一轮换点跑了 24 分钟（最慢一个候选耗 11 分钟），23:53 开始收尾重连时被 25 分钟时限截断（rc=267014）：
# 没写结尾日志、state 没落盘，warp-heal.lock 残留。从本轮起：
# ① 自设 18 分钟预算：到点不再开新候选、直接收尾；② 换点前把 rotating=true 写进 state，收尾时清掉；
# ③ 下轮开头若发现 rotating=true（上轮中途被杀），先把接入点还原成 lastEp 再重连；④ 开头清理死进程留下的旧锁。
if (Test-Path -LiteralPath $healLock) {
  $lp = ''
  try { $m = [regex]::Match((Get-Content -LiteralPath $healLock -Raw), 'pid=(\d+)'); if ($m.Success) { $lp = $m.Groups[1].Value } } catch {}
  $alive = $false
  if ($lp) { $alive = [bool](Get-Process -Id ([int]$lp) -ErrorAction SilentlyContinue) }
  if ($alive) { exit 0 }
  Remove-Item -LiteralPath $healLock -Force -ErrorAction SilentlyContinue
  Log ("发现残留的 warp-heal.lock（pid=$lp 已不在运行），已清理")
}

# 跳过：免费节点抓取或节点测速正在进行时，避免互抢带宽造成误判
if (Test-Busy) { exit 0 }

# 2026-12-26 实撞：warp-heal 换点断开 WARP 期间，net-guard(5 分钟) / net-baseline-guard 误判「WARP 未就绪」，
# 冲进来重启 CloudflareWARP 服务并断开 WARP，把 warp-heal 的 connect 全打断（3 个接入点全「连接失败」）。
# 从本轮起：动 WARP 期间持有 warp-heal.lock，另外两个守护见锁让路；测速中途只要抓到抓取/测速起来就作废退出。
Touch-HealLock
# 自设 18 分钟预算（任务时限 25 分钟）：实测一个候选（改点+重连+测两次）最慢能吃掉 11 分钟，必须留足收尾重连的余量
$deadline = (Get-Date).AddMinutes(18)

$state = @{ fails = 0; lastEp = ''; lastTry = ''; rotating = $false }
if (Test-Path -LiteralPath $stateFile) {
  try { $j = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json; $state.fails = [int]$j.fails; $state.lastEp = [string]$j.lastEp; $state.lastTry = [string]$j.lastTry; if ($j.PSObject.Properties['rotating']) { $state.rotating = [bool]$j.rotating } } catch {}
}

$st = Get-WarpStatus
if ($state.rotating) {
  # 上一轮在换点途中被终止（时限到点被杀/断电）：接入点可能停在没测完的候选上，先还原成上次确认的 lastEp 再重连
  if ($state.lastEp) { & $warp tunnel endpoint set $state.lastEp 2>&1 | Out-Null }
  Log ("上一轮换点中途被终止，先把接入点还原为 $($state.lastEp) 并重连")
  $null = Reconnect
  $state.rotating = $false
  $state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
  $st = Get-WarpStatus
}
if (-not $st.connected) {
  Log ('WARP 未连接（' + $st.raw + '），尝试重连')
  if (-not (Reconnect)) { Log '重连后仍未连上，本轮结束'; Done }
}

# 只认“实测速度”这一个硬指标：>=15 Mbps 即视为正常（状态里的 unstable 字样偶发，不单独作为换线依据）
$sp = Measure-Best
if (Test-Busy) { Log '测速期间抓到抓取/测速启动，本轮测速作废，不动 WARP'; Done }
if ($sp -ge $minMbps) {
  if ($state.fails -gt 0) {
    Log ("WARP 速度正常（$sp Mbps），失败计数清零")
    $state.fails = 0
    $state.lastTry = ''
    $state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
  }
  Done
}

# 冷却：上一轮刚重连/切换过仍达不到阈值（多半是整条国际线路当时都慢），按失败次数递增退避（20 分钟×次数，封顶 120 分钟）内不再折腾，避免反复断线
$cool = 20 * [math]::Max(1, [int]$state.fails)
if ($cool -gt 120) { $cool = 120 }
if ($state.fails -ge 1 -and $state.lastTry) {
  try {
    if (((Get-Date) - [datetime]::ParseExact($state.lastTry, 'yyyy-MM-dd HH:mm:ss', $null)).TotalMinutes -lt $cool) { Done }
  } catch {}
}

$state.fails = [int]$state.fails + 1
$state.lastTry = (Get-Date -Format 'yyyy-MM-dd HH:mm:ss')
Log ("WARP 速度偏低（两次测最好 $sp Mbps），第 $($state.fails) 次，先原地重连")

if (Reconnect) {
  $v0 = Measure-Best
  if (Test-Busy) { Log ("重连后测速时抓到抓取/测速启动，结果作废（$v0 Mbps）"); Done }
  if ($v0 -ge $minMbps) {
    Log ("原地重连后恢复：$v0 Mbps")
    $state.fails = 0
    $state.lastTry = ''
    $state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
    Done
  }
  Log ("原地重连后仍只有 $v0 Mbps，开始轮换接入点")
}

# 连续 3 次以上都不达标：多半是 Cloudflare 整条线路的大环境拥塞，换接入点没用，不再轮换折腾，只保证隧道连着
if ($state.fails -ge 3) {
  if (-not (Get-WarpStatus).connected) { $null = Reconnect }
  Log ("已连续 $($state.fails) 次不达标，本轮只做重连、不轮换接入点")
  $state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
  Done
}

# 换点前先落盘 rotating=true：哪怕这轮中途被杀，下一轮开头也能据此把接入点还原回 lastEp
$state.rotating = $true
$state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8

$cands = @()
if ($state.lastEp) { $cands += [string]$state.lastEp }
foreach ($e in $endpoints) { if ($cands -notcontains $e) { $cands += $e } }

$best = $null; $bestMbps = -1; $ok = $false; $tested = 0
foreach ($ep in $cands) {
  # 预算不够再试一个候选（最慢要 ~11 分钟）就停手，把时间留给收尾重连；被时限硬杀会丢收尾日志、锁残留、接入点停在半路
  if (((Get-Date).AddMinutes(4)) -gt $deadline) { Log ("本轮 18 分钟预算将尽（已试 $tested 个候选），停止轮换，直接收尾"); break }
  $tested++
  Touch-HealLock
  & $warp tunnel endpoint set $ep 2>&1 | Out-Null
  if (-not (Reconnect)) { Log ("接入点 $ep 连接失败"); continue }
  Start-Sleep -Seconds 3
  $v = Measure-Best
  if (Test-Busy) { Log ("接入点 $ep 测速时抓到抓取/测速启动，结果作废，停止轮换"); $ok = $false; break }
  Log ("接入点 $ep 实测 $v Mbps")
  if ($v -gt $bestMbps) { $bestMbps = $v; $best = $ep }
  if ($v -ge $minMbps) { $ok = $true; break }
}

if ($ok) {
  $state.lastEp = $best; $state.fails = 0; $state.lastTry = ''; $state.rotating = $false
  Log ("自愈成功：接入点 $best，$bestMbps Mbps")
} else {
  # 全部候选都没达标：必须切回原来能用的接入点并确保重连上，绝不能把隧道丢在最后试过的坏接入点上
  if ($best) { $restore = $best } else { $restore = $state.lastEp; if (-not $restore) { $restore = $endpoints[0] } }
  & $warp tunnel endpoint set $restore 2>&1 | Out-Null
  $rc = $false
  if (((Get-Date).AddMinutes(3)) -lt $deadline) {
    $rc = Reconnect
    if (-not $rc -and ((Get-Date).AddMinutes(2)) -lt $deadline) { Start-Sleep -Seconds 4; $rc = Reconnect }
  } else {
    # 预算见底：不再等两轮完整重连验证，直接发起 connect 并最多等 25 秒；没连上由下一轮开头或 net-guard 兜底
    & $warp connect 2>&1 | Out-Null
    $rc = (Wait-Connected 25)
  }
  $state.lastEp = $restore
  $state.rotating = $false
  $bs = if ($best) { [string]$best } else { '无' }
  Log ("自愈未达预期：候选最优 $bs（$bestMbps Mbps），已切回 $restore（重连=$rc）")
}
$state | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
Done
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
