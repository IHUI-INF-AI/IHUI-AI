# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
# machine/install-machine.ps1 — 机器自治底座自检/恢复器（P0 自检 + P1 -Apply，2026-12-16）
# 单一清单 = deploy/win/autonomy-manifest.json（本脚本不另立第二份清单）。
# 干什么：把清单里每条服务/任务/外置件引用的旧机绝对路径，按「盘符无关」规则映射到本机：
#   旧 D:\DevEnv\ihui-prod\X  |  旧 D:\IHUI-AI\X  →  <仓库根>\X
#   旧 D:\DevEnv\X                                 →  <devenv 根>\X
# 然后逐条核对：文件在不在（→ ready / missing-file / no-ref），服务/任务是否已注册（→ registered）。
# -Apply：只把 deploy/machine/asset-disposition.json 里 bucket=copy-from-repo/rebuild 且
#   deploy/machine/install-map.json 列出的「仓库源在位」条目部署到目标位置；不联网、不装第三方
#   （reinstall 走 vendor.lock.json + scripts/ops/vendor-lock-fetch.mjs）、不注册服务/计划任务。
# 用法：
#   pwsh -File deploy/machine/install-machine.ps1                 # 只读自检（默认）
#   pwsh -File deploy/machine/install-machine.ps1 -Json           # 输出 JSON（给 admin 巡检用）
#   pwsh -File deploy/machine/install-machine.ps1 -Strict         # 有缺件时退出码 1（给门禁/CI 用）
#   pwsh -File deploy/machine/install-machine.ps1 -Apply          # 安装 copy-from-repo + rebuild 在位项
#   pwsh -File deploy/machine/install-machine.ps1 -Apply -Force   # 目标已存在且内容不同时覆盖
#   pwsh -File deploy/machine/install-machine.ps1 -Apply -Json    # 机器可读结果（含 applied 明细）
param(
    [switch]$Json,
    [switch]$Strict,
    [switch]$Apply,
    [switch]$Force,
    [string]$Manifest = '',
    [string]$InstallMap = '',
    [string]$Disposition = ''
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
if (-not $Manifest) { $Manifest = Join-Path $RepoRoot 'deploy/win/autonomy-manifest.json' }
if (-not $InstallMap) { $InstallMap = Join-Path $RepoRoot 'deploy/machine/install-map.json' }
if (-not $Disposition) { $Disposition = Join-Path $RepoRoot 'deploy/machine/asset-disposition.json' }
$devenvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } elseif ($IsWindows) { (Split-Path -Qualifier $RepoRoot) + '\DevEnv' } else { Join-Path (Split-Path -Parent $RepoRoot) 'DevEnv' }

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

