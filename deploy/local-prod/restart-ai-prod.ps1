# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 本机 ai-service(8803) 的显式重启入口。
#
# 为什么需要它:run-ai-prod.ps1 遇到「契约形态占用者」(--host 127.0.0.1)会让位 exit 0,
# 于是改了代码也不会换新实例——线上继续跑旧逻辑,表现成「改了没生效」。
# 这里先停掉 8803 的监听者,再走官方启动器拉起,让改动真正装车。
#
# 用法(必须提权):pwsh -File deploy\local-prod\restart-ai-prod.ps1

$ErrorActionPreference = 'Stop'
$Port = 8803

$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$Log = Join-Path $Root 'logs\prod-stack.log'

function Get-OwnerPids([int]$port) {
    # 2026-12-14:生产 pwsh 缺 NetTCPIP 模块时 Get-NetTCPConnection 不存在 ⇒ 旧写法首行即崩。
    # 先试 cmdlet,拿不到再走 netstat 只读系统表,两条腿结果同形。
    $owners = @()
    try {
        $owners = @(Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
            Select-Object -ExpandProperty OwningProcess -Unique | Where-Object { $_ -gt 0 })
    } catch {
        $owners = @()
    }
    if ($owners.Count -eq 0) {
        foreach ($line in @((& "$env:SystemRoot\System32\netstat.exe" -ano 2>$null) |
                Select-String ":$port " | Select-String 'LISTENING')) {
            $cols = ($line.ToString().Trim() -split '\s+')
            if ($cols.Count -ge 5 -and $cols[-1] -match '^\d+$') { $owners += [int]$cols[-1] }
        }
        $owners = @($owners | Where-Object { $_ -gt 0 } | Select-Object -Unique)
    }
    , $owners
}

function Get-UvicornPids([int]$port) {
    # 2026-12-14:Get-OwnerPids 只看得见「还在监听」的实例。uvicorn 在 shutdown 段被
    # Redis socket 卡住时会留下「进程活着、端口已关」的半死态 —— 实测 8803 这样停了 4 小时,
    # /health 从 3ms 恶化到 18s(连接排队),而重启脚本因为 owner 查不到就整轮跳过,
    # 于是新实例起在另一个代码根上、旧实例留在内存里,谁也说不清在跑哪份代码。
    # 这里按命令行把 --port <port> 的 uvicorn 全族一并点名,作为 LISTEN owner 的兜底。
    $found = @()
    try {
        $found = @(Get-CimInstance Win32_Process -Filter "Name='python.exe'" -ErrorAction SilentlyContinue |
            Where-Object {
                $_.CommandLine -and
                $_.CommandLine -match 'uvicorn' -and
                $_.CommandLine -match ("--port " + [string]$port)
            } |
            Select-Object -ExpandProperty ProcessId)
    } catch {
        $found = @()
    }
    , @($found | Where-Object { $_ -gt 0 } | Select-Object -Unique)
}

$stopIds = @(@(Get-OwnerPids $Port) + @(Get-UvicornPids $Port) | Select-Object -Unique)
foreach ($procId in $stopIds) {
    try {
        Stop-Process -Id $procId -Force -ErrorAction Stop
        Add-Content -LiteralPath $Log -Value ("{0:o} restart-ai: stopped pid={1}" -f (Get-Date), $procId)
    } catch {
        Write-Host ("停止 pid={0} 失败: {1}" -f $procId, $_.Exception.Message)
        Write-Host '该实例属于更高权限(例如系统侧拉起),请用「以管理员身份运行」重跑本脚本。'
        exit 3
    }
}

# 半死残留清场:端口已关但进程还活着的那一族,再点一次名(否则新实例会与它共存)
$stragglers = @(Get-UvicornPids $Port)
if ($stragglers.Count -gt 0) {
    foreach ($spid in $stragglers) {
        try {
            Stop-Process -Id $spid -Force -ErrorAction Stop
            Add-Content -LiteralPath $Log -Value ("{0:o} restart-ai: force-stopped straggler pid={1}" -f (Get-Date), $spid)
        } catch {
            Add-Content -LiteralPath $Log -Value ("{0:o} restart-ai: straggler pid={1} 停不掉: {2}" -f (Get-Date), $spid, $_.Exception.Message)
        }
    }
    for ($i = 0; $i -lt 20; $i++) {
        if ((Get-UvicornPids $Port).Count -eq 0) { break }
        Start-Sleep -Milliseconds 500
    }
}

for ($i = 0; $i -lt 20; $i++) {
    if ((Get-OwnerPids $Port).Count -eq 0) { break }
    Start-Sleep -Milliseconds 500
}
if ((Get-OwnerPids $Port).Count -gt 0) {
    Write-Host '端口 8803 仍被占用,已放弃重启。'
    exit 4
}

& (Join-Path $PSScriptRoot 'run-ai-prod.ps1')
if ($LASTEXITCODE -ne 0) {
    Write-Host ("run-ai-prod 返回 {0},详细错误见 logs\ai-prod.err.log" -f $LASTEXITCODE)
    exit $LASTEXITCODE
}

Add-Content -LiteralPath $Log -Value ("{0:o} restart-ai: 8803 restarted with current code" -f (Get-Date))
Write-Host '完成:8803 已用当前代码重启。'
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
