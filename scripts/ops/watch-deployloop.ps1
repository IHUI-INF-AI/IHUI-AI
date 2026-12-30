#requires -Version 7
# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

#
# =============================================================================
# scripts/ops/watch-deployloop.ps1 — 自更新闭环的看门狗
#
# 立因(2026-12-13):
#   自更新闭环的执行体 IHUI-DEPLOYLOOP 在 2026-12-12 23:12:58 之后停了 1 小时 38 分钟。
#   守护**看见了**它停(日志原话:"服务已停但按台账不得自动重启:IHUI-DEPLOYLOOP … 这型自愈
#   不会动,只能交人"),但按 scripts/data/service-auto-restart.json 的 excluded 台账,
#   它属于"应答维给不出结论 ⇒ 只喊人"。结果是:最该自动恢复的那一个执行体,恰好是唯一
#   被政策禁止自动恢复的。这就是"看着自治"的典型形态。
#
# 为什么单独做一条腿,而不是把 IHUI-DEPLOYLOOP 从 excluded 里摘出来:
#   excluded 的理由本身是对的 —— 它是**无监听端口**的任务型服务,门 153 的应答维给不出
#   结论,拿"端口不应答"去驱动重启会变成盲拉。但"服务停着"和"心跳停滞"是**能判定**的,
#   所以判据换成这两条,而不是去改白名单的语义。
#
# 动作口径(只在两种情形动手,其余一律只看):
#   ① 服务状态不是 Running ⇒ Start-Service;
#   ② 服务 Running 但 auto-deploy-loop.log 超过 StaleMinutes 没写 ⇒ 判定挂死,重启服务。
#      例外:存在 .auto-deploy.lock(正在构建)时**不动** —— 一轮构建最长 40 分钟,
#      这期间日志本来就不写,误重启会把构建打断。
#
# 幂等:Start-Service 对已运行的服务是空操作;本脚本不删除、不改配置、不写仓库。
# =============================================================================
param(
    [int]$IntervalSeconds = 60,
    [int]$StaleMinutes = 25
)

$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$Svc = 'IHUI-DEPLOYLOOP'
# 2026-12-30 根治:旧版把路径写死到 D:\DevEnv\ihui-jobs（本机已无 D 盘）,
# 日志写不进去、构建锁/心跳永远判不到,看门狗等于失明。按脚本位置推导仓库根,
# 与 deploy\win\ihui-deploy-loop.ps1 现在真实使用的日志/锁路径同源。
$Root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$RunDir = Join-Path $Root 'deploy\run'
$LogPath = Join-Path $RunDir 'deployloop-watch.log'
$LoopLog = Join-Path $Root 'deploy\win\deploy-loop.log'
$LockFiles = @(
    (Join-Path $RunDir 'deploy-locks\.deploy.lock'),
    (Join-Path $RunDir 'deploy-locks\.deploy-loop.lock')
)

function W([string]$m) {
    $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $m
    try { $line | Out-File -LiteralPath $LogPath -Append -Encoding UTF8 } catch { }
}

W ("看门狗启动 interval={0}s stale={1}m pid={2}" -f $IntervalSeconds, $StaleMinutes, $PID)

while ($true) {
    try {
        $s = Get-Service -Name $Svc -ErrorAction Stop

        if ($s.Status -ne 'Running') {
            W ("服务非 Running(实际={0})⇒ 拉起" -f $s.Status)
            try {
                Start-Service -Name $Svc -ErrorAction Stop
                Start-Sleep -Seconds 4
                W ("拉起后状态={0}" -f (Get-Service -Name $Svc).Status)
            } catch {
                W ("拉起失败: {0}" -f $_.Exception.Message)
            }
        }
        elseif (Test-Path -LiteralPath $LoopLog) {
            $ageMin = ((Get-Date) - (Get-Item -LiteralPath $LoopLog).LastWriteTime).TotalMinutes
            if ($ageMin -gt $StaleMinutes) {
                $inBuild = @($LockFiles | Where-Object { Test-Path -LiteralPath $_ }).Count -gt 0
                if ($inBuild) {
                    W ("日志 {0:N1} 分钟未更新,但存在部署锁(正在构建/部署) ⇒ 本轮不动" -f $ageMin)
                } else {
                    W ("日志 {0:N1} 分钟未更新(阈值 {1}m)且无构建锁 ⇒ 判定挂死,重启服务" -f $ageMin, $StaleMinutes)
                    try {
                        Restart-Service -Name $Svc -Force -ErrorAction Stop
                        Start-Sleep -Seconds 4
                        W ("重启后状态={0}" -f (Get-Service -Name $Svc).Status)
                    } catch {
                        W ("重启失败: {0}" -f $_.Exception.Message)
                    }
                }
            }
        }
    } catch {
        W ("巡检异常: {0}" -f $_.Exception.Message)
    }

    Start-Sleep -Seconds $IntervalSeconds
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
