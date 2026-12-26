# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#requires -Version 7
<#
  ops/net-keep/proxy/install-tasks.ps1 — NetKeep（本机联网守护）唯一部署/恢复入口。

  做两件事（幂等，可反复跑）：
    1) 把仓库 ops/net-keep 的脚本/基线（唯一真源）部署到机器目录：
         proxy/*  → C:\ProgramData\ihui-net-proxy\
         heal/*   → C:\ProgramData\ihui-net-heal\
       运行态文件（config.json 仅缺失时播种；*.log / *-state.json / cache.db / seen.json 等）一律不碰。
    2) 注册 10 个 NetKeep-* 计划任务（SYSTEM / 隐藏 / 串行）：

         NetKeep-Proxy       开机延迟 20s 启动 sing-box（常驻，崩溃自动重启 999 次）
         NetKeep-ProxyGuard  每 2 分钟看门狗（proxy-guard.ps1）
         NetKeep-Race        每 10 分钟线路择优（line-race.ps1：节点线 vs WARP，2 倍差才切）
         NetKeep-NodeRace    每 15 分钟节点测速择优（node-race.ps1：15 个免费节点实测吞吐）
         NetKeep-Harvest     每小时抓全网免费节点（harvest\harvest.py）
         NetKeep-WarpHeal    每 15 分钟 WARP 健康自检 + 接入点轮换（warp-heal.ps1）
         NetKeep-Discover    每天发现新订阅源（harvest\discover.py）
         NetKeep-Guard       每 5 分钟 WARP 基础自愈（net-guard.ps1）
         NetKeep-Baseline    每 30 分钟 WARP 排除表 / NRPT 基线核对（net-baseline-guard.ps1）
         NetKeep-BootHeal    开机 15s 网络自愈（net-boot-heal.ps1）

  用法（管理员 / SYSTEM）：
    pwsh -NoProfile -ExecutionPolicy Bypass -File ops\net-keep\proxy\install-tasks.ps1

  说明：周期性触发器一律不带 -RepetitionDuration（无限重复）。旧版曾给 Race/NodeRace 写 30 天
  重复窗口，到期会静默停摆——这里是根治后的版本（deploy/win/ihui-deploy.ps1 也有一段剥
  Duration 的兜底逻辑）。
#>
param([switch]$SkipCopy)

$ErrorActionPreference = 'Stop'
$repo = $PSScriptRoot
$repoHeal = Join-Path (Split-Path $PSScriptRoot -Parent) 'heal'
$dir = 'C:\ProgramData\ihui-net-proxy'
$healDir = 'C:\ProgramData\ihui-net-heal'
$pwsh = 'C:\Program Files\PowerShell\7\pwsh.exe'
$py = 'C:\Users\admin\AppData\Local\Programs\Python\Python315\python.exe'

New-Item -ItemType Directory -Force -Path $dir, (Join-Path $dir 'harvest'), $healDir, (Join-Path $healDir 'baseline') | Out-Null

$out = Join-Path $dir 'install-tasks.log'
$log = New-Object System.Collections.Generic.List[string]
function W($m) { $script:log.Add([string]$m); Set-Content -LiteralPath $out -Value $script:log -Encoding UTF8 }

try {
  $pr = New-ScheduledTaskPrincipal -UserId 'SYSTEM' -LogonType ServiceAccount -RunLevel Highest
  $now = Get-Date

  function NextAnchor([int]$minMod, [int]$mod, [int]$sec) {
    for ($k = 0; $k -lt 3000; $k++) {
      $t = $now.AddMinutes($k)
      if (($t.Minute % $mod) -eq $minMod) {
        $c = (Get-Date -Year $t.Year -Month $t.Month -Day $t.Day -Hour $t.Hour -Minute $t.Minute -Second $sec)
        if ($c -gt $now.AddSeconds(10)) { return $c }
      }
    }
    throw 'no anchor found'
  }

  # ---------- 1) 部署：仓库真源 → 机器目录（只覆盖脚本/基线，不碰运行态） ----------
  if (-not $SkipCopy) {
    if ($repo -like '*\ops\net-keep\proxy*') {
      foreach ($f in 'proxy-guard.ps1', 'line-race.ps1', 'node-race.ps1', 'warp-heal.ps1', 'node-speed-test.ps1', 'install-tasks.ps1') {
        Copy-Item -LiteralPath (Join-Path $repo $f) -Destination (Join-Path $dir $f) -Force
      }
      foreach ($f in 'harvest.py', 'discover.py', 'selftest.py', 'sources.txt') {
        Copy-Item -LiteralPath (Join-Path $repo "harvest\$f") -Destination (Join-Path $dir "harvest\$f") -Force
      }
      if (-not (Test-Path -LiteralPath (Join-Path $dir 'config.json'))) {
        Copy-Item -LiteralPath (Join-Path $repo 'config.json') -Destination (Join-Path $dir 'config.json')
        W 'config.json 缺失，已用仓库种子播种'
      }
      foreach ($f in 'net-guard.ps1', 'net-boot-heal.ps1', 'net-baseline-guard.ps1') {
        Copy-Item -LiteralPath (Join-Path $repoHeal $f) -Destination (Join-Path $healDir $f) -Force
      }
      foreach ($f in 'warp-exclude.txt', 'rpt-domains.txt') {
        Copy-Item -LiteralPath (Join-Path $repoHeal "baseline\$f") -Destination (Join-Path $healDir "baseline\$f") -Force
      }
      # NRPT 基线 .reg 原文件 3.3MB 超仓内单文件门限，仓内以 .reg.gz（约 215KB）存储；目标缺失时解压出来
      $regDst = Join-Path $healDir 'baseline\rpt-baseline.reg'
      if (-not (Test-Path -LiteralPath $regDst)) {
        $gz = Join-Path $repoHeal 'baseline\rpt-baseline.reg.gz'
        if (Test-Path -LiteralPath $gz) {
          $in = [System.IO.File]::OpenRead($gz); $outF = [System.IO.File]::Create($regDst)
          $g = New-Object System.IO.Compression.GZipStream($in, [System.IO.Compression.CompressionMode]::Decompress)
          try { $g.CopyTo($outF) } finally { $g.Dispose(); $outF.Dispose(); $in.Dispose() }
          W 'rpt-baseline.reg 已从仓库 .reg.gz 解压部署'
        }
      }
      W '已从仓库 ops/net-keep 部署脚本与基线到 ProgramData（运行态未动）'
    } else {
      W '（本脚本不在仓库 ops/net-keep/proxy 下，跳过部署，只注册任务）'
    }
  } else {
    W 'SkipCopy：跳过部署，只注册任务'
  }

  # ---------- 2) 注册 10 个 NetKeep-* 任务 ----------

  # 1) NetKeep-Proxy: sing-box 常驻，开机延迟 20s
  $act = New-ScheduledTaskAction -Execute (Join-Path $dir 'sing-box.exe') -Argument ('run -c "' + (Join-Path $dir 'config.json') + '"') -WorkingDirectory $dir
  $trg = New-ScheduledTaskTrigger -AtStartup; $trg.Delay = 'PT20S'
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -Hidden
  Register-ScheduledTask -TaskName 'NetKeep-Proxy' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W 'registered NetKeep-Proxy'

  # 2) NetKeep-ProxyGuard: 每 2 分钟
  $a = NextAnchor 1 2 20
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument ('-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + (Join-Path $dir 'proxy-guard.ps1') + '"')
  $t1 = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Minutes 2)
  $t2 = New-ScheduledTaskTrigger -AtStartup; $t2.Delay = 'PT1M'
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 2) -Hidden
  Register-ScheduledTask -TaskName 'NetKeep-ProxyGuard' -Action $act -Trigger @($t1, $t2) -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-ProxyGuard anchor=' + $a.ToString('HH:mm:ss'))

  # 3) NetKeep-Race: 每 10 分钟，分钟 mod 10 = 2，秒 30（无限重复，不写 Duration）
  $a = NextAnchor 2 10 30
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\ProgramData\ihui-net-proxy\line-race.ps1"'
  $trg = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Minutes 10)
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'NetKeep-Race' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-Race anchor=' + $a.ToString('HH:mm:ss'))

  # 4) NetKeep-NodeRace: 每 15 分钟，分钟 mod 15 = 9，秒 30（无限重复）
  $a = NextAnchor 9 15 30
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\ProgramData\ihui-net-proxy\node-race.ps1"'
  $trg = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Minutes 15)
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 5) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'NetKeep-NodeRace' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-NodeRace anchor=' + $a.ToString('HH:mm:ss'))

  # 5) NetKeep-Harvest: 每小时 :44:42
  $a = NextAnchor 44 60 42
  $act = New-ScheduledTaskAction -Execute $py -Argument '"C:\ProgramData\ihui-net-proxy\harvest\harvest.py"' -WorkingDirectory 'C:\ProgramData\ihui-net-proxy\harvest'
  $trg = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Hours 1)
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 60) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'NetKeep-Harvest' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-Harvest anchor=' + $a.ToString('HH:mm:ss'))

  # 6) NetKeep-WarpHeal: 每 15 分钟，分钟 mod 15 = 14，秒 21
  #    时限 25 分钟：3 个候选接入点逐个「切点+重连(最多 90 秒等待)+静置+测速」最坏要 10 分钟以上，
  #    12 分钟会把收尾的「切回原接入点+写状态/日志」直接杀掉（2026-12-26 实撞：日志没有收尾行、state 没更新）
  $a = NextAnchor 14 15 21
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\ProgramData\ihui-net-proxy\warp-heal.ps1"'
  $trg = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Minutes 15)
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 25) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'NetKeep-WarpHeal' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-WarpHeal anchor=' + $a.ToString('HH:mm:ss'))

  # 7) NetKeep-Discover: 每天 11:47:20
  $a = Get-Date -Hour 11 -Minute 47 -Second 20 -Millisecond 0
  if ($a -le $now.AddSeconds(10)) { $a = $a.AddDays(1) }
  $act = New-ScheduledTaskAction -Execute $py -Argument '"C:\ProgramData\ihui-net-proxy\harvest\discover.py"' -WorkingDirectory 'C:\ProgramData\ihui-net-proxy\harvest'
  $trg = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Days 1)
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 15) -MultipleInstances IgnoreNew
  Register-ScheduledTask -TaskName 'NetKeep-Discover' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-Discover anchor=' + $a.ToString('yyyy-MM-dd HH:mm:ss'))

  # 8) NetKeep-Guard: 每 5 分钟，分钟 mod 5 = 3，秒 18 + 登录时
  $a = NextAnchor 3 5 18
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\ProgramData\ihui-net-heal\net-guard.ps1"'
  $t1 = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Minutes 5)
  $t2 = New-ScheduledTaskTrigger -AtLogOn
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 5)
  Register-ScheduledTask -TaskName 'NetKeep-Guard' -Action $act -Trigger @($t1, $t2) -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-Guard anchor=' + $a.ToString('HH:mm:ss'))

  # 9) NetKeep-Baseline: 每 30 分钟，分钟 mod 30 = 18，秒 49 + 开机延迟 45s
  $a = NextAnchor 18 30 49
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\ProgramData\ihui-net-heal\net-baseline-guard.ps1"'
  $t1 = New-ScheduledTaskTrigger -Once -At $a -RepetitionInterval (New-TimeSpan -Minutes 30)
  $t2 = New-ScheduledTaskTrigger -AtStartup; $t2.Delay = 'PT45S'
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 15)
  Register-ScheduledTask -TaskName 'NetKeep-Baseline' -Action $act -Trigger @($t1, $t2) -Principal $pr -Settings $set -Force | Out-Null
  W ('registered NetKeep-Baseline anchor=' + $a.ToString('HH:mm:ss'))

  # 10) NetKeep-BootHeal: 开机 15s
  $act = New-ScheduledTaskAction -Execute $pwsh -Argument '-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "C:\ProgramData\ihui-net-heal\net-boot-heal.ps1"'
  $trg = New-ScheduledTaskTrigger -AtStartup; $trg.Delay = 'PT15S'
  $set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 25)
  Register-ScheduledTask -TaskName 'NetKeep-BootHeal' -Action $act -Trigger $trg -Principal $pr -Settings $set -Force | Out-Null
  W 'registered NetKeep-BootHeal'

  foreach ($n in 'NetKeep-Proxy', 'NetKeep-ProxyGuard', 'NetKeep-Race', 'NetKeep-NodeRace', 'NetKeep-Harvest', 'NetKeep-WarpHeal', 'NetKeep-Discover', 'NetKeep-Guard', 'NetKeep-Baseline', 'NetKeep-BootHeal') {
    $t = Get-ScheduledTask -TaskName $n -ErrorAction SilentlyContinue
    if ($t) { $i = Get-ScheduledTaskInfo -TaskName $n; W ("OK $n | " + $t.State + ' | next=' + $i.NextRunTime) } else { W ("MISSING $n") }
  }
  W 'DONE'
} catch { W ('ERR ' + $_.Exception.Message); W 'DONE-ERR' }
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
