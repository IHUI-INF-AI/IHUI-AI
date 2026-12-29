# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# =============================================================================
# IHUI-AI PostgreSQL 定时备份脚本(Windows)
# =============================================================================
# 备份:pg_dump -Fc 逐库导出 → <DevEnv>\backups\pg\<库名>_YYYYMMDD_HHMMSS.dump(并补齐网盘同步目录的缺口)
#       + 配置/密钥/上传文件/基础运行配置小包 → <DevEnv>\backups\config\ihui_config_YYYYMMDD_HHMMSS.zip.enc(2026-12-21 补全;
#         含各 .env、secrets、uploads/storage、cloudflared 隧道配置与凭据、git 凭据、Redis 落盘快照)
#       网盘侧只存密文(<名>.dump.enc / *.zip.enc,AES-256-CBC 加密):本机留明文档供快速恢复,同步盘不放明文
#       加密钥匙: <DevEnv>\secrets\backup_encryption_key.txt —— 不进配置小包;另存一份到网盘 密钥\backup_encryption_key.txt(2026-12-21 机主定)
#       清单 = 主库(由 .env 的 DB_NAME 决定,本机现值 ihui;2026-12-21 移除已不存在的 keycloak)
# PITR:每 6 天 pg_basebackup → <DevEnv>\backups\pg-base\ihui_base_YYYYMMDD_HHMMSS(本机留 14 天),三件套加密上云 prod-base(永久不删);
#       WAL 由 scripts\pg-wal-guard.mjs 守护:pg_receivewal 持续落到 <DevEnv>\pg_archives,已完成段加密同步网盘 prod-wal(永久不删);
#       按时间点恢复步骤见 docs\engineering\backup-recovery.md 第 3.3 节与网盘 IHUI-PG-BACKUP\恢复说明.txt
# 清理:本地保留 7 天轮转($retentionDays),云侧(百度网盘同步目录)不轮转、永久保留不删
#       (2026-12-21 机主定规:网盘空间 10T,一直存不删;$cloudRetentionDays = 0)。
#       仅本轮导出成功且零失败才删本地过期旧档;失败则旧档全部保留且失败仍可见。
#       识别式只认 ihui*/keycloak* 的 .dump/.sql.gz,
#       所以同目录里的 pg_hba 现场存档与 backup.log 不会被顺手带走
# 用法(手动): pwsh.exe -NoProfile -ExecutionPolicy Bypass -File deploy\win\ihui-pg-backup.ps1
#       (§27:deploy/** 的 .ps1 不吃 #requires 声明,调用侧必须显式 pwsh —— 本行就是调用侧登记)
# 调度:由 Windows 计划任务 \IHUI-PG-BACKUP(SYSTEM;触发器=开机 + 每日 03:00,多实例策略=IgnoreNew)
#       常驻运行同级 ihui-pg-backup-scheduler.ps1 —— 调度器启动即备份一次,之后每天 03:00 一轮,
#       失败轮 30 分钟重试最多 4 次。历史形态为 nssm 服务 IHUI-PG-BACKUP;2026-10-27 本机实测
#       nssm.exe、同名服务与同名计划任务条目全部不在(换机后未复注册),现以计划任务载体复注册。
# =============================================================================

# ── 失败必须到人:邮件是唯一通道(AGENTS.md §5e)─────────────────────────────
# 立因(2026-09-29 实测,不是假想):本文件的失败出口此前只有 `Write-Host` + `exit 1` ——
# grep `mail|smtp|resend|notify|webhook|Invoke-WebRequest` 对本文件 **0 命中**。也就是说
# 备份一整轮失败只有"别的看护恰好去翻日志"时才到人;而 2026-09-24/25 那两次备份断链
# (pg_hba 改 scram、凭据文件缺失)正是靠人肉现读才发现的。现把它接到运维邮件的唯一出口上。
# 调用形态与 deploy/win/ihui-deploy.ps1、scripts/check-credential-health.mjs 同源:
#   · 经 apps/api 的 tsx 入口派生 apps/api/scripts/notify-deploy-failure.ts —— 版式由
#     email-templates.ts 单点决定,**不在本文件自拼 SMTP/Resend**(守门 81 硬拦那一型);
#   · 多行中文正文走 --message-file(**无 BOM** UTF-8):命令行参数还要过一层控制台码页;
#   · **绝不传 --env-file**(tsx v4 会劫持它转发给 node,路径不存在时 node 直接 exit 9);
#   · 收件人不写死在本文件:派发器自己按 apps/api/.env 的 ALERT_EMAIL_TO 解析(§5e);
#   · 去重按**身份**(--alert-id 固定串,不含计数/时间戳/被挡文件名),**没有总量封顶**;
#   · 寄不出去必须留痕:.ihui-agent/state/pg-backup-alert-UNDELIVERED.json + 一行 ERROR,
#     下一次投递成功自动清除。通知自身失败**绝不改备份的退出码**(那是另一件事)。
# 参数只影响上面这段发信,备份/清理/退出码一字未动。
param(
    # 只把"发信"换成派发器的 --dry-run(渲染 + 通道判定,不发网络请求),其余照旧真跑。
    # 刻意不叫 -DryRun:本脚本没有单一写出口(dump 写盘 / 本地轮转删除 / 云侧复制 / 云侧轮转
    # 四处各自写盘),§26 记过"预演只写在一段、别段照样被删"的那一型 —— 一个笼统的开关
    # 会给出"什么都没写"的假承诺。名字把射程写进语义,才不会被误当成本脚本的干跑。
    [switch]$AlertDryRun
)

# param() 必须是脚本首条语句(注释除外),故这行从原位置移到这里,语义与取值一字未改。
$ErrorActionPreference = "Stop"

# 脚本自身崩溃(备份工具缺失 / .env 读不到 / 未预料的终止错误)原先只留一行异常与退出码,
# 同样到人不了。trap 只做"补寄一次告警再按原样失败":不改退出码(仍 1)、不吞原因、不动日志。
trap {
    $why = if ($_) { "$_" } else { '未知异常' }
    # 异常原文可能带出命令行片段 ⇒ 与派发器输出同一把尺子(按行脱敏 + 截断)后再进正文/日志。
    # Get-Command 这一层不是洁癖:告警路径自身成为失败原因,就等于把"看不见"换成"看得很乱"。
    $redact = Get-Command Protect-AlertOutput -ErrorAction SilentlyContinue
    $safe = if ($redact) { Protect-AlertOutput $why } else { $why }
    try {
        Send-FailureAlert -Reason '备份脚本自身异常终止(未跑完本轮)' -Details @($safe)
    } catch {
        Write-Host "[ERROR] 异常告警通道也失败: $($_.Exception.Message)" -ForegroundColor Red
    }
    Write-Host "[ERROR] 备份脚本异常终止: $safe" -ForegroundColor Red
    exit 1
}

$script:AlertSent = $false
# 保留"用绝对路径"的理由:嵌套调用时 MyInvocation 不可靠,所以根绝不能从调用栈里猜 —— 必须
# 是一个算好的绝对路径。改走唯一解析实现 ihui-root-common.ps1 后这一点依然成立:它只认显式传入
# 的 -StartDir($PSScriptRoot,本文件自己的位置),完全不看调用栈,照样解析出绝对根;而盘符字面量
# D:\IHUI-AI 的写死被去掉 —— 同一份仓在开发机(G:)与生产机(D:)落在不同路径,写死会解析出两个根。
. (Join-Path $PSScriptRoot 'ihui-root-common.ps1')
$ProjectRoot = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot
# G-298(2026-09-28)落点解析:DevEnv 族不再把盘符字面当唯一真相 —— 环境变量
# IHUI_DEVENV_ROOT 优先,否则按 $ProjectRoot 所在盘符派生(<drive>:\DevEnv),
# 与 scripts/seal-c-root-stray.mjs 的 devEnvRoot() 同一条纪律(覆盖 + 派生,两档)。
# 本机两档算出的结果与收口前的字面值逐字符相同(D:\DevEnv),行为零漂移;
# 换卷/挪盘时改一处机器级 env 即可,不必再动本脚本与影子副本两处。
$DevEnvRoot = if ($env:IHUI_DEVENV_ROOT) { $env:IHUI_DEVENV_ROOT } else { (Split-Path -Qualifier $ProjectRoot) + '\DevEnv' }
# pg_dump / psql 的落点不再在此写死:真正的候选解析在凭据就绪后执行(见下方「PG 工具定位」块)。
# 2026-10-25 实测:历史落点 $DevEnvRoot\runtimes\pgsql\ **整个目录不存在**(该运行时原来在
# D:\DevEnv\runtimes\pgsql,迁盘后没带过来),写死路径 ⇒ 每轮在 & $pgDump 处必抛
# "is not recognized"、备份目录长期 0 份。此处只登记历史落点,供解析器当第②档候选。
$legacyPgBinDir = Join-Path $DevEnvRoot 'runtimes\pgsql\bin'
$psql = $null
$pgDump = $null
$backupDir = Join-Path $DevEnvRoot 'backups\pg'
$retentionDays = 7
# 云侧(百度网盘同步目录)保留策略:0 = 不轮转、永久保留不删(2026-12-21 机主定规:网盘空间 10T);
# >0 = 云侧按该天数单独轮转。本地不受它影响,仍按 $retentionDays 轮转。
$cloudRetentionDays = 0
# 云备份同步(2026-08-05 加):复制到百度网盘同步盘 = 云同步腿(G-916939 机主拍板 2026-10-07:
# 不再称"异地容灾" —— 副本与源同机同物理盘,出机靠同步客户端,不是靠复制本身)
# 字面默认值保持"首行直赋"形态:pg-backup-cadence-audit.mjs 的 parseCloudDir 对本 runner
# 文本做正则首匹配取该赋值(§5b:配置读被执行的那份)—— 改形态要先改解析器,注释里也
# 不得复刻该形态(首匹配会先命中说明文字,把配置读成假值)。
$cloudDir = "C:\Users\admin\Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily"
# 换机/换用户后默认路径失效时按候选自愈(System/重启后的无 env 运行也能找到真实同步盘):
if (-not (Test-Path -LiteralPath (Split-Path -Parent $cloudDir))) {
    foreach ($cand in @(
        (Join-Path $env:USERPROFILE 'Documents\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily'),
        'D:\BaiduSyncdisk\IHUI-PG-BACKUP\prod-daily'
    )) {
        if ($cand -and (Test-Path -LiteralPath (Split-Path -Parent $cand))) { $cloudDir = $cand; break }
    }
}
# G-298:网盘挂载点换址时的覆盖口(与 DevEnv 同一取向:不设 env 则逐字节维持现状)
if ($env:IHUI_BACKUP_CLOUD_DIR) { $cloudDir = $env:IHUI_BACKUP_CLOUD_DIR }

function Resolve-NodeExe {
    # 本脚本由计划任务 IHUI-PG-BACKUP 以 SYSTEM 身份跑(2026-10-27 复注册实测;历史形态为 nssm 服务,
    # 同为 LocalSystem),而**机器级 PATH 里那串 node 目录是死的**
    # (实测 HKLM\...\Environment\Path 含 `D:\nodejs\`,而该目录不存在;node 真身在用户级 PATH 的
    # `D:\DevEnv\runtimes\node\node.exe`,服务身份读不到 ⇒ 只靠 Get-Command 会在自动轮次里静默落空,
    # 表现为"手动跑用专用角色、服务跑退回应用账号")。候选与 ihui-deploy.ps1:120 / ihui-monitor.ps1:108
    # 同源 —— 那两处也是为同一个坑写了绝对路径兜底。全落空返回 $null,由调用方如实喊出来。
    # 2026-12-21 补:本机生产运行时真身是 <DevEnvRoot>\runtimes\node22-lts\node.exe,旧候选写死 D:\ 且未覆盖
    # 该目录 ⇒ SYSTEM 自动轮次取不到 node,告警发信与 WAL 守护都会静默落空;改为按 $DevEnvRoot 现派生。
    foreach ($p in @(
        (Join-Path $DevEnvRoot 'runtimes\node22-lts\node.exe'),
        (Join-Path $DevEnvRoot 'runtimes\node\node.exe')
    )) {
        if (Test-Path -LiteralPath $p) { return $p }
    }
    $runtimesDir = Join-Path $DevEnvRoot 'runtimes'
    if (Test-Path -LiteralPath $runtimesDir) {
        foreach ($d in @(Get-ChildItem -LiteralPath $runtimesDir -Directory -Filter 'node*' -ErrorAction SilentlyContinue)) {
            $cand = Join-Path $d.FullName 'node.exe'
            if (Test-Path -LiteralPath $cand) { return $cand }
        }
    }
    $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source -and (Test-Path -LiteralPath $cmd.Source)) { return $cmd.Source }
    foreach ($p in @('D:\DevEnv\runtimes\node\node.exe', 'C:\Program Files\nodejs\node.exe')) {
        if (Test-Path -LiteralPath $p) { return $p }
    }
    return $null
}

