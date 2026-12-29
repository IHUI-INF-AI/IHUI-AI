# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

<#
  以 SYSTEM 身份运行一个 PowerShell 脚本，并把输出落日志。

  背景：本机用户会话下删除/重命名之外的清理被安全软件静默拦截，git 自身清理锁文件因此失败，
  锁文件越积越多，进而报 "Another git process seems to be running"。凡是 git 写操作
  （merge/commit/push/reset/fetch）都应走本脚本，在 SYSTEM 上下文里跑，锁才能被正常清理。

  用法：
    pwsh -File deploy/win/sys-run.ps1 -TargetScript D:\DevEnv\msg-git-merge.ps1
#>
param(
  [Parameter(Mandatory = $true)][string]$TargetScript,
  [string]$WorkDir = 'D:\DevEnv\ihui-jobs\sys-run',
  [int]$WaitSeconds = 300
)

$ErrorActionPreference = 'Stop'

# 会话令牌通常是 UAC 过滤后的 Medium 完整性：直接执行 schtasks /ru SYSTEM 会被 Access denied 拒绝。
# 本机 UAC 已配置为管理员静默提权，这里先以提升后的令牌重入自身（隐藏窗口），再把目标脚本交给
# SYSTEM 计划任务执行；父进程只负责等待、回显提升后子进程的输出并透传退出码。
$principal = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  $resolvedTarget = (Resolve-Path -LiteralPath $TargetScript -ErrorAction Stop).Path
  if (-not [IO.Path]::IsPathRooted($WorkDir)) { $WorkDir = [IO.Path]::GetFullPath($WorkDir) }
  $psExe = Join-Path $env:ProgramFiles 'PowerShell\7\pwsh.exe'
  if (-not (Test-Path -LiteralPath $psExe)) {
    $psExe = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
  }
  $elevStamp = Get-Date -Format 'yyyyMMddHHmmssfff'
  $elevOut = Join-Path ([IO.Path]::GetTempPath()) "ihui-sys-run-elev-$elevStamp.log"
  $inner = "& '$($PSCommandPath -replace "'", "''")' -TargetScript '$($resolvedTarget -replace "'", "''")' -WorkDir '$($WorkDir -replace "'", "''")' -WaitSeconds $WaitSeconds *> '$($elevOut -replace "'", "''")'; exit `$LASTEXITCODE"
  $encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($inner))
  $p = Start-Process -FilePath $psExe -ArgumentList @('-NoProfile', '-WindowStyle', 'Hidden', '-EncodedCommand', $encoded) -WorkingDirectory (Get-Location).Path -Verb RunAs -WindowStyle Hidden -PassThru -Wait
  if (Test-Path -LiteralPath $elevOut) {
    Get-Content -LiteralPath $elevOut -Encoding UTF8
    Remove-Item -LiteralPath $elevOut -Force -ErrorAction SilentlyContinue
  }
  exit $p.ExitCode
}

if (-not (Test-Path -LiteralPath $TargetScript)) { throw "目标脚本不存在: $TargetScript" }
New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null

$stamp = Get-Date -Format 'yyyyMMddHHmmssfff'
$cmdPath = Join-Path $WorkDir "run-$stamp.cmd"
$logPath = Join-Path $WorkDir "run-$stamp.log"
$taskName = "IHUI_SysRun_$stamp"

$cmd = @"
@echo off
pwsh -NoProfile -ExecutionPolicy Bypass -File "$TargetScript" > "$logPath" 2>&1
echo RUN-END >> "$logPath"
"@
[IO.File]::WriteAllText($cmdPath, $cmd, (New-Object System.Text.UTF8Encoding($false)))

& schtasks.exe /create /tn $taskName /tr "cmd /c `"$cmdPath`"" /sc once /st 23:59 /ru SYSTEM /rl HIGHEST /f | Out-Null
& schtasks.exe /run /tn $taskName | Out-Null

$deadline = (Get-Date).AddSeconds($WaitSeconds)
$done = $false
while ((Get-Date) -lt $deadline) {
  if (Test-Path -LiteralPath $logPath) {
    if ((Get-Content -LiteralPath $logPath -Tail 3 -ErrorAction SilentlyContinue) -match 'RUN-END') { $done = $true; break }
  }
  Start-Sleep -Seconds 1
}
& schtasks.exe /delete /tn $taskName /f | Out-Null

Get-Content -LiteralPath $logPath -ErrorAction SilentlyContinue
if (-not $done) { "[未在 $WaitSeconds 秒内完成] 日志: $logPath"; exit 2 }
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
