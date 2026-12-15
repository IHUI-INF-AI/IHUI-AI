# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# IHUI 自更新闭环：轮询 origin/main，有新提交就构建并走蓝绿换位（健康门不通过绝不切流）
# 由 nssm 服务 IHUI-DEPLOYLOOP 托管；单次运行：-Once
# 2026-12-11 改：① 不再每轮自生成 auto-build.ps1（会覆盖带对齐/净面/构建锁的正式版）；
#                ② 上线节流 60 → 30 分钟；③ 构建因「活跃写入」延后时计数并在连续 5 轮后 WARN。
param(
    [switch]$Once,
    [int]$IntervalSeconds = 120,
    [int]$BuildTimeoutMin = 40
)
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$Jobs     = 'D:\DevEnv\ihui-jobs'
$Repo     = 'D:\IHUI-AI'
$Log      = Join-Path $Jobs 'auto-deploy-loop.log'
$Marker   = Join-Path $Jobs 'deployed-commit.txt'
$LockFile = Join-Path $Jobs '.auto-deploy.lock'
$Pwsh     = 'C:\Program Files\PowerShell\7\pwsh.exe'
$Node     = 'D:\DevEnv\runtimes\node\node.exe'
$Git      = 'C:\Program Files\Git\cmd\git.exe'

