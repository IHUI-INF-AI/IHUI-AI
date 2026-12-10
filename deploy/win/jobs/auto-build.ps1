$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$tmpDist = '.next-build'
$env:IHUI_BUILD_DIST = $tmpDist
$env:IHUI_TURBOPACK_ROOT = 'D:\'
$env:IHUI_SKIP_TS_CHECK = '1'
$env:NODE_OPTIONS = '--max-old-space-size=12288'

$lockPath = 'D:\DevEnv\ihui-jobs\.build.lock'
$lockHandle = $null
for ($i = 0; $i -lt 2; $i++) {
  try { $lockHandle = [IO.File]::Open($lockPath, 'CreateNew', 'Write', 'None'); break }
  catch {
    $info = @(Get-Content $lockPath -ErrorAction SilentlyContinue)
    $stale = $false
    if ($info.Count -ge 1 -and $info[0]) {
      $p0 = $info[0].Trim()
      if (-not (Get-Process -Id $p0 -ErrorAction SilentlyContinue)) { $stale = $true }
      elseif ($info.Count -ge 2 -and $info[1]) { try { if (((Get-Date) - [datetime]$info[1].Trim()).TotalMinutes -gt 45) { $stale = $true } } catch { } }
    } else { $stale = $true }
    if ($stale) { Remove-Item $lockPath -Force -ErrorAction SilentlyContinue; continue }
    Write-Output ('BUILD_LOCKED ' + ($info -join ' | '))
    exit 28
  }
}
if (-not $lockHandle) { Write-Output 'BUILD_LOCKED no-handle'; exit 28 }
try { [IO.File]::WriteAllText($lockPath, ($PID.ToString() + "`n" + (Get-Date -Format o)), [Text.UTF8Encoding]::new($false)) } catch { }
try {
  Set-Location 'D:\IHUI-AI'
  & 'C:\Program Files\Git\cmd\git.exe' -C 'D:\IHUI-AI' rev-parse HEAD
  & 'C:\Program Files\PowerShell\7\pwsh.exe' -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\align-worktree-head.ps1'
  if ($LASTEXITCODE -ne 0) { Write-Output ('ALIGN_FAIL rc=' + $LASTEXITCODE); exit 26 }
  & 'C:\Program Files\PowerShell\7\pwsh.exe' -NoProfile -ExecutionPolicy Bypass -File 'D:\DevEnv\ihui-jobs\normalize-app-index.ps1'
  & 'C:\Windows\System32\robocopy.exe' 'D:\IHUI-AI\packages' 'D:\DevEnv\ihui-prod\packages' /MIR /XD node_modules dist .git .turbo /NFL /NDL /NJH /R:1 /W:1 /MT:16 | Out-Null
  if ($LASTEXITCODE -ge 8) { Write-Output ('SYNC_FAIL rc=' + $LASTEXITCODE); exit 24 }
  Set-Location 'D:\IHUI-AI\apps\web'
  if (Test-Path $tmpDist) { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $tmpDist + '"') 2>&1 | Out-Null }
  & 'D:\DevEnv\runtimes\node\node.exe' 'node_modules\next\dist\bin\next' build
  if ($LASTEXITCODE -ne 0) { Write-Output ('BUILD_FAIL rc=' + $LASTEXITCODE); exit 22 }
  if (-not (Test-Path (Join-Path $tmpDist 'BUILD_ID'))) { Write-Output 'BUILD_FAIL no-build-id'; exit 23 }
  $newBid = (Get-Content (Join-Path $tmpDist 'BUILD_ID') -Raw).Trim()
  if (Test-Path '.next-deploy') {
    try { [IO.Directory]::Move((Join-Path (Get-Location) '.next-deploy'), (Join-Path (Get-Location) ('.next-deploy.prev-' + $stamp))) }
    catch {
      $empty = 'C:\Windows\Temp\ihui-empty-dir'
      if (!(Test-Path $empty)) { New-Item -ItemType Directory -Path $empty -Force | Out-Null }
      robocopy $empty '.next-deploy' /MIR /NFL /NDL /NJH /NJS /NP | Out-Null
      & 'C:\Windows\System32\cmd.exe' /c 'rd /s /q ".next-deploy"' 2>&1 | Out-Null
    }
  }
  try { [IO.Directory]::Move((Join-Path (Get-Location) $tmpDist), (Join-Path (Get-Location) '.next-deploy')) }
  catch { Write-Output ('SWAP_FAIL ' + $_.Exception.Message); exit 25 }
  Get-ChildItem -Directory -Filter '.next-deploy.prev-*' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -Skip 2 | ForEach-Object { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $_.FullName + '"') 2>&1 | Out-Null }
  Get-ChildItem -Directory -Filter '.next-build-*' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -Skip 1 | ForEach-Object { & 'C:\Windows\System32\cmd.exe' /c ('rd /s /q "' + $_.FullName + '"') 2>&1 | Out-Null }
  Write-Output ('BUILD_OK bid=' + $newBid)
  exit 0
} finally {
  if ($lockHandle) { $lockHandle.Close() }
  Remove-Item $lockPath -Force -ErrorAction SilentlyContinue
}
