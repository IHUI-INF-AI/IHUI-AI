# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 开机自检 / 生产守护 —— 让"开机后生产服务到底起没起来"变成看得见的事实。
#
# 背景(2026-11-29 立):
#   生产机重启后,API-BLUE 因 node_modules 半装(undici 缺 index.js)进入 NSSM 崩溃暂停,
#   WEB-BLUE 未监听,公网 502;但这个过程只写在各服务的 nssm 日志里,人看不到,
#   直到邮箱收到告警才知道。本脚本负责:
#     1) 开机后逐步等待并验证 数据库 → API → WEB → 路由 → AI → 隧道 → 部署环;
#     2) 每一步的实时状态写入 D:\DevEnv\state\boot-progress.json(大屏直接读);
#     3) 发现服务不在跑时按服务管理器语义重启(只重启坏的那一个,不整机重来);
#     4) 周期巡检把"当前健康 + 最近自愈动作"写入 production-guard.json。
#
# 用法:
#   pwsh -File ihui-boot-guard.ps1 -Mode boot     # 开机任务调用(带等待窗口,失败会自愈)
#   pwsh -File ihui-boot-guard.ps1 -Mode check    # 每 2 分钟巡检调用(连续 2 次失败才自愈)
#
# 设计边界:
#   - 只读 + 重启服务,绝不改配置、绝不删文件;
#   - 所有等待都有上限,不会把一次数据库慢启动变成"守护自己挂死";
#   - 状态文件原子写(tmp + Move),大屏轮询不会读到半截 JSON。

param(
    [ValidateSet('boot', 'check')][string]$Mode = 'check',
    [switch]$NoHeal
)

$ErrorActionPreference = 'Continue'
$ProgressPreference = 'SilentlyContinue'

$StateDir   = 'D:\DevEnv\state'
$LogFile    = Join-Path $StateDir 'boot-guard.log'
$BootFile   = Join-Path $StateDir 'boot-progress.json'
$GuardFile  = Join-Path $StateDir 'production-guard.json'
$ApiState   = 'D:\DevEnv\ihui-prod\deploy\run\api-bluegreen.json'
$WebState   = 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json'
$Nssm       = 'C:\windows\system32\nssm.exe'
$PgIsReady  = 'D:\DevEnv\runtimes\pgsql\bin\pg_isready.exe'

if (-not (Test-Path $StateDir)) { New-Item -ItemType Directory -Path $StateDir -Force | Out-Null }

function Write-Log([string]$Message) {
    $line = "[{0}] [{1}] {2}" -f (Get-Date -Format 'yyyy-MM-dd HH:mm:ss'), $Mode, $Message
    Add-Content -LiteralPath $LogFile -Value $line -Encoding utf8
}

function Write-JsonAtomic([string]$Path, $Object) {
    $tmp = "$Path.tmp-$PID"
    $json = $Object | ConvertTo-Json -Depth 8
    [System.IO.File]::WriteAllText($tmp, $json, [System.Text.UTF8Encoding]::new($false))
    Move-Item -LiteralPath $tmp -Destination $Path -Force
}

function Read-JsonOrNull([string]$Path) {
    if (-not (Test-Path -LiteralPath $Path)) { return $null }
    try { return (Get-Content -LiteralPath $Path -Raw -Encoding utf8 | ConvertFrom-Json) } catch { return $null }
}

function Get-ActivePort([string]$StatePath, [int]$Fallback) {
    $s = Read-JsonOrNull $StatePath
    if ($s -and $s.active) {
        $color = [string]$s.active
        if ($s.$color) { return [int]$s.$color }
    }
    return $Fallback
}

function Get-ServiceState([string]$Name) {
    try {
        $out = & $Nssm status $Name 2>$null
        return ([string]$out).Trim()
    } catch { return 'UNKNOWN' }
}

$prevGuard = Read-JsonOrNull $GuardFile
$script:prevFail = @{}
if ($prevGuard -and $prevGuard.checks) {
    foreach ($c in $prevGuard.checks) { if ($c.status -eq 'fail') { $script:prevFail[$c.key] = $true } }
}
$script:lastHeal = @{}
if ($prevGuard -and $prevGuard.lastHeal) {
    foreach ($p in $prevGuard.lastHeal.PSObject.Properties) { $script:lastHeal[$p.Name] = [string]$p.Value }
}

