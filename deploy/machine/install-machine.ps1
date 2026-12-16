# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 机器自治底座自检/恢复器（P0，2026-12-16 立）
# 单一清单 = deploy/win/autonomy-manifest.json（本脚本不另立第二份清单）。
# 干什么：把清单里每条服务/任务/外置件引用的旧机绝对路径，按「盘符无关」规则映射到本机：
#   旧 D:\DevEnv\ihui-prod\X  |  旧 D:\IHUI-AI\X  →  <仓库根>\X
#   旧 D:\DevEnv\X                                 →  <devenv 根>\X
# 然后逐条核对：文件在不在（→ ready / missing-file / no-ref），服务/任务是否已注册（→ registered）。
# 用法：
#   pwsh -File deploy/machine/install-machine.ps1                 # 只读自检（默认）
#   pwsh -File deploy/machine/install-machine.ps1 -Json           # 输出 JSON（给 admin 巡检用）
#   pwsh -File deploy/machine/install-machine.ps1 -Strict         # 有缺件时退出码 1（给门禁/CI 用）
# -Apply 目前**拒绝执行**（exit 4）：清单里有缺件且载体（服务/计划任务/账号）尚未逐条拍板，
#   不允许「盲装」一堆半好不坏的服务；等缺件归零/逐条标好载体后再开 -Apply。
param(
    [switch]$Json,
    [switch]$Strict,
    [switch]$Apply,
    [string]$Manifest = ''
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

if ($Apply) {
    Write-Output '[install-machine] -Apply 尚未开放：清单仍有缺件，等缺件清零且载体逐条确认后再启用。'
    exit 4
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
if (-not $Manifest) { $Manifest = Join-Path $RepoRoot 'deploy\win\autonomy-manifest.json' }
$devenvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } else { (Split-Path -Qualifier $RepoRoot) + '\DevEnv' }

if (-not (Test-Path -LiteralPath $Manifest)) {
    Write-Output "[install-machine] 清单不存在: $Manifest"
    exit 2
}
try { $m = Get-Content -LiteralPath $Manifest -Raw -Encoding UTF8 | ConvertFrom-Json } catch {
    Write-Output "[install-machine] 清单不是合法 JSON: $Manifest"
    exit 2
}
if (-not $m.services -or -not $m.tasks) {
    Write-Output '[install-machine] 清单缺 services/tasks 数组'
    exit 2
}

$PathRe = '[A-Za-z]:[\\/][^"''\s;|<>]+?\.(?:ps1|psm1|mjs|cjs|js|bat|cmd|exe|vbs|yml|yaml|conf|cfg|json|sql|txt)\b'

function Map-Paths {
    param([string]$Text)
    $out = New-Object System.Collections.ArrayList
    if (-not $Text) { return $out }
    foreach ($mt in [regex]::Matches($Text, $PathRe)) {
        $raw = $mt.Value -replace '/', '\'
        $lower = $raw.ToLower()
        $kind = 'system'; $mapped = $raw
        if ($lower.StartsWith('d:\devenv\ihui-prod\')) { $kind = 'repo'; $mapped = Join-Path $RepoRoot $raw.Substring(20) }
        elseif ($lower.StartsWith('d:\ihui-ai\')) { $kind = 'repo'; $mapped = Join-Path $RepoRoot $raw.Substring(11) }
        elseif ($lower.StartsWith('c:\ihui-ai\')) { $kind = 'repo'; $mapped = Join-Path $RepoRoot $raw.Substring(11) }
        elseif ($lower.StartsWith('d:\devenv\')) { $kind = 'devenv'; $mapped = Join-Path $devenvRoot $raw.Substring(10) }
        elseif ($lower.StartsWith('d:\baidusyncdisk\')) { $kind = 'sync'; $mapped = $raw }
        $exists = if ($kind -in 'repo', 'devenv', 'system') { Test-Path -LiteralPath $mapped } else { $false }
        [void]$out.Add([pscustomobject]@{ raw = $raw; kind = $kind; mapped = $mapped; exists = $exists })
    }
    return $out
}

$services = New-Object System.Collections.ArrayList
$tasks = New-Object System.Collections.ArrayList

foreach ($s in $m.services) {
    $text = (@($s.application, $s.appParameters, $s.appDirectory) | Where-Object { $_ }) -join ' '
    $refs = Map-Paths $text
    $missing = @($refs | Where-Object { -not $_.exists })
    $repoRefs = @($refs | Where-Object { $_.kind -eq 'repo' })
    $status = if ($refs.Count -eq 0) { 'no-ref' } elseif ($missing.Count -eq 0) { 'ready' } else { 'missing-file' }
    # 已注册检查（只读，拿不到就记 unknown，不冒红也不冒绿）
    $registered = $null
    try { $registered = [bool](Get-Service -Name $s.name -ErrorAction SilentlyContinue) } catch { $registered = $null }
    [void]$services.Add([pscustomobject]@{
            name = $s.name; status = $status; registered = $registered
            missing = @($missing | ForEach-Object { $_.raw }); refs = $refs
        })
}

foreach ($t in $m.tasks) {
    $xml = [string]$t.xml
    $parts = New-Object System.Collections.ArrayList
    foreach ($tag in 'Command', 'Arguments', 'WorkingDirectory') {
        foreach ($mm in [regex]::Matches($xml, "<$tag>([\s\S]*?)</$tag>")) { [void]$parts.Add($mm.Groups[1].Value) }
    }
    $refs = Map-Paths ($parts -join ' ')
    $missing = @($refs | Where-Object { -not $_.exists })
    $status = if ($refs.Count -eq 0) { 'no-ref' } elseif ($missing.Count -eq 0) { 'ready' } else { 'missing-file' }
    $tname = ([string]$t.name).TrimStart('\')
    $registered = $null
    try { $registered = [bool](Get-ScheduledTask -TaskName $tname -ErrorAction SilentlyContinue) } catch { $registered = $null }
    [void]$tasks.Add([pscustomobject]@{
            name = $tname; status = $status; registered = $registered
            missing = @($missing | ForEach-Object { $_.raw }); refs = $refs
        })
}

$summary = [ordered]@{
    generatedAt = (Get-Date).ToString('o')
    repoRoot = $RepoRoot; devenvRoot = $devenvRoot; manifest = $Manifest
    services = [ordered]@{
        total = $services.Count
        ready = @($services | Where-Object status -eq 'ready').Count
        missingFile = @($services | Where-Object status -eq 'missing-file').Count
        noRef = @($services | Where-Object status -eq 'no-ref').Count
        readyNotRegistered = @($services | Where-Object { $_.status -eq 'ready' -and $_.registered -eq $false }).Count
    }
    tasks = [ordered]@{
        total = $tasks.Count
        ready = @($tasks | Where-Object status -eq 'ready').Count
        missingFile = @($tasks | Where-Object status -eq 'missing-file').Count
        noRef = @($tasks | Where-Object status -eq 'no-ref').Count
        readyNotRegistered = @($tasks | Where-Object { $_.status -eq 'ready' -and $_.registered -eq $false }).Count
    }
}
$report = [ordered]@{ summary = $summary; services = $services; tasks = $tasks }

if ($Json) {
    $report | ConvertTo-Json -Depth 8
} else {
    Write-Output ("[install-machine] repo=$RepoRoot devenv=$devenvRoot")
    Write-Output ("[install-machine] 服务: 共 {0} / ready {1} / 缺件 {2} / 无引用 {3} / 文件在位但未注册 {4}" -f $summary.services.total, $summary.services.ready, $summary.services.missingFile, $summary.services.noRef, $summary.services.readyNotRegistered)
    Write-Output ("[install-machine] 任务: 共 {0} / ready {1} / 缺件 {2} / 无引用 {3} / 文件在位但未注册 {4}" -f $summary.tasks.total, $summary.tasks.ready, $summary.tasks.missingFile, $summary.tasks.noRef, $summary.tasks.readyNotRegistered)
    Write-Output '[install-machine] 缺件条目:'
    foreach ($x in @($services + $tasks | Where-Object status -eq 'missing-file')) {
        Write-Output ("  - {0} :: {1}" -f $x.name, ($x.missing -join ' ; '))
    }
    Write-Output '[install-machine] 文件在位但尚未注册:'
    foreach ($x in @($services + $tasks | Where-Object { $_.status -eq 'ready' -and $_.registered -eq $false })) {
        Write-Output ("  + {0}" -f $x.name)
    }
}

$hasMissing = ($summary.services.missingFile -gt 0) -or ($summary.tasks.missingFile -gt 0)
if ($Strict -and $hasMissing) { exit 1 }
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
