# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
# ============================================================================
# 孤儿清道夫 (Orphan Reaper) —— 白名单驱动版
# ----------------------------------------------------------------------------
# 背景: Windows 不会因为父进程退出而结束子进程。部署链里有后台步骤(类型检查
# 的 tsc 等)在轮次收尾时仍在跑; deploy/win/ihui-deploy.ps1 已有两道网:
#   - BG-SELF-CLEAN : 成功收尾时回收本轮遗留的部署步骤进程
#   - BG-SWEEP      : 下一轮开始时兜底上一轮 PID 遗留的部署步骤进程
# 两件事它们管不了:
#   ① 部署轮询服务本身停摆/被停 ⇒ 没有下一轮来兜底;
#   ② 一轮被硬杀(没走到失败/成功收尾) ⇒ 没有机会自清洁。
# 本脚本由计划任务每 2 分钟独立扫一次全机进程,只回收「部署步骤型」孤儿:
#   父进程已不在 + 存活超过宽限期 + 命令行命中部署步骤白名单 + 未在监听端口。
# 白名单不另抄一份: 直接读 deploy/win/ihui-deploy.ps1 的
# $script:BgStepSweepRegex(与 BG-SWEEP / BG-SELF-CLEAN 同一份真相源)。
# 读不到或解析不出 → 本轮不判、exit 2(宁可不杀,绝不误杀)。
#
# 为什么不做「凡父死 + 属于本仓就杀」(2027-01-01 实测教训):
#   那样会误杀 WallWebViewer(桌面壁纸宿主)、ai-service 的 cmd 启动壳、
#   隐藏守护 powershell 等「设计上长期活着、父进程早已退出」的进程。
#   所以判据只认白名单里的瞬态部署步骤,其余一律不碰。
#
# 用法: pwsh -File scripts/orphan-reaper.ps1            (只盘点, DryRun)
#       pwsh -File scripts/orphan-reaper.ps1 -Apply     (回收)
#       -Quiet 不写标准输出(计划任务用),日志落 .ihui-agent/tmp/orphan-reaper.log
# 退出码: 0 正常(有无孤儿都算正常); 2 取不到进程表/白名单等异常
# ============================================================================

param(
    [switch]$Apply,
    [switch]$Quiet,
    [int]$GraceSeconds = 120,
    [int]$MaxLogKB = 512
)

$ErrorActionPreference = 'Continue'

$ScriptDir = $PSScriptRoot
if (-not $ScriptDir) { $ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path }
$RepoRoot = Split-Path -Parent $ScriptDir
$StateDir = Join-Path $RepoRoot '.ihui-agent\state\orphan-reaper'
$LogDir   = Join-Path $RepoRoot '.ihui-agent\tmp'
$LogFile  = Join-Path $LogDir 'orphan-reaper.log'
$StateFile = Join-Path $StateDir 'last.json'
foreach ($d in @($StateDir, $LogDir)) {
    if (-not (Test-Path $d)) { try { New-Item -ItemType Directory -Path $d -Force | Out-Null } catch {} }
}

function Write-ReaperLog {
    param([string]$Message)
    $line = "[{0}] [ORPHAN-REAPER] {1}" -f (Get-Date).ToString('yyyy-MM-dd HH:mm:ss'), $Message
    if (-not $Quiet) { Write-Output $line }
    try {
        if ((Test-Path $LogFile) -and ((Get-Item $LogFile).Length -gt ($MaxLogKB * 1KB))) {
            Move-Item -LiteralPath $LogFile -Destination ($LogFile + '.bak') -Force -ErrorAction SilentlyContinue
        }
        Add-Content -LiteralPath $LogFile -Value $line -Encoding UTF8 -ErrorAction SilentlyContinue
    } catch {}
}

function Write-ReaperState {
    param($State)
    try { ConvertTo-Json -InputObject $State -Depth 6 | Set-Content -LiteralPath $StateFile -Encoding UTF8 -ErrorAction SilentlyContinue } catch {}
}