# 巡检模式只有"连续第 2 次失败"才动手:一次 5 秒抖动不允许被当成故障重启生产服务。
# 开机模式允许首轮失败即自愈(那本来就是启动过程,不等它反倒看不见真实故障)。
function Test-CanHeal([string]$Key) {
    if ($NoHeal) { return $false }
    if ($Mode -eq 'boot') { return $true }
    if (-not $script:prevFail.ContainsKey($Key)) { return $false }
    $last = $script:lastHeal[$Key]
    if ($last) {
        try { if (((Get-Date) - [datetime]$last).TotalMinutes -lt 15) { return $false } } catch { }
    }
    return $true
}

function Restart-ServiceSafe([string]$Name, [string]$Reason, [string]$Key = '') {
    if (-not (Test-CanHeal $Key)) {
        Write-Log "未达自愈门槛,只记录不重启: $Name($Reason;key=$Key)"
        return $false
    }
    $state = Get-ServiceState $Name
    Write-Log "自愈:重启服务 $Name(当前=$state,原因=$Reason)"
    try {
        & $Nssm restart $Name 2>$null | Out-Null
        $script:lastHeal[$Key] = (Get-Date).ToString('o')
        Start-Sleep -Seconds 3
        return $true
    } catch {
        Write-Log "自愈失败:$Name 重启异常 $($_.Exception.Message)"
        return $false
    }
}

function Test-HttpOk([string]$Url, [int]$TimeoutSec = 5) {
    try {
        $r = Invoke-WebRequest -Uri $Url -TimeoutSec $TimeoutSec -UseBasicParsing -MaximumRedirection 3
        return ($r.StatusCode -ge 200 -and $r.StatusCode -lt 500)
    } catch {
        return $false
    }
}

function Test-PortListening([int]$Port) {
    # 不能用 Get-NetTCPConnection:本机 pwsh 7 精简环境没有 NetTCPIP 模块,
    # 命令找不到会进 catch 恒返回 false(2026-11-29 实测:AI 8803 在监听却一直报"未监听",
    # 进而每轮重启 AI 服务造成抖动)。改用 .NET TcpClient 直连,不依赖模块。
    $client = $null
    try {
        $client = [System.Net.Sockets.TcpClient]::new()
        $iar = $client.BeginConnect('127.0.0.1', $Port, $null, $null)
        if (-not $iar.AsyncWaitHandle.WaitOne(1500, $false)) { return $false }
        $client.EndConnect($iar)
        return $client.Connected
    } catch { return $false } finally { if ($client) { $client.Close() } }
}

function Wait-Port([int]$Port, [int]$Seconds) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-PortListening $Port) { return $true }
        Start-Sleep -Seconds 2
    }
    return (Test-PortListening $Port)
}

function Wait-Http([string]$Url, [int]$Seconds) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        if (Test-HttpOk $Url 4) { return $true }
        Start-Sleep -Seconds 3
    }
    return (Test-HttpOk $Url 4)
}

# ---------- 状态容器 ----------
$bootAt = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
$nowIso = (Get-Date).ToString('o')
$script:steps = New-Object System.Collections.ArrayList
$script:problems = New-Object System.Collections.ArrayList
$script:healed = 0

function Add-Step([string]$Key, [string]$Name, [string]$Status, [string]$Detail, [string]$Action = '') {
    [void]$script:steps.Add([ordered]@{
        key     = $Key
        name    = $Name
        status  = $Status          # ok | warn | fail
        detail  = $Detail
        action  = $Action
        checkedAt = (Get-Date).ToString('o')
    })
    if ($Status -eq 'fail') { [void]$script:problems.Add([ordered]@{ level = 'fail'; text = "$Name：$Detail" }) }
    elseif ($Status -eq 'warn' -and $Detail) { [void]$script:problems.Add([ordered]@{ level = 'warn'; text = "$Name：$Detail" }) }
    if ($Action) { $script:healed++ }
    Write-Log "$Name => $Status | $Detail $(if ($Action) { "| 动作=$Action" })"
}

function Save-BootProgress([string]$Phase) {
    $okCount   = @($script:steps | Where-Object { $_.status -eq 'ok' }).Count
    $warnCount = @($script:steps | Where-Object { $_.status -eq 'warn' }).Count
    $failCount = @($script:steps | Where-Object { $_.status -eq 'fail' }).Count
    $payload = [ordered]@{
        schema    = 1
        mode      = $Mode
        bootAt    = $bootAt.ToString('o')
        updatedAt = (Get-Date).ToString('o')
        phase     = $Phase          # starting | ready | degraded | failed
        uptimeSec = [int]((Get-Date) - $bootAt).TotalSeconds
        steps     = $script:steps
        problems  = $script:problems
        summary   = [ordered]@{ total = $script:steps.Count; ok = $okCount; warn = $warnCount; fail = $failCount; healed = $script:healed }
    }
    Write-JsonAtomic $BootFile $payload
}