function W($m) { ('[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m) | Out-File -LiteralPath $Log -Append -Encoding UTF8 }
function Get-Head { (& $Git -C $Repo rev-parse HEAD).Trim() }
function Get-Marker { if (Test-Path $Marker) { (Get-Content $Marker -Raw).Trim() } else { '' } }

function Test-Lock {
    if (-not (Test-Path $LockFile)) { return $false }
    $raw = Get-Content $LockFile -Raw -ErrorAction SilentlyContinue
    $rec = $null
    try { $rec = $raw | ConvertFrom-Json } catch { return $false }
    if (-not $rec.pid) { return $false }
    $p = Get-Process -Id ([int]$rec.pid) -ErrorAction SilentlyContinue
    if (-not $p) { return $false }
    if ($p.ProcessName -notmatch 'pwsh') { return $false }
    return $true
}
function Set-Lock {
    [pscustomobject]@{ pid = $PID; at = (Get-Date).ToString('o') } | ConvertTo-Json -Compress |
        Out-File -LiteralPath $LockFile -Encoding UTF8
}
function Clear-Lock { Remove-Item -LiteralPath $LockFile -ErrorAction SilentlyContinue }

# 2026-12-15 实证：本机 System32 里的 taskkill.exe/where.exe 实际不存在（服务环境调用直接
# "not recognized"），换位成功后收尾抛异常导致 marker 写不进去。改用纯 PowerShell 递归杀进程树，
# 不依赖任何外部 exe。
function Stop-Tree([int]$ProcId) {
    try {
        $children = Get-CimInstance Win32_Process -Filter "ParentProcessId=$ProcId" -ErrorAction SilentlyContinue
        foreach ($c in @($children)) { if ($c -and $c.ProcessId) { Stop-Tree -ProcId ([int]$c.ProcessId) } }
        Stop-Process -Id $ProcId -Force -ErrorAction SilentlyContinue
    } catch { }
}

function Invoke-Build([string]$commit) {
    $buildLog = Join-Path $Jobs 'auto-build.log'
    Remove-Item $buildLog -ErrorAction SilentlyContinue
    $sf = Join-Path $Jobs 'auto-build.ps1'
    if (-not (Test-Path $sf)) {
        # 不再每轮自生成构建脚本——那会覆盖掉带「工作树对齐 + 独立输出目录 .next-build + 构建锁」的正式版，
        # 让线上反复退回用陈旧工作树构建。缺失时显式失败并在日志点名，运维从仓库 deploy/win/jobs/auto-build.ps1 拷入即可。
        W 'auto-build.ps1 缺失：请从仓库 deploy/win/jobs/auto-build.ps1 拷贝到 D:\DevEnv\ihui-jobs\ 后重试'
        return $false
    }
    $p = Start-Process -FilePath $Pwsh -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',$sf -RedirectStandardOutput $buildLog -RedirectStandardError ($buildLog + '.err') -PassThru -WindowStyle Hidden
    $deadline = (Get-Date).AddMinutes($BuildTimeoutMin)
    while (-not $p.HasExited -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 10 }
    if (-not $p.HasExited) {
        W "BUILD TIMEOUT ${BuildTimeoutMin}min，杀整树"
        Stop-Tree -ProcId $p.Id | Out-Null
        return $false
    }
    # 2026-12-15：每轮构建日志留档。原实现每轮 Remove-Item + 重定向覆盖，真实错误丢了三次，
    # 最后只能停服务手工单跑 next build 才拿到 TAB_ITEMS 那条。落 build-history/<stamp>_<sha>_rc<rc>.log，
    # 留最近 60 份，供 triage 与人工复盘。
    try {
        $hist = Join-Path $Jobs 'build-history'
        if (-not (Test-Path $hist)) { New-Item -ItemType Directory -Path $hist -Force | Out-Null }
        $short = $commit
        if ($short.Length -gt 8) { $short = $short.Substring(0, 8) }
        $hfile = Join-Path $hist ((Get-Date -Format 'yyyyMMdd-HHmmss') + '_' + $short + '_rc' + $p.ExitCode + '.log')
        $sb = New-Object System.Text.StringBuilder
        [void]$sb.AppendLine('=== commit=' + $commit + ' rc=' + $p.ExitCode + ' at=' + (Get-Date).ToString('o'))
        if (Test-Path $buildLog) { [void]$sb.AppendLine((Get-Content $buildLog -Raw -ErrorAction SilentlyContinue)) }
        if (Test-Path ($buildLog + '.err')) { [void]$sb.AppendLine('=== STDERR ==='); [void]$sb.AppendLine((Get-Content ($buildLog + '.err') -Raw -ErrorAction SilentlyContinue)) }
        [System.IO.File]::WriteAllText($hfile, $sb.ToString(), [System.Text.UTF8Encoding]::new($false))
        Get-ChildItem $hist -File -Filter '*.log' -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -Skip 60 | Remove-Item -Force -ErrorAction SilentlyContinue
    } catch { }
    $tail = (Get-Content $buildLog -Tail 8 -ErrorAction SilentlyContinue) -join ' | '
    W ("build rc=" + $p.ExitCode + " tail=" + $tail)
    if ($p.ExitCode -ne 0) { return $false }
    return ($tail -match 'BUILD_OK')
}

function Wait-RouterHealthy([int]$Seconds = 90) {
    # 2026-12-13: DEPLOY DONE 只代表换位日志写完，不代表活跃槽位已重新监听。
    # 实测 deploy-main 收尾阶段会短暂停掉活跃色，旧逻辑 5 秒后 taskkill 会把启动腿一起掐掉，
    # 结果 marker 落成功、线上 8801 却 500。这里以用户入口 8801 的 200 作为真正完成判据。
    $deadline = (Get-Date).AddSeconds($Seconds)
    while ((Get-Date) -lt $deadline) {
        try {
            $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/' -UseBasicParsing -TimeoutSec 3
            if ($r.StatusCode -eq 200) { return $true }
        } catch { }
        Start-Sleep -Seconds 3
    }
    return $false
}

function Test-ContentContract {
    # 2026-12-13:构建/切流成功 ≠ 页面内容正确。实测曾出现“BUILD_OK + 200”，
    # 线上仍是旧的「0/11 项支持」和「节点画布画布」。这里把用户能看到的
    # 关键文案做成切流门：任一不满足就不落 marker、不结束 deploy。
    $fail = @()
    try {
        $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/use-cases' -UseBasicParsing -TimeoutSec 5
        if ($r.StatusCode -ne 200 -or $r.Content -notmatch '15 个可落地') {
            $fail += "use-cases status=$($r.StatusCode) missing=15 个可落地"
        }
    } catch { $fail += ('use-cases EXC ' + $_.Exception.Message) }
    try {
        $r = Invoke-WebRequest -Uri 'http://127.0.0.1:8801/compare' -UseBasicParsing -TimeoutSec 5
        if ($r.StatusCode -ne 200 -or $r.Content -notmatch '34 个主流 AI 平台') {
            $fail += "compare status=$($r.StatusCode) missing=34 个主流 AI 平台"
        }
    } catch { $fail += ('compare EXC ' + $_.Exception.Message) }

    $compareRoot = Join-Path $Repo 'apps\web\app\(main)\compare'
    $difyShell = Join-Path $compareRoot 'ihui-vs-dify\page.tsx'
    if (Test-Path -LiteralPath $difyShell) {
        $shellText = Get-Content -LiteralPath $difyShell -Raw -ErrorAction SilentlyContinue
        if ($shellText -match 'compare-content|CompareContent') {
            $fail += 'dify shell still imports old compare-content'
        }
    }
    $slugs = @(Get-ChildItem -LiteralPath $compareRoot -Directory -Filter 'ihui-vs-*' -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'page.tsx') } |
        ForEach-Object { $_.Name })
    if ($slugs.Count -lt 34) { $fail += "compare slugs=$($slugs.Count) < 34" }
    foreach ($slug in $slugs) {
        try {
            $r = Invoke-WebRequest -Uri ("http://127.0.0.1:8801/compare/" + $slug) -UseBasicParsing -TimeoutSec 5
            if ($r.StatusCode -ne 200) { $fail += "$slug status=$($r.StatusCode)"; continue }
            if ($r.Content -match '0/11 项支持|画布画布|节点画布节点') { $fail += "$slug old-copy" }
            if ($r.Content -notmatch '项覆盖') { $fail += "$slug missing-cover" }
        } catch { $fail += ("$slug EXC " + $_.Exception.Message) }
    }
    return $fail
}