# 诊断用阶段落盘:每 tick 覆盖写(卡死时最后到达的阶段留在 stage.txt 里)
$StageFile = Join-Path $StateDir 'stage.txt'
function Write-ReaperStage {
    param([string]$Stage)
    try { Set-Content -LiteralPath $StageFile -Value ("{0:HH:mm:ss.fff} pid={1} {2}" -f (Get-Date), $PID, $Stage) -Encoding UTF8 -ErrorAction SilentlyContinue } catch {}
}
Write-ReaperStage 'S1-script-loaded'

# ---- 0. 读部署步骤白名单(单一真相源 = deploy/win/ihui-deploy.ps1 的 $script:BgStepSweepRegex) ----
$sweepRegex = $null
$deployScript = Join-Path $RepoRoot 'deploy\win\ihui-deploy.ps1'
try {
    $deployRaw = Get-Content -Raw -LiteralPath $deployScript -Encoding UTF8 -ErrorAction Stop
    $wm = [regex]::Match($deployRaw, '(?m)^\s*\$script:BgStepSweepRegex\s*=\s*''([^'']+)''')
    if ($wm.Success) {
        $candidate = $wm.Groups[1].Value
        if ($candidate) {
            try { [void][regex]::new($candidate); $sweepRegex = $candidate } catch {}
        }
    }
} catch {}
if (-not $sweepRegex) {
    Write-ReaperLog "读不到部署步骤白名单($deployScript 的 BgStepSweepRegex),本轮不判,exit 2"
    exit 2
}
Write-ReaperStage 'S2-regex-ok'

# ---- 1. 全机进程快照 ----
$procs = @()
try { $procs = @(Get-CimInstance Win32_Process -ErrorAction Stop -OperationTimeoutSec 20) } catch {
    Write-ReaperLog "取不到进程表,本轮不判: $($_.Exception.Message)"
    exit 2
}
Write-ReaperStage ("S3-cim n=" + $procs.Count)
$idx = @{}
foreach ($p in $procs) { $idx[[int]$p.ProcessId] = $p }

# ---- 2. 自家祖先链(含自己)→ 永不回收 ----
$selfAnc = @{}
$cur = [int]$PID
for ($i = 0; $i -lt 32; $i++) {
    $selfAnc[$cur] = $true
    $n = $idx[$cur]
    if (-not $n) { break }
    $pp = [int]$n.ParentProcessId
    if ($pp -le 0 -or $selfAnc.ContainsKey($pp)) { break }
    $cur = $pp
}

# ---- 2b. 清掉卡死的旧清道夫实例(自己人:同脚本名,存活 > 5 分钟,非本进程祖先链) ----
#   任务以 IgnoreNew 串行;若某一 tick 因外部调用卡死,它会挡住后续所有 tick。
#   这里由下一次成功启动的实例补刀,最多推迟 5 分钟,不会越积越多。
$staleKill = 0
$staleCut = (Get-Date).AddMinutes(-5)
foreach ($p in $procs) {
    $procId = [int]$p.ProcessId
    if ($selfAnc.ContainsKey($procId)) { continue }
    if ([string]$p.Name -notmatch '^(pwsh|powershell)\.exe$') { continue }
    $cmd = [string]$p.CommandLine
    if (-not $cmd -or $cmd -notmatch 'orphan-reaper\.ps1') { continue }
    if (-not $p.CreationDate -or [datetime]$p.CreationDate -gt $staleCut) { continue }
    try {
        $tk = Join-Path $env:SystemRoot 'System32\taskkill.exe'
        $null = & $tk /PID $procId /T /F 2>&1 | Out-String
        if ($LASTEXITCODE -eq 0) { $staleKill++; Write-ReaperLog "清理卡死的旧清道夫实例 pid=$procId" }
    } catch {}
}

# ---- 3. 在役监听端口(拥有任何 Listen 套接字的进程一律不碰) ----
# 2027-01-01 实测:Get-NetTCPConnection 走 CIM,系统高负载时在 SYSTEM 账号下会卡到
# 十几分钟不返回(4 个 tick 全被它拖死;任务 IgnoreNew 还会挡住后续 tick)。
# 改用 netstat.exe -ano 直接解析 LISTENING 行:自带进程,毫秒级,无 WMI 依赖。
$listening = @{}
try {
    $netstat = Join-Path $env:SystemRoot 'System32\netstat.exe'
    if (Test-Path $netstat) {
        foreach ($ln in @(& $netstat -ano 2>$null)) {
            if ([string]$ln -match '^\s*TCP\s+\S+\s+\S+\s+LISTENING\s+(\d+)\s*$') {
                $listening[[int]$Matches[1]] = $true
            }
        }
    }
} catch {}
Write-ReaperStage ("S5-netstat n=" + $listening.Count)

