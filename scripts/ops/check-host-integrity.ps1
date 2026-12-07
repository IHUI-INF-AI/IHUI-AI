#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI-AI 宿主完整性守门（2026-12-01 机主定案）
# 作用：禁止把机主的办公/生产机当实验台——虚拟硬盘、引导项、分区、系统镜像。
# 判据：① 启动配置里有指向虚拟硬盘（vhd=）的引导项/恢复项；② 有虚拟硬盘挂载成磁盘；
#       ③ 扫描范围内残留 *.vhd / *.vhdx；④ 启动项或计划任务里挂着虚拟硬盘；
#       ⑤ 存在 subst 虚拟盘符；⑥ PATH/启动项/计划任务引用了不存在的盘符（只提醒，不判违规）。
# 退出码：0 通过 / 1 发现违规 / 2 未判定（取不到证据，不冒绿也不冒红）
# 用法：pwsh -File scripts/ops/check-host-integrity.ps1 [-ScanRoot 'D:\DevEnv'] [-ShowExempt]

param(
    [string[]]$ScanRoot,
    [switch]$ShowExempt
)

$ErrorActionPreference = 'SilentlyContinue'

$violations   = New-Object System.Collections.Generic.List[string]
$exemptions   = New-Object System.Collections.Generic.List[string]
$undetermined = New-Object System.Collections.Generic.List[string]
$passed       = New-Object System.Collections.Generic.List[string]

# ---------------------------------------------------------------- ① 启动配置
$bcd = & bcdedit /enum all 2>&1 | Out-String
if ([string]::IsNullOrWhiteSpace($bcd)) {
    $undetermined.Add('读不到启动配置（需要管理员权限）')
} elseif ($bcd -match '(?i)vhd=') {
    $violations.Add('启动配置里仍有指向虚拟硬盘的引导项或恢复项（bcdedit 里出现 vhd=）')
} else {
    $passed.Add('启动配置干净：没有任何虚拟硬盘引导项')
}

# ---------------------------------------------------------------- ② 已挂载的虚拟硬盘
$disks = Get-CimInstance -Namespace root/microsoft/windows/storage -ClassName MSFT_Disk -ErrorAction SilentlyContinue
if (-not $disks) {
    $undetermined.Add('读不到磁盘列表（存储服务未响应）')
} else {
    $found = $false
    foreach ($d in $disks) {
        # 15 = 文件虚拟盘（虚拟硬盘）
        if ($d.BusType -eq 15 -or $d.FriendlyName -match '(?i)\.vhd') {
            $found = $true
            $violations.Add("磁盘 $($d.Number) 是被挂载的虚拟硬盘：$($d.FriendlyName)")
        }
    }
    if (-not $found) { $passed.Add('当前没有虚拟硬盘被挂载成磁盘') }
}

# ---------------------------------------------------------------- ③ 落盘残留文件
if (-not $ScanRoot) {
    $ScanRoot = @('D:\DevEnv', (Join-Path $env:USERPROFILE 'Desktop'), (Join-Path $env:USERPROFILE 'Documents'), 'C:\Users\Public')
}
$exemptRoots = @('C:\Program Files\WindowsApps', 'C:\Windows', 'C:\Program Files', 'C:\Program Files (x86)')

$scannedAny = $false
foreach ($root in $ScanRoot) {
    if (-not (Test-Path $root)) { continue }
    $scannedAny = $true
    foreach ($ext in @('vhd', 'vhdx')) {
        Get-ChildItem -Path $root -Recurse -Depth 3 -File -Filter "*.$ext" -Force -ErrorAction SilentlyContinue |
            ForEach-Object {
            $isExempt = $false
            foreach ($e in $exemptRoots) {
                if ($_.FullName.StartsWith($e, [System.StringComparison]::OrdinalIgnoreCase)) { $isExempt = $true; break }
            }
            if ($isExempt) {
                $exemptions.Add("应用自带虚拟盘（非人为实验）：$($_.FullName)")
            } else {
                $violations.Add(("残留虚拟硬盘文件：{0}（{1:N2} GB，创建于 {2}）" -f $_.FullName, ($_.Length / 1GB), $_.CreationTime.ToString('yyyy-MM-dd HH:mm')))
            }
        }
    }
}
if (-not $scannedAny) { $undetermined.Add('扫描范围内的目录都不存在，未能核对残留文件') }
elseif ($violations.Count -eq 0) { $passed.Add('扫描范围内没有人为留下的 *.vhd / *.vhdx') }

# ---------------------------------------------------------------- ④ 启动项与计划任务
$runKeys = @(
    'HKLM:\Software\Microsoft\Windows\CurrentVersion\Run',
    'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run',
    'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Run'
)
$runHit = $false
foreach ($key in $runKeys) {
    $props = Get-ItemProperty -Path $key -ErrorAction SilentlyContinue
    if (-not $props) { continue }
    foreach ($p in $props.PSObject.Properties) {
        if ($p.Value -is [string] -and $p.Value -match '(?i)vhd') {
            $runHit = $true
            $violations.Add("启动项 $key 下的 $($p.Name) 指向虚拟硬盘：$($p.Value)")
        }
    }
}
if (-not $runHit) { $passed.Add('注册表启动项里没有挂载虚拟硬盘的条目') }