# ── 运维邮件的唯一出口(不在本文件自拼传输层)───────────────────────────────
$BrandTsxEntry     = Join-Path $ProjectRoot 'apps\api\node_modules\tsx\dist\cli.mjs'
$BrandNotifyScript = Join-Path $ProjectRoot 'apps\api\scripts\notify-deploy-failure.ts'
# admin 账号 ClawBot（微信智联总管收件会话）通知出口：与邮件并行，故障时双通道到人
$ClawbotNotifyScript = Join-Path $ProjectRoot 'scripts\notify-admin-clawbot.mjs'
# §15:临时物一律项目内(.ihui-agent/tmp/ 已被 .gitignore 忽略),不落 C 盘、不落盘根
$BrandNotifyMsgDir = Join-Path $ProjectRoot '.ihui-agent\tmp\pg-backup-notify'
# 未送达留痕(.ihui-agent/state/ 已忽略;2026-10-22 运行态目录自 .workbuddy/ 迁至此,
# 读方 ops-watch-reader 扫的也是新址 —— 写旧路径 = 告警静默丢)。§5e:"失败必须响" ——
# 寄不出去得留下可诊断痕迹,而不是像第三方推送时代那样把"邮件只是兜底、失败可以忍"的旧前提带进新通道。
$AlertUndeliveredFile = Join-Path $ProjectRoot '.ihui-agent\state\pg-backup-alert-UNDELIVERED.json'
# 告警身份:固定串,与"这件事是不是同一件"同义。派发器按它在窗口内去重(默认 4h),
# **不得**把库名数量/时间戳/文件名拼进来 —— 那等于每轮换一次身份、去重结构上永不命中。
$AlertIdentity = 'pg-backup-failure'
$AlertTitle    = '数据库备份失败(ihui-pg-backup)'

function Protect-AlertOutput {
    # 转日志前先脱敏 + 截断。派发器自身不回显密钥,但 node 崩溃时会把 require 到的 .env 片段、
    # 整条命令行甚至堆栈倒进 stderr;含凭据字样的行一律不落运维日志(与 ihui-deploy.ps1 同一条纪律)。
    param($Raw)
    if (-not $Raw) { return '(无输出)' }
    $lines = (($Raw | ForEach-Object { "$_" }) -split "`r?`n") | ForEach-Object {
        if ($_ -match '(?i)(api[_-]?key|token|secret|passw|authorization|bearer)') { '[已脱敏]' } else { $_ }
    }
    $s = ($lines -join ' / ').Trim()
    if ($s.Length -gt 240) { $s = $s.Substring(0, 240) + '…(截断)' }
    return $s
}

function Write-AlertUndeliveredMark {
    # 寄不出去 = 故障从未被人看见。留一份标记(不含正文,只留原因与时刻),供巡检与人查。
    param([string]$Why)
    try {
        $dir = Split-Path -Parent $AlertUndeliveredFile
        if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Force -Path $dir | Out-Null }
        $payload = [ordered]@{
            producer = 'deploy/win/ihui-pg-backup.ps1'
            alertId  = $AlertIdentity
            title    = $AlertTitle
            reason   = (Protect-AlertOutput $Why)
            at       = (Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz')
        }
        # 显式无 BOM UTF-8(与 msgFile 同写法):Set-Content -Encoding utf8 在 Windows PowerShell 5.1
        # 下会写 BOM,读方 JSON.parse 在首字符报 Unexpected token —— 2026-12-25 实测把一份正常的
        # 未送达标记判成"JSON 坏"并整夜重复发信。
        [System.IO.File]::WriteAllText($AlertUndeliveredFile, ($payload | ConvertTo-Json -Depth 4), [System.Text.UTF8Encoding]::new($false))
        Write-Host "[ERROR] 告警未送达,已留痕: $AlertUndeliveredFile" -ForegroundColor Red
    } catch {
        # 连标记都写不了也不能静默 —— 至少在日志里喊出来
        Write-Host "[ERROR] 告警未送达且留痕失败: $($_.Exception.Message)" -ForegroundColor Red
    }
}

function Clear-AlertUndeliveredMark {
    # 下一次投递成功自动清除(与 check-credential-health 的 UNDELIVERED 机制同一套语义)
    if (Test-Path -LiteralPath $AlertUndeliveredFile) {
        Remove-Item -LiteralPath $AlertUndeliveredFile -Force -ErrorAction SilentlyContinue
        Write-Host "[OK] 告警已送达,清除未送达标记 $AlertUndeliveredFile" -ForegroundColor Green
    }
}

# ── 备份加密(AES-256-CBC;2026-12-21 补全:网盘侧不再明文落盘)────────────────────
# 口径:
#   · 钥匙 = 32 字节随机数,存 <DevEnvRoot>\secrets\backup_encryption_key.txt(64 位十六进制)。
#     不进配置小包;另存一份到百度网盘同步目录 密钥\backup_encryption_key.txt(2026-12-21 机主定,
#     换机后可直接从网盘取回);钥匙丢了密文永远解不开,换新钥匙时旧密文仍需旧钥匙。
#   · 文件格式: 魔数 "IHUIBAK1"(8B) + 随机盐(16B) + 随机 IV(16B) + AES-256-CBC 密文(PKCS7 填充)。
#     PBKDF2-HMAC-SHA256 10 万次迭代派生密钥,盐与 IV 每次随机 ⇒ 同一明文每次密文都不同。
#   · 只加密上传网盘的那一份:本机 <DevEnvRoot>\backups\ 里仍留明文档(本机本来就有库和钥匙,恢复更快)。
$backupKeyFile = Join-Path $DevEnvRoot 'secrets\backup_encryption_key.txt'
$BackupCryptoMagic = 'IHUIBAK1'

function Get-BackupCryptoKey {
    # 缺钥匙文件时首次自动生成(只生成一次,之后每次读同一把);读取时绝不回显内容。
    if (-not (Test-Path -LiteralPath $backupKeyFile)) {
        $keyDir = Split-Path -Parent $backupKeyFile
        if (-not (Test-Path -LiteralPath $keyDir)) { New-Item -ItemType Directory -Force -Path $keyDir | Out-Null }
        $raw = New-Object byte[] 32
        $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
        try { $rng.GetBytes($raw) } finally { $rng.Dispose() }
        $hex = -join ($raw | ForEach-Object { $_.ToString('x2') })
        [System.IO.File]::WriteAllText($backupKeyFile, $hex, [System.Text.Encoding]::ASCII)
        Write-Host "[WARN] 首次生成备份加密密钥: $backupKeyFile" -ForegroundColor Yellow
        Write-Host "       请立刻把这份密钥另存一份(手机备忘录/纸上/网盘 密钥 目录)—— 钥匙丢了密文永远解不开" -ForegroundColor Yellow
    }
    $hexKey = ([System.IO.File]::ReadAllText($backupKeyFile)).Trim()
    if ($hexKey -notmatch '^[0-9a-fA-F]{64}$') { throw "备份加密密钥格式不对(应为 64 位十六进制): $backupKeyFile" }
    $key = New-Object byte[] 32
    for ($i = 0; $i -lt 32; $i++) { $key[$i] = [Convert]::ToByte($hexKey.Substring($i * 2, 2), 16) }
    return ,$key
}

function Invoke-BackupCipher {
    # 流式 AES-256-CBC 加/解密(1 MiB 缓冲,650MB 的 dump 也不吃内存)。
    # 用法: Invoke-BackupCipher -Mode Encrypt -InFile a.dump -OutFile a.dump.enc
    #       Invoke-BackupCipher -Mode Decrypt -InFile a.dump.enc -OutFile a.dump
    param(
        [Parameter(Mandatory = $true)][ValidateSet('Encrypt', 'Decrypt')][string]$Mode,
        [Parameter(Mandatory = $true)][string]$InFile,
        [Parameter(Mandatory = $true)][string]$OutFile
    )
    $key = Get-BackupCryptoKey
    $magic = [System.Text.Encoding]::ASCII.GetBytes($BackupCryptoMagic)
    $saltLen = 16; $ivLen = 16; $headerLen = $magic.Length + $saltLen + $ivLen
    $aes = [System.Security.Cryptography.Aes]::Create()
    $in = $null; $out = $null; $cs = $null
    try {
        $aes.KeySize = 256
        $aes.Mode = [System.Security.Cryptography.CipherMode]::CBC
        $aes.Padding = [System.Security.Cryptography.PaddingMode]::PKCS7
        if ($Mode -eq 'Encrypt') {
            $salt = New-Object byte[] $saltLen
            $iv = New-Object byte[] $ivLen
            $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
            try { $rng.GetBytes($salt); $rng.GetBytes($iv) } finally { $rng.Dispose() }
            $in = [System.IO.File]::OpenRead($InFile)
            $out = [System.IO.File]::Create($OutFile)
            $out.Write($magic, 0, $magic.Length); $out.Write($salt, 0, $saltLen); $out.Write($iv, 0, $ivLen)
            $kdf = [System.Security.Cryptography.Rfc2898DeriveBytes]::new($key, $salt, 100000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
            $aes.Key = $kdf.GetBytes(32); $aes.IV = $iv
            $cs = [System.Security.Cryptography.CryptoStream]::new($out, $aes.CreateEncryptor(), [System.Security.Cryptography.CryptoStreamMode]::Write)
            $in.CopyTo($cs, 1048576)
            $cs.FlushFinalBlock()
        } else {
            $in = [System.IO.File]::OpenRead($InFile)
            $head = New-Object byte[] $headerLen
            $got = $in.Read($head, 0, $headerLen)
            if ($got -ne $headerLen) { throw "密文头不完整(文件损坏或不是本工具产物): $InFile" }
            for ($i = 0; $i -lt $magic.Length; $i++) { if ($head[$i] -ne $magic[$i]) { throw "密文魔数不符(不是本工具的密文): $InFile" } }
            $salt = New-Object byte[] $saltLen; $iv = New-Object byte[] $ivLen
            [Array]::Copy($head, $magic.Length, $salt, 0, $saltLen)
            [Array]::Copy($head, $magic.Length + $saltLen, $iv, 0, $ivLen)
            $kdf = [System.Security.Cryptography.Rfc2898DeriveBytes]::new($key, $salt, 100000, [System.Security.Cryptography.HashAlgorithmName]::SHA256)
            $aes.Key = $kdf.GetBytes(32); $aes.IV = $iv
            $out = [System.IO.File]::Create($OutFile)
            $cs = [System.Security.Cryptography.CryptoStream]::new($in, $aes.CreateDecryptor(), [System.Security.Cryptography.CryptoStreamMode]::Read)
            $cs.CopyTo($out, 1048576)
        }
        return $true
    } finally {
        if ($cs) { $cs.Dispose() }
        if ($out) { $out.Dispose() }
        if ($in) { $in.Dispose() }
        if ($aes) { $aes.Dispose() }
    }
}

function Get-IhuiFileSha256Hex {
    # 用 .NET 直接算 SHA-256,不依赖 Get-FileHash 的模块自动加载(PS5.1 在继承 PowerShell 7
    # 的 PSModulePath 时会认不出该 cmdlet;计划任务环境虽干净,但脚本不该押在这上面)。
    param([Parameter(Mandatory = $true)][string]$Path)
    $sha = [System.Security.Cryptography.SHA256]::Create()
    $fs = [System.IO.File]::OpenRead($Path)
    try {
        return ([BitConverter]::ToString($sha.ComputeHash($fs)) -replace '-', '')
    } finally {
        $fs.Dispose()
        $sha.Dispose()
    }
}

function Invoke-BrandAlertMail {
    # 一次派发。返回 $true = 已送达(--strict 下 exit 0)。-Plain = 同一通道不套品牌模板。
    param([string]$Subject, [string]$BodyText, [switch]$Plain)
    $channel = if ($Plain) { '降级纯文本' } else { '品牌模板' }
    $node = Resolve-NodeExe
    # 兜底全落空必须**喊出来**,严禁 `if (Get-Command …) { … }` 无 else 静默降级(§5e / §26 同条禁令)
    if (-not $node) { Write-Host "[ERROR] $channel 通道不可用:node.exe 未找到(PATH 与绝对路径兜底均落空)" -ForegroundColor Red; return $false }
    foreach ($need in @($BrandTsxEntry, $BrandNotifyScript)) {
        if (-not (Test-Path -LiteralPath $need)) { Write-Host "[ERROR] $channel 通道不可用:出口文件不在 $need" -ForegroundColor Red; return $false }
    }
    $msgFile = $null
    try {
        if (-not (Test-Path -LiteralPath $BrandNotifyMsgDir)) { New-Item -ItemType Directory -Force -Path $BrandNotifyMsgDir | Out-Null }
        $text = if ($Plain) { "[降级纯文本]`n$BodyText" } else { $BodyText }
        $msgFile = Join-Path $BrandNotifyMsgDir "$((Get-Date).ToString('yyyyMMdd-HHmmss-fff')).txt"
        # 必须显式无 BOM:写入方不得依赖读取方擦屁股(BOM 会排在正文第一个字符前)
        [System.IO.File]::WriteAllText($msgFile, $text, [System.Text.UTF8Encoding]::new($false))
        $argv = @($BrandTsxEntry, $BrandNotifyScript,
            '--title', $Subject, '--severity', 'critical',
            '--source', 'ihui-pg-backup', '--alert-id', $AlertIdentity,
            '--message-file', $msgFile, '--strict')
        if ($Plain) { $argv += '--plain' }
        if ($AlertDryRun) { $argv += '--dry-run' }
        # 刻意不带 --to:收件人由派发器按 apps/api/.env 的 ALERT_EMAIL_TO 解析(§5e 单一控制点)。
        # 临时把 EAP 降为 Continue:本文件由服务与人工两种上下文跑,5.1 形态的解释器下
        # "Stop + 原生命令写 stderr"会把按退出码判定变成按异常判定(与 ihui-deploy.ps1 同一处理)。
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $out = & $node @argv 2>&1
            $code = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prevEap
        }
        if ($code -eq 0) { return $true }
        Write-Host "[ERROR] $channel 通道未送达(exit=$code): $(Protect-AlertOutput $out)" -ForegroundColor Red
        return $false
    } catch {
        Write-Host "[ERROR] $channel 通道调用异常: $(Protect-AlertOutput $_.Exception.Message)" -ForegroundColor Red
        return $false
    } finally {
        if ($msgFile) { Remove-Item -LiteralPath $msgFile -Force -ErrorAction SilentlyContinue }
    }
}