# ---- 4. 找孤儿(只认白名单里的部署步骤型瞬态进程) ----
$now = Get-Date
$found = New-Object System.Collections.Generic.List[object]
foreach ($p in $procs) {
    $procId = [int]$p.ProcessId
    if ($selfAnc.ContainsKey($procId)) { continue }
    $ppid = [int]$p.ParentProcessId
    if ($ppid -le 0) { continue }
    if ($idx.ContainsKey($ppid)) { continue }          # 父进程还在 ⇒ 不是孤儿
    if ($listening.ContainsKey($procId)) { continue }  # 在役监听 ⇒ 不碰
    $cmd = [string]$p.CommandLine
    if (-not $cmd) { continue }                         # 读不到命令行 ⇒ 不判(宁可漏)
    if ($cmd -notmatch $sweepRegex) { continue }        # 不在部署步骤白名单 ⇒ 不碰
    if (-not $p.CreationDate) { continue }
    $age = $now - [datetime]$p.CreationDate
    if ($age.TotalSeconds -lt $GraceSeconds) { continue }  # 宽限期内 ⇒ 瞬态,不判
    $found.Add([pscustomobject]@{
        pid    = $procId
        ppid   = $ppid
        name   = [string]$p.Name
        memMB  = [math]::Round(([double]$p.WorkingSetSize) / 1MB)
        ageMin = [math]::Round($age.TotalMinutes, 1)
        cmd    = $cmd
    })
}
Write-ReaperStage ("S6-scan found=" + $found.Count)

# ---- 5. 处置 ----
$killed = 0
$failed = 0
if ($found.Count -eq 0) {
    Write-ReaperLog "本轮无孤儿(扫描 $($procs.Count) 个进程)"
} else {
    foreach ($o in $found) {
        $short = $o.cmd; if ($short.Length -gt 170) { $short = $short.Substring(0, 170) }
        Write-ReaperLog ("发现孤儿: {0} pid={1} ppid={2} 已存活{3}分钟 {4}MB cmd={5}" -f $o.name, $o.pid, $o.ppid, $o.ageMin, $o.memMB, $short)
    }
    if (-not $Apply) {
        Write-ReaperLog "盘点模式(未传 -Apply):本轮不回收"
    } else {
        $taskkill = Join-Path $env:SystemRoot 'System32\taskkill.exe'
        foreach ($o in $found) {
            if (-not (Test-Path $taskkill)) { Write-ReaperLog "找不到 $taskkill,无法回收"; $failed++; continue }
            try {
                $null = & $taskkill /PID $o.pid /T /F 2>&1 | Out-String
                if ($LASTEXITCODE -eq 0) {
                    $killed++
                    Write-ReaperLog ("已回收孤儿 pid={0}({1}, {2}MB) 整棵进程树" -f $o.pid, $o.name, $o.memMB)
                } else {
                    $failed++
                    Write-ReaperLog ("回收失败 pid={0}({1}) taskkill_rc={2}" -f $o.pid, $o.name, $LASTEXITCODE)
                }
            } catch {
                $failed++
                Write-ReaperLog ("回收异常 pid={0}: {1}" -f $o.pid, $_.Exception.Message)
            }
        }
    }
}

Write-ReaperState ([pscustomobject]@{
    ts       = (Get-Date).ToString('o')
    mode     = $(if ($Apply) { 'apply' } else { 'dry-run' })
    scanned  = $procs.Count
    orphans  = @($found | ForEach-Object { [pscustomobject]@{ pid = $_.pid; name = $_.name; ageMin = $_.ageMin; memMB = $_.memMB } })
    killed   = $killed
    failed   = $failed
})

Write-ReaperStage 'S7-done'
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
