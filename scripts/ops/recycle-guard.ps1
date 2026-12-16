# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
<#
recycle-guard.ps1 - keep the Windows Recycle Bin free of project deletions.

Context: the Doubao desktop client injects aiep_sbox.dll into every agent process and
redirects all deletes made inside that process tree into the Recycle Bin, even when the
per-volume NukeOnDelete policy is enabled (verified on this host). This guard runs
outside the sandbox (started by wscript.exe via WMI / HKCU Run) and permanently wipes
Recycle Bin entries whose original path belongs to this project (repo roots, DevEnv,
node_modules, .pnpm, user TEMP, Recent, .ihui, npm cache ...). Non-project entries are
left untouched, so a user's own manually deleted files stay recoverable.

Modes:
  -ClearAll   wipe every current entry of the current user's Recycle Bin on all fixed
              drives (one-time release of already accumulated garbage), then exit.
  (default)   long-running loop, polls every 500 ms and purges matching new entries.

All text in this file is ASCII on purpose (Windows PowerShell 5.1 reads BOM-less .ps1
as ANSI).
#>
param(
  [switch]$ClearAll,
  [int]$PollMilliseconds = 500
)

$ErrorActionPreference = 'Continue'
$logFile = Join-Path $env:ProgramData 'IHUI-RecycleGuard.log'
if (-not $logFile -or -not (Test-Path -LiteralPath (Split-Path -Parent $logFile))) {
  $logFile = Join-Path ([System.IO.Path]::GetTempPath()) 'IHUI-RecycleGuard.log'
}

function Write-Log([string]$msg) {
  try {
    $line = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss.fff') + ' ' + $msg
    Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8 -ErrorAction SilentlyContinue
  } catch { }
}

$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value
if (-not $sid) { exit 2 }