function Invoke-ClawbotAlert {
    # 第二条到人通道：把同一条告警推到 admin 账号的 ClawBot（微信智联总管收件会话）。
    # 解析目标/签短期内部票/调本机 API 全部收在 scripts\notify-admin-clawbot.mjs，
    # 本文件不碰 HTTP/密钥；失败只返回 $false 并写日志，绝不改备份退出码。
    param([string]$Subject, [string]$BodyText)
    $node = Resolve-NodeExe
    if (-not $node) { Write-Host "[ERROR] ClawBot 通道不可用:node.exe 未找到" -ForegroundColor Red; return $false }
    if (-not (Test-Path -LiteralPath $ClawbotNotifyScript)) {
        Write-Host "[ERROR] ClawBot 通道不可用:出口文件不在 $ClawbotNotifyScript" -ForegroundColor Red
        return $false
    }
    $msgFile = $null
    try {
        if (-not (Test-Path -LiteralPath $BrandNotifyMsgDir)) { New-Item -ItemType Directory -Force -Path $BrandNotifyMsgDir | Out-Null }
        $msgFile = Join-Path $BrandNotifyMsgDir "$((Get-Date).ToString('yyyyMMdd-HHmmss-fff'))-clawbot.txt"
        [System.IO.File]::WriteAllText($msgFile, $BodyText, [System.Text.UTF8Encoding]::new($false))
        $argv = @($ClawbotNotifyScript, '--title', $Subject, '--message-file', $msgFile,
            '--alert-id', $AlertIdentity, '--dedupe-hours', '4')
        if ($AlertDryRun) { $argv += '--dry-run' }
        $prevEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $out = & $node @argv 2>&1
            $code = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $prevEap
        }
        if ($code -eq 0) { Write-Host "[ALERT] ClawBot 通道: $(Protect-AlertOutput $out)" -ForegroundColor Yellow; return $true }
        Write-Host "[ERROR] ClawBot 通道未送达(exit=$code): $(Protect-AlertOutput $out)" -ForegroundColor Red
        return $false
    } catch {
        Write-Host "[ERROR] ClawBot 通道调用异常: $(Protect-AlertOutput $_.Exception.Message)" -ForegroundColor Red
        return $false
    } finally {
        if ($msgFile) { Remove-Item -LiteralPath $msgFile -Force -ErrorAction SilentlyContinue }
    }
}

function Send-FailureAlert {
    # 失败到人的唯一入口:一次备份失败只寄一条(把逐库失败清单并进正文),邮件与 admin ClawBot
    # 两条通道都失败才留痕。
    # 本入口**从不改退出码、从不抛**,通知失败绝不让备份链的失败原因被盖掉。
    param([string]$Reason, [string[]]$Details = @())
    if ($script:AlertSent) { Write-Host "[ALERT] 本轮已就一次失败寄过告警,跳过重复发送"; return }
    $script:AlertSent = $true
    $lines = @()
    # 报"实际被执行的那一份":生产跑的是 deploy/prod-bundle/pg-backup.ps1(被 gitignore 的影子副本),
    # 写死入库源路径会让人去改一份根本不执行的文件。
    $lines += "来源: $PSCommandPath(计划任务 IHUI-PG-BACKUP)"
    $lines += "时刻: $((Get-Date).ToString('yyyy-MM-dd HH:mm:ss zzz'))"
    $lines += "结论: $Reason"
    if ($Details -and $Details.Count -gt 0) {
        $lines += '明细:'
        foreach ($d in $Details) { $lines += "  - $d" }
    }
    # 日志落点不写死盘符(2026-10-27 实测:本机 DevEnv 根 = 仓根所在盘派生位,D:\ 字面量是旧机残留)
    $lines += "下一步: 看日志 $DevEnvRoot\logs\pg-backup-scheduler.log;审计节拍跑 node scripts/pg-backup-cadence-audit.mjs"
    $body = $lines -join "`n"
    $mailSent = $false
    $clawSent = $false
    if (Invoke-BrandAlertMail -Subject $AlertTitle -BodyText $body) {
        if ($AlertDryRun) {
            Write-Host "[ALERT] 预演:品牌模板通道判定通过,**未发信**(dry-run 不写清、不查去重状态)" -ForegroundColor Yellow
        } else {
            Write-Host "[ALERT] 备份失败告警已寄出(品牌模板)" -ForegroundColor Yellow
            Clear-AlertUndeliveredMark
        }
        $mailSent = $true
    } else {
        Write-Host "[ALERT] 品牌模板通道失败,转 --plain 降级重试" -ForegroundColor Yellow
        if (Invoke-BrandAlertMail -Subject $AlertTitle -BodyText $body -Plain) {
            if ($AlertDryRun) {
                Write-Host "[ALERT] 预演:降级纯文本通道判定通过,**未发信**" -ForegroundColor Yellow
            } else {
                Write-Host "[ALERT] 备份失败告警已寄出(降级纯文本)" -ForegroundColor Yellow
                Clear-AlertUndeliveredMark
            }
            $mailSent = $true
        }
    }
    $clawSent = Invoke-ClawbotAlert -Subject $AlertTitle -BodyText $body
    if ($clawSent -and -not $mailSent -and -not $AlertDryRun) { Clear-AlertUndeliveredMark }
    if (-not $mailSent -and -not $clawSent) {
        Write-Host "[ERROR] 备份失败告警未送达:邮件与 admin ClawBot 两条通道均失败 —— 本轮既有备份失败、又没人会被动知晓" -ForegroundColor Red
        Write-AlertUndeliveredMark -Why "邮件与 admin ClawBot 两条通道均未送达(见上方 [ERROR])"
    } elseif (-not $mailSent -and $clawSent) {
        Write-Host "[ALERT] 备份失败告警已通过 admin ClawBot 送达(邮件通道失败)" -ForegroundColor Yellow
    } elseif ($mailSent -and -not $clawSent) {
        Write-Host "[WARN] admin ClawBot 通道失败,但邮件通道已送达" -ForegroundColor Yellow
    } else {
        Write-Host "[ALERT] 备份失败告警已通过邮件与 admin ClawBot 双通道处理" -ForegroundColor Yellow
    }
}

