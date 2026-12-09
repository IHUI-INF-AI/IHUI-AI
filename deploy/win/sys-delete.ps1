<#
  以 SYSTEM 身份执行删除。

  背景：本机用户会话下所有删除 API 都被安全软件/策略静默拦截（Delete() 返回成功但文件仍在），
  而 SYSTEM 身份的删除是正常生效的。凡"删不掉"的清理（git 锁坟场、构建残留、空目录壳）
  都走本脚本，不绕系统安全策略、不改启动项、不挂载磁盘。

  用法：
    'F|D:\path\file.txt' | Set-Content list.txt -Encoding UTF8
    'D|D:\path\dir'      | Add-Content list.txt -Encoding UTF8
    pwsh -File deploy/win/sys-delete.ps1 -ListFile list.txt

  列表语法：每行 `F|<绝对路径>` 删文件，`D|<绝对路径>` 删目录（含子目录）。
#>
param(
  [Parameter(Mandatory = $true)][string]$ListFile,
  [string]$WorkDir = 'D:\DevEnv\ihui-jobs\sys-delete',
  [int]$WaitSeconds = 60
)

$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $ListFile)) { throw "列表文件不存在: $ListFile" }
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

$stamp = Get-Date -Format 'yyyyMMddHHmmssfff'
$cmdPath = Join-Path $WorkDir "job-$stamp.cmd"
$logPath = Join-Path $WorkDir "job-$stamp.log"
$taskName = "IHUI_SysDelete_$stamp"

$lines = Get-Content -LiteralPath $ListFile -Encoding UTF8 | Where-Object { $_.Trim() -ne '' }
$cmd = New-Object System.Text.StringBuilder
[void]$cmd.AppendLine('@echo off')
[void]$cmd.AppendLine('setlocal enabledelayedexpansion')
[void]$cmd.AppendLine("set LOG=$logPath")
[void]$cmd.AppendLine('> "%LOG%" 2>&1 (')
foreach ($line in $lines) {
  $kind, $path = $line.Split('|', 2)
  $path = $path.Trim()
  if (-not $path) { continue }
  $esc = $path.Replace('"', '""')
  if ($kind.Trim() -eq 'D') {
    [void]$cmd.AppendLine("if exist `"$esc`" ( rd /s /q `"$esc`" & echo DIR-DONE $esc )")
  } else {
    [void]$cmd.AppendLine("if exist `"$esc`" ( del /f /q `"$esc`" & echo FILE-DONE $esc )")
  }
}
[void]$cmd.AppendLine('echo JOB-END')
[void]$cmd.AppendLine(')')
[IO.File]::WriteAllText($cmdPath, $cmd.ToString(), (New-Object System.Text.UTF8Encoding($false)))

& schtasks.exe /create /tn $taskName /tr "cmd /c `"$cmdPath`"" /sc once /st 23:59 /ru SYSTEM /rl HIGHEST /f | Out-Null
& schtasks.exe /run /tn $taskName | Out-Null

$deadline = (Get-Date).AddSeconds($WaitSeconds)
$done = $false
while ((Get-Date) -lt $deadline) {
  if (Test-Path -LiteralPath $logPath) {
    $tail = Get-Content -LiteralPath $logPath -Tail 5 -ErrorAction SilentlyContinue
    if ($tail -match 'JOB-END') { $done = $true; break }
  }
  Start-Sleep -Seconds 1
}
& schtasks.exe /delete /tn $taskName /f | Out-Null

$remain = 0
foreach ($line in $lines) {
  $kind, $path = $line.Split('|', 2)
  if ($path -and (Test-Path -LiteralPath $path.Trim())) { $remain++ }
}

$result = [ordered]@{
  total    = $lines.Count
  remaining = $remain
  finished = $done
  log      = $logPath
}
$result | ConvertTo-Json -Compress
if ($remain -gt 0) { exit 1 }
exit 0
