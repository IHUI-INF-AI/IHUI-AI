# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

$ErrorActionPreference = 'Stop'
$root = 'D:\DevEnv\ihui-prod'
$web = Join-Path $root 'apps\web'
$log = Join-Path $root 'deploy\win\.build-web-blue.out.log'
$nodeDir = 'D:\DevEnv\runtimes\node'
$pnpmCli = 'D:\DevEnv\tools\npm-global\node_modules\pnpm\bin\pnpm.mjs'
$env:PATH = "$nodeDir;D:\DevEnv\tools\npm-global;$env:PATH"
$env:NEXT_PUBLIC_API_BASE_URL = ''
$env:NEXT_PUBLIC_WS_BASE_URL = ''
$env:NEXT_TELEMETRY_DISABLED = '1'

function Note($m) {
  $line = "[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $m
  Add-Content -Path $log -Value $line -Encoding UTF8
}

Set-Content -Path $log -Value "[$(Get-Date -Format 'HH:mm:ss')] BUILD WEB BLUE START" -Encoding UTF8
try {
  Set-Location $web
  Note 'pnpm build ...'
  & $nodeDir\node.exe $pnpmCli build *>> $log
  if ($LASTEXITCODE -ne 0) { throw "pnpm build exit=$LASTEXITCODE" }
  Note 'build ok'

  $dist = Join-Path $web '.next'
  if (-not (Test-Path (Join-Path $dist 'BUILD_ID'))) { throw 'no .next/BUILD_ID' }
  Note ("build id = " + (Get-Content (Join-Path $dist 'BUILD_ID')))

  $blue = Join-Path $web '.next-blue'
  $bak = Join-Path $web '.next-blue.pre-start-orch'
  Note 'stop IHUI-WEB-BLUE'
  Stop-Service -Name 'IHUI-WEB-BLUE' -Force -ErrorAction SilentlyContinue
  Start-Sleep -Seconds 3
  if (Test-Path $bak) { Remove-Item $bak -Recurse -Force }
  if (Test-Path $blue) { Move-Item $blue $bak }
  Copy-Item $dist $blue -Recurse -Force
  Note 'dist copied to .next-blue'
  Start-Service -Name 'IHUI-WEB-BLUE'
  Start-Sleep -Seconds 12

  $ok = $false
  for ($i = 0; $i -lt 10; $i++) {
    try {
      $r = Invoke-WebRequest 'http://127.0.0.1:8851/start' -UseBasicParsing -TimeoutSec 10
      if ($r.StatusCode -eq 200 -and $r.Content -match '写一篇关于AI超级App的公众号文章') {
        $ok = $true
        break
      }
    } catch {}
    Start-Sleep -Seconds 3
  }
  if (-not $ok) { throw 'blue 8851 health/marker fail' }
  Note 'blue 8851 healthy with new /start'

  $state = Join-Path $root 'deploy\run\web-bluegreen.json'
  $json = '{"active":"blue","blue":8851,"green":8852,"updatedAt":"' + (Get-Date -Format 'o') + '"}'
  $tmp = "$state.tmp-start-orch"
  [IO.File]::WriteAllText($tmp, $json, (New-Object Text.UTF8Encoding($false)))
  Move-Item -Force $tmp $state
  Note 'active switched to blue'
  Note 'DONE'
} catch {
  Note ("FAIL " + $_.Exception.Message)
  try {
    Stop-Service -Name 'IHUI-WEB-BLUE' -Force -ErrorAction SilentlyContinue
    $blue = Join-Path $web '.next-blue'
    $bak = Join-Path $web '.next-blue.pre-start-orch'
    if (Test-Path $blue) { Remove-Item $blue -Recurse -Force }
    if (Test-Path $bak) { Move-Item $bak $blue }
    Start-Service -Name 'IHUI-WEB-BLUE'
  } catch {}
  exit 1
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
