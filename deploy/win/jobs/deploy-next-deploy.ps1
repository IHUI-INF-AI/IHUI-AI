# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 把 .next-deploy 产物装进蓝绿双槽并切流（生产本机执行）
# 2026-12-11 立：与 auto-build.ps1 配套的正式部署脚（源固定为构建产物 .next-deploy）。
# 用法：pwsh -File D:\DevEnv\ihui-prod\deploy\tmp\deploy-next-deploy.ps1
param(
  [string]$src = 'D:\IHUI-AI\apps\web\.next-deploy',
  [string]$root = 'D:\DevEnv\ihui-prod\apps\web'
)
$ErrorActionPreference = 'Stop'
$commit = (& 'C:\Program Files\Git\cmd\git.exe' -C 'D:\IHUI-AI' rev-parse HEAD).Trim()
"bid=" + (Get-Content (Join-Path $src 'BUILD_ID') -Raw).Trim() + " commit=$commit"
$css = Get-ChildItem (Join-Path $src 'static') -Recurse -File -Include *.css -ErrorAction SilentlyContinue | Select-String -Pattern 'min-h-8' -List
"css_minh8=" + ($css | Measure-Object).Count
$rm = Join-Path $src 'routes-manifest.json'
"routes_manifest=" + (Test-Path $rm)
if (Test-Path $rm) {
  $j = Get-Content $rm -Raw
  "redirect_edu_courses=" + ($j -match '/edu/courses')
  "redirect_learn=" + ($j -match '"/learn"')
}
function Wait-Stopped($svc) { for ($i = 0; $i -lt 40; $i++) { if ((sc.exe query $svc | Out-String) -match 'STOPPED') { return 'STOPPED' }; Start-Sleep -Milliseconds 800 }; return 'TIMEOUT' }
function Wait-Health($port) { for ($i = 0; $i -lt 40; $i++) { try { if ((Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 20).StatusCode -eq 200) { return 200 } } catch {}; Start-Sleep -Milliseconds 1500 }; return 'ERR' }
function Install-Slot($slot, $svc, $port) {
  $dir = Join-Path $root $slot
  sc.exe stop $svc | Out-Null
  $st = Wait-Stopped $svc
  robocopy $src $dir /MIR /NFL /NDL /NJH /NJS /NP /R:1 /W:1 /MT:16 | Out-Null
  $rc = $LASTEXITCODE
  [IO.File]::WriteAllText((Join-Path $dir 'IHUI_BUILD_SHA'), $commit, [Text.UTF8Encoding]::new($false))
  sc.exe start $svc | Out-Null
  $h = Wait-Health $port
  return "slot=$slot stopped=$st rc=$rc bid=" + (Get-Content (Join-Path $dir 'BUILD_ID') -ErrorAction SilentlyContinue) + " health=$h"
}
"green: " + (Install-Slot '.next-green' 'IHUI-WEB-GREEN' 8852)
"blue: " + (Install-Slot '.next-blue' 'IHUI-WEB-BLUE' 8851)
$json = '{"active":"blue","blue":8851,"green":8852,"updatedAt":"' + (Get-Date -Format o) + '"}'
foreach ($p in @('D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json', 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen-runtime.json', 'D:\DevEnv\ihui-prod\deploy\web-bluegreen.json')) {
  $tmp = "$p.tmp"; [IO.File]::WriteAllText($tmp, $json); Move-Item -Force $tmp $p
}
"state=" + ((Get-Content 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json' -Raw) -replace '\s+', ' ')
Start-Sleep -Seconds 3
foreach ($port in 8851, 8852, 8801) { try { $c = (Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 30).StatusCode } catch { $c = 'ERR' }; "health$port=$c" }
"--- redirect check on 8801 ---"
try {
  $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/edu/courses' -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 20 -ErrorAction Stop
  "edu_status=" + $r.StatusCode + " loc=" + $r.Headers['Location']
} catch {
  $resp = $_.Exception.Response
  if ($resp) { "edu_status=" + [int]$resp.StatusCode + " loc=" + $resp.Headers['Location'] } else { "edu_err=" + $_.Exception.Message }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