$taskText = & schtasks /query /fo csv /v 2>$null | Out-String
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($taskText)) {
    $undetermined.Add('读不到计划任务列表（schtasks 未返回结果或权限不足）')
} elseif ($taskText -match '(?i)vhd') {
    $violations.Add('计划任务列表里出现 vhd 字样，需要人工核对是哪一条在挂盘')
} else {
    $passed.Add('计划任务里没有挂载虚拟硬盘的动作')
}

# ---------------------------------------------------------------- ⑤ 虚拟盘符（subst）
# 2026-12-07 立：subst 把任意目录伪造成盘符（S:\ => C:\IHUI-AI），不是真实卷，
# 却会被资源管理器/构建工具/Agent 当成磁盘；Gradle 经 subst 盘还会报
# .gradle\...\last-build.bin 找不到（docs/DEVELOPMENT.md 已有 subst G: 先例）。
# 守门只判不改：发现即违规，摘除动作由人/运维执行（subst <盘符>: /D）。
$substText = (& cmd /c subst 2>$null | Out-String)
if ($LASTEXITCODE -ne 0) {
    $undetermined.Add('读不到 subst 虚拟盘符列表（cmd /c subst 返回失败）')
} else {
    $substLines = @($substText -split "`r?`n" | Where-Object { $_ -match '^[A-Za-z]:\\:' })
    if ($substLines.Count -gt 0) {
        foreach ($line in $substLines) {
            $violations.Add("存在 subst 虚拟盘符（不是真实磁盘，禁止再建）：$($line.Trim())")
        }
    } else {
        $passed.Add('没有 subst 虚拟盘符')
    }
}

# ---------------------------------------------------------------- ⑥ 活跃配置引用不存在的盘符（只提醒）
# 2026-12-07 立（S 盘事件后扩展）：PATH、启动项、计划任务里写死已不存在的盘符，
# 会让工具启动或遍历 PATH 时报“找不到盘/路径”；但多数程序会静默跳过，
# 所以本项只报数（[提醒]），不判违规、不改变退出码，避免变成恒红门（AGENTS.md §12e）。
$warnings = New-Object System.Collections.Generic.List[string]
$driveExists = @{}
foreach ($scope in @('Machine', 'User')) {
    $envPath = [Environment]::GetEnvironmentVariable('Path', $scope)
    if ([string]::IsNullOrWhiteSpace($envPath)) { continue }
    foreach ($entry in ($envPath -split ';')) {
        if ($entry -notmatch '^([A-Za-z]):\\') { continue }
        $d = $matches[1].ToUpperInvariant()
        if (-not $driveExists.ContainsKey($d)) { $driveExists[$d] = Test-Path -LiteralPath "${d}:\" }
        if (-not $driveExists[$d]) { $warnings.Add("$scope Path 引用了不存在的盘符 ${d}: —— $entry") }
    }
}
foreach ($key in $runKeys) {
    $props = Get-ItemProperty -Path $key -ErrorAction SilentlyContinue
    if (-not $props) { continue }
    foreach ($p in $props.PSObject.Properties) {
        if ($p.Value -isnot [string]) { continue }
        foreach ($m in [regex]::Matches($p.Value, '(?i)([A-Z]):\\')) {
            $d = $m.Groups[1].Value.ToUpperInvariant()
            if (-not $driveExists.ContainsKey($d)) { $driveExists[$d] = Test-Path -LiteralPath "${d}:\" }
            if (-not $driveExists[$d]) { $warnings.Add("启动项 $key\$($p.Name) 引用了不存在的盘符 ${d}: —— $($p.Value)") }
        }
    }
}
$taskWarned = @{}
if (-not [string]::IsNullOrWhiteSpace($taskText)) {
    foreach ($m in [regex]::Matches($taskText, '(?i)([A-Z]):\\')) {
        $d = $m.Groups[1].Value.ToUpperInvariant()
        if ($taskWarned.ContainsKey($d)) { continue }
        if (-not $driveExists.ContainsKey($d)) { $driveExists[$d] = Test-Path -LiteralPath "${d}:\" }
        if (-not $driveExists[$d]) { $taskWarned[$d] = $true; $warnings.Add("计划任务列表里出现不存在的盘符 ${d}:（需人工核对是哪一条）") }
    }
}
if ($warnings.Count -eq 0) { $passed.Add('PATH、启动项、计划任务引用的盘符都真实存在') }

# ---------------------------------------------------------------- 输出
"IHUI-AI 宿主完整性检查"
"检查时间：$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"
""
foreach ($s in $passed)       { "[通过] $s" }
foreach ($s in $exemptions)  { "[例外] $s" }
foreach ($s in $undetermined){ "[未判定] $s" }
foreach ($s in $warnings)    { "[提醒] $s" }
foreach ($s in $violations)  { "[违规] $s" }
""
if ($ShowExempt -eq $false) { }
"合计：违规 $($violations.Count) 项，例外 $($exemptions.Count) 项，未判定 $($undetermined.Count) 项，提醒 $($warnings.Count) 项。"

if ($violations.Count -gt 0) {
    ""
    "处置：立即清除（引导项、挂载、残留文件、启动项、subst 虚拟盘符五处都要清），回滚证据写进提交信息；"
    "系统级验证一律改走 CI 或云主机，不得再动本机。"
    exit 1
}
if ($undetermined.Count -gt 0 -and $violations.Count -eq 0) {
    ""
    "说明：有检查项取不到证据，按未判定处理，不计通过。请用管理员权限重跑。"
    exit 2
}
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
