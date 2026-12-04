# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 本机 agent 任务 worker 启动器（7×24 交付第三刀的"装车"件）。
#
# 为什么要有这一层：worker 是独立常驻进程，但"能起"和"一直在"是两件事。
# 这一层解决三件事：
#   1) 零弹窗：CreateProcess + CreateNoWindow 直起 python，不套 cmd、不亮控制台；
#   2) 单实例：多开只会重复抢同一批任务，白烧 CPU，所以先查命令行再启动；
#   3) 可守护：加 -RegisterAutostart 会注册一个每分钟检查的计划任务，
#      worker 崩了 60 秒内被拉回来——这才是"七天二十四"而不是"起过一次"。
#
# 2026-12-01 补的坑：这台机器上 `IHUI_AI_ROOT` 曾被一份已删除的旧部署副本占着，
# 照环境变量走会拉起**不含修复的旧代码**，看起来"起了"其实第一条 DB 连接就抛。
# 所以这里给了 -BindRepo：强制跟随本脚本所在的仓库，计划任务默认就带这个开关。
#
# 用法：
#   pwsh -File run-agent-task-worker.ps1                    # 起一次（已在跑则 no-op）
#   pwsh -File run-agent-task-worker.ps1 -BindRepo           # 强制用本脚本所在仓库
#   pwsh -File run-agent-task-worker.ps1 -RegisterAutostart  # 装机：注册自愈计划任务
#   pwsh -File run-agent-task-worker.ps1 -Stop              # 停掉当前 worker

param(
    [switch]$RegisterAutostart,
    [switch]$Stop,
    [switch]$BindRepo,
    [string]$AiRoot
)

$ErrorActionPreference = 'Stop'

# 自隐藏兜底：调用方若带重定向会强制新建控制台，这里先把自己那个窗口藏掉
try {
    if (-not ('IHUI.ConsoleHide' -as [type])) {
        Add-Type -Namespace IHUI -Name ConsoleHide -MemberDefinition @'
[DllImport("kernel32.dll")] public static extern IntPtr GetConsoleWindow();
[DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
'@
    }
    $h = [IHUI.ConsoleHide]::GetConsoleWindow()
    if ($h -ne [IntPtr]::Zero) { [void][IHUI.ConsoleHide]::ShowWindow($h, 0) }
} catch { }

# 仓库根 = 本脚本往上两级（deploy/local-prod → 仓库）。这是"正确的那份代码"的锚点，
# 不依赖任何可能被别的部署改写的环境变量。
$RepoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Root = if ($env:IHUI_PROD_ROOT) { $env:IHUI_PROD_ROOT } else { $RepoRoot }
$AiDir =
    if ($AiRoot) { $AiRoot }
    elseif ($BindRepo) { Join-Path $RepoRoot 'apps\ai-service' }
    elseif ($env:IHUI_AI_ROOT) { $env:IHUI_AI_ROOT }
    else { Join-Path $Root 'apps\ai-service' }
$VenvRoot = if ($env:IHUI_AI_VENV) { $env:IHUI_AI_VENV } else { Join-Path $AiDir '.venv' }
$Python = Join-Path $VenvRoot 'Scripts\python.exe'
$Entry = Join-Path $AiDir 'scripts\run_agent_task_worker.py'
$LogDir = Join-Path $AiDir 'logs'   # worker 自己的 FileHandler 也写这里,路径必须一致
$TaskName = 'IHUI-AgentTaskWorker'

if (-not (Test-Path -LiteralPath $Python)) { throw "run-agent-task-worker.ps1: Python 未找到：$Python" }
if (-not (Test-Path -LiteralPath $Entry)) { throw "run-agent-task-worker.ps1: 入口脚本未找到：$Entry" }
New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# 以命令行判定实例，不看端口（worker 不监听端口，端口判据在这里完全失效）
function Get-WorkerProcesses {
    Get-CimInstance Win32_Process -Filter "Name='python.exe'" -ErrorAction SilentlyContinue |
        Where-Object { $_.CommandLine -and $_.CommandLine -like '*run_agent_task_worker.py*' }
}

if ($Stop) {
    $live = @(Get-WorkerProcesses)
    if ($live.Count -eq 0) { Write-Output 'worker 未在运行'; exit 0 }
    foreach ($p in $live) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
    Write-Output ("已停止 worker: " + (($live | ForEach-Object { $_.ProcessId }) -join ','))
    exit 0
}

if ($RegisterAutostart) {
    # 每分钟触发一次，脚本内部幂等：在跑就退出，崩了就拉起来。
    # 用当前用户交互式登录上下文运行（不需要密码）。
    # 零窗口：必须经 pythonw + run-hidden.py（CREATE_NO_WINDOW）拉起。直接
    # `pwsh.exe -WindowStyle Hidden` 会先创建控制台窗口再隐藏，桌面上仍会闪一下。
    $Pwsh = (Get-Command pwsh.exe -ErrorAction Stop).Source
    $RunHidden = Join-Path $env:USERPROFILE '.ihui-silent-guard\run-hidden.py'
    if (-not (Test-Path -LiteralPath $RunHidden)) { $RunHidden = Join-Path $RepoRoot 'deploy\silent-guard\run-hidden.py' }
    $PythonW = Join-Path $env:LOCALAPPDATA 'Programs\Python\Python312\pythonw.exe'
    if (-not (Test-Path -LiteralPath $PythonW)) { throw "run-agent-task-worker.ps1: pythonw 未找到：$PythonW（零窗口自愈任务必须用 pythonw+run-hidden）" }
    $action = New-ScheduledTaskAction -Execute $PythonW `
        -Argument ('"{0}" "{1}" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "{2}" -BindRepo' -f $RunHidden, $Pwsh, (Join-Path $RepoRoot 'deploy\local-prod\run-agent-task-worker.ps1'))
    $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) `
        -RepetitionInterval (New-TimeSpan -Minutes 1)
    $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
        -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Hours 0) -StartWhenAvailable
    Register-ScheduledTask -TaskName $TaskName -Action $action -Trigger $trigger -Settings $settings `
        -Description 'IHUI agent 任务 worker 自愈守护：每分钟检查，未运行则拉起' -Force | Out-Null
    Write-Output "已注册计划任务 $TaskName（每分钟检查一次）"
    exit 0
}

$live = @(Get-WorkerProcesses)
if ($live.Count -gt 0) {
    Write-Output ("worker 已在运行: pid=" + (($live | ForEach-Object { $_.ProcessId }) -join ',') + '（no-op）')
    exit 0
}

# 直接起 python,不套 cmd 重定向:
# worker 自己挂 FileHandler 写日志(见 scripts/run_agent_task_worker.py),不依赖
# stdout/stderr 有句柄。套 cmd 的那一版在这里实测拉不起来(cmd 返回 0 但 python
# 没进入主函数、错误日志一片空白),换成 UseShellExecute=$false + CreateNoWindow
# 直接 CreateProcess,窗口不会被创建,日志仍落在 apps/ai-service/logs。
$psi = [System.Diagnostics.ProcessStartInfo]::new()
$psi.FileName = $Python
$psi.Arguments = '-u "{0}"' -f $Entry
$psi.WorkingDirectory = $AiDir
$psi.UseShellExecute = $false
$psi.CreateNoWindow = $true
$proc = [System.Diagnostics.Process]::Start($psi)
Write-Output ("worker 已拉起: pid={0} 日志={1}" -f $proc.Id, (Join-Path $AiDir 'logs\agent-task-worker.log'))
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
