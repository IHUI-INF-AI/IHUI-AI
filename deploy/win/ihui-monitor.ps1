# © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
# Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
# [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

# =============================================================================
# IHUI-AI 轻量运维监控服务 — 由 Windows 服务 "IHUI-MONITOR" 托管(NSSM)
# =============================================================================
# 每 5 分钟巡检:
#   1. 本地端口 8801/8802/8803 是否监听
#   2. 公网 aizhs.top / api.aizhs.top 是否可达
#   3. 磁盘剩余(阈值 10GB)
#   4. 数据库备份新鲜度(< 26h 视为正常;逐类各判各的:ihui_dev 与 keycloak 同轮产出,
#      两类各出一条身份,一类没备份与"读不到"分两格写 —— 见巡检段第 4 维注释)
# 异常写入 D:\DevEnv\logs\monitor-alerts.log(带时间戳)
#
# 2026-08-09 增强:报警消息自动附带【原因诊断】——
#   检测到异常时,自动收集 部署锁/最近构建时间/服务进程启动时间/隧道连通性,
#   在推送内容中给出最可能的原因标签,让你在告警邮件里一眼看懂:
#     [部署重启中-预期现象]   → 构建/部署正在进行,服务重启导致的短暂不可用
#     [服务进程异常]         → 进程不在/已退出,需人工介入
#     [公网隧道异常]         → 本地服务正常但公网连不上(Cloudflare 隧道问题)
#     [网络波动]             → 单次超时,本地服务正常
#
# 通知通道(2026-09-24 收口:唯一出口是「智汇通报」品牌邮件)
#   旧版在此文件内联了 Server酱 SendKey + PushPlus token + 企微机器人 webhook 三条第三方通道,
#   全部已删。删除依据(不是清理偏好,是实测失灵):
#     ① 三条通道都只发**纯文本**,用户投诉的"收到的邮件没有样式"正源于此类旁路;
#     ② Server酱 免费额度 5 条/天,monitor-alerts.log 里 "Server酱推送失败" 累计 5.5 万行,
#        今日实测返回 code=471「超过当天的发送次数限制[5]」——即巡检发现的 cdn(80)/api(8802)
#        异常**根本没有送达任何人**,通道看着在、实际是哑的;
#     ③ 密钥内联在脚本里(AGENTS.md §5d:密钥不入仓、不入脚本)。
#   邮件侧不设"每日 N 封"封顶:那是第三方免费配额时代的自保措施,自建 SMTP 没有该约束;
#   限制只按**告警身份**去重(见 $AlertRepeatHours),持续故障按周期重发并标注持续时长。
#   "部署重启中-预期现象"这一类抑制另有**时长上限**($ExpectedWindowGraceMinutes,默认 20 分钟):
#   没有上限的抑制等于永久豁免,而永久豁免的症状就是安静 —— 09-29 那场 2 小时 39 分的 API 崩溃循环
#   正是被无条件抑制掩掉的,判据在 alert-dedup.ps1 的 Test-AlertSuppressionGrace。
# 日志: D:\DevEnv\logs\monitor.log(NSSM AppStdout)
#
# 落点说明:本文件是**入库源**(deploy/win/),NSSM 服务 IHUI-MONITOR 的 AppParameters 指向
#   deploy/prod-bundle/monitor.ps1 —— 那是一份 gitignore 的转发壳(与 alert-webhook-bridge.cjs
#   同源做法)。此前 monitor.ps1 只存在于 gitignore 目录里,仓库无源、守门不可见、改一次需手工
#   拷一次,现已收口;换机/重装需重新写那份转发壳(三行,见 README)。
#
# 用法:
#   常驻     :由 IHUI-MONITOR 服务经转发壳拉起,不带参数
#   验一轮   :pwsh -File deploy/win/ihui-monitor.ps1 -Once -DryRun
#             (跑完整巡检 + 完整调用链,不真发信、不动服务的去重档案)
#   验到人   :pwsh -File deploy/win/ihui-monitor.ps1 -ProbeMail
#             (发一封【核验信】标题的品牌邮件;通知路径的唯一真凭据是"信到了且带版式")
#   环境变量 :IHUI_MONITOR_ALERT_LOG / IHUI_MONITOR_STATE_FILE / IHUI_MONITOR_UNDEL_FILE /
#             IHUI_MONITOR_BUILD_LOG_DIR / IHUI_MONITOR_REPEAT_HOURS /
#             IHUI_MONITOR_EXPECTED_WINDOW_GRACE_MIN / IHUI_MONITOR_MAIL_DRY_RUN /
#             IHUI_MONITOR_DISK_LETTER
#             —— 存在意义是让 -Once 自检与常驻服务**各写各的状态**;共用一份会互相吞告警
#             (自检把 sig 记进档案,服务随后巡检即判"已寄过",于是真故障静默)。
# =============================================================================
param(
    # -Once 跑完一轮巡检即退出:供人工/CI 验证通知链路用,不需要停服务。
    [switch]$Once,
    # -ProbeMail 不巡检,只发一封自检邮件并退出(0=已送达)。与 bridge 的 --mail-dry-run 同族:
    # 通知路径的唯一真凭据是"信到了且带版式",而这条只能实测,不能靠读代码断定。
    [switch]$ProbeMail,
    # -DryRun 配合 -Once / -ProbeMail:跑完整调用链(含派发器),但不真发信。用于"改了参数
    # 组装就想验"的场景,不消耗邮箱。
    [switch]$DryRun
)
$ErrorActionPreference = "Continue"

# 仓库根按 $PSScriptRoot 推导,不写死盘符:本仓从 G: 迁到 D: 时,写死绝对路径的脚本集体失效过
# 一次(AGENTS.md 顶部说明)。推导收敛到唯一实现 ihui-root-common.ps1(与 install-*-service.ps1
# 同一份判据,禁止各写一遍 Split-Path 向上爬):$env:IHUI_ROOT 覆盖 → 自本文件目录逐级向上找
# package.json → git toplevel → 回落旧根。旧版是"向上爬两层 + 手工 Test-Path 回落字面量"
# 的半吊子版本:盘符回萔回 D:\IHUI-AI,换机后解析出另一个根。
. (Join-Path $PSScriptRoot 'ihui-root-common.ps1')
$Root = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot

# 运行态路径一律可被环境变量覆盖:否则 -Once 自检会写进服务的去重档案与告警日志,
# 自检与服务互相吞告警(互相以为"对方已发过")。
function EnvOr([string]$name, [string]$default) {
  $v = if (Test-Path "env:$name") { (Get-Item "env:$name").Value } else { $null }
  if ($v) { return $v }
  return $default
}

$alertLog = EnvOr 'IHUI_MONITOR_ALERT_LOG' 'D:\DevEnv\logs\monitor-alerts.log'

# 诊断用路径
$deployLockDir = Join-Path $Root '.deploy.lock'                    # 部署并发锁(存在=有部署/构建在跑)
# 构建日志目录:与 scripts/build-next-prod.ps1 的 $LogDir 同址。旧值写的是
# "D:\IHUI-AI\.trae-cn\tmp\next-build-node22\logs" —— 该目录在本机从不存在,于是
# Get-LastBuildTime 恒返回 $null,"最近构建于…"这条诊断分支**一直是死的**(不是偶尔不准)。
$buildLogDir = EnvOr 'IHUI_MONITOR_BUILD_LOG_DIR' (Join-Path $Root '.ihui-agent/tmp/next-build-node22/logs')
# 2026-10-28 web 蓝绿:8801 的监听者是 IHUI-WEB-ROUTER,真正出页面的是 BLUE(8851)/GREEN(8852)。
# $webSvcName 由「IHUI-WEB」改为 router —— 旧名是已退役的单实例(见 service-auto-restart.json
# 的 excluded 条目)。这里的名字只用于诊断文案与重启检测取 StartTime,端口判据本身走 Test-PortL,
# 所以改名的收益是"报出来的服务名与实际监听者一致",不是修判据。
$webSvcName     = "IHUI-WEB-ROUTER"; $apiSvcName = "IHUI-API"; $aiSvcName = "IHUI-AI-SERVICE"
$webColorSvcNames = @("IHUI-WEB-BLUE", "IHUI-WEB-GREEN")
# 2026-10-28 蓝绿:`api(8802)` 的监听者是 IHUI-API-ROUTER,真正干活的是 BLUE(8842)/GREEN(8843)。
# $apiSvcName 保留为**旧单实例回滚形态**的名字:蓝绿在位时它在 SERVICE_DEMAND_START 下是停止态,
# 属预期,不能拿来判"API 挂了"。
$apiRouterSvcName = "IHUI-API-ROUTER"; $apiColorSvcNames = @("IHUI-API-BLUE", "IHUI-API-GREEN")

# ── 邮件出口配置(与 ihui-deploy.ps1 / alert-webhook-bridge.cjs 同源)──────────────
$NotifyEmailTo       = EnvOr 'ALERT_EMAIL_TO' 'lizong@aizhs.top'
$BrandNotifyScript   = Join-Path $Root 'apps\api\scripts\notify-deploy-failure.ts'
$BrandTsxEntry       = Join-Path $Root 'apps\api\node_modules\tsx\dist\cli.mjs'
$BrandNotifyMsgDir   = Join-Path $Root '.ihui-agent\tmp\monitor-notify'
# 去重状态与"未送达"标记放仓库外(与 bridge 同目录):本脚本由 NSSM 以 LocalSystem 跑,
# 且这些是运行态,不是产物。
$MonitorStateFile    = EnvOr 'IHUI_MONITOR_STATE_FILE' 'D:\DevEnv\state\ihui-monitor-state.json'
$UndelFile           = EnvOr 'IHUI_MONITOR_UNDEL_FILE' 'D:\DevEnv\state\ihui-monitor-UNDELIVERED.json'
# 开机自检窗口(2026-11-29 立):ihui-boot-guard.ps1 在开机后逐步拉起/验证服务(最长约 3 分钟)。
# 窗口内 web/api 短暂不可用是预期过程,监控不得按"故障"连发邮件。
# 只抑制 phase=starting 且开机 10 分钟内;窗口结束/失败/超时一律照常放行。
$BootProgressFile    = EnvOr 'IHUI_MONITOR_BOOT_FILE' 'D:\DevEnv\state\boot-progress.json'
$BootQuietMaxMinutes = [int](EnvOr 'IHUI_MONITOR_BOOT_QUIET_MIN' '10')
# 族级窗口状态(2026-11-03 立):与部署环共用同一份(族名带「监控告警:」/「部署告警:」前缀,天然分槽)。
# 判据在 scripts/lib/alert-family-gate.mjs;本文件只产族名与调用 PS 桥 alert-dedup.ps1。
$AlertFamilyStateFile = EnvOr 'IHUI_MONITOR_FAMILY_STATE_FILE' (Join-Path $Root '.ihui-agent\state\alert-family-window.json')
$MailDryRun          = (EnvOr 'IHUI_MONITOR_MAIL_DRY_RUN' '') -eq '1'
if ($DryRun) { $MailDryRun = $true }
# 同一告警身份的重发周期(小时)。这是**按身份去重**,不是总量封顶 —— 没有任何"每日 N 封"
# 计数闸(成因见文件头)。5 分钟一轮巡检若按轮次发,一条持续故障一天就是 288 封。
$AlertRepeatHours    = [double](EnvOr 'IHUI_MONITOR_REPEAT_HOURS' '24')
# "按预期现象抑制"的时长上限(分钟)。09-28 我加抑制时只写了"这一轮不寄",没写"最多不寄多久",
# 于是 22:17:49→00:57:11 那场 API 崩溃循环被每轮 [INFO] 掩了 2 小时 39 分(成因与判据见 alert-dedup.ps1 的
# Test-AlertSuppressionGrace)。默认 20 分钟 = 4 轮巡检:一次正常换流窗口实测 6-9 秒拒连,
# 最慢的整包重建也远短于此,所以连续 20 分钟仍报"部署重启中"只可能是别的东西坏了。
$ExpectedWindowGraceMinutes = [int](EnvOr 'IHUI_MONITOR_EXPECTED_WINDOW_GRACE_MIN' '20')

