# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI-NodeRace: 每 15 分钟给 15 个免费节点逐个做真实吞吐测速，把 auto 组固定到最快的那个
# 只用临时 sing-box 实例（127.0.0.1:14000），不动主配置、不影响正在使用的连接
$ErrorActionPreference = 'SilentlyContinue'
$dir = 'C:\ProgramData\ihui-net-proxy'
$exe = Join-Path $dir 'sing-box.exe'
$curl = 'C:\Windows\System32\curl.exe'
$api = 'http://127.0.0.1:9090'
$url = 'https://ash-speed.hetzner.com/100MB.bin'
$log = Join-Path $dir 'node-race.log'
$stateFile = Join-Path $dir 'node-race-state.json'

function Log([string]$m) { Add-Content -LiteralPath $log -Value ("[" + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + "] " + $m) -Encoding UTF8 }

# 免费节点自动抓取进行中时跳过本周期，避免互抢带宽
$hlock = Join-Path $dir 'harvest\harvest.lock'
if (Test-Path -LiteralPath $hlock) {
  $age = ((Get-Date) - (Get-Item -LiteralPath $hlock).LastWriteTime).TotalMinutes
  if ($age -lt 45) { Log '免费节点自动抓取进行中，本周期跳过节点测速'; exit 0 }
}

# 清掉上次卡住/残留的测速实例（nspeed-*.json）：它们占着 14000 端口会让后面所有节点的成绩全部失真
Get-CimInstance Win32_Process -Filter "Name='sing-box.exe'" | Where-Object { $_.CommandLine -match 'nspeed-' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

$cfg = $null
try { $cfg = Get-Content (Join-Path $dir 'config.json') -Raw | ConvertFrom-Json } catch {}
if (-not $cfg) { Log '读 config.json 失败'; exit 0 }
$tags = @($cfg.outbounds | Where-Object { $_.tag -match '^n\d+$' } | ForEach-Object { $_.tag })
if ($tags.Count -eq 0) { Log '未找到节点'; exit 0 }

$scores = @{}
$sw = [System.Diagnostics.Stopwatch]::StartNew()
foreach ($tag in $tags) {
  # 时间预算：整轮最多用 235 秒（任务上限 5 分钟），到点就按已测成绩结算，避免测到最后被上限掐断、结论和状态都写不出来
  # （2026-12-26 20:09 那轮晚高峰每个节点都要 20 秒，跑了 299 秒被掐断，只留下 speed 行没有结论）
  if ($sw.Elapsed.TotalSeconds -gt 235) { Log ('本轮已用 ' + [int]$sw.Elapsed.TotalSeconds + ' 秒，时间预算到，剩余节点本轮不测，按已测成绩结算'); break }
  $n = $cfg.outbounds | Where-Object { $_.tag -eq $tag } | Select-Object -First 1
  $tmp = Join-Path $env:TEMP ("nspeed-" + $tag + ".json")
  $c = @{
    log = @{ level = 'error' }
    inbounds = @(@{ type = 'mixed'; listen = '127.0.0.1'; listen_port = 14000 })
    outbounds = @($n, @{ type = 'direct'; tag = 'direct' })
    route = @{ final = $tag }
  }
  ($c | ConvertTo-Json -Depth 12) | Set-Content -LiteralPath $tmp -Encoding UTF8
  $p = Start-Process -FilePath $exe -ArgumentList @('run', '-c', $tmp) -WindowStyle Hidden -PassThru
  Start-Sleep -Milliseconds 900
  $o = (& $curl -s -o NUL -w '%{http_code} %{size_download} %{time_total}' --max-time 5 --range '0-15728639' -x 'http://127.0.0.1:14000' $url 2>$null | Out-String).Trim()
  try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
  Start-Sleep -Milliseconds 200
  $pp = $o -split '\s+'
  $mbps = 0
  if ($pp.Count -ge 3 -and ($pp[0] -eq '200' -or $pp[0] -eq '206') -and [double]$pp[2] -gt 0) { $mbps = [math]::Round([double]$pp[1] * 8 / [double]$pp[2] / 1e6, 1) }
  $scores[$tag] = $mbps
}

# 收尾：清掉本轮可能残留的测速实例，别占着 14000 端口
Get-CimInstance Win32_Process -Filter "Name='sing-box.exe'" | Where-Object { $_.CommandLine -match 'nspeed-' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }

$best = $null; $bestM = 0
foreach ($k in $scores.Keys) { if ($scores[$k] -gt $bestM) { $bestM = $scores[$k]; $best = $k } }
$summary = ($tags | ForEach-Object { if ($scores.ContainsKey($_)) { "$_=$($scores[$_])" } else { "$_=-" } }) -join ' '
Log ("speed: $summary")

if ($best -and $bestM -ge 3) {
  $body = (@{ name = $best } | ConvertTo-Json -Compress)
  & $curl -s -o NUL -X PUT -H 'Content-Type: application/json' -d $body --max-time 5 "$api/proxies/auto" | Out-Null
  $now = ''
  try { $now = (curl.exe -s --max-time 5 "$api/proxies/auto" | ConvertFrom-Json).now } catch {}
  Log ("fixed -> $best ($bestM Mbps), now=$now")
  try { @{ best = $best; mbps = $bestM; scores = $scores; ts = (Get-Date -Format 's') } | ConvertTo-Json -Depth 4 | Set-Content -LiteralPath $stateFile -Encoding UTF8 } catch {}
} else {
  Log ("没有可用快节点 (best=$best $bestM Mbps)，保持现状")
}

try {
  $lines = Get-Content -LiteralPath $log -Encoding UTF8 -ErrorAction SilentlyContinue
  if ($lines -and $lines.Count -gt 400) { $lines | Select-Object -Last 400 | Set-Content -LiteralPath $log -Encoding UTF8 }
} catch {}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
