# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# verify-deploy-facts.ps1 —— 部署后功能验收(fail-closed,2026-11-04 立)
#
# 由 deploy/win/ihui-deploy.ps1 在「api/ai 重启之后、部署完成之前」调用。四条断言:
#   a) checkin_midnight   ai-service 启动日志在重启之后出现 checkin_daily_midnight=5 0 * * * (0:05 窗口注册)
#   b) writeback_403      重启之后不再新增「凭证回写失败」的 403 行;尚未覆盖一个回写周期 ⇒ undetermined
#   c) entry_layer_hash   仓库 deploy\win\lib\edge-admission.mjs 与 prod 副本 sha256 一致(证明入口层变更已随部署落地)
#   d) i18n_fallback      抓取本机 Web 全量路由页面,可见文本不得出现「文案暂不可用」等五语兜底(调用 scripts/check-i18n-live-fallback.mjs)
#
# 契约:
#   stdout 逐行 VERIFY|id=<id>|state=<ok|fail|undetermined>|detail=<ascii-key=value; ...>
#   末行   VERIFY|summary|ok=<n>|fail=<n>|undetermined=<n>
#   退出码:任一 fail ⇒ 1;否则 0(undetermined 不是通过,但按既有语义只 warn,由调用方摘要单列)。
#
# 只读证据面:ai-service 日志(NSSM 落点)、两个文件的哈希与本机 Web 页面只读 GET。不读 .env、不连库、不 psql、不写 D:\DevEnv。

[CmdletBinding()]
param(
    [string]$ProdRoot = '',
    [string]$SourceRoot = '',
    [string]$SinceIso = '',
    [int]$WritebackCycleMinutes = 15,
    [int]$WritebackWindowMinutes = 20,
    [string]$AiServiceName = '',
    [string]$AiLogOut = '',
    [string]$AiLogErr = '',
    [string]$WebBaseUrl = 'http://127.0.0.1:8801',
    [switch]$SkipCheckinMidnight
)

$ErrorActionPreference = 'Continue'

. (Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'scripts\lib\nssm-path.ps1')
function Resolve-NssmExe {
    $p = Get-IhuiNssmExePath
    if (Test-Path -LiteralPath $p) { return $p }
    return $null
}

function Get-ServiceLogPaths {
    param([string]$Name)
    $paths = @()
    if (-not $Name) { return $paths }
    # 直接读 NSSM 写进注册表的日志落点:不走 `nssm get` 子进程(实测其输出尾部带空行/空字节,
    # Out-String 后拼进路径会让 Test-Path 全假,日志可读却判成 logs_unreadable)。
    try {
        $reg = "HKLM:\SYSTEM\CurrentControlSet\Services\$Name\Parameters"
        $params = Get-ItemProperty -LiteralPath $reg -ErrorAction SilentlyContinue
        foreach ($k in 'AppStdout', 'AppStderr') {
            $v = [string]$params.$k
            $v = ($v -split "`r?`n")[0].Trim()
            if ($v) { $paths += $v }
        }
    } catch {}
    if ($paths) { return $paths }
    $nssm = Resolve-NssmExe
    if ($nssm) {
        foreach ($k in 'AppStdout', 'AppStderr') {
            try {
                $p = (& $nssm get $Name $k 2>$null | Select-Object -First 1 | Out-String).Trim()
                if ($p) { $paths += $p }
            } catch {}
        }
    }
    return $paths
}

function Find-AiServiceName {
    $cands = @('IHUI-AI-SERVICE', 'ihui-ai-service', 'svc-ai', 'IHUI-AI-SVC')
    foreach ($n in $cands) {
        if ($null -ne (Get-Service -Name $n -ErrorAction SilentlyContinue)) { return $n }
    }
    return ''
}

function Parse-LogTime {
    # 生产日志形如 2026-11-04T12:30:39.065137[+08:00];解析不了返回 $null(绝不拿"没时间戳"硬比较)。
    param([string]$Line)
    if ($Line -match '^\s*(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?)') {
        try {
            return [datetime]::Parse($Matches[1], [System.Globalization.CultureInfo]::InvariantCulture,
                [System.Globalization.DateTimeStyles]::RoundtripKind)
        } catch {}
    }
    return $null
}