# 被检盘卷按配置定(2026-10-17 立,替换旧 `(Get-Location).Drive.Name`)。
# 取证(2026-10-17 本机现读 `nssm get IHUI-MONITOR`,只读未改):
#   Application   = C:\windows\System32\WindowsPowerShell\v1.0\powershell.exe
#   AppParameters = -NoProfile -ExecutionPolicy Bypass -File D:\DevEnv\ihui-prod\deploy\prod-bundle\monitor.ps1
#   AppDirectory  = D:\DevEnv\ihui-prod\deploy\prod-bundle   (NSSM 把服务 cwd 设到这里)
# 旧实现的"检哪个卷"由进程当前目录决定:服务在跑时恰好等于 AppDirectory 所在盘(本机 D),
# 而人工 -Once 验一轮取的是终端 cwd —— 启动形态不同 ⇒ 身份里的 `卷=` 字段不同 ⇒ 同一次满盘
# 占多个身份槽、4h 去重结构上失效(与 Get-DiskFreeTier 头注那族"实时抖动量进身份"同型缺陷,
# 这一格的抖动量是"盘符随 cwd 漂")。AppDirectory=D 是部署现状,不是配置语义,不能当判据。
# 配置语义 = 告警落点所在卷:alertLog / 去重档案 / 备份归档所在卷满了,监控自己先哑。
# 默认取 $alertLog 的盘符,可用 IHUI_MONITOR_DISK_LETTER 显式覆盖;两者都取不到 ⇒ 磁盘维
# 在巡检段显式落"未判定"(§0.3,不回落进程 cwd,也不折成"磁盘正常")。
$MonitoredDrive = EnvOr 'IHUI_MONITOR_DISK_LETTER' ''
if (-not $MonitoredDrive) {
  $q = Split-Path $alertLog -Qualifier   # 形如 'D:'
  if ($q) { $MonitoredDrive = ($q -replace '[:\\]', '') }
}

function Log($m) { "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] $m" | Add-Content $alertLog -Encoding utf8 }

# ── 去重实现只有一份(alert-dedup.ps1,与本文件同目录)────────────────────────────
# 2026-09-28 起本文件的 Test-AlertDue 退化成**适配器**:去重逻辑住在共享模块里。
# 立因:部署环与监控两侧各写过一遍"按签名去重",而两份共用同一条致命结构缺陷 ——
# 状态文件只有一个槽,于是同一故障的两条措辞交替出现时互相抹掉对方的时间戳,
# 4h 窗口结构上永不命中(实测 48h 寄出 47 封)。两处各写一遍必然漂开,故收成一份。
. (Join-Path $PSScriptRoot 'alert-dedup.ps1')

# ── 并发锁判据:与 ihui-deploy-loop.ps1 / ihui-deploy.ps1 **共用同一份实现**
#    (deploy-lock-common.ps1)。2026-10-04 接入,理由见 Get-Diagnosis 第 1 分支的注释:
#    此前本脚本裸 Test-Path,把"锁文件在盘上"当成"真有部署在跑",而部署崩在收尾之前
#    留下的锁永不过期 ⇒ 每轮巡检都自称"部署重启中"并据此抑制真告警。
#    找不到就大声死,不得退回裸 Test-Path 继续跑(同 ihui-deploy-loop.ps1:98-104 的处置):
#    静默退回旧判据 = 把本条修复变成一个永远不生效的选项。
$LockCommon = Join-Path $PSScriptRoot 'deploy-lock-common.ps1'
if (-not (Test-Path -LiteralPath $LockCommon)) {
    Write-Host "FAIL  缺少并发锁判据:$LockCommon(监控拒绝启动,不退回裸 Test-Path 判据)"
    exit 1
}
. $LockCommon

# ── 部署窗口状态(2026-10-26 立)──────────────────────────────────────────────────
# 部署侧显式写、本侧只读的唯一"部署进行中"信号。立因:锁 pid / build log mtime /
# 服务进程 StartTime 三条旧判据都有盲区(见 deploy-window-common.ps1 头注),部署窗口内
# 照样寄信。状态文件不存在 ⇒ 退回旧判据(新代码尚未部署过的机器);文件在盘上 ⇒
# 以它为准,不再让旧判据把已失败/已回滚的部署误判成"部署中"。
# 模块缺失只禁用窗口判定,不阻断监控启动 —— 监控沉默比多寄一封严重得多。
$DeployWindowEnabled = $false
$DeployWindowFile = ''
$DeployWindowStaleMinutes = 10
$DeploySettleMinutes = 15
$DeployWindowModule = Join-Path $PSScriptRoot 'deploy-window-common.ps1'
if (Test-Path -LiteralPath $DeployWindowModule) {
  . $DeployWindowModule
  $DeployWindowEnabled = $true
  $DeployWindowFile = Get-IhuiDeployWindowPath
} else {
  Log "WARN  缺少 deploy-window-common.ps1,部署窗口判定禁用(退回锁/构建/进程三条旧判据)"
}

function Resolve-NodeExe {
  # NSSM(LocalSystem)服务上下文的 PATH 常常没有 node,Get-Command 落空后必须按绝对路径兜底。
  $cmd = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($cmd -and (Test-Path $cmd.Source)) { return $cmd.Source }
  foreach ($p in @('D:\DevEnv\runtimes\node\node.exe', 'C:\Program Files\nodejs\node.exe')) {
    if (Test-Path $p) { return $p }
  }
  return $null
}

function Protect-NotifyOutput {
  # 转日志前截断 + 脱敏:契约脚本自身不打印密钥,但 node 崩溃时会把 .env 片段/整条命令行倒进
  # stderr,含 key/token/secret/pass 字样的行一律不落运维日志。
  param($Raw)
  if (-not $Raw) { return '(无输出)' }
  $lines = (($Raw | ForEach-Object { "$_" }) -split "`r?`n") | ForEach-Object {
    if ($_ -match '(?i)(api[_-]?key|token|secret|passw|pass\b|authorization|bearer)') { '[已脱敏]' } else { $_ }
  }
  $s = ($lines -join ' / ').Trim()
  if ($s.Length -gt 300) { $s = $s.Substring(0, 300) + '…(截断)' }
  return $s
}

function Invoke-BrandMail {
  # 邮件的唯一出口。返回 $true = 已送达(派发器 --strict 下 exit 0 即成功)。
  # -Plain = 同一传输层但不套品牌模板,只由 Send-Alert 在品牌通道失败后作降级用。
  param([string]$Subject, [string]$BodyText, [switch]$Plain)
  $node = Resolve-NodeExe
  if (-not $node) { Log "MAIL 未送达:node.exe 未找到(PATH 与绝对路径兜底均落空)"; return $false }
  if (-not (Test-Path $BrandTsxEntry)) { Log "MAIL 未送达:tsx 入口不存在 $BrandTsxEntry"; return $false }
  if (-not (Test-Path $BrandNotifyScript)) { Log "MAIL 未送达:通知脚本不存在 $BrandNotifyScript"; return $false }
  $msgFile = $null
  try {
    if (-not (Test-Path $BrandNotifyMsgDir)) { New-Item -ItemType Directory -Path $BrandNotifyMsgDir -Force | Out-Null }
    # 多行中文正文必须走 --message-file(命令行参数还要过一层 GBK 控制台代码页);写入必须无
    # BOM —— 5.1 的 Set-Content -Encoding utf8 带 BOM,BOM 会排在正文第一个字符前。
    $text = if ($Plain) { "[降级纯文本]`n$BodyText" } else { $BodyText }
    $msgFile = Join-Path $BrandNotifyMsgDir "$((Get-Date).ToString('yyyyMMdd-HHmmss-fff')).txt"
    [System.IO.File]::WriteAllText($msgFile, $text, [System.Text.UTF8Encoding]::new($false))
    $argv = @($BrandTsxEntry, $BrandNotifyScript,
      '--to', $NotifyEmailTo, '--title', $Subject, '--severity', 'critical',
      '--source', 'ihui-monitor', '--message-file', $msgFile, '--strict')
    if ($Plain) { $argv += '--plain' }
    if ($MailDryRun) { $argv += '--dry-run' }
    # 5.1 下原生命令写 stderr + EAP=Stop 会抛 NativeCommandError,把"按退出码判定"变成"按异常
    # 判定",成功发送也可能被误判成失败并触发一次重复的 --plain 降级。PS7 下这句无害。
    $prevEap = $ErrorActionPreference
    try {
      $ErrorActionPreference = 'Continue'
      $out = & $node @argv 2>&1
      $code = $LASTEXITCODE
    } finally {
      $ErrorActionPreference = $prevEap
    }
    if ($code -eq 0) { return $true }
    Log "MAIL 通道未送达(exit=$code): $(Protect-NotifyOutput $out)"
    return $false
  } catch {
    Log "MAIL 通道调用异常: $(Protect-NotifyOutput $_.Exception.Message)"
    return $false
  } finally {
    if ($msgFile) { Remove-Item -LiteralPath $msgFile -Force -ErrorAction SilentlyContinue }
  }
}

function Test-AlertDue {
  # 适配器:判定住在共享模块 alert-dedup.ps1 的 Test-AlertDueByIdentity(**按签名分槽**持久)。
  # 保留这个函数名与 { Due; Note } 返回形态,是为了不改上面 Send-Alert 那一处调用点;
  # 真正的缺陷修复在模块里 —— 旧实现在此处自持"单槽"状态,是 47 封/48h 的成因。
  param([string]$Sig)
  return Test-AlertDueByIdentity -Sig $Sig -StateFile $MonitorStateFile -RepeatHours $AlertRepeatHours
}

# ── 告警身份的档位判据(2026-10-17 立,纯函数:不打日志、不取盘、无副作用)────────────
# 为什么必须有这一层:本脚本每 300 秒一轮(见扫描段 Start-Sleep),而磁盘剩余读数**每轮都在变**;
# 把实时读数写进身份串 = 每轮一个新身份 = $AlertRepeatHours(4h)结构上永不命中 —— 与
# alert-dedup.ps1 头注记的"48h 寄出 47 封"、ihui-deploy.ps1 的 Note-MigrateFailure
# (旧 `$sig = "$reason|$pendingTxt"`)是同一条缺陷(第三型:去重身份里放实时抖动的量)。
# 正解只有档位化:身份只留"落到哪一档",实时读数进正文
# (见 Send-Alert 的 $detail)。跨档 ⇒ 新身份当场重报;同档持续 ⇒ 由 4h 窗压住。
# [2026-10-26 G-44 监控腿] "跨档必重报"这一条自本日起要按归一后的串读:身份面改走模块单源
# (Get-AlertIdentitySig → ConvertTo-AlertStableText 会把裸数字折成 <n>)之后,
#   · 磁盘两档 'lt1GB' 与 '1-10GB' 归一后是 'lt<n>GB' 与 '<n>-<n>GB' ⇒ 仍然不同串,跨档照旧重报;
#   · 备份"缺 N 班"的班号是裸数字 ⇒ 归一后并成 '缺<n>班' 一个串,**跨班不再另开槽**。
# 这一格是本票已知且被取证钉住的代价(harness 13k/13l),不是漏网:跨班最快也要 24h 后才发生,
# 恒大于 $AlertRepeatHours 的 4h 窗 ⇒ 跨班那一轮仍然寄信,只是判定名从 due-new 变 due-repeat,
# 主题与正文里的实际班号不受影响(展示面与身份面已分家,见 Send-Alert)。真要在跨班瞬间另开槽,
# 出路是在 deploy/win/alert-dedup.ps1 的 Get-AlertCategory 给监控族登记固定枚举(交主席,本席不动单源)。
function Get-DiskFreeTier {
  # 磁盘剩余(GB)→ 阈值档位标签。边界**不新造数**,两处都是现读既有阈值:
  #   · 10GB = 本文件巡检阈值(扫描段 "<10GB";文件头 :11「磁盘剩余(阈值 10GB)」;
  #     同值另见 deploy/scripts/prod-bundle/health-check.ps1:156「磁盘剩余 < 10GB(危险…)」)
  #     —— 10GB 这一档留在调用点当**闸门**(与改动前逐字同判),不在这函数里重复。
  #   · 1GB  = scripts/git-push-guard.mjs:414 `DISK_MIN_FREE_BYTES = 1 * 1024 * 1024 * 1024`
  #     (:427 现读文案「磁盘剩余空间仅 XGB(<1GB),拒绝推送:满盘环境会让 worker 无声崩死」)
  #     —— 同一条生产链上"磁盘剩余"这一维已有的第二档,即"满盘级"。
  # ⇒ 告警面档 = 'lt1GB' / '1-10GB';任务书举例的 20GB/50GB 在本仓没有出处,故不采。
  param([double]$FreeGB)
  if ($FreeGB -lt 1) { return 'lt1GB' }
  return '1-10GB'
}

