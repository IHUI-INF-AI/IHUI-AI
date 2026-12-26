# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI-NetRace —— 两条国际线路的自动测速择优
#   线路A: WARP 隧道（系统层直通，不需要系统代理）
#   线路B: sing-box 免费节点池（系统代理 127.0.0.1:7890）
# 每 10 分钟测一次两边下载速度，谁明显快就让浏览器走谁；差距不大时保持现状，避免来回抖。
$ErrorActionPreference = 'SilentlyContinue'
$dir = 'C:\ProgramData\ihui-net-proxy'
$log = Join-Path $dir 'line-race.log'
$stateFile = Join-Path $dir 'line-race-state.json'
$curl = 'C:\Windows\System32\curl.exe'
$testUrl = 'https://ash-speed.hetzner.com/100MB.bin'

function Log([string]$m) { Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "] " + $m) -Encoding UTF8 }

# 定位当前交互登录用户（系统代理开关在该用户的注册表里）
$sid = $null
try {
  $owner = (Get-CimInstance Win32_ComputerSystem).UserName
  if ($owner) { $sid = (New-Object System.Security.Principal.NTAccount($owner)).Translate([System.Security.Principal.SecurityIdentifier]).Value }
} catch {}
if (-not $sid) { Log '无法定位当前用户 SID，跳过本周期线路择优'; exit 0 }
$regPath = "Registry::HKEY_USERS\$sid\Software\Microsoft\Windows\CurrentVersion\Internet Settings"

function Get-CurrentMode {
  try {
    $v = (Get-ItemProperty -LiteralPath $regPath -Name ProxyEnable -ErrorAction Stop).ProxyEnable
    if ([int]$v -eq 1) { return 'node' } else { return 'warp' }
  } catch { return 'warp' }
}
function Set-UserProxy([string]$mode) {
  try {
    if ($mode -eq 'node') {
      Set-ItemProperty -LiteralPath $regPath -Name ProxyEnable -Value 1 -ErrorAction Stop
      Set-ItemProperty -LiteralPath $regPath -Name ProxyServer -Value '127.0.0.1:7890' -ErrorAction Stop
      Set-ItemProperty -LiteralPath $regPath -Name ProxyOverride -Value '<local>' -ErrorAction Stop
    } else {
      Set-ItemProperty -LiteralPath $regPath -Name ProxyEnable -Value 0 -ErrorAction Stop
    }
    return $true
  } catch { Log ('写系统代理开关失败: ' + $_.Exception.Message); return $false }
}
function Get-SpeedMbps([bool]$viaNode) {
  $a = @('-s', '-o', 'NUL', '-w', '%{http_code} %{size_download} %{time_total}', '--max-time', '5', '--range', '0-41943039')
  if ($viaNode) { $a += @('-x', 'http://127.0.0.1:7890') }
  $a += $testUrl
  $o = (& $curl @a 2>$null | Out-String).Trim()
  $p = $o -split '\s+'
  if ($p.Count -lt 3) { return 0 }
  if ($p[0] -ne '200' -and $p[0] -ne '206') { return 0 }
  $bytes = [double]$p[1]; $t = [double]$p[2]
  if ($t -le 0 -or $bytes -lt 50000) { return 0 }
  return [math]::Round(($bytes * 8 / $t / 1e6), 1)
}

# 如果 NodeRace 的测速实例正在运行（端口 14000 被占），本周期跳过，避免两边互抢带宽导致误判
$busy = $false
try {
  $tc = New-Object System.Net.Sockets.TcpClient
  $iar = $tc.BeginConnect('127.0.0.1', 14000, $null, $null)
  if ($iar.AsyncWaitHandle.WaitOne(300) -and $tc.Connected) { $busy = $true }
  $tc.Close()
} catch {}
if ($busy) { Log '检测到节点测速正在进行，本周期跳过线路择优'; exit 0 }

# 如果免费节点自动抓取（IHUI-FreeHarvest）正在进行，本周期也跳过，避免互抢带宽导致误判
$hlock = Join-Path $dir 'harvest\harvest.lock'
if (Test-Path -LiteralPath $hlock) {
  $age = ((Get-Date) - (Get-Item -LiteralPath $hlock).LastWriteTime).TotalMinutes
  if ($age -lt 45) { Log '检测到免费节点自动抓取正在进行，本周期跳过线路择优'; exit 0 }
}

