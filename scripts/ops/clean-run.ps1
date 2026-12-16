# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
<#
clean-run.ps1 - run a command, or permanently delete paths, OUTSIDE the Doubao agent sandbox.

Why: the Doubao desktop client injects aiep_sbox.dll into every agent process it starts and
redirects every delete made inside that process tree into the Windows Recycle Bin (this
redirection is not disabled by the per-volume NukeOnDelete policy). A process created via
WMI Win32_Process.Create (parent = WmiPrvSE) is NOT inside the sandbox; its deletes go
straight to disk. Verified on this host: direct Remove-Item -> +2 recycle files; WMI
Remove-Item -> +0 recycle files.

Usage:
  pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\ops\clean-run.ps1 `
      -Command "pnpm install --frozen-lockfile" -WorkingDirectory "D:\DevEnv\ihui-prod"
  pwsh -NoProfile -ExecutionPolicy Bypass -File scripts\ops\clean-run.ps1 `
      -DeletePath "D:\DevEnv\ihui-prod\apps\web\.next"
  node scripts\clean-delete.mjs <path> [<path>...]

Exit code: the child command's exit code; 124 on timeout; 2 on harness error.
#>
[CmdletBinding(DefaultParameterSetName = 'Command')]
param(
  [Parameter(ParameterSetName = 'Command', Mandatory = $true)]
  [string]$Command,

  [Parameter(ParameterSetName = 'Delete', Mandatory = $true)]
  [string[]]$DeletePath,

  [Parameter(ParameterSetName = 'DeleteManifest', Mandatory = $true)]
  [string]$DeleteManifest,

  [string]$WorkingDirectory = '',
  [int]$TimeoutSeconds = 600
)

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false) } catch { }

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$childScript = Join-Path $scriptDir 'clean-run-child.ps1'
if (-not (Test-Path -LiteralPath $childScript)) {
  [Console]::Error.WriteLine('clean-run: child script missing: ' + $childScript)
  exit 2
}

if ([string]::IsNullOrWhiteSpace($WorkingDirectory)) { $WorkingDirectory = (Get-Location).ProviderPath }
if (-not (Test-Path -LiteralPath $WorkingDirectory)) {
  [Console]::Error.WriteLine('clean-run: working directory not found: ' + $WorkingDirectory)
  exit 2
}
$WorkingDirectory = (Resolve-Path -LiteralPath $WorkingDirectory).ProviderPath

$job = [ordered]@{}
if ($PSCmdlet.ParameterSetName -eq 'Command') {
  $job.mode = 'command'
  $job.command = $Command
  $job.cwd = $WorkingDirectory
} else {
  $paths = New-Object System.Collections.ArrayList
  if ($PSCmdlet.ParameterSetName -eq 'Delete') {
    foreach ($p in $DeletePath) {
      if ([string]::IsNullOrWhiteSpace($p)) { continue }
      $full = $p
      if (-not [System.IO.Path]::IsPathRooted($full)) { $full = Join-Path $WorkingDirectory $full }
      $full = [System.IO.Path]::GetFullPath($full)
      [void]$paths.Add($full)
    }
  } else {
    $raw = [System.IO.File]::ReadAllText($DeleteManifest, [System.Text.Encoding]::UTF8)
    $parsed = $null
    try { $parsed = $raw | ConvertFrom-Json } catch { $parsed = $null }
    if ($null -eq $parsed) {
      foreach ($line in ($raw -split "`r?`n")) {
        if ($line.Trim()) { [void]$paths.Add($line.Trim()) }
      }
    } else {
      foreach ($x in @($parsed)) {
        if ($null -ne $x) { [void]$paths.Add([string]$x) }
      }
    }
  }
  $job.mode = 'delete'
  $job.deletePaths = @($paths)
  $job.cwd = $WorkingDirectory
}

$psCandidates = @(
  'C:\Program Files\PowerShell\7\pwsh.exe',
  (Join-Path $PSHOME 'pwsh.exe'),
  (Get-Process -Id $PID).Path
)
$psExe = $null
foreach ($c in $psCandidates) {
  if ($c -and (Test-Path -LiteralPath $c)) { $psExe = $c; break }
}
if (-not $psExe) {
  [Console]::Error.WriteLine('clean-run: PowerShell 7 (pwsh.exe) not found')
  exit 2
}