function Wait-ContentContract([int]$Seconds = 90) {
    $deadline = (Get-Date).AddSeconds($Seconds)
    $last = @()
    while ((Get-Date) -lt $deadline) {
        $last = @(Test-ContentContract)
        if ($last.Count -eq 0) { return $true }
        Start-Sleep -Seconds 3
    }
    W ('CONTENT GATE FAIL n=' + $last.Count + ' :: ' + (($last | Select-Object -First 8) -join ' | '))
    return $false
}

function Invoke-Deploy([string]$commit) {
    $depLog = Join-Path $Jobs 'deploy-main.log'
    Remove-Item $depLog -ErrorAction SilentlyContinue
    $p = Start-Process -FilePath $Pwsh -ArgumentList '-NoProfile','-ExecutionPolicy','Bypass','-File',(Join-Path $Jobs 'deploy-main.ps1') -PassThru -WindowStyle Hidden
    # 2026-12-13:换位完成的判据是日志出现 DEPLOY DONE，而不是收尾进程退出。
    # 实测 deploy-main 在 DONE 之后清理旧 .next-green.old 时会被旧产物句柄拖住，
    # 进程迟迟不退出，旧实现最终 taskkill 后按 rc=1 误判「换位失败」，线上其实已切好。
    # 现在一旦看到 DONE，给收尾 5 秒宽限即结束它，并按成功落 marker。
    $deadline = (Get-Date).AddMinutes(20)
    $done = $false
    while (-not $p.HasExited -and (Get-Date) -lt $deadline) {
        Start-Sleep -Seconds 5
        $probe = Get-Content $depLog -Raw -ErrorAction SilentlyContinue
        if ($probe -match 'DEPLOY DONE') { $done = $true; break }
    }
    if (-not $p.HasExited) {
        if ($done) {
            # 先等活跃入口恢复；仍 500/拒绝则按 web-bluegreen.json 把活跃色服务拉起后再验。
            $healthy = Wait-RouterHealthy -Seconds 90
            if (-not $healthy) {
                $bgPath = 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json'
                $color = ''
                if (Test-Path -LiteralPath $bgPath) {
                    try {
                        $bg = Get-Content -LiteralPath $bgPath -Raw | ConvertFrom-Json
                        if ($bg.active -eq 'green' -or $bg.active -eq 'blue') { $color = $bg.active }
                    } catch { }
                }
                if ($color) {
                    $svc = 'IHUI-WEB-' + $color.ToUpper()
                    W ("DEPLOY DONE 但 8801 未就绪，拉起活跃服务 " + $svc)
                    try { Start-Service -Name $svc -ErrorAction Stop } catch { W ('启动活跃服务失败:' + $_.Exception.Message) }
                    $healthy = Wait-RouterHealthy -Seconds 60
                }
            }
            if (-not $healthy) {
                W 'DEPLOY DONE 但 8801 持续未恢复 200，保留 deploy 进程继续收尾并判失败'
                return $false
            }
            if (-not (Wait-ContentContract -Seconds 90)) {
                W 'DEPLOY DONE 但关键页面文案契约未通过，保留 deploy 进程继续收尾并判失败'
                return $false
            }
            Start-Sleep -Seconds 3
            Stop-Tree -ProcId $p.Id 2>&1 | Out-Null
        } else {
            Stop-Tree -ProcId $p.Id 2>&1 | Out-Null
            W 'deploy timeout'
            return $false
        }
    }
    $p.WaitForExit(5000) | Out-Null
    $txt = (Get-Content $depLog -Raw -ErrorAction SilentlyContinue)
    if (($done -or $p.ExitCode -eq 0) -and $txt -match 'DEPLOY DONE') {
        [IO.File]::WriteAllText($Marker, $commit, [Text.UTF8Encoding]::new($false))
        # 2026-12-09:把线上构建标记 IHUI_BUILD_SHA 一并补写回生产槽位。缺这一段时所有以"线上构建 sha"
        # 为输入的判据(IHUI 凭据/部署停摆巡检、web 构建新鲜度)都读空 ⇒ 既误报"线上无构建标记",
        # 又让 ihui-deploy 的 Get-BuildStale 每次重判 rebuild。写失败只登记,绝不影响换位结果。
        try {
            $ProdWeb = 'D:\DevEnv\ihui-prod\apps\web'
            $bgPath = 'D:\DevEnv\ihui-prod\deploy\run\web-bluegreen.json'
            $color = ''
            if (Test-Path -LiteralPath $bgPath) {
                $bg = Get-Content -LiteralPath $bgPath -Raw | ConvertFrom-Json
                if ($bg.active -eq 'green' -or $bg.active -eq 'blue') { $color = $bg.active }
            }
            $targets = @()
            if ($color) { $targets += (Join-Path $ProdWeb ('.next-' + $color)) }
            $targets += (Join-Path $ProdWeb '.next')
            foreach ($d in $targets) {
                if (Test-Path -LiteralPath $d) {
                    [IO.File]::WriteAllText((Join-Path $d 'IHUI_BUILD_SHA'), $commit, [Text.UTF8Encoding]::new($false))
                }
            }
        } catch { W ('写线上构建标记失败(不影响换位):' + $_.Exception.Message) }
        return $true
    }
    W ('deploy 失败 rc=' + $p.ExitCode)
    return $false
}

