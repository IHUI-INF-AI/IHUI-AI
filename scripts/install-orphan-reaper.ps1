# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
# ============================================================================
# 安装/更新“孤儿清道夫”计划任务: IHUI-Orphan-Reaper
# ----------------------------------------------------------------------------
#   - 每 2 分钟触发一次, 无限重复
#   - 以 SYSTEM 身份最高权限运行(session 0, 无桌面窗口):
#       只有 SYSTEM/elevated 才读得到 SYSTEM 部署链进程的 CommandLine 并回收它们
#   - 动作 = 直接 pwsh.exe -File scripts\orphan-reaper.ps1 -Apply -Quiet
#       2027-01-01 实测: 在 SYSTEM 会话里经 wscript+VBS“隐藏拉起”pwsh, pwsh 会卡在
#       启动阶段(0 CPU、永不返回), 把后续 tick 全挡住; session 0 本来就没有桌面可弹窗,
#       直接跑 pwsh 即可(与 zombie-guardian 的 S4U 结论一致), 不需要 VBS 壳。
#   - 5 分钟执行时限 + 忽略新实例(串行, 不叠跑)
#
# 用法: pwsh -File scripts/install-orphan-reaper.ps1            (安装/更新, 需管理员)
#       pwsh -File scripts/install-orphan-reaper.ps1 -Uninstall (卸载)
# ============================================================================
param([switch]$Uninstall)

$ErrorActionPreference = 'Stop'
$TaskName = 'IHUI-Orphan-Reaper'
$ScriptDir = $PSScriptRoot
if (-not $ScriptDir) { $ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
$CoreScript = Join-Path $ScriptDir 'orphan-reaper.ps1'
$PwshExe = Join-Path $env:ProgramFiles 'PowerShell\7\pwsh.exe'

if ($Uninstall) {
    $existing = Get-ScheduledTask -TaskName $TaskName -ErrorAction SilentlyContinue
    if ($existing) {
        Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false
        Write-Output "[orphan-reaper] 已注销计划任务 $TaskName"
    } else {
        Write-Output "[orphan-reaper] 没有 $TaskName 任务,无需卸载"
    }
    exit 0
}

if (-not (Test-Path $CoreScript)) { Write-Error "缺少 $CoreScript"; exit 1 }
if (-not (Test-Path $PwshExe)) { Write-Error "缺少 $PwshExe"; exit 1 }

# 不加 -WindowStyle Hidden: session 0 无桌面, 该参数在任务计划器上下文里没用还有卡风险(实测)
$action = New-ScheduledTaskAction -Execute $PwshExe -Argument ('-NoProfile -ExecutionPolicy Bypass -File "' + $CoreScript + '" -Apply -Quiet')
# -Once + RepetitionInterval 且不给 RepetitionDuration = 无限期每 2 分钟重复
$trigger = New-ScheduledTaskTrigger -Once -At ((Get-Date).AddSeconds(10)) -RepetitionInterval (New-TimeSpan -Minutes 2)
# 并行实例: 某一 tick 若卡死, 后续 tick 照常跑(由脚本内 2b 清理存活>5 分钟的旧实例), 不再 IgnoreNew 一卡全停
$settings = New-ScheduledTaskSettingsSet `
    -AllowStartIfOnBatteries `
    -DontStopIfGoingOnBatteries `
    -StartWhenAvailable `
    -ExecutionTimeLimit (New-TimeSpan -Minutes 5) `
    -MultipleInstances Parallel
$principal = New-ScheduledTaskPrincipal -UserId 'NT AUTHORITY\SYSTEM' -LogonType ServiceAccount -RunLevel Highest

Register-ScheduledTask `
    -TaskName $TaskName `
    -Action $action `
    -Trigger $trigger `
    -Settings $settings `
    -Principal $principal `
    -Description '孤儿清道夫: 每2分钟回收“父进程已消失且命令行命中部署步骤白名单”的孤儿进程树(在役监听端口不碰)' `
    -Force | Out-Null

Start-ScheduledTask -TaskName $TaskName
Start-Sleep -Seconds 4
$task = Get-ScheduledTask -TaskName $TaskName
$info = Get-ScheduledTaskInfo -TaskName $TaskName
Write-Output ("[orphan-reaper] 已注册并触发: {0} state={1} lastTaskResult={2} nextRunTime={3}" -f $task.TaskName, $task.State, $info.LastTaskResult, $info.NextRunTime)
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