$prev = Get-CurrentMode
if (Test-Path -LiteralPath $stateFile) {
  try { $j = Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json; if ($j.mode -eq 'node' -or $j.mode -eq 'warp') { $prev = [string]$j.mode } } catch {}
}

# 每条线连测两次取较高值，降低单次抖动引起的误判（单次 5 秒，两条线共约 20 秒）
# 若两次都测到 0（疑似瞬时异常），再补测一次，避免把还能用的线路误判成“挂了”
function Measure-Line([bool]$viaNode) {
  $a = Get-SpeedMbps $viaNode
  $b = Get-SpeedMbps $viaNode
  $m = [math]::Max($a, $b)
  if ($m -le 0) { $m = Get-SpeedMbps $viaNode }
  return $m
}
$nodeM = Measure-Line $true
$warpM = Measure-Line $false

$mode = $prev
$why = 'keep'
if ($nodeM -le 0 -and $warpM -le 0) {
  $why = 'both-down-keep'
} elseif ($nodeM -le 0) {
  if ($mode -ne 'warp' -and $warpM -ge 2) { $mode = 'warp'; $why = 'node-down' }
} elseif ($warpM -le 0) {
  if ($mode -ne 'node' -and $nodeM -ge 2) { $mode = 'node'; $why = 'warp-down' }
} elseif ($nodeM -ge $warpM * 2 -and $nodeM -ge 2) {
  if ($mode -ne 'node') { $mode = 'node'; $why = 'node-2x' }
} elseif ($warpM -ge $nodeM * 2 -and $warpM -ge 2) {
  if ($mode -ne 'warp') { $mode = 'warp'; $why = 'warp-2x' }
}

if ($mode -ne $prev) {
  $ok = Set-UserProxy $mode
  Log ("node=$nodeM Mbps warp=$warpM Mbps 切换 $prev -> $mode ($why) ok=$ok")
} elseif ((Get-CurrentMode) -ne $mode) {
  # 状态文件与实际系统代理开关不一致（例如看门狗 fallback 恢复时把系统代理又打开了），以择优结论为准强制纠正
  $ok = Set-UserProxy $mode
  Log ("node=$nodeM Mbps warp=$warpM Mbps 纠正实际开关 -> $mode ($why) ok=$ok")
} else {
  Log ("node=$nodeM Mbps warp=$warpM Mbps 保持 $mode ($why)")
}

try {
  @{ mode = $mode; nodeMbps = $nodeM; warpMbps = $warpM; ts = (Get-Date -Format 's') } | ConvertTo-Json -Compress | Set-Content -LiteralPath $stateFile -Encoding UTF8
} catch {}

# 节点线明显偏慢（<5 Mbps）时，不等 15 分钟那一轮，立刻催一次节点测速换更快节点（正在测速或抓取时除外）
if ($nodeM -lt 5) {
  $busy2 = $false
  try {
    $tc2 = New-Object System.Net.Sockets.TcpClient
    $iar2 = $tc2.BeginConnect('127.0.0.1', 14000, $null, $null)
    if ($iar2.AsyncWaitHandle.WaitOne(300) -and $tc2.Connected) { $busy2 = $true }
    $tc2.Close()
  } catch {}
  $harvesting = $false
  if (Test-Path -LiteralPath $hlock) {
    $harvesting = (((Get-Date) - (Get-Item -LiteralPath $hlock).LastWriteTime).TotalMinutes -lt 45)
  }
  if (-not $busy2 -and -not $harvesting) {
    # 8 分钟内刚测过一轮就不再催：晚高峰节点线长期 <5 Mbps 时，否则每 10 分钟催一次 + 15 分钟例行一轮 = 几乎连轴转，白白占着带宽
    $raceFresh = $false
    try { if (((Get-Date) - (Get-Item -LiteralPath (Join-Path $dir 'node-race.log')).LastWriteTime).TotalMinutes -lt 8) { $raceFresh = $true } } catch {}
    if ($raceFresh) {
      Log ("节点线只有 $nodeM Mbps，但 8 分钟内刚测过一轮，不重复催测速")
    } else {
      & schtasks.exe /run /tn 'NetKeep-NodeRace' 2>$null | Out-Null
      Log ("节点线只有 $nodeM Mbps，已立刻催一次节点测速")
    }
  }
}
try {
  $lines = Get-Content -LiteralPath $log -Encoding UTF8 -ErrorAction SilentlyContinue
  if ($lines -and $lines.Count -gt 500) { $lines | Select-Object -Last 500 | Set-Content -LiteralPath $log -Encoding UTF8 }
} catch {}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