function Invoke-Cycle {
    if (Test-Lock) { W 'lock 被他人持有，本轮跳过'; return }
    Set-Lock
    try {
        # 2026-12-15: 用 ls-remote 取代 fetch。fetch 会写 refs/remotes/origin/main，
        # 与本机并发的 IHUI-GIT-GUARD / GUARD-PACEMAKER / mainline-sync 抢 ref 锁，
        # 是把 index.lock / refs lock 拖进 DeletePending 幽灵态的直接放大器。
        # ls-remote 是纯只读查询：不写 refs、不碰 index、不产生任何锁。
        # 语义等价——$origin 原本只用于「本地与 origin 是否分叉」这一行日志，不参与部署判据
        # （真正门槛是 $head -eq $deployed）。
        $head = Get-Head
        $origin = ''
        try {
            $lsOut = (& $Git -C $Repo ls-remote origin refs/heads/main 2>$null) -join ''
            if ($lsOut -match '^([0-9a-f]{40})') { $origin = $Matches[1] }
        } catch { }
        if (-not $origin) { $origin = $head }
        $deployed = Get-Marker
        W ("head=$head origin=$origin deployed=$deployed")
        if ($head -eq $deployed) { W ("空闲：HEAD 已上线 " + $head.Substring(0,8)); return }
        # 2026-12-15：构建失败退避。同一 commit 连续构建失败时 20 分钟内不再重试，
        # 避免"坏代码每 2 分钟空转烧 CPU"（实测 12-15 04:14~07:19 十余轮全败，全是同一处编译错误）。
        # head 一旦变化（有人修了）立即恢复重试，不影响正常推进。
        $failStamp = Join-Path $Jobs '.build-fail.json'
        if (Test-Path $failStamp) {
            try {
                $frec = Get-Content $failStamp -Raw | ConvertFrom-Json
                if ($frec.commit -eq $head -and $frec.at) {
                    $fage = ((Get-Date) - [datetime]::Parse($frec.at)).TotalMinutes
                    if ($fage -lt 20) {
                        W ("退避：同一提交 " + $head.Substring(0,8) + (" 上次构建失败 {0:N0} 分钟前(<20)，本轮跳过" -f $fage))
                        return
                    }
                }
            } catch { }
        }
        # 节流：默认 30 分钟；若 deployed..head 触及构建面(apps/ packages/ next.config 等)则放宽到 5 分钟。
        # 目的：代码改了不必等半小时才上线，纯文档/脚本提交也不至于频繁触发换位空转。
        if (Test-Path $Marker) {
            $ageMin = ((Get-Date) - (Get-Item $Marker).LastWriteTime).TotalMinutes
            $throttleMin = 30
            try {
                $mk = (Get-Content $Marker -Raw).Trim()
                if ($mk -and ($mk -ne $head)) {
                    $changed = (& $Git -C $Repo diff --name-only "$mk..$head" 2>$null) -join "`n"
                    if ($changed -match '(?m)^(apps/|packages/|next\.config|package\.json|pnpm-lock\.yaml|pnpm-workspace\.yaml)') { $throttleMin = 5 }
                }
            } catch { }
            if ($ageMin -lt $throttleMin) { W ("节流：距上次上线 {0:N1} 分钟(<{1})，本轮跳过 head={2}" -f $ageMin, $throttleMin, $head.Substring(0,8)); return }
        }
        # 有新提交：只构建当前工作树 HEAD（本机另有 git 守护在做自动归并，此处不抢锁、不做 pull）
        if ($head -ne $origin) { W '本地与 origin 分叉：按当前工作树构建（不拉取，避免与 git 守护抢锁）' }
        # 2026-12-15：预构建「删导出还留引用」门。821ce9598ee 用旧快照整文件覆盖 shared.ts，
        # 删掉 TAB_ITEMS 但 unit-workbench.tsx 仍在 import —— next build 必挂，且要跑满一轮才发现。
        # 这里秒级扫 deployed..head 的 .ts/.tsx 改动，命中即拦下并留档，不烧构建。
        $guard = Join-Path $Repo 'scripts\ops\export-removal-guard.mjs'
        if ((Test-Path $guard) -and (Test-Path $Node) -and $deployed) {
            $gj = (& $Node $guard --repo $Repo --from $deployed --to WORKTREE --json 2>$null) -join ''
            if ($LASTEXITCODE -eq 1) {
                $first = ''
                try {
                    $go = $gj | ConvertFrom-Json
                    if ($go.violations -and @($go.violations).Count -gt 0) {
                        $v0 = @($go.violations)[0]
                        $first = ('' + $v0.name + ' 已删除但仍被 ' + $v0.importer + ' 引用')
                    }
                } catch { }
                [pscustomobject]@{ commit = $head; at = (Get-Date).ToString('o'); kind = 'export-removal'; detail = $first } | ConvertTo-Json -Compress | Out-File -LiteralPath $failStamp -Encoding UTF8
                W ('BUILD_BLOCKED_EXPORT_REMOVAL ' + $first + '（补回导出或回滚该文件后自动恢复）')
                return
            }
        }
        # 2026-12-15：预构建「use client 位置」门。指令写在 import 之后就失效，整文件按服务端组件编译，
        # 引用 useState 必挂（当天两处，白烧一整轮 3 分钟构建）。这里秒级扫 apps/web，命中即拦。
        $ucGuard = Join-Path $Repo 'scripts\ops\use-client-guard.mjs'
        if ((Test-Path $ucGuard) -and (Test-Path $Node)) {
            $uj = (& $Node $ucGuard --repo $Repo --json 2>$null) -join ''
            if ($LASTEXITCODE -eq 1) {
                $firstU = ''
                try {
                    $uo = $uj | ConvertFrom-Json
                    if ($uo.violations -and @($uo.violations).Count -gt 0) {
                        $u0 = @($uo.violations)[0]
                        $firstU = ('' + $u0.file + ':' + $u0.line + ' 指令前有非注释语句')
                    }
                } catch { }
                [pscustomobject]@{ commit = $head; at = (Get-Date).ToString('o'); kind = 'use-client-order'; detail = $firstU } | ConvertTo-Json -Compress | Out-File -LiteralPath $failStamp -Encoding UTF8
                W ('BUILD_BLOCKED_USE_CLIENT_ORDER ' + $firstU + '（把 use client 提到首条语句前）')
                return
            }
        }
        # 2026-12-15：助手指令文件分工门 —— 防 agent.md 把 AGENTS.md 正文复写回去，或独有条款被删。
        $docGuard = Join-Path $Repo 'scripts\ops\agent-docs-guard.mjs'
        if ((Test-Path $docGuard) -and (Test-Path $Node)) {
            $dj = (& $Node $docGuard --repo $Repo --json 2>$null) -join ''
            if ($LASTEXITCODE -eq 1) {
                $firstD = ''
                try {
                    $dob = $dj | ConvertFrom-Json
                    if ($dob.problems -and @($dob.problems).Count -gt 0) { $firstD = '' + @($dob.problems)[0] }
                } catch { }
                W ('BUILD_BLOCKED_AGENT_DOCS ' + $firstD)
                return
            }
        }
        W ("构建 " + $head)
        if (-not (Invoke-Build $head)) {
            # 2026-12-15：失败自诊断。把日志交给 triage 出结构化根因（MISSING_EXPORT/ENOTEMPTY/OOM…），
            # 删导出类错误直接定位到「谁冲掉的」，落 .ihui-agent/state/build-triage.jsonl。
            $tri = Join-Path $Repo 'scripts\ops\build-triage.mjs'
            if ((Test-Path $tri) -and (Test-Path $Node)) {
                try {
                    $tout = (& $Node $tri --log (Join-Path $Jobs 'auto-build.log') --repo $Repo --append 2>$null) -join ' '
                    $tl = $tout.Trim()
                    if ($tl) { if ($tl -match '^TRIAGE') { W $tl } else { W ('TRIAGE ' + $tl) } }
                } catch { }
            }
            $btxt = ''
            try { $btxt = (Get-Content (Join-Path $Jobs 'auto-build.log') -Raw -ErrorAction SilentlyContinue) } catch { }
            if ($btxt -match 'BUILD_DEFERRED_ACTIVE_WRITES|BUILD_DISCARDED_HOT_CHANGED') {
                $st = Join-Path $Jobs 'deferred-writes.json'
                $n = 0
                if (Test-Path $st) { try { $n = [int](Get-Content $st -Raw | ConvertFrom-Json).count } catch { } }
                $n++
                $sample = ''
                foreach ($ln in ($btxt -split "`n")) { if ($ln -match 'ACTIVE_WRITES') { $sample = ($ln -replace '\s+', ' ').Trim(); break } }
                [pscustomobject]@{ count = $n; at = (Get-Date).ToString('o'); sample = $sample } | ConvertTo-Json -Compress | Out-File -LiteralPath $st -Encoding UTF8
                W ('构建延后（活跃写入 n=' + $n + ' 轮）：' + $sample)
                if ($n -ge 5) { W ('WARN 构建已连续 ' + $n + ' 轮因活跃写入延后：生产构建源有会话正在写代码，开发应搬回开发机（见 deploy/win/jobs/README.md）') }
                return
            }
            Remove-Item (Join-Path $Jobs 'deferred-writes.json') -ErrorAction SilentlyContinue
            [pscustomobject]@{ commit = $head; at = (Get-Date).ToString('o'); kind = 'build-fail' } | ConvertTo-Json -Compress | Out-File -LiteralPath $failStamp -Encoding UTF8
            W '构建失败，保留线上版本不动'; return
        }
        Remove-Item (Join-Path $Jobs 'deferred-writes.json') -ErrorAction SilentlyContinue
        Remove-Item $failStamp -ErrorAction SilentlyContinue
        $bid = (Get-Content (Join-Path $Repo 'apps\web\.next-deploy\BUILD_ID') -Raw).Trim()
        # 2026-12-09: 构建产物必须含关键路由，缺页不换位（防止线上 404 复发）
        # 2026-12-14 更新:账户资产域真删真并 —— 旧 vip\credits / vip\refund 已被 /assets 取代并从路由表删除
        # （旧地址直接 404 可接受，见当日页面治理口径）。旧清单仍在拦 credits，会让**任何**上线都被判
        # 「关键路由缺失」而永久卡住，故改为现存且真正关键的入口：/pricing /chat /assets /vip。
        $mustRoutes = @('server\app\(main)\pricing','server\app\(main)\chat','server\app\(main)\assets','server\app\(main)\vip')
        $missing = @()
        foreach ($mr in $mustRoutes) { if (-not (Test-Path -LiteralPath (Join-Path $Repo ("apps\web\.next-deploy\" + $mr)))) { $missing += $mr } }
        if ($missing.Count -gt 0) { W ("关键路由缺失，保留线上版本不动: " + ($missing -join '; ')); return }
        W ("构建完成 BUILD_ID=$bid，开始换位")
        if (Invoke-Deploy $head) { W ("上线成功 commit=$head BUILD_ID=$bid") } else { W '换位失败或被健康门拦下，线上未变' }
    } catch {
        W ('cycle 异常: ' + $_.Exception.Message)
    } finally {
        Clear-Lock
    }
}

W '=== 自更新闭环启动 ==='
if ($Once) {
    # 桌面壁纸自愈（单次模式同样装配一次）：无桌面/非 Windows 自动跳过
    try {
        $ensure = Join-Path $Repo 'scripts\desktop\wallboard-wallpaper\ensure-wallpaper.ps1'
        if (Test-Path -LiteralPath $ensure) {
            & $Pwsh -NoProfile -ExecutionPolicy Bypass -File $ensure -Quiet 2>&1 | Out-Null
        }
    } catch { W ('wallpaper ensure 异常: ' + $_.Exception.Message) }
    Invoke-Cycle
    W '单次模式结束'; exit 0
}
while ($true) {
    # 桌面壁纸自愈先于部署执行：确保计划任务存在并在用户会话拉起壁纸（无桌面/非 Windows 自动跳过）。
    # 迁移新电脑后无需任何手动脚本：服务恢复运行即自动装配、登录即自动挂载。
    try {
        $ensure = Join-Path $Repo 'scripts\desktop\wallboard-wallpaper\ensure-wallpaper.ps1'
        if (Test-Path -LiteralPath $ensure) {
            & $Pwsh -NoProfile -ExecutionPolicy Bypass -File $ensure -Quiet 2>&1 | Out-Null
        }
    } catch { W ('wallpaper ensure 异常: ' + $_.Exception.Message) }
    Invoke-Cycle
    Start-Sleep -Seconds $IntervalSeconds
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