function Get-BackupMissedShifts {
  # 备份超龄小时数 → "已错过几班每日备份"(整数档号)。边界同样只用现读数:
  #   · 26h = 本文件既有阈值(文件头 :12「数据库备份新鲜度(< 26h 视为正常;逐类各判各的…)」)
  #   · 24h = 备份节奏「启动即备份一次 → 每天 03:00 执行一次备份」
  #           (deploy/win/ihui-pg-backup-scheduler.ps1:8 现读;失败轮 30 分钟重试最多 4 次
  #            ≈2 小时后"仍失败则等下一班 03:00",同文件 :9 ⇒ 一轮缺失的判定粒度是一班,不是一小时)
  # ⇒ 档 = 1 + floor((ageH - 26) / 24);26+24=50h 这一"最坏空窗"本就是仓内既有表述
  #   (PROJECT_PLAN.md:4355「阈值本身(最坏 ~50h 无备份的空窗)属生产 RPO 取向,归用户定,本票不动」)。
  # 用"缺几班"而不是小时数当身份:班号在小范围内是整数常量,同一次断链的连续几轮读数不再产生新身份。
  param([double]$AgeHours)
  return [int](1 + [math]::Floor(($AgeHours - 26) / 24))
}

# ── 档位串(逐项告警的**展示面** = 喂给身份层的输入)拼装唯一出口(2026-10-17 立;与上面两枚
#    档位函数同一条纯函数纪律:不取盘、不打日志、无副作用)。镜像测试按 §22c 从本文件源码抽出这些
#    函数体离线喂输入,测试内不得手抄判据。
#    共同规矩:实时抖动的量只进 Send-Alert 的 $detail(正文),档位串里只留固定类别/档位。
#    [2026-10-26 票 G-44 监控腿] 小节标题从"身份串"改成"档位串"的理由:这些串**不再直接拿去当
#    去重身份用** —— 身份面自本日起只由下方 Get-MonitorAlertIdentity(透传共享模块的
#    Get-AlertIdentitySig)产出,这里保留的固定类别/档位只是它的输入。此前全仓两把身份尺
#    (部署侧已改档、监控侧仍吃整条文案),违反 §0.6 单一真相源,故把监控这侧也收到同一个出口。──────
function Get-DiskAlertSig {
  # 磁盘告警身份:只含 档位+卷标(两者都不随轮次抖)。实时剩余量进 $alertDetail。
  param([string]$Tier, [string]$Volume)
  return "磁盘剩余 档=$Tier 卷=$Volume"
}

function Get-UrlProbeCode {
  # 2026-12-03 根治:公网探测器不再用 Invoke-WebRequest。
  # 实测(本机):PowerShell 5.1 的 IWR 对 bsm.aizhs.top 回 502、对 api.aizhs.top/api/health
  # 回 502,而同一秒 curl.exe 带浏览器 UA 的 GET 回 200 —— 站点是好的,是 PS 的
  # TLS/UA/代理栈被边缘 WAF 判成异常。监控据此报"访问异常"就是纯假警报。
  # 判据:先 curl HEAD(轻量),HEAD 被 405/502/000 拒时回退 curl GET(仅小端点会走到这里)。
  # --noproxy '*' 绕开本机 7897 代理,避免代理自身故障冒充站点故障。
  param([string]$Url, [int]$TimeoutSec = 15)
  $ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  $curl = (Get-Command curl.exe -ErrorAction SilentlyContinue).Source
  if ($curl) {
    $head = & $curl -A $ua --ssl-no-revoke -I -L --noproxy '*' -s -o NUL -w '%{http_code}' --max-time $TimeoutSec $Url 2>$null
    if ($LASTEXITCODE -eq 0 -and "$head" -match '^\d{3}$' -and [int]$head -lt 400) { return [int]$head }
    $get = & $curl -A $ua --ssl-no-revoke -L --noproxy '*' -s -o NUL -w '%{http_code}' --max-time ([Math]::Max($TimeoutSec, 40)) $Url 2>$null
    if ($LASTEXITCODE -eq 0 -and "$get" -match '^\d{3}$') { return [int]$get }
    return 'ERR'
  }
  try {
    $r = Invoke-WebRequest -Uri $Url -UseBasicParsing -UserAgent $ua -TimeoutSec $TimeoutSec -ErrorAction Stop
    return [int]$r.StatusCode
  } catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    return 'ERR'
  }
}

function Get-CdnAssetProbeCode {
  # 2027-01-01 深挖:公网 CDN 资源探针不能只看 HTTP 状态码 <400 —— 边缘/反代若回 200 HTML 错误页
  # 或空/占位图,只看状态码会误判健康(与 API ops-watch 同一口径)。这里按资源类型校验最终响应:
  # /remote-images/* 必须 2xx + Content-Type image/* + 响应体 ≥512B;
  # /remote-locales/* 必须 2xx + text/plain + 响应体 ≥1024B。校验不过统一按 ERR 走三次确认。
  param([string]$Url, [int]$TimeoutSec = 15)
  $ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'
  $curl = (Get-Command curl.exe -ErrorAction SilentlyContinue).Source
  if (-not $curl) { return (Get-UrlProbeCode -Url $Url -TimeoutSec $TimeoutSec) }
  $tmp = Join-Path ([System.IO.Path]::GetTempPath()) ('ihui-cdn-probe-' + [guid]::NewGuid().ToString('N') + '.tmp')
  try {
    $meta = & $curl -A $ua --ssl-no-revoke -L --noproxy '*' -s -o $tmp -w '%{http_code}|%{content_type}|%{size_download}' --max-time ([Math]::Max($TimeoutSec, 20)) $Url 2>$null
    if ($LASTEXITCODE -ne 0 -or "$meta" -notmatch '^(\d{3})\|([^|]*)\|(\d+)$') { return 'ERR' }
    $code = [int]$Matches[1]
    $ct = ([string]$Matches[2]).ToLowerInvariant()
    $size = [int64]$Matches[3]
    if ($code -lt 200 -or $code -ge 300) { return $code }
    if ($Url -match '/remote-images/') {
      if ($ct -notlike 'image/*' -or $size -lt 512) { return 'ERR' }
    } else {
      if ($ct -notmatch '^text/plain' -or $size -lt 1024) { return 'ERR' }
    }
    return $code
  } catch {
    return 'ERR'
  } finally {
    Remove-Item -LiteralPath $tmp -Force -ErrorAction SilentlyContinue
  }
}

function Get-MonitorUrlProbeCode {
  # CDN 资源走内容校验探针,其余 URL 沿用轻量状态码探针。
  param([string]$Url, [int]$TimeoutSec = 15)
  if ($Url -match '/remote-(images|locales)/') { return (Get-CdnAssetProbeCode -Url $Url -TimeoutSec $TimeoutSec) }
  return (Get-UrlProbeCode -Url $Url -TimeoutSec $TimeoutSec)
}

function Get-UrlAlertSig {
  # 公网 URL 告警身份:同一 URL 恒为一个身份"访问异常"。旧形 "$u → $code2" 把状态码进身份,
  # 实测同一条 URL 因 ERR 与 502 两种读数同时占着两个身份槽(去重档案现读),每轮换读数措辞
  # 就换身份 ⇒ 4h 窗结构上永不命中。4xx/5xx/ERR 对收信人是同一个事实"这条 URL 的公网访问
  # 坏了",成因差异归正文($alertDetail 带首次/重测原始码),不归身份。
  param([string]$Url)
  return "$Url → 档=访问异常(连续3次确认)"
}

function Get-CloudflaredAlertSig {
  # 隧道服务告警身份:固定类别"非Running"。旧形把状态词进身份(实时 $($cf.Status):Stopped /
  # Paused / StartPending 随取样时机漂,一次宕动可占多槽)。实时状态词只进 $alertDetail。
  return "Cloudflared 服务 档=非Running(公网入口将不可达)"
}

function Get-BackupAlertSig {
  # 备份超龄告警身份:只含 类别+缺几班(都不随轮次抖)。备份文件名与实测小时数进 $alertDetail。
  param([string]$Kind, [int]$Shifts)
  return "备份超龄 类别=$Kind 档=缺$Shifts 班(>26h)"
}

function Get-BackupAbsentAlertSig {
  # 某一类备份"一个文件都没有"的告警身份:只含类别(常量,不随轮次抖)。备份目录与匹配式进
  # $alertDetail。它与 Get-BackupAlertSig 是**两格判据**,不得并成一格:
  #   本函数 = 枚举成功且结果为零个文件 ⇒ 真没备份(红);
  #   "目录取不到 / 枚举抛错 / 最新时刻读不出" = 判不出 ⇒ 只落日志喊「未判定」,既不红也不绿。
  # 身份必须带类别:两类共用一条常量时,一类没备份会被另一类顶掉(去重只认一个身份)。
  param([string]$Kind)
  return "无数据库备份文件 类别=$Kind"
}

function Get-MonitorAlertIdentity {
  # ── 监控侧告警身份的**唯一出口**(2026-10-26 立,票 G-44 的监控腿)──────────────────
  # 这里**不拼任何字符串**:整条职责就是把逐项档位串透传给共享模块 alert-dedup.ps1 的
  # Get-AlertIdentitySig(类别 + 归一化病因),与部署侧 ihui-deploy.ps1 吃的是同一把尺(§0.6)。
  # 立因(现读,不是假想):此前 Send-Alert 的逐项身份就是**折叠过空白的那一条文案本身**,
  # 于是"这条文案里有没有实时读数"全靠人记得调用上面那批档位函数 —— 那层保护是散文,不是器物。
  # 下一个新增告警只要忘了分档、把轮次/条数/时刻/sha/盘符路径拼进文案,就又是一次"每轮换一槽 ⇒
  # 去重窗结构上永不命中"(alert-dedup.ps1 头注的 48h/47 封、ihui-monitor 磁盘档的旧形同族)。
  # 走单源之后,那种文案里的读数会被 ConvertTo-AlertStableText 当场折成 <n>/<ts>/<path>/<hex>。
  # 与展示面的分工(与 ihui-deploy.ps1 的 Invoke-FailNotify 同构,见 Send-Alert 本体):
  #   · 身份面 = 本函数 ⇒ 只进 Test-AlertDue / Test-AlertSuppressionGrace / 清偿档的键位;
  #   · 展示面 = 逐项文案原样 ⇒ 进主题、正文、日志,给人看的仍然是"缺2 班"这种实测档位,
  #     绝不能把归一后的 <n> 占位符寄到人邮箱里。
  # 纯函数纪律同上面那批:不取盘、不打日志、无副作用;函数体注释里不出现花括号(镜像测试按大括号
  # 配平从本文件抽函数原文离线喂输入)。
  param([string]$Item)
  return Get-AlertIdentitySig -Message $Item
}

function Get-MonitorAlertFamily {
  # ── 监控告警的**族名**(2026-11-03 立)────────────────────────────────────────────
  # 立因(取证席实测):此前 Send-Alert 只按 Get-MonitorAlertIdentity 的**全串 URL** 去重,
  # `<URL> 访问异常 → 档=…` 里 URL 的 query/协议/连续确认次数每轮都在变,同一 path 状态一翻面
  # 就换身份 ⇒ 4h 窗结构上永不命中;最近 1h 实测寄出 6 封,24h 12 封。
  # 族名口径(与任务口径一致):
  #   · URL 项 ⇒ 「监控告警:地址=<host><path>」:只留 host+path,**query/状态词/确认次数一律丢掉**;
  #     带 host 是为了不让 aizhs.top/ 与 bsm.aizhs.top/ 这两个不同入口在根路径上互相误伤
  #     (只取 path 会把两者都折成 '/',一处坏压住另一处)。
  #   · 非 URL 项 ⇒ 「监控告警:」+ 既有身份签名去掉病因(类别+归一化骨架),磁盘卷/端口名/
  #     备份类别仍各自成族 —— 不同故障不互相误伤。
  # 纯函数纪律同上面那批:不取盘、不打日志、无副作用;函数体注释里不出现花括号。
  param([string]$Item)
  $s = ($Item -replace '\s+', ' ').Trim()
  if ($s -match '^https?://([^/\s|]+)(/[^\s|?]*)?') {
    $hostName = $matches[1].ToLowerInvariant()
    $path = $matches[2]
    if (-not $path) { $path = '/' }
    $path = ($path -replace '[)\]>]+$', '')
    if ($path.Length -gt 120) { $path = $path.Substring(0, 120) }
    return "监控告警:地址=$hostName$path"
  }
  $sig = Get-MonitorAlertIdentity -Item $s
  $sig = ($sig -replace '\|病因=.*$', '')
  if ($sig.Length -gt 200) { $sig = $sig.Substring(0, 200) }
  return "监控告警:$sig"
}

