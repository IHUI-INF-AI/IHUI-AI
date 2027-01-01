# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
param(
  [Parameter(Mandatory = $true)][string]$JobFile,
  [Parameter(Mandatory = $true)][string]$ResultFile
)

$ErrorActionPreference = 'Stop'

function Write-Result($obj) {
  $json = $obj | ConvertTo-Json -Depth 8 -Compress
  $enc = New-Object System.Text.UTF8Encoding($false)
  [System.IO.File]::WriteAllText($ResultFile, $json, $enc)
}

$exitCode = 2
$stdout = ''
$stderr = ''
$deleted = 0
$failed = 0

try {
  $job = [System.IO.File]::ReadAllText($JobFile, [System.Text.Encoding]::UTF8) | ConvertFrom-Json

  if ($job.mode -eq 'delete') {
    # 高速递归删除：逐层清掉只读/隐藏属性后用 .NET 原生 API 删除；遇到嵌套符号链接只删链接本身。
    # 实测 PowerShell Remove-Item 对含数千只读文件的目录要几十秒，原生递归可把整批 TEMP 清理压到分钟级。
    if (-not ('IhuiFastDelete' -as [type])) {
      Add-Type -TypeDefinition @'
using System;
using System.IO;
public static class IhuiFastDelete {
  public static void Delete(string path) {
    var attrs = File.GetAttributes(path);
    bool isDir = (attrs & FileAttributes.Directory) != 0;
    bool isLink = (attrs & FileAttributes.ReparsePoint) != 0;
    if (isDir) {
      if (!isLink) {
        var entries = Directory.GetFileSystemEntries(path);
        foreach (var entry in entries) { Delete(entry); }
      }
      File.SetAttributes(path, FileAttributes.Normal);
      Directory.Delete(path, false);
    } else {
      if ((attrs & FileAttributes.ReadOnly) != 0) {
        File.SetAttributes(path, attrs & ~FileAttributes.ReadOnly);
      }
      File.Delete(path);
    }
  }
}
'@
    }
    $errs = New-Object System.Collections.ArrayList
    foreach ($raw in @($job.deletePaths)) {
      if ([string]::IsNullOrWhiteSpace($raw)) { continue }
      $p = [string]$raw
      try { $p = [System.IO.Path]::GetFullPath($p) } catch { }
      $low = $p.ToLowerInvariant()
      $isWinTempChild = $low.StartsWith('c:\windows\temp\')
      $blocked = ($p -match '^[A-Za-z]:\\?$') -or
        (($low -eq 'c:\windows' -or $low.StartsWith('c:\windows\')) -and -not $isWinTempChild) -or
        ($low -eq 'c:\program files') -or $low.StartsWith('c:\program files\') -or
        ($low -eq 'c:\program files (x86)') -or $low.StartsWith('c:\program files (x86)\') -or
        ($low -eq 'c:\users') -or ($low -eq 'c:\programdata') -or ($low -eq 'c:\')
      if ($blocked) {
        [void]$errs.Add('refused-unsafe-path: ' + $p)
        $failed++
        continue
      }
      $isFile = [System.IO.File]::Exists($p)
      $isDir = [System.IO.Directory]::Exists($p)
      if (-not $isFile -and -not $isDir) { continue }
      $attempts = 0
      $ok = $false
      $lastErr = ''
      while ($attempts -lt 3 -and -not $ok) {
        $attempts++
        try {
          if ([System.IO.File]::Exists($p)) {
            [System.IO.File]::SetAttributes($p, [System.IO.FileAttributes]::Normal)
            [System.IO.File]::Delete($p)
            $ok = $true
          } else {
            $attrs = [System.IO.File]::GetAttributes($p)
            $isLink = (($attrs -band [System.IO.FileAttributes]::ReparsePoint) -eq [System.IO.FileAttributes]::ReparsePoint)
            if ($isLink) {
              [System.IO.Directory]::Delete($p, $false)
              $ok = $true
            } else {
              $lp = $p
              if ($lp.Length -ge 240 -and -not $lp.StartsWith('\\?\')) { $lp = '\\?\' + $lp }
              [IhuiFastDelete]::Delete($lp)
              $ok = $true
            }
          }
        } catch {
          $lastErr = $_.Exception.Message
          Start-Sleep -Milliseconds 150
        }
      }
      if ($ok) {
        $deleted++
      } else {
        $failed++
        [void]$errs.Add('delete-failed: ' + $p + ' :: ' + $lastErr)
      }
    }
    $stderr = ($errs -join "`n")
    $exitCode = if ($failed -gt 0) { 1 } else { 0 }
    Write-Result @{ exitCode = $exitCode; stdout = $stdout; stderr = $stderr; deleted = $deleted; failed = $failed }
  } else {
    $cwd = [string]$job.cwd
    if (-not $cwd -or -not (Test-Path -LiteralPath $cwd)) { $cwd = (Get-Location).ProviderPath }
    $cmdExe = $env:ComSpec
    if (-not $cmdExe -or -not (Test-Path -LiteralPath $cmdExe)) {
      $cmdExe = Join-Path $env:SystemRoot 'System32\cmd.exe'
    }
    $psi = New-Object System.Diagnostics.ProcessStartInfo
    $psi.FileName = $cmdExe
    $psi.Arguments = '/d /s /c "chcp 65001>nul && ' + [string]$job.command + '"'
    $psi.WorkingDirectory = $cwd
    $psi.UseShellExecute = $false
    $psi.CreateNoWindow = $true
    $psi.RedirectStandardOutput = $true
    $psi.RedirectStandardError = $true
    $psi.StandardOutputEncoding = [System.Text.Encoding]::UTF8
    $psi.StandardErrorEncoding = [System.Text.Encoding]::UTF8
    $proc = [System.Diagnostics.Process]::Start($psi)
    $outTask = $proc.StandardOutput.ReadToEndAsync()
    $errTask = $proc.StandardError.ReadToEndAsync()
    $proc.WaitForExit()
    $stdout = $outTask.Result
    $stderr = $errTask.Result
    $exitCode = $proc.ExitCode
    Write-Result @{ exitCode = $exitCode; stdout = $stdout; stderr = $stderr; deleted = 0; failed = 0 }
  }
} catch {
  $stderr = 'clean-run-child: ' + $_.Exception.Message
  try { Write-Result @{ exitCode = 2; stdout = $stdout; stderr = $stderr; deleted = $deleted; failed = $failed } } catch { }
  exit 2
}
exit $exitCode
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