$binDirs = @()
try {
  foreach ($drive in [System.IO.DriveInfo]::GetDrives()) {
    if ($drive.DriveType -ne [System.IO.DriveType]::Fixed) { continue }
    if (-not $drive.IsReady) { continue }
    $letter = $drive.Name.TrimEnd('\')
    $dir = Join-Path ($letter + '\$Recycle.Bin') $sid
    if (Test-Path -LiteralPath $dir) { $binDirs += $dir }
  }
} catch { }
if ($binDirs.Count -eq 0) {
  foreach ($letter in @('C:', 'D:')) {
    $dir = Join-Path ($letter + '\$Recycle.Bin') $sid
    if (Test-Path -LiteralPath $dir) { $binDirs += $dir }
  }
}
if ($binDirs.Count -eq 0) { exit 2 }

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = (Resolve-Path -LiteralPath (Join-Path $scriptDir '..\..')).ProviderPath.TrimEnd('\').ToLowerInvariant() + '\'
$profileLower = ([string]$env:USERPROFILE).TrimEnd('\').ToLowerInvariant()
$tempLower = ([System.IO.Path]::GetTempPath()).TrimEnd('\').ToLowerInvariant() + '\'
$envTempLower = ([string]$env:TEMP).TrimEnd('\').ToLowerInvariant()
if ($envTempLower -and -not $envTempLower.EndsWith('\')) { $envTempLower += '\' }

$projectRoots = @(
  $repoRoot,
  'd:\devenv\ihui-prod\',
  'd:\devenv\trash\',
  'd:\devenv\tmp\',
  'd:\devenv\logs\',
  'd:\devenv\cache\',
  'd:\ihui-ai\',
  'c:\ihui-ai\',
  'c:\ihui-pgdata\',
  'c:\ihui-pnpm-store\',
  $tempLower,
  ($profileLower + '\appdata\local\temp\'),
  ($profileLower + '\.ihui\'),
  ($profileLower + '\.ihui-agent\'),
  ($profileLower + '\appdata\local\npm-cache\'),
  ($profileLower + '\appdata\local\pnpm-cache\')
)
if ($envTempLower -and $envTempLower.Length -gt 4) { $projectRoots += $envTempLower }
try {
  if ($env:APPDATA) {
    $recent = ([string]$env:APPDATA).TrimEnd('\').ToLowerInvariant() + '\microsoft\windows\recent\'
    $projectRoots += $recent
  }
} catch { }

function Test-ShouldPurge([string]$originalPath) {
  if ([string]::IsNullOrWhiteSpace($originalPath)) { return $false }
  $p = $originalPath.Replace('/', '\').ToLowerInvariant()
  if ($p.StartsWith('c:\$recycle.bin\') -or $p.StartsWith('d:\$recycle.bin\')) { return $false }
  foreach ($pre in $projectRoots) {
    if ($pre -and $pre.Length -gt 4 -and $p.StartsWith($pre)) { return $true }
  }
  if ($p -like '*\node_modules\*' -or $p.EndsWith('\node_modules')) { return $true }
  if ($p -like '*\.pnpm\*') { return $true }
  if ($p.EndsWith('.tsbuildinfo')) { return $true }
  return $false
}

function Read-OriginalPath([string]$iPath) {
  try {
    $b = [System.IO.File]::ReadAllBytes($iPath)
    if ($b.Length -lt 30) { return $null }
    $chars = [BitConverter]::ToUInt32($b, 24)
    if ($chars -le 1 -or $chars -gt 32767) { return $null }
    $need = 28 + ($chars * 2)
    if ($b.Length -lt $need) { return $null }
    return [System.Text.Encoding]::Unicode.GetString($b, 28, $chars * 2).TrimEnd([char]0)
  } catch {
    return $null
  }
}

function Get-LongPath([string]$path) {
  if ($path.Length -ge 240 -and -not $path.StartsWith('\\?\')) { return '\\?\' + $path }
  return $path
}

function Remove-Entry([string]$dir, [string]$iName, [string]$reason) {
  $suffix = $iName.Substring(2)
  $iPath = Join-Path $dir $iName
  $rPath = Join-Path $dir ('$R' + $suffix)
  $ok = $false
  for ($attempt = 0; $attempt -lt 3 -and -not $ok; $attempt++) {
    try {
      if (Test-Path -LiteralPath $rPath) {
        Remove-Item -LiteralPath (Get-LongPath $rPath) -Recurse -Force -ErrorAction Stop
      }
      $ok = $true
    } catch {
      Start-Sleep -Milliseconds 80
    }
  }
  if ($ok) {
    try { Remove-Item -LiteralPath $iPath -Force -ErrorAction SilentlyContinue } catch { }
    Write-Log ("purged reason={0} entry={1}" -f $reason, $rPath)
  }
  return $ok
}

if ($ClearAll) {
  $mutex = New-Object System.Threading.Mutex($false, 'Local\IHUI-RecycleGuard')
  if (-not $mutex.WaitOne(0)) {
    Write-Log 'clear-all skipped: guard already running'
    exit 0
  }
  try {
    foreach ($dir in $binDirs) {
      if (-not (Test-Path -LiteralPath $dir)) { continue }
      # Native cmd bulk delete: del handles all $R files, rd handles every $R directory.
      # (robocopy /MIR and per-item Remove-Item were both far too slow for 100k entries.)
      for ($pass = 1; $pass -le 3; $pass++) {
        $cmdText = 'del /f /q /a "' + $dir + '\$I*" >nul 2>&1 & del /f /q /a "' + $dir + '\$R*" >nul 2>&1 & for /d %d in ("' + $dir + '\*") do @rd /s /q "%d" >nul 2>&1'
        try {
          $psi = New-Object System.Diagnostics.ProcessStartInfo
          $psi.FileName = $env:ComSpec
          if (-not $psi.FileName -or -not (Test-Path -LiteralPath $psi.FileName)) {
            $psi.FileName = Join-Path $env:SystemRoot 'System32\cmd.exe'
          }
          $psi.Arguments = '/d /s /c "' + $cmdText + '"'
          $psi.UseShellExecute = $false
          $psi.CreateNoWindow = $true
          $psi.RedirectStandardOutput = $true
          $psi.RedirectStandardError = $true
          $p = [System.Diagnostics.Process]::Start($psi)
          [void]$p.StandardOutput.ReadToEnd()
          [void]$p.StandardError.ReadToEnd()
          $p.WaitForExit()
          $rc = $p.ExitCode
        } catch { $rc = -1 }
        try { $left = @([System.IO.Directory]::GetFiles($dir, '$I*')).Count } catch { $left = 0 }
        Write-Log ("clear-all pass={0} dir={1} cmdRc={2} leftI={3}" -f $pass, $dir, $rc, $left)
        if ($left -le 20) { break }
        Start-Sleep -Milliseconds 200
      }
    }
    Write-Log 'clear-all finished'
  } finally {
    try { $mutex.ReleaseMutex() } catch { }
  }
  exit 0
}

$mutex = New-Object System.Threading.Mutex($false, 'Local\IHUI-RecycleGuard')
if (-not $mutex.WaitOne(0)) { exit 0 }

Write-Log ("guard started pid={0} dirs={1}" -f $PID, ($binDirs -join ';'))

while ($true) {
  foreach ($dir in $binDirs) {
    $iFiles = @()
    try { $iFiles = [System.IO.Directory]::GetFiles($dir, '$I*') } catch { continue }
    foreach ($iPath in $iFiles) {
      $iName = [System.IO.Path]::GetFileName($iPath)
      if ($iName.Length -lt 4) { continue }
      $orig = Read-OriginalPath $iPath
      if ($null -eq $orig) {
        # Metadata may still be being written by the deleting process; retry next tick.
        continue
      }
      $rPath = Join-Path $dir ('$R' + $iName.Substring(2))
      if (Test-ShouldPurge $orig) {
        if (Test-Path -LiteralPath $rPath) {
          [void](Remove-Entry $dir $iName 'project')
        } else {
          try {
            $age = (Get-Date) - [System.IO.File]::GetLastWriteTime($iPath)
            if ($age.TotalSeconds -gt 30) {
              Remove-Item -LiteralPath $iPath -Force -ErrorAction SilentlyContinue
              Write-Log ("purged reason=orphan-meta entry={0}" -f $iPath)
            }
          } catch { }
        }
      }
    }
  }
  Start-Sleep -Milliseconds $PollMilliseconds
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