function Write-Undelivered {
  # 两条通道都失败时必须**留下响声**:过去 Server酱静默失败 5.5 万行,期间没有任何人收到告警。
  param([string]$Subject, [string]$BodyText, [string]$Why)
  $rec = @{ at = (Get-Date).ToString('o'); to = $NotifyEmailTo; subject = $Subject; reason = $Why; body = $BodyText }
  try {
    $dir = Split-Path $UndelFile -Parent
    if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
    $json = ConvertTo-Json $rec -Depth 4
    [System.IO.File]::WriteAllText($UndelFile, $json, [System.Text.UTF8Encoding]::new($false))
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] 邮件两条通道均未送达,已写 $UndelFile" -ForegroundColor Red
  } catch {
    Write-Host "[$(Get-Date -Format 'HH:mm:ss')] 邮件未送达且 UNDELIVERED 标记也写失败: $($_.Exception.Message)" -ForegroundColor Red
  }
}

function Send-MailAlert {
  # 供巡检与自检共用:先品牌模板,失败再 --plain 降级,两条都失败写 UNDELIVERED。
  param([string]$Subject, [string]$BodyText)
  # $MailDryRun 时**照样走完 Invoke-BrandMail**(只是 argv 多带 --dry-run,派发器组装完不发信),
  # 早退会让"未发信"变成"未调用" —— 那正是本开关要验的那一段链路,不能跳。
  # 但结论措辞必须分开:dry-run 下 exit 0 只代表组装通过,写成"已送达"就是假结论。
  $verdict = if ($MailDryRun) { '[dry-run] 组装与调用链通过(未发信)' } else { '已送达' }
  if (Invoke-BrandMail -Subject $Subject -BodyText $BodyText) {
    if (-not $MailDryRun) { Remove-Item -LiteralPath $UndelFile -Force -ErrorAction SilentlyContinue }
    Log "MAIL $verdict $NotifyEmailTo (品牌模板)"
    return $true
  }
  Log "MAIL 品牌模板通道失败,转 --plain 降级重试"
  if (Invoke-BrandMail -Subject $Subject -BodyText $BodyText -Plain) {
    if (-not $MailDryRun) { Remove-Item -LiteralPath $UndelFile -Force -ErrorAction SilentlyContinue }
    Log "MAIL $verdict $NotifyEmailTo (降级纯文本)"
    return $true
  }
  if ($MailDryRun) {
    Log "MAIL [dry-run] 两条通道均未通过(未发信,故不写 UNDELIVERED 标记): $Subject"
    return $false
  }
  Write-Undelivered -Subject $Subject -BodyText $BodyText -Why '品牌模板与降级纯文本两条通道均未送达'
  Log "MAIL 发送失败:两条通道均未送达 $NotifyEmailTo"
  return $false
}

function Test-PortL($port) {
  return [bool](netstat -ano | Select-String ":$port\s" | Select-String "LISTENING")
}

# 取某端口监听进程的 PID(无则返回空)
function Get-PortPid($port) {
  $line = netstat -ano | Select-String ":$port\s" | Select-String "LISTENING" | Select-Object -First 1
  if ($line) {
    $parts = $line.Line.Trim() -split '\s+'
    return $parts[-1]
  }
  return $null
}

# 最近构建时间(返回 "MM-dd HH:mm" 或空)
function Get-LastBuildTime {
  $log = Get-ChildItem "$buildLogDir\next-build-node22-*.log" -ErrorAction SilentlyContinue |
    Sort-Object LastWriteTime -Descending | Select-Object -First 1
  if ($log) { return $log.LastWriteTime.ToString("HH:mm") }
  # 2026-10-26 修正:旧实现在这里回落到 deploy-loop.log 的 mtime,而部署环**每 60 秒轮询一次
  # 都要写那份日志** ⇒ "最近 15 分钟有构建"恒真,所有告警都被按部署中压住(09-28 事故同型)。
  # 现只认 build log;部署环是否在跑由显式部署窗口回答,不再从日志 mtime 猜。
  return $null
}

# 生成【原因诊断】段:根据当前状态推断最可能原因
function Get-ServiceProcessStartTime {
  # 取服务当前进程的启动时刻;取不到(服务没跑 / pid 为 0 / 进程已退出)一律返回 $null,
  # 由调用方按"判不出"处理 —— 判不出不得当成"刚重启过",否则等于给真故障发免死金牌。
  param([string]$ServiceName)
  try {
    $svc = Get-CimInstance Win32_Service -Filter "Name='$ServiceName'" -ErrorAction Stop
    if (-not $svc -or -not $svc.ProcessId -or [int]$svc.ProcessId -eq 0) { return $null }
    $p = Get-Process -Id ([int]$svc.ProcessId) -ErrorAction Stop
    return $p.StartTime
  } catch {
    return $null
  }
}

function Get-Diagnosis {
  param($WindowState = $null)
  $lines = @()
  $now = Get-Date

  # 0) 显式部署窗口优先(2026-10-26 立):部署侧写、本侧只读。
  #    Suppress  = 窗口进行中或成功后 settle 期 ⇒ 部署相关告警按预期现象暂存。
  #    文件在盘上但不抑制 = 部署已失败/回滚/心跳失联/成功 settle 已过 ⇒ 这一轮**不得**再回落到
  #    下面三条旧判据:失败部署同样会留下新锁、新 build log、刚启动的服务进程,旧判据会把
  #    "该立刻喊人的失败"重新压成"部署中"。判据只有一个真相。
  $win = $WindowState
  if ($null -eq $win -and $DeployWindowEnabled) {
    $win = Get-IhuiDeployWindowState -Path $DeployWindowFile -StaleMinutes $DeployWindowStaleMinutes
  }
  $legacyOk = $true
  if ($win -and $win.Suppress) {
    $lines += "[部署重启中-预期现象] $($win.Reason) | 部署相关告警暂存,失败/回滚/心跳失联会立即放行"
    return ($lines -join "`n")
  }
  if ($win -and $win.Authoritative) {
    $legacyOk = $false
    $lines += "[部署窗口已结束不抑制] $($win.Reason) | 不再用锁/构建/进程启动时间推断部署状态,真实故障照报"
  }

  $deployLockExists = Test-Path $deployLockDir
  $lastBuild = Get-LastBuildTime
  $buildAgeMin = $null
  if ($lastBuild) {
    $bt = [datetime]::ParseExact((Get-Date -Format 'yyyy-MM-dd') + " $lastBuild", "yyyy-MM-dd HH:mm", $null)
    # Get-LastBuildTime 只给 "HH:mm"。跨零点时(昨晚 23:50 构建、现在 00:20)按今天拼会拼出
    # 一个未来时间 → 时长为负 → 下面 -le 15 命中并打出"约 -1430 分钟前"这种自相矛盾的结论。
    if ($bt -gt $now) { $bt = $bt.AddDays(-1) }
    $buildAgeMin = [math]::Round(($now - $bt).TotalMinutes, 0)
  }

    # 1) 部署锁存在 → 正在构建/部署(最可能原因)
    #
    # 2026-10-04 修(根因,不是收紧):此前是裸 `Test-Path $deployLockDir`,而"锁文件在盘上"
    # 与"真有部署在跑"是两件事 —— 部署进程崩在收尾之前就会留下一个永不过期的锁。
    # 实测本机 `.deploy.lock/meta.json` 停在 09-30 19:46,里面记的 pid 6616 / ownerPid 23228
    # **两个进程都不存在**,锁却仍在;而这个判据是 Get-Diagnosis 的**第 1 分支**,
    # 于是它恒真 ⇒ 每一轮巡检都自称"[部署重启中-预期现象]"
    # ⇒ Send-Alert 的抑制分支每轮都命中(实测 10-03 23:42 / 10-04 00:44 / 01:01 三轮全是
    # "[INFO] 预期窗口(部署重启中)告警已抑制"),真故障被这条**假**理由压住,
    # 邮件正文里的[原因诊断]也整段答错。
    #
    # 仓库里早有陈旧锁的四条判据(deploy-lock-common.ps1 的 Resolve-IhuiDeployLockState,
    # 其文件头记着上一轮同类事故:pid 会被复用,所以"进程还在"不等于"锁还有主"),
    # 部署环与守护都走它 —— 只有本监控脚本漏了。改为走同一份实现,不再各写一遍 Test-Path。
    $deployLockExists = $false
    $deployLockNote = ''
    try {
        if (Test-Path $deployLockDir) {
            $lockPath = Join-Path $deployLockDir 'meta.json'
            $lockFile = if (Test-Path $lockPath) { $lockPath } else { $deployLockDir }
            $st = Resolve-IhuiDeployLockState -Path $lockFile
            $deployLockNote = Format-IhuiDeployLockState $st
            # 只有"判定为仍被持有"才算真有部署在跑;stale(陈旧)与 absent 一律按没锁处理。
            $deployLockExists = ($st.LockExists -and $st.ShouldHold)
        }
    } catch {
        # 判不出时**不**当成有部署(那会静默压住真告警),也不当成没部署(那会把
        # 换流窗口的短暂拒连当正式告警寄出去)。判不出就走"无锁"并把判据失败写进诊断,
        # 让人看得见这一格没测到 —— 沉默地选一边正是本条要治的病。
        $deployLockNote = "部署锁状态判不出($($_.Exception.Message)),本轮按无锁处理"
        $deployLockExists = $false
    }
    if ($legacyOk -and $deployLockExists) {
        $lines += "[部署重启中-预期现象] 检测到部署锁(.deploy.lock),有构建/部署正在进行,服务重启导致的短暂不可用属正常,数分钟内自动恢复 | $deployLockNote"
        return ($lines -join "`n")
    }
    if ($legacyOk -and $deployLockNote) {
        $lines += "[部署锁已判陈旧/无锁] $deployLockNote(不按'部署重启中'抑制,真故障照报)"
    }

  # 2) 最近 15 分钟内有构建完成 → 刚部署完,服务重启中
  if ($legacyOk -and $lastBuild -and $buildAgeMin -le 15) {
    $lines += "[部署重启中-预期现象] 最近构建于 $lastBuild(约 ${buildAgeMin} 分钟前)完成,服务重启中,预计很快恢复"
    return ($lines -join "`n")
  }

  # 2b) 服务进程自己刚启动过 ⇒ 重启窗口内(2026-10-26 补)
  #
  # 立因:10-25 21:23 部署环起部署,21:35 / 21:58 / 22:40 连报 "api(8802) 未监听"
  # "ai(8803) 未监听" 并各寄一封邮件。而当时的两条判据都没盖住:
  #   · 分支 1 的四条判据把部署锁判成 stale —— 部署是 pwsh → tsx → node 多层派生,
  #     锁里记的 pid 与真正干活的进程对不上,ShouldHold 判不出来;
  #   · 分支 2 只看"构建**完成**时间",而一轮部署是 迁移 → build → 重启服务,
  #     重启那一拍往往已经超出 15 分钟窗口。
  # 于是"部署正在重启服务"这一最该抑制的窗口反而成了裸奔区。
  #
  # 这里补一条**直接看进程**的判据:服务进程自己的 StartTime 就是"刚被重启过"的最硬证据,
  # 既不依赖锁文件、也不依赖日志文本。刻意不采用"deploy-loop.log 最近有写入" —— 部署循环
  # 每 60 秒轮询一次都要写日志,那个判据恒真,会把 09-28 那次"真故障被假理由压住"的事故
  # 原样复制一遍。
  # 进程不在(未监听且进程也没了)时取不到 StartTime,那种情况落到分支 3 照常报,不静默。
  $restartGrace = [int](EnvOr 'IHUI_MONITOR_SVC_RESTART_GRACE_MIN' '10')
  $youngest = $null
  # 2026-10-28 蓝绿:被重启的是 router 与 BLUE/GREEN,旧 IHUI-API 只在回滚形态下才起。
  # 已停止态的服务取不到 StartTime 会被 continue 跳过,不会误压告警。
  foreach ($sn in (@($webSvcName, $apiRouterSvcName, $aiSvcName, $apiSvcName) + $apiColorSvcNames + $webColorSvcNames)) {
    $st = Get-ServiceProcessStartTime -ServiceName $sn
    if ($null -eq $st) { continue }
    $age = [math]::Round(((Get-Date) - $st).TotalMinutes, 1)
    if ($null -eq $youngest -or $age -lt $youngest.age) { $youngest = @{ svc = $sn; age = $age } }
  }
  if ($legacyOk -and $youngest -and $youngest.age -le $restartGrace) {
    $lines += "[部署重启中-预期现象] 服务 $($youngest.svc) 的进程于 $($youngest.age) 分钟前启动(≤$restartGrace 分钟),重启窗口内的短暂未监听属预期,数分钟内自动恢复"
    return ($lines -join "`n")
  }

  # 3) 服务进程诊断:哪个没监听
  $portMap = @(
    @{ n = "web(8801)";  p = 8801; svc = $webSvcName },
    @{ n = "api(8802)";  p = 8802; svc = $apiRouterSvcName },
    @{ n = "ai(8803)";   p = 8803; svc = $aiSvcName }
  )
  $downPorts = @()
  foreach ($m in $portMap) {
    if (-not (Test-PortL $m.p)) {
      $pid2 = Get-PortPid $m.p
      if ($pid2) { $downPorts += "$($m.n) 端口无监听但进程存在(pid=$pid2)" }
      else       { $downPorts += "$($m.n) 端口无监听,进程也不在" }
    }
  }
  if ($downPorts.Count -gt 0) {
    $svcStates = @()
    foreach ($m in $portMap) {
      $st = (Get-Service -Name $m.svc -ErrorAction SilentlyContinue).Status
      if ($st) { $svcStates += "$($m.svc)=$st" }
    }
    $lines += "[服务进程异常] " + ($downPorts -join "; ") + " | 服务状态: " + ($svcStates -join ", ")
    return ($lines -join "`n")
  }

  # 4) 本地端口正常但公网异常 → 隧道问题
  $localOk = (Test-PortL 8801) -and (Test-PortL 8802) -and (Test-PortL 8803)
  if ($localOk) {
    $lines += "[公网隧道异常] 本地 8801/8802/8803 全部正常,但公网访问失败 → Cloudflare 隧道或网络链路问题,可检查 Cloudflared 服务"
    return ($lines -join "`n")
  }

  # 5) 兜底
  $lines += "[网络波动或瞬态] 本地服务状态不明,建议稍后人工确认"
  return ($lines -join "`n")
}