# 读取数据库配置。`.env` 由 .gitignore 忽略、不入仓也不进聊天记录;本脚本本来就为拿库名/端口读它,
# 现在顺带取应用账号(仅作为下方"过渡档"凭据来源,不复制口令到任何新文件)。
$dbUserFromDotEnv = $null
$dbPwFromDotEnv = $null
# 2026-11-30 实测坑:.env 是 UTF-8 且含中文注释,而 PS5.1 的 Get-Content 默认按 ANSI(GBK) 解码 ——
# GBK 双字节会把中文注释行**结尾的换行符当尾字节吞掉**,下一行 DB_USER 被并进注释行,
# ^DB_USER 永不匹配 ⇒ 探测用空用户名连库,整条备份链在中文 Windows 上恒失败。必须显式 UTF8。
Get-Content "$ProjectRoot\.env" -Encoding UTF8 | ForEach-Object {
    if ($_ -match "^DB_NAME=(.+)$") { $dbName = $matches[1] }
    if ($_ -match "^DB_PORT=(.+)$") { $dbPort = $matches[1] }
    if ($_ -match "^DB_USER=(.+)$") { $dbUserFromDotEnv = $matches[1].Trim() }
    if ($_ -match "^DB_PASSWORD=(.+)$") { $dbPwFromDotEnv = $matches[1].Trim() }
}
if (-not $dbName) { $dbName = "ihui" }
if (-not $dbPort) { $dbPort = "8810" }
# ── 凭据:备份专用角色,不再用 postgres 登录(2026-09-25 改)────────────────
# 背景实测:pg_hba.conf 在 09-24 04:47 收紧为 local/host 一律 scram-sha-256,而本脚本原先
# 用 `postgres` + 显式空口令(旧注释写着"pg_hba 本地 trust 免密",该前提已不存在)⇒ 备份链
# 自 04:39 那份之后就再没成功过,还因调用方的 `&` 结构缺陷一直被打成"备份完成"。
# 口径:口令**不入仓、不入聊天记录**,落点走 §5d 的权威目录(一行裸口令);解析盘符的唯一实现
# 是 `scripts/lib/key-dir.mjs`,这里经 `scripts/secret-path.mjs` 取路径,脚本内**不抄第二份候选**。
# 子目录名选 ASCII(`db-backup`):**不是**因为本机中文会坏 —— 实测该 .ps1 保持无 BOM UTF-8 时,
# 中文常量经本服务实际使用的解释器(`C:\Windows\System32\WindowsPowerShell\v1.0\powershell.exe`,
# 在这个 Windows 11 26200 上产品版本已是 7.6.2)传给 node 后**逐字节无损**(hex 比对一致)。
# 选 ASCII 只是让"解释器版本 / 控制台代码页"这类未证的差异**不可能**影响一条功能参数;
# 中文留在 Write-Host 与注释里无妨 —— 输出面确实会因 GBK 控制台代码页而花屏(实测),但那不影响判据。
# 完整性依据(不是猜的):应用角色 ihui 带 BYPASSRLS,其 dump 与超管 dump 的 TOC 同为
# TABLE DATA 716 条(对象 5226 vs 5221)⇒ 非超管不会少行;新角色照此只授 BYPASSRLS + 读权限。
# 凭据优先级(高→低):
#   ① 服务环境块 IHUI_DB_BACKUP_USER / IHUI_DB_BACKUP_PASSWORD
#   ② §5d 权威目录里的专用角色口令文件(<密钥根>/db-backup/ihui-backup.txt)
#   ③ 兜底:.env 里的应用账号(过渡档 —— 见下面注释为什么允许它)
# ③ 的存在是因为 ② 需要一次超管会话才能建角色,而**备份不能因为这一步没人做就一直断**。
# 实测依据:应用角色 ihui 带 BYPASSRLS,它的 dump 与超管 dump 的 TOC 同为 TABLE DATA 716 条
# ⇒ 用它导出不缺行;它同时也是 API 服务在用的账号,所以 ③ **不新增任何凭据副本**,
# 只是复用磁盘上已有的一份。代价是备份权限偏大(该角色可写),故每轮都在日志里显式警告。
# 想升到终态:跑 deploy\win\ihui-pg-backup-role.sql 建 beifen(只读+BYPASSRLS),
# 把口令写成一行裸文本放进 ② 的路径 —— 这一步由持有超管口令的人自己做,不要把口令交给会话/日志。
$dbUser = $env:IHUI_DB_BACKUP_USER
$dbPw = $env:IHUI_DB_BACKUP_PASSWORD
if (-not $dbPw) {
    $credFile = $null
    # ⚠ 实测坑(2026-09-25,修完角色后仍然退回应用账号才发现的):node 的 stdout 是 UTF-8,
    # 而控制台默认按 GBK 码页解码 ⇒ 带中文的路径(密钥/db-backup/…)会变成乱码字符串,
    # Test-Path 判"不存在" ⇒ 静默退回兜底账号,表面上看像"口令文件没建"。
    # 早上量过"中文当 argv 传出去逐字节无损",那是**入参方向**;出参方向要显式设码页才算数。
    $prevOutEnc = [Console]::OutputEncoding
    try {
        [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
        $nodeExe = Resolve-NodeExe
        if ($nodeExe) {
            try {
                $probe = & $nodeExe (Join-Path $ProjectRoot 'scripts\secret-path.mjs') 'db-backup' 'ihui-backup.txt' 2>&1
                if ($LASTEXITCODE -eq 0 -and $probe) { $credFile = ($probe | Select-Object -First 1).Trim() }
            } catch {
                Write-Host "[WARN] 凭据路径探测异常(跳过专用角色档): $($_.Exception.Message)" -ForegroundColor Yellow
            }
        } else {
            Write-Host "[WARN] 找不到 node.exe(PATH 与绝对路径兜底均落空),无法取专用角色凭据" -ForegroundColor Yellow
        }
    } finally {
        [Console]::OutputEncoding = $prevOutEnc
    }
    if ($credFile -and -not (Test-Path -LiteralPath $credFile)) {
        # 拿到了路径却读不到,和"没有口令文件"是两回事 —— 不分开会让人以为文件没建
        Write-Host "[WARN] 探测到凭据路径但读不到文件(路径解码或权限问题): $credFile" -ForegroundColor Yellow
        $credFile = $null
    }
    if ($credFile -and (Test-Path -LiteralPath $credFile)) {
        $dbPw = (Get-Content -LiteralPath $credFile -TotalCount 1).Trim()
        if (-not $dbUser) { $dbUser = 'beifen' }
        if (-not $dbPw) {
            Write-Host "[ERROR] 凭据文件为空: $credFile" -ForegroundColor Red
            Send-FailureAlert -Reason '凭据文件为空,本轮未跑任何导出' -Details @(
                "落点: $credFile",
                '处置: 按 deploy/win/ihui-pg-backup-role.sql 重建只读备份角色并写回口令文件'
            )
            exit 1
        }
    } elseif ($dbPwFromDotEnv) {
        if (-not $dbUser) { $dbUser = $dbUserFromDotEnv }
        $dbPw = $dbPwFromDotEnv
        Write-Host "[WARN] 用 .env 的应用账号『$dbUser』跑备份(过渡档,非终态):未找到 $credFile 之类的专用角色凭据" -ForegroundColor Yellow
        Write-Host "       升终态:deploy\win\ihui-pg-backup-role.sql(需一次超管会话,由口令持有人本机执行)" -ForegroundColor Yellow
    } else {
        Write-Host "[ERROR] 取不到任何备份凭据:环境变量未设、专用角色口令文件不存在、.env 里也没有 DB_PASSWORD" -ForegroundColor Red
        Write-Host "        三条出路:①设 IHUI_DB_BACKUP_USER / IHUI_DB_BACKUP_PASSWORD;②跑角色 SQL 后写口令文件;" -ForegroundColor Yellow
        Write-Host "        ③确认 $ProjectRoot\.env 里 DB_PASSWORD 有值" -ForegroundColor Yellow
        Send-FailureAlert -Reason '取不到任何备份凭据,本轮未跑任何导出' -Details @(
            '环境变量 IHUI_DB_BACKUP_USER / IHUI_DB_BACKUP_PASSWORD 未设',
            '§5d 权威目录下的专用角色口令文件不存在(或被码页读成乱码而判为不存在)',
            ".env 里也没有 DB_PASSWORD —— 三条出路见日志本行上方"
        )
        exit 1
    }
}
$env:PGPASSWORD = $dbPw

# ── PG 工具定位(2026-10-25 立,治"备份链静默零产物")────────────────────────────
# 实测现场(现读,不是假想):G:\DevEnv\runtimes\pgsql\ 整个目录不存在 ⇒ 旧写法写死的
# `$DevEnvRoot\runtimes\pgsql\bin\pg_dump.exe` 每轮必抛 "The term … is not recognized",
# 被上方 trap 接住 exit 1,而 G:\DevEnv\backups\pg 长期 0 份。本机真正的 PG 二进制在
# $env:ProgramFiles\PostgreSQL\18\bin(与运行中的 postgresql-x64-18 服务配对,psql/pg_dump 18.6)。
# 候选序(高→低),只认磁盘上真有 pg_dump.exe 的那一个:
#   ① $env:ProgramFiles\PostgreSQL\<版本>\bin(按版本降序;17/18 并存取 18)
#   ② $env:IHUI_PG_BIN_DIR           显式覆盖(换机/换盘只改机器级 env,不再改脚本与影子副本)
#   ③ 运行中 PostgreSQL 服务 ImagePath 反查 …\bin\pg_ctl.exe(与服务器版本天然配对,最不易错)
#   ④ $DevEnvRoot\runtimes\pgsql\bin 历史落点(向后兼容:该目录若回来,行为回到旧样)
#   ⑤ PATH 上的 pg_dump.exe
# 2026-10-27 改序(① 与 ④ 对调;原序是 env→历史落点→服务→发行版→PATH),立因不是洁癖:
#   换机后这两档会**同路径重现**而不是二选一 —— 仓根回到 G:,于是 $DevEnvRoot = G:\DevEnv,
#   而旧机那套运行时也正落在 G:\DevEnv\runtimes\pgsql。旧序下只要有人把旧客户端目录搬回来,
#   历史落点就排在发行版之前被选中;pg_dump 主版本低于服务器(18.6)时 dump 必失败,
#   而它的报错形态与"口令/权限错"同形 ⇒ 排障方向被带偏。发行版探测 = 现读机器事实,排第一;
#   env 覆盖留在第二档:既不夺人的显式指定权,也不再让一个"路径碰巧存在"压过机器现状。
# 全落空 ⇒ **exit 2「未判定」**(§0.3),不再是 exit 1 的"备份失败":取不到工具链 = 本轮判不了,
#   不等于判出"备份坏了"。两者在日志/告警里必须形态不同,否则接手的人会先去查库而不是查工具链。
function Resolve-PgBinCandidateDirs {
    $dirs = New-Object System.Collections.Generic.List[string]
    # ① 发行版安装位。不写 C 盘字面量(§26 同一条纪律;check-c-drive-paths 也扫 .ps1),根从环境变量派生
    # ⚠ 必须先 Test-Path 再 Join-Path:ProgramFiles 指向一个不存在的驱动器时 Join-Path 会抛
    # "Cannot find drive",而本文件 EAP=Stop ⇒ 它会被顶部 trap 接成"脚本自身异常 exit 1",
    # 形态与"pg_dump 失败"同形。候选档取不到只该**跳过这一档**(2026-10-27 负控实测)。
    $pfRoot = if ($env:ProgramFiles -and (Test-Path -LiteralPath $env:ProgramFiles)) { Join-Path $env:ProgramFiles 'PostgreSQL' } else { $null }
    if ($pfRoot -and (Test-Path -LiteralPath $pfRoot)) {
        $installs = @(Get-ChildItem -LiteralPath $pfRoot -Directory -ErrorAction SilentlyContinue |
            Sort-Object { [int]($_.Name -replace '\D', '') } -Descending)
        foreach ($d in $installs) { $dirs.Add((Join-Path $d.FullName 'bin')) }
    }
    # ② 显式覆盖
    if ($env:IHUI_PG_BIN_DIR) { $dirs.Add($env:IHUI_PG_BIN_DIR) }
    # ③ 运行中服务反查(与服务器版本天然配对)
    try {
        $svcs = @(Get-CimInstance Win32_Service -ErrorAction SilentlyContinue |
            Where-Object { $_.PathName -and $_.PathName -match '(?i)postgres' -and $_.State -eq 'Running' } |
            Sort-Object Name -Descending)
        foreach ($s in $svcs) {
            $m = [regex]::Match($s.PathName, '^"?([^"]+?)[\\/]bin[\\/]pg_ctl\.exe', 'IgnoreCase')
            if ($m.Success) { $dirs.Add((Join-Path $m.Groups[1].Value 'bin')) }
        }
    } catch {
        Write-Host "[WARN] 从服务反查 PG bin 失败(跳过该候选): $($_.Exception.Message)" -ForegroundColor Yellow
    }
    # ④ 历史落点(旧机运行时;排在发行版与服务反查之后,见上方改序说明)
    if ($legacyPgBinDir) { $dirs.Add($legacyPgBinDir) }
    # ⑤ PATH
    $cmd = Get-Command pg_dump.exe -ErrorAction SilentlyContinue
    if ($cmd -and $cmd.Source) { $dirs.Add((Split-Path -Parent $cmd.Source)) }
    return @($dirs | Where-Object { $_ } | Select-Object -Unique)
}

function Test-BackupRotationAllowed {
    param([int]$ExportOkCount, [int]$FailureCount)
    # 有成功导出且失败数为 0 才允许删过期旧档;任一失败或零导出都保留。
    return (($ExportOkCount -gt 0) -and ($FailureCount -eq 0))
}

$exportOkCount = 0
$pgBinDir = $null
$pgCandidates = @(Resolve-PgBinCandidateDirs)
foreach ($d in $pgCandidates) {
    if (Test-Path -LiteralPath (Join-Path $d 'pg_dump.exe')) { $pgBinDir = $d; break }
}
if (-not $pgBinDir) {
    $tried = if ($pgCandidates.Count -gt 0) { $pgCandidates -join ' | ' } else { '(无候选)' }
    Write-Host '[UNDETERMINED] 找不到 pg_dump.exe:本轮未判定(不是「备份失败」,是工具链取不到)' -ForegroundColor Red
    Write-Host "        已尝试: $tried" -ForegroundColor Yellow
    Write-Host "        出路:①设 IHUI_PG_BIN_DIR=<含 pg_dump.exe 的 bin 目录>;②安装 PostgreSQL client(需机主同意)" -ForegroundColor Yellow
    Send-FailureAlert -Reason '未判定:找不到 pg_dump.exe,本轮未跑任何导出(备份链断在备份工具缺失)' -Details @(
        "已尝试目录: $tried",
        '定性:不是口令/权限/库未就绪,也不是 pg_dump 判出的失败 —— 是本轮判不了(§0.3),退出码 2 与备份失败(1)不同形',
        '本机 PG 发行版可经 Win32_Service 的 postgresql-* 服务 ImagePath 反查其 bin 目录',
        '出路:①设 IHUI_PG_BIN_DIR;②安装 PostgreSQL client(需机主同意)'
    )
    exit 2
}
$pgDump = Join-Path $pgBinDir 'pg_dump.exe'
$psql = Join-Path $pgBinDir 'psql.exe'
$pgDumpVersion = ''
$prevPgEap = $ErrorActionPreference
try {
    $ErrorActionPreference = 'Continue'
    $pgDumpVersion = ((& $pgDump --version 2>&1 | Out-String).Trim())
} catch {
    $pgDumpVersion = "(版本探测失败: $($_.Exception.Message))"
} finally {
    $ErrorActionPreference = $prevPgEap
}
Write-Host "[INFO] PG 工具: $pgDumpVersion @ $pgBinDir" -ForegroundColor Gray
if (-not (Test-Path -LiteralPath $psql)) {
    # 就绪门与逐库复核都要 psql;缺它不会让导出失败,但必须让人知道这两层被测面变薄了
    Write-Host "[WARN] 同目录缺 psql.exe:$psql ⇒ 就绪门与逐库复核将跳过(导出本身不依赖 psql)" -ForegroundColor Yellow
}

if (-not (Test-Path $backupDir)) { New-Item -ItemType Directory -Force -Path $backupDir | Out-Null }

# ── 备份清单:这一行承载"哪些库必须被备份"的决定 ────────────────────────────
# 2026-12-21 现读:本机 PG 集群只剩主库 ihui(DB_NAME 从 .env 读);
# keycloak 已不在该集群,旧清单继续挂它会让监控/巡检每天误报"无备份文件",
# 因此只保留实际存在的主库。新增库必须同批更新本清单与 alert-check-service 的 BACKUP_TARGETS。
$backupDatabases = @($dbName) | Select-Object -Unique

# 备份文件的统一识别式:本地与云盘两侧共用一份,防止"清理逻辑匹配不到自己产出的文件"
# (2026-09-28 实测后果:旧写法写死 -Filter "ihui_dev_*.dump",而目录里躺着 dash 命名的
#  `ihui-dev-20260924-073532.dump` 与两份 `.sql.gz` ⇒ 161,263,150 B 永久清不掉,
#  云盘目录更是**零清理代码**,以 36.7 GiB/年 累积)。
# 刻意只认 ihui/keycloak 前缀 + 这两种扩展名:同目录里的 pg_hba.conf.pre-admin-* 与 backup.log
# 是改配置前的现场存档,不属于备份轮转对象,不得被清理顺手带走。
function Get-BackupArtifacts([string]$dir) {
    if (-not (Test-Path -LiteralPath $dir)) { return @() }
    @(Get-ChildItem -LiteralPath $dir -File | Where-Object { $_.Name -match '^(ihui|keycloak)[-_].*\.(dump|sql\.gz)$' })
}

$stamp = Get-Date -Format "yyyyMMdd_HHmmss"
$failures = @()

# ── PG 就绪门(2026-10-01 实测开机竞态,不是假想)────────────────────────────
# 时间线(当日现读):OS 09:08:22 启动 → postmaster 09:08:26 可用(pg_postmaster_start_time())
# → 调度器 09:08:27 就派生 pg_dump ⇒ ihui_dev 与 keycloak 双双 exit=1,错误形态是
# `FATAL: the database system is starting up`;09-30 13:40 那一轮同型,只是更早一步(8810 拒连)。
# 同一窗口里"备份失败"的告警也寄不出去(DNS 首服务器是 link-local fe80::1、路由尚未就绪),
# 于是一台机器重启 = 当晚 03:00 的档没了 + 唯一的补偿档必败 + 补偿失败的通报必哑。
# 口令链**不是**这一型的原因:当日 13:52 用同一套 beifen 凭据手跑 pg_dump rc=0 / 132,843,313 B。
# 调度器 14:16 起的 30 分钟重试只治"等到下一轮",不治"本轮必败且必发一条假故障告警"。
# 本门的价值在两处:① 不拿"库还没起来"去冒充"口令/权限坏了";② 未就绪时**不跑任何导出**,
# 因此日志里出现的失败原因与 pg_dump 的退出码不再同形(旧形态只有一句 exit=1)。
# 2026-10-13 加固:探测从 pg_isready(120s 预算 5s 轮询)换成 psql `SELECT 1` 退避重试 ——
# 连接方式与下方 pg_dump 完全一致(localhost/$dbPort/$dbUser,PGPASSWORD 已在上方就位,
# 不新造任何连接参数);开机窗口里单次探测不会卡死的语义由 `$env:PGCONNECT_TIMEOUT='5'` 保证 ——
# ⚠ 2026-10-13 加固时用的 `--connect-timeout=5` 是 psql 14–17 的命令行开关,但本机 psql 已升到
# 18.6,该开关在 18 被移除 ⇒ 探测每次都 `illegal option -- connect-timeout=5` 而 exit=1、就绪门恒判
# "未就绪"、备份自 2026-10-13 03:00 那一轮起彻底中断。改用 libpq 环境变量 PGCONNECT_TIMEOUT 等价替代
# (psql 全版本读取,语义一致)。见下方 $env:PGCONNECT_TIMEOUT 赋值与探测调用处。
# 失败后按 15s/30s/60s/120s/120s 退避重试(日志记"第 n/5 次",纯等待 345s ≈ 6 分钟窗口),
# 全部失败才走失败路径(沿用 Send-FailureAlert + exit 1)。
$readyWaitSteps = @(15, 30, 60, 120, 120)
if (-not (Test-Path -LiteralPath $psql)) {
    # 尺子缺件 ≠ 库没起来。这里刻意 fail-open 继续导出(不比今天差),但必须大声说出跳过了什么 ——
    # 静默跳过会让下一个人以为门一直在生效。
    Write-Host "[WARN] 就绪门跳过:$psql 不在位(本轮未做 psql 探测,直接尝试导出)" -ForegroundColor Yellow
} else {
    $readyStart = Get-Date
    $readyOk = $false
    $readyLastCode = $null
    $readyLastOut = ''
    $readyAttempts = 0
    $readyAuthFailed = $false   # 认证/授权被拒 ≠ 库还没起来:前者不该退避重试
    # psql 18 已移除 `--connect-timeout` 开关 ⇒ 改用 libpq 环境变量等价替代(见上方注释)。
    $env:PGCONNECT_TIMEOUT = '5'
    while ($true) {
        $readyAttempts++
        # 原生程序的 stderr 在 EAP=Stop 下会被升成终止错误(本文件 176-182 行已有同一处置惯例),
        # 那会把"库还在恢复"伪装成"脚本自身出错"——正是本门要消灭的同形。
        $prevReadyEap = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $readyLastOut = (& $psql -w -h localhost -p $dbPort -U $dbUser -d $dbName -t -A -c "SELECT 1;" 2>&1 | Out-String).Trim()
            $readyLastCode = $LASTEXITCODE
        } catch {
            $readyLastOut = "psql 探测派生异常: $($_.Exception.Message)"
            $readyLastCode = -1
        } finally {
            $ErrorActionPreference = $prevReadyEap
        }
        if ($readyLastCode -eq 0) { $readyOk = $true; break }
        # 2026-11-30 补:中文码页下 psql 的 FATAL 是"用户 xxx Password 认证失败"/"角色 xxx 不存在",
        # 英文正则永不匹配 ⇒ 认证失败被误判成"库没起来",退避 6 分钟且跳过应用账号回退(本机实测)。
        if ($readyLastOut -match '(?i)(password authentication failed|authentication failed|role .+ does not exist|no pg_hba\.conf entry|认证失败|验证失败|角色.+不存在|没有该用户)') {
            # 2026-10-25 实测:密钥目录里的 beifen 口令是旧集群孤儿(PG18 里 pg_roles 查无此角色),
            # 而本门按"库还在启动"退避了 6 分钟、6 次全是同一个 FATAL,告警还把人指向"查 PG 状态"。
            # 确定的失败必须当场说准原因,不拿重试盖住(§0.10 失效方向 = 多要一次定向说明)。
            $readyAuthFailed = $true
            break
        }
        $retryNo = $readyAttempts   # 本轮失败对应第几次重试(1..5)
        if ($retryNo -gt $readyWaitSteps.Count) { break }
        $waitSec = $readyWaitSteps[$retryNo - 1]
        Write-Host "[WAIT] PG 未就绪(第 $retryNo/5 次),${waitSec}s 后重试(exit=$readyLastCode)" -ForegroundColor Yellow
        Start-Sleep -Seconds $waitSec
    }
    $readyElapsedSec = [int]((Get-Date) - $readyStart).TotalSeconds
    # 专用角色档认证失败时的回退(文件头「③ .env 应用账号过渡档」的落地点):
    # 旧实现只要口令文件存在就走专用角色,而"存在但已失效"的孤儿文件会让整条链永远失败,
    # 连那段早已写好的过渡档 WARN 都走不到。回退只在**认证失败**这一型上尝试,且只试一次;
    # "库还没起来"照旧走上面的退避重试,两型不得混。
    if (-not $readyOk -and $readyAuthFailed -and $dbPwFromDotEnv -and $dbUser -ne $dbUserFromDotEnv) {
        $failedUser = $dbUser
        Write-Host "[WARN] 专用角色『$failedUser』认证失败,回退 .env 应用账号『$dbUserFromDotEnv』重探一次(过渡档)" -ForegroundColor Yellow
        $dbUser = $dbUserFromDotEnv
        $dbPw = $dbPwFromDotEnv
        $env:PGPASSWORD = $dbPw
        $prevReadyEap2 = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $readyLastOut = (& $psql -w -h localhost -p $dbPort -U $dbUser -d $dbName -t -A -c "SELECT 1;" 2>&1 | Out-String).Trim()
            $readyLastCode = $LASTEXITCODE
        } catch {
            $readyLastOut = "psql 探测派生异常: $($_.Exception.Message)"
            $readyLastCode = -1
        } finally {
            $ErrorActionPreference = $prevReadyEap2
        }
        if ($readyLastCode -eq 0) {
            $readyOk = $true
            Write-Host "[WARN] 用 .env 的应用账号『$dbUser』跑备份(过渡档,非终态):专用角色『$failedUser』认证失败" -ForegroundColor Yellow
            Write-Host "       升终态:deploy\win\ihui-pg-backup-role.sql(需一次超管会话,由口令持有人本机执行)" -ForegroundColor Yellow
        }
    }
    if ($readyOk) {
        Write-Host "[OK] 就绪门:数据库可用(探测 ${readyAttempts} 次,耗时 ${readyElapsedSec}s,port $dbPort,角色 $dbUser)" -ForegroundColor Green
    } else {
        $readyWaitedMin = [int][math]::Round($readyElapsedSec / 60.0)
        $readyReason = if ($readyAuthFailed) {
            "数据库连接被拒(凭据/授权),不是就绪等待超时;本轮未跑任何导出(最后尝试角色『$dbUser』)"
        } else {
            "已等待 PG 就绪约 ${readyWaitedMin} 分钟仍失败,请人工检查 PG($dbPort) 状态;本轮未跑任何导出"
        }
        Write-Host "[ERROR] 就绪门失败:$readyReason(探测 ${readyAttempts} 次,最后一次 exit=$readyLastCode)" -ForegroundColor Red
        $readyDetails = @(
            "psql 最后一次输出: $readyLastOut",
            "psql 退出码: $readyLastCode | 探测次数: $readyAttempts | 目标: localhost:$dbPort | 角色: $dbUser"
        )
        if ($readyAuthFailed) {
            $readyDetails += '定性:认证/授权失败 —— 与「库还在启动」是两种形态,已跳过退避重试'
            $readyDetails += '出路一:deploy\win\ihui-pg-backup-role.sql 建只读备份角色(需一次超管会话),口令写回 §5d 权威目录'
            $readyDetails += '出路二:设服务环境块 IHUI_DB_BACKUP_USER / IHUI_DB_BACKUP_PASSWORD'
            $readyDetails += '出路三:确认 .env 的 DB_USER / DB_PASSWORD 能连(脚本在认证失败时已先回退这一档)'
        } else {
            $readyDetails += '定性:这一型不是口令/权限问题 —— 真凭据问题由 pg_dump 与随后的逐库复核点名,两者在日志里形态不同'
            $readyDetails += '出路一:调度器会按 30 分钟重试(最多 4 次),库恢复后自动补上本轮'
            $readyDetails += '出路二:查服务 IHUI-PG 是否在跑、其 postmaster 是否卡在恢复(本门用的端口来自 .env 的 DB_PORT)'
        }
        Send-FailureAlert -Reason $readyReason -Details $readyDetails
        exit 1
    }
}

