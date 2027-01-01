#requires -Version 5.1
# 计划任务以系统自带 powershell.exe(5.1) 调用本脚本,语法按 5.1 兼容维护(勿使用 PS7 专属语法)
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

<#
  IHUI-AI 磁盘滚动清理
  只清理可再生成的构建产物与缓存，不触碰生产数据、数据库、备份与仓库源码。

  策略：
    1. apps\web\.next-*  保留最近 3 个，.next 与 .next-dev 永不动
    2. DevEnv\ihui-prod\tmp\build-artifacts-*  每个目录内保留最近 3 个 + 名称含 bak/rollback 的回滚点
    3. DevEnv\Temp  保留 7 天
    4. Doubao sdk_storage\log  保留 6 小时（2026-12-15 收紧：单个日志 150MB、一天能堆 2GB+）

  用法：
    powershell -NoProfile -ExecutionPolicy Bypass -File disk-rolling-cleanup.ps1 -DryRun
    powershell -NoProfile -ExecutionPolicy Bypass -File disk-rolling-cleanup.ps1
#>
param(
    [switch]$DryRun,
    [int]$KeepNext = 3,
    [int]$TempDays = 7,
    [int]$UserTempDays = 3,
    [int]$RuntimeLogRetentionDays = 30,
    [int]$LogDays = 2,
    [int]$LogHours = 6
)

$ErrorActionPreference = 'SilentlyContinue'
$now = Get-Date
$repoRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$devenvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } elseif ([IO.Directory]::Exists('D:\DevEnv')) { 'D:\DevEnv' } else { Split-Path -Parent $repoRoot }
$logDir = Join-Path $devenvRoot 'logs'
if (-not (Test-Path $logDir)) { New-Item -ItemType Directory -Path $logDir -Force | Out-Null }
$logFile = Join-Path $logDir ("disk-rolling-cleanup_{0:yyyyMM}.log" -f $now)

function Write-Log([string]$msg) {
    $line = "[{0:yyyy-MM-dd HH:mm:ss}] {1}" -f (Get-Date), $msg
    Write-Output $line
    Add-Content -LiteralPath $logFile -Value $line -Encoding UTF8
}

function Get-DirSize([string]$path) {
    (Get-ChildItem -LiteralPath $path -Recurse -File -Force -ErrorAction SilentlyContinue |
        Measure-Object Length -Sum).Sum
}

