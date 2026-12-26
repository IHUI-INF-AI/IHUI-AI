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
#   pwsh -File deploy/machine/install-machine.ps1 -Register -DryRun   # 只看计划任务注册计划（不落盘）
#   pwsh -File deploy/machine/install-machine.ps1 -Register           # 注册计划任务（SYSTEM 主体原样；旧机管理员 SID 主体的改指当前账户）
#   pwsh -File deploy/machine/install-machine.ps1 -Register -Force    # 已存在同名任务也按清单重写重注册
#   pwsh -File deploy/machine/install-machine.ps1 -Register -Force -OnlyStale
#       只重写「现役任务的动作仍指旧机缺失路径、且清单映射后已 ready」的任务（不新建、不动已正常任务、跳过 roster 有意停用）
#   pwsh -File deploy/machine/install-machine.ps1 -RegisterServices   # 用 nssm 注册服务（先全部设为手动启动，不启动；同名任务/服务已存在则跳过）
param(
    [switch]$Json,
    [switch]$Strict,
    [switch]$Apply,
    [switch]$Force,
    [switch]$Register,
    [switch]$OnlyStale,
    [switch]$RegisterServices,
    [switch]$DryRun,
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

$PathRe = '[A-Za-z]:[\\/][^"''\s;|<>]+?\.(?:ps1|psm1|mjs|cjs|js|bat|cmd|exe|vbs|py|yml|yaml|conf|cfg|json|sql|txt)\b'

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

# 分类表查询：键是旧机原始路径（大小写不敏感）。bucket=drop 的缺件 = 机主拍板「不恢复」，不再计入 missingFile。
function Get-DispositionBucket {
    param([string]$RawPath)
    if (-not $disp -or -not $RawPath) { return '' }
    foreach ($pp in $disp.items.PSObject.Properties) {
        if ([string]::Equals($pp.Name, $RawPath, [StringComparison]::OrdinalIgnoreCase)) { return [string]$pp.Value[0] }
    }
    return ''
}

# 一次性枚举本机服务/计划任务（逐条 Get-Service/Get-ScheduledTask 在开发机实测约 50 秒，巡检接口会超时）
$serviceSet = $null
try { $serviceSet = @{}; Get-Service -ErrorAction Stop | ForEach-Object { $serviceSet[$_.Name.ToLower()] = $true } } catch { $serviceSet = $null }
$taskSet = $null
try { $taskSet = @{}; Get-ScheduledTask -ErrorAction Stop | ForEach-Object { $taskSet[$_.TaskName.ToLower()] = $true } } catch { $taskSet = $null }

foreach ($s in $m.services) {
    $text = (@($s.application, $s.appParameters, $s.appDirectory) | Where-Object { $_ }) -join ' '
    $refs = Map-Paths $text
    $missing = @($refs | Where-Object { -not $_.exists })
    $realMissing = @($missing | Where-Object { (Get-DispositionBucket $_.raw) -ne 'drop' })
    $disposed = @($missing | Where-Object { (Get-DispositionBucket $_.raw) -eq 'drop' })
    $status = if ($refs.Count -eq 0) { 'no-ref' } elseif ($realMissing.Count -eq 0) { if ($disposed.Count -gt 0) { 'disposed-drop' } else { 'ready' } } else { 'missing-file' }
    # 已注册检查（只读，拿不到就记 unknown，不冒红也不冒绿）
    $registered = if ($null -eq $serviceSet) { $null } else { [bool]$serviceSet.ContainsKey(([string]$s.name).ToLower()) }
    [void]$services.Add([pscustomobject]@{
            name = $s.name; status = $status; registered = $registered
            missing = @($realMissing | ForEach-Object { $_.raw }); disposed = @($disposed | ForEach-Object { $_.raw }); refs = $refs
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
    $realMissing = @($missing | Where-Object { (Get-DispositionBucket $_.raw) -ne 'drop' })
    $disposed = @($missing | Where-Object { (Get-DispositionBucket $_.raw) -eq 'drop' })
    $status = if ($refs.Count -eq 0) { 'no-ref' } elseif ($realMissing.Count -eq 0) { if ($disposed.Count -gt 0) { 'disposed-drop' } else { 'ready' } } else { 'missing-file' }
    $tname = ([string]$t.name).TrimStart('\')
    $registered = if ($null -eq $taskSet) { $null } else { [bool]$taskSet.ContainsKey($tname.ToLower()) }
    [void]$tasks.Add([pscustomobject]@{
            name = $tname; status = $status; registered = $registered
            missing = @($realMissing | ForEach-Object { $_.raw }); disposed = @($disposed | ForEach-Object { $_.raw }); refs = $refs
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
        elseif ($tpl -match '^<home>\\') { $dest = Join-Path $env:USERPROFILE ($tpl.Substring(7) -replace '\\', '/') }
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

# -Register：注册清单里的计划任务（路径按同一映射改写；同名任务已存在不覆盖，-Force 才重写重注册）。
#   主体是 SYSTEM(S-1-5-18) 的原样注册；主体是旧机管理员 SID（S-1-5-21-…）的改指当前运行账户（机主 2026-12-17 拍板，保留原 S4U / 交互式启动方式）。
#   服务注册由 -RegisterServices 走 nssm。-DryRun 只看计划不落盘。
$registerLog = New-Object System.Collections.ArrayList
$registerCounts = [ordered]@{
    total = 0; registered = 0; wouldRegister = 0; alreadyRegistered = 0; skippedNeedsDecision = 0; failed = 0
}
$curSid = ''
if ($IsWindows) { try { $curSid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User.Value } catch { $curSid = '' } }
function Convert-ManifestText {
    param([string]$Text)
    if (-not $Text) { return $Text }
    $repoWin = $RepoRoot.TrimEnd('\'); $devWin = $devenvRoot.TrimEnd('\')
    $repoFwd = $repoWin -replace '\\', '/'; $devFwd = $devWin -replace '\\', '/'
    $t = $Text
    $t = [regex]::Replace($t, '(?i)d:\\devenv\\ihui-prod\\', ($repoWin + '\'))
    $t = [regex]::Replace($t, '(?i)d:\\ihui-ai\\', ($repoWin + '\'))
    $t = [regex]::Replace($t, '(?i)c:\\ihui-ai\\', ($repoWin + '\'))
    $t = [regex]::Replace($t, '(?i)d:\\devenv\\', ($devWin + '\'))
    $t = [regex]::Replace($t, '(?i)d:/devenv/ihui-prod/', ($repoFwd + '/'))
    $t = [regex]::Replace($t, '(?i)d:/ihui-ai/', ($repoFwd + '/'))
    $t = [regex]::Replace($t, '(?i)d:/devenv/', ($devFwd + '/'))
    # 根目录字面量（没有结尾反斜杠，例如 <WorkingDirectory>D:\IHUI-AI</WorkingDirectory>）
    $t = [regex]::Replace($t, '(?i)d:\\ihui-ai(?![\\a-z0-9])', $repoWin)
    $t = [regex]::Replace($t, '(?i)c:\\ihui-ai(?![\\a-z0-9])', $repoWin)
    $t = [regex]::Replace($t, '(?i)d:\\devenv\\ihui-prod(?![\\a-z0-9])', $repoWin)
    $t = [regex]::Replace($t, '(?i)d:\\devenv(?![\\a-z0-9])', $devWin)
    if ($env:USERPROFILE) {
        $up = $env:USERPROFILE.TrimEnd('\')
        $t = [regex]::Replace($t, '(?i)c:\\users\\administrator\\', ($up + '\'))
        $t = [regex]::Replace($t, '(?i)c:\\users\\administrator(?![\\a-z0-9])', $up)
    }
    # 触发器里的旧账户名（例如 <LogonTrigger><UserId>服务器\Administrator</UserId>）→ 当前账户
    if ($env:USERDOMAIN -and $env:USERNAME) {
        $acct = $env:USERDOMAIN + '\' + $env:USERNAME
        $t = [regex]::Replace($t, '(?i)<UserId>\s*(?:[^<>\\]+\\)?Administrator\s*</UserId>', ('<UserId>' + $acct + '</UserId>'))
    }
    return $t
}
if ($Register) {
    # -OnlyStale：只治「现役任务的动作仍指向旧机缺失路径」这一型（2026-12-26 立）。
    # 旧机重装清单里有 70+ 条任务的动作仍是 D:\ 旧路径，Last Result 长期非零并被调度哨兵报失效；
    # 这里复用同一份清单与同一套路径映射，只重写同时满足以下条件的任务：
    #   ① 同名任务当前存在且未禁用；② 当前 XML 里至少有一枚路径映射后不存在；
    #   ③ 清单里的映射结果已经 ready；④ roster 未登记 disabledIntent。
    # 不新建任务、不动正常任务，因此可由部署环每轮幂等调用。
    $rosterDisabled = @{}
    try {
        $rosterPath = Join-Path $RepoRoot 'scripts\data\scheduler-roster.json'
        if (Test-Path -LiteralPath $rosterPath) {
            $rjson = Get-Content -LiteralPath $rosterPath -Raw -Encoding UTF8 | ConvertFrom-Json
            foreach ($rp in $rjson.tasks.PSObject.Properties) {
                if ($rp.Value.disabledIntent -eq $true -or $rp.Value.ignoreFailure -eq $true) { $rosterDisabled[$rp.Name.ToLower()] = $true }
            }
        }
    } catch { $rosterDisabled = @{} }
    $taskByName = @{}
    foreach ($x in $tasks) { $taskByName[([string]$x.name).ToLower()] = $x }

    foreach ($t in $m.tasks) {
        $tname = ([string]$t.name).TrimStart('\')
        $xml = [string]$t.xml
        $registerCounts.total++
        $xml2 = $xml
        $exists = ($null -ne $taskSet -and $taskSet.ContainsKey($tname.ToLower()))
        $staleRefs = @()
        if ($OnlyStale) {
            if (-not $exists) {
                $registerCounts.skippedNeedsDecision++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'skipped-not-existing'; detail = '' })
                continue
            }
            if ($rosterDisabled.ContainsKey($tname.ToLower())) {
                $registerCounts.skippedNeedsDecision++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'skipped-disabled-intent'; detail = '' })
                continue
            }
            $curTask = Get-ScheduledTask -TaskName $tname -ErrorAction SilentlyContinue
            if ($curTask -and ([string]$curTask.State -match 'Disabled')) {
                $registerCounts.skippedNeedsDecision++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'skipped-disabled-state'; detail = '' })
                continue
            }
            $curXml = ''
            try { $curXml = [string](Export-ScheduledTask -TaskName $tname -ErrorAction Stop) } catch { $curXml = '' }
            if (-not $curXml) {
                $registerCounts.skippedNeedsDecision++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'skipped-unreadable-current'; detail = '' })
                continue
            }
            $curParts = New-Object System.Collections.ArrayList
            foreach ($tag in 'Command', 'Arguments', 'WorkingDirectory') {
                foreach ($mm in [regex]::Matches($curXml, "<$tag>([\s\S]*?)</$tag>")) { [void]$curParts.Add($mm.Groups[1].Value) }
            }
            $curRefs = Map-Paths ($curParts -join ' ')
            $staleRefs = @($curRefs | Where-Object { -not $_.exists } | ForEach-Object { $_.raw } | Select-Object -Unique)
            if ($staleRefs.Count -eq 0) {
                $registerCounts.alreadyRegistered++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'not-stale'; detail = '' })
                continue
            }
            $man = $taskByName[$tname.ToLower()]
            if (-not $man -or $man.status -ne 'ready') {
                $registerCounts.skippedNeedsDecision++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'skipped-manifest-not-ready'; detail = (($staleRefs -join ',')) })
                continue
            }
        }
        if ($xml -notmatch '<UserId>\s*S-1-5-18\s*</UserId>') {
            if ($curSid -and $xml -match '<UserId>\s*S-1-5-21-[\d-]+\s*</UserId>') {
                $xml2 = [regex]::Replace($xml, '(?i)<UserId>\s*S-1-5-21-[\d-]+\s*</UserId>', ('<UserId>' + $curSid + '</UserId>'))
            } else {
                $registerCounts.skippedNeedsDecision++
                [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'skipped-needs-decision'; detail = '主体既不是 SYSTEM 也不是可映射的旧管理员 SID' })
                continue
            }
        }
        if ($exists -and -not ($Force -or $OnlyStale)) {
            $registerCounts.alreadyRegistered++
            [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'already-registered'; detail = '' })
            continue
        }
        if ($DryRun) {
            $registerCounts.wouldRegister++
            [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'would-register'; detail = (($staleRefs -join ',')) })
            continue
        }
        try {
            $newXml = Convert-ManifestText $xml2
            Register-ScheduledTask -TaskName $tname -Xml $newXml -Force -ErrorAction Stop | Out-Null
            $registerCounts.registered++
            [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'registered'; detail = (($staleRefs -join ',')) })
        } catch {
            $registerCounts.failed++
            [void]$registerLog.Add([pscustomobject]@{ name = $tname; status = 'failed'; detail = $_.Exception.Message })
        }
    }
}

# -RegisterServices：用 nssm 把清单里 ready 的服务注册成 Windows 服务（机主 2026-12-17 拍板：先全部设为手动启动、不启动；逐项验证后再切回清单原启动方式）。
#   跳过：已注册同名服务、已存在同名计划任务（当前线上载体）、no-ref / missing-file / disposed-drop 条目。
#   nssm 位置 = <devenv>\tools\nssm\win64\nssm.exe。
$svcLog = New-Object System.Collections.ArrayList
$svcCounts = [ordered]@{
    total = 0; installed = 0; wouldInstall = 0; alreadyRegistered = 0; skippedTaskCollision = 0; skippedNotReady = 0; failed = 0
}
$nssmPath = ''
foreach ($cand in @((Join-Path $devenvRoot 'tools\nssm\win64\nssm.exe'), (Join-Path $devenvRoot 'tools\nssm\nssm-2.24\win64\nssm.exe'))) {
    if (Test-Path -LiteralPath $cand) { $nssmPath = $cand; break }
}
if (-not $nssmPath) { $nssmPath = Join-Path $devenvRoot 'tools\nssm\win64\nssm.exe' }
$svcStatusByName = @{}
foreach ($x in $services) { $svcStatusByName[$x.name] = $x.status }
if ($RegisterServices) {
    if (-not (Test-Path -LiteralPath $nssmPath)) {
        Write-Output "[install-machine] -RegisterServices 需要 nssm: $nssmPath 不存在"
        exit 2
    }
    foreach ($s in $m.services) {
        $sname = [string]$s.name
        $svcCounts.total++
        $st = if ($svcStatusByName.ContainsKey($sname)) { $svcStatusByName[$sname] } else { 'unknown' }
        if ($st -ne 'ready') {
            $svcCounts.skippedNotReady++
            [void]$svcLog.Add([pscustomobject]@{ name = $sname; status = 'skipped-not-ready'; detail = $st })
            continue
        }
        if ($null -ne $serviceSet -and $serviceSet.ContainsKey($sname.ToLower())) {
            $svcCounts.alreadyRegistered++
            [void]$svcLog.Add([pscustomobject]@{ name = $sname; status = 'already-registered'; detail = '' })
            continue
        }
        if ($null -ne $taskSet -and $taskSet.ContainsKey($sname.ToLower())) {
            $svcCounts.skippedTaskCollision++
            [void]$svcLog.Add([pscustomobject]@{ name = $sname; status = 'skipped-task-collision'; detail = '同名计划任务已在承载' })
            continue
        }
        if ($DryRun) {
            $svcCounts.wouldInstall++
            [void]$svcLog.Add([pscustomobject]@{ name = $sname; status = 'would-install'; detail = '' })
            continue
        }
        try {
            $app = Convert-ManifestText ([string]$s.application)
            $params = if ($s.appParameters) { Convert-ManifestText ([string]$s.appParameters) } else { '' }
            $dir = if ($s.appDirectory) { Convert-ManifestText ([string]$s.appDirectory) } else { '' }
            $out = & $nssmPath install $sname $app 2>&1
            if ($LASTEXITCODE -ne 0) { throw ('nssm install rc=' + $LASTEXITCODE + ' ' + (($out -join ' ') -replace '\s+', ' ')) }
            if ($params) { & $nssmPath set $sname AppParameters $params 2>&1 | Out-Null; if ($LASTEXITCODE -ne 0) { throw ('nssm set AppParameters rc=' + $LASTEXITCODE) } }
            if ($dir) { & $nssmPath set $sname AppDirectory $dir 2>&1 | Out-Null; if ($LASTEXITCODE -ne 0) { throw ('nssm set AppDirectory rc=' + $LASTEXITCODE) } }
            & $nssmPath set $sname Start SERVICE_DEMAND_START 2>&1 | Out-Null
            if ($LASTEXITCODE -ne 0) { throw ('nssm set Start rc=' + $LASTEXITCODE) }
            $svcCounts.installed++
            [void]$svcLog.Add([pscustomobject]@{ name = $sname; status = 'installed'; detail = ('manifestStart=' + [string]$s.start) })
        } catch {
            $svcCounts.failed++
            [void]$svcLog.Add([pscustomobject]@{ name = $sname; status = 'failed'; detail = $_.Exception.Message })
        }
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
        disposedDrop = @($services | Where-Object status -eq 'disposed-drop').Count
        readyNotRegistered = @($services | Where-Object { $_.status -eq 'ready' -and $_.registered -eq $false }).Count
    }
    tasks = [ordered]@{
        total = $tasks.Count
        ready = @($tasks | Where-Object status -eq 'ready').Count
        missingFile = @($tasks | Where-Object status -eq 'missing-file').Count
        noRef = @($tasks | Where-Object status -eq 'no-ref').Count
        disposedDrop = @($tasks | Where-Object status -eq 'disposed-drop').Count
        readyNotRegistered = @($tasks | Where-Object { $_.status -eq 'ready' -and $_.registered -eq $false }).Count
    }
    apply = [ordered]@{
        enabled = [bool]$Apply
        force = [bool]$Force
        mapError = $installMapError
        counts = $installCounts
    }
    register = [ordered]@{
        enabled = [bool]$Register
        dryRun = [bool]$DryRun
        counts = $registerCounts
    }
    registerServices = [ordered]@{
        enabled = [bool]$RegisterServices
        dryRun = [bool]$DryRun
        nssmPath = $nssmPath
        counts = $svcCounts
    }
}
$report = [ordered]@{ summary = $summary; services = $services; tasks = $tasks; install = $installLog; register = $registerLog; registerServices = $svcLog }

if ($Json) {
    $report | ConvertTo-Json -Depth 8
} else {
    Write-Output ("[install-machine] repo=$RepoRoot devenv=$devenvRoot")
    Write-Output ("[install-machine] 服务: 共 {0} / ready {1} / 缺件 {2} / 无引用 {3} / 不恢复 {4} / 文件在位但未注册 {5}" -f $summary.services.total, $summary.services.ready, $summary.services.missingFile, $summary.services.noRef, $summary.services.disposedDrop, $summary.services.readyNotRegistered)
    Write-Output ("[install-machine] 任务: 共 {0} / ready {1} / 缺件 {2} / 无引用 {3} / 不恢复 {4} / 文件在位但未注册 {5}" -f $summary.tasks.total, $summary.tasks.ready, $summary.tasks.missingFile, $summary.tasks.noRef, $summary.tasks.disposedDrop, $summary.tasks.readyNotRegistered)
    Write-Output '[install-machine] 缺件条目:'
    foreach ($x in @($services + $tasks | Where-Object status -eq 'missing-file')) {
        Write-Output ("  - {0} :: {1}" -f $x.name, ($x.missing -join ' ; '))
    }
    Write-Output '[install-machine] 按分类表不恢复(disposed-drop):'
    foreach ($x in @($services + $tasks | Where-Object status -eq 'disposed-drop')) {
        Write-Output ("  ~ {0} :: {1}" -f $x.name, ($x.disposed -join ' ; '))
    }
    Write-Output '[install-machine] 文件在位但尚未注册:'
    foreach ($x in @($services + $tasks | Where-Object { $_.status -eq 'ready' -and $_.registered -eq $false })) {
        Write-Output ("  + {0}" -f $x.name)
    }
    if ($Apply) {
        Write-Output ("[install-machine] -Apply: 共 {0} / 新装 {1} / 原地在位 {2} / 已一致 {3} / 已存在不同 {4} / 源缺失 {5} / 失败 {6}" -f $installCounts.total, $installCounts.installed, $installCounts.inPlace, $installCounts.alreadyInstalled, $installCounts.existsDifferent, $installCounts.missingSource, $installCounts.failed)
        foreach ($x in $installLog) { Write-Output ("  [{0}] {1} -> {2}" -f $x.status, $x.source, $x.dest) }
    }
    if ($Register) {
        Write-Output ("[install-machine] -Register: 共 {0} / 已注册 {1} / 将注册 {2} / 已存在 {3} / 跳过待定 {4} / 失败 {5}" -f $registerCounts.total, $registerCounts.registered, $registerCounts.wouldRegister, $registerCounts.alreadyRegistered, $registerCounts.skippedNeedsDecision, $registerCounts.failed)
        foreach ($x in $registerLog) { if ($x.status -eq 'failed') { Write-Output ("  [failed] {0} :: {1}" -f $x.name, $x.detail) } }
        if ($OnlyStale -and -not $Json) {
            foreach ($x in $registerLog) {
                if ($x.status -eq 'registered') { Write-Output ("  [healed] {0} <- 旧动作缺失 {1}" -f $x.name, $x.detail) }
                elseif ($x.status -eq 'would-register') { Write-Output ("  [would-heal] {0} <- 旧动作缺失 {1}" -f $x.name, $x.detail) }
            }
        }
    }
    if ($RegisterServices) {
        Write-Output ("[install-machine] -RegisterServices: 共 {0} / 已装 {1} / 将装 {2} / 已存在 {3} / 同名任务承载跳过 {4} / 未就绪跳过 {5} / 失败 {6}" -f $svcCounts.total, $svcCounts.installed, $svcCounts.wouldInstall, $svcCounts.alreadyRegistered, $svcCounts.skippedTaskCollision, $svcCounts.skippedNotReady, $svcCounts.failed)
        foreach ($x in $svcLog) { if ($x.status -eq 'failed') { Write-Output ("  [failed] {0} :: {1}" -f $x.name, $x.detail) } }
    }
}

$hasMissing = ($summary.services.missingFile -gt 0) -or ($summary.tasks.missingFile -gt 0)
if ($Apply -and $installCounts.failed -gt 0) { exit 1 }
if ($Strict -and $hasMissing) { exit 1 }
exit 0