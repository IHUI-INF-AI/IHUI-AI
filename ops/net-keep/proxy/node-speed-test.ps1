# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 对 config.json 里的每个免费节点做一次真实吞吐测速（临时单节点 sing-box 实例，不动主配置）
$ErrorActionPreference = 'Continue'
$dir = 'C:\ProgramData\ihui-net-proxy'
$exe = Join-Path $dir 'sing-box.exe'
$cfg = Get-Content (Join-Path $dir 'config.json') -Raw | ConvertFrom-Json
$nodes = $cfg.outbounds | Where-Object { $_.tag -match '^n\d+$' }
$curl = 'C:\Windows\System32\curl.exe'
$url = 'https://ash-speed.hetzner.com/100MB.bin'
$results = @()
foreach ($n in $nodes) {
  $tmp = Join-Path $env:TEMP ("nspeed-" + $n.tag + ".json")
  $c = @{
    log = @{ level = 'error' }
    inbounds = @(@{ type = 'mixed'; listen = '127.0.0.1'; listen_port = 14000 })
    outbounds = @($n, @{ type = 'direct'; tag = 'direct' })
    route = @{ final = $n.tag }
  }
  ($c | ConvertTo-Json -Depth 12) | Set-Content -LiteralPath $tmp -Encoding UTF8
  $p = Start-Process -FilePath $exe -ArgumentList @('run', '-c', $tmp) -WindowStyle Hidden -PassThru
  Start-Sleep -Milliseconds 1000
  $o = (& $curl -s -o NUL -w '%{http_code} %{size_download} %{time_total}' --max-time 6 -x 'http://127.0.0.1:14000' $url 2>$null | Out-String).Trim()
  try { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue } catch {}
  Start-Sleep -Milliseconds 300
  $pp = $o -split '\s+'
  $mbps = 0
  if ($pp.Count -ge 3 -and $pp[0] -eq '200' -and [double]$pp[2] -gt 0) { $mbps = [math]::Round([double]$pp[1] * 8 / [double]$pp[2] / 1e6, 1) }
  $results += [pscustomobject]@{ node = $n.tag; mbps = $mbps; raw = $o }
  Write-Host ("{0}: {1} Mbps  ({2})" -f $n.tag, $mbps, $o)
}
Write-Host '--- sorted:'
$results | Sort-Object mbps -Descending | Format-Table -AutoSize
try { $results | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $dir 'node-speed-latest.json') -Encoding UTF8 } catch {}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