function Remove-Target([string]$path, [string]$reason) {
    if (-not (Test-Path -LiteralPath $path)) { return 0 }
    $size = Get-DirSize $path
    if ($DryRun) {
        Write-Log ("[预演] {0}  {1:N2} GB  {2}" -f $path, ($size / 1GB), $reason)
        return 0
    }
    try { [System.IO.Directory]::Delete($path, $true) } catch { }
    if (Test-Path -LiteralPath $path) {
        cmd /c "rd /s /q `"$path`"" 2>$null | Out-Null
    }
    $after = Get-DirSize $path
    $freed = $size - $after
    Write-Log ("[已删] {0}  {1:N2} GB  {2}" -f $path, ($freed / 1GB), $reason)
    return $freed
}

$totalFreed = 0
Write-Log ("===== 开始滚动清理{0} =====" -f $(if ($DryRun) { '（预演）' } else { '' }))

# 1. web 历史构建目录
# 蓝绿槽位与正在发布/灰度/构建的目录绝不能被当作历史构建清理：2026-12-26 实测清理扫描后
# 与部署换位交错，按旧路径删掉了刚换入的 .next-blue(3.4GB)，导致目标色 500 与预热卡死。
# 因此只允许清理 .next-*.stale-* 备份目录（部署换位时明确让开的旧目录），
# 且蓝/绿槽位、staging/canary 与 .next/.next-dev 永久受保护。
$webRoot = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'apps\web'
if (Test-Path $webRoot) {
    $protected = @('.next', '.next-dev', '.next-blue', '.next-green', '.next-staging', '.next-canary')
    try {
        $bgState = Get-Content -LiteralPath (Join-Path $repoRoot 'deploy\run\web-bluegreen.json') -Raw -ErrorAction Stop | ConvertFrom-Json
        if ($bgState.active -match '^(blue|green)$') {
            $otherColor = if ($bgState.active -eq 'blue') { 'green' } else { 'blue' }
            $protected += ".next-$($bgState.active)"
            $protected += ".next-$otherColor"
        }
    } catch { }
    $allNext = @(Get-ChildItem -LiteralPath $webRoot -Directory -Force | Where-Object { $_.Name -like '.next-*' })
    $candidates = @($allNext | Where-Object { $protected -notcontains $_.Name -and $_.Name -match '^\.next-(blue|green)\.stale-\d{14}$' } | Sort-Object LastWriteTime -Descending)
    $drop = @($candidates | Select-Object -Skip $KeepNext)
    foreach ($d in $drop) {
        $totalFreed += Remove-Target $d.FullName ("web 历史构建，保留最近 {0} 份" -f $KeepNext)
    }
    $protectedCount = @($allNext | Where-Object { $protected -contains $_.Name }).Count
    Write-Log ("web 构建目录：共 {0} 个，受保护 {1} 个，历史备份 {2} 个，保留 {3} 个，处理 {4} 个" -f $allNext.Count, $protectedCount, $candidates.Count, [Math]::Min($KeepNext, $candidates.Count), $drop.Count)
}

# 2. 生产构建快照
$artRoot = Join-Path $repoRoot 'tmp'
if (Test-Path $artRoot) {
    Get-ChildItem -LiteralPath $artRoot -Directory -Force -Filter 'build-artifacts-*' | ForEach-Object {
        $snapRoot = $_.FullName
        $snaps = Get-ChildItem -LiteralPath $snapRoot -Directory -Force | Sort-Object LastWriteTime -Descending
        $pinned = $snaps | Where-Object { $_.Name -match 'bak|rollback' }
        $pinnedNames = $pinned.Name
        $drop = $snaps | Where-Object { $pinnedNames -notcontains $_.Name } |
            Sort-Object LastWriteTime -Descending | Select-Object -Skip $KeepNext
        foreach ($d in $drop) {
            $totalFreed += Remove-Target $d.FullName ("生产构建快照，保留最近 {0} 份 + 回滚点" -f $KeepNext)
        }
        Write-Log ("{0}：{1} 份快照，固定回滚点 {2} 个，处理 {3} 个" -f $_.Name, $snaps.Count, $pinned.Count, $drop.Count)
    }
}

# 3. DevEnv 临时目录
$tempRoot = Join-Path $devenvRoot 'Temp'
if (Test-Path $tempRoot) {
    $cut = $now.AddDays(-$TempDays)
    Get-ChildItem -LiteralPath $tempRoot -Force | Where-Object { $_.LastWriteTime -lt $cut } | ForEach-Object {
        if ($_.PSIsContainer) {
            $totalFreed += Remove-Target $_.FullName ("临时目录超过 {0} 天" -f $TempDays)
        } else {
            $sz = $_.Length
            if (-not $DryRun) { Remove-Item -LiteralPath $_.FullName -Force }
            $totalFreed += $sz
        }
    }
    Write-Log ("{0}：已清理超过 {1} 天的内容" -f $tempRoot, $TempDays)
}

# 3b. 用户 TEMP / 系统 TEMP 超期垃圾（2027-01-02 李总「不能再留垃圾」）
# 根因：旧版只清 DevEnv\Temp，真正被构建/下载/测试写爆的 D:\DevCaches\Temp 有 5.5 万条、
# 含历史 APK/ZIP 与 Playwright/构建目录，从没有人自动回收。这里按白名单根目录清理：
#   - 顶部 APK/AAB/IPA 安装包超过 1 天即删（历史包不留在 TEMP）
#   - 其余条目超过 UserTempDays(默认 3 天) 即删；Windows\Temp 超过 7 天
#   - 跳过符号链接/重解析点；使用 clean-run 的 WMI 批量删除，避开 Excel/浏览器锁定的文件
# 活跃目录探测：原生递归比 PowerShell Get-ChildItem 快一个量级；找到 12h 内写过的文件即停。
if (-not ('IhuiTempProbe' -as [type])) {
    Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Collections.Generic;
public static class IhuiTempProbe {
  public static bool HasRecentFile(string root, DateTime cutoff) {
    try {
      var stack = new Stack<DirectoryInfo>();
      stack.Push(new DirectoryInfo(root));
      while (stack.Count > 0) {
        var dir = stack.Pop();
        try {
          // 用 DirectoryInfo 缓存枚举结果里的时间戳，避免逐文件 File.GetLastWriteTime 再发一次 stat。
          foreach (var f in dir.EnumerateFiles()) {
            try { if (f.LastWriteTime > cutoff) return true; } catch { }
          }
        } catch { }
        try {
          foreach (var s in dir.EnumerateDirectories()) {
            try {
              if ((s.Attributes & FileAttributes.ReparsePoint) == 0) stack.Push(s);
            } catch { }
          }
        } catch { }
      }
    } catch { }
    return false;
  }
  public static long CollectOldFiles(string root, DateTime cutoff, List<string> output) {
    long bytes = 0;
    try {
      var stack = new Stack<DirectoryInfo>();
      stack.Push(new DirectoryInfo(root));
      while (stack.Count > 0) {
        var dir = stack.Pop();
        try {
          foreach (var f in dir.EnumerateFiles()) {
            try { if (f.LastWriteTime < cutoff) { output.Add(f.FullName); bytes += f.Length; } } catch { }
          }
        } catch { }
        try {
          foreach (var s in dir.EnumerateDirectories()) {
            try {
              if ((s.Attributes & FileAttributes.ReparsePoint) == 0) stack.Push(s);
            } catch { }
          }
        } catch { }
      }
    } catch { }
    return bytes;
  }
}
'@
}
$tempTargets = @()
$userTempReg = [Environment]::GetEnvironmentVariable('TEMP', 'User')
if ($userTempReg) { $tempTargets += @{ Path = $userTempReg; Days = $UserTempDays; Label = '用户 TEMP' } }
$localTemp = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Temp'
$tempTargets += @{ Path = $localTemp; Days = $UserTempDays; Label = '本机用户 TEMP' }
# 计划任务可能在 SYSTEM 账户下运行（生产服务器即是），此时上面的用户环境变量只指向系统账户，
# 普通用户（如 admin）的 Local Temp 完全不在射程内；这里按 C:\Users\* 枚举所有用户档案，覆盖真正的使用账户。
$winRoot = if ($env:SystemRoot) { $env:SystemRoot } else { 'C:\Windows' }
$usersRoot = Join-Path (Split-Path -Parent $winRoot) 'Users'
foreach ($u in @(Get-ChildItem -LiteralPath $usersRoot -Directory -Force -ErrorAction SilentlyContinue)) {
    $ut = Join-Path $u.FullName 'AppData\Local\Temp'
    if (Test-Path -LiteralPath $ut) { $tempTargets += @{ Path = $ut; Days = $UserTempDays; Label = ("用户 TEMP（{0}）" -f $u.Name) } }
}
$sysProfileTemp = Join-Path $winRoot 'System32\config\systemprofile\AppData\Local\Temp'
if (Test-Path -LiteralPath $sysProfileTemp) { $tempTargets += @{ Path = $sysProfileTemp; Days = $UserTempDays; Label = '系统档案 TEMP' } }
$tempTargets += @{ Path = (Join-Path $winRoot 'Temp'); Days = 7; Label = 'Windows TEMP' }
$tempSeen = @{}
foreach ($tt in $tempTargets) {
    $tpRoot = $tt.Path
    if (-not $tpRoot -or -not (Test-Path -LiteralPath $tpRoot)) { continue }
    try { $tpFull = [IO.Path]::GetFullPath($tpRoot).TrimEnd('\') } catch { continue }
    if ($tpSeen.ContainsKey($tpFull.ToLowerInvariant())) { continue }
    $tpSeen[$tpFull.ToLowerInvariant()] = $true
    $cut = $now.AddDays(-$tt.Days)
    $fastCut = $now.AddDays(-1)
    $activeCutoff = $now.AddHours(-12)
    $activeSkipped = 0
    Write-Log ("{0}（{1}）：开始扫描" -f $tt.Label, $tpFull)
    $cand = New-Object 'System.Collections.Generic.List[string]'
    foreach ($it in @(Get-ChildItem -LiteralPath $tpFull -Force -ErrorAction SilentlyContinue)) {
        if ($it.Attributes -band [System.IO.FileAttributes]::ReparsePoint) { continue }
        $expired = $false
        if ($it.PSIsContainer) {
            if ($it.LastWriteTime -lt $cut) {
                # 目录顶层时间可能长期不变、但内部文件仍在被进程写入（如 metro-cache、打包临时区）；
                # 只要内部有 12 小时内写过的文件就视为活跃目录，整目录跳过，避免误删正在用的缓存。
                if ([IhuiTempProbe]::HasRecentFile($it.FullName, $activeCutoff)) { $activeSkipped++; continue }
                $expired = $true
            }
        } elseif ($it.Name -match '\.(apk|aab|ipa)$' -and $it.LastWriteTime -lt $fastCut) {
            $expired = $true
        } elseif ($it.LastWriteTime -lt $cut) {
            $expired = $true
        }
        if ($expired) { $cand.Add($it.FullName) }
    }
    if ($activeSkipped -gt 0) {
        Write-Log ("{0}（{1}）：跳过 {2} 个仍在写入的活跃目录" -f $tt.Label, $tpFull, $activeSkipped)
    }
    if ($cand.Count -eq 0) {
        Write-Log ("{0}（{1}）：无超过 {2} 天的旧条目" -f $tt.Label, $tpFull, $tt.Days)
        continue
    }
    if ($DryRun) {
        Write-Log ("[预演] {0}（{1}）：将清理 {2} 条超过 {3} 天的旧条目" -f $tt.Label, $tpFull, $cand.Count, $tt.Days)
        continue
    }
    $manifest = Join-Path ([IO.Path]::GetTempPath()) ('ihui-disk-rolling-temp-' + [guid]::NewGuid().ToString('N') + '.txt')
    $driveName = $tpFull.Substring(0, 1)
    $beforeFree = (Get-PSDrive $driveName -ErrorAction SilentlyContinue).Free
    try {
        [IO.File]::WriteAllLines($manifest, [string[]]$cand, [Text.UTF8Encoding]::new($false))
        $cleanRun = Join-Path $PSScriptRoot 'clean-run.ps1'
        $pwsh7 = 'C:\Program Files\PowerShell\7\pwsh.exe'
        $psExe = if (Test-Path -LiteralPath $pwsh7) { $pwsh7 } else { (Get-Process -Id $PID).Path }
        & $psExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $cleanRun -DeleteManifest $manifest -TimeoutSeconds 6600 | Out-Null
        $rc = $LASTEXITCODE
        $still = @($cand | Where-Object { Test-Path -LiteralPath $_ }).Count
        $removed = $cand.Count - $still
        $afterFree = (Get-PSDrive $driveName -ErrorAction SilentlyContinue).Free
        $freedGb = if ($beforeFree -and $afterFree -and $afterFree -gt $beforeFree) { [Math]::Round(($afterFree - $beforeFree) / 1GB, 2) } else { 0 }
        $totalFreed += $freedGb * 1GB
        Write-Log ("{0}（{1}）：已删 {2} 条 / 未删 {3} 条（可能被占用），释放约 {4} GB（clean-run rc={5}）" -f $tt.Label, $tpFull, $removed, $still, $freedGb, $rc)
    } catch {
        Write-Log ("{0}（{1}）：清理失败：{2}" -f $tt.Label, $tpFull, $_.Exception.Message)
    } finally {
        if (Test-Path -LiteralPath $manifest) { Remove-Item -LiteralPath $manifest -Force -ErrorAction SilentlyContinue }
    }
}

# 4. 豆包 SDK 日志
$sdkLog = Get-ChildItem -LiteralPath 'C:\Users' -Directory -ErrorAction SilentlyContinue |
    ForEach-Object { Join-Path $_.FullName 'AppData\Local\Doubao\User Data\sdk_storage\log' } |
    Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($sdkLog -and (Test-Path -LiteralPath $sdkLog)) {
    $cut = $now.AddHours(-$LogHours)
    $oldSdk = New-Object 'System.Collections.Generic.List[string]'
    $sdkBytes = [IhuiTempProbe]::CollectOldFiles($sdkLog, $cut, $oldSdk)
    if ($oldSdk.Count -eq 0) {
        Write-Log ("豆包 SDK 日志：无超过 {0} 小时的旧文件" -f $LogHours)
    } elseif ($DryRun) {
        Write-Log ("[预演] 豆包 SDK 日志：将清理超过 {0} 小时的旧文件 {1} 个（{2:N2} MB）" -f $LogHours, $oldSdk.Count, ($sdkBytes / 1MB))
    } else {
        $manifest = Join-Path ([IO.Path]::GetTempPath()) ('ihui-disk-rolling-sdklog-' + [guid]::NewGuid().ToString('N') + '.txt')
        $cleanRun = Join-Path $PSScriptRoot 'clean-run.ps1'
        $pwsh7 = 'C:\Program Files\PowerShell\7\pwsh.exe'
        $psExe = if (Test-Path -LiteralPath $pwsh7) { $pwsh7 } else { (Get-Process -Id $PID).Path }
        try {
            [IO.File]::WriteAllLines($manifest, [string[]]$oldSdk, [Text.UTF8Encoding]::new($false))
            & $psExe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $cleanRun -DeleteManifest $manifest -TimeoutSeconds 1800 | Out-Null
            $rc = $LASTEXITCODE
            $still = @($oldSdk | Where-Object { Test-Path -LiteralPath $_ }).Count
            $removed = $oldSdk.Count - $still
            $totalFreed += $sdkBytes
            Write-Log ("豆包 SDK 日志：清理超过 {0} 小时的文件 {1} 个（{2:N2} MB，未删 {3} 条，clean-run rc={4}）" -f $LogHours, $removed, ($sdkBytes / 1MB), $still, $rc)
        } catch {
            Write-Log ("豆包 SDK 日志：清理失败：{0}" -f $_.Exception.Message)
        } finally {
            if (Test-Path -LiteralPath $manifest) { Remove-Item -LiteralPath $manifest -Force -ErrorAction SilentlyContinue }
        }
    }
} else {
    Write-Log '豆包 SDK 日志：目录不存在，跳过'
}

# 5. 项目运行日志：只清超过保留期未更新的 *.log / *.log.*，活跃日志 (mtime 新) 不动
$runtimeLogRoot = Join-Path $repoRoot 'logs'
if (Test-Path -LiteralPath $runtimeLogRoot) {
    $cut = $now.AddDays(-$RuntimeLogRetentionDays)
    $oldLogs = @(Get-ChildItem -LiteralPath $runtimeLogRoot -File -Force |
        Where-Object { ($_.Name -like '*.log' -or $_.Name -like '*.log.*') -and $_.LastWriteTime -lt $cut })
    $freedBytes = 0
    foreach ($f in $oldLogs) {
        $freedBytes += $f.Length
        if (-not $DryRun) {
            Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue
        }
    }
    $totalFreed += $freedBytes
    Write-Log ("项目运行日志：清理超过 {0} 天的旧日志 {1} 个（{2:N2} MB）" -f $RuntimeLogRetentionDays, $oldLogs.Count, ($freedBytes / 1MB))
}

$tail = if ($DryRun) { "预演完成，预计可释放 {0:N2} GB" } else { "清理完成，共释放 {0:N2} GB" }
Write-Log ($tail -f ($totalFreed / 1GB))
Write-Log "===== 结束 ====="
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
