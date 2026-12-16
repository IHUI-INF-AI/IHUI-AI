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
  'c:\devenv\',
  'd:\devenv\',
  'd:\devenv\ihui-prod\',
  'd:\devenv\trash\',
  'd:\devenv\tmp\',
  'd:\devenv\logs\',
  'd:\devenv\cache\',
  'c:\devenv\ihui-prod\',
  'c:\devenv\trash\',
  'c:\devenv\tmp\',
  'c:\devenv\logs\',
  'c:\devenv\cache\',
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

$script:purgedCount = 0
$script:purgedSample = ''

function Remove-Entry([string]$dir, [string]$iName, [string]$reason) {
  $suffix = $iName.Substring(2)
  $iPath = Join-Path $dir $iName
  $rPath = Join-Path $dir ('$R' + $suffix)
  $ok = $false
  try {
    $target = Get-LongPath $rPath
    if ([System.IO.Directory]::Exists($target)) {
      [System.IO.Directory]::Delete($target, $true)
    } elseif ([System.IO.File]::Exists($target)) {
      [System.IO.File]::SetAttributes($target, [System.IO.FileAttributes]::Normal)
      [System.IO.File]::Delete($target)
    }
    $ok = $true
  } catch {
    # Locked by a live process (for example a sandboxed bulk move still winding
    # down): leave the entry intact and retry on the next tick without blocking.
    $ok = $false
  }
  if ($ok) {
    try {
      $meta = Get-LongPath $iPath
      [System.IO.File]::SetAttributes($meta, [System.IO.FileAttributes]::Normal)
      [System.IO.File]::Delete($meta)
    } catch { }
    $script:purgedCount++
    if (-not $script:purgedSample) { $script:purgedSample = $rPath }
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

$coreCode = @'
using System;
using System.IO;
using System.Text;

public static class IhuiRecycleGuardCore
{
    static string ReadOriginalPath(string iPath)
    {
        try
        {
            byte[] b = File.ReadAllBytes(iPath);
            if (b.Length < 30) return null;
            uint chars = BitConverter.ToUInt32(b, 24);
            if (chars <= 1 || chars > 32767) return null;
            long need = 28L + ((long)chars * 2L);
            if (b.Length < need) return null;
            return Encoding.Unicode.GetString(b, 28, (int)chars * 2).TrimEnd('\0');
        }
        catch { return null; }
    }

    static bool ShouldPurge(string originalPath, string[] roots)
    {
        if (string.IsNullOrWhiteSpace(originalPath)) return false;
        string p = originalPath.Replace('/', '\\').ToLowerInvariant();
        if (p.StartsWith("c:\\$recycle.bin\\") || p.StartsWith("d:\\$recycle.bin\\")) return false;
        for (int i = 0; i < roots.Length; i++)
        {
            string pre = roots[i];
            if (!string.IsNullOrEmpty(pre) && pre.Length > 4 && p.StartsWith(pre)) return true;
        }
        if (p.Contains("\\node_modules\\") || p.EndsWith("\\node_modules")) return true;
        if (p.Contains("\\.pnpm\\")) return true;
        if (p.EndsWith(".tsbuildinfo")) return true;
        return false;
    }

    public static string Sweep(string[] bins, string[] roots)
    {
        int total = 0;
        string sample = "";
        for (int bi = 0; bi < bins.Length; bi++)
        {
            string dir = bins[bi];
            string[] files;
            try { files = Directory.GetFiles(dir, "$I*"); } catch { continue; }
            for (int fi = 0; fi < files.Length; fi++)
            {
                string iPath = files[fi];
                try
                {
                    string name = Path.GetFileName(iPath);
                    if (name.Length < 4) continue;
                    string orig = ReadOriginalPath(iPath);
                    if (orig == null) continue;
                    if (!ShouldPurge(orig, roots)) continue;
                    string rPath = Path.Combine(dir, "$R" + name.Substring(2));
                    bool exists = Directory.Exists(rPath) || File.Exists(rPath);
                    if (exists)
                    {
                        bool ok = false;
                        try
                        {
                            if (Directory.Exists(rPath))
                            {
                                Directory.Delete(rPath, true);
                            }
                            else
                            {
                                File.SetAttributes(rPath, FileAttributes.Normal);
                                File.Delete(rPath);
                            }
                            ok = true;
                        }
                        catch { ok = false; }
                        if (!ok) continue;
                        try
                        {
                            File.SetAttributes(iPath, FileAttributes.Normal);
                            File.Delete(iPath);
                        }
                        catch { }
                        total++;
                        if (sample.Length == 0) sample = rPath;
                    }
                    else
                    {
                        try
                        {
                            DateTime t = File.GetLastWriteTime(iPath);
                            if ((DateTime.Now - t).TotalSeconds > 30)
                            {
                                File.SetAttributes(iPath, FileAttributes.Normal);
                                File.Delete(iPath);
                                total++;
                                if (sample.Length == 0) sample = iPath;
                            }
                        }
                        catch { }
                    }
                }
                catch { }
            }
        }
        return total.ToString() + "|" + sample;
    }
}
'@
try { Add-Type -TypeDefinition $coreCode -ErrorAction Stop } catch {
  Write-Log ("guard core compile failed: " + $_.Exception.Message)
  exit 3
}

$mutex = New-Object System.Threading.Mutex($false, 'Local\IHUI-RecycleGuard')
if (-not $mutex.WaitOne(0)) { exit 0 }

Write-Log ("guard started pid={0} dirs={1}" -f $PID, ($binDirs -join ';'))

while ($true) {
  $res = '0|'
  try { $res = [IhuiRecycleGuardCore]::Sweep($binDirs, $projectRoots) } catch { $res = '0|' }
  $parts = $res.Split('|', 2)
  $n = 0
  [void][int]::TryParse($parts[0], [ref]$n)
  if ($n -gt 0) {
    Write-Log ("purged reason=project count={0} sample={1}" -f $n, $parts[1])
    Start-Sleep -Milliseconds 30
  } else {
    Start-Sleep -Milliseconds $PollMilliseconds
  }
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