# ── 2026-12-13 新增两维:崩溃循环 / 进程未加载最新脚本 ─────────────────────────
#
# 立因(12-12 夜真实事故):公网入口 21:39 前 2 分钟连崩 5 次、22:30–23:54 蓝绿实例被
# 手工 Stop-Service 反复换色,而监控只看到"公网 3 次探测失败",且被 24h 族窗口压住没发信;
# 另外 12-11 已修好的路由脚本 21:42 才落盘,进程却是 21:39 启动的旧代码 ——
# "修了没装车"这一型此前没有任何一处会喊。两维都只**报数点名**,不改既有判据与 severity:
#   ① 崩溃循环:30 分钟内同服务**非受控**启动 ≥3 次 = 崩循环;人工/部署的 STOP→START 不算。
#   ② 代码新鲜度:路由进程启动时刻早于它实际加载的脚本 mtime ⇒ 旧代码在跑。
# 服务名在展示面刻意小写去 IHUI- 前缀:Test-DeployAffectedAlertItem 用 `IHUI-(WEB|API|AI)`
# 判"部署会让它短暂成立",而这两维在部署窗口内也必须能报(尤其②正是部署收尾漏装车)。
function Get-ServiceRestartChurnItems {
  param([int]$WindowMinutes = 30, [int]$Threshold = 3)
  $out = @()
  $names = @('IHUI-WEB-ROUTER', 'IHUI-API-ROUTER', 'IHUI-WEB-BLUE', 'IHUI-WEB-GREEN', 'IHUI-API-BLUE', 'IHUI-API-GREEN')
  try {
    $since = (Get-Date).AddMinutes(-$WindowMinutes)
    # 没有事件时 Get-WinEvent 会抛"没有找到事件";那不是读不到日志,是计数确实为 0。
    # 用 SilentlyContinue 把两态分开:空结果按 0 计,真正的读取失败由外层 catch 记未判定。
    # 同时取 1008(启动) 与 1040(STOP 控制):后者用来区分"人工/部署重启"和"崩溃拉起"。
    $ev = @(Get-WinEvent -FilterHashtable @{ LogName = 'Application'; ProviderName = 'nssm'; StartTime = $since } -ErrorAction SilentlyContinue |
      Where-Object { $_.Id -eq 1008 -or $_.Id -eq 1040 })
    foreach ($sn in $names) {
      $svcEv = @($ev | Where-Object { $_.Message -match [regex]::Escape($sn) })
      $stops = @($svcEv | Where-Object { $_.Id -eq 1040 })
      # 只有"前面 120 秒内没有 STOP 控制"的启动才算异常拉起。部署 / Restart-Service /
      # 手工换色都会先发 1040,这类启动是预期节拍,不能算崩溃(否则多 Agent 并行部署会误报)。
      $crashStarts = @($svcEv | Where-Object {
        if ($_.Id -ne 1008) { return $false }
        $t = $_.TimeCreated
        -not ($stops | Where-Object { $_.TimeCreated -le $t -and ($t - $_.TimeCreated).TotalSeconds -le 120 })
      })
      if ($crashStarts.Count -ge $Threshold) {
        $short = (($sn -replace '^IHUI-', '') -replace '-', ' ').toLower()
        $out += "入口进程异常重启(${WindowMinutes}min≥$Threshold 次,已排除人工/部署停止): $short×$($crashStarts.Count)"
      }
    }
  } catch {
    # 取不到就如实记未判定,不把"没读到"折成"没有崩溃循环"(§0.10)。
    Log "服务重启计数 未判定:$($_.Exception.Message)"
  }
  return $out
}

function Get-ServiceCodeFreshnessItems {
  param($WindowState = $null)
  # 部署窗口内脚本先落盘、进程后重启是正常节拍 ⇒ 窗口活动期不判;窗口结束后仍旧代码才报。
  if ($WindowState -and $WindowState.Active) { return @() }
  $prodRouter = 'D:\DevEnv\ihui-prod\deploy\win\ihui-api-router.mjs'
  $routerPath = if (Test-Path -LiteralPath $prodRouter) { $prodRouter } else { Join-Path $Root 'deploy\win\ihui-api-router.mjs' }
  $map = @(
    @{ short = 'web router'; svc = 'IHUI-WEB-ROUTER'; path = $routerPath },
    @{ short = 'api router'; svc = 'IHUI-API-ROUTER'; path = $routerPath }
  )
  $out = @()
  foreach ($m in $map) {
    try {
      if (-not (Test-Path -LiteralPath $m.path)) { continue }
      $fileTime = (Get-Item -LiteralPath $m.path).LastWriteTime
      $start = Get-ServiceProcessStartTime -ServiceName $m.svc
      if ($null -eq $start) { continue }
      if ($start -lt $fileTime.AddSeconds(-60)) {
        $lagMin = [math]::Round(($fileTime - $start).TotalMinutes, 1)
        $out += "$($m.short) 进程未加载最新脚本(脚本比进程新 $lagMin 分钟)"
      }
    } catch {
      Log "代码新鲜度 未判定($($m.short)):$($_.Exception.Message)"
    }
  }
  return $out
}

function Get-ManualBlueGreenStopItems {
  param($WindowState = $null, [int]$WindowMinutes = 15)
  # 2026-12-13:12-12 22:30–23:54 有人为上线 pricing 反复 Stop-Service 蓝绿实例,
  # 每次公网断 40–75 秒,监控只报“访问异常”且被族窗压住。这里直接读 nssm 1040
  # 的 STOP 控制:部署窗口 Active/Settle 内不判;窗口已收口时,只判收口之后的停止。
  # 只报**停止当时同族另一色也没在跑**的手工停止:蓝绿常态本就一色停着备用,
  # 只停非活跃色不影响用户;只停活跃色时另一色仍在跑,路由器可切,也不该按断服报。
  # 必须按事件时刻还原另一色状态,不能拿“现在”的状态反推 —— 00:51 停 blue 时
  # green 在跑,00:58 green 才停;若按当前状态会把 00:51 的 blue 误报成断服。
  if ($WindowState -and ($WindowState.Active -or $WindowState.Settle)) { return @() }
  $names = @('IHUI-WEB-BLUE', 'IHUI-WEB-GREEN', 'IHUI-API-BLUE', 'IHUI-API-GREEN')
  $out = @()
  try {
    $hist = @(Get-WinEvent -FilterHashtable @{ LogName = 'Application'; ProviderName = 'nssm'; StartTime = (Get-Date).AddHours(-24) } -MaxEvents 5000 -ErrorAction SilentlyContinue |
      Where-Object { $_.Id -eq 1008 -or ($_.Id -eq 1040 -and $_.Message -match 'STOP control') })
    $since = (Get-Date).AddMinutes(-$WindowMinutes)
    $ev = @($hist | Where-Object { $_.Id -eq 1040 -and $_.TimeCreated -ge $since })
    foreach ($sn in $names) {
      $stops = @($ev | Where-Object { $_.Message -match [regex]::Escape($sn) })
      if ($WindowState -and $WindowState.ClosedAt) {
        $closed = [datetimeoffset]$WindowState.ClosedAt
        $stops = @($stops | Where-Object { [datetimeoffset]$_.TimeCreated -gt $closed.AddMinutes(1) })
      }
      if ($stops.Count -eq 0) { continue }
      $sibling = if ($sn -match '-BLUE$') { $sn -replace '-BLUE$', '-GREEN' } else { $sn -replace '-GREEN$', '-BLUE' }
      $sibEv = @($hist | Where-Object { $_.Message -match [regex]::Escape($sibling) })
      $danger = @()
      foreach ($st in $stops) {
        $lastStart = @($sibEv | Where-Object { $_.Id -eq 1008 -and $_.TimeCreated -le $st.TimeCreated } | Sort-Object TimeCreated -Descending | Select-Object -First 1)
        $lastStop = @($sibEv | Where-Object { $_.Id -eq 1040 -and $_.TimeCreated -le $st.TimeCreated } | Sort-Object TimeCreated -Descending | Select-Object -First 1)
        $sibWasRunning = $false
        if ($lastStart.Count -gt 0) {
          $sibWasRunning = ($lastStop.Count -eq 0 -or $lastStop[0].TimeCreated -lt $lastStart[0].TimeCreated)
        } elseif ((Get-Service -Name $sibling -ErrorAction SilentlyContinue).Status -eq 'Running') {
          $sibWasRunning = $true
        }
        if (-not $sibWasRunning) { $danger += $st }
      }
      if ($danger.Count -eq 0) { continue }
      $short = (($sn -replace '^IHUI-', '') -replace '-', ' ').toLower()
      $out += "蓝绿实例在非部署窗口被停止(${WindowMinutes} 分钟内,同族另一色当时未运行): $short×$($danger.Count)"
    }
  } catch {
    Log "手工停服检测 未判定:$($_.Exception.Message)"
  }
  return $out
}

function Test-DeployAffectedAlertItem {
  # 部署会让哪些告警项短暂成立:web/api/ai 三个端口、所有公网 URL、三个服务的进程状态。
  # 刻意**不含** cdn(80)、prometheus/alertmanager/alertbridge、Cloudflared、磁盘、备份:
  # 这些不是部署重启的对象,窗口内异常就是真异常,必须照常寄信。
  param([string]$Item)
  $s = ($Item -replace '\s+', ' ').Trim()
  if ($s -match '^(web|api|ai)\(\d+\)') { return $true }
  if ($s -match '^https?://') { return $true }
  if ($s -match 'IHUI-(WEB|API|AI)') { return $true }
  return $false
}