# 资产分类表 + 装机映射表（-Apply 的唯一数据源；两表键必须对得上，否则显式未判定）
$disp = $null
if (Test-Path -LiteralPath $Disposition) {
    try { $disp = Get-Content -LiteralPath $Disposition -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $disp = $null }
}
$imap = $null
if (Test-Path -LiteralPath $InstallMap) {
    try { $imap = Get-Content -LiteralPath $InstallMap -Raw -Encoding UTF8 | ConvertFrom-Json } catch { $imap = $null }
}
$installItems = New-Object System.Collections.ArrayList
$installMapError = ''
if ($Apply) {
    if (-not $disp -or -not $imap) {
        Write-Output '[install-machine] -Apply 需要 asset-disposition.json 与 install-map.json 同时在位'
        exit 2
    }
    $want = @()
    foreach ($pp in $disp.items.PSObject.Properties) {
        $bucket = [string]$pp.Value[0]
        if ($bucket -in 'copy-from-repo', 'rebuild') { $want += $pp.Name.ToLower() }
    }
    $got = @($imap.items.PSObject.Properties | ForEach-Object { $_.Name.ToLower() })
    $missingInMap = @($want | Where-Object { $_ -notin $got })
    $extraInMap = @($got | Where-Object { $_ -notin $want })
    if ($missingInMap.Count -gt 0 -or $extraInMap.Count -gt 0) {
        $installMapError = "install-map 与 asset-disposition 不一致（缺映射 $($missingInMap.Count) / 多映射 $($extraInMap.Count)）"
        Write-Output "[install-machine] $installMapError"
        exit 2
    }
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
        if ($lower.StartsWith('d:\devenv\ihui-prod\')) { $kind = 'repo'; $mapped = Join-Path $RepoRoot ($raw.Substring(20) -replace '\\', '/') }
        elseif ($lower.StartsWith('d:\ihui-ai\')) { $kind = 'repo'; $mapped = Join-Path $RepoRoot ($raw.Substring(11) -replace '\\', '/') }
        elseif ($lower.StartsWith('c:\ihui-ai\')) { $kind = 'repo'; $mapped = Join-Path $RepoRoot ($raw.Substring(11) -replace '\\', '/') }
        elseif ($lower.StartsWith('d:\devenv\')) { $kind = 'devenv'; $mapped = Join-Path $devenvRoot ($raw.Substring(10) -replace '\\', '/') }
        elseif ($lower.StartsWith('c:\users\administrator\') -and $env:USERPROFILE) { $kind = 'system'; $mapped = Join-Path $env:USERPROFILE ($raw.Substring(23) -replace '\\', '/') }
        elseif ($lower.StartsWith('d:\baidusyncdisk\')) { $kind = 'sync'; $mapped = $raw }
        $exists = if ($kind -in 'repo', 'devenv', 'system') { Test-Path -LiteralPath $mapped } else { $false }
        [void]$out.Add([pscustomobject]@{ raw = $raw; kind = $kind; mapped = $mapped; exists = $exists })
    }
    return $out
}

$services = New-Object System.Collections.ArrayList
$tasks = New-Object System.Collections.ArrayList

# 一次性枚举本机服务/计划任务（逐条 Get-Service/Get-ScheduledTask 在开发机实测约 50 秒，巡检接口会超时）
$serviceSet = $null
try { $serviceSet = @{}; Get-Service -ErrorAction Stop | ForEach-Object { $serviceSet[$_.Name.ToLower()] = $true } } catch { $serviceSet = $null }
$taskSet = $null
try { $taskSet = @{}; Get-ScheduledTask -ErrorAction Stop | ForEach-Object { $taskSet[$_.TaskName.ToLower()] = $true } } catch { $taskSet = $null }

foreach ($s in $m.services) {
    $text = (@($s.application, $s.appParameters, $s.appDirectory) | Where-Object { $_ }) -join ' '
    $refs = Map-Paths $text
    $missing = @($refs | Where-Object { -not $_.exists })
    $repoRefs = @($refs | Where-Object { $_.kind -eq 'repo' })
    $status = if ($refs.Count -eq 0) { 'no-ref' } elseif ($missing.Count -eq 0) { 'ready' } else { 'missing-file' }
    # 已注册检查（只读，拿不到就记 unknown，不冒红也不冒绿）
    $registered = if ($null -eq $serviceSet) { $null } else { [bool]$serviceSet.ContainsKey(([string]$s.name).ToLower()) }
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
    $registered = if ($null -eq $taskSet) { $null } else { [bool]$taskSet.ContainsKey($tname.ToLower()) }
    [void]$tasks.Add([pscustomobject]@{
            name = $tname; status = $status; registered = $registered
            missing = @($missing | ForEach-Object { $_.raw }); refs = $refs
        })
}

# -Apply：只装 copy-from-repo + rebuild 且仓库源在位的条目（不联网、不动服务/计划任务）
$installLog = New-Object System.Collections.ArrayList
$installCounts = [ordered]@{
    total = 0; installed = 0; inPlace = 0; alreadyInstalled = 0
    wouldInstall = 0; existsDifferent = 0; missingSource = 0; failed = 0
}
if ($Apply) {
    foreach ($pp in $imap.items.PSObject.Properties) {
        $spec = $pp.Value
        $srcRel = ([string]$spec.source) -replace '\\', '/'
        $src = Join-Path $RepoRoot $srcRel
        $tpl = [string]$spec.dest
        $dest = $tpl
        if ($tpl -match '^<repo>\\') { $dest = Join-Path $RepoRoot ($tpl.Substring(7) -replace '\\', '/') }
        elseif ($tpl -match '^<devenv>\\') { $dest = Join-Path $devenvRoot ($tpl.Substring(9) -replace '\\', '/') }
        elseif ($tpl -match '^<repo>/') { $dest = Join-Path $RepoRoot ($tpl.Substring(6) -replace '\\', '/') }
        elseif ($tpl -match '^<devenv>/') { $dest = Join-Path $devenvRoot ($tpl.Substring(8) -replace '\\', '/') }
        $srcExists = Test-Path -LiteralPath $src -PathType Leaf
        $destExists = Test-Path -LiteralPath $dest -PathType Leaf
        $cmp = if ($IsWindows) { [StringComparison]::OrdinalIgnoreCase } else { [StringComparison]::Ordinal }
        $samePath = [string]::Equals([IO.Path]::GetFullPath($src), [IO.Path]::GetFullPath($dest), $cmp)
        $status = ''
        if (-not $srcExists) {
            $status = 'missing-source'; $installCounts.missingSource++
        } elseif ($destExists) {
            $sameHash = $false
            try { $sameHash = (Get-FileHash -LiteralPath $src -Algorithm SHA256).Hash -eq (Get-FileHash -LiteralPath $dest -Algorithm SHA256).Hash } catch { $sameHash = $false }
            if ($samePath -or $sameHash) {
                if ($samePath) { $status = 'in-place'; $installCounts.inPlace++ } else { $status = 'already-installed'; $installCounts.alreadyInstalled++ }
            } elseif ($Force) {
                try {
                    Copy-Item -LiteralPath $src -Destination $dest -Force
                    $status = 'updated'; $installCounts.installed++
                } catch { $status = 'failed'; $installCounts.failed++ }
            } else {
                $status = 'exists-different'; $installCounts.existsDifferent++
            }
        } else {
            try {
                $parent = Split-Path -Parent $dest
                if ($parent -and -not (Test-Path -LiteralPath $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
                Copy-Item -LiteralPath $src -Destination $dest -Force
                $status = 'installed'; $installCounts.installed++
            } catch { $status = 'failed'; $installCounts.failed++ }
        }
        $installCounts.total++
        [void]$installLog.Add([pscustomobject]@{
                key = $pp.Name; bucket = [string]$spec.bucket; source = $srcRel
                dest = $dest; status = $status
            })
    }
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
    apply = [ordered]@{
        enabled = [bool]$Apply
        force = [bool]$Force
        mapError = $installMapError
        counts = $installCounts
    }
}
$report = [ordered]@{ summary = $summary; services = $services; tasks = $tasks; install = $installLog }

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
    if ($Apply) {
        Write-Output ("[install-machine] -Apply: 共 {0} / 新装 {1} / 原地在位 {2} / 已一致 {3} / 已存在不同 {4} / 源缺失 {5} / 失败 {6}" -f $installCounts.total, $installCounts.installed, $installCounts.inPlace, $installCounts.alreadyInstalled, $installCounts.existsDifferent, $installCounts.missingSource, $installCounts.failed)
        foreach ($x in $installLog) { Write-Output ("  [{0}] {1} -> {2}" -f $x.status, $x.source, $x.dest) }
    }
}

$hasMissing = ($summary.services.missingFile -gt 0) -or ($summary.tasks.missingFile -gt 0)
if ($Apply -and $installCounts.failed -gt 0) { exit 1 }
if ($Strict -and $hasMissing) { exit 1 }
exit 0