# ── PITR 增量链:WAL 守护(不重启 PG,pg_receivewal 走复制协议持续归档)──────────────
# 2026-12-21 补全:archive_mode 仍是 off(改它要重启 PG 服务,本机当前会话无提权;且重启生产库
# 属高风险动作),改用 pg_receivewal + 复制槽 ihui_wal_slot 把 WAL 段持续落到 <DevEnvRoot>\pg_archives。
# 这一步既补齐本机"随时刻点恢复",也把已完成 WAL 段加密同步到网盘 prod-wal(只增不删,与库档同规)。
# 单次同步同步完成才记成功;失败计入整轮失败 ⇒ 告警 + exit 1,绝不静默断链。
$walGuardScript = Join-Path $ProjectRoot 'scripts\pg-wal-guard.mjs'
$walGuardNode = Resolve-NodeExe
if ((-not $walGuardNode) -or (-not (Test-Path -LiteralPath $walGuardScript))) {
    Write-Host "[ERROR] PITR WAL 守护缺运行件: node=$walGuardNode guard=$walGuardScript" -ForegroundColor Red
    $failures += 'WAL 守护'
} else {
    Write-Host "[PITR] WAL 归档单次同步..." -ForegroundColor Cyan
    $prevGuardEap = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $guardOut = & $walGuardNode $walGuardScript --once 2>&1
        $guardRc = $LASTEXITCODE
    } catch {
        $guardOut = "派生异常: $($_.Exception.Message)"
        $guardRc = -1
    } finally {
        $ErrorActionPreference = $prevGuardEap
    }
    if ($guardRc -eq 0) {
        Write-Host "[OK] WAL 归档单次同步通过(接收进程在跑、已完成段已补齐网盘)" -ForegroundColor Green
        try {
            # 常驻守护由单实例锁兜底:已有守护在跑时,新进程会自行退出,不会双开。
            $null = Start-Process -FilePath $walGuardNode -ArgumentList @($walGuardScript) -WindowStyle Hidden -ErrorAction Stop
        } catch {
            Write-Host "[WARN] WAL 常驻守护拉起失败(单次同步已通过): $($_.Exception.Message)" -ForegroundColor Yellow
        }
    } else {
        Write-Host "[ERROR] WAL 归档同步失败(exit=$guardRc): $(($guardOut | Out-String).Trim())" -ForegroundColor Red
        $failures += 'WAL 归档同步'
    }
}