function Send-Alert($msg, $detail = '') {
  # [2026-11-29 开机自检窗口] 开机启动过程中服务逐个拉起,web/api 短暂不可用属预期;
  # 该窗口由 ihui-boot-guard.ps1 写 boot-progress.json(phase=starting)。只压"启动中"且
  # 开机 10 分钟内的告警;phase 变 ready/degraded/failed 或超时后照常发信。
  $bootProgress = if (Test-Path -LiteralPath $BootProgressFile) {
    try { Get-Content -LiteralPath $BootProgressFile -Raw -Encoding utf8 | ConvertFrom-Json } catch { $null }
  } else { $null }
  if ($bootProgress) {
    $bootAgeMin = if ($bootProgress.bootAt) { [math]::Round(((Get-Date) - [datetime]$bootProgress.bootAt).TotalMinutes, 1) } else { 999 }
    if ([string]$bootProgress.phase -eq 'starting' -and $bootAgeMin -ge 0 -and $bootAgeMin -le $BootQuietMaxMinutes) {
      Log "[INFO] 开机自检中(phase=starting,开机 $bootAgeMin 分钟),告警暂存不寄信: $msg"
      return
    }
  }
  # [2026-10-17 身份档位化] 新增可选第二参数 $detail:**实时读数只进正文,绝不进身份**
  # (与 ihui-deploy.ps1:422 那条"$Detail 只能进正文、绝不进签名"同一条规矩;身份里放抖动量
  #  = 每轮换身份 = 下面 Test-AlertDue 的 4h 窗结构上永不命中)。逐项**展示面**仍取 $msg 拆出来的
  #  条目;逐项**身份面**自 2026-10-26 起只由 Get-MonitorAlertIdentity(共享模块单源)产出 ——
  #  两面的分工见循环体内那段注释,人看的与当键用的从此不再是同一个东西。
  # [2026-10-16 根治] 去重身份从"全清单组合签名"改为**逐项独立身份**(机主明令:重复告警
  # 本身就是缺陷)。旧形:身份 = 所有异常项 join 后的单一签名,组合一变(一项恢复/一项新增)
  # 就生成新身份绕过 4h 去重 → 持续故障期间每个新组合都寄一封(10-15 一天 20+ 封的机制根源)。
  # 新形:把异常清单按 " | " 拆成逐项,每项独立走"部署窗口抑制 + 身份去重":
  #   - 全部项都命中抑制/去重 ⇒ 一条 [INFO] 汇总,不寄信
  #   - 任一项 due ⇒ 寄**一封**(正文仍是完整异常清单+诊断,收信人视角不变),
  #     仅 due 项被登记(Test-AlertDueByIdentity 判'该寄'时自带登记,未 due 项不触碰)。
  # 项内不含 " | " 分隔串(项形如 'web(8801) 未监听' / '<URL> → ERR'),拆分可靠。
  $items = @($msg -split '\s*\|\s*' | Where-Object { $_ })
  # 部署窗口读一次,诊断与抑制共用同一份快照(两次读盘会在窗口收口的瞬间得出两个真相)。
  $win = if ($DeployWindowEnabled) { Get-IhuiDeployWindowState -Path $DeployWindowFile -StaleMinutes $DeployWindowStaleMinutes } else { $null }
  $diag = Get-Diagnosis -WindowState $win
  $deployRunId = if ($win) { [string]$win.RunId } else { '' }
  # 抑制上限按"窗口还剩多久"算,而不是固定 20 分钟:一轮部署 10-45 分钟,固定 20 分钟会在
  # 部署中途就把同一条告警升级成正式邮件 —— 那正是这次要修的现象。窗口活动期 = 剩余时间 +
  # settle + 10 分钟余量;settle 期 = 剩余 settle + 10 分钟;无窗口(旧判据)才用环境变量默认值。
  $deployGraceMin = $ExpectedWindowGraceMinutes
  if ($win -and $win.Active -and $win.ExpectedEndAt) {
    $remain = [Math]::Max(1.0, ($win.ExpectedEndAt - [datetimeoffset]::Now).TotalMinutes)
    $deployGraceMin = [int][Math]::Ceiling($remain) + $DeploySettleMinutes + 10
    if ($deployGraceMin -lt 30) { $deployGraceMin = 30 }
  } elseif ($win -and $win.Settle -and $win.SettleUntil) {
    $remain = [Math]::Max(1.0, ($win.SettleUntil - [datetimeoffset]::Now).TotalMinutes)
    $deployGraceMin = [int][Math]::Ceiling($remain) + 10
    if ($deployGraceMin -lt 15) { $deployGraceMin = 15 }
  }
  # 旧窗口的抑制锚点每轮清一次(只留当前 runId):否则档案里会堆着历次部署的身份,
  # 既让人读不出当前状态,也让 MaxEntries 把当前锚点挤掉。清理失败必须写日志,不得静默。
  if ($deployRunId) {
    $clr = Clear-AlertGraceAnchors -StateFile $MonitorStateFile -RunId $deployRunId -Keep
    if (-not $clr.Ok) {
      "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] 旧窗口抑制锚点未清理: $($clr.Error)" | Add-Content $alertLog -Encoding utf8
    } elseif ($clr.Cleared -gt 0) {
      "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] 清理旧窗口抑制锚点 $($clr.Cleared) 条(当前 runId=$deployRunId)" | Add-Content $alertLog -Encoding utf8
    }
  }
  # 诊断已判"部署重启中-预期现象"(部署锁在 / 15 分钟内有构建)⇒ 换流窗口的短暂拒连是
  # 预期内现象,只记日志不寄信。2026-09-28 实测:两天 30+ 封告警邮件全是这一种 —— 每轮部署
  # 窗口里 web/api/ai 与各公网域名各算一个不同告警身份,按身份去重拦不住。
  #
  # 抑制**必须有终态**(2026-09-29 补):连续抑制超过 $ExpectedWindowGraceMinutes 分钟就不再当
  # 预期现象,落回正常发信路径。2026-10-16 起抑制锚也逐项化 —— "三项里两项恢复一项还在"时,
  # 第三项的 grace 计数不再被整体签名变化打断。
  $graceNotes = @()
  $itemNotes  = @()
  $dueItems   = @()
  $familyDue  = @()
  foreach ($item in $items) {
    # [2026-10-26 票 G-44 监控腿] 展示面与身份面**分家**(旧形只有一把:整条文案既寄给人看、
    # 又直接当去重身份 ⇒ 文案里混进读数就换槽,而收信人需要的恰好就是那条文案)。
    #   $itemTxt = 逐项文案(与改动前那个身份表达式逐字同形 ⇒ 主题/正文/日志一字不变);
    #   $isig    = 告警身份,只由 Get-MonitorAlertIdentity 产出(→ 模块单源 Get-AlertIdentitySig)。
    # 抑制锚点也吃 $isig 而不吃文案:锚点回答"同一件事连续被压了多久",它只该按**稳定身份**
    # 连续,措辞/读数漂一下不许把窗重新起锚(与 ihui-deploy.ps1:462 那条"锚点不随病因漂"同一条禁令)。
    $itemTxt = ($item -replace '\s+', ' ').Trim()
    $isig = Get-MonitorAlertIdentity -Item $item
    if ($diag.Contains('[部署重启中-预期现象]')) {
      # 只暂存"部署会让它短暂成立"的项;磁盘/备份/Cloudflared/监控栈端口照常走发信路径。
      # 用一个不影响外层源码锁结构的内层判断,保持 T14 的 `if ($diag.Contains(...)) {` 原文。
      # [2026-11-01 回补 G-44 监控腿] 分类判据吃**展示面** $itemTxt —— 它问的是"这条告警是不是部署
      # 会让它短暂成立",内容里带实测读数照样要认得;抑制锚吃**身份面** $isig —— 锚点回答"同一件事
      # 连续被压了多久",措辞或读数漂一下不许把窗重新起锚(与 ihui-deploy.ps1 同一条禁令)。
      if (Test-DeployAffectedAlertItem $itemTxt) {
        $g = Test-AlertSuppressionGrace -Sig $isig -RunId $deployRunId -StateFile $MonitorStateFile -GraceMinutes $deployGraceMin
        if ($g.Suppressed) {
          $itemNotes += "[$itemTxt] 预期窗口抑制: $($g.Note)"
          continue
        }
        $graceNotes += "[$itemTxt] $($g.Note)"
      }
    }
    # [2026-11-03 族窗口] 必须先判族窗口、再做 Test-AlertDue:后者在判"该寄"时会登记本项
    # 4h 去重槽,若族窗口随后压住,24h 届满那一次就会被这格新时间戳再压 4h(自家窗杀自家恢复)。
    # [2026-12-13 硬故障放行] URL 项只有连续 3 次确认才产出,属硬不可达:24h 地址族曾把
    # 12-12 21:41 那场真断服压成静音(首封距今 23.1h < 24h)。硬故障项跳过族窗,直接交给
    # 下面稳定的 4h 身份去重 —— 首封必达、持续断服每 4h 一封,不另造族名(族名稳定性测试不破)。
    # dry-run 不读写生产族状态(否则自检会替服务记账)。
    $fam = Get-MonitorAlertFamily -Item $itemTxt
    $isHardDown = ($itemTxt -match '^https?://' -and $itemTxt -match '档=访问异常\(连续3次确认\)')
    if ($isHardDown) {
      $itemNotes += "[$itemTxt] 硬故障(连续3次确认)绕过族窗,交由 4h 身份去重"
    } elseif (-not $MailDryRun) {
      $fg = Test-AlertFamilyWindow -Family $fam -RepoRoot $Root -StateFile $AlertFamilyStateFile
      if ($fg.Suppressed) {
        $itemNotes += "[$itemTxt] 族级窗口抑制(族=$fam, 首封距今 $($fg.AgeHours)h < 上限 $($fg.CooldownHours)h): 不登记本项 4h 去重槽"
        continue
      }
      if (-not $fg.Ok) {
        $itemNotes += "[$itemTxt] 族窗口判据未判定,按 fail-open 放行: $($fg.Error)"
      }
    }
    $due = Test-AlertDue -Sig $isig
    if ($due.Due) {
      $dueItems += $itemTxt
      $familyDue += $fam
      $itemNotes += "[$itemTxt] 放行($($due.Decision)·身份=$($due.Key)): $($due.Note)"
    } else {
      $itemNotes += "[$itemTxt] 身份去重跳过: $($due.Note)"
    }
  }
  if ($dueItems.Count -eq 0) {
    # 全项被压时也要把实时读数留在日志里(身份里没有它,压信的理由才经得起复查)。
    $detailTail = if ($detail) { " | 实时读数(不进身份): $detail" } else { '' }
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] 逐项身份判定,全部命中抑制/去重,不推送: $msg | $($itemNotes -join ' | ')$detailTail" | Add-Content $alertLog -Encoding utf8
    return
  }
  $subject = $dueItems -join ' | '
  if ($subject.Length -gt 140) { $subject = $subject.Substring(0, 140) + '…' }
  $full = "$msg`n--------------------------------`n[本次放行身份] $subject`n[逐项判定] $(($itemNotes -join "`n"))`n[原因诊断] $diag"
  if ($graceNotes.Count) { $full = "$full`n[抑制到期] $($graceNotes -join "`n")" }
  # 实时读数进正文(收信人照旧看得到账,只是它不参与身份判定)
  if ($detail) { $full = "$full`n[实时读数(不进身份)] $detail" }
  "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [ALERT] 放行($($dueItems.Count)/$($items.Count)项): $subject | 诊断: $($diag -replace "`r?`n", ' | ')" | Add-Content $alertLog -Encoding utf8
  $familyVerdict = Send-MailAlert -Subject "[IHUI-AI 监控告警] $subject" -BodyText $full
  # [2026-11-03 族窗口] 只在这封**确认真送达**后才记每族首封时间;失败不记 ⇒ 下一轮首封还能重试
  # (Send-MailAlert 的 UNDELIVERED 分支已把响声留在盘上,族窗口不许替它把响声关掉)。
  if ($familyVerdict -and -not $MailDryRun) {
    foreach ($f in ($familyDue | Select-Object -Unique)) {
      $fc = Confirm-AlertFamilyDelivery -Family $f -RepoRoot $Root -StateFile $AlertFamilyStateFile
      if (-not $fc.Ok) {
        "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [WARN] 族窗口首封未记账(族=$f): $($fc.Error)" | Add-Content $alertLog -Encoding utf8
      }
    }
  }
}

Write-Host "[$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')] 监控服务启动 — 通知唯一出口:品牌邮件 $NotifyEmailTo(按告警身份去重,每 $AlertRepeatHours 小时重发一次,无每日总量封顶)"