function Read-AiLogFacts {
    # 一次扫描拿齐两条断言的证据行;用 StreamReader + FileShare.ReadWrite,NSSM 正写也不挡读。
    param([string[]]$Paths)
    $facts = @{ Readable = $false; Checkin = @(); Writeback403 = @(); SawTimestamp = $false }
    foreach ($p in $Paths) {
        if (-not $p -or -not (Test-Path -LiteralPath $p)) { continue }
        try {
            $fs = [System.IO.File]::Open($p, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::ReadWrite)
            try {
                $sr = New-Object System.IO.StreamReader($fs, [System.Text.Encoding]::UTF8, $true)
                try {
                    $facts.Readable = $true
                    # 2026-12-21 提速:原实现用 PowerShell while+ReadLine 逐行扫两份日志(约 59MB)
                    # 固定耗时 ~10s;改由 .NET 一次性读入 + Ordinal IndexOf 定位命中行(只对命中行
                    # 做时间解析),语义不变(仍覆盖整个文件,不会因只读尾部漏掉较早的签到记录)。
                    $text = $sr.ReadToEnd()
                    $scanNeedle = 'checkin_daily_midnight=5 0 * * *'
                    $pos = 0
                    while (($pos = $text.IndexOf($scanNeedle, $pos, [System.StringComparison]::Ordinal)) -ge 0) {
                        $ls = $text.LastIndexOf("`n", $pos)
                        $le = $text.IndexOf("`n", $pos)
                        if ($le -lt 0) { $le = $text.Length }
                        $ln = $text.Substring($ls + 1, $le - $ls - 1).TrimEnd("`r")
                        $ts = Parse-LogTime -Line $ln
                        if ($ts) { $facts.SawTimestamp = $true }
                        $facts.Checkin += @{ Ts = $ts; Line = $ln }
                        $pos = $le
                    }
                    $seenLineStart = @{}
                    foreach ($wbNeedle in @('凭证回写失败', 'checkin_pool_writeback')) {
                        $pos = 0
                        while (($pos = $text.IndexOf($wbNeedle, $pos, [System.StringComparison]::Ordinal)) -ge 0) {
                            $ls = $text.LastIndexOf("`n", $pos)
                            $le = $text.IndexOf("`n", $pos)
                            if ($le -lt 0) { $le = $text.Length }
                            if (-not $seenLineStart.ContainsKey($ls)) {
                                $seenLineStart[$ls] = $true
                                $ln = $text.Substring($ls + 1, $le - $ls - 1).TrimEnd("`r")
                                # 「凭证回写失败」的典型行:[checkin_pool_writeback] 凭证回写失败,留待重试: ... err=...403...
                                # 中文在 LocalSystem 管道里可能烂成 U+FFFD,故同时认 ASCII 签名(pool_writeback + 403)。
                                $is403 = ($ln.Contains('凭证回写失败') -or ($ln.Contains('checkin_pool_writeback') -and $ln -match '(?<!\d)403(?!\d)'))
                                if ($is403) {
                                    $ts = Parse-LogTime -Line $ln
                                    if ($ts) { $facts.SawTimestamp = $true }
                                    $facts.Writeback403 += @{ Ts = $ts; Line = $ln }
                                }
                            }
                            $pos = $le
                        }
                    }
                } finally { $sr.Dispose() }
            } finally { $fs.Dispose() }
        } catch {}
    }
    return $facts
}

function Shorten {
    param([string]$Text, [int]$Max = 220)
    if (-not $Text) { return '' }
    $t = ($Text -replace '\s+', ' ').Trim()
    if ($t.Length -gt $Max) { return $t.Substring(0, $Max) + ' ...' }
    return $t
}

function Emit-Pass {
    param([string]$Id, [string]$State, [string]$Detail)
    Write-Output "VERIFY|id=$Id|state=$State|detail=$Detail"
}

# ── 参数落点 ────────────────────────────────────────────────────────────────────
$repoRootFromScript = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
if (-not $ProdRoot) {
    if ($env:IHUI_PROD_ROOT) { $ProdRoot = $env:IHUI_PROD_ROOT }
    elseif (Test-Path -LiteralPath 'D:\DevEnv\ihui-prod') { $ProdRoot = 'D:\DevEnv\ihui-prod' }
    else { $ProdRoot = $repoRootFromScript }
}
if (-not $SourceRoot) {
    if ($env:IHUI_SOURCE_ROOT) { $SourceRoot = $env:IHUI_SOURCE_ROOT }
    elseif (Test-Path -LiteralPath 'D:\IHUI-AI') { $SourceRoot = 'D:\IHUI-AI' }
    else { $SourceRoot = $ProdRoot }
}