# ── 备份清单的「库存在性」预检(2026-10-25 立)──────────────────────────────────
# 清单里的库名是跨机共用的决定(本机 2026-09-28 加入 keycloak),但"清单写着"不等于
# "这个集群有"。实测本机 PG18 只有 ihui/ihui_dev/ihui_e2e/ihui_test/postgres,无 keycloak
# (它在已停用且 Disabled 的 PG17 数据目录里)⇒ 旧实现把"库不存在"记成"pg_dump keycloak 失败",
# 每一轮都判整轮失败并寄一封假故障告警。
# 取不到库清单时**不跳过任何库**(fail-open):"判定不了"不得写成"不存在"(§0.3)。
$existingDatabases = @()
if (Test-Path -LiteralPath $psql) {
    $prevListEap = $ErrorActionPreference
    try {
        $ErrorActionPreference = 'Continue'
        $dbListRaw = & $psql -w -h localhost -p $dbPort -U $dbUser -d $dbName -t -A -c "SELECT datname FROM pg_database WHERE NOT datistemplate;" 2>&1
        if ($LASTEXITCODE -eq 0) {
            $existingDatabases = @($dbListRaw | ForEach-Object { "$_".Trim() } | Where-Object { $_ })
        } else {
            Write-Host "[WARN] 库清单探测失败(exit=$LASTEXITCODE),本轮不做存在性跳过: $((($dbListRaw | Out-String).Trim()))" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "[WARN] 库清单探测异常,本轮不做存在性跳过: $($_.Exception.Message)" -ForegroundColor Yellow
    } finally {
        $ErrorActionPreference = $prevListEap
    }
}

foreach ($db in $backupDatabases) {
    if ($existingDatabases.Count -gt 0 -and ($existingDatabases -notcontains $db)) {
        # 清单腐烂 ≠ 备份失败:本机根本没有这个库时,dump 必报 "database ... does not exist",
        # 旧实现把它记成一项失败 ⇒ 每轮整轮判失败、每晚寄一封假故障告警。
        # ⚠ 变量插值后紧跟冒号会被 PowerShell 读成作用域限定符($db:…)⇒ 库名静默变空,
        # 故这里把库名与冒号隔开写。
        Write-Host "[WARN] 跳过库 $db —— 当前集群无此库(备份清单该更新;不是备份失败)" -ForegroundColor Yellow
        continue
    }
    $outFile = Join-Path $backupDir "$($db)_$stamp.dump"
    Write-Host "[备份] $db @ localhost:$dbPort(角色 $dbUser)→ $outFile" -ForegroundColor Cyan
    # -Fc = 自定义压缩格式(pg_restore 可直接还原,自带压缩);$dbUser 带 BYPASSRLS,不会漏被 RLS 遮蔽的行
    # --no-owner 只重映射属主;ACL **必须**保留(2026-09-27 实测教训:同批多带一个 --no-privileges
    # 会把 5 条表级授权从每一份档里抹掉,恢复后应用角色 ihui_app 的读写路径静默失效)
    # -w = 禁止回落交互式口令提示(见文件头:scram 下无口令会挂在控制台上,而非快速失败)
    & $pgDump -w -Fc -h localhost -p $dbPort -U $dbUser -d $db --no-owner -f $outFile
    if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $outFile)) {
        Write-Host "[ERROR] 备份失败: $db(exit=$LASTEXITCODE)" -ForegroundColor Red
        Remove-Item -LiteralPath $outFile -Force -ErrorAction SilentlyContinue
        $failures += "pg_dump $db"
        continue
    }
    $sizeMB = [math]::Round((Get-Item -LiteralPath $outFile).Length / 1MB, 2)
    Write-Host "[OK] $db 备份完成: $sizeMB MB" -ForegroundColor Green

    # 逐库复核可连通 + 读得到表:这一步是"备份角色对**这个**库到底有没有权限"的现读判据。
    # 新增一个库而没有先授 CONNECT 时,pg_dump 会直接失败,而这里再量一次 psql 是为了把原因说准:
    # 上一份档存在 ≠ 这个角色读得到这个库。
    # 原先这里是 `2>$null` 且不看退出码:psql 失败时 $check 为 $null,而 $null.Trim() 在
    # $ErrorActionPreference=Stop 下抛一句与原因无关的 RuntimeException,把"连不上/口令错"
    # 伪装成"脚本自身出错"。本票要根治的就是这类静默,故此处改为如实报原因。
    if (-not (Test-Path -LiteralPath $psql)) {
        # 复核只是"备份角色对这个库读不读得到"的现读;缺 psql 时不得把它记成该库失败
        Write-Host "  [WARN] 缺 psql.exe,跳过 $db 的复核查询(导出已成功)" -ForegroundColor Yellow
        $exportOkCount++
        continue
    }
    $check = & $psql -w -h localhost -p $dbPort -U $dbUser -d $db -t -A -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public';"
    if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($check)) {
        Write-Host "[ERROR] 复核查询失败: $db(exit=$LASTEXITCODE)—— 角色 $dbUser 可能缺少该库的 CONNECT,见 deploy\win\ihui-pg-backup-role.sql" -ForegroundColor Red
        $failures += "复核 $db"
        continue
    }
    Write-Host "  $db public 表数量: $($check.Trim())"
    $exportOkCount++
}

$cutoff = (Get-Date).AddDays(-$retentionDays)
# 删旧档只允许发生在「本轮真的写出了新档,且没有任何失败」之后。
# 全失败若仍按 cutoff 删,连续失败会把最后一份可用备份删光,所以先问 $roundExportOk。
$roundExportOk = Test-BackupRotationAllowed -ExportOkCount $exportOkCount -FailureCount $failures.Count
$holdWhy = if ($failures.Count -gt 0) {
    "本轮有 $($failures.Count) 项失败($($failures -join '; '))"
} else {
    "本轮没有成功的导出"
}

if ($roundExportOk) {
    Write-Host "[清理] 本地保留 $retentionDays 天..." -ForegroundColor Cyan
    $expired = @(Get-BackupArtifacts $backupDir | Where-Object { $_.LastWriteTime -lt $cutoff })
    $reclaimed = 0
    foreach ($f in $expired) {
        $reclaimed += $f.Length
        Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue
        Write-Host "  删除过期档:$($f.Name)"
    }
    $kept = @(Get-BackupArtifacts $backupDir)
    Write-Host "[OK] 本地保留 $($kept.Count) 份,回收 $([math]::Round($reclaimed/1MB,1)) MB" -ForegroundColor Green
} else {
    $holdTag = if ($failures.Count -gt 0) { '[ERROR]' } else { '[WARN]' }
    $holdColor = if ($failures.Count -gt 0) { 'Red' } else { 'Yellow' }
    Write-Host "$holdTag 跳过本地过期档删除:$holdWhy。旧档全部保留" -ForegroundColor $holdColor
    $kept = @(Get-BackupArtifacts $backupDir)
    Write-Host "[HOLD] 本地仍保留 $($kept.Count) 份(含超过 $retentionDays 天的旧档)" -ForegroundColor Yellow
}

# 云备份同步(云同步腿):把保留窗口内**每一份**还没进同步盘的 dump 补过去(同步盘自动云同步)
#
# 旧写法只复制"最新一份"。2026-09-27 的备份节拍审计(scripts/pg-backup-cadence-audit.mjs)量到
# 后果:本地 09-21/22/23 三份 dump 都在,云盘目录里却一天都没有 —— 某天复制成功了,第二天又被
# "只取最新"跳过,那一天**永远补不回来**。云同步腿的意义正是"本机整盘没了还有",而它缺哪天不由
# 我们决定,所以改成按缺口补:这一轮漏了下轮自动带上,不靠人记得。稳态字节数不变(每日新增一份、
# 复制一份),差别只出现在"曾经漏掉"的日子里。
if ($cloudDir) {
    try {
        if (-not (Test-Path $cloudDir)) { New-Item -ItemType Directory -Force -Path $cloudDir | Out-Null }
        $pending = @(Get-BackupArtifacts $backupDir |
            Where-Object { $_.LastWriteTime -ge $cutoff -and -not (Test-Path -LiteralPath "$cloudDir\$($_.Name)") -and -not (Test-Path -LiteralPath "$cloudDir\$($_.Name).enc") })
        if ($pending.Count -eq 0) { Write-Host "[OK] 云备份同步:窗口内无缺口" -ForegroundColor Green }
        foreach ($f in $pending) {
            if ($f.Length -le 0) {
                # 0 字节 = 上次备份失败的残留,跳过它,而不是把一份空档当成"有效异地备份"同步出去
                Write-Host "[WARN] 跳过 0 字节 dump(上次失败残留): $($f.Name)" -ForegroundColor Yellow
                continue
            }
            # 落点是**密文**(2026-12-21 补全):先在本机备份目录加密成 <名>.enc 暂存,校验长度后整体移入网盘目录。
            # 2026-12-21 实测坑:旧写法先拷明文桩进同步盘再就地加密删桩 —— 百度网盘客户端会立刻抓住新明文开始上传
            # (生成 *.baiduyun.uploading.cfg 并占住文件句柄),明文删不掉 ⇒ 明文留在网盘且整条云同步腿报错。
            # 明文一刻都不落同步盘,才不会有这个问题。
            $encPath = "$cloudDir\$($f.Name).enc"
            $stagingPath = Join-Path $backupDir (".$($f.Name).enc.staging")
            Remove-Item -LiteralPath $stagingPath -Force -ErrorAction SilentlyContinue
            try {
                $null = Invoke-BackupCipher -Mode Encrypt -InFile $f.FullName -OutFile $stagingPath
                # 密文长度可精确预期:头 40B + 明文 + PKCS7 填充(1..16B) ⇒ 对不上就是没写全,不往网盘里放
                $wantLen = 40 + $f.Length + (16 - ($f.Length % 16))
                $gotLen = if (Test-Path -LiteralPath $stagingPath) { (Get-Item -LiteralPath $stagingPath).Length } else { -1 }
                if ($gotLen -ne $wantLen) { throw "本机密文长度不对(期望 $wantLen 实得 $gotLen):$stagingPath" }
                if (Test-Path -LiteralPath $encPath) {
                    # 目标已存在(对账的另一路刚补进来):只删暂存,不覆盖已有密文
                    Remove-Item -LiteralPath $stagingPath -Force -ErrorAction SilentlyContinue
                } else {
                    Move-Item -LiteralPath $stagingPath -Destination $encPath -Force
                }
            } finally {
                if (Test-Path -LiteralPath $stagingPath) { Remove-Item -LiteralPath $stagingPath -Force -ErrorAction SilentlyContinue }
            }
            if (-not (Test-Path -LiteralPath $encPath)) {
                # 移动"没报错却没落盘"(网盘占位/磁盘满/句柄被同步客户端拿走)必须响 —— 否则这条腿的
                # 失败形态就是"日志写着同步完成,盘上没有",而账面一切正常。
                throw "云备份密文落盘回读失败:$encPath"
            }
            if ((Get-Item -LiteralPath $encPath).Length -ne $wantLen) { throw "云端密文长度不对(期望 $wantLen 实得 $((Get-Item -LiteralPath $encPath).Length)):$encPath" }
            Write-Host "[OK] 云备份同步完成(密文): $encPath" -ForegroundColor Green
        }
        # 存量明文补加密:云目录里若还有改规前同步的 .dump/.sql.gz 明文档,逐份加密成 .enc 后删明文原档
        # (同一份数据仍留着,只是换了密文形态;不属"轮转删除",也不减份数)。
        foreach ($f in @(Get-BackupArtifacts $cloudDir)) {
            $encPath = "$($f.FullName).enc"
            $null = Invoke-BackupCipher -Mode Encrypt -InFile $f.FullName -OutFile $encPath
            $wantLen = 40 + $f.Length + (16 - ($f.Length % 16))
            $gotLen = if (Test-Path -LiteralPath $encPath) { (Get-Item -LiteralPath $encPath).Length } else { -1 }
            if ($gotLen -ne $wantLen) { throw "存量档加密长度不对(期望 $wantLen 实得 $gotLen):$encPath" }
            for ($try = 1; $try -le 5; $try++) {
                try { Remove-Item -LiteralPath $f.FullName -Force -ErrorAction Stop; break }
                catch { if ($try -eq 5) { throw }; Start-Sleep -Seconds 2 }
            }
            Write-Host "[OK] 云侧存量明文已就地加密: $encPath" -ForegroundColor Green
        }
        # 云侧保留策略(2026-12-21 机主定规:网盘空间 10T,一直存不删):
        # $cloudRetentionDays = 0 ⇒ 云侧不轮转、旧档永久保留,这里不做任何删除;
        # >0 时才走下面的按天轮转(原 7 天同窗口径;与本地同一前提:本轮未成功不删)。
        if ($cloudRetentionDays -le 0) {
            $cloudEncCount = @(Get-ChildItem -LiteralPath $cloudDir -File -Filter '*.enc' -ErrorAction SilentlyContinue).Count
            Write-Host "[OK] 云侧不轮转(永久保留、密文存档):$cloudEncCount 份" -ForegroundColor Green
        } elseif ($roundExportOk) {
            $cloudExpired = @(Get-BackupArtifacts $cloudDir | Where-Object { $_.LastWriteTime -lt $cutoff })
            $cloudReclaimed = 0
            foreach ($f in $cloudExpired) {
                # 只删**本地已不再有**的那份:本地仍在窗口内而云侧过期,说明这是同一轮的时钟差,
                # 宁可多留一天也不能把异地腿删得比本地还少。
                if (Test-Path -LiteralPath (Join-Path $backupDir $f.Name)) { continue }
                $cloudReclaimed += $f.Length
                Remove-Item -LiteralPath $f.FullName -Force -ErrorAction SilentlyContinue
                Write-Host "  删除云侧过期档:$($f.Name)"
            }
            Write-Host "[OK] 云侧保留 $(@(Get-BackupArtifacts $cloudDir).Count) 份,回收 $([math]::Round($cloudReclaimed/1MB,1)) MB" -ForegroundColor Green
        } else {
            $cloudHoldTag = if ($failures.Count -gt 0) { '[ERROR]' } else { '[WARN]' }
            $cloudHoldColor = if ($failures.Count -gt 0) { 'Red' } else { 'Yellow' }
            Write-Host "$cloudHoldTag 跳过云侧过期档删除:$holdWhy。云侧旧档全部保留" -ForegroundColor $cloudHoldColor
            Write-Host "[HOLD] 云侧仍保留 $(@(Get-BackupArtifacts $cloudDir).Count) 份" -ForegroundColor Yellow
        }
    } catch {
        # 2026-12-21 补:云同步腿失败必须计入本轮失败 ⇒ 发告警 + exit 1。
        # 旧写法只打一行 WARN 就完事,本地备份成功时整轮退出码仍是 0、也不发信 ⇒ 异地备份断链
        # 没人知道(与文档"任何一步失败都会发告警邮件并让本轮退出码为 1"相矛盾,本轮实跑抓到)。
        # 本地已成功的备份档不动、不删,这里只是让失败可见。
        Write-Host "[ERROR] 云备份同步失败(已计入本轮失败;本地备份档不受影响): $_" -ForegroundColor Red
        $failures += '云备份同步'
    }
}

