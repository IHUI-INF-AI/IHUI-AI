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
