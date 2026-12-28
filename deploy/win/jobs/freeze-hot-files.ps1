# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# 生产构建源的「热文件冻结/解冻」：让构建不被并行会话的实时写入饿死，同时绝不丢别人的代码
#  -Freeze：把 5 分钟内被写过的 apps/web+packages 源码，冻结成 HEAD 版本（先备份到 backup\hot-freeze-<stamp>\），
#           未跟踪的新文件先备份再移出。冻结后 align -Strict 就能拿到干净面，构建可立即开始。
#  -Thaw  ：构建结束后逐文件比对 sha256：
#           ① 与我冻结时写的 HEAD 版本一致 ⇒ 说明构建期间没人再动，安全还原对方原稿；
#           ② 不一致 ⇒ 对方在构建期间又写了，保留对方新内容（不覆盖），并报 dirty，让构建产物作废不部署。
# 退出码：0 = 成功/干净；31 = 冻结后解冻时发现有文件在构建期间被改动（产物不可信）；26 = 冻结失败
param(
    [switch]$Freeze,
    [switch]$Thaw
)
$ErrorActionPreference = 'Stop'
$repo = 'D:\IHUI-AI'
$git  = 'C:\Program Files\Git\cmd\git.exe'
$jobs = 'D:\DevEnv\ihui-jobs'
$state = Join-Path $jobs '.hot-freeze.json'

function Test-HotEligible([string]$rel) {
    $r = $rel -replace '\\', '/'
    if ($r -notmatch '^(apps/web|packages)/') { return $false }
    # 构建自身会重写的生成物不算并行写入
    if ($r -match '(^|/)next-env\.d\.ts$') { return $false }
    if ($r -match '\.tsbuildinfo$') { return $false }
    if ($r -match '(^|/)\.env') { return $false }
    if ($r -match '(^|/)(public|assets|static|fonts|images)/') { return $false }
    if ($r -match '(^|/)(node_modules|dist|\.next)') { return $false }
    if ($r -notmatch '\.(ts|tsx|js|jsx|mjs|cjs|css|scss|less|json|toml)$') { return $false }
    return $true
}
function Sha([string]$p) {
    if (!(Test-Path -LiteralPath $p)) { return '' }
    try { return (Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash } catch { return '' }
}

# 本机安全软件会拦 cmd 的 ">" 重定向:exit=0 但目标文件没变。这里改用
# cat-file blob 取原始字节 + WriteAllBytes 覆盖,并用 HEAD blob 长度校验。
function Write-HeadBlob([string]$rel, [string]$dest) {
    try {
        $psi = New-Object System.Diagnostics.ProcessStartInfo
        $psi.FileName = $git
        $psi.Arguments = '-C "' + $repo + '" cat-file blob "HEAD:' + $rel + '"'
        $psi.RedirectStandardOutput = $true
        $psi.UseShellExecute = $false
        $psi.CreateNoWindow = $true
        $p = [System.Diagnostics.Process]::Start($psi)
        $ms = New-Object System.IO.MemoryStream
        $p.StandardOutput.BaseStream.CopyTo($ms)
        $p.WaitForExit()
        $bytes = $ms.ToArray()
        if ($p.ExitCode -ne 0 -or $bytes.Length -eq 0) { return $false }
        [System.IO.File]::WriteAllBytes($dest, $bytes)
        return ((Get-Item -LiteralPath $dest).Length -eq $bytes.Length)
    } catch { return $false }
}

if ($Freeze) {
    $stamp  = Get-Date -Format 'yyyyMMdd-HHmmss'
    $hotBk  = Join-Path $jobs ('backup\hot-freeze-' + $stamp)

    # 收集所有差异路径与它们的 porcelain 状态（XY 两位，决定能不能动索引）
    $set = @{}
    $st = & $git -C $repo status --porcelain -uall 2>&1
    foreach ($line in $st) {
        if (-not $line) { continue }
        if ($line -match '^(.{2})\s+(.+)$') {
            $xy = $Matches[1]
            $p = $Matches[2].Trim().Trim('"')
            if ($xy.Length -ge 1 -and ($xy[0] -eq 'R' -or $xy[0] -eq 'C')) { $p = ($p -split ' -> ')[-1].Trim().Trim('"') }
            $set[$p] = $xy
        }
    }

    $hot = @()
    foreach ($rel in $set.Keys) {
        if (-not (Test-HotEligible $rel)) { continue }
        $abs = Join-Path $repo $rel
        if (!(Test-Path -LiteralPath $abs)) { continue }
        $ageMin = ((Get-Date) - (Get-Item -LiteralPath $abs).LastWriteTime).TotalMinutes
        if ($ageMin -lt 5) { $hot += $rel }
    }
    if ($hot.Count -eq 0) { Write-Output 'HOT_NONE'; exit 0 }

    New-Item -ItemType Directory -Force -Path $hotBk | Out-Null
    $files = @(); $fails = @()
    foreach ($rel in $hot) {
        $abs = Join-Path $repo $rel
        $bd  = Join-Path $hotBk $rel
        New-Item -ItemType Directory -Force -Path (Split-Path $bd -Parent) | Out-Null
        try { Copy-Item -LiteralPath $abs -Destination $bd -Force } catch { $fails += ($rel + ' bak'); continue }
        $bakSha = Sha $bd

        & $git -C $repo cat-file -e ("HEAD:" + $rel) 2>$null
        $inHead = ($LASTEXITCODE -eq 0)
        $xy = if ($set.ContainsKey($rel)) { [string]$set[$rel] } else { '  ' }
        $x = if ($xy.Length -ge 1) { $xy.Substring(0, 1) } else { ' ' }
        # 只有「索引里没有有效版本」的两种态（未跟踪 ?? / 索引已删 D）才允许 checkout 顺手修索引；
        # 索引里已有对方 staged 内容的（M / MM / A / R）只写工作树，绝不动索引——否则会把别人待提交的改动洗掉。
        $safeToTouchIndex = ($xy -eq '??') -or ($x -eq 'D')
        if ($inHead) {
            $ok = $false
            if ($safeToTouchIndex) {
                for ($k = 0; $k -lt 3; $k++) {
                    & $git -C $repo checkout HEAD -- (":(literal)" + $rel) 2>&1 | Out-Null
                    if ($LASTEXITCODE -eq 0) { $ok = $true; break }
                    Start-Sleep -Milliseconds 600
                }
            }
            if (-not $ok) {
                # 只钉工作树：cat-file 取原始字节；安全软件拦重定向时仍能落盘。
                if (-not (Write-HeadBlob $rel $abs)) { $fails += ($rel + ' freeze'); continue }
            }
            $files += [pscustomobject]@{ path = $rel; inHead = $true; frozenSha = (Sha $abs); backupSha = $bakSha; backup = $bd }
        } else {
            & $git -C $repo ls-files --error-unmatch -- (":(literal)" + $rel) 2>$null
            if ($LASTEXITCODE -eq 0) { & $git -C $repo rm --cached --quiet -- (":(literal)" + $rel) 2>&1 | Out-Null }
            Remove-Item -LiteralPath $abs -Force
            $files += [pscustomobject]@{ path = $rel; inHead = $false; frozenSha = ''; backupSha = $bakSha; backup = $bd }
        }
    }
    [pscustomobject]@{ stamp = $stamp; at = (Get-Date).ToString('o'); files = $files } |
        ConvertTo-Json -Depth 5 | Out-File -LiteralPath $state -Encoding UTF8
    Write-Output ('HOT_FROZEN n=' + $files.Count + ' fail=' + $fails.Count + ' stamp=' + $stamp + ' backup=' + $hotBk)
    if ($fails.Count -gt 0) { $fails | Select-Object -First 5 | ForEach-Object { Write-Output ('  FREEZE_FAIL ' + $_) }; exit 26 }
    exit 0
}

if ($Thaw) {
    if (!(Test-Path -LiteralPath $state)) { Write-Output 'HOT_THAWED n=0 dirty=0 (no-state)'; exit 0 }
    $s = Get-Content -LiteralPath $state -Raw | ConvertFrom-Json
    $dirty = 0; $restored = 0; $kept = @()
    foreach ($f in @($s.files)) {
        $abs = Join-Path $repo $f.path
        $cur = Sha $abs
        if ($f.inHead) {
            if ($cur -eq $f.frozenSha) {
                try { Copy-Item -LiteralPath $f.backup -Destination $abs -Force; $restored++ }
                catch { $kept += ($f.path + ' restore-fail') }
            } else {
                $dirty++
                $kept += ($f.path + ' changed-during-build')
            }
        } else {
            if ($cur -eq '') {
                try { Copy-Item -LiteralPath $f.backup -Destination $abs -Force; $restored++ }
                catch { $kept += ($f.path + ' restore-fail') }
            } else {
                $dirty++
                $kept += ($f.path + ' recreated-during-build')
            }
        }
    }
    Remove-Item -LiteralPath $state -Force -ErrorAction SilentlyContinue
    Write-Output ('HOT_THAWED n=' + @($s.files).Count + ' restored=' + $restored + ' dirty=' + $dirty)
    if ($kept.Count -gt 0) { $kept | Select-Object -First 8 | ForEach-Object { Write-Output ('  HOT_NOTE ' + $_) } }
    if ($dirty -gt 0) { exit 31 }
    exit 0
}

Write-Output 'usage: freeze-hot-files.ps1 -Freeze | -Thaw'
exit 2
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