# ── 配置/密钥/上传文件小包(2026-12-21 补全:"重装/换机后缺了就跑不起来"的非数据库资料)──
# 数据库 dump 之外还有一类不在 git 里、丢了就回不来的运行资料:各 .env(数据库口令、第三方密钥)、
# <DevEnvRoot>\secrets\* 运行密钥、apps\api\uploads 与 apps\api\storage 里用户上传的文件、
# cloudflared 隧道配置/凭据(丢了公网入口回不来)、git 推送凭据、Redis 落盘快照(2026-12-21 补)。
# 每天随备份一起打包:zip → AES-256 加密成 ihui_config_<时间>.zip.enc → 本地 backups\config 留 $retentionDays 天
# → 复制到网盘 <cloudDir 同级>\prod-config(只增不删)。加密钥匙与数据库密文同一把,且**不进包**。
$configStamp = (Get-Date).ToString('yyyyMMdd_HHmmss')
$configBackupOk = $false
$zipPath = $null; $encPath = $null; $verifyPath = $null
try {
    $configDir = Join-Path $DevEnvRoot 'backups\config'
    if (-not (Test-Path -LiteralPath $configDir)) { New-Item -ItemType Directory -Force -Path $configDir | Out-Null }
    $bundle = @()
    # ① 各 .env 真配置(排除 .example/.template 样例)
    foreach ($d in @('.', 'apps\api', 'apps\ai-service', 'apps\mobile-rn', 'apps\web')) {
        $absDir = if ($d -eq '.') { $ProjectRoot } else { Join-Path $ProjectRoot $d }
        if (-not (Test-Path -LiteralPath $absDir)) { continue }
        foreach ($f in @(Get-ChildItem -LiteralPath $absDir -Force -File -Filter '.env*' -ErrorAction SilentlyContinue |
                Where-Object { $_.Name -notlike '*.example' -and $_.Name -notlike '*.template' })) {
            $rel = ($f.FullName.Substring($ProjectRoot.Length) -replace '^\\', '') -replace '\\', '/'
            $bundle += [pscustomobject]@{ Entry = "repo/$rel"; Full = $f.FullName }
        }
    }
    # ② 运行密钥(加密钥匙自身不进包:钥匙跟密文放一起等于没锁)
    $secretsDir = Join-Path $DevEnvRoot 'secrets'
    if (Test-Path -LiteralPath $secretsDir) {
        foreach ($f in @(Get-ChildItem -LiteralPath $secretsDir -Force -File -ErrorAction SilentlyContinue |
                Where-Object { $_.Name -ne 'backup_encryption_key.txt' })) {
            $bundle += [pscustomobject]@{ Entry = "secrets/$($f.Name)"; Full = $f.FullName }
        }
    }
    # ③ 用户上传文件
    foreach ($up in @('apps\api\uploads', 'apps\api\storage')) {
        $absUp = Join-Path $ProjectRoot $up
        if (-not (Test-Path -LiteralPath $absUp)) { continue }
        foreach ($f in @(Get-ChildItem -LiteralPath $absUp -Recurse -Force -File -ErrorAction SilentlyContinue)) {
            $rel = ($f.FullName.Substring($ProjectRoot.Length) -replace '^\\', '') -replace '\\', '/'
            $bundle += [pscustomobject]@{ Entry = "repo/$rel"; Full = $f.FullName }
        }
    }
    # ④ 本机基础运行配置与现场快照(2026-12-21 补全:不在 git、丢了公网入口/推送/队列现场就回不来的那些)
    #    · cloudflared 隧道配置与凭据(现役 ProgramData\cloudflared;各用户 .cloudflared 若存在也收)
    #    · git 推送凭据(.git-credentials/.gitconfig):换机后能拉私有仓库、能推送
    #    · Redis 落盘快照(redis-data\dump.rdb):队列/缓存现场可直接续上
    $cfDirs = @('C:\ProgramData\cloudflared')
    foreach ($u in @(Get-ChildItem -LiteralPath 'C:\Users' -Directory -Force -ErrorAction SilentlyContinue)) {
        $cfDirs += (Join-Path $u.FullName '.cloudflared')
    }
    foreach ($cfd in $cfDirs) {
        if (-not (Test-Path -LiteralPath $cfd)) { continue }
        $cfTag = if ($cfd -eq 'C:\ProgramData\cloudflared') {
            'machine/cloudflared'
        } else {
            'machine/cloudflared-users/' + (Split-Path -Leaf (Split-Path -Parent $cfd))
        }
        foreach ($f in @(Get-ChildItem -LiteralPath $cfd -Force -File -ErrorAction SilentlyContinue |
                Where-Object { (@('.yml', '.yaml', '.json', '.pem') -contains $_.Extension) -or $_.Name -like 'token*' })) {
            $bundle += [pscustomobject]@{ Entry = "$cfTag/$($f.Name)"; Full = $f.FullName }
        }
    }
    foreach ($u in @(Get-ChildItem -LiteralPath 'C:\Users' -Directory -Force -ErrorAction SilentlyContinue)) {
        foreach ($hf in @('.git-credentials', '.gitconfig')) {
            $hp = Join-Path $u.FullName $hf
            if (Test-Path -LiteralPath $hp -PathType Leaf) {
                $bundle += [pscustomobject]@{ Entry = "machine/home/$($u.Name)/$hf"; Full = $hp }
            }
        }
        # 浏览器会话现场(2026-12-28 补):browser_hub 把 storage_state 密文存 ~/.ihui/browser-sessions.json,
        # 用 apps/ai-service/.data/browser-state.key 解;两样都漏在包外时换机后登录态全解不开(和 12-17 签到钥同一病)。
        $bsPath = Join-Path (Join-Path $u.FullName '.ihui') 'browser-sessions.json'
        if (Test-Path -LiteralPath $bsPath -PathType Leaf) {
            $bundle += [pscustomobject]@{ Entry = "machine/home/$($u.Name)/.ihui/browser-sessions.json"; Full = $bsPath }
        }
    }
    $redisRdb = Join-Path $DevEnvRoot 'runtimes\redis-data\dump.rdb'
    if (Test-Path -LiteralPath $redisRdb -PathType Leaf) {
        $bundle += [pscustomobject]@{ Entry = 'runtime/redis/dump.rdb'; Full = $redisRdb }
    }
    # ⑤ 仓内被 .gitignore 忽略、但丢了就恢复不了的密钥/证书(2026-12-21 实扫 ignored 文件补全)
    #    · apps/api/.audit-keys(审计日志签名 ed25519 公私钥)
    #    · apps/api/cert(第三方平台证书/私钥/p12)
    #    · apps/ai-service/data(checkin_fernet_key / credentials_key 等运行密钥)
    #    · apps/ai-service/.data(browser-state.key —— browser_hub 的 storage_state 密文钥,2026-12-28 补;漏了换机登录态解不开)
    #    · deploy/win/public-edge/lego(Let's Encrypt 证书与 ACME 账户私钥,公网 HTTPS 用)
    foreach ($extra in @('apps\api\.audit-keys', 'apps\api\cert', 'apps\ai-service\data', 'apps\ai-service\.data', 'deploy\win\public-edge\lego')) {
        $absExtra = Join-Path $ProjectRoot $extra
        if (-not (Test-Path -LiteralPath $absExtra)) { continue }
        foreach ($f in @(Get-ChildItem -LiteralPath $absExtra -Recurse -Force -File -ErrorAction SilentlyContinue)) {
            $rel = ($f.FullName.Substring($ProjectRoot.Length) -replace '^\\', '') -replace '\\', '/'
            $bundle += [pscustomobject]@{ Entry = "repo/$rel"; Full = $f.FullName }
        }
    }
    # ⑦ ai-service 运行状态目录(2026-12-23 补全)
    #    · state\ai-service\scan-profiles:扫码常驻登录档(已通过 SCAN_LOGIN_PROFILE_DIR 移出仓内 data)
    $stateRoot = Join-Path $DevEnvRoot 'state\ai-service'
    if (Test-Path -LiteralPath $stateRoot) {
        foreach ($f in @(Get-ChildItem -LiteralPath $stateRoot -Recurse -Force -File -ErrorAction SilentlyContinue)) {
            $rel = ($f.FullName.Substring($stateRoot.Length) -replace '^\\', '') -replace '\\', '/'
            $bundle += [pscustomobject]@{ Entry = "state/ai-service/$rel"; Full = $f.FullName }
        }
    }
    # ⑥ 数据库集群配置与监控栈配置(2026-12-21 补全:换机重建 PG 集群/监控时需要,不在 git)
    $pgConfigDir = Join-Path $DevEnvRoot 'data\pgdata'
    foreach ($pf in @('postgresql.conf', 'pg_hba.conf', 'pg_ident.conf', 'postgresql.auto.conf')) {
        $p = Join-Path $pgConfigDir $pf
        if (Test-Path -LiteralPath $p -PathType Leaf) {
            $bundle += [pscustomobject]@{ Entry = "machine/postgres/$pf"; Full = $p }
        }
    }
    foreach ($mf in @('prometheus\prometheus.yml', 'alertmanager\alertmanager.yml', 'loki\loki-config.yml', 'promtail\promtail-config.yml')) {
        $p = Join-Path $DevEnvRoot ('monitor\' + $mf)
        if (Test-Path -LiteralPath $p -PathType Leaf) {
            $cat = Split-Path -Leaf (Split-Path -Parent $mf)
            $leaf = Split-Path -Leaf $mf
            $bundle += [pscustomobject]@{ Entry = "machine/monitor/$cat/$leaf"; Full = $p }
        }
    }
    if ($bundle.Count -eq 0) { throw '没收集到任何配置文件(打包面为空 ⇒ 不拿空包冒充备份)' }

    # Windows PowerShell 5.1(.NET Framework)下 ZipArchiveMode 在 System.IO.Compression 里,
    # ZipFile/ZipFileExtensions 在 System.IO.Compression.FileSystem 里 —— 只加后者会出现
    # "Unable to find type [System.IO.Compression.ZipArchiveMode]"(2026-12-21 实跑抓到,调度器正是 5.1)
    if (-not ('System.IO.Compression.ZipArchiveMode' -as [type])) {
        try { Add-Type -AssemblyName System.IO.Compression -ErrorAction Stop } catch { }
    }
    if (-not ('System.IO.Compression.ZipFile' -as [type])) {
        try { Add-Type -AssemblyName System.IO.Compression.FileSystem -ErrorAction Stop } catch { }
    }
    if (-not ('System.IO.Compression.ZipFile' -as [type]) -or -not ('System.IO.Compression.ZipArchiveMode' -as [type])) {
        throw '缺 System.IO.Compression(.FileSystem)(zip 打包不可用)'
    }
    $zipPath = Join-Path $configDir "ihui_config_$configStamp.zip"
    $encPath = Join-Path $configDir "ihui_config_$configStamp.zip.enc"
    $zip = [System.IO.Compression.ZipFile]::Open($zipPath, [System.IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($it in $bundle) {
            [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $it.Full, $it.Entry, [System.IO.Compression.CompressionLevel]::Optimal)
        }
        $manifest = @(
            'IHUI 配置小包(每日备份)',
            "生成时间: $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')",
            "来源根: $ProjectRoot",
            "文件数: $($bundle.Count)",
            ''
        ) + @($bundle | ForEach-Object { $_.Full })
        $me = $zip.CreateEntry('MANIFEST.txt')
        $mw = [System.IO.StreamWriter]::new($me.Open(), [System.Text.UTF8Encoding]::new($false))
        try { $mw.Write(($manifest -join "`r`n")) } finally { $mw.Dispose() }
    } finally { $zip.Dispose() }

    $null = Invoke-BackupCipher -Mode Encrypt -InFile $zipPath -OutFile $encPath
    # 加密完当场回读解密,sha256 必须与 zip 逐字节一致 ⇒ 钥匙不对/写坏当场暴露,不留假密文
    $verifyPath = "$encPath.verify.tmp"
    $null = Invoke-BackupCipher -Mode Decrypt -InFile $encPath -OutFile $verifyPath
    $shaZip = Get-IhuiFileSha256Hex -Path $zipPath
    $shaBack = Get-IhuiFileSha256Hex -Path $verifyPath
    if ($shaZip -ne $shaBack) { throw '加密回读校验不一致(sha256 不相等)⇒ 不保留这份密文' }
    Remove-Item -LiteralPath $verifyPath -Force -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $zipPath -Force -ErrorAction SilentlyContinue
    Write-Host "[OK] 配置小包已加密: $encPath($([math]::Round((Get-Item -LiteralPath $encPath).Length / 1KB, 1)) KB,$($bundle.Count) 个文件)" -ForegroundColor Green

    # 本地轮转(与数据库 dump 同一 $retentionDays;本包只在成功产出后才删过期旧包)
    $cfgCutoff = (Get-Date).AddDays(-$retentionDays)
    foreach ($old in @(Get-ChildItem -LiteralPath $configDir -File -Filter 'ihui_config_*.zip.enc' -ErrorAction SilentlyContinue |
            Where-Object { $_.LastWriteTime -lt $cfgCutoff -and $_.Name -ne (Split-Path -Leaf $encPath) })) {
        Remove-Item -LiteralPath $old.FullName -Force -ErrorAction SilentlyContinue
        Write-Host "  删除本地过期配置小包:$($old.Name)"
    }

    # 同步网盘(与数据库云目录同级的 prod-config;只增不删)
    if ($cloudDir) {
        $cloudConfigDir = Join-Path (Split-Path -Parent $cloudDir) 'prod-config'
        if (-not (Test-Path -LiteralPath $cloudConfigDir)) { New-Item -ItemType Directory -Force -Path $cloudConfigDir | Out-Null }
        $cloudEnc = Join-Path $cloudConfigDir (Split-Path -Leaf $encPath)
        Copy-Item -LiteralPath $encPath -Destination $cloudEnc -Force
        if (-not (Test-Path -LiteralPath $cloudEnc)) { throw "配置小包复制后回读失败:$cloudEnc" }
        if ((Get-Item -LiteralPath $cloudEnc).Length -ne (Get-Item -LiteralPath $encPath).Length) { throw "配置小包云端副本长度不一致:$cloudEnc" }
        Write-Host "[OK] 配置小包已同步网盘: $cloudEnc" -ForegroundColor Green
        $cloudCfgCount = @(Get-ChildItem -LiteralPath $cloudConfigDir -File -Filter 'ihui_config_*.zip.enc' -ErrorAction SilentlyContinue).Count
        Write-Host "[OK] 网盘配置小包(永久保留):$cloudCfgCount 份" -ForegroundColor Green
    }
    $configBackupOk = $true
} catch {
    Write-Host "[ERROR] 配置小包备份失败: $($_.Exception.Message)" -ForegroundColor Red
    foreach ($p in @($verifyPath, $zipPath, $encPath)) {
        if ($p -and (Test-Path -LiteralPath $p)) { Remove-Item -LiteralPath $p -Force -ErrorAction SilentlyContinue }
    }
    $failures += '配置小包'
}

# ── PITR 基础备份(pg_basebackup;每 6 天一份,加密上云 prod-base,只增不删)──────
# 作用:与 WAL 归档组成完整 PITR 链 —— 恢复时先解出基础备份,再用本机/网盘 prod-wal 的 WAL 段
# 重放到任意时刻。基础备份不带超级用户口令以外的任何新凭据:本机 secrets/pg_password.txt 就是
# 现有超管口令文件,用完立刻恢复 PGPASSWORD 为备份角色口令,不打印、不写新文件。
# 基础备份走复制协议,同样不需要重启 PG;pg_basebackup -Ft -z -X stream 产出 base.tar.gz /
# pg_wal.tar.gz / backup_manifest 三件套(backup_manifest 用于校验基础备份内容未被改坏)。
$baseBackupDir = Join-Path $DevEnvRoot 'backups\pg-base'
$baseIntervalDays = 6
$baseRetentionDays = 14
$baseRequiredFiles = @('base.tar.gz', 'pg_wal.tar.gz', 'backup_manifest')
$latestBaseDir = $null
if (Test-Path -LiteralPath $baseBackupDir) {
    foreach ($d in @(Get-ChildItem -LiteralPath $baseBackupDir -Directory -Filter 'ihui_base_*' -ErrorAction SilentlyContinue | Sort-Object Name -Descending)) {
        $allThere = $true
        foreach ($rf in $baseRequiredFiles) {
            $rp = Join-Path $d.FullName $rf
            if (-not (Test-Path -LiteralPath $rp -PathType Leaf) -or (Get-Item -LiteralPath $rp).Length -le 0) { $allThere = $false; break }
        }
        if ($allThere) { $latestBaseDir = $d; break }
    }
}
$baseAgeDays = $null
$baseFresh = $false
if ($latestBaseDir) {
    $baseAgeDays = ((Get-Date) - $latestBaseDir.LastWriteTime).TotalDays
    if ($baseAgeDays -lt $baseIntervalDays) { $baseFresh = $true }
}
$baseToSync = $null
if ($baseFresh) {
    Write-Host "[OK] PITR 基础备份:沿用最近一份 $($latestBaseDir.Name)(距今 $([math]::Round($baseAgeDays,1)) 天,< $baseIntervalDays 天)" -ForegroundColor Green
    $baseToSync = $latestBaseDir.FullName
} else {
    $pgBaseBackup = Join-Path $pgBinDir 'pg_basebackup.exe'
    $pgSuperPwFile = Join-Path $DevEnvRoot 'secrets\pg_password.txt'
    if (-not (Test-Path -LiteralPath $pgBaseBackup)) {
        Write-Host "[ERROR] PITR 基础备份缺少 pg_basebackup.exe: $pgBaseBackup" -ForegroundColor Red
        $failures += '基础备份'
    } elseif (-not (Test-Path -LiteralPath $pgSuperPwFile)) {
        Write-Host "[ERROR] PITR 基础备份缺少超管口令文件: $pgSuperPwFile" -ForegroundColor Red
        $failures += '基础备份'
    } else {
        $baseName = "ihui_base_$((Get-Date).ToString('yyyyMMdd_HHmmss'))"
        if (-not (Test-Path -LiteralPath $baseBackupDir)) { New-Item -ItemType Directory -Force -Path $baseBackupDir | Out-Null }
        $baseTmp = Join-Path $baseBackupDir ".tmp_$baseName"
        $baseFinal = Join-Path $baseBackupDir $baseName
        $superPw = $null
        try {
            if (Test-Path -LiteralPath $baseTmp) { Remove-Item -LiteralPath $baseTmp -Recurse -Force -ErrorAction SilentlyContinue }
            New-Item -ItemType Directory -Force -Path $baseTmp | Out-Null
            $superPw = ([System.IO.File]::ReadAllText($pgSuperPwFile)).Trim()
            if (-not $superPw) { throw "超管口令文件为空: $pgSuperPwFile" }
            $savedPgPw = $env:PGPASSWORD
            $prevBbEap = $ErrorActionPreference
            try {
                $ErrorActionPreference = 'Continue'
                $env:PGPASSWORD = $superPw
                Write-Host "[PITR] 开始基础备份 $baseName(pg_basebackup -Ft -z -X stream)..." -ForegroundColor Cyan
                $bbSw = [System.Diagnostics.Stopwatch]::StartNew()
                $bbOut = & $pgBaseBackup -w -h localhost -p $dbPort -U ihui -D $baseTmp -Ft -z -X stream --checkpoint=fast --manifest-checksums=SHA256 -l $baseName 2>&1
                $bbRc = $LASTEXITCODE
                $bbSw.Stop()
            } finally {
                $env:PGPASSWORD = $savedPgPw
                $ErrorActionPreference = $prevBbEap
            }
            if ($bbRc -ne 0) { throw "pg_basebackup exit=${bbRc}: $(($bbOut | Out-String).Trim())" }
            foreach ($rf in $baseRequiredFiles) {
                $rp = Join-Path $baseTmp $rf
                if (-not (Test-Path -LiteralPath $rp -PathType Leaf) -or (Get-Item -LiteralPath $rp).Length -le 0) {
                    throw "基础备份缺文件或为空: $rf"
                }
            }
            Move-Item -LiteralPath $baseTmp -Destination $baseFinal
            $baseTotalBytes = (Get-ChildItem -LiteralPath $baseFinal -File | Measure-Object -Property Length -Sum).Sum
            Write-Host "[OK] PITR 基础备份完成: $baseFinal($([math]::Round($baseTotalBytes / 1MB, 1)) MB,耗时 $([math]::Round($bbSw.Elapsed.TotalSeconds, 1))s)" -ForegroundColor Green
            $baseToSync = $baseFinal
        } catch {
            Write-Host "[ERROR] PITR 基础备份失败: $($_.Exception.Message)" -ForegroundColor Red
            if (Test-Path -LiteralPath $baseTmp) { Remove-Item -LiteralPath $baseTmp -Recurse -Force -ErrorAction SilentlyContinue }
            $failures += '基础备份'
        } finally {
            $superPw = $null
        }
    }
}

$baseCloudOk = $false
if ($baseToSync) {
    if ($cloudDir) {
        $baseLeaf = Split-Path -Leaf $baseToSync
        $baseStagingDir = Join-Path $baseBackupDir '.cloud-staging'
        try {
            $cloudBaseParent = Join-Path (Split-Path -Parent $cloudDir) 'prod-base'
            $cloudBaseSub = Join-Path $cloudBaseParent $baseLeaf
            if (-not (Test-Path -LiteralPath $cloudBaseSub)) { New-Item -ItemType Directory -Force -Path $cloudBaseSub | Out-Null }
            if (-not (Test-Path -LiteralPath $baseStagingDir)) { New-Item -ItemType Directory -Force -Path $baseStagingDir | Out-Null }
            foreach ($rf in $baseRequiredFiles) {
                $src = Join-Path $baseToSync $rf
                $dst = Join-Path $cloudBaseSub "$rf.enc"
                $srcLen = (Get-Item -LiteralPath $src).Length
                $wantLen = 40 + $srcLen + (16 - ($srcLen % 16))
                if ((Test-Path -LiteralPath $dst) -and ((Get-Item -LiteralPath $dst).Length -eq $wantLen)) {
                    Write-Host "[OK] 基础备份密文已在网盘: $dst" -ForegroundColor Green
                    continue
                }
                $stagingPath = Join-Path $baseStagingDir "$baseLeaf.$rf.enc.staging"
                if (Test-Path -LiteralPath $stagingPath) { Remove-Item -LiteralPath $stagingPath -Force -ErrorAction SilentlyContinue }
                $null = Invoke-BackupCipher -Mode Encrypt -InFile $src -OutFile $stagingPath
                $gotLen = if (Test-Path -LiteralPath $stagingPath) { (Get-Item -LiteralPath $stagingPath).Length } else { -1 }
                if ($gotLen -ne $wantLen) { throw "基础备份密文长度不对(期望 $wantLen 实得 $gotLen): $stagingPath" }
                if (Test-Path -LiteralPath $dst) { Remove-Item -LiteralPath $dst -Force -ErrorAction SilentlyContinue }
                Move-Item -LiteralPath $stagingPath -Destination $dst -Force
                if (-not (Test-Path -LiteralPath $dst)) { throw "基础备份密文移动后回读失败: $dst" }
                if ((Get-Item -LiteralPath $dst).Length -ne $wantLen) { throw "基础备份网盘密文长度不对: $dst" }
                Write-Host "[OK] 基础备份已同步网盘(密文): $dst" -ForegroundColor Green
            }
            $baseCloudOk = $true
            $cloudBaseCount = @(Get-ChildItem -LiteralPath $cloudBaseParent -Directory -Filter 'ihui_base_*' -ErrorAction SilentlyContinue).Count
            Write-Host "[OK] 网盘基础备份(永久保留): $cloudBaseCount 份" -ForegroundColor Green
        } catch {
            Write-Host "[ERROR] 基础备份同步网盘失败: $($_.Exception.Message)" -ForegroundColor Red
            $failures += '基础备份同步'
            if (Test-Path -LiteralPath $baseStagingDir) {
                foreach ($sf in @(Get-ChildItem -LiteralPath $baseStagingDir -File -Filter '*.staging' -ErrorAction SilentlyContinue)) {
                    Remove-Item -LiteralPath $sf.FullName -Force -ErrorAction SilentlyContinue
                }
            }
        }
    } else {
        Write-Host "[WARN] 未配置网盘目录:基础备份仅本地保留" -ForegroundColor Yellow
        $baseCloudOk = $true
    }
}

# 本地基础备份轮转:只在本次基础备份已完整上云(或未配置网盘)后才删过期旧份,失败绝不删。
if ($baseCloudOk -and (Test-Path -LiteralPath $baseBackupDir)) {
    $baseCutoff = (Get-Date).AddDays(-$baseRetentionDays)
    foreach ($oldBase in @(Get-ChildItem -LiteralPath $baseBackupDir -Directory -Filter 'ihui_base_*' -ErrorAction SilentlyContinue |
            Where-Object { $_.LastWriteTime -lt $baseCutoff -and $_.FullName -ne $baseToSync })) {
        Remove-Item -LiteralPath $oldBase.FullName -Recurse -Force -ErrorAction SilentlyContinue
        Write-Host "  删除本地过期基础备份:$($oldBase.Name)"
    }
}

Write-Host "`n备份目录: $backupDir" -ForegroundColor Cyan
if ($failures.Count -gt 0) {
    # 一个库失败不能让另一个库的成功被读成"整轮成功";调度器就是按本脚本退出码打"备份完成/失败"的。
    Write-Host "[ERROR] 本轮有 $($failures.Count) 项失败:$($failures -join '; ')" -ForegroundColor Red
    # 到人邮件:整轮失败只寄一条,逐库失败点并进正文明细(收件人与去重窗口见文件头那段)。
    # 清单里"哪个库失败"逐条点名 —— 与 apps/api 侧按库分开的备份监控告警是同一批事实的两个出口。
    Send-FailureAlert -Reason "本轮备份有 $($failures.Count) 项失败(整轮判失败)" -Details (
        @($failures) + @("备份目录: $backupDir", "在册库: $($backupDatabases -join ', ')")
    )
    exit 1
}
# 刻意**不在"本轮成功"时清未送达标记**:那条标记的含义是"有一次告警没送到人",
# 只有下一次**投递成功**才配清它(Send-FailureAlert 送达分支里做)。备份恢复不等于人已看到那条告警。
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