# ================= 开机/巡检步骤 =================
$started = Get-Date
if ($Mode -eq 'boot') {
    Save-BootProgress 'starting'
    Write-Log "开机自检开始(开机时间=$($bootAt.ToString('yyyy-MM-dd HH:mm:ss')),等待服务自然启动 20s)"
    Start-Sleep -Seconds 20
}

# 1) 数据库
$dbOk = $false
if (Test-Path $PgIsReady) {
    & $PgIsReady -h 127.0.0.1 -p 8810 -q 2>$null | Out-Null
    $dbOk = ($LASTEXITCODE -eq 0)
}
if (-not $dbOk) { $dbOk = Test-PortListening 8810 }
if (-not $dbOk) {
    $action = ''
    if (Restart-ServiceSafe 'IHUI-PG' '数据库未接受连接' -Key 'postgres') { $action = '重启 IHUI-PG' }
    $dbOk = Wait-Port 8810 60
}
if ($dbOk) { Add-Step 'postgres' '数据库 PostgreSQL' 'ok' 'localhost:8810 已接受连接' } else { Add-Step 'postgres' '数据库 PostgreSQL' 'fail' 'localhost:8810 无连接' }

# 2) API 活跃槽
$apiPort = Get-ActivePort $ApiState 8842
$apiSvc = if ($apiPort -eq 8843) { 'IHUI-API-GREEN' } else { 'IHUI-API-BLUE' }
$apiHealth = "http://127.0.0.1:$apiPort/api/health"
$apiOk = Test-HttpOk $apiHealth 4
$action = ''
if (-not $apiOk) {
    # 首次探测失败不能直接重启:API 启动/重启期有数十秒抖动(2026-11-29 实测:
    # 一次 4s 超时把正在恢复的 API 再次重启,反而把生产打停)。先给宽限窗口重试,
    # 仍不可用才进入自愈。
    $apiOk = Wait-Http $apiHealth $(if ($Mode -eq 'boot') { 45 } else { 12 })
}
if (-not $apiOk) {
    if (Restart-ServiceSafe $apiSvc "API 健康检查失败($apiHealth)" -Key 'api') { $action = "重启 $apiSvc" }
    if ($Mode -eq 'boot') { $apiOk = Wait-Http $apiHealth 120 } else { $apiOk = Wait-Http $apiHealth 25 }
}
if ($apiOk) {
    Add-Step 'api' '接口服务 API' 'ok' "$($apiSvc) / $apiPort 健康检查通过" $action
} else {
    $svcState = Get-ServiceState $apiSvc
    Add-Step 'api' '接口服务 API' 'fail' "$($apiSvc) 状态=$svcState,$apiPort 无健康响应" $action
}

# 3) WEB 活跃槽
$webPort = Get-ActivePort $WebState 8851
$webSvc = if ($webPort -eq 8852) { 'IHUI-WEB-GREEN' } else { 'IHUI-WEB-BLUE' }
$webUrl = "http://127.0.0.1:$webPort/"
$webOk = Test-HttpOk $webUrl 4
$action = ''
if (-not $webOk) {
    # 同 API:先给宽限窗口,避免启动期一次超时误判后重启正在恢复的 WEB。
    $webOk = Wait-Http $webUrl $(if ($Mode -eq 'boot') { 30 } else { 10 })
}
if (-not $webOk) {
    if (Restart-ServiceSafe $webSvc "WEB 首页不可达($webUrl)" -Key 'web') { $action = "重启 $webSvc" }
    if ($Mode -eq 'boot') { $webOk = Wait-Http $webUrl 90 } else { $webOk = Wait-Http $webUrl 25 }
}
if ($webOk) {
    Add-Step 'web' '网页服务 WEB' 'ok' "$($webSvc) / $webPort 首页 200" $action
} else {
    $svcState = Get-ServiceState $webSvc
    Add-Step 'web' '网页服务 WEB' 'fail' "$($webSvc) 状态=$svcState,$webPort 无响应" $action
}

# 4) 路由层
$apiRouterOk = Test-HttpOk 'http://127.0.0.1:8802/api/health' 4
$action = ''
if (-not $apiRouterOk) { if (Restart-ServiceSafe 'IHUI-API-ROUTER' '接口路由 8802 不可达' -Key 'api-router') { $action = '重启 IHUI-API-ROUTER' }; $apiRouterOk = Wait-Port 8802 30 }
Add-Step 'api-router' '接口路由 8802' $(if ($apiRouterOk) { 'ok' } else { 'fail' }) $(if ($apiRouterOk) { '8802 转发正常' } else { '8802 未监听' }) $action