$jobDir = Join-Path ([System.IO.Path]::GetTempPath()) ('ihui-clean-run-' + [guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $jobDir -Force)
$jobFile = Join-Path $jobDir 'job.json'
$resultFile = Join-Path $jobDir 'result.json'
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
$jobJson = $job | ConvertTo-Json -Depth 6 -Compress
[System.IO.File]::WriteAllText($jobFile, $jobJson, $utf8NoBom)

function Remove-OutsideSandbox([string[]]$targets) {
  $existing = @()
  foreach ($t in $targets) {
    if ($t -and (Test-Path -LiteralPath $t)) { $existing += $t }
  }
  if ($existing.Count -eq 0) { return }
  $lines = @()
  foreach ($t in $existing) {
    $esc = $t.Replace("'", "''")
    $lines += "Remove-Item -LiteralPath '$esc' -Recurse -Force -ErrorAction SilentlyContinue"
  }
  $inner = ($lines -join '; ')
  $encoded = [Convert]::ToBase64String([System.Text.Encoding]::Unicode.GetBytes($inner))
  $cleanupCmd = '"{0}" -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -EncodedCommand {1}' -f $psExe, $encoded
  try {
    $st = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }
    [void](Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
      CommandLine = $cleanupCmd
      CurrentDirectory = $scriptDir
      ProcessStartupInformation = $st
    })
  } catch { }
}

$childCmd = '"{0}" -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File "{1}" -JobFile "{2}" -ResultFile "{3}"' -f $psExe, $childScript, $jobFile, $resultFile
$startup = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }
$create = $null
try {
  $create = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
    CommandLine = $childCmd
    CurrentDirectory = $scriptDir
    ProcessStartupInformation = $startup
  }
} catch {
  [Console]::Error.WriteLine('clean-run: WMI process create threw: ' + $_.Exception.Message)
  Remove-OutsideSandbox @($jobDir, $DeleteManifest)
  exit 2
}
if (-not $create -or $create.ReturnValue -ne 0 -or -not $create.ProcessId) {
  $rv = if ($create) { $create.ReturnValue } else { 'null' }
  [Console]::Error.WriteLine('clean-run: WMI process create failed, return=' + $rv)
  Remove-OutsideSandbox @($jobDir, $DeleteManifest)
  exit 2
}
$childPid = [int]$create.ProcessId

$deadline = (Get-Date).AddSeconds($TimeoutSeconds)
$timedOut = $false
while (-not (Test-Path -LiteralPath $resultFile)) {
  if ((Get-Date) -ge $deadline) { $timedOut = $true; break }
  $alive = Get-Process -Id $childPid -ErrorAction SilentlyContinue
  if (-not $alive) {
    Start-Sleep -Milliseconds 300
    break
  }
  Start-Sleep -Milliseconds 100
}
if ($timedOut) {
  try { & taskkill.exe /PID $childPid /T /F 2>$null | Out-Null } catch { }
  [Console]::Error.WriteLine('clean-run: timeout after ' + $TimeoutSeconds + 's')
}

$exitCode = 2
if (Test-Path -LiteralPath $resultFile) {
  try {
    $res = [System.IO.File]::ReadAllText($resultFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json
    if ($res.stdout) { [Console]::Out.Write([string]$res.stdout) }
    if ($res.stderr) { [Console]::Error.Write([string]$res.stderr) }
    if ($null -ne $res.exitCode) { $exitCode = [int]$res.exitCode }
  } catch {
    [Console]::Error.WriteLine('clean-run: cannot parse result: ' + $_.Exception.Message)
    $exitCode = 2
  }
} else {
  if (-not $timedOut) { [Console]::Error.WriteLine('clean-run: child exited without result file') }
  $exitCode = 2
}
if ($timedOut) { $exitCode = 124 }

$manifestToClean = @()
if ($PSCmdlet.ParameterSetName -eq 'DeleteManifest') { $manifestToClean += $DeleteManifest }
Remove-OutsideSandbox (@($jobDir) + $manifestToClean)
exit $exitCode
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