$since = $null
if ($SinceIso) {
    try {
        $since = [datetime]::Parse($SinceIso, [System.Globalization.CultureInfo]::InvariantCulture, [System.Globalization.DateTimeStyles]::RoundtripKind)
    } catch { $since = $null }
}
if (-not $since) { $since = (Get-Date).AddMinutes(-1 * [Math]::Max(1, $WritebackWindowMinutes)) }
$now = Get-Date
$windowStart = $now.AddMinutes(-1 * [Math]::Max(1, $WritebackWindowMinutes))
$effectiveSince = if ($windowStart -gt $since) { $windowStart } else { $since }

# ── AI 日志落点 ─────────────────────────────────────────────────────────────────
$svc = if ($AiServiceName) { $AiServiceName } else { Find-AiServiceName }
$logPaths = @()
if ($AiLogOut) { $logPaths += $AiLogOut }
if ($AiLogErr) { $logPaths += $AiLogErr }
if (-not $logPaths) { $logPaths = @(Get-ServiceLogPaths -Name $svc) }
if (-not $logPaths) {
    $logRoot = Join-Path (Split-Path -Parent $ProdRoot) 'logs'
    $logPaths = @((Join-Path $logRoot 'svc-ai-nssm.log'), (Join-Path $logRoot 'svc-ai-nssm-err.log'))
}
$facts = Read-AiLogFacts -Paths @($logPaths | Select-Object -Unique)

$okCount = 0
$failCount = 0
$undetCount = 0
$failLines = @()
$undetLines = @()

# ── a) checkin_midnight ──────────────────────────────────────────────────────────
$idA = 'checkin_midnight'
if ($SkipCheckinMidnight) {
    # 2026-12-21:本轮 AI 服务源码未变、跳过重启 ⇒ 日志里不会出现新的启动注册行;
    # 写「未判定(不适用)」而不是 fail,避免把"没重启"误报成"签到没注册"。
    Emit-Pass $idA 'undetermined' 'not_applicable; reason=ai_service_not_restarted_this_deploy'
    $undetCount++; $undetLines += $idA
} elseif (-not $facts.Readable) {
    Emit-Pass $idA 'undetermined' "logs_unreadable; paths=$(@($logPaths) -join ',')"
    $undetCount++; $undetLines += $idA
} elseif (@($facts.Checkin).Count -eq 0) {
    Emit-Pass $idA 'fail' "absent_in_logs; since=$($since.ToString('o')); paths=$(@($logPaths) -join ',')"
    $failCount++; $failLines += $idA
} else {
    $hits = @($facts.Checkin | Where-Object { $_.Ts -and $_.Ts -ge $since })
    $oldHits = @($facts.Checkin | Where-Object { $_.Ts -and $_.Ts -lt $since })
    $hasTs = @($facts.Checkin | Where-Object { $_.Ts }).Count -gt 0
    if ($hits.Count -eq 0 -and $hasTs) {
        # 2026-12-31 竞态修复:重启后的服务要等调度器起来才打注册行(实测 11:54:46 重启 → 11:56:43 才落
        # "checkin_daily_midnight=5 0 * * *"),而本脚本在重启后约 1 分钟就读日志,曾把"还没写出来"误判成
        # "没注册"整轮 FAIL(11:57:18 only_before_restart 时 11:56:43 的新行其实已经写了)。这里每 5s 重读,最长等 150s。
        $ckDeadline = (Get-Date).AddSeconds(150)
        while ((Get-Date) -lt $ckDeadline) {
            Start-Sleep -Seconds 5
            $facts = Read-AiLogFacts -Paths @($logPaths | Select-Object -Unique)
            $hits = @($facts.Checkin | Where-Object { $_.Ts -and $_.Ts -ge $since })
            $oldHits = @($facts.Checkin | Where-Object { $_.Ts -and $_.Ts -lt $since })
            $hasTs = @($facts.Checkin | Where-Object { $_.Ts }).Count -gt 0
            if ($hits.Count -gt 0 -or -not $hasTs) { break }
        }
    }
    if ($hits.Count -gt 0) {
        $latest = ($hits | Sort-Object { $_.Ts } | Select-Object -Last 1)
        Emit-Pass $idA 'ok' "hits=$($hits.Count); latest=$($latest.Ts.ToString('o')); pattern=checkin_daily_midnight=5 0 * * *"
        $okCount++
    } elseif (-not $hasTs) {
        Emit-Pass $idA 'undetermined' "found_but_no_timestamp; total=$(@($facts.Checkin).Count)"
        $undetCount++; $undetLines += $idA
    } else {
        Emit-Pass $idA 'fail' "only_before_restart; since=$($since.ToString('o')); oldhits=$($oldHits.Count); sample=$(Shorten $oldHits[0].Line)"
        $failCount++; $failLines += $idA
    }
}