$webRouterOk = Test-HttpOk 'http://127.0.0.1:8801/' 4
$action = ''
if (-not $webRouterOk) { if (Restart-ServiceSafe 'IHUI-WEB-ROUTER' '网页路由 8801 不可达' -Key 'web-router') { $action = '重启 IHUI-WEB-ROUTER' }; $webRouterOk = Wait-Port 8801 30 }
Add-Step 'web-router' '网页路由 8801' $(if ($webRouterOk) { 'ok' } else { 'fail' }) $(if ($webRouterOk) { '8801 转发正常' } else { '8801 未监听' }) $action

# 5) AI 服务
$aiOk = Test-PortListening 8803
$action = ''
if (-not $aiOk) {
    if (Restart-ServiceSafe 'IHUI-AI-SERVICE' 'AI 服务 8803 未监听' -Key 'ai') { $action = '重启 IHUI-AI-SERVICE' }
    if ($Mode -eq 'boot') { $aiOk = Wait-Port 8803 60 } else { $aiOk = Wait-Port 8803 20 }
}
Add-Step 'ai' 'AI 服务 8803' $(if ($aiOk) { 'ok' } else { 'warn' }) $(if ($aiOk) { '8803 监听正常' } else { '8803 未监听（不影响主站，AI 对话不可用）' }) $action

# 6) 公网隧道
$tunnelState = Get-ServiceState 'Cloudflared'
if ($tunnelState -eq 'SERVICE_RUNNING') {
    Add-Step 'tunnel' '公网隧道 Cloudflared' 'ok' '服务运行中'
} else {
    $action = ''
    if (Restart-ServiceSafe 'Cloudflared' "隧道服务状态=$tunnelState" -Key 'tunnel') { $action = '重启 Cloudflared' }
    Add-Step 'tunnel' '公网隧道 Cloudflared' 'warn' "服务状态=$tunnelState" $action
}

# 7) 自动部署环(按需手动/自动均可,不计失败;只有启动中/未知态提示)
$loopState = Get-ServiceState 'IHUI-DEPLOYLOOP'
$loopDetail = switch ($loopState) {
    'SERVICE_RUNNING' { '运行中（自动部署已启用）' }
    'SERVICE_STOPPED' { '已停止（按需手动，不阻塞主站）' }
    'SERVICE_START_PENDING' { '正在启动（等待进入运行态）' }
    default { "状态=$loopState" }
}
$loopTone = if ($loopState -in @('SERVICE_RUNNING','SERVICE_STOPPED')) { 'ok' } else { 'warn' }
Add-Step 'deploy-loop' '自动部署环' $loopTone $loopDetail ''

# 汇总
$failCount = @($script:steps | Where-Object { $_.status -eq 'fail' }).Count
$warnCount = @($script:steps | Where-Object { $_.status -eq 'warn' }).Count
$phase = if ($failCount -gt 0) { 'failed' } elseif ($warnCount -gt 0) { 'degraded' } else { 'ready' }
if ($Mode -eq 'boot') {
    Save-BootProgress $phase
} else {
    # 巡检模式只覆盖 production-guard.json,但把开机档的"当前结论"同步进 boot-progress(phase/updatedAt),
    # 让大屏上的"启动进度"不会永远停在开机那一刻。
    $boot = Read-JsonOrNull $BootFile
    if ($boot) {
        $boot | Add-Member -NotePropertyName 'phase' -NotePropertyValue $phase -Force
        $boot | Add-Member -NotePropertyName 'lastCheckAt' -NotePropertyValue ((Get-Date).ToString('o')) -Force
        $boot | Add-Member -NotePropertyName 'lastCheckProblems' -NotePropertyValue $script:problems -Force
        Write-JsonAtomic $BootFile $boot
    } else {
        Save-BootProgress $phase
    }
    $guard = [ordered]@{
        schema    = 1
        updatedAt = (Get-Date).ToString('o')
        phase     = $phase
        checks    = $script:steps
        problems  = $script:problems
        lastHeal  = $script:lastHeal
        summary   = [ordered]@{ total = $script:steps.Count; ok = @($script:steps | Where-Object { $_.status -eq 'ok' }).Count; warn = $warnCount; fail = $failCount; healed = $script:healed }
    }
    Write-JsonAtomic $GuardFile $guard
}

$failCount = @($script:steps | Where-Object { $_.status -eq 'fail' }).Count
Write-Log "自检结束:phase=$phase,失败=$failCount,自愈=$($script:healed),耗时=$([int]((Get-Date) - $started).TotalSeconds)s"
if ($Mode -eq 'boot') { exit ([int]($failCount -gt 0)) } else { exit 0 }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