if ($ProbeMail) {
  $diag = Get-Diagnosis
  $body = "本信由 IHUI-MONITOR 的 -ProbeMail 发出,用于核验监控告警的邮件通道与版式(不是故障)。**发送方**:deploy/win/ihui-monitor.ps1 → apps/api/scripts/notify-deploy-failure.ts。**当前巡检快照**:`n$diag"
  if (Send-MailAlert -Subject '【核验信】IHUI-MONITOR 告警邮件通道自检' -BodyText $body) {
    Write-Host "PROBE 已送达 $NotifyEmailTo" -ForegroundColor Green
    exit 0
  }
  Write-Host "PROBE 未送达,详见 $alertLog 与 $UndelFile" -ForegroundColor Red
  exit 1
}

# -Once:跑满一轮即退出(巡检 + 必要的告警发送),供人工/CI 验证通知链路,不停服务。
while ($true) {
  $alerts = @()
  # 实时读数(每轮都在变的那些量)只进正文与日志,不进身份 —— 见 Send-Alert 的 $detail 参数。
  $alertDetail = @()

  # 1. 本地端口
  #    cdn(80) 曾于 2026-09-27 被摘出本清单,理由是"本机公网入口是 token 模式的 Cloudflared
  #    服务,它从不在本机 80 上监听 ⇒ 'cdn(80) 未监听' 是恒真误报"。**那个前提是错的**:
  #    本机 80 上监听的一直是图片源站 cdn-server.js(由当时的开机计划任务 IHUI-ImageCDN 在
  #    每次开机拉起),与 Cloudflared 无关;摘掉它是拿"隧道组件不绑 80"去否定"源站不绑 80"。
  #    而这条链是**用户可见的**:apps/web/next.config.ts:315-321 把 /remote-images/* 反代到
  #    http://localhost:80,源站一挂,公网页面图片全断,而本清单不会喊。
  #    2026-09-29 实测复现该失明:把 cdn-server.js 的进程杀掉,本清单 6 个端口**一个都不红**。
  #    自本行起它归位;载体同日已从开机计划任务换成 nssm 服务 IHUI-IMAGE-CDN(见
  #    deploy/win/install-image-cdn-service.ps1)⇒ 挂了先由服务拉回,拉不回来由这里喊人。
  foreach ($p in @(@{n="web(8801)";p=8801}, @{n="api(8802)";p=8802}, @{n="ai(8803)";p=8803},
                  @{n="cdn(80)";p=80},
                  # ↓ 2026-09-27 补:监控链自身的三个端口。加它们的唯一理由是**自指**——
                  #   prometheus 一死,alerts.yml 里那条 `PrometheusDown` 就没有评估者了
                  #   (由将死的进程判自己活着,结构上自相矛盾),alertmanager/bridge 同型。
                  #   实测此前这三处在整个仓库里**没有任何自动探活**:本清单原本只有 8801/8802/8803,
                  #   而 observability-drills.yml 把"6 个端口的活性"口头交给了"机上值守班次",
                  #   其中三个当时无人看守。本服务是 5 分钟一轮、不经 prometheus 的独立路径,
                  #   所以它是唯一能兜住"监控整体沉默"的挂点。
                  @{n="prometheus(8815)";p=8815}, @{n="alertmanager(9093)";p=9093}, @{n="alertbridge(9096)";p=9096})) {
    if (-not (Test-PortL $p.p)) {
      # 2026-12-03:单次取样不算数。部署换色/服务重启的那几秒,端口会短暂关闭,
      # 5 分钟一轮的巡检正好撞上就会寄一封"未监听"。间隔 5 秒复测,仍关闭才记。
      Start-Sleep -Seconds 5
      if (-not (Test-PortL $p.p)) { $alerts += "$($p.n) 未监听" }
      else { Write-Host "$(Get-Date -Format 'HH:mm:ss') 端口瞬时恢复(仅记录): $($p.n)" -ForegroundColor DarkYellow }
    }
  }

  # 1a. 多口同时掉 = 系统性抖动的指纹,不是 N 个独立故障(2026-12-12 补)
  #
  # 立因:12-12 13:52 寄出一封 "cdn(80) 未监听 | alertbridge(9096) 未监听"。事后实测这两个
  # 端口当时都活着 —— 撞上的是部署 build 抢满 CPU 的 30~90 秒,而上面单口只有 5 秒复测,
  # 盖不住这个量级。用户视角就是"邮箱里又是一封严重故障",而系统其实没病。
  #
  # 判据刻意选"同轮 ≥2 口":单个端口掉更可能是真故障(进程崩了),必须即时报;
  # 多个**不相干**的端口在同一秒掉,才符合"整机抖动"的形态(换色 / 批量重启 / CPU 打满)。
  # 触发时整批再等 20 秒复测一次,恢复的项摘掉只留日志。单项故障路径与改动前逐字相同。
  if (@($alerts).Count -ge 2) {
    Write-Host "$(Get-Date -Format 'HH:mm:ss') 同轮 $(@($alerts).Count) 个端口未监听,疑似系统性抖动,20 秒后整批复测" -ForegroundColor DarkYellow
    Start-Sleep -Seconds 20
    $kept = @()
    foreach ($a in @($alerts)) {
      $m = [regex]::Match([string]$a, '^(.+)\((\d+)\) 未监听$')
      if ($m.Success -and (Test-PortL ([int]$m.Groups[2].Value))) {
        Write-Host "$(Get-Date -Format 'HH:mm:ss') 整批复测已恢复(仅记录): $a" -ForegroundColor DarkYellow
        Add-Content $alertLog "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] 整批复测已恢复(不推送): $a" -Encoding utf8
      } else { $kept += [string]$a }
    }
    $alerts = $kept
  }

  # 1b. 公网入口的**进程侧**判据:隧道服务在不在,而不是本机有没有监听 80。
  #     可达性由第 2 组 URL 探测负责,两段互补,不再用端口冒充链路状态。
  try {
    $cf = Get-Service -Name 'Cloudflared' -ErrorAction Stop
    if ($cf.Status -ne 'Running') {
      # 2026-12-03:服务状态翻转也可能是换流/重启窗口里的瞬时态。间隔 10 秒复测,
      # 仍非 Running 才记;恢复则只留一行日志(12-02 09:27 那封就是重启窗口撞上的)。
      Start-Sleep -Seconds 10
      $cf = Get-Service -Name 'Cloudflared' -ErrorAction Stop
      if ($cf.Status -eq 'Running') {
        Write-Host "$(Get-Date -Format 'HH:mm:ss') Cloudflared 瞬时恢复(仅记录)" -ForegroundColor DarkYellow
        Add-Content $alertLog "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] Cloudflared 状态瞬时恢复(不推送)" -Encoding utf8
      } else {
        $alerts += Get-CloudflaredAlertSig
        $alertDetail += "Cloudflared 服务实测状态=$($cf.Status)(状态词只进正文,不进身份)"
      }
    }
  } catch { $alerts += 'Cloudflared 服务不存在(本机未装或已改名,公网入口无进程)' }

  # 2. 公网(2026-08-09 加"连续 3 次确认":单次瞬时失败不报警,重测一次仍失败才记录,
  #    过滤 Cloudflared 隧道重连/瞬时抖动导致的误报)
  #    图片那一条 2026-09-29 换了 URL。旧的 `aizhs.top/tabbar/tabbar/home.png` **不经过图片源站**:
  #    next.config.ts 只把 `/remote-images/*` 反代到 localhost:80,`/tabbar/*` 由 web(8801)
  #    自己应答 ⇒ 实测本机 :80 对同一路径回 137 B 占位图,而公网回 174 B 且来自 web,
  #    两侧字节数都不一样。也就是说那一条探测从来没有验过 CDN。
  #    换成 `/remote-images/model.png` 后(2027-01-01 现读:原 setting_icon.png 已从登记表退场,
#    新探针取仓内真图副本同步到 server-root 的活路径,实测 4232 B 真图可取),链路是
  #    Cloudflare → web → 反代 → :80 源站,源站挂了会拿到 5xx(实测真图 3376 B 可取)。
  #    2027-01-01 深度加固:这两条资源探针改走 Get-MonitorUrlProbeCode/Get-CdnAssetProbeCode,
  #    不仅看状态码,还校验最终响应的 Content-Type 与字节数(图片 image/* 且 ≥512B,语言包 text/plain 且 ≥1024B);
  #    缺失资源现在默认回 404/410 JSON(仅显式 ?placeholder=1 才回调试占位图),200 HTML 错误页/空图都会被判失败。
  #    如实登记它判不出的那一格:这两条只验"公网链路+资源内容","进程在不在"仍由上面 cdn(80) 端口判据负责。
  # 2026-12-09 已登记不可用腿:登记表 scripts/data/public-path-legs.json 里 status != 'live'
  #   且写了 unavailableReason 的腿 = 已知因**外部绑定**不可达、本机做不到修复的腿。
  #   这类腿每轮只落一行日志点名原因与 ownerAction,**不进邮件通道** —— 它已经不是"新故障",
  #   反复喊只会把真故障埋掉(12-09 这轮噪声里 bsm 一型独占了 3 封 CRITICAL)。
  #   纪律:① 不许 unregistered 直接静默停探(必须先在登记面写上 status/reason/evidence);
  #   ② 一旦外部绑定改好、实测恢复,把 status 摘掉即自动回到常规探活,不需要改本脚本;
  #   ③ 缺省按 live 处理,读不出登记表时按全探处理(宁可多探,不静默失明)。
  $legUnavailable = @{}
  try {
    $legDoc = Get-Content (Join-Path $Root 'scripts/data/public-path-legs.json') -Raw -ErrorAction Stop | ConvertFrom-Json
    foreach ($l in @($legDoc.legs)) {
      if ($l.status -and $l.status -ne 'live' -and $l.host) { $legUnavailable[[string]$l.host] = $l }
    }
  } catch {
    Log "入口腿登记表读不出,本轮按全探处理(不静默失明):$($_.Exception.Message)"
  }

  foreach ($u in @("https://aizhs.top/", "https://aizhs.top/api/health", "https://bsm.aizhs.top/", "https://api.aizhs.top/api/health", "https://aizhs.top/remote-images/model.png", "https://aizhs.top/remote-locales/en.b64.txt")) {
    $hostKey = ''
    try { $hostKey = ([uri]$u).Host } catch { $hostKey = '' }
    if ($hostKey -and $legUnavailable.ContainsKey($hostKey)) {
      $leg = $legUnavailable[$hostKey]
      Log "已登记不可用腿(不喊人):$u 状态=$($leg.status) 自 $($leg.statusSince) 原因=$($leg.unavailableReason) 待办=$($leg.ownerAction)"
      continue
    }
    $code1 = Get-MonitorUrlProbeCode -Url $u -TimeoutSec 15
    if ($code1 -ne 'ERR' -and [int]$code1 -lt 400) { continue }   # 第一轮正常

    # 第一轮异常 → 间隔 10 秒复测;仍异常 → 再间隔 20 秒第三次确认。
    # 2026-12-03:原实现只隔 3 秒复测一次,把 Cloudflare 隧道重连/换流的数秒抖动
    # 当成故障(12-02 23:08 setting_icon.png 那封寄出时 URL 已恢复 200,就是这一型)。
    # 三次取样跨越约 30 秒;端口不通/进程不在仍是秒级失败,不会被拖慢。
    # 2026-10-26 保留:首次 15s、确认拍 40s —— 公网是 Cloudflare 隧道回源,
    # 首页首帧回源要 10~45s,用 15s 判"公网挂了"会把已知的回源慢判成故障。
    Start-Sleep -Seconds 10
    $code2 = Get-MonitorUrlProbeCode -Url $u -TimeoutSec 40
    if ($code2 -ne 'ERR' -and [int]$code2 -lt 400) { $code2 = $null }
    if ($null -eq $code2) {
      Write-Host "$(Get-Date -Format 'HH:mm:ss') 瞬时抖动已恢复(仅记录): $u 首次$code1 → 二次正常" -ForegroundColor DarkYellow
      Add-Content $alertLog "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] 瞬时抖动已恢复(不推送): $u 首次$code1 → 二次正常" -Encoding utf8
    } else {
      Start-Sleep -Seconds 20
      $code3 = Get-MonitorUrlProbeCode -Url $u -TimeoutSec 40
      if ($code3 -ne 'ERR' -and [int]$code3 -lt 400) { $code3 = $null }
      if ($null -eq $code3) {
        Write-Host "$(Get-Date -Format 'HH:mm:ss') 抖动跨过两次复测后恢复(仅记录): $u 首次$code1/二次$code2 → 三次正常" -ForegroundColor DarkYellow
        Add-Content $alertLog "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') [INFO] 抖动跨过两次复测后恢复(不推送): $u 首次$code1/二次$code2 → 三次正常" -Encoding utf8
      } else {
        $alerts += (Get-UrlAlertSig -Url $u)
        $alertDetail += "URL $u 三次实测=$code1/$code2/$code3 (原始状态码只进正文,不进身份)"
      }
    }
  }

  # 3. 磁盘
  # [2026-10-17 身份档位化] 旧身份 = "磁盘剩余 ${freeGB}GB(<10GB)",把每轮都在变的实时读数写进
  # 签名 ⇒ 每轮新身份 ⇒ 4h 重发窗(Get-AlertDedupKey 的分槽档案)结构上永不命中。
  # 现在身份只带**档位 + 卷标**(两者都不抖),实时读数交给 Send-Alert 的 $detail 进正文。
  # 档位边界出处见 Get-DiskFreeTier 的头注(10GB = 本行原有阈值;<1GB = git-push-guard.mjs:414)。
  try {
    if (-not $MonitoredDrive) { throw "被检卷取不到盘符(IHUI_MONITOR_DISK_LETTER 未设且 $alertLog 解析不出盘符)" }
    $d = Get-PSDrive $MonitoredDrive
    $freeGB = [math]::Round($d.Free / 1GB, 1)
    if ($freeGB -lt 10) {
      $alerts += (Get-DiskAlertSig -Tier (Get-DiskFreeTier $freeGB) -Volume $d.Name)
      $alertDetail += "磁盘卷$($d.Name) 实测剩余 ${freeGB}GB(告警阈值<10GB)"
    }
  } catch {
    # 读数取不出来 ⇒ 显式在日志里产出"未判定"并点名原因(§0.10:不得折成 ok,也不得折成 breach)。
    # 旧写法是 `catch {}`,把"这一维压根没量到"静默读成"磁盘正常"。本轮不把它升级成告警身份
    # (那会在邮件面新增一型信,属新能力,需另行授权 —— 见交付物"未做项")。
    Log "磁盘剩余维 未判定(读数取不出):$($_.Exception.Message)"
  }

  # 4. 备份新鲜度
  # [2026-10-17 身份档位化] 旧身份含最新备份**文件名**(每成功备份一轮就换名,机器重启/手工补跑
  # 也换名)⇒ 同一条断链每轮都是新身份,与第 3 维同型。现在身份只带**类别 + 缺几班**(边界出处见
  # Get-BackupMissedShifts 头注:26h 既有阈值 + 每日 03:00 一班的备份节奏),文件名与实测小时数
  # 进正文。类别取本行既有 glob 的前缀(常量,不是文件名);逐类各出一条身份,不并成一条。
  # [2026-10-17 扩面] 射程从"只 glob ihui_dev"改为**逐类枚举**(ihui_dev + keycloak)。立因:
  #   本机 D:\DevEnv\backups\pg\ 现读 keycloak_20261017_030003.dump 存在且每日 03:00 一轮,而旧
  #   写法只看 ihui_dev ⇒ keycloak 停更永远不会喊。两类**同一轮备份节律**,故阈值一律复用
  #   Get-BackupMissedShifts(26h/24h 那两档的唯一实现),这里不新造第二个数:
  #     · 同轮出处 = deploy/win/ihui-pg-backup.ps1:353 `$backupDatabases = @($dbName, 'keycloak')`
  #       (文件头 :9「清单 = ihui_dev + keycloak」;逐库产出同一时间戳)
  #     · 班次出处 = deploy/win/ihui-pg-backup-scheduler.ps1:8「每天 03:00 执行一次备份」
  #   三态分格(不得混成一格,§0.3):①超龄 ⇒ 逐类一条"备份超龄 类别=X 档=缺N 班";
  #   ②该类枚举成功而文件为零 ⇒ 逐类一条"无数据库备份文件 类别=X"(红,真没备份);
  #   ③目录取不到 / 枚举抛错 / 最新时刻读不出 ⇒ 逐类落日志「未判定」并点名类别与原因,既不冒红
  #   也不冒绿。旧写法是 `Get-ChildItem ... -ErrorAction SilentlyContinue`,把③读成②(判不出
  #   被当成"没备份"寄红信,或反过来被当成"正常");并且整维只有一个 catch —— 一类抛错会把
  #   另一类一起带走(那类当轮压根没判)。现在每类各一个 catch,一类判不出不影响另一类。
  try {
    $bakTargets = @(
      @{ kind = 'ihui_dev'; dir = 'D:\DevEnv\backups\pg'; pattern = 'ihui_dev_*.dump' },
      @{ kind = 'keycloak'; dir = 'D:\DevEnv\backups\pg'; pattern = 'keycloak_*.dump' }
    )
    foreach ($t in $bakTargets) {
      try {
        if (-not (Test-Path -LiteralPath $t.dir)) {
          Log "备份新鲜度维 未判定(类别=$($t.kind) 备份目录取不到:$($t.dir))——不等于该类无备份,也不等于正常"
          continue
        }
        $files = @(Get-ChildItem -LiteralPath $t.dir -Filter $t.pattern -File -ErrorAction Stop)
        if ($files.Count -eq 0) {
          $alerts += (Get-BackupAbsentAlertSig -Kind $t.kind)
          $alertDetail += "备份类别=$($t.kind) 在 $($t.dir) 按 $($t.pattern) 枚举到 0 个文件(枚举成功=真没备份,不是判不出)"
          continue
        }
        $latest = $files | Sort-Object LastWriteTime -Descending | Select-Object -First 1
        if (-not $latest -or -not $latest.LastWriteTime) {
          Log "备份新鲜度维 未判定(类别=$($t.kind) 有 $($files.Count) 个文件但最新时刻读不出)——超龄与否本轮不判"
          continue
        }
        $ageH = ((Get-Date) - $latest.LastWriteTime).TotalHours
        if ($ageH -gt 26) {
          $shifts = Get-BackupMissedShifts -AgeHours $ageH
          $alerts += (Get-BackupAlertSig -Kind $t.kind -Shifts $shifts)
          $alertDetail += "备份类别=$($t.kind) 最新 $($latest.Name) 距今 $([math]::Round($ageH, 1))h(=缺 $shifts 班)"
        }
      } catch {
        Log "备份新鲜度维 未判定(类别=$($t.kind) 读数取不出):$($_.Exception.Message)"
      }
    }
  } catch {
    Log "备份新鲜度维 未判定(本维整轮未跑起来):$($_.Exception.Message)"
  }

  # 5. 崩溃循环(2026-12-13 新增):30 分钟内同服务启动 ≥3 次 = 崩循环,不是部署。
  # 6. 代码新鲜度(2026-12-13 新增):进程启动早于它实际加载的脚本 = 旧代码在跑。
  # 7. 非部署窗口手工停蓝绿(2026-12-13 新增):直接读 nssm 1040,避免“停 40 秒换色”只剩公网 ERR。
  # 前两维必须在部署窗口内也能报 —— 尤其第 6 维,它抓的正是"部署收尾漏重启进程"。
  try {
    $churn = @(Get-ServiceRestartChurnItems)
    if ($churn.Count -gt 0) {
      foreach ($c in $churn) { $alerts += $c }
      $alertDetail += '重启计数取 Windows 事件日志 nssm 1008(近 30 分钟)'
    }
    $winNow = if ($DeployWindowEnabled) { Get-IhuiDeployWindowState -Path $DeployWindowFile -StaleMinutes $DeployWindowStaleMinutes } else { $null }
    $stale = @(Get-ServiceCodeFreshnessItems -WindowState $winNow)
    if ($stale.Count -gt 0) {
      foreach ($s in $stale) { $alerts += $s }
      $alertDetail += '代码新鲜度对比:进程启动时刻 vs 生产脚本 mtime'
    }
    $manualStops = @(Get-ManualBlueGreenStopItems -WindowState $winNow)
    if ($manualStops.Count -gt 0) {
      foreach ($m in $manualStops) { $alerts += $m }
      $alertDetail += '手工停服取 Windows 事件日志 nssm 1040(近 15 分钟,已排除部署窗口内停止)'
    }
  } catch {
    Log "崩溃循环/代码新鲜度/手工停服 未判定(本维整轮未跑起来):$($_.Exception.Message)"
  }

  # 汇总
  if ($alerts.Count -gt 0) {
    $detailTxt = ($alertDetail -join ' | ')
    Send-Alert ($alerts -join " | ") $detailTxt
    Write-Host "$(Get-Date -Format 'HH:mm:ss') 异常: $($alerts -join '; ')" -ForegroundColor Red
  } else {
    Write-Host "$(Get-Date -Format 'HH:mm:ss') 全部正常" -ForegroundColor Green
  }

  # ── 身份终态/恢复清偿档(2026-10-17 立;判据在 alert-dedup.ps1 的 Clear-AlertRecoveredIdentities,
  #    本处只接线并落日志)──每轮都跑,**包括零异常轮**。
  # 立因:监控侧所有告警身份都是 stall=false(Test-AlertDue 适配器从不传 -Stall),而部署侧的
  # Clear-AlertStallIdentities 只认 stall=true 一族、且只管部署自己的档案 ⇒ 监控台账结构上没有
  # 出口:故障恢复后条目永久滞留(repeatNo=40 那型事故的监控宿主版)。
  # 本档**不发"已恢复"信**,出处与理由:
  #   ① 部署侧同类终态先例 ihui-deploy.ps1:2224(ALERT-CLEARED)= 清偿只写日志、不发信;
  #   ② 仓内发"已恢复"信的先例 check-credential-health.mjs:1412(「凭据巡检已恢复」)前提是
  #      **同一轮复验拿到鉴权通过**(主动验证),而本档"恢复"判据只是"身份缺席本轮异常清单"
  #      —— 一次 5 分钟采样,撑不起一封结论性正面信(§0.3:弱证据不得折成强判据的另一半);
  #   ③ 间歇故障会"清一轮、报一轮"交替 ⇒ 恢复信+新故障信交替轰炸,消噪变成造噪
  #      (alert-dedup.ps1 头注同一禁令)。信面沉默、账目有出口:缺席未超窗只打 recoveredTs
  #      标记(抑制间歇重寄),超窗才删条目(真终态)。
  # [2026-10-26 票 G-44 监控腿] 这一行必须与身份面**同一把尺**:清偿档是按 Sig 反查键位判"在场/缺席"
  # 的(Send-Alert 写进去的是身份面的键),这里若仍喂逐项文案 ⇒ 台账里每一格都成了"本轮缺席"
  # ⇒ 刚寄过信的身份被标 recoveredTs、超窗被删 ⇒ 4h 抑制被拆掉、每轮重寄(消噪器亲手造噪)。
  # 锚点与身份同键(见 Send-Alert),所以一份清单同时覆盖两型条目,不必再喂第二把尺。
  $activeSigs = @($alerts | ForEach-Object { Get-MonitorAlertIdentity -Item $_ } | Where-Object { $_ })
  $rc = Clear-AlertRecoveredIdentities -StateFile $MonitorStateFile -ActiveSig $activeSigs -RepeatHours $AlertRepeatHours
  if (-not $rc.Ok) {
    Log "身份恢复清偿 未判定:$($rc.Error)(本轮台账未动——不等于已清,下一轮继续判)"
  } else {
    if (@($rc.ClearedLabels).Count -gt 0) {
      Log "身份恢复清偿 删除$($rc.Cleared)条:身份缺席本轮异常清单且距最后登记已≥${AlertRepeatHours}小时(判恢复)|明细: $(@($rc.ClearedLabels | Select-Object -First 5) -join ' ;; ')"
    }
    if (@($rc.PendingLabels).Count -gt 0) {
      Log "身份恢复清偿 新标已恢复$($rc.NewlyMarked)条:身份缺席本轮但重发窗未走完,保留条目以抑制间歇性重寄|明细: $(@($rc.PendingLabels | Select-Object -First 5) -join ' ;; ')"
    }
    if ($rc.Undetermined -gt 0) {
      Log "身份恢复清偿 未判定$($rc.Undetermined)条:台账里的时刻解析不出,原样保留(既不折成恢复也不折成告警)"
    }
  }

  if ($Once) { break }

  if ($Once) { break }

  Start-Sleep -Seconds 300   # 5 分钟
}
# ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
