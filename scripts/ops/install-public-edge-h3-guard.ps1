# 注册公网 HTTP/3 本地守护计划任务（每 2 分钟，SYSTEM 无窗口运行 wscript //B）。
# 可重复执行：同名任务幂等覆盖；不修改任何业务数据。
$ErrorActionPreference = 'Stop'
$id = [Security.Principal.WindowsIdentity]::GetCurrent()
$principalCheck = New-Object Security.Principal.WindowsPrincipal($id)
if (-not $principalCheck.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  throw '需要管理员权限运行。'
}
$vbs = Join-Path $PSScriptRoot 'watch-public-edge-h3-hidden.vbs'
if (-not (Test-Path -LiteralPath $vbs)) { throw "缺少 $vbs" }
$taskName = 'IHUI-PublicEdgeH3Guard'
$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ('//B "' + $vbs + '"')
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 2)
$principal = New-ScheduledTaskPrincipal -UserId 'NT AUTHORITY\SYSTEM' -LogonType ServiceAccount -RunLevel Highest
$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 2) -MultipleInstances IgnoreNew
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings -Force | Out-Null
Write-Host "已注册计划任务 $taskName（每 2 分钟）"