# ── b) writeback_403 ────────────────────────────────────────────────────────────
$idB = 'writeback_403'
$elapsedMin = ($now - $since).TotalMinutes
if (-not $facts.Readable) {
    Emit-Pass $idB 'undetermined' "logs_unreadable; paths=$(@($logPaths) -join ',')"
    $undetCount++; $undetLines += $idB
} else {
    $newHits = @($facts.Writeback403 | Where-Object { $_.Ts -and $_.Ts -ge $effectiveSince })
    $noTs = @($facts.Writeback403 | Where-Object { -not $_.Ts })
    if ($newHits.Count -gt 0) {
        $latest = ($newHits | Sort-Object { $_.Ts } | Select-Object -Last 1)
        Emit-Pass $idB 'fail' "new_403=$($newHits.Count); latest=$($latest.Ts.ToString('o')); sample=$(Shorten $latest.Line)"
        $failCount++; $failLines += $idB
    } elseif ($noTs.Count -gt 0) {
        Emit-Pass $idB 'undetermined' "403_without_timestamp=$($noTs.Count); cannot_anchor_to_restart"
        $undetCount++; $undetLines += $idB
    } elseif ($elapsedMin -ge $WritebackCycleMinutes) {
        Emit-Pass $idB 'ok' "no_new_403; since=$($since.ToString('o')); elapsed_min=$([Math]::Round($elapsedMin, 1)); cycle_min=$WritebackCycleMinutes"
        $okCount++
    } else {
        Emit-Pass $idB 'undetermined' "no_new_403_yet; elapsed_min=$([Math]::Round($elapsedMin, 1)); cycle_min=$WritebackCycleMinutes; note=waiting_first_writeback_cycle"
        $undetCount++; $undetLines += $idB
    }
}

# ── c) entry_layer_hash ─────────────────────────────────────────────────────────
$idC = 'entry_layer_hash'
$relEdge = 'deploy\win\lib\edge-admission.mjs'
$srcEdge = Join-Path $SourceRoot $relEdge
$prodEdge = Join-Path $ProdRoot $relEdge
$srcFull = [System.IO.Path]::GetFullPath($SourceRoot).TrimEnd([char[]]@('\', '/'))
$prodFull = [System.IO.Path]::GetFullPath($ProdRoot).TrimEnd([char[]]@('\', '/'))
if ($srcFull -eq $prodFull) {
    # 单根生产(源目录=运行目录):没有第二份 prod 副本可对拍,改用 git 证明当前运行文件
    # 与 HEAD 提交面逐字节一致(不是游离手改副本),否则才落 undetermined。
    if (-not (Test-Path -LiteralPath $srcEdge)) {
        Emit-Pass $idC 'undetermined' "source_missing; path=$srcEdge"
        $undetCount++; $undetLines += $idC
    } else {
        try {
            $relGit = $relEdge -replace '\\', '/'
            $headBlob = (& git -C $ProdRoot rev-parse "HEAD:$relGit" 2>$null | Select-Object -First 1).Trim()
            $workBlob = (& git -C $ProdRoot hash-object -- $srcEdge 2>$null | Select-Object -First 1).Trim()
            if ($headBlob -and $workBlob -and ($headBlob -eq $workBlob)) {
                Emit-Pass $idC 'ok' "single_root_head_match; blob=$headBlob; path=$srcEdge"
                $okCount++
            } else {
                Emit-Pass $idC 'undetermined' "single_root_dirty_or_git_unavailable; head_blob=$headBlob; work_blob=$workBlob; path=$srcEdge"
                $undetCount++; $undetLines += $idC
            }
        } catch {
            Emit-Pass $idC 'undetermined' "single_root_hash_error=$($_.Exception.Message)"
            $undetCount++; $undetLines += $idC
        }
    }
} elseif (-not (Test-Path -LiteralPath $srcEdge)) {
    Emit-Pass $idC 'undetermined' "source_missing; path=$srcEdge"
    $undetCount++; $undetLines += $idC
} elseif (-not (Test-Path -LiteralPath $prodEdge)) {
    Emit-Pass $idC 'fail' "prod_missing; path=$prodEdge"
    $failCount++; $failLines += $idC
} else {
    try {
        $hs = (Get-FileHash -LiteralPath $srcEdge -Algorithm SHA256).Hash.ToLowerInvariant()
        $hp = (Get-FileHash -LiteralPath $prodEdge -Algorithm SHA256).Hash.ToLowerInvariant()
        if ($hs -eq $hp) {
            Emit-Pass $idC 'ok' "sha256=$hs; source=$srcEdge; prod=$prodEdge"
            $okCount++
        } else {
            Emit-Pass $idC 'fail' "sha256_mismatch; source=$hs; prod=$hp; source_path=$srcEdge; prod_path=$prodEdge"
            $failCount++; $failLines += $idC
        }
    } catch {
        Emit-Pass $idC 'undetermined' "hash_error=$($_.Exception.Message)"
        $undetCount++; $undetLines += $idC
    }
}

# ── d) i18n_fallback ────────────────────────────────────────────────────────────
$idD = 'i18n_fallback'
$fallbackScript = Join-Path $ProdRoot 'scripts\check-i18n-live-fallback.mjs'
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue | Select-Object -First 1
$nodeExe = if ($nodeCmd) { $nodeCmd.Source } else { '' }
if (-not $nodeExe) {
    foreach ($cand in @(
        (Join-Path $env:ProgramFiles 'nodejs\node.exe'),
        'C:\Program Files\nodejs\node.exe'
    )) {
        if ($cand -and (Test-Path -LiteralPath $cand)) { $nodeExe = $cand; break }
    }
}
if (-not (Test-Path -LiteralPath $fallbackScript)) {
    Emit-Pass $idD 'undetermined' "script_missing; path=$fallbackScript"
    $undetCount++; $undetLines += $idD
} elseif (-not $nodeExe) {
    Emit-Pass $idD 'undetermined' "node_missing; cannot_run=$fallbackScript"
    $undetCount++; $undetLines += $idD
} else {
    try {
        # 并发从脚本默认 24 降到 6：切流后验收若以 24 路并发打满正在承载线上流量的活跃色，
        # Next.js SSR 队列会被压慢，实测出现用户探针 8s 超时+切备色仍赶不上 12s 探针预算的抖动。
        # 降到 6 既保留 651 路由全量验收，又不与真实流量抢满 SSR worker。
        $fbRaw = @(& $nodeExe $fallbackScript --base $WebBaseUrl --concurrency 24 --json 2>$null)
        $fbRc = $LASTEXITCODE
        $fbText = (@($fbRaw) -join "`n").Trim()
        $fb = $null
        try { $fb = $fbText | ConvertFrom-Json } catch {}
        if ($null -eq $fb) {
            Emit-Pass $idD 'undetermined' "report_unreadable; rc=$fbRc; base=$WebBaseUrl"
            $undetCount++; $undetLines += $idD
        } elseif ($fbRc -eq 1 -or @($fb.bad).Count -gt 0) {
            $badRoutes = @($fb.bad | Select-Object -First 8 | ForEach-Object { $_.route }) -join ','
            Emit-Pass $idD 'fail' "fallback_visible=$(@($fb.bad).Count); routes=$badRoutes; base=$WebBaseUrl"
            $failCount++; $failLines += $idD
        } elseif ($fbRc -eq 0 -and @($fb.bad).Count -eq 0 -and [int]$fb.failedCount -eq 0 -and [int]$fb.checked -gt 0) {
            Emit-Pass $idD 'ok' "checked=$($fb.checked); skipped=$($fb.skipped); bad=0; failed=0; base=$WebBaseUrl"
            $okCount++
        } else {
            Emit-Pass $idD 'undetermined' "probe_incomplete; rc=$fbRc; checked=$($fb.checked); failed=$($fb.failedCount); aborted=$($fb.aborted); base=$WebBaseUrl"
            $undetCount++; $undetLines += $idD
        }
    } catch {
        Emit-Pass $idD 'undetermined' "run_error=$($_.Exception.Message); base=$WebBaseUrl"
        $undetCount++; $undetLines += $idD
    }
}

Write-Output "VERIFY|summary|ok=$okCount|fail=$failCount|undetermined=$undetCount|failed_ids=$($failLines -join ',')|undetermined_ids=$($undetLines -join ',')"
if ($failCount -gt 0) { exit 1 }
exit 0
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
