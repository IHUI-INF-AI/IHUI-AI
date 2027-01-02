#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- 巡检工具,诊断输出就是它的产品 */
/**
 * 元运维巡检轮 —— 回答"看守者本身还活着吗"。
 *
 * 立因(2026-09-29 运维覆盖面审计,现读实证):本仓 190+ 道门全部在判**仓库内容**,而下面这五型故障
 * 的共同点是"某件事**没有发生**"——它们在账面上完全安静:
 *   P1 Prometheus 的运行副本落后于仓库源,且新加的告警规则从不热加载(实测线上比仓库少一条规则);
 *   P2 Alertmanager 生效副本与仓库模板漂移(实测多一个 `max_alerts: 50`、缺整段维护窗口抑制、分组键不同),
 *      而 AGENTS §5e 定过案"禁止自设总量上限,撞顶即静默丢投递";
 *   P3 时钟:本机 `w32tm` 实测已连续约 12 小时没同步成功,而所有"多久一次/去重窗口/时间轴"判据都踩着它;
 *   P4 D 盘增长:清理脚本只扫 C 盘,D:\DevEnv 下 Temp/logs/archives 三块无任何上限保护;
 *   P5 心跳:部署环不迭代、备份不产出、凭据巡检不跑、网盘同步客户端没开 —— 全部无人判"多久没响"。
 *   P6(2026-09-29 补这一格):告警规则**引用了根本不存在的指标序列** ⇒ 那条规则永远不会响,而台账
 *      读成"这一维已覆盖"。真实现场两条 —— `LlmTokenCostSurge` 取 `ihui_llm_tokens_total`、
 *      `LlmProviderErrorBurst` 取 `ihui_llm_provider_errors_total`,而 ai-service `/metrics` 今天
 *      不产出这两个序列。它们的注释写着"待指标出现即生效",是**已定档的待偿项**,不该被冒判成违规;
 *      所以 P6 产出的不是"把这两条判红",而是"给这一类待偿项一套有死亡机制的裁决账"
 *      (`scripts/data/inert-alert-rules.json`,四件套 anchor+reason+owner+reviewBy,
 *      三条红:字段不齐 / 到期未复裁 / 锚点已不在规则文件里 = 清单腐烂)。
 *   P7(2026-09-29 机主拍板"只加一把副本没出机就喊的尺子"):备份的"云同步"腿此前**没有任何判据量过副本**。
 *      实测形态(2026-10-07 复核):源 `D:\DevEnv\backups\pg`(保留 7 天)与云同步副本目录
 *      (**现为 F:\BaiduSyncdisk\IHUI-PG-BACKUP**,09-29 时在 D: 盘符,同步盘已挪卷;网盘挂载点换址
 *      经 IHUI_BACKUP_CLOUD_DIR env 覆盖口接管)同在 **Disk 0 物理盘**(C:/G: 在 Disk 1),盘坏即同坏
 *      —— 按 G-916939 机主拍板(2026-10-07),台账与文档不再称"异地容灾",本腿改名**云同步腿**。P7 判三件事,各自三态、
 *      任一 finding 计入红:
 *        覆盖对账 —— 源里仍在保留期内(≤ LIMITS.pgBackupRetentionDays)的每个 .dump,副本必须有同名文件(报名);
 *        新鲜度对账 —— 副本目录最新 .dump 的年龄,阈值沿用 LIMITS.pgDumpMaxAgeHours(不新造第二个数);
 *        内容一致性 —— 对两侧同名且都在的、修改时间最新的一对做**流式** SHA-256 全文件比对,
 *                      只打印哈希与字节数,**永不打印任何 dump 内容**。
 *      **能力边界(机主原话,逐字留档)**:"三条都绿只证明副本文件在位且与源同哈希,
 *      **不证明它已离开这台机器** —— 两者同在 Disk 0 物理盘,真正的出机依赖第三方同步客户端在跑,
 *      而那是机主专属裁决,本判据不启动它、也不假装能验证它。" 同步客户端进程在不在位这一维
 *      继续由 P5 的「网盘同步客户端」行看守,**P7 不重复计账**(同一条债不得在两个判据各计一次)。
 *   P11(2026-10-02 补这一格):告警规则的**语义**有没有人跑。规则文件被改坏、或用例与规则漂开时,
 *      规则还能照常热加载(语法没坏),错的只是行为 —— 而"行为"此前只有人记得手跑。现行实况:
 *      Redis 落盘三规则 + 正反用例在 `monitoring/prometheus/tests/`,promtool 是本机工具
 *      (候选 `<DevEnv>/monitor/prometheus/<任意版本目录>/promtool.exe`,目录名带版本、不写死)。三态:
 *      全过=ok / 任一文件失败=finding(点名文件与末行)/ promtool 或用例目录取不到=未判定
 *      (机器态:别的机器没有 promtool 属常态,不判红、也不记绿)。
 *
 * 定级与接线:本脚本判的是**机器运行状态**,提交者结构上满足不了,所以它**不进提交链**
 * (挂 blocking 就是每台每次被逼 `--no-verify`、连带全部守门作废,AGENTS §12e 同型)。
 * 它由 `scripts/git-guardian.mjs` 的 `auditOpsPatrol()` 按节流窗口调用,红经守护既有的邮件出口派发。
 *
 * 取材口径(守门 118 需要知道):本脚本**不读任何被 git 跟踪的仓库内容**,读的全是
 * 机器状态与运行副本(按设计只存在于本机),因此不存在"按磁盘判被审内容"那一型 ——
 * 与 check-c-drive-pollution / check-desktop-cache-plaintext 同族。
 * 体积数字的权威口径是 `scripts/c-disk-breakdown.mjs`;本脚本的量算只是**越阈触发器**,
 * 有界、不跟随重解析点,不得拿来当体积账(§26 junction 穿透事故同族)。
 *
 * 用法:
 *   node scripts/check-ops-patrol.mjs                 # 只读巡检
 *   node scripts/check-ops-patrol.mjs --apply         # 顺手修 P1/P2(先归档现场,再热加载)
 *   node scripts/check-ops-patrol.mjs --json          # 机器消费面
 *   node scripts/check-ops-patrol.mjs --strict        # 有"未判定"即拒绝出具合格证(exit 2)
 *   node scripts/check-ops-patrol.mjs --self-test     # 逻辑自检(零副作用)
 */
import { execFileSync } from 'node:child_process'
import { createDecipheriv, createHash, pbkdf2Sync } from 'node:crypto'
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  mkdirSync,
  copyFileSync,
  writeFileSync,
  statSync,
  renameSync,
  rmSync,
  mkdtempSync,
  symlinkSync,
  createReadStream,
  utimesSync,
  openSync,
  readSync,
  closeSync,
} from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { devEnvArtifactRoot, devEnvRoot } from './seal-c-root-stray.mjs'
import { scratchRoot } from './lib/scratch-dir.mjs'
// 网盘根的唯一候选序出口(§5d:"调用方禁止再自己抄一份 F→D→E→G→C 候选表")。
// P7 只借它推导 `<drive>/BaiduSyncdisk`,不复制第二份候选清单。
import { resolveSecretsRoot } from './lib/key-dir.mjs'
// 遮噪只许引这一份(AGENTS §3 / 守门 131·135·150 同一条禁令):本文件**不得**再自带
// 一遍注释/字符串状态机 —— 两处实现必漂移,而漂移的表现是安静。
import { maskCommentsAndStrings } from './lib/code-mask.mjs'
// HEAD 行文本 / 工作树脏态的唯一实现层(P5b 构建失败归因用;守门 118 的取材面口径)。
import { catBatch, gitRaw } from './lib/face-reader.mjs'
// 被审库清单与"本链产物"的命名式**只有一份实现**(住在节拍审计里)。在巡检里再抄一遍
// `ihui_dev_*.dump` 就是第二个真相 —— 两处必然随每一次命名演进漂开,而漂开的表现不是报错,
// 是"最新文件"被读成"我们的链产出的"(2026-10-01 那次假绿正是这个形态)。
import { classifyFileName, dumpNameReFor, EXEC_CANDIDATES, resolveDatabases } from './pg-backup-cadence-audit.mjs'
import { cloudSyncHealthy } from './cloud-sync/rclone-baidu-sync.mjs'
import { mtimeMsOrNull as producedAt } from './lib/script-utils.mjs'

const SELF_DIR = dirname(fileURLToPath(import.meta.url))
const REPO = resolve(SELF_DIR, '..')
const ISO = (ms) => new Date(ms).toISOString()

/** 越阈触发器的档位。写在这里是为了让"为什么是这个数"能被打问。 */
const LIMITS = {
  /**
   * 部署环日志空窗阈值。**25 分钟,不是 10 分钟** —— 2026-09-29 实测:一次 next 构建 5–10 分钟,
   * "构建尝试 1/4 → 2/4" 之间实测安静 9 分 27 秒(08:38:12→08:47:39),而失败链最多 4 试 + 30 分钟冷却。
   * 10 分钟那一版会把"正在构建"读成"环停了",每 15 分钟造一次误红(重复告警本身就是缺陷)。
   * 真正的"环在失败"由 P5b 读日志尾部的 FAIL 标记判,不靠安静判 —— 安静有两种成因。
   */
  deployLoopLogMin: 25,
  /** P5b:日志尾部出现 FAIL/未切流 且晚于最后一次成功切流 ⇒ 环在跑但跑不成(这才是该喊的)。 */
  deployFailLookbackBytes: 260000,
  /** 备份每日 03:00;留 2 小时抖动余量。 */
  pgDumpMaxAgeHours: 26,
  /** P7d:PITR 基础备份每 6 天一份(见 deploy\prod-bundle\pg-backup.ps1);6 天 + 2 天余量 = 8 天。 */
  pitrBaseMaxAgeHours: 8 * 24,
  /** P7d:WAL 归档正常每 5 分钟切一段(16MB);2 小时 = 24 倍余量,只抓"云端断更"不抓忙闲。 */
  walReplicaMaxAgeHours: 2,
  /**
   * P7 覆盖对账的"保留期内"窗口 —— 与备份脚本的 7 天保留策略同值(源目录现读 29 份 .dump
   * ≈ 7 天 × 每日多库的产出速率)。它**不是**新鲜度阈值:新鲜度恒沿用上面的 pgDumpMaxAgeHours,
   * 机主明令"不要新造第二个数";这个 7 回答的是"哪些源文件**有资格**要求副本",两问不同。
   */
  pgBackupRetentionDays: 7,
  /** 凭据巡检每 6 小时一轮。 */
  credentialHealthMaxAgeHours: 8,
  /** 公网探测由守护每 30 分钟派一次。 */
  publicProbeMaxAgeHours: 2,
  /** D 盘 Temp 与 archives 的体积/条目触发器(不是体积账,见头注)。 */
  devenvTempBytes: 4 * 1024 ** 3,
  devenvTempEntries: 60000,
  devenvLogsBytes: 3 * 1024 ** 3,
  devenvArchivesBytes: 20 * 1024 ** 3,
  /** 时钟:计划轮询 2048s,连续 3 次失败就该喊。 */
  ntpMaxAgeHours: 8,
  /**
   * P9 邮件通道活性探针的班次:24 小时真握手一次。
   * 为什么不是每轮(15 分钟):SMTP 认证是对外部邮件服务商的凭据请求,高频重复会被风控
   * (QQ 邮箱对短连高频 AUTH 会临时拒),那会把"通道本来是好的"读成"通道坏了"——
   * 一个自己制造故障的尺子比没有尺子更坏。26 = 24 + 2 小时余量,与 pgDumpMaxAgeHours 同型。
   */
  mailProbeIntervalHours: 24,
  /**
   * 缓存的"还能用"上限,不是重探间隔(那会被 mailProbeDue 读成 0 窗口 ⇒ 每轮派生一次)。
   * 30 = 24h 班次 + 6h 容忍(守护可能被停过、机器可能睡过)。超过它而 tick 仍说"未到窗口",
   * 只可能是两份文件不一致 ⇒ 落未判定并点名,绝不沿用一份过期读数出合格证。
   */
  mailProbeStaleWarnHours: 30,
}

const PROM_SYNC_SCRIPT = join(SELF_DIR, 'sync-prometheus-live-config.mjs')
const RENDER_SCRIPT = join(SELF_DIR, 'render-alertmanager-config.mjs')
// P9 的活性探针**不 import 派发器**(它是 .ts,且判的是机器状态不是被审内容),只按既有调用
// 形态派生它 —— 通道配置的解析住在派发器里,本文件再读一遍 .env 就是第二个真相
// (在检查里自拼 SMTP/Resend 同样被 §5e 与守门 81 禁止)。两条路径由 repoRoot 在函数内推导,
// 因为自检要在临时仓里造现场;模块级常量会让那一档永远走真仓。
const MAIL_PROBE_TICK = join(REPO, '.ihui-agent', 'state', 'mail-probe-tick.ts')
const MAIL_PROBE_LAST = join(REPO, '.ihui-agent', 'state', 'mail-probe-last.json')
const MAIL_PROBE_TIMEOUT_MS = Number(process.env.IHUI_MAIL_PROBE_TIMEOUT_MS || 45_000)
/**
 * Resend 腿台账证据的新鲜期(2026-11-21):通道自测按季度一次(`docs/PRODUCTION_INFRASTRUCTURE.md`
 * 的验收节拍),这里留 100 天 —— 比季度宽一档,免得"刚好过期一天"把已验过的腿读成没验过。
 * 过期只能说明"当年验过",不得替此刻背书(与 P10 的 24h 通道证明同一条口径)。
 */
const RESEND_PROOF_FRESH_DAYS = 100
/** 告警身份"确证没送到"的宽限期 = 守护派发层的失败退避(30min)。超过它仍是 false ⇒ 欠账。 */
const UNDELIVERED_GRACE_MS = 30 * 60 * 1000
/**
 * 欠账**清偿**台账(2026-11-04 立):只追加"这条未送达后来被证明条件已恢复"的注销记录。
 * 生产者的 `git-guardian-notify-state.json` **一个字都不改** —— `parseNotifyState` 会把未知字段
 * 整段剥掉,写进去的标注活不过守护下一轮;而且原 `delivered:false` 必须留在原处做可追溯审计
 * (用户明令:不许直接删除痕迹)。所以"覆盖"发生在**判定面**,不是改写生产台账。
 */
const UNDELIVERED_SETTLEMENTS_SUFFIX = join('.ihui-agent', 'state', 'undelivered-debt-settlements.json')
/**
 * 通道"此刻可用"的证明有效期。真投递成功(台账 delivered:true)或邮件探针 ok 都算证明,
 * 但只认 **24h 内** 的那一次:40 天前的成功只说明"当年通过",不得替此刻的清偿背书。
 */
const DEBT_CHANNEL_FRESH_MS = 24 * 3600_000
/**
 * "故障条件是否已恢复"的读数件登记表(只登记**确实有落盘读数**的告警身份)。
 * 未登记的告警一律按 `unknown` 处理 ⇒ 照旧挂账:新机制不得变成"没查就默认已清"的新通道。
 */
const DEBT_CONDITION_READERS = [
  { alert: 'Qoder 号池保活腿失效(本机会话不再回灌)', kind: 'qoder' },
  { alert: 'WorkBuddy 号池保活腿失效(本机会话不再回灌)', kind: 'workbuddy' },
]
/**
 * 读数件的命名式**只此一份**(2026-11-04 立)。`readDebtCondition` 与"登记覆盖"判据
 * (`checkDebtConditionRegistry`)必须由同一个函数推导文件名 —— 两处各拼一遍必漂开,
 * 而漂开的表现不是报错,是登记覆盖判据去扫一个**不是清偿实际读取的那个**目录/文件。
 */
const DEBT_CONDITION_FILE_SUFFIX = '-sync-task-last.json'
/** 登记项的 `kind` 会进路径,先锁形状:非法字符(尤其 `..` 与路径分隔符)一律按登记失效判。 */
const DEBT_CONDITION_KIND_RE = /^[a-z0-9][a-z0-9-]*$/i
const CLIENT_SYNC_RULER = 'scripts/check-qoder-session-sync-task.mjs'

function sha(buf) {
  return createHash('sha256').update(buf).digest('hex').slice(0, 16)
}

/**
 * 有界目录量算:只统计普通文件,**绝不跟随重解析点**(§26),到预算即停并如实标 truncated。
 * 返回 null = 量不到(目录不存在 / 权限),调用方必须落成"未判定"而不是 0。
 * `byTop: true` 在同一次遍历里顺带按**顶层条目**归集文件数/字节/最后一次动过的时刻,
 * 供红档点名归属(不额外走第二遍树);不带该选项时返回 `top: null`,口径与旧版逐字相同。
 */
function measureDir(path, { maxEntries = 120000, byTop = false } = {}) {
  if (!existsSync(path)) return null
  let bytes = 0
  let entries = 0
  let truncated = false
  const top = byTop ? new Map() : null
  const stack = [{ dir: path, owner: null }]
  try {
    if (lstatSync(path).isSymbolicLink() || lstatSync(path).isFile()) return null
  } catch {
    return null
  }
  // 根目录读不进去(权限/IO)时,后面的 `continue` 会让它一路读成 0 字节/0 条目 ——
  // 那就是把"读不到"写成"量到了 0"(§0.3 两向都不许)。先探一次根:坏 ⇒ 整次落 null。
  // 子目录读不进去仍是既有口径(预算内忽略),不在这条闸里冒充。
  try {
    readdirSync(path)
  } catch {
    return null
  }
  while (stack.length) {
    const { dir, owner } = stack.pop()
    let names
    try {
      names = readdirSync(dir)
    } catch {
      continue
    }
    for (const name of names) {
      if (entries >= maxEntries) {
        truncated = true
        break
      }
      const p = join(dir, name)
      let st
      try {
        st = lstatSync(p)
      } catch {
        continue
      }
      if (st.isSymbolicLink()) continue // 重解析点:断链与穿透都不得发生在这里
      if (st.isDirectory()) {
        stack.push({ dir: p, owner: top ? (owner ?? name) : null })
        continue
      }
      if (st.isFile()) {
        entries += 1
        bytes += st.size
        if (top) {
          const key = owner ?? '(顶层散文件)'
          let t = top.get(key)
          if (!t) {
            t = { name: key, files: 0, bytes: 0, newestMs: 0 }
            top.set(key, t)
          }
          t.files += 1
          t.bytes += st.size
          if (st.mtimeMs > t.newestMs) t.newestMs = st.mtimeMs
        }
      }
    }
    if (truncated) break
  }
  return {
    bytes,
    entries,
    truncated,
    top: top ? [...top.values()].sort((a, b) => b.files - a.files) : null,
  }
}

/**
 * 外部系统程序必须**先按绝对路径取**,取不到才回落裸名(2026-10-16 立)。
 *
 * 立因是实测,但**成因尚未分离**,所以这一处把两个候选一次堵死,并让它自己报名:
 *   现读事实:「2 格未判定 —— P3, P5·网盘同步客户端」每轮都出现在调度器那一档,而手工跑两格都绿;
 *   这两格恰是全巡检里**仅有的两处靠裸名派生外部程序**的(`w32tm.exe` / `tasklist.exe`)。
 *   已被现读否证的假设:"机器级 PATH 缺 system32"(HKLM 里在,且同一执行体下裸名 `cscript.exe` 解析成功,
 *   错的是 ETIMEDOUT 而非 ENOENT)。剩下的两个候选 —— ① 执行体继承的环境块与交互档不同(nssm 可覆写 PATH),
 *   ② 外部程序的**输出形状随登录账户区域设置变**(常驻档身份 NT AUTHORITY\SYSTEM 默认 en-US,交互档 zh-CN)。
 *   ① 由本函数堵死(绝对路径优先,不依赖 PATH);② 由 `parseLastSync` 补 en-US 那一形堵死。
 *   到底哪一档起的作用不必再猜:ok 分支的 detail 现在带 `(取用=绝对路径|裸名兜底)`,
 *   盘上凭据在 `.ihui-agent/state/ops-patrol-last.json`。修后现读:两档执行体都成「21 格绿(0 格未判定)」(自 10:53Z 起)。
 * 根一律取 `%SystemRoot%`(AGENTS §26:不得硬编码 C 盘);量不到根就只剩裸名一档,
 * 并把"试过哪些路径"写进未判定原因 —— 失明必须说得清为什么瞎(§0.3),不得只报格名。
 *
 * 纯函数 + 注入 `env`/`exists`:判据要能在非 Windows runner 上被成对夹具判,而不是靠当次机器态。
 */
const SYSTEM32_SUBDIR = 'System32'

/**
 * 裸名派生的形状锁材料(§22c 单一出处):门内自检与 §22c 镜像测试都吃这一份。
 * 拆成两份的失效形态是"门改了形状而测试仍绿" —— 那正是本仓记过多次的安静失效。
 */
const CALLSITE_SHAPE = {
  bareCallRe: /execFileSync\(\s*['"](?:w32tm|tasklist)/,
  resolverCallRe: /resolveSystemExe\(/g,
  resolverCalls: 2,
  whyRe: /running: null, why:/,
  viaRe: /取用档=/,
}

function systemExePaths(name, env = process.env) {
  const root = env.SystemRoot || env.windir || env.WINDIR || ''
  const out = []
  if (root) out.push(join(root, SYSTEM32_SUBDIR, name))
  out.push(name)
  return out
}

function resolveSystemExe(name, { env = process.env, exists = existsSync } = {}) {
  const tried = systemExePaths(name, env)
  for (const c of tried) {
    try {
      if (exists(c)) return { exe: c, tried, via: '绝对路径' }
    } catch {
      /* 单条探测失败不终结整轮:继续试下一档 */
    }
  }
  return { exe: tried[tried.length - 1], tried, via: '裸名兜底(绝对路径一档都没命中)' }
}

/** 年龄判定三态:量不到 → undetermined;超阈 → finding;否则 ok。 */
function ageVerdict(ageMs, maxAgeMinutes) {
  if (typeof ageMs !== 'number' || !Number.isFinite(ageMs)) return 'undetermined'
  return ageMs > maxAgeMinutes * 60_000 ? 'finding' : 'ok'
}

/**
 * `w32tm /query /status` 的输出有**两个**本地化陷阱,都由本机当次实测钉出(2026-09-29):
 *   ① 标签随系统语言变(中文"上次成功同步时间" / 英文"Last Successful Sync Time"),且 stdout 是
 *      **GBK** —— Node 按 UTF-8 解会得到乱码,所以下面先试 UTF-8、解不出再按 GBK 回退;
 *   ② 日期是**斜杠 + 单位数月/日/小时**(`2026/9/28 19:52:42`),不是 ISO。按 `\d{4}-\d{2}-\d{2}`
 *      写的正则在真实输出上**永不命中**,而它不报错 —— 只会让这一维长期安静地落在"未判定"。
 *      (§22c 那条红线就是为这一型立的:夹具必须逐字取自真实文件,否则测试是在复读实现。)
 * `w32tm` 打的是**本地时间**,所以按本地解析(不带 Z),换到非 UTC 时区的机器同样成立。
 * 两种标签都解不出 → null(未判定),不得把"解不出"读成"同步正常"。
 */
function parseLastSync(text) {
  if (!text) return null
  const lines = String(text).split(/\r?\n/)
  const want = /(Last Successful Sync Time|上次成功同步时间)/i
  for (const line of lines) {
    if (!want.test(line)) continue
    const m = line.match(/(\d{4})[/-](\d{1,2})[/-](\d{1,2})[ T]?(\d{1,2}):(\d{2}):(\d{2})/)
    if (m) {
      const pad = (s) => String(s).padStart(2, '0')
      const t = Date.parse(`${m[1]}-${pad(m[2])}-${pad(m[3])}T${pad(m[4])}:${m[5]}:${m[6]}`)
      if (Number.isFinite(t)) return t
    }
    // 月在前一档(`9/28/2026 7:52:42 PM`)—— 2026-10-16 立。立据是**身份差**这一条现读事实:
    // 跑巡检的常驻执行体是 `NT AUTHORITY\SYSTEM`(nssm 服务 IHUI-GIT-GUARD),而计划任务那一档是
    // Administrator;SYSTEM 用默认用户配置的区域设置 = en-US,交互档 = zh-CN。原先只认年份在前,
    // 月在前一律解不出 ⇒ 这是 P3 在班次里落"未判定"的两个候选成因之一(另一个是 PATH/取件档,
    // 由 `resolveSystemExe` 堵;**两者本轮一起补,所以现在不必赌是哪一个**,ok 行自带"取用=哪一档")。
    // 取值口径按 en-US 的 **月/日/年**;若某台机真是 日/月/年,月份位会 >12 ⇒ Date.parse 得 NaN ⇒
    // 继续往下掉到"未判定",**失效方向是多要一次说明,绝不会把时钟读成"刚同步过"**(§0.3/§0.10)。
    const alt = line.match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})[ T](\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)/i)
    if (alt) {
      let h = Number(alt[4])
      const mer = alt[7].toUpperCase()
      if (mer === 'PM' && h < 12) h += 12
      if (mer === 'AM' && h === 12) h = 0
      const pad = (s) => String(s).padStart(2, '0')
      const t = Date.parse(`${alt[3]}-${pad(alt[1])}-${pad(alt[2])}T${pad(h)}:${alt[5]}:${alt[6]}`)
      if (Number.isFinite(t)) return t
    }
  }
  return null
}

/** 未判定时必须给"看见了什么"(遮掉数字只留形状),否则下一轮还是同一条无名盲区。 */
function rawShapeSample(text, limit = 200) {
  const s = String(text || '')
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean)
    .slice(0, 3)
    .join(' ⏎ ')
    .replace(/\d/g, 'N')
  return s.slice(0, limit) || '(无输出)'
}

/**
 * 时钟**是否真的被同步过**(2026-10-03 立,P3 判据补一维)。
 *
 * 立因:`parseLastSync` 只解出"上次成功同步时间",P3 于是只比 age ⇒ 把两种完全不同的情况
 * 读成同一件事:① 时钟正常、只是距上次同步 9 小时;② 时钟**从未真正同步**。
 * 实测本机正是第②种:`w32tm /resync` 确实执行成功(时间戳已推进到 09:56:06),但同一份输出里
 * `Leap 指示符: 3(未同步)`、`层次: 0(未指定)` ⇒ 层级 0 = 源不可用,时钟没被任何 NTP 源校准。
 * 也就是说**只补"上次同步时间"这一维会给出假绿**,而这一格恰恰是判"本机时钟可信不可信"的。
 *
 * 两条判据(取自 `w32tm /query /status`,GBK/UTF-8 两种标签都认):
 *   - `Leap 指示符: 3(未同步)` ⇒ 明确未同步,这是**最硬**的一维;
 *   - `层次: 0(未指定)` ⇒ 层级 0 表示源不可用;层级 ≥1 才是真被某层源校准过。
 * 量不到任一位 ⇒ 返回 null(调用方按"未判定"处理,**不猜**)。
 */
function parseSyncQuality(text) {
  if (!text) return null
  const s = String(text)
  const leap = s.match(/(?:Leap\s+\w+\s*|Leap\s*)\s*[:：]\s*(\d)/i) || s.match(/Leap[^:：]*[:：]\s*(\d)/i)
  const stratum = s.match(/(?:Stratum|层次)\s*[:：]\s*(\d+)/i)
  if (!leap && !stratum) return null
  return {
    leap: leap ? Number(leap[1]) : null,
    stratum: stratum ? Number(stratum[1]) : null,
    unsynced: (leap && Number(leap[1]) === 3) || (stratum && Number(stratum[1]) === 0) || false,
  }
}

function runW32tm({ env = process.env, exists = existsSync } = {}) {
  const { exe, tried, via } = resolveSystemExe('w32tm.exe', { env, exists })
  let buf
  try {
    buf = execFileSync(exe, ['/query', '/status'], {
      windowsHide: true,
      timeout: 15000,
      maxBuffer: 1 << 20,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'buffer',
    })
  } catch (e) {
    return { text: null, why: `w32tm 派生失败:${e?.code || e?.message || '未知'}(取用档=${via};试过 ${tried.join(' | ')})` }
  }
  const asUtf8 = Buffer.from(buf).toString('utf8')
  const text = parseLastSync(asUtf8) === null ? new TextDecoder('gbk').decode(buf) : asUtf8
  return { text, why: null, via }
}

function newestMatching(dir, pattern) {
  if (!existsSync(dir)) return null
  let best = null
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return null
  }
  for (const n of names) {
    if (!pattern.test(n)) continue
    try {
      const st = statSync(join(dir, n))
      if (st.isFile() && (!best || st.mtimeMs > best.mtimeMs)) best = { name: n, mtimeMs: st.mtimeMs }
    } catch {
      /* 单项取不到不影响整体判定 */
    }
  }
  return best
}

/**
 * P1b:线上**真加载的告警规则名集合** ↔ 该实例按路径加载的那份规则文件,逐名对账。
 * 为什么不是比 `lastConfigTime`:本脚本第一版就是那么写的,而本机 Prometheus 3.14 的
 * `/api/v1/status/runtimeinfo` **根本没有这个字段**(实测响应只有 startTime/CWD/version…),
 * 于是那条判据只能永久落在"未判定" —— 字段缺席不该变成一格长期没人看的东西,换成名字集合直接对账后,
 * "改了没上岗"能被逐条点名。
 * 取材说明(守门 118 需要知道):这里比的"文件侧"就是**线上进程自己在读的那个路径**,
 * 不是拿磁盘冒充被审内容 —— 运行事实的输入本来长在磁盘上。
 */
async function checkRulesLoaded({ alertsFile, baseUrl = 'http://127.0.0.1:8815' }) {
  if (!existsSync(alertsFile)) return { id: 'P1b', state: 'undetermined', detail: `规则文件取不到:${alertsFile}` }
  let text
  try {
    text = readFileSync(alertsFile, 'utf8')
  } catch (e) {
    return { id: 'P1b', state: 'undetermined', detail: `规则文件读不到:${e?.message || e}` }
  }
  const declared = [...text.matchAll(/^\s*-\s+alert:\s*([A-Za-z0-9_.:-]+)\s*$/gm)].map((m) => m[1])
  if (!declared.length) {
    return { id: 'P1b', state: 'undetermined', detail: `文件里一条 "-alert" 都没解析到(${alertsFile})⇒ 尺子失效,不读成"线上已同步"` }
  }
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), 10000)
  let body
  try {
    const res = await fetch(`${baseUrl}/api/v1/rules?type=alert`, { signal: ac.signal })
    body = await res.json()
  } catch (e) {
    return { id: 'P1b', state: 'undetermined', detail: `线上规则接口不通:${e?.name || e?.message}` }
  } finally {
    clearTimeout(t)
  }
  const loaded = new Set()
  for (const g of body?.data?.groups || []) for (const r of g.rules || []) if (r?.name) loaded.add(String(r.name))
  if (!loaded.size) {
    return { id: 'P1b', state: 'undetermined', detail: '线上返回 0 条告警规则 —— 要么接口形态变了,要么规则整片没上岗,交人工' }
  }
  const missing = declared.filter((n) => !loaded.has(n))
  const extra = [...loaded].filter((n) => !declared.includes(n))
  if (missing.length) {
    return {
      id: 'P1b',
      state: 'finding',
      detail: `声明了但线上没上岗:${missing.join(', ')}(文件 ${declared.length} 条 / 线上 ${loaded.size} 条)`,
    }
  }
  return {
    id: 'P1b',
    state: 'ok',
    detail: `线上 ${loaded.size} 条,文件 ${declared.length} 条全在岗${extra.length ? `;线上多出 ${extra.length} 条(只报数,可能来自别的 rule_files):${extra.join(',')}` : ''}`,
  }
}

/**
 * P8 投递失败标记对账(2026-10-01 立)。生产者寄不出信时会留一份
 * `.ihui-agent/state/<类>-alert-UNDELIVERED.json`(§5e「失败必须响」的落地形态)。
 * 立因是当日实测:备份失败的通报**自己也没寄出去**(开机窗口里 SMTP 与 Resend 双双失败),
 * 而这枚标记除了一条"源码里必须出现该文件名"的断言外**没有任何生产消费者** ——
 * 于是"有一件事从来没人知道"这件事本身也没人知道。判据失效的表现永远是安静。
 * 三条判读,三态不并桶:
 *   ① 有标记 ⇒ finding,逐条点名 生产者/身份/标题/未送达时刻/原因(原因截断,永不外传正文);
 *   ② 目录或文件读不到、JSON 坏了 ⇒ **未判定**并点名(不得被"没有标记"的措辞顺带洗成通过);
 *   ③ 没有标记 **不等于** 通道可用 —— 只证明"没有生产者记录过投递失败",这半句必须印出来。
 * 结论串刻意只用标记里记录的 `at`,不用"几分钟前":守护按"身份 + 内容指纹"去重,
 * 每轮变动的文案会每轮生成一封新信 —— 重复告警本身就是缺陷(机主明令)。
 */
function checkUndeliveredAlertMarkers({ repoRoot = REPO } = {}) {
  const id = 'P8·投递失败标记'
  const dir = join(repoRoot, '.ihui-agent', 'state')
  if (!existsSync(dir)) return { id, state: 'undetermined', detail: `取不到标记目录:${dir}(非本机 / 尚无生产者 ⇒ 未判定,不读成"无未送达")` }
  let files
  try {
    // 正则刻意收窄到 §5e 的真形态 `<类>-alert-UNDELIVERED.json`（行 496 头注）。早先写宽成
    // /UNDELIVERED.*\.json$/i 会在 P10 立起 `undelivered-debt-settlements.json` 清偿台账后误命中它——
    // 那是台账不是告警标记，顶层是 $howToRead/entries，读不出 producer/alertId/at ⇒ 全字段报"(未记)"，
    // 让 P8 在"真标记 0 枚"时恒红。收窄后只认 `-alert-UNDELIVERED.json` 结尾，台账不再误入 P8。
    files = readdirSync(dir).filter((n) => /-alert-UNDELIVERED\.json$/i.test(n))
  } catch (e) {
    return { id, state: 'undetermined', detail: `标记目录读不到:${e?.code || e?.message || '未知'}` }
  }
  if (files.length === 0) {
    return { id, state: 'ok', detail: '无未送达标记(只证明"没有生产者记录过投递失败",**不证明邮件通道可用**)' }
  }
  // 两形字段都要认:pg-backup 那族写 `producer/alertId/title/reason/at`(at 是字符串时刻),
  // 守护那族写 `name/fp/why/ts`(ts 是 epoch 毫秒)。写死任意一族的键名,另一族的标记
  // 就会以"(缺字段)"报上去 —— 红档说胡话与判据沉默同样贵,而这一刻是真实发生的(2026-10-01 实测)。
  const pick = (o, keys) => {
    for (const k of keys) {
      const v = o?.[k]
      if (v !== undefined && v !== null && String(v).trim() !== '') return v
    }
    return null
  }
  const cap = (v, n = 90) => (v === null ? '(未记)' : String(v).replace(/[\r\n]+/g, ' ').slice(0, n))
  const items = []
  const broken = []
  for (const f of files) {
    let parsed = null
    try {
      // 与 apps/api ops-watch-reader 同口径:UTF-8 BOM 是编码签名(Windows PowerShell 5.1 写文件会留),
      // 不是坏 JSON —— 不剥掉就会把一份正常标记误判成"解析不出"。
      parsed = JSON.parse(readFileSync(join(dir, f), 'utf8').replace(/^\uFEFF/, ''))
    } catch (e) {
      broken.push(`${f}:${e?.code || e?.message || '解析失败'}`)
      continue
    }
    const rawTs = parsed?.ts
    const at = pick(parsed, ['at']) ?? (typeof rawTs === 'number' && Number.isFinite(rawTs) ? new Date(rawTs).toISOString() : null)
    items.push(
      [
        f,
        `生产者=${cap(pick(parsed, ['producer', 'source']))}`,
        `身份=${cap(pick(parsed, ['alertId', 'name']), 64)}`,
        `标题=${cap(pick(parsed, ['title', 'name']))}`,
        `未送达时刻=${cap(at, 40)}`,
        `原因=${cap(pick(parsed, ['reason', 'why']))}`,
      ].join(' | '),
    )
  }
  if (items.length === 0) return { id, state: 'undetermined', detail: `标记全部解析不出(未判定,不算已判):${broken.join(' ; ')}` }
  const parts = [`${items.length} 枚未送达标记 —— 有故障从未被人看见:${items.join(' ;; ')}`]
  if (broken.length) parts.push(`另有 ${broken.length} 枚解析不出(未判定,不算已判):${broken.join(' ; ')}`)
  return { id, state: 'finding', detail: parts.join(' | ') }
}

/**
 * P9 邮件通道**活性**(2026-10-01 立)。P8 只在"某个生产者自己记过投递失败"时才响,
 * 而 P8 绿的那句原文就是"无未送达标记…**不证明邮件通道可用**"——这半句从今天起有了配套尺子。
 *
 * 为什么不复用 --dry-run 那种"配置齐不齐"的判法:齐备的授权码过期、端口被封、发信域被拒,
 * 三者在配置面上都长得一模一样,而唯一会暴露它们的时刻恰好是一次真故障正需要那封信的时候
 * —— 也就是最需要告警、最不能失败的那一格。
 *
 * 三条不许多做的事:
 *   ① **零投递**:探针只做连接 + 认证握手后立即断开,不发一封信、不占收件人(机主的信箱
 *      不是这道门的耗材)。要确证 Resend 那一腿只能真发,故它单列"未判定"而不是被顺手算过。
 *   ② **班次节流 24h**:高频 AUTH 会被邮件服务商风控,那会把"本来是好的"读成"坏了"——
 *      一把自己制造故障的尺子比没有尺子更坏。未到窗口就读上次结论,读不到则"未判定"。
 *   ③ 三态不并桶:握手失败 = finding;取不到派发器 / 派生失败 / 输出解不出 = **未判定**
 *      并点名原因,绝不冒绿也绝不把"没看清"判成"通道坏了"。
 * 结论串里的时刻只取**上次真探测**那一刻(24h 才变一次),不写"几分钟前" —— 守护按
 * "身份 + 内容指纹"去重,每轮变动的措辞会每轮生成一封新信(重复告警本身就是缺陷)。
 */
function parseProbeOutput(text) {
  const lines = String(text ?? '').split(/\r?\n/)
  const channels = {}
  let verdict = null
  for (const raw of lines) {
    const line = raw.trim()
    const m = /^\[probe\]\s+(smtp|resend)=(\w+)\b\s*(.*)$/.exec(line)
    if (m) {
      channels[m[1]] = { verdict: m[2], why: m[3] || '' }
      continue
    }
    const v = /^\[probe\]\s+结论[:：](.*)$/.exec(line)
    if (v) verdict = v[1].trim()
  }
  if (Object.keys(channels).length === 0 || verdict === null) return null
  return { channels, verdict }
}

/** 节流判定(纯函数):取不到 tick ⇒ 视为"该跑了"(与 publicProbeDue 同一条底线)。 */
function mailProbeDue(nowMs, tickMs, intervalMs = LIMITS.mailProbeIntervalHours * 3600_000) {
  if (!Number.isFinite(tickMs)) return true
  return nowMs - tickMs >= intervalMs
}

/** 把一份探针结论投成巡检行(纯函数 —— 镜像测试直接喂构造面,不必真联网)。 */
function mailProbeRow(probe, { atMs }) {
  const id = 'P9·邮件通道活性'
  // 措辞里**只有绝对时刻**:守护按"身份 + 内容指纹"去重,而指纹吃整条 detail
  // (git-guardian 的 alertFingerprint),所以"距今 X 小时"这种逐轮变动的数字会让
  // 每一次巡检都生成一封新信 —— 重复告警本身就是缺陷(与 P8 头注同一条理由)。
  const at = new Date(atMs).toISOString()
  const parts = Object.entries(probe.channels)
    .map(([k, v]) => `${k}=${v.verdict}${v.why ? `(${v.why.slice(0, 80)})` : ''}`)
    .join(' ')
  const stamp = `上次探测 ${at}(班次 ${LIMITS.mailProbeIntervalHours}h)`
  if (probe.rc === 0) return { id, state: 'ok', detail: `至少一条通道确证可用;${parts} | ${stamp}` }
  if (probe.rc === 1)
    return { id, state: 'finding', detail: `通道确证不可用 —— 告警此刻寄不出去:${parts} | ${stamp}` }
  return {
    id,
    state: 'undetermined',
    detail: `探针没确证任何一条通道(配置缺失或该通道无零投递出口),**不得读成"通道坏了"**:${parts} | ${stamp}`,
  }
}

/**
 * 从出口层投递台账里取"Resend 腿真寄出去过"的最新一条证据(2026-11-21,第 105 项)。
 *
 * 只认三件事同时成立的行:`disposition='probe'`(通道自测,不是真告警)、`channel='resend'`、
 * `to` 非空(没有收件人的行构不成"到端证据")。台账取不到 / 形状坏 / 全部过期 ⇒ 返回 null 或
 * `stale:true`,调用方**不升级**(失效方向恒为"维持未判定,多要一次定向说明")。
 */
function readResendDeliveryProof({ repoRoot = REPO, now = Date.now(), freshDays = RESEND_PROOF_FRESH_DAYS } = {}) {
  const file = join(repoRoot, '.ihui-agent', 'state', 'mail-send-ledger.jsonl')
  let text
  try {
    text = readFileSync(file, 'utf8')
  } catch {
    return null
  }
  let best = 0
  for (const line of text.split(/\r?\n/)) {
    if (!line) continue
    // 先按字面量粗筛(台账可到百 KB 级,全量 JSON.parse 没必要);粗筛只做减负,不做判定。
    if (!line.includes('"probe"') || !line.includes('"resend"')) continue
    let row
    try {
      row = JSON.parse(line)
    } catch {
      continue
    }
    if (!row || row.disposition !== 'probe' || row.channel !== 'resend') continue
    if (typeof row.to !== 'string' || !row.to.trim()) continue
    const t = Date.parse(String(row.at || ''))
    if (!Number.isFinite(t)) continue
    if (t > best) best = t
  }
  if (!best) return null
  return { atMs: best, stale: now - best > freshDays * 86400_000 }
}

/**
 * 把"真投递台账证明过"这件事接到一份探针结论上(2026-11-21,第 105 项)。
 *
 * 只在 `resend` 这一格是 `undetermined` 时才动它 —— 已经 `ok`/`fail`/`unconfigured` 的结论
 * 有它自己的来源,台账不去覆盖。证据过期/取不到 ⇒ 原样返回(不做任何"大概可用"的推断)。
 */
function withResendEvidence(parsed, { repoRoot = REPO, now = Date.now() } = {}) {
  if (parsed?.channels?.resend?.verdict !== 'undetermined') return parsed
  const proof = readResendDeliveryProof({ repoRoot, now })
  if (!proof || proof.stale) return parsed
  const channels = {
    ...parsed.channels,
    resend: { verdict: 'ok', why: `真投递台账证明该腿可用(at ${new Date(proof.atMs).toISOString()})` },
  }
  const anyOk = channels.smtp?.verdict === 'ok' || channels.resend?.verdict === 'ok'
  const rc = parsed.rc === 2 && anyOk ? 0 : parsed.rc
  return { ...parsed, channels, rc }
}

async function checkMailChannelLiveness({
  now = Date.now(),
  repoRoot = REPO,
  runner = null,
  loadRunner = null,
  tickFile = MAIL_PROBE_TICK,
  lastFile = MAIL_PROBE_LAST,
} = {}) {
  const id = 'P9·邮件通道活性'
  const sender = join(repoRoot, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
  const tsx = join(repoRoot, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')

  /**
   * **零投递加载探针,每轮都跑**(2026-10-19 立,立项凭据是当晚一次两小时的静默失效):
   · 19:29→21:32 到人邮件一封都没寄出去,起因只是某会话把 `packages/types/src/ai-world.ts`
     **从磁盘**删掉(索引与 HEAD 都还在 ⇒ HEAD 面的悬空导入门与孤儿删除门双双射程外),
     barrel 起不来 ⇒ 唯一发信出口 `notify-deploy-failure.ts` 连同纯文本降级**一起崩**;
   · 而本格的 SMTP 探针每 `mailProbeIntervalHours` 才真跑一趟,其余轮次**复述缓存结论**
     ⇒ 通道可以坏着最多 6 小时没人知道;
   · 最后暴露它的是"某条告警真去寄而寄失败"——也就是说:**没有告警要寄的那段时间,
     通道坏了量不到**。这正是不该有的失效方向(§0.10:宁可多要一次定向说明,绝不能静默)。
   加载探针只跑 `--help`(零网络、零投递、不占收件人),代价是每轮一次子进程;
   崩了就立刻判红并点名缺的是哪个模块 —— 这是**量到的事实**,不是"取不到输入"(§0.3 分得清这两者)。
   */
  const loadProbeModuleError = (text) => {
    const t = String(text || '')
    const m = t.match(/ERR_MODULE_NOT_FOUND[\s\S]{0,400}?Cannot find module '([^']+)'/) || t.match(/Cannot find module '([^']+)'/)
    return m ? m[1] : null
  }
  if (existsSync(tsx) && existsSync(sender)) {
    const lr =
      loadRunner ||
      (() => {
        try {
          const stdout = execFileSync(process.execPath, [tsx, sender, '--help'], {
            cwd: repoRoot,
            windowsHide: true, // §5b
            timeout: MAIL_PROBE_TIMEOUT_MS, // 守门 80
            maxBuffer: 1 << 20,
            stdio: ['ignore', 'pipe', 'pipe'],
            encoding: 'utf8',
          })
          return { status: 0, stdout: String(stdout || ''), stderr: '' }
        } catch (e) {
          return {
            status: typeof e?.status === 'number' ? e.status : 2,
            stdout: String(e?.stdout || ''),
            stderr: String(e?.stderr || e?.message || ''),
          }
        }
      })
    let l
    try {
      l = await lr()
    } catch (e) {
      return { id, state: 'undetermined', detail: `加载探针派生失败(未判定,不当"通道坏了"):${String((e && e.message) || e).slice(0, 120)}` }
    }
    const missing = loadProbeModuleError(`${l.stderr || ''}\n${l.stdout || ''}`)
    if (missing)
      return {
        id,
        state: 'finding',
        detail:
          `发信出口**根本起不来**(零投递加载探针 ` +
          `node apps/api/node_modules/tsx/dist/cli.mjs apps/api/scripts/notify-deploy-failure.ts --help` +
          ` 崩):缺模块 ${missing} ⇒ 这一段时间里该寄的信一封都寄不出去,而 SMTP 侧探针量不到这件事。` +
          `先按字节把缺的那个源文件补回并重建其包(索引/HEAD 仍在位时用 git show HEAD:<path>),` +
          `再跑 node scripts/git-guardian.mjs --notify-test 端到端复验`,
      }
    if (l.status !== 0)
      return {
        id,
        state: 'undetermined',
        detail: `加载探针 rc=${l.status} 但不是缺模块形态(不据此判"通道坏了"):${String(l.stderr || l.stdout || '(无输出)').split(/\r?\n/).slice(0, 2).join(' | ').slice(0, 160)}`,
      }
  }
  const readTick = () => {
    try {
      const t = String(readFileSync(tickFile, 'utf8')).trim()
      const n = Number(t)
      return Number.isFinite(n) && String(n) === t ? n : Date.parse(t)
    } catch {
      return NaN
    }
  }
  const readLast = () => {
    try {
      const o = JSON.parse(readFileSync(lastFile, 'utf8'))
      if (!o || typeof o !== 'object' || !Number.isFinite(Number(o.atMs)) || !o.probe) return null
      return o
    } catch {
      return null
    }
  }
  const tick = readTick()
  if (!mailProbeDue(now, tick)) {
    const last = readLast()
    if (!last)
      return {
        id,
        state: 'undetermined',
        detail: `未到 ${LIMITS.mailProbeIntervalHours}h 班次窗口,而上一轮结论文件取不到 ⇒ 没判,不读成"已验过"`,
      }
    // tick 与结论都在而结论本身已经老过一档 ⇒ 两把内部时钟不一致,只能报矛盾,
    // 不得沿用一份过期结论出合格证。措辞同样只带绝对时刻(指纹吃 detail)。
    if (now - Number(last.atMs) > LIMITS.mailProbeStaleWarnHours * 3600_000)
      return {
        id,
        state: 'undetermined',
        detail: `节流与结论文件不一致:未到班次窗口而缓存已老于 ${LIMITS.mailProbeStaleWarnHours}h(上次探测 ${new Date(Number(last.atMs)).toISOString()})⇒ 未判定,不沿用过期读数`,
      }
    return mailProbeRow(withResendEvidence(last.probe, { repoRoot, now }), { atMs: Number(last.atMs) })
  }

  // sender / tsx 已在本函数开头取过(加载探针要用同一对路径,§0.6 不留第二份取值)
  if (!existsSync(sender))
    return {
      id,
      state: 'finding',
      detail: `唯一发信出口不在位:${sender} ⇒ 到人链路结构上不可能寄信(这是量到的事实,不是"取不到输入")`,
    }
  if (!existsSync(tsx))
    return {
      id,
      state: 'undetermined',
      detail: `tsx 入口不在位(${tsx})而出口文件在 ⇒ 本格没判,不读成"通道坏了"`,
    }
  const call =
    runner ||
    (() => {
      try {
        const stdout = execFileSync(process.execPath, [tsx, sender, '--probe'], {
          cwd: repoRoot,
          windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
          timeout: MAIL_PROBE_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
          maxBuffer: 1 << 20,
          stdio: ['ignore', 'pipe', 'pipe'],
          encoding: 'utf8',
        })
        return { status: 0, stdout: String(stdout || ''), stderr: '' }
      } catch (e) {
        return {
          status: typeof e?.status === 'number' ? e.status : 2,
          stdout: String(e?.stdout || ''),
          stderr: String(e?.stderr || e?.message || ''),
        }
      }
    })
  let r
  try {
    r = await call()
  } catch (e) {
    return { id, state: 'undetermined', detail: `派生探针失败(未判定,不是"通道坏了"):${e?.message || e}` }
  }
  const parsed = parseProbeOutput(r.stdout)
  if (!parsed) {
    const missingSmtp = loadProbeModuleError(`${r.stderr || ''}\n${r.stdout || ''}`)
    if (missingSmtp)
      return {
        id,
        state: 'finding',
        detail: `SMTP 探针同样以缺模块崩(缺 ${missingSmtp})⇒ 出口起不来,通道量不到就等于坏(与加载探针同判)`,
      }
    return {
      id,
      state: 'undetermined',
      detail: `探针输出解不出三态结论(rc=${r.status}):${(r.stderr || r.stdout || '(无输出)').split(/\r?\n/).slice(0, 2).join(' | ')}`,
    }
  }
  /**
   * Resend 腿的**台账证据升级**(2026-11-21 立,第 105 项):零投递探针结构上验不了它
   * (REST 直发,不发消息就没有握手可做)⇒ 这一腿长期恒 `undetermined`。而真投递台账
   * (`.ihui-agent/state/mail-send-ledger.jsonl`,出口层每次投递都追写一行)里
   * `disposition="probe" ∧ channel="resend"` 的行就是"这条腿真寄出去过"的事实。
   * 判据只认**新鲜**(`RESEND_PROOF_FRESH_DAYS` 内)且**有收件人**的那一条;台账取不到 /
   * 行形状坏 ⇒ 不升级(一律维持 undetermined,失效方向恒为"多要一次定向说明")。
   */
  const effective = withResendEvidence(parsed, { repoRoot, now })
  // rc 的权威口径住在派发器自己的退出码里(它才知道"有没有一条被确证过")。这里只在
  // **拿不到退出码**时(被杀 / 派生异常)才按结论行兜底推断 —— 两处各推一遍必然漂开,
  // 而漂开的表现是把"未判定"洗成"可用"。
  const parsedForRc = effective
  let rc =
    r.status === 0 || r.status === 1 || r.status === 2
      ? r.status
      : parsedForRc.channels.smtp?.verdict === 'ok' || parsedForRc.channels.resend?.verdict === 'ok'
        ? 0
        : parsedForRc.channels.smtp?.verdict === 'fail' || parsedForRc.channels.resend?.verdict === 'fail'
          ? 1
          : 2
  // 派发器的 rc 是按它自己出的结论算的(它看不见台账)⇒ 台账把唯一那条 undetermined 补成
  // ok 之后,rc 也要跟着落到 0,否则"证据已证明可用"仍被写成未判定(读数与事实相反)。
  if (rc === 2 && (parsedForRc.channels.smtp?.verdict === 'ok' || parsedForRc.channels.resend?.verdict === 'ok')) rc = 0
  const row = mailProbeRow({ ...effective, rc }, { atMs: now })
  // 结论先落盘再返回:写不进去也必须给出本轮结论(否则一次盘错就永久失明 —— 与 P5 tick 同规矩)。
  try {
    mkdirSync(dirname(lastFile), { recursive: true })
    writeFileSync(lastFile, JSON.stringify({ atMs: now, atISO: new Date(now).toISOString(), probe: { ...effective, rc } }, null, 1), 'utf8')
    writeFileSync(tickFile, String(now), 'utf8')
  } catch (e) {
    row.detail += ` | ⚠️ 结论落盘失败(${e?.code || e?.message}),下一轮会重探`
  }
  return row
}

/**
 * 欠账的**逐条**裁决台账。为什么不用巡检那张行级裁决账(ops-patrol-adjudications.json):
 * 它的 anchor 是行 id,一条裁决会把"今天这两条"与"下个月新出现的那条"一起盖住 ——
 * 那等于用一次静音永久关掉这一维(守门 134 把锚点下沉到「文件 × 判据 × ack 键」同一课)。
 * 这里 anchor 是 `身份 + 内容指纹 + 那一笔的时刻`:换一个新故障 = 新指纹 = 照旧红;
 * 同名同指纹的**复发**是新的一笔(时刻不同)⇒ 上一次裁决不替它免。
 */
function loadDebtAcks(file = join(REPO, 'scripts/data/undelivered-debt-acks.json')) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    return { entries: Array.isArray(parsed?.entries) ? parsed.entries : [], readError: null }
  } catch (e) {
    if (e?.code === 'ENOENT') return { entries: [], readError: null }
    return { entries: [], readError: `欠账裁决台账取不到/解析失败:${e?.message || e}` }
  }
}

/**
 * 欠账与裁决的**配对键**只有一份实现:身份 + 内容指纹 + 这一次的时刻。
 * 键里没有时刻 ⇒ 同名同指纹的下一次未送达会被上一次裁决顺手免掉。
 */
function anchorTs(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return String(v)
  const p = Date.parse(String(v ?? '').trim())
  return Number.isFinite(p) ? String(p) : ''
}

function debtAnchor(name, fp, ts) {
  return [String(name ?? '').trim(), String(fp ?? '').trim(), anchorTs(ts)].join('|')
}

/** 一条裁决是否真免掉这笔欠账:身份 + 指纹 + 这一次的时刻逐字对上,四件套齐,且未到期。 */
function ackCoversDebt({ ack, name, fp, ts, now }) {
  if (String(ack?.alert ?? '').trim() !== String(name ?? '')) return false
  if (String(ack?.fp ?? '').trim() !== String(fp ?? '').trim()) return false
  // 一次裁决裁的是**这一次未送达**,不是这个告警名的永久静音:必须逐字对上台账里那一笔的时刻。
  // 少了这一段,"上次那条我裁过了"会自动免掉下一次同名同指纹的新欠账 —— 而同一件故障复发时
  // 指纹往往是**同一个**(detail 只写绝对时刻,而我刻意要求只写绝对时刻)。
  // 用户明令「抑制告警必须有终态」与守门 134「锚点粒度不够细 ⇒ 换个写法就净零逃逸」同一条课。
  const at = Date.parse(String(ack?.atTs ?? '').trim())
  if (!Number.isFinite(at) || at !== Number(ts)) return false
  if (['reason', 'owner', 'reviewBy'].some((k) => !String(ack?.[k] ?? '').trim())) return false
  const until = Date.parse(`${String(ack.reviewBy).trim()}T23:59:59Z`)
  return Number.isFinite(until) && now <= until
}

/**
 * 清偿台账读取口。三态与裁决台账同规矩:文件不在位 = 零注销;坏 JSON = `readError`,
 * 调用方按**零注销**继续问责(方向:宁可多报一条,不得凭坏文件静默洗掉欠账)。
 */
function loadDebtSettlements(file) {
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    const list = Array.isArray(parsed?.entries) ? parsed.entries : []
    return { entries: list, readError: null }
  } catch (e) {
    if (e?.code === 'ENOENT') return { entries: [], readError: null }
    return { entries: [], readError: `清偿台账取不到/解析失败:${e?.message || e}` }
  }
}

/** 清偿台账的锚点(与裁决共用 `debtAnchor` 一份实现:身份 + 指纹 + 那一笔的时刻)。 */
function settlementAnchor(row) {
  return debtAnchor(row?.alert, row?.fp, Number.isFinite(row?.debtTsMs) ? row.debtTsMs : row?.debtTs)
}

/**
 * 追加一条注销记录(幂等:同锚点只留第一条;写前重读一次并合并,避免与并发巡检轮互相覆盖)。
 * 返回是否真的新增 —— 调用方据此决定"这一轮算不算清偿"。
 */
function appendDebtSettlement({ file, entry }) {
  let entries = []
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'))
    if (Array.isArray(parsed?.entries)) entries = parsed.entries
  } catch {
    /* 文件不在位/坏了:从空台账起写,本条注销照样落盘(坏文件由读取口报名,不在这里静默) */
  }
  if (entries.some((e) => settlementAnchor(e) === settlementAnchor(entry))) return false
  entries.push(entry)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(
    file,
    JSON.stringify(
      {
        $howToRead:
          '欠账清偿台账:每条 = 一次"delivered:false 的告警后来被证明故障条件已恢复且通道可用"的注销。原件仍在 .ihui-agent/state/*notify-state*.json 里(delivered:false 未改写),这里只是判定面的覆盖记录。',
        entries,
      },
      null,
      1,
    ),
    'utf8',
  )
  return true
}

/**
 * 某条告警的"故障条件是否已恢复"(2026-11-04 立)。三态,且**只有 green 才允许清偿**:
 *   · green   —— 读数件最近一次结论为全绿,且那次读数**晚于这笔欠账**(否则是"故障前就绿",证不了恢复);
 *   · red     —— 读数件明确仍有 breach(条件未恢复);
 *   · unknown —— 没登记读取器 / 读数件取不到 / 结论不是 ok / 读数早于欠账 ⇒ 一律不清偿。
 * 未登记身份走 unknown 是刻意的:清偿能力只对"确实有判据读数"的告警开放,不做"人人默认已愈"。
 */
function readDebtCondition({ name, repoRoot = REPO, debtTs }) {
  const reader = DEBT_CONDITION_READERS.find((r) => String(name ?? '').trim() === r.alert)
  if (!reader)
    return { state: 'unknown', basis: '没有登记这条告警的"条件是否已恢复"读数件(不据此清偿)' }
  const fileName = debtConditionFileName(reader.kind)
  const file = join(repoRoot, '.ihui-agent', 'state', fileName)
  let parsed
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'))
  } catch (e) {
    return {
      state: 'unknown',
      basis: `读数件 ${fileName} 取不到(${e?.code || e?.message || '未知'})`,
    }
  }
  const overall = String(parsed?.overall ?? '')
  const checkedAt = String(parsed?.checkedAt ?? '')
  const at = Date.parse(checkedAt)
  const dims = Object.values(parsed?.dims ?? {})
  if (overall === 'breach')
    return { state: 'red', basis: `判据 ${CLIENT_SYNC_RULER} 仍为 breach @ ${checkedAt || '未知时刻'}` }
  if (overall !== 'ok' || !Number.isFinite(at) || dims.length === 0)
    return {
      state: 'unknown',
      basis: `判据 ${CLIENT_SYNC_RULER} 这一轮没有可判结论(overall=${overall || '空'})`,
    }
  if (dims.some((d) => String(d?.verdict) !== 'ok'))
    return { state: 'unknown', basis: `判据 ${CLIENT_SYNC_RULER} 仍有维不是 ok(不是全绿)` }
  if (!Number.isFinite(Number(debtTs)) || at < Number(debtTs))
    return {
      state: 'unknown',
      basis: `最近一次全绿读数 ${checkedAt} 早于这笔欠账(${new Date(Number(debtTs)).toISOString()}) ⇒ 不能证明已恢复`,
    }
  return { state: 'green', basis: `判据 ${CLIENT_SYNC_RULER} ${dims.length} 维全绿 @ ${checkedAt}` }
}

/**
 * 读数件文件名(登记表与"登记覆盖"判据共用这一份推导,见 DEBT_CONDITION_FILE_SUFFIX 处的立因)。
 */
function debtConditionFileName(kind) {
  return `${String(kind ?? '')}${DEBT_CONDITION_FILE_SUFFIX}`
}

/** 读数件是否**可被清偿判据消费**:能解析、有 overall、有 checkedAt、dims 非空。 */
function debtConditionShape(parsed) {
  const overall = String(parsed?.overall ?? '')
  const checkedAt = String(parsed?.checkedAt ?? '')
  const dims =
    parsed?.dims && typeof parsed.dims === 'object' && !Array.isArray(parsed.dims) ? Object.keys(parsed.dims) : []
  return { overall, checkedAt, dims, usable: Number.isFinite(Date.parse(checkedAt)) && overall !== '' && dims.length > 0 }
}

/**
 * "登记表覆盖率"的取材面(2026-11-04 立)。
 *
 * 立因:P10 的清偿只对**登记表里确有读数件**的告警身份开放。于是登记表自己成了新的单点 ——
 * 生产者新增一条读数件(落盘 `${kind}-sync-task-last.json`)而没人补登记时,它产生的告警
 * 永远走 `unknown`:既不会被清偿、也不会在 P10 里变红,**没有任何判据会喊**。
 *
 * 这个判据只判**消费侧**(登记承诺的读数路径是否成立),不判采集及时性:
 *   · 磁盘上每个读数件都必须被登记(否则该源告警永久 unknown)⇒ 未登记判红;
 *   · 每条登记都必须指向一个**真实可解析**的读数件(否则那条登记等于没写)⇒ 失效判红;
 *   · `最近产出时刻` 只报名不判红:读数是旧的只让它判不出恢复(fail-safe),不会造成假清偿。
 * 读数件目录整个取不到 / 一个读数产出都没有 ⇒ 未判定(不在别的机器上冒充"已全部登记")。
 */
function inspectDebtConditionRegistry({ repoRoot = REPO, registry = DEBT_CONDITION_READERS } = {}) {
  const dir = join(repoRoot, '.ihui-agent', 'state')
  const artifacts = []
  const registrations = []
  const findings = []
  if (!existsSync(dir)) return { dir, dirExists: false, readError: null, artifacts, registrations, findings }
  let names
  try {
    names = readdirSync(dir)
  } catch (e) {
    return {
      dir,
      dirExists: true,
      readError: `读数件目录读不到:${e?.code || e?.message || '未知'}`,
      artifacts,
      registrations,
      findings,
    }
  }
  const parsedByFile = new Map()
  const readArtifact = (name) => {
    if (parsedByFile.has(name)) return parsedByFile.get(name)
    const row = { file: join(dir, name), relPath: ['.ihui-agent', 'state', name].join('/'), parsed: null, broken: null }
    try {
      row.parsed = JSON.parse(readFileSync(row.file, 'utf8'))
    } catch (e) {
      row.broken = `读数件解析不出(${e?.code || e?.message || '未知'})`
    }
    parsedByFile.set(name, row)
    return row
  }
  // ── 不看登记表先扫磁盘:读数件清单是"产出事实",登记表只能被它审 ──────────────
  const artifactKinds = new Set()
  for (const name of names) {
    if (!name.endsWith(DEBT_CONDITION_FILE_SUFFIX)) continue
    const kind = name.slice(0, -DEBT_CONDITION_FILE_SUFFIX.length)
    if (!kind) continue
    artifactKinds.add(kind)
    const r = readArtifact(name)
    artifacts.push({
      kind,
      name,
      relPath: r.relPath,
      producedAtMs: producedAt(r.file),
      ...debtConditionShape(r.parsed),
      broken: r.broken,
    })
  }
  artifacts.sort((a, b) => a.name.localeCompare(b.name))
  const kindOf = new Map()
  const seenAlerts = new Map()
  for (const entry of registry) {
    const alert = String(entry?.alert ?? '').trim()
    const kind = String(entry?.kind ?? '').trim()
    const name = debtConditionFileName(kind)
    const row = { alert, kind, name, relPath: ['.ihui-agent', 'state', name].join('/'), ...debtConditionShape(null) }
    registrations.push(row)
    if (!alert || !kind) {
      findings.push(`登记项形状坏(alert/kind 有空值):${JSON.stringify(entry)}`)
      continue
    }
    if (!DEBT_CONDITION_KIND_RE.test(kind)) {
      findings.push(`登记项 ${alert} 的 kind「${kind}」不合命名式(会拼出非法读数件路径)⇒ 该告警永远 unknown`)
      continue
    }
    if (seenAlerts.has(alert) && seenAlerts.get(alert) !== kind) {
      findings.push(`同一告警身份 ${alert} 被登记到两个读数件(${seenAlerts.get(alert)} / ${kind})⇒ 后一条永远不生效`)
    }
    seenAlerts.set(alert, kind)
    if (!kindOf.has(kind)) kindOf.set(kind, [])
    kindOf.get(kind).push(alert)
  }
  // ── 登记承诺的读数件是否真实可消费 ────────────────────────────────────────────
  for (const a of artifacts) {
    const alerts = kindOf.get(a.kind)
    a.registered = Array.isArray(alerts) && alerts.length > 0
    a.registeredFor = a.registered ? alerts : []
    if (!a.registered) {
      findings.push(
        `读数件 ${a.name}(${a.relPath})未登记 ⇒ 它产生的告警在 P10 里永远 unknown、永不清偿`,
      )
      continue
    }
    if (a.broken || !a.usable) {
      findings.push(
        `登记失效:读数件 ${a.name}(${a.relPath})${a.broken || `内容不构成可判结论(overall=${a.overall || '空'},dims=${a.dims.length})`} ⇒ 该登记救不出告警,仍会永远 unknown`,
      )
    }
  }
  for (const row of registrations) {
    if (!row.alert || !row.kind || !DEBT_CONDITION_KIND_RE.test(row.kind)) continue
    if (artifactKinds.has(row.kind)) {
      Object.assign(row, { exists: true, ...debtConditionShape((parsedByFile.get(row.name) || {}).parsed) })
      continue
    }
    row.exists = false
    // 一个读数件都没产出时上层判未判定(无从对账);有产出就说明这台机在跑,缺席的那条登记已失效。
    if (artifacts.length > 0)
      findings.push(`登记失效:${row.alert} 指向的读数件 ${row.name} 不在位 ⇒ 该告警永远走 unknown(登记等于没写)`)
  }
  return { dir, dirExists: true, readError: null, artifacts, registrations, findings }
}

/**
 * P10 的登记覆盖率尺子(判据本体)。红=有读数产出没人登记,或登记指向的读数件不可消费;
 * 未判定=目录取不到/一个产出都没有。**只有这行能回答"漏登记会不会被抓住"**。
 */
function checkDebtConditionRegistry({ repoRoot = REPO, registry = DEBT_CONDITION_READERS } = {}) {
  const id = 'P10·登记覆盖'
  const r = inspectDebtConditionRegistry({ repoRoot, registry })
  const listing = r.artifacts.length
    ? r.artifacts
        .map(
          (a) =>
            `${a.kind}(${a.registered ? '已登记' : '未登记'},${a.relPath},最近产出=${a.producedAtMs ? ISO(a.producedAtMs) : '量不到'},最近读数=${a.checkedAt || '无'},overall=${a.overall || '无'})`,
        )
        .join(' ; ')
    : '(无)'
  // 红档措辞必须**逐轮稳定**:守护发信指纹吃 detail,读数件 mtime 每产出一次就变,
  // 写进红档 = 同一处未登记每轮一封新信(本文件 P10 头注与 AGENTS §5e 同一条禁令)。
  // 因此红档只点名"叫什么/在哪/有没有登记",最近产出时刻由本行的 artifacts 字段供机器枚举。
  const listingStable = r.artifacts.length
    ? r.artifacts
        .map((a) => `${a.kind}(${a.registered ? '已登记' : '未登记'},${a.relPath}${a.broken ? ',读数件解析不出' : ''})`)
        .join(' ; ')
    : '(无)'
  const dangling = r.registrations
    .filter((x) => !x.alert || !x.kind || !DEBT_CONDITION_KIND_RE.test(x.kind) || !x.exists)
    .map((x) => (x.alert ? `${x.alert} → ${x.name || '(kind 坏)'}` : '(空值登记项)'))
  const tail = `${listing}${dangling.length ? ` | 登记未成立 ${dangling.length} 条:${dangling.join(' ; ')}` : ''}`
  if (!r.dirExists)
    return { id, state: 'undetermined', detail: `取不到读数件目录:${r.dir}(非本机 / 尚未产出 ⇒ 未判定,不读成"登记齐全")` }
  if (r.readError) return { id, state: 'undetermined', detail: `${r.readError} ⇒ 未判定` }
  if (r.artifacts.length === 0)
    return {
      id,
      state: 'undetermined',
      detail: `没有任何 *${DEBT_CONDITION_FILE_SUFFIX} 读数产出 ⇒ 登记是否有效无从对账(未判定,不读成已登记);登记表 ${r.registrations.length} 条,${tail}`,
      artifacts: r.artifacts,
      registrations: r.registrations,
    }
  const machine = { artifacts: r.artifacts, registrations: r.registrations }
  if (r.findings.length)
    return {
      id,
      state: 'finding',
      detail: `读数件有 ${r.findings.length} 处登记缺口/失效:${r.findings.join(' ;; ')} | 读数件清单(不含逐轮变动的产出时刻,时刻见本行 artifacts 字段):${listingStable}`,
      ...machine,
    }
  return {
    id,
    state: 'ok',
    detail: `读数件 ${r.artifacts.length} 个全部已登记且可解析,登记表 ${r.registrations.length} 条全部指向在位的读数件 | 读数件清单:${tail}`,
    ...machine,
  }
}

/**
 * P10 未送达欠账(2026-10-01 立)。它问的不是"现在有没有挂账标记",而是
 * **"那些被记下过'没寄出去'的告警身份,后来到底有没有到人"** —— 两问不同:
 * P8 的标记文件会被**下一次任意成功投递**清掉,于是"某件事从来没送到人"可以在
 * 标记被清的那一刻起彻底隐形(2026-10-01 实测:`孤儿删除引用巡检命中` 记着
 * delivered:false,而 P8 同一轮报"无未送达标记")。
 *
 * 判读四条,缺一都会让它变成一台瞎尺子:
 *   ① 认的是**状态台账**里 `delivered === false` 且已超过宽限期的条目(逐条点名 + 时刻);
 *   ② 没有 `delivered` 键的条目属旧形态,**只报数不判红**(否则上线当天即恒红);
 *   ③ 目录/文件/JSON 任一层取不到 ⇒ **未判定**并点名,绝不被"没有欠账"的措辞顺带洗成通过;
 *   ④ 有**逐条**出口(loadDebtAcks):免掉的条数照旧报名,到期或复发自动回红 ——
 *      一条永远修不动、又没有出处的红,结局和恒红门一样是"大家学会不看它"。
 *   ⑤ **清偿三分支(2026-11-04 立)**:条件已恢复 + 通道此刻可用 ⇒ 写一条"已注销"记录并移出红档;
 *      条件已恢复但通道仍坏 ⇒ 保留 `delivered:false` 并记"通道阻塞"(不许当已清偿);
 *      条件仍未恢复(或判不出)⇒ 原样保留。原台账一字不改 ⇒ "曾未送达"的痕迹永久可追溯。
 * 措辞里只有绝对时刻,不写"已挂 N 分钟":指纹吃 detail,逐轮变动的数字 = 每轮一封新信。
 * 生产者不写死清单:扫 `.ihui-agent/state/*notify-state*.json`,谁的台账带 delivered 这一维就查谁 ——
 * 新增生产者自动进射程,而"手工登记一份生产者名单"必然腐烂(§4 对 RN_ONLY_BRAND_KEYS 同课)。
 */
function checkUndeliveredAlertDebt({
  repoRoot = REPO,
  now = Date.now(),
  graceMs = UNDELIVERED_GRACE_MS,
  acks = [],
  channelOkAtMs = null,
  // 清偿用的"通道此刻可用"证明时刻(毫秒)。可注入:夹具里不许回落去读**真机**的探针件。
  channelProvenOkAtMs = null,
  // 条件三态的注入面(测试用):{ [告警身份]: { state:'green'|'red'|'unknown', basis } }。
  // 未给的条目回落 `readDebtCondition` —— 生产面永远走读数件,不在巡检里硬编码结论。
  conditions = null,
  // 是否真的落盘注销记录。只读档(无 --apply)照旧把可清偿项计入欠账,不谎称已清。
  apply = false,
  settlementFile = null,
} = {}) {
  const id = 'P10·未送达欠账'
  const dir = join(repoRoot, '.ihui-agent', 'state')
  if (!existsSync(dir))
    return { id, state: 'undetermined', detail: `取不到台账目录:${dir}(非本机 / 尚无派发者 ⇒ 未判定,不读成"无欠账")` }
  let files
  try {
    files = readdirSync(dir).filter((n) => /notify-state.*\.json$/i.test(n))
  } catch (e) {
    return { id, state: 'undetermined', detail: `台账目录读不到:${e?.code || e?.message || '未知'}` }
  }
  if (files.length === 0)
    return { id, state: 'ok', detail: '没有任何派发状态台账(这台机还没有守护发过信)——不是"欠账为零"' }
  const settleFile = settlementFile || join(repoRoot, UNDELIVERED_SETTLEMENTS_SUFFIX)
  const settlements = loadDebtSettlements(settleFile)
  const settledByAnchor = new Map()
  for (const r of settlements.entries) {
    const a = settlementAnchor(r)
    if (a) settledByAnchor.set(a, r)
  }
  const debts = []
  const legacy = []
  const broken = []
  const usedAnchors = new Set()
  const usedSettlements = new Set()
  const settledRows = []
  let acked = 0
  let entriesSeen = 0
  let coveredByChannel = 0
  let channelBlocked = 0
  let settleableReadOnly = 0
  let settledThisRun = 0
  // 先解析全部台账(单遍读文件,但要在判欠账之前先算出"通道有没有被证明可用")。
  const ledgers = []
  for (const f of files) {
    let parsed
    try {
      parsed = JSON.parse(readFileSync(join(dir, f), 'utf8'))
    } catch (e) {
      broken.push(`${f}:${e?.code || e?.message || '解析失败'}`)
      continue
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      broken.push(`${f}:顶层不是对象`)
      continue
    }
    ledgers.push({ f, parsed })
  }
  // 通道最近一次"有收件人且投递成功"的时刻(毫秒,0 = 量不到/通道从未通)。
  // 取径:邮件通道活性探针的落盘件(`.ihui-agent/state/mail-probe-last.json`,P9 同一个生产者写的),
  // **只认 verdict==='ok' 且确实有收件人的那次** —— 探针说 ok 而台账一条都没寄出去,
  // 那是"探针只验了握手、不代表真寄到人",此时 channelOkSinceMs 保持 0(不豁免任何欠账)。
  // **必须可注入**(channelOkAtMs):夹具仓库里没有探针件,若让它回落去读**真机**的
  // MAIL_PROBE_LAST,夹具造的台账(ts 更早)会被真机的探针时刻全数豁免 ⇒ 五态自检恒红,
  // 而红的原因与被测逻辑无关。2026-10-03 实测踩过,判据自身没错是**取材没隔离**。
  // 探针件路径由 repoRoot 推导(模块级常量会让夹具档去读真机)。
  let channelOkSinceMs = Number.isFinite(channelOkAtMs) ? Number(channelOkAtMs) : 0
  if (!Number.isFinite(channelOkAtMs)) {
    try {
      const probe = JSON.parse(readFileSync(join(dir, 'mail-probe-last.json'), 'utf8'))
      const at = Number(probe?.atMs)
      const smtp = probe?.probe?.channels?.smtp
      const resend = probe?.probe?.channels?.resend
      const anyOk = smtp?.verdict === 'ok' || resend?.verdict === 'ok'
      if (anyOk && Number.isFinite(at) && at > 0) channelOkSinceMs = at
    } catch {
      /* 探针件取不到 ⇒ 视为"量不到通道何时好的" ⇒ 不豁免(方向:宁可多报,不得凭空洗掉欠账) */
    }
  }
  // 清偿用的"通道此刻可用"证据:停写探针 ok 与**本台账里最晚一次真投递成功**取较晚者。
  // 真投递成功比探针更强 —— 它证明"此刻经这条通道确实把信送到了收件人"。
  let latestDeliveredMs = 0
  for (const { parsed } of ledgers) {
    for (const v of Object.values(parsed)) {
      const t = Number(v?.ts)
      if (v?.delivered === true && Number.isFinite(t)) latestDeliveredMs = Math.max(latestDeliveredMs, t)
    }
  }
  const channelProvenMs = Number.isFinite(channelProvenOkAtMs)
    ? Number(channelProvenOkAtMs)
    : Math.max(channelOkSinceMs, latestDeliveredMs)
  // 只认 24h 内的证明:更早的成功说明"当年通过",不得替此刻的清偿背书。
  const channelOkNow = channelProvenMs > 0 && now - channelProvenMs <= DEBT_CHANNEL_FRESH_MS
  const debtLine = (f, name, v, ts, suffix = '') =>
    `${f} | 身份=${String(name).slice(0, 64)} | 指纹=${String(v.fp ?? '').slice(0, 12)} | 记于=${new Date(ts).toISOString()}${suffix}`
  for (const { f, parsed } of ledgers) {
    for (const [name, v] of Object.entries(parsed)) {
      entriesSeen += 1
      const ts = Number(v?.ts)
      if (typeof v?.delivered !== 'boolean') {
        legacy.push(`${f}#${name}`)
        continue
      }
      if (v.delivered === true) continue
      if (!Number.isFinite(ts)) {
        broken.push(`${f}#${name}:ts 不是数字`)
        continue
      }
      // ① 已注销:条件曾恢复且通道可用,由本巡检写过审计行。原件仍留在生产者台账里
      // (delivered:false 未改写),这里只把它移出"仍在欠账"的红档。
      const anchor = debtAnchor(name, v.fp, ts)
      const settledRow = settledByAnchor.get(anchor)
      if (settledRow) {
        settledRows.push(settledRow)
        usedSettlements.add(anchor)
        continue
      }
      // **通道故障期漏网 ⇒ 已被事实性覆盖,不计欠账(2026-10-03 立,P10 自我循环根治)**
      // 立因:2026-09-26~09-30 `apps/api/.env` 缺 `ALERT_EMAIL_TO`,notifyGuardRed 在**派发前**
      // 就失败 ⇒ 4 条被记 `delivered:false`;09-30T01:01 通道修好后这 4 个身份对应的底层故障
      // (.env 漂移 / 合并吞并对账)**再未复发** ⇒ 没有任何同名告警去覆盖它们 ⇒ 欠账永久挂账。
      // 后果是死循环:P10 红 → 寄信(P10 自己那封**寄成功了**,躺在"元运维巡检红 delivered:true"
      // 里)→ 但成功投递只覆盖**同名**条目,覆盖不到这 4 个身份 → 下一轮 P10 仍红。
      // 实测 115 轮判红、详情逐字去重仅 1 种(sha256 c1b33f15a1e1)、寄出 24 封。
      // 判据:欠账 ts **早于**通道最近一次"有收件人且投递成功"的时刻 ⇒ 那次成功证明通道已通,
      // 收件人当时正在收信,这几封漏网属通道故障期,不该永久追责。
      // 口径说明:这是**事实性覆盖**(通道已恢复),不是"假定已读" —— 与下面人工裁决那条
      // (`undelivered-debt-acks.json`,需 alert+fp+atTs 毫秒级逐字对上,实测 2 条裁决零命中、
      // 形同虚设)不是一回事;后者留着,给"通道一直好、但某条确实没寄出去"那种真欠账用。
      if (channelOkSinceMs > 0 && ts < channelOkSinceMs) {
        coveredByChannel += 1
        continue
      }
      const waitMin = Math.round((now - ts) / 60000)
      if (waitMin < graceMs / 60000) continue
      if (acks.some((a) => ackCoversDebt({ ack: a, name, fp: v.fp, ts, now }))) {
        acked += 1
        usedAnchors.add(anchor)
        continue
      }
      // ② 清偿三分支:条件已恢复才谈得上清偿;通道仍坏一律保留欠账并记"通道阻塞"。
      const cond = conditions?.[String(name)] ?? readDebtCondition({ name, repoRoot, debtTs: ts })
      if (cond?.state === 'green' && channelOkNow && apply) {
        const entry = {
          alert: String(name),
          fp: String(v.fp ?? ''),
          debtTs: new Date(ts).toISOString(),
          debtTsMs: ts,
          settledAt: new Date(now).toISOString(),
          by: 'ops-patrol:P10',
          basis: String(cond.basis || '条件已恢复'),
          channelProofAt: new Date(channelProvenMs).toISOString(),
          // 原件快照:就算生产者台账下一轮被真投递改写,这里也留得住"曾未送达"的事实。
          original: { fp: v.fp, ts, delivered: false },
        }
        if (appendDebtSettlement({ file: settleFile, entry })) settledThisRun += 1
        settledRows.push(entry)
        usedSettlements.add(anchor)
        continue
      }
      // 只写**绝对时刻**:守护的发信指纹吃 detail,任何"距今/已挂 N 分钟"都会逐轮变动,
      // 于是同一件故障每轮生成一封新信(AGENTS §5e 与用户明令「一直在报警你干啥吃的」)。
      let suffix = ''
      if (cond?.state === 'green' && channelOkNow) {
        settleableReadOnly += 1
        suffix = ' | 可清偿(条件已恢复+通道可用),但本轮未 --apply 落盘 ⇒ 不计已注销'
      } else if (cond?.state === 'green') {
        channelBlocked += 1
        suffix = ' | 通道阻塞:故障条件已恢复,但通道此刻未被证明可用 ⇒ 保留 delivered:false,不算已清偿'
      }
      debts.push(debtLine(f, name, v, ts, suffix))
    }
  }
  if (entriesSeen === 0 && !broken.length)
    return { id, state: 'ok', detail: '台账存在但没有任何告警身份条目(首次发信前)' }
  const tail = []
  if (acked) tail.push(`已逐条裁过 ${acked} 条(裁的是那一笔,到期或复发即回红)`)
  // 注销必须逐条可见:只报一个数字等于让"已清偿"变成没人能复核的话。
  if (settledRows.length)
    tail.push(
      `已注销 ${settledRows.length} 条(条件已恢复 + 通道此刻可用;原 delivered:false 逐字留在生产者台账,审计见 ${basename(settleFile)})${settledThisRun ? `,其中本轮新增 ${settledThisRun}` : ''}:` +
        settledRows
          .map(
            (r) =>
              `身份=${String(r?.alert ?? '').slice(0, 64)} | 指纹=${String(r?.fp ?? '').slice(0, 12)} | 记于=${String(r?.debtTs ?? '')} | 注销于=${String(r?.settledAt ?? '')} | 依据=${String(r?.basis ?? '')}`,
          )
          .join(' ; '),
    )
  // 通道阻塞与"只读档可清偿"都必须报名 —— 免掉/没免的东西都要能被复核。
  if (channelBlocked)
    tail.push(`通道阻塞 ${channelBlocked} 条(条件已恢复但通道此刻未被证明可用 ⇒ 保留欠账,不许当已清偿)`)
  if (settleableReadOnly) tail.push(`可清偿 ${settleableReadOnly} 条但本轮未 --apply ⇒ 未落注销记录(照旧计入欠账)`)
  // 通道故障期漏网被事实性覆盖的条数也要报名 —— 免掉的东西必须可见,否则"欠账清零"会
  // 变成一句没人能复核的话(本仓最高频失效型:把没判/没查写成判过了)。
  if (coveredByChannel)
    tail.push(
      `另有 ${coveredByChannel} 条记于通道修复前(通道已实测恢复,那次成功投递证明收件人当时在收信 ⇒ 不计欠账)`,
    )
  // 免掉的每一条都必须**当场对得上一次真投递** —— 否则那条裁决只是在替一个
  // 并没有发生过的清偿背书(实测:台账写 alert 而指纹留空,曾被读成"这一格已裁")。
  const proven = acks.filter((a) => usedAnchors.has(debtAnchor(a?.alert, a?.fp, a?.atTs)))
  if (acked && proven.length !== acked)
    tail.push(`⚠️ 裁决命中 ${acked} 条而可复核 ${proven.length} 条 —— 以可复核数为准`)
  const unmatchedAcks = acks.filter((a) => !usedAnchors.has(debtAnchor(a?.alert, a?.fp, a?.atTs)))
  if (unmatchedAcks.length)
    tail.push(`另有 ${unmatchedAcks.length} 条裁决本轮找不到对应欠账(报名不判红:账可能已被真投递清偿,但清单不能悄悄胖起来)`)
  const unmatchedSettlements = settlements.entries.filter((e) => !usedSettlements.has(settlementAnchor(e)))
  if (unmatchedSettlements.length)
    tail.push(
      `另有 ${unmatchedSettlements.length} 条注销记录本轮找不到对应欠账(报名不判红:该条可能已被真投递覆盖,但清单不能悄悄胖起来)`,
    )
  if (settlements.readError) tail.push(`⚠️ ${settlements.readError} ⇒ 本轮按零注销判(该红的照旧红)`)
  if (legacy.length) tail.push(`旧形态条目 ${legacy.length} 条(无 delivered 键,只报数不判红)`)
  if (broken.length) tail.push(`解析不出 ${broken.length} 处:${broken.join(' ; ')}`)
  if (debts.length) {
    const parts = [`${debts.length} 条告警被记为"没寄出去"且此后再没有被成功投递覆盖 —— 这件事从未到人:${debts.join(' ;; ')}`]
    if (tail.length) parts.push(tail.join(' | '))
    return { id, state: 'finding', detail: parts.join(' | ') }
  }
  return {
    id,
    // 只有"坏掉的条目"而无任何可判项时,答案是**未判定**,不是 ok 加一句附注 ——
    // 把没判写成判过了是本仓最高频的失效型。
    state: broken.length && !legacy.length && !acked ? 'undetermined' : 'ok',
    detail: `无未清偿欠账(${files.length} 本台账、${entriesSeen} 条身份逐条判过)${tail.length ? ' | ' + tail.join(' | ') : ''}`,
  }
}

/**
 * P5 心跳表:每一项是"某个执行体最近一次产出证据的时刻"。
 * 文件不存在一律 undetermined(它可能是别人那台机才有的形态),**不计为通过也不计为红**。
 * `databases` / `execCands` 是**测试通道**(镜像测试要能造"清单里有第二个库"与"清单解析不出"
 * 两种现场,又不必为此改动真仓 runner);生产调用不传,语义不变 —— 与节拍审计同一个约定。
 */

/**
 * 部署环(IHUI-DEPLOYLOOP)的**活源**台账路径。
 *
 * **为什么不是 `join(REPO, 'deploy/win/deploy-loop.log')`(2026-10-15 修)**:
 * 活着的 IHUI-DEPLOYLOOP 服务由 nssm 托管,其 AppParameters 指向**生产 checkout 的副本**
 * `D:\DevEnv\ihui-prod\deploy\win\ihui-deploy-loop.ps1` —— `install-deploy-loop-service.ps1`
 * 的 `$Root = Resolve-IhuiProjectRoot -StartDir $PSScriptRoot`,即在哪份 checkout 里装就跑哪份。
 * 那一份把心跳/轮询台账写到它自己的 `deploy/win/deploy-loop.log`,每 60 秒一轮都在追加。
 * 仓库内的 `D:\IHUI-AI/deploy/win/deploy-loop.log` 只是历史/镜像,活环根本不写它 —— 巡检若读它,
 * 会把这个每 60 秒都在跑的活环误判成"停更 3305 分钟"(2026-10-15 实测红即此成因)。
 * 故这里解析生产 checkout 的那一份(`devEnvRoot` 即 `D:\DevEnv`,再进 `ihui-prod`)。
 * 语义守恒:文件存在但陈旧 ⇒ 仍正确报红(活环真停了);文件不存在 ⇒ undetermined(不冒充"没问题")。
 */
// 生产 checkout 根的判据已下沉单源 lib/prod-checkout-root.mjs（2026-10-30，RP-90）：
// 同一条「线上此刻取材根」先前有三门各拼一次(devEnvRoot 双形态把 ihui-prod 挡在探测面外的机器上
// 会恒指不存在的根)，现只许一份实现。本门只薄再导出 —— 既有 import 面(含 check-credential-health.mjs
// 与本门 __test__ 出口)一字不动，消费方一律改取 lib，避免 lib 反向依赖 2600 行门体(§0.6)。
import { prodCheckoutRoot, prodDeployLoopLog } from './lib/prod-checkout-root.mjs'
export { prodCheckoutRoot, prodDeployLoopLog }

function heartbeatRows({ now, devEnv, databases, execCands = EXEC_CANDIDATES }) {
  const rows = []
  const push = (label, path, maxAgeMinutes, note) => {
    let ageMs = null
    if (!existsSync(path)) rows.push({ label, state: 'undetermined', detail: `取不到:${path}`, note })
    else {
      try {
        ageMs = now - statSync(path).mtimeMs
      } catch {
        ageMs = null
      }
      rows.push({
        label,
        state: ageVerdict(ageMs, maxAgeMinutes),
        ageMin: ageMs === null ? null : Math.round(ageMs / 60000),
        limitMin: maxAgeMinutes,
        detail: ageMs === null ? '时间戳取不到' : `${Math.round(ageMs / 60000)} 分钟前 | 阈 ${maxAgeMinutes * 60} 秒级`,
        note,
      })
    }
  }
  push('部署环迭代', prodDeployLoopLog(), LIMITS.deployLoopLogMin, 'IHUI-DEPLOYLOOP 60s 一轮(读生产 checkout 台账)')
  // ── 数据库备份产出(2026-10-01 起:逐库、只认本链产物)─────────────────────
  // 旧判据是"取目录里最新的一个 .dump"。当日实测证明它会把**别人链的产物**读成本链的合格证:
  // 本链(IHUI-PG-BACKUP,命名 `ihui_dev_<日期>_<时刻>.dump`)最新一份停在 09-30 03:00,
  // 已越过 26h 阈值;而目录里同时躺着 `ihui-dev-20260930-1830.dump` —— 那是旁生产者
  // `scripts/backup-pg-local.ps1` 的短横线命名。旧巡检因此打印"最新 …1830.dump / 1113 分钟前"
  // 并报绿,而节拍审计同一时刻现读结论是 `broken —— 两库 20261001 MISSING`。
  // 三条改动:① 被审库清单读自**真正在执行的那份 runner**(与节拍审计共用一份解析实现,
  //           不在这里抄第二个名字 —— 两处实现必漂移,是本仓记过最多次的失效型);
  //         ② 逐库只认本链命名,取**最坏**的那一库出头(一库齐备不得替另一库作证);
  //         ③ 旁族文件只点名、绝不作为证据 —— 它更新于本链之后时必须说清,否则下一个人还会去读它。
  const pgDir = join(devEnv, 'backups/pg')
  const dbs = resolveDatabases(databases === undefined ? {} : { databases }, execCands)
  if (!dbs.parsed) {
    rows.push({
      label: '数据库备份产出',
      state: 'undetermined',
      detail: `未判定:被审库清单解析不出(${dbs.reason})⇒ 不读成"备份齐备"`,
      note: `阈值 ${LIMITS.pgDumpMaxAgeHours * 60} 秒级`,
    })
  } else {
    let names = []
    try {
      names = existsSync(pgDir) ? readdirSync(pgDir) : []
    } catch {
      names = []
    }
    const mtimeOf = (n) => {
      try {
        const st = statSync(join(pgDir, n))
        return st.isFile() ? st.mtimeMs : null
      } catch {
        return null
      }
    }
    let worst = null
    const perDb = []
    for (const db of dbs.databases) {
      const re = dumpNameReFor(db)
      const owned = names
        .filter((n) => re.test(n))
        .map((n) => ({ name: n, mtime: mtimeOf(n) }))
        .filter((f) => f.mtime !== null)
        .sort((a, b) => b.mtime - a.mtime)
      if (owned.length === 0) {
        perDb.push(`${db}=无本链产物`)
        // "这一库没有任何本链档"是**缺账**,不是"没判" —— 判 finding,不得落 undetermined 蒙过去
        if (!worst || worst.mtime !== null) worst = { db, name: null, mtime: null }
        continue
      }
      perDb.push(`${db}→${owned[0].name}`)
      if (!worst || owned[0].mtime < worst.mtime) worst = { db, name: owned[0].name, mtime: owned[0].mtime }
    }
    const dirNewest = newestMatching(pgDir, /\.dump$/)
    // 归属交给那一份分类器判(它区分 'dump'=本链 / 'dump-foreign'=旁族 / 'sqlgz' / 'unrelated'),
    // 巡检不再自己回答"这名字算不算我们链产的" —— 那正是本行要防的第二处实现
    const isChainOwn = (n) => !!n && classifyFileName(n, dbs.databases).family === 'dump'
    const foreignNote =
      dirNewest && !isChainOwn(dirNewest.name) && worst && (worst.mtime === null || dirNewest.mtimeMs > worst.mtime)
        ? `旁族文件 ${dirNewest.name}(命名不属本链,疑为 scripts/backup-pg-local.ps1 一类)更新于这之后 —— 未当作本链证据`
        : null
    const limitMin = LIMITS.pgDumpMaxAgeHours * 60
    const note = `清单来源 ${dbs.source || '(未知)'};逐库:${perDb.join(' / ')}`
    if (!names.length) {
      rows.push({ label: '数据库备份产出', state: 'undetermined', detail: `目录取不到或为空:${pgDir}`, note })
    } else if (worst.mtime === null) {
      rows.push({
        label: `数据库备份产出·${worst.db}`,
        state: 'finding',
        detail: `${worst.db} 在本目录内没有任何本链产物(其余库:${perDb.filter((p) => !p.startsWith(`${worst.db}=`)).join(' / ') || '无'})`,
        note: [note, foreignNote].filter(Boolean).join(' | '),
      })
    } else {
      const ageMs = now - worst.mtime
      rows.push({
        label: `数据库备份产出·${worst.db}`,
        state: ageVerdict(ageMs, limitMin),
        ageMin: Math.round(ageMs / 60000),
        limitMin,
        detail: `本链最坏库 ${worst.db} 的最新档 ${worst.name} 距今 ${Math.round(ageMs / 60000)} 分钟 | 阈 ${limitMin * 60} 秒级`,
        note: [note, foreignNote].filter(Boolean).join(' | '),
      })
    }
  }
  push('凭据活性巡检', join(REPO, '.ihui-agent/state/credential-health-last.json'), LIMITS.credentialHealthMaxAgeHours * 60, '计划任务 6h')
  push('公网路径探测', join(REPO, '.ihui-agent/state/public-path-probe-last.json'), LIMITS.publicProbeMaxAgeHours * 60, '守护 30min 派一次')
  return rows
}

export function baiduSyncRunning({ env = process.env, exists = existsSync } = {}) {
  // 2026-10-07 实测:客户端已升级为 Unite 架构,同步组件进程族 = BaiduNetdiskUnite /
  // baidunetdiskhost(旧 BaiduNetbox.exe 不再存在);判"客户端在跑"按进程族并判。
  // 2026-10-16 改**绝对路径优先**并带上失败原因:原先裸名在守护那一档 ENOENT ⇒ 返回 null,
  // 而 P5 那一行只印「tasklist 派生失败 ⇒ 未判定」,既不说试过哪条路径也不说为什么瞎(§0.3)。
  const { exe, tried, via } = resolveSystemExe('tasklist.exe', { env, exists })
  let out
  try {
    out = execFileSync(exe, ['/FO', 'CSV', '/NH'], {
      windowsHide: true,
      timeout: 15000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (e) {
    return { running: null, why: `tasklist 派生失败:${e?.code || e?.message || '未知'}(取用档=${via};试过 ${tried.join(' | ')})` }
  }
  const s = String(out || '')
  // 空输出/错误文本都不算"进程不在":那一型是**没量到**,把它读成 finding 就是拿盲区冒充故障,
  // 反过来读成 ok 更是把瞎掉写成健康(§0.3 两向都不许)。
  if (/^\s*ERROR/i.test(s) || s.split(/\r?\n/).filter((x) => x.includes('.exe')).length < 3)
    return { running: null, why: `tasklist 有回话但量不到进程清单(前 80 字符:${rawShapeSample(s, 80)})`, via }
  return { running: /"?BaiduNetbox\.exe"?|"?BaiduNetdiskUnite\.exe"?|"?baidunetdiskhost\.exe"?/i.test(s), why: null, via }
}

/**
 * P1:运行副本是否落后于仓库源。判据委托给既有实现 `sync-prometheus-live-config.mjs --check`,
 * 不在这里重写派生逻辑(两处实现必漂移)。rc=0 且输出里没有"落后"才算一致。
 */
function checkPrometheusLive({ apply, runner }) {
  if (!existsSync(PROM_SYNC_SCRIPT)) {
    return { id: 'P1', state: 'undetermined', detail: '同步器不在位 ⇒ 没判,不读成"一致"' }
  }
  const call = runner || ((args) => {
    try {
      const stdout = execFileSync(process.execPath, [PROM_SYNC_SCRIPT, ...args], {
        cwd: REPO,
        windowsHide: true,
        timeout: 60000,
        maxBuffer: 1 << 22,
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
      })
      return { code: 0, out: String(stdout || '') }
    } catch (e) {
      return { code: typeof e.status === 'number' ? e.status : 2, out: String(e.stdout || ''), err: String(e.stderr || e.message) }
    }
  })
  const r = call(['--check'])
  const text = `${r.out || ''}${r.err || ''}`
  const stale = /落后|需要写回|drift/i.test(text)
  if (!stale && r.code === 0) return { id: 'P1', state: 'ok', detail: '运行副本与仓库源一致' }
  if (!stale && r.code !== 0) return { id: 'P1', state: 'undetermined', detail: `同步器 rc=${r.code} 且没报"落后"—— 结论不明,不去猜` }
  if (!apply) return { id: 'P1', state: 'finding', detail: '运行副本落后于仓库源;出路 --apply(它会自带现场归档 + POST /-/reload)' }
  const w = call(['--reload'])
  const wt = `${w.out || ''}${w.err || ''}`
  const reloaded = /热加载|reload/i.test(wt) && w.code === 0
  return {
    id: 'P1',
    state: reloaded ? 'fixed' : 'finding',
    detail: reloaded ? '已写回并热加载' : `已尝试写回但热加载未确认(rc=${w.code}):${wt.split(/\r?\n/).filter(Boolean).pop() || '(无输出)'}`,
  }
}

/** P2:Alertmanager 生效副本 ↔ 模板渲染产物逐字节对账。只报哈希与长度,内容含凭据,永不打印。 */
function checkAlertmanagerLive({ now, apply, devEnv }) {
  const live = join(devEnv, 'monitor/alertmanager/alertmanager.yml')
  if (!existsSync(RENDER_SCRIPT)) return { id: 'P2', state: 'undetermined', detail: '渲染器不在位 ⇒ 没判' }
  if (!existsSync(live)) return { id: 'P2', state: 'undetermined', detail: `运行副本取不到:${live}` }
  const scratchDir = join(REPO, '.ihui-agent/tmp/ops-patrol')
  const scratch = join(scratchDir, 'alertmanager.rendered.yml')
  let rendered
  try {
    mkdirSync(scratchDir, { recursive: true })
    execFileSync(process.execPath, [RENDER_SCRIPT, '--out', scratch], {
      cwd: REPO,
      windowsHide: true,
      timeout: 60000,
      maxBuffer: 1 << 22,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
    })
    rendered = readFileSync(scratch)
  } catch (e) {
    return { id: 'P2', state: 'undetermined', detail: `渲染取不到(不出结论):${e?.message || e}` }
  }
  let liveBuf
  try {
    liveBuf = readFileSync(live)
  } catch (e) {
    return { id: 'P2', state: 'undetermined', detail: `运行副本读不到:${e?.message || e}` }
  }
  if (Buffer.compare(rendered, liveBuf) === 0) return { id: 'P2', state: 'ok', detail: `逐字节等值(${liveBuf.length} B)` }
  const diff = `渲染 ${rendered.length} B sha:${sha(rendered)} | 生效 ${liveBuf.length} B sha:${sha(liveBuf)}`
  if (!apply) return { id: 'P2', state: 'finding', detail: `生效副本与模板漂了(${diff});出路 --apply(先归档现场再热加载)` }
  try {
    const stamp = new Date(now).toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '')
    renameSync(live, `${live}.stale-${stamp}`)
    copyFileSync(scratch, live)
    return { id: 'P2', state: 'needs-reload', detail: `现场已归档为 ${live}.stale-${stamp},新副本已写入(${diff})` }
  } catch (e) {
    return { id: 'P2', state: 'finding', detail: `写回失败,生效副本原样未动:${e?.message || e}` }
  }
}

async function reloadEndpoint(url) {
  const ac = new AbortController()
  const t = setTimeout(() => ac.abort(), 8000)
  try {
    const res = await fetch(url, { method: 'POST', signal: ac.signal })
    return res.status
  } catch (e) {
    return `失败:${e?.name || e?.message}`
  } finally {
    clearTimeout(t)
  }
}

function checkClock({ now }) {
  const { text, why, via } = runW32tm()
  if (why) return { id: 'P3', state: 'undetermined', detail: why }
  const at = parseLastSync(text)
  if (at === null)
    return {
      id: 'P3',
      state: 'undetermined',
      // 盲区必须说得清"看见了什么形状",否则下一轮还是同一条无名未判定(§0.3)。
      // 数字一律遮成 N 只留形状:这一格每 15 分钟被量一次,逐轮变动的时刻进结论串会把去重打成每轮一封新信
      // (本文件 P10 头注立过同一条禁令)。
      detail: `两种标签都没解出"上次成功同步"—— 不猜 | 看到的形状:${rawShapeSample(text)}`,
    }
  const ageH = (now - at) / 3600000
  const q = parseSyncQuality(text)
  // 判红时必须带**可执行出口**(AGENTS §5e-1 出口 1):只报"上次同步 9 小时前"而不给
  // 怎么修,收信人无从下手,这一格就退化成"每 4 小时提醒一次没人会动的机器态"。
  // 另:detail 只写**绝对时刻**,不写"距今 N 小时" —— 本文件 P10 头注(:696)自己立过这条禁令
  // (守护的发信指纹吃 detail,逐轮变动的数字 = 每轮一封新信,实测该格 28 次判红里
  // 8.2→8.5→8.7 逐轮递增,每次都算"新故障")。此前 P3 违反了自己的禁令。
  const quality = q ? ` | 同步状态:${q.unsynced ? '未同步' : '已同步'}(leap=${q.leap} 层次=${q.stratum})` : ' | 同步状态:未判定'
  if (q?.unsynced)
    return {
      id: 'P3',
      // **层次 0 降级为 undetermined,不是 finding**(2026-10-03 改判,此前 28 次判红全无效)。
      // 立因:实测本机 `w32tm /resync` **执行成功**但时钟仍是 `Leap 3 / 层次 0` ——
      // 根因是 **UDP/123 出站被宿主网络策略整体阻断**(实测 8.8.8.8:53 / 114.114.114.114:53 /
      // 223.5.5.5:53 全可连,唯独 time.windows.com:123 与四个内网网关全超时)⇒
      // 「w32tm /resync」这条出口在**能执行**的前提下依然无效,给了也修不好。
      // §5e-1 出口 3:出口坏 + 事实为真但不可整改 ⇒ 报"未判定"并**报名**,
      // 不再用 finding 每 4 小时教人忽略这封信。真出现"能 resync 却没同步"时
      // (层次 ≥1 但 age 超阈),下面那条仍判红 —— 那一型是能靠 resync 修的。
      state: 'undetermined',
      detail: `上次成功同步 ${ISO(at)}${quality} —— **UDP/123 出站不可达 ⇒ 时钟无法被 NTP 校准(层次 0)**;` +
        `此格降级为未判定登记(不是"忘了同步"):resync 已实测无效,不作为出口。` +
        `若换到可达 NTP 源(内网源/放行 UDP 123),本格会自动回到正常判读。`,
    }
  if (ageH > LIMITS.ntpMaxAgeHours) {
    return {
      id: 'P3',
      state: 'finding',
      detail: `上次成功同步 ${ISO(at)}(已超阈 ${LIMITS.ntpMaxAgeHours} 小时)${quality} | 出路:w32tm /resync(需管理员;同步后本格自动转绿)`,
    }
  }
  return {
    id: 'P3',
    state: 'ok',
    // "取用=绝对路径/裸名兜底"是**自证的取件档** —— 下次这一格再瞎,不必重新猜是哪一档起的左右。
    detail: `上次成功同步 ${ISO(at)} | 阈 ${LIMITS.ntpMaxAgeHours} 小时${quality}(取用=${via})`,
  }
}

/** promtool 发现:目录名带版本(<devEnv>/monitor/prometheus/prometheus-<ver>/promtool.exe),不写死版本号。 */
function findPromtoolExe(devEnv) {
  const base = join(devEnv, 'monitor', 'prometheus')
  try {
    const dirs = readdirSync(base).sort()
    for (let i = dirs.length - 1; i >= 0; i -= 1) {
      const p = join(base, dirs[i], 'promtool.exe')
      if (existsSync(p)) return p
    }
  } catch {
    /* 目录不存在 ⇒ 找不到 */
  }
  return null
}

function defaultPromtoolRunner(exe, absTestFile) {
  try {
    const stdout = execFileSync(exe, ['test', 'rules', absTestFile], {
      cwd: REPO,
      windowsHide: true,
      timeout: 120000,
      maxBuffer: 1 << 22,
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
    })
    return { code: 0, out: String(stdout || '') }
  } catch (e) {
    return {
      code: typeof e.status === 'number' ? e.status : 2,
      out: String(e.stdout || ''),
      err: String(e.stderr || e.message),
    }
  }
}

/**
 * P11(2026-10-02 立):promtool 规则单测 —— "告警规则的**语义**"有没有人跑。
 * 立因:本会话给 Redis 落盘加了三规则 + 正反用例,而用例写完**没有任何调度器跑它** = 本仓最忌的
 * "造好没装车"(同 P1/P2 那一族)。三态:全过=ok / 任一失败=finding / promtool 或用例目录取不到=未判定。
 * 取材口径(与 P1/P2 同族):被跑的规则文件与用例文件就是线上 prometheus 直接加载的那份
 * (运行副本 rule_files 指回仓库路径)⇒ 读它们等于读"线上实际生效的规则",不是"按磁盘判被审内容"。
 */
function checkPromtoolRules({ devEnv = devEnvRoot(REPO), repoRoot = REPO, runner, promtool } = {}) {
  const testsDir = join(repoRoot, 'monitoring', 'prometheus', 'tests')
  let files = []
  try {
    files = readdirSync(testsDir)
      .filter((f) => f.endsWith('.test.yml'))
      .sort()
  } catch (e) {
    return {
      id: 'P11',
      state: 'undetermined',
      detail: `测试目录取不到(${testsDir}):${String(e?.message || e).slice(0, 120)} ⇒ 未判定,不读成"没有规则测试"`,
    }
  }
  if (!files.length) {
    return { id: 'P11', state: 'undetermined', detail: `${testsDir} 下没有 *.test.yml ⇒ 未判定(空扫不记绿也不判红)` }
  }
  const exe = promtool ?? findPromtoolExe(devEnv)
  if (!exe) {
    return {
      id: 'P11',
      state: 'undetermined',
      detail: `在 ${join(devEnv, 'monitor', 'prometheus')}/*/ 下找不到 promtool.exe ⇒ 未判定(机器态;有了再判)`,
    }
  }
  const call = runner || defaultPromtoolRunner
  const passed = []
  const failed = []
  for (const f of files) {
    let r
    try {
      r = call(exe, join(testsDir, f))
    } catch (e) {
      return { id: 'P11', state: 'undetermined', detail: `promtool 派生异常(${f}):${String(e?.message || e).slice(0, 120)} ⇒ 未判定` }
    }
    if (!r || typeof r.code !== 'number') {
      return { id: 'P11', state: 'undetermined', detail: `promtool 结论取不到(${f}) ⇒ 未判定` }
    }
    if (r.code === 0) passed.push(f)
    else failed.push({ f, r })
  }
  if (!failed.length) {
    return {
      id: 'P11',
      state: 'ok',
      detail: `${passed.length} 个用例文件全部 SUCCESS(${passed.join(', ')})—— 与线上 rule_files 指向的 alerts.yml 同批适用`,
    }
  }
  const first = failed[0]
  const tail =
    `${first.r.out || ''}${first.r.err || ''}`
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(-1)[0] || '(无输出)'
  return {
    id: 'P11',
    state: 'finding',
    detail: `${failed.length}/${files.length} 个用例文件失败:${failed.map((x) => x.f).join(', ')};首个 ${first.f} rc=${first.r.code} 末行:${tail.slice(0, 160)}(出路:手跑 promtool test rules 看 diff —— 改规则/用例,别关判据)`,
  }
}

/** 归属点名用的"最后动过"话术:近 24 小时有动作 = 在用缓存,不得建议删;其余报闲置天数。 */
function idleText(newestMs, now) {
  if (!Number.isFinite(newestMs) || newestMs <= 0) return '动过时刻量不到'
  const d = (now - newestMs) / 86_400_000
  return d <= 1 ? '近 24h 有动,在用' : `已闲置 ${d.toFixed(0)} 天`
}

/** 把"这一堆条目是谁的"点进正文(文件数前 3 的大头)。拿不到 top(未带 byTop 量算)⇒ 空串,不编。 */
function attributionText(m, now) {
  if (!Array.isArray(m.top)) return ''
  const big = [...m.top].sort((a, b) => b.files - a.files).filter((t) => t.files > 0).slice(0, 3)
  if (!big.length) return ''
  return ` | 大头:${big.map((t) => `${t.name}(${t.files} 文件/${(t.bytes / 1024 ** 2).toFixed(1)}MB/${idleText(t.newestMs, now)})`).join('、')}`
}

/**
 * P4 单格判定(纯函数,镜像测试直接调它判三态,§22c)。
 * 阈值与判定口径一个字都没动,这里只解决**可整改性**(AGENTS §5e-1):红了必须说清"越的是哪一维"
 * 与"这一堆条目是谁的"。两版旧文案各治过一半 —— 头一版两个阈并排印出、不说越的是哪一个,
 * 收信人只会盯着体积看(实测 P4a 3.72 GB **未**超 4 GB,越的是条目数 67595 > 60000)⇒ 129 次判红
 * 零整改;第二版给出了路,可那条出路写的是"整目录镜像清空",而现读这 5 万条目里最大的三枚
 * 是别的工具**正在用**的缓存(Trae 1.45 万、Node 编译缓存 7485、tsx 3701),照做就是毁掉在跑的工具。
 * ⇒ 出路只能指向"标了闲置天数的那几枚",并给本项目自己的夹具出口。
 */
const SCRUB_TEMP_FIXTURES_ROUTE = 'node scripts/scrub-temp-fixtures.mjs --apply'

function growthRow(id, m, bytesLimit, entriesLimit, { now = Date.now() } = {}) {
  const overBytes = m.bytes > bytesLimit
  const overEntries = entriesLimit ? m.entries > entriesLimit : false
  const over = overBytes || overEntries
  const which = [overBytes && `体积 ${(m.bytes / 1024 ** 3).toFixed(2)}>${(bytesLimit / 1024 ** 3).toFixed(0)}GB`, overEntries && `条目数 ${m.entries}>${entriesLimit}`]
    .filter(Boolean)
    .join(' 且 ')
  const owners = over ? attributionText(m, now) : ''
  const how = id.startsWith('P4a')
    ? ' | 出路:上面**标了"已闲置 N 天"的那几枚**才是可清的(按名逐个删,删前先改名验句柄);"近 24h 有动"的是 Trae/Node/tsx 这类在用缓存,' +
      `整目录镜像清空会连正在跑的工具一起毁,不得照做;本项目自己的夹具走 \`${SCRUB_TEMP_FIXTURES_ROUTE}\`(名字围栏 + 账龄闸)` +
      '。**第三条(2026-10-19 实测,比删更该先做):把"整份产物副本"同盘改名让位到 D:\\DevEnv\\backups\\**' +
      '(如 `next-artifact-<BUILD_ID>-<日期>`)—— 同盘 rename 秒完、数据一条不丢、回滚能力还在,而 Temp 那一维当场转绿。' +
      '当晚的真型就是这样:一场部署停摆里有人把 `apps/web/.next` 整份 5.03GB/11584 项拷进 Temp 当保险,`P4a` 因此连红;' +
      '这类"保险拷贝"的落点本来就不是 Temp(§15b 唯一批准根是 D:\\DevEnv),删它等于毁掉唯一那份旧构建。'
    : ''
  return {
    id,
    state: m.truncated ? 'undetermined' : over ? 'finding' : 'ok',
    detail: over
      ? `${(m.bytes / 1024 ** 3).toFixed(2)} GB / ${m.entries} 项 | 越阈:${which}${owners}${how}`
      : `${(m.bytes / 1024 ** 3).toFixed(2)} GB / ${m.entries} 项 | 阈 ${(bytesLimit / 1024 ** 3).toFixed(0)} GB${entriesLimit ? ` / ${entriesLimit} 项` : ''}`,
  }
}

function checkGrowth({
  devEnv,
  logsDir = join(devEnv, 'logs'),
  archivesDir = join(devEnv, 'backups/archives'),
}) {
  const out = []
  const one = (id, path, bytesLimit, entriesLimit, { absent = 'blind-spot' } = {}) => {
    const m = measureDir(path, { byTop: true }) // 同一次遍历顺带归集归属,不走第二遍树
    if (!m) {
      // "量不到"有两种成因,不得互相冒充(§0.3):
      //   ① 目录**不存在**:对"按设计允许没有对象"的那一维(归档/保留根)它是**量到的 0**
      //      —— 目录不在 ⇒ 0 条目 0 字节,这是可枚举的事实,不是盲区;它会随目录重建自动恢复计量。
      //   ② 目录在但读不进去(权限/IO/重解析点/是个文件):这是真盲区 ⇒ 未判定。
      // 所以 absent 档由调用方按维声明(默认仍是 blind-spot,即"该维本该有,缺了就是没判")。
      if (absent === 'no-object' && !existsSync(path)) {
        out.push({
          id,
          state: 'ok',
          detail: `目录不存在 ⇒ 这一维当前无对象(0 字节/0 条目,阈值不变;该维按设计允许空缺,目录重建后自动恢复计量)`,
        })
        return
      }
      out.push({ id, state: 'undetermined', detail: `量不到:${path}` })
      return
    }
    out.push(growthRow(id, m, bytesLimit, entriesLimit))
  }
  // P4a 留在调用方传入的 scratch 根(仓内 .DevEnv):旧根那一份 5.87GB 是搬迁遗留,
  // 不属于"本链 scratch"这一维;P4b/P4c 是被搬迁拆开的件,由装配段按件选根后传入。
  one('P4a', join(devEnv, 'Temp'), LIMITS.devenvTempBytes, LIMITS.devenvTempEntries)
  one('P4b', logsDir, LIMITS.devenvLogsBytes)
  // P4c 声明 absent=no-object:归档根是**按保留策略可有可无**的那一类(本机此刻 .DevEnv 与
  // D:\DevEnv 两侧都没有 backups/archives ⇒ 过去一直读成"量不到"的恒未判定,
  // 而它问的"归档有没有无上限增长"在目录不存在时答案是确定的 0)。
  // P4a/P4b 不声明 —— 它们本该有(Temp/日志是运行副产物),缺了就是没判,不得记绿。
  one('P4c', archivesDir, LIMITS.devenvArchivesBytes, undefined, { absent: 'no-object' })
  return out
}

/**
 * P5b:部署环"在跑但跑不成"。安静有两种成因(正在构建 / 真的停了),所以心跳那一维**不能**用来判失败 ——
 * 这里读日志尾部最近一次轮询的收尾退出码(实测版式 `———— 部署轮询结束(exit=1) ————`),
 * 并带出最近一条 FAIL 原文当证据。读不到收尾行 ⇒ 未判定(可能正在构建中),不读成"没问题"。
 */
function checkDeployLoopOutcome({
  logFile = prodDeployLoopLog(),
  tailBytes = 260000,
  readHeadLine = null,
  isDirty = null,
} = {}) {
  let text
  try {
    const st = statSync(logFile)
    const fd = readFileSync(logFile)
    text = fd.subarray(Math.max(0, st.size - tailBytes)).toString('utf8').replace(/\r/g, '')
  } catch (e) {
    return { id: 'P5b', state: 'undetermined', detail: `部署日志取不到:${e?.message || e}` }
  }
  const ends = [...text.matchAll(/部署轮询结束\(exit=(\d+)\)/g)]
  if (!ends.length) return { id: 'P5b', state: 'undetermined', detail: '尾部没有"部署轮询结束"行 ⇒ 可能正在构建中,不据此下结论' }
  const last = ends[ends.length - 1]
  const pos = last.index
  const after = text.slice(Math.max(0, pos - 20000), pos)
  const fails = [...after.matchAll(/FAIL\s+(.+)/g)]
  if (last[1] === '0') {
    return { id: 'P5b', state: 'ok', detail: `最近一轮收尾 exit=0${fails.length ? `(同段有 ${fails.length} 条 FAIL 历史行,只报数)` : ''}` }
  }
  const why = fails.length ? fails[fails.length - 1][1].trim().slice(0, 160) : '(尾部该段没抓到 FAIL 原文)'
  const attribution = attribBuildFailures(after, { readHeadLine, isDirty })
  // 退出码必须**照实回显**(2026-11-21,第 102 项):旧版把这句写死成 `exit=1`,
  // 于是 DG-13 档的回滚轮(exit=3,"门禁未过但已自动回滚、旧版本仍在线")在报告里
  // 长得和"未切流且没回滚"一模一样 —— 两种现场的线上状态不同(旧版在线 / 可能半切),
  // 合并成一句等于把判据的结论磨平(§0.3 同一族:不得用一个字面量冒充另一档的事实)。
  if (last[1] === '3') {
    return {
      id: 'P5b',
      state: 'finding',
      detail: `最近一轮 exit=3(门禁未过已自动回滚,旧版本在线)。最后一条 FAIL:${why}${attribution}`,
    }
  }
  return {
    id: 'P5b',
    state: 'finding',
    detail: `最近一轮 exit=${last[1]},未切流。最后一条 FAIL:${why}${attribution}`,
  }
}

/** 生产装配:HEAD 行文本与工作树脏态都走 face-reader 那一份实现(守门 118 的口径),测试注入替身。
 *
 * **这一版重写取材形状(G-1118438,2026-10-11)**:旧实现是
 * `catBatch(root, ['HEAD']).get('HEAD') ?? new Map()`,再把结果当 `Map<路径,内容>` 用。而 `catBatch`
 * 返回的 Map **按所问的 rev 键**、值就是那份正文 —— 它从来不是一本"路径→内容"的表;问 commit 号时
 * git 会把它 resolve 成**树对象**,于是 `.get('HEAD')` 拿到的是一段树目录文本(或 null),
 * `headOf().get(repoPath)` 恒 `undefined` ⇒ **每一个**报错点都"取不到" ⇒ 三态永远并不到
 * `landed` / `in-flight`,P5b 的归因退化成固定一句"无法确认"。它不会红:P5b 判的是部署环日志(巡检档,
 * 不在提交链),而"归因判据失明"与"这一轮确实没报错"在报告里长得一模一样 —— 本仓最高频的失效型。
 * 正确形状:把被点名的路径编成 rev 串 `HEAD:<path>` 逐路径问(与 P6 那一段 `catBatch(root, refs)`
 * 同形),取不到也缓存,派生失败单独计一档(那格只能算"没问到",不得冒充"该文件不在 HEAD")。 */
function makeBuildAttributionDeps({ root = REPO } = {}) {
  const texts = new Map()
  const fetchFailed = new Set()
  const headTextOf = (repoPath) => {
    if (!texts.has(repoPath) && !fetchFailed.has(repoPath)) {
      try {
        texts.set(repoPath, catBatch(root, [`HEAD:${repoPath}`]).get(`HEAD:${repoPath}`) ?? null)
      } catch {
        fetchFailed.add(repoPath)
      }
    }
    return texts.get(repoPath) ?? null
  }
  return {
    readHeadLine(repoPath, n) {
      const t = headTextOf(repoPath)
      if (typeof t !== 'string') return null
      const lines = t.split(/\r?\n/)
      return n >= 1 && n <= lines.length ? lines[n - 1] : null
    },
    isDirty(repoPath) {
      try {
        return gitRaw(['status', '--porcelain', '--', repoPath], root).trim() !== ''
      } catch {
        return false
      }
    },
    // 尺子自己的健康读数:归因能不能真取到正文。fetched=0 而 asked>0 就是这台尺子瞎了 ——
    // 它必须可被量出来,否则"没判"又会写成"判过了"(镜像测试用它做端到端断言)。
    _stats: () => ({
      asked: texts.size + fetchFailed.size,
      fetched: [...texts.values()].filter((v) => typeof v === 'string').length,
      absent: [...texts.values()].filter((v) => v === null).length,
      fetchFailed: fetchFailed.size,
    }),
  }
}

/**
 * 构建失败的**归因定性**(2026-09-30 立)。立因不是假想:本机凌晨部署环连续 4 次构建失败、线上冻结约
 * 5 小时,运维最需要回答的一句是"**等别人提交会不会自愈**" —— 而这句话当天被人答反过一次:
 * 先按"红在别人的未提交半截文件"说(当时构建取共享工作树,确实如此),部署脚本切到净面后
 * 同一句归因**当场失效而账面没有任何东西会响**;后来是把报错的"文件(行,列)"拿去和
 * `git show HEAD:<file>` 逐字比对,才定死成"红在已入库代码上"。人肉比对的教训 ⇒ 变成判据。
 *
 * 三态绝不并桶,失效方向刻意是"宁可报不出"(`undetermined` 点名原因):
 *   landed      —— 报错文件与 HEAD 无差(工作树不脏)。构建取材=净面=HEAD ⇒ 该文件的红**必然**
 *                  是已入库的红,等别人提交不会自愈;若文件同时带在飞改动,则再要求 HEAD 同行
 *                  能找到报错标识符 ⇒ 说明在飞副本也没修掉它,仍是已入库的红。
 *   in-flight   —— 文件脏且 HEAD 同行**找不到**报错标识符 ⇒ 红很可能来自别人的在飞改动
 *                  (处置=等他的修法入库,禁止代改;AGENTS §12/§16)。
 *   undetermined —— 解析不出文件定位 / 路径映射不到仓内 / 行号越界 / git 取不到 ⇒ **不得冒充前两态**。
 *                  (刻意不再按错误码细分:TS18047 这类 null 检查形态,单看 HEAD 一行分不清
 *                  "已入库"与"在飞",而上面的干净/脏判据不依赖错误码,对哪种 TS 错都成立。)
 *
 * 判据面(两条不许漂):
 *  ① `src/…` → `apps/web/src/…` 的前缀映射不是猜的:构建根是净面 worktree 下的 `apps\web`
 *     (`deploy/win/ihui-deploy.ps1` 的 `$webBin = Join-Path $CleanBuildWt 'apps\web\node_modules\…'`
 *     与 `Push-Location $CleanBuildWt` 即证据),所以日志里的相对路径要补这段前缀才进仓;
 *     映射后 HEAD 里取不到该文件 ⇒ undetermined,不"大概就是它"。
 *  ② 本函数是**纯函数**(注入 `readHeadLine` / `isDirty`),生产装配在 patrol 主流程里做,
 *     测试用注入 —— 与守门 103 T12 同一条纪律:证明取材面行为只能靠纯函数+构造面。
 */
export function attribBuildFailures(segment, { readHeadLine = null, isDirty = null } = {}) {
  const errs = [...String(segment ?? '').matchAll(/([A-Za-z0-9_./\\-]+\.(?:tsx|ts|jsx|js|mjs|cjs))\((\d+),(\d+)\):\s*(error|warning)\s*(TS\d+):\s*(.+)/g)].map(
    (m) => ({ rel: m[1].replace(/\\/g, '/'), line: Number(m[2]), code: m[5], msg: m[6] }),
  )
  if (!errs.length) {
    return ';失败定性:无法确认(该段解析不出"文件(行,列): error TS…"形态的编译报错 —— 没看清 ≠ 已入库,需人工翻日志)'
  }
  const buckets = { landed: [], 'in-flight': [], undetermined: [] }
  for (const e of errs) {
    const repoPath = e.rel.startsWith('src/') ? `apps/web/${e.rel}` : e.rel
    const dirty = isDirty ? isDirty(repoPath) : false
    const sym = e.msg.match(/'([^']{1,120})'/)?.[1] ?? null
    const head = readHeadLine ? readHeadLine(repoPath, e.line) : null
    const headHit =
      head !== null && head !== undefined && sym
        ? new RegExp(`(?:^|[^A-Za-z0-9_$])${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_$])`).test(head)
        : false
    if (head === null || head === undefined) {
      // 先于"干净/脏"判:文件不在 HEAD(新文件/路径映射错)时,"不脏"只是"git 没东西可比",
      // 把它读成"对已入库的红"就是假证 —— 净面构建根本编译不到一个 HEAD 里没有的文件。
      buckets.undetermined.push(`${repoPath}:${e.line} ${e.code} —— HEAD 里取不到 ${repoPath}(路径映射失败不许"大概就是它")`)
      continue
    }
    if (!dirty) {
      buckets.landed.push(`${repoPath}:${e.line} ${e.code}(该文件与 HEAD 无差 ⇒ 这就是对已入库代码的红)`)
      continue
    }
    if (headHit) {
      buckets.landed.push(`${repoPath}:${e.line} ${e.code}(文件带在飞改动,但 HEAD 同行同样找得到「${sym}」⇒ 在飞副本没修掉它,仍是已入库的红)`)
      continue
    }
    buckets['in-flight'].push(`${repoPath}:${e.line} ${e.code}(HEAD 同行找不到「${sym ?? '该报错'}」且该文件工作树有未提交改动 ⇒ 红很可能来自在飞副本)`)
  }
  const parts = []
  if (buckets.landed.length) parts.push(`已入库 ${buckets.landed.length}(等别人提交**不会自愈**,需人工修或找出处提交持有人;${buckets.landed[0]})`)
  if (buckets['in-flight'].length) parts.push(`疑似在飞 ${buckets['in-flight'].length}(先等在飞修法入库,禁止代改;${buckets['in-flight'][0]})`)
  if (buckets.undetermined.length) parts.push(`无法确认 ${buckets.undetermined.length}(以第 1 条为例:${buckets.undetermined[0]};要定论需在净面跑一次 typecheck)`)
  if (!parts.length) return ';失败定性:无法确认(全部报错都没归进任何一态 —— 判据有洞,请把这段日志带给门持有人)'
  return `;失败定性(${errs.length} 条报错,三态不并桶):${parts.join(' | ')}`
}

/**
 * P6 —— 告警规则引用的指标**根本不存在**,于是那条规则永远不会响,而账面读起来像"这一格已有人看守"。
 *
 * 立因(2026-09-29 现读):`monitoring/prometheus/alerts.yml` 的 `LlmTokenCostSurge` 取
 * `ihui_llm_tokens_total`、`LlmProviderErrorBurst` 取 `ihui_llm_provider_errors_total`,而
 * `GET /api/v1/label/__name__/values`(1876 个名字)里两个都没有 ⇒ 两条规则的表达式恒不评估。
 * 这两条**不是要判红的违规**:它们的注释明确写着"待指标出现即生效",是本仓已定档的**待偿项**
 * (`or on() vector(0)` 兜底保证指标缺席时不误报)。所以本判据产出的不是"把它们判红",而是
 * **给这一类待偿项一套有死亡机制的裁决账**(AGENTS「工作队列必须有死亡机制」那条原文照抄):
 * 每条四件套 `anchor(内容锚 = 规则名,不含行号)+ reason + owner + reviewBy`,三条红 =
 * 字段不齐 / 到期未复裁(站点回到队列)/ 锚点在被审面已找不到(清单腐烂)。
 * **裁决账不是豁免通道** —— 它只登记"这一处证据不足,由具名的人限期再看",不裁"这一处不算错"。
 *
 * 四态不并桶:`live`(至少一个引用指标在采)/ `inert`(引用全部不在 ⇒ 候选永不触发)/
 * `undetermined`(接口取不到 / 提不出候选名 / 引用的是 recording rule 派生名)/
 * `deferred`(inert 且台账在裁未到期 ⇒ **只报数不判红**)。
 * 判红只发生在:inert 且无台账 / 台账过期 / 台账腐烂。接口不可达时整条 P6 落未判定**不判红**
 * —— 它判的是机器状态,机器态判红就是与任何提交无关的恒红门(§12e 同型)。
 */

/**
 * PromQL 里"裸出现但不是指标名"的关键字。
 * 只收**不带括号也会出现在式子里**的那些(`on`/`ignoring`/`bool`/`offset`/`and` …);
 * 函数一律由"后面跟左括号"那条规则摘掉,不在这张表里重复登记 —— 两处摘同一件事必漂移。
 */
const PROM_NON_METRIC_WORDS = new Set([
  'and',
  'or',
  'unless',
  'bool',
  'offset',
  'on',
  'ignoring',
  'group_left',
  'group_right',
  'by',
  'without',
  'inf',
  'nan',
])

/**
 * 从规则文本里取每条 `alert:` / `record:` 的名字与它的 `expr:`。
 * 版式只认本仓实际写法(两种都真在 `alerts.yml` 里):单行 `expr: …` 与块标量 `expr: |` + 缩进续行。
 * 解析不出任何一条 ⇒ 调用方落未判定,**不得把"没解析到"读成"没有规则"**(本仓最高频失效型)。
 */
export function parseAlertRules(yamlText) {
  const rules = []
  const lines = String(yamlText || '').split(/\r?\n/)
  let cur = null
  for (const raw of lines) {
    const line = raw.replace(/\t/g, '    ')
    const t = line.trim()
    if (!t || t.startsWith('#')) continue
    const named = line.match(/^\s*-\s+(alert|record):\s*([A-Za-z0-9_:.]+)\s*$/)
    if (named) {
      cur = { name: named[2], kind: named[1], expr: '', block: false, exprIndent: -1 }
      rules.push(cur)
      continue
    }
    // 另一个列表项(组名等)⇒ 当前规则结束;此后不再有 expr 归属它
    if (/^\s*-\s+/.test(line)) {
      cur = null
      continue
    }
    if (!cur) continue
    const eM = line.match(/^(\s+)expr:\s*(.*)$/)
    if (eM) {
      const rest = eM[2]
      if (rest === '|' || rest === '|-' || rest === '>' || rest === '>-') {
        cur.block = true
        cur.exprIndent = eM[1].length
      } else {
        cur.block = false
        cur.expr = rest
      }
      continue
    }
    if (!cur.block) continue
    const indent = line.match(/^(\s*)/)[1].length
    // 块标量只收比 `expr:` 更缩进的续行;一遇同级/更浅(如 `for:`)就结束 —— 否则会把
    // `for`、`annotations` 整段吞进表达式,凭空造出候选名。
    if (indent > cur.exprIndent) cur.expr += (cur.expr ? '\n' : '') + t
    else cur.block = false
  }
  return rules
}

/**
 * 从一段 PromQL 里取"疑似指标名"。
 * 三条摘噪顺序不能换:① **遮噪走唯一实现** `scripts/lib/code-mask.mjs`(本文件不得再抄一份
 * 注释/字符串遮蔽 —— 两处实现必漂移,§3/§22c 记过最多次),标签值 `"api"` 里的字必须消失;
 * ② 摘掉标签选择器 `{…}` 与范围选择器 `[…]`、以及 `by (…) / on (…) / group_left (…)` 这类
 * **集合修饰的括号组** —— 其中是标签名不是指标名(任务书点名的 `sum by (...)` 那一型);
 * ③ 名字后紧跟左括号 ⇒ 函数调用(`rate`/`sum`/`vector`/`histogram_quantile`),不是指标。
 * 另外要求候选左邻不是 `[A-Za-z0-9_.]`,否则 `15m` 里的 `m`、小数尾巴会被当名字。
 */
export function metricRefsFromExpr(expr) {
  const masked = maskCommentsAndStrings(String(expr || ''))
  const cleaned = masked
    .replace(/#[^\n]*/g, ' ')
    .replace(/\{[^{}]*\}/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(?:by|without|on|ignoring|group_left|group_right)\s*\([^()]*\)/g, ' ')
  const out = []
  const seen = new Set()
  const re = /[A-Za-z_:][A-Za-z0-9_:]*/g
  let m
  while ((m = re.exec(cleaned)) !== null) {
    const prev = m.index > 0 ? cleaned[m.index - 1] : ''
    if (prev && /[A-Za-z0-9_.]/.test(prev)) continue
    let j = m.index + m[0].length
    while (j < cleaned.length && (cleaned[j] === ' ' || cleaned[j] === '\t')) j += 1
    if (cleaned[j] === '(') continue
    if (PROM_NON_METRIC_WORDS.has(m[0])) continue
    if (!seen.has(m[0])) {
      seen.add(m[0])
      out.push(m[0])
    }
  }
  return out
}

/** reviewBy 的"到期"按**当天结束**算(UTC),所以 2026-10-29 在 10-29 当天仍未到期。 */
function reviewDeadlineMs(reviewBy) {
  if (typeof reviewBy !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(reviewBy.trim())) return null
  const at = Date.parse(`${reviewBy.trim()}T23:59:59Z`)
  return Number.isFinite(at) ? at : null
}

/**
 * P6 的判定核心 —— **纯函数**,YAML 文本 / 指标名集合 / 台账条目 / now 全部由调用方喂进来,
 * 所以自检与镜像测试能拿构造面判四态,不连 Prometheus 也不读盘。
 * 返回 `{ rows, counts }`:`rows` 是 `{id,state,detail}` 数组(与 patrol 现有条目同格式),
 * 判红与未判定**逐条点名**,live/deferred 收在汇总行里(deferred 按口径只报数)。
 */
function scanInertAlertRules({ yamlText, liveNames, ledgerEntries, now = Date.now(), ledgerWhy = null }) {
  const rules = parseAlertRules(yamlText)
  const names = liveNames instanceof Set ? liveNames : new Set(liveNames || [])
  if (!rules.length) {
    return {
      rows: [{ id: 'P6', state: 'undetermined', detail: '规则文件里一条 alert/record 都没解析到 ⇒ 尺子失效,不读成"没有永不触发的规则"' }],
      counts: { live: 0, inert: 0, deferred: 0, undetermined: 1, red: 0 },
    }
  }
  if (!names.size) {
    return {
      rows: [{ id: 'P6', state: 'undetermined', detail: '指标名集合为空(0 个名字)⇒ 枚举到 0 不记绿,整维未判定' }],
      counts: { live: 0, inert: 0, deferred: 0, undetermined: 1, red: 0 },
    }
  }
  const recordNames = new Set(rules.filter((r) => r.kind === 'record').map((r) => r.name))
  const rows = []
  const counts = { live: 0, inert: 0, deferred: 0, undetermined: 0, red: 0 }
  const deferredNames = []
  const verdictOf = new Map() // 规则名 → 结论,给台账腐烂/多余条目对账用

  const take = (key, rank, next) => {
    const prev = verdictOf.get(key)
    if (!prev || rank > prev.rank) verdictOf.set(key, { rank, ...next })
  }

  for (const r of rules) {
    const name = r.name
    const refs = metricRefsFromExpr(r.expr)
    if (!String(r.expr || '').trim() || !refs.length) {
      counts.undetermined += 1
      rows.push({
        id: `P6·${name}`,
        state: 'undetermined',
        detail: `${r.kind} 表达式里提不出任何候选指标名(expr=${JSON.stringify(String(r.expr || '').slice(0, 80))})⇒ 未判定,不记绿`,
      })
      take(name, 3, { state: 'undetermined' })
      continue
    }
    const live = refs.filter((n) => names.has(n))
    const absent = refs.filter((n) => !names.has(n))
    if (live.length) {
      counts.live += 1
      take(name, 0, { state: 'live' })
      continue
    }
    const derived = absent.filter((n) => recordNames.has(n))
    if (derived.length) {
      counts.undetermined += 1
      rows.push({
        id: `P6·${name}`,
        state: 'undetermined',
        detail: `引用的是本文件内 recording rule 的派生名(${derived.join(', ')}),而它此刻也不在指标名集合里 —— 派生序列是否真在产出本判据看不见,未判定而非判红`,
      })
      take(name, 3, { state: 'undetermined' })
      continue
    }
    // inert:先查台账
    const entry = (ledgerEntries || []).find((e) => e && e.anchor === name)
    const inertText = `引用的指标全部不在 Prometheus 已知指标名里(${absent.join(', ')})⇒ 该规则结构上永不触发`
    if (!entry) {
      counts.inert += 1
      counts.red += 1
      rows.push({
        id: `P6·${name}`,
        state: 'finding',
        detail: `${inertText};出路二选一:① 把表达式改成真在采的指标名,② 在 scripts/data/inert-alert-rules.json 按四件套登记裁决(anchor + reason + owner + reviewBy,reason 里带可核验的取证命令)`,
      })
      take(name, 2, { state: 'finding' })
      continue
    }
    const problems = []
    for (const f of ['anchor', 'reason', 'owner', 'reviewBy']) {
      const v = entry[f]
      if (typeof v !== 'string' || !v.trim()) problems.push(`${f} 缺失/为空`)
    }
    if (problems.length) {
      counts.inert += 1
      counts.red += 1
      rows.push({
        id: `P6·${name}`,
        state: 'finding',
        detail: `台账条目字段不齐(${problems.join(';')})⇒ 站点继续可见、不因写坏而免检。${inertText}`,
      })
      take(name, 2, { state: 'finding' })
      continue
    }
    const due = reviewDeadlineMs(entry.reviewBy)
    if (due === null) {
      counts.inert += 1
      counts.red += 1
      rows.push({
        id: `P6·${name}`,
        state: 'finding',
        detail: `台账 reviewBy=${JSON.stringify(entry.reviewBy)} 不是 YYYY-MM-DD ⇒ 等于没有到期日 = 没有死亡机制。${inertText}`,
      })
      take(name, 2, { state: 'finding' })
      continue
    }
    if (now > due) {
      counts.inert += 1
      counts.red += 1
      rows.push({
        id: `P6·${name}`,
        state: 'finding',
        detail: `裁决已到期未复裁(reviewBy=${entry.reviewBy},持有者=${entry.owner})⇒ 站点回到队列。${inertText};出路:续进展(改 reviewBy + 写明新证据)或把表达式改到真在采的指标上`,
      })
      take(name, 2, { state: 'finding' })
      continue
    }
    counts.inert += 1
    counts.deferred += 1
    deferredNames.push(`${name}(到期 ${entry.reviewBy})`)
    take(name, 1, { state: 'deferred' })
  }

  // 台账侧两型腐烂:锚点指向的规则已不在被审面 / 条目在裁而规则其实已 live(只报数)
  for (const e of ledgerEntries || []) {
    const a = typeof e?.anchor === 'string' ? e.anchor.trim() : ''
    if (a && !verdictOf.has(a)) {
      counts.red += 1
      rows.push({
        id: `P6·${a}`,
        state: 'finding',
        detail: '台账腐烂:该锚点在规则文件里已经找不到条目(规则被改名或删掉而账没跟着清)⇒ 登记表过期比没有表更糟,它会替人做出"这一条已被想过"的判断',
      })
    } else if (a && verdictOf.get(a)?.state === 'live') {
      rows.push({
        id: `P6·${a}`,
        state: 'ok',
        detail: '台账仍在裁而该规则引用的指标其实已在采(只报数):裁完请把条目撤掉,免得账变成第二份现状',
      })
    }
  }

  const summaryState = counts.red ? 'finding' : counts.undetermined ? 'undetermined' : 'ok'
  rows.unshift({
    id: 'P6',
    state: summaryState,
    detail: `规则 ${rules.length} 条:在采 ${counts.live} / 永不触发 ${counts.inert}(其中台账在裁 ${counts.deferred})/ 判红 ${counts.red} / 未判定 ${counts.undetermined}${deferredNames.length ? `;deferred:${deferredNames.join('、')}` : ''}${ledgerWhy ? `;台账:${ledgerWhy}` : ''}`,
  })
  return { rows, counts }
}

/** 现读"这台 Prometheus 真知道哪些指标名"。取不到 ⇒ 返回 {err},由调用方落未判定(不得当成空集判红)。 */
async function fetchLiveMetricNames(baseUrl, timeoutMs = 10000) {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeoutMs)
  try {
    const res = await fetch(`${baseUrl}/api/v1/label/__name__/values`, { signal: ac.signal })
    if (!res.ok) return { err: `接口返回 ${res.status}` }
    const body = await res.json()
    const values = Array.isArray(body?.data) ? body.data : null
    if (!values) return { err: '响应里没有 data 数组(接口形态变了?)' }
    return { names: new Set(values.map(String)) }
  } catch (e) {
    return { err: `${e?.name || 'Error'}:${e?.message || e}` }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * P6 的装配层:读规则文件 + 读裁决台账 + 现读指标名,再交给纯函数判。
 * 台账文件缺失/坏 JSON **不当空表用**:照样按"无台账"判红(fail-closed,判决方向是"多要一次交代"),
 * 但一定把原因写在汇总行里 —— 否则读报告的人会以为"没人登记过这两条"。
 */
async function checkInertAlertRules({
  alertsFile = join(REPO, 'monitoring/prometheus/alerts.yml'),
  ledgerFile = join(REPO, 'scripts/data/inert-alert-rules.json'),
  baseUrl = 'http://127.0.0.1:8815',
  now = Date.now(),
  probe = null,
} = {}) {
  let yamlText = null
  let readWhy = null
  try {
    yamlText = readFileSync(alertsFile, 'utf8')
  } catch (e) {
    readWhy = `规则文件取不到:${e?.message || e}`
    return {
      rows: [{ id: 'P6', state: 'undetermined', detail: `${readWhy} ⇒ 未判定,不判红` }],
      counts: { live: 0, inert: 0, deferred: 0, undetermined: 1, red: 0 },
    }
  }
  const got = probe ? await probe() : await fetchLiveMetricNames(baseUrl)
  if (got.err) {
    return {
      rows: [{ id: 'P6', state: 'undetermined', detail: `指标名接口取不到(${got.err})⇒ 整条 P6 未判定;它判的是机器状态,取不到不判红也不记绿` }],
      counts: { live: 0, inert: 0, deferred: 0, undetermined: 1, red: 0 },
    }
  }
  let ledgerEntries = []
  let ledgerWhy = null
  try {
    const parsed = JSON.parse(readFileSync(ledgerFile, 'utf8'))
    const list = Array.isArray(parsed?.rules) ? parsed.rules : Array.isArray(parsed) ? parsed : null
    if (!list) ledgerWhy = `台账里没有 rules 数组(按零条目判)`
    else ledgerEntries = list
  } catch (e) {
    ledgerWhy = `台账 JSON 取不到/解析失败:${e?.message || e}(按零条目判 ⇒ 站点回到队列,这是刻意方向)`
  }
  const out = scanInertAlertRules({ yamlText, liveNames: got.names, ledgerEntries, ledgerWhy, now })
  if (ledgerWhy) out.rows.push({ id: 'P6·台账', state: 'undetermined', detail: ledgerWhy })
  return out
}

/**
 * 列出一个目录里的 `*.dump` **普通文件**(lstat 判,重解析点/目录/符号链接一律不取 ——
 * §26 junction 穿透事故同族:枚举与后续读都不许跟随链接)。
 * 返回 null = 目录不存在或读不出清单(调用方必须落成"未判定",不得当成"空目录"判红,
 * 更不得当成"没有缺项"记绿 —— 三态不并桶是本文件的立身前提)。
 * 单项 stat 失败只跳过该项:一份被别的进程短暂锁住的文件不该让整维失明。
 */
function listDumpFiles(dir) {
  if (!existsSync(dir)) return null
  let names
  try {
    names = readdirSync(dir)
  } catch {
    return null
  }
  const out = []
  for (const n of names) {
    // 网盘副本自 2026-12-21 起是 AES-256 密文(`<名>.dump.enc`,见 deploy/win/ihui-pg-backup.ps1);
    // 本地源仍是明文 `.dump`。enc=true 标出密文那种,覆盖对账按"去掉 .enc 同名"配对。
    if (!/\.dump(\.enc)?$/i.test(n)) continue
    try {
      const st = lstatSync(join(dir, n))
      if (st.isFile()) out.push({ name: n, mtimeMs: st.mtimeMs, bytes: st.size, enc: /\.enc$/i.test(n) })
    } catch {
      /* 单项取不到不影响整体判定 */
    }
  }
  return out
}

/**
 * 流式 SHA-256(114MB 的 dump 绝不整读进内存)。
 * resolve ⇒ { hash(64 位十六进制), bytes };读不到/读一半出错 ⇒ reject,由调用方落未判定。
 * 全文件比对而非"头一段":只比头 4KB 会在"前缀相同、后段分叉"时产出假绿,
 * 而备份文件的损坏恰恰多在尾部(写一半被截断)。
 */
function sha256File(path) {
  return new Promise((resolveP, rejectP) => {
    const h = createHash('sha256')
    let bytes = 0
    const rs = createReadStream(path)
    rs.on('data', (c) => {
      h.update(c)
      bytes += c.length
    })
    rs.on('error', (e) => rejectP(new Error(String(e?.code || e?.message || e))))
    rs.on('close', () => {
      /* createReadStream 出错时也会 close;以 end/error 定结论,这里不结算 */
    })
    rs.on('end', () => resolveP({ hash: h.digest('hex'), bytes }))
  })
}

/**
 * 密文副本的"解密后明文"流式 SHA-256(2026-12-21 起网盘副本是 `deploy/win/ihui-pg-backup.ps1` 产的
 * AES-256-CBC 密文 `<名>.dump.enc`:魔数 "IHUIBAK1"(8B) + 盐(16B) + IV(16B) + 密文,密钥 = PBKDF2-SHA256
 * 10 万次迭代,钥匙文件 `<devEnv>/secrets/backup_encryption_key.txt` 64 位十六进制)。
 * 只流式读→解密→喂哈希,明文不落盘不打印;魔数不符/钥匙缺或坏/尾部校验失败一律 reject,由调用方落"未判定"。
 */
function sha256FileDecrypted(encPath, keyFile) {
  return new Promise((resolveP, rejectP) => {
    let fd = null
    try {
      const header = Buffer.alloc(40)
      fd = openSync(encPath, 'r')
      const got = readSync(fd, header, 0, 40, 0)
      if (got !== 40 || header.subarray(0, 8).toString('latin1') !== 'IHUIBAK1') {
        return rejectP(new Error('密文头不符(不是本工具的密文或文件损坏)'))
      }
      const keyHex = readFileSync(keyFile, 'utf8').trim()
      if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) return rejectP(new Error('加密钥匙格式不对(应为 64 位十六进制)'))
      const dk = pbkdf2Sync(Buffer.from(keyHex, 'hex'), header.subarray(8, 24), 100000, 32, 'sha256')
      const dec = createDecipheriv('aes-256-cbc', dk, header.subarray(24, 40))
      const h = createHash('sha256')
      let bytes = 0
      const rs = createReadStream(encPath, { start: 40 })
      rs.on('data', (c) => {
        const p = dec.update(c)
        if (p.length) {
          h.update(p)
          bytes += p.length
        }
      })
      rs.on('error', (e) => rejectP(new Error(String(e?.code || e?.message || e))))
      rs.on('end', () => {
        try {
          const fin = dec.final()
          if (fin.length) {
            h.update(fin)
            bytes += fin.length
          }
          resolveP({ hash: h.digest('hex'), bytes })
        } catch (e) {
          rejectP(new Error('解密失败(PKCS7 尾部校验不等,密文可能被截断/改动)'))
        }
      })
    } catch (e) {
      rejectP(e)
    } finally {
      if (fd !== null) {
        try {
          closeSync(fd)
        } catch {
          /* ignore */
        }
      }
    }
  })
}

/**
 * 副本目录的默认推导(禁写死盘符,§15b/§5b"机器事实每次现取"):
 * ① `IHUI_OFFSITE_BACKUP_DIR` 显式覆盖优先(换机/验证用);
 * ①' `IHUI_BACKUP_CLOUD_DIR` —— 备份脚本自己读的那个覆盖口(机器级 env,现值 = …\IHUI-PG-BACKUP\prod-daily)。
 *     与脚本同一真相源:脚本把密文同步到哪,巡检就量哪;不另抄一份路径(2026-12-21 补,修"副本目录指到父目录恒假红")。
 * ② 否则借 `key-dir.mjs` 的唯一候选序拿到 `<drive>/BaiduSyncdisk/密钥`,取其父目录再拼
 *    `IHUI-PG-BACKUP`(与备份脚本既有的"异地"落点同名)。**不在别处再抄一份 F→D→E→G→C**。
 * ③ 全落空 ⇒ null —— 调用方一律落未判定并点名原因,不得读成"备份失败"或"没问题"。
 */
function defaultOffsiteReplicaDir() {
  const fromEnv = String(process.env.IHUI_OFFSITE_BACKUP_DIR || '').trim()
  if (fromEnv) return fromEnv.replace(/\\/g, '/')
  const cloudDir = String(process.env.IHUI_BACKUP_CLOUD_DIR || '').trim()
  if (cloudDir) return cloudDir.replace(/\\/g, '/')
  const secretsRoot = resolveSecretsRoot()
  if (!secretsRoot) return null
  return join(dirname(secretsRoot), 'IHUI-PG-BACKUP').replace(/\\/g, '/')
}

/** 能力边界 —— 逐字取自机主拍板的原话,写进每条 P7 行的 detail 与上面的注释。 */
const P7_BOUNDARY_NOTE =
  '能力边界:三条都绿只证明副本文件在位且与源同哈希,**不证明它已离开这台机器** —— 两者同在 Disk 0 物理盘,真正的出机依赖第三方同步客户端在跑,而那是机主专属裁决,本判据不启动它、也不假装能验证它;同步客户端进程在不在位由 P5「网盘同步客户端」行看守,P7 不重复计账'

/**
 * P7 —— 备份副本的覆盖 / 新鲜度 / 内容一致性,三条各自三态。
 * 全部入参可注入(sourceDir / replicaDir / hashFile / now),所以自检与镜像测试拿构造夹具
 * 判三态,**不碰真备份目录、不跑真机同步**。
 * 返回行数组(三条,ids: P7·覆盖对账 / P7·新鲜度对账 / P7·同哈希),调用方逐条 add 进分档。
 */
async function checkBackupReplicaPresence({
  now = Date.now(),
  devEnv = devEnvRoot(REPO),
  sourceDir = join(devEnv, 'backups', 'pg'),
  replicaDir = defaultOffsiteReplicaDir(),
  retentionDays = LIMITS.pgBackupRetentionDays,
  maxAgeHours = LIMITS.pgDumpMaxAgeHours,
  hashFile = sha256File,
} = {}) {
  const rows = []
  const src = listDumpFiles(sourceDir)
  const rep = replicaDir ? listDumpFiles(replicaDir) : null
  const srcWindow = src ? src.filter((f) => now - f.mtimeMs <= retentionDays * 86400000) : []

  // ① 覆盖对账:保留期内的每个源 .dump,副本必须有同名文件 —— 缺哪些就点哪些名。
  if (!src) {
    rows.push({ id: 'P7·覆盖对账', state: 'undetermined', detail: `源备份目录取不到:${sourceDir} ⇒ 未判定(机主明令:源目录取不到不得判红)(${P7_BOUNDARY_NOTE})` })
  } else if (!replicaDir) {
    rows.push({ id: 'P7·覆盖对账', state: 'undetermined', detail: '网盘根解析不到(IHUI_OFFSITE_BACKUP_DIR 与 IHUI_BACKUP_CLOUD_DIR 均未设且 key-dir 候选序全落空)⇒ 未判定,不读成"没副本"也不读成"没这回事"。出路:设 IHUI_OFFSITE_BACKUP_DIR 指到副本目录(${P7_BOUNDARY_NOTE})' })
  } else if (!rep) {
    rows.push({ id: 'P7·覆盖对账', state: 'undetermined', detail: `副本目录取不到:${replicaDir} ⇒ 未判定(本机可能没有该层,属机器态;写"没问题"或"有问题"都是把没读成判过)(${P7_BOUNDARY_NOTE})` })
  } else {
    const have = new Set(rep.map((f) => f.name.replace(/\.enc$/i, '')))
    const missing = srcWindow.map((f) => f.name).filter((n) => !have.has(n))
    rows.push(
      missing.length
        ? { id: 'P7·覆盖对账', state: 'finding', detail: `保留期(≤${retentionDays} 天)内 ${srcWindow.length} 份 .dump 有 ${missing.length} 份在副本目录缺同名文件:${missing.join(', ')}(${P7_BOUNDARY_NOTE})` }
        : { id: 'P7·覆盖对账', state: 'ok', detail: `源保留期内 ${srcWindow.length} 份(全量 ${src.length} 份)在副本(${rep.length} 份)里逐名都在(${P7_BOUNDARY_NOTE})` },
    )
  }

  // ② 新鲜度对账:副本最新 .dump 的年龄;阈值沿用 pgDumpMaxAgeHours,不新造第二个数。
  if (!rep || !rep.length) {
    rows.push({ id: 'P7·新鲜度对账', state: 'undetermined', detail: `副本里没有可定龄的 .dump${rep ? `(目录在位:${replicaDir})` : '(目录取不到)'}⇒ 未判定;缺份的事已由覆盖对账点名,不在此重复计红(${P7_BOUNDARY_NOTE})` })
  } else {
    const newest = rep.reduce((a, b) => (b.mtimeMs > a.mtimeMs ? b : a))
    const v = ageVerdict(now - newest.mtimeMs, maxAgeHours * 60)
    rows.push({ id: 'P7·新鲜度对账', state: v, detail: `副本最新 ${newest.name} 距今 ${Math.round((now - newest.mtimeMs) / 60000)} 分钟 | 阈 ${maxAgeHours}h(沿用 LIMITS.pgDumpMaxAgeHours,与源侧备份产出同一数)(${P7_BOUNDARY_NOTE})` })
  }

  // ③ 内容一致性:两侧同名且都在的、mtime 最新的一对做流式全文件 SHA-256。
  //    配对按**源侧 mtime** 取最新(源是权威侧);副本可能是明文同名 `.dump`,也可能是密文
  //    `<名>.dump.enc`(2026-12-21 起网盘侧只落 AES-256 密文)⇒ 密文那种先流式解密再算明文哈希,同一把尺子。
  //    任一侧读不到/解不开 ⇒ 未判定并写原因,不判红。
  //    打印只许哈希与字节数 —— 明细里出现 dump 路径可以,出现其内容不可以(自检钉死)。
  const keyFile = join(devEnv, 'secrets', 'backup_encryption_key.txt')
  if (!src || !rep) {
    rows.push({ id: 'P7·同哈希', state: 'undetermined', detail: `两侧至少一边取不到清单(源${src ? '在' : '无'}/副本${rep ? '在' : '无'})⇒ 未判定(${P7_BOUNDARY_NOTE})` })
  } else {
    const repByName = new Map()
    for (const f of rep) {
      const base = f.name.replace(/\.enc$/i, '')
      // 同基名同时有明文与密文时按明文比(维持旧行为);只有密文时走解密后哈希
      if (!repByName.has(base) || !f.enc) repByName.set(base, f)
    }
    const pairs = src.filter((f) => repByName.has(f.name))
    if (!pairs.length) {
      rows.push({ id: 'P7·同哈希', state: 'undetermined', detail: '两侧没有任何同名 .dump 可配(密文副本按去掉 .enc 后的同名配对)⇒ 未判定(副本缺份由覆盖对账点名,不在这里顶账)(' + P7_BOUNDARY_NOTE + ')' })
    } else {
      const pair = pairs.reduce((a, b) => (b.mtimeMs > a.mtimeMs ? b : a))
      const repFile = repByName.get(pair.name)
      try {
        const a = await hashFile(join(sourceDir, pair.name))
        const b = repFile.enc
          ? await sha256FileDecrypted(join(replicaDir, repFile.name), keyFile)
          : await hashFile(join(replicaDir, repFile.name))
        const same = a.hash === b.hash && a.bytes === b.bytes
        const repSide = repFile.enc
          ? `副本密文 ${repFile.name} 解密后 sha256:${b.hash.slice(0, 16)}…/${b.bytes} B`
          : `副本 sha256:${b.hash.slice(0, 16)}…/${b.bytes} B`
        const evidence = `对 ${pair.name} 流式全文件:源 sha256:${a.hash.slice(0, 16)}…/${a.bytes} B vs ${repSide}(只报哈希与字节数,内容永不打印)`
        rows.push(
          same
            ? { id: 'P7·同哈希', state: 'ok', detail: `${evidence} ⇒ 同值(${P7_BOUNDARY_NOTE})` }
            : { id: 'P7·同哈希', state: 'finding', detail: `${evidence} ⇒ **不同值**,副本那份不是源的重拷(出路:确认同步客户端在跑后等它追平,或人工重拷;禁止为消红去动源)(${P7_BOUNDARY_NOTE})` },
        )
      } catch (e) {
        rows.push({ id: 'P7·同哈希', state: 'undetermined', detail: `配对 ${pair.name} 的哈希读不到:${String(e?.message || e).slice(0, 160)} ⇒ 未判定,不判红(${P7_BOUNDARY_NOTE})` })
      }
    }
  }
  return rows
}

/**
 * P7c（2026-12-28 立）—— 配置小包云端副本的覆盖 / 新鲜度 / 同哈希 + 备份加密钥匙在位。
 *
 * 立因：P7 只量了 `.dump`（数据库密文），没量含 **各 .env、secrets、checkin_fernet_key、
 * credentials_key** 的配置小包（`ihui_config_*.zip.enc`，12-21 起才有）。整机掉了/换机时只恢复
 * 数据库没用 —— 拿不到密钥文件与 CHECKIN_FERNET_KEY / CREDENTIALS_ENCRYPTION_KEY 时，库里的
 * 密文（签到 jwt、号池 cookies、发布凭证…）全部解不开。若配置包的云同步断更或同步盘缺了钥匙，
 * 这件事必须有人喊，不能等换机那天才发现。
 */
async function checkConfigBackupReplicaPresence({
  now = Date.now(),
  devEnv = devEnvRoot(REPO),
  sourceDir = join(devEnv, 'backups', 'config'),
  replicaDir = defaultOffsiteReplicaDir()
    ? join(dirname(defaultOffsiteReplicaDir()), 'prod-config')
    : null,
  retentionDays = LIMITS.pgBackupRetentionDays,
  maxAgeHours = LIMITS.pgDumpMaxAgeHours,
  hashFile = sha256File,
} = {}) {
  const rows = []
  const listPacks = (dir) => {
    if (!existsSync(dir)) return null
    let names
    try {
      names = readdirSync(dir)
    } catch {
      return null
    }
    const out = []
    for (const n of names) {
      if (!/^ihui_config_\d{8}_\d{6}\.zip\.enc$/i.test(n)) continue
      try {
        out.push({ name: n, mtimeMs: statSync(join(dir, n)).mtimeMs })
      } catch {
        /* 单文件取不到 mtime 不算整目录失败 */
      }
    }
    return out
  }
  const src = listPacks(sourceDir)
  const rep = replicaDir ? listPacks(replicaDir) : null
  const srcWindow = src ? src.filter((f) => now - f.mtimeMs <= retentionDays * 86400000) : []

  if (!src) {
    rows.push({ id: 'P7c·配置包覆盖', state: 'undetermined', detail: `源配置包目录取不到:${sourceDir} ⇒ 未判定` })
  } else if (!replicaDir) {
    rows.push({ id: 'P7c·配置包覆盖', state: 'undetermined', detail: '网盘根解析不到(同 P7 的覆盖口)⇒ 未判定,不读成"没副本"' })
  } else if (!rep) {
    rows.push({ id: 'P7c·配置包覆盖', state: 'undetermined', detail: `副本配置包目录取不到:${replicaDir} ⇒ 未判定` })
  } else {
    const have = new Set(rep.map((f) => f.name))
    const missing = srcWindow.map((f) => f.name).filter((n) => !have.has(n))
    rows.push(
      missing.length
        ? { id: 'P7c·配置包覆盖', state: 'finding', detail: `保留期(≤${retentionDays} 天)内 ${srcWindow.length} 份配置包里 ${missing.length} 份在副本缺同名文件:${missing.join(', ')} ⇒ 换机恢复会缺密钥,密文将解不开` }
        : { id: 'P7c·配置包覆盖', state: 'ok', detail: `源保留期内 ${srcWindow.length} 份(全量 ${src.length} 份)在副本(${rep.length} 份)里逐名都在` },
    )
  }

  if (!rep || !rep.length) {
    rows.push({ id: 'P7c·配置包新鲜度', state: 'undetermined', detail: `副本里没有配置小包 ${replicaDir ? `(目录在位:${replicaDir})` : '(目录取不到)'} ⇒ 未判定;缺份已由覆盖对账点名` })
  } else {
    const newest = rep.reduce((a, b) => (b.mtimeMs > a.mtimeMs ? b : a))
    const v = ageVerdict(now - newest.mtimeMs, maxAgeHours * 60)
    rows.push({ id: 'P7c·配置包新鲜度', state: v, detail: `副本最新 ${newest.name} 距今 ${Math.round((now - newest.mtimeMs) / 60000)} 分钟 | 阈 ${maxAgeHours}h(与源侧备份产出同一数)` })
  }

  if (!src || !rep) {
    rows.push({ id: 'P7c·配置包同哈希', state: 'undetermined', detail: `两侧至少一边取不到清单(源${src ? '在' : '无'}/副本${rep ? '在' : '无'})⇒ 未判定` })
  } else {
    const names = new Set(rep.map((f) => f.name))
    const pairs = src.filter((f) => names.has(f.name))
    if (!pairs.length) {
      rows.push({ id: 'P7c·配置包同哈希', state: 'undetermined', detail: '两侧没有同名配置包可配对 ⇒ 未判定(缺份由覆盖对账点名)' })
    } else {
      const pair = pairs.reduce((a, b) => (b.mtimeMs > a.mtimeMs ? b : a))
      try {
        const a = await hashFile(join(sourceDir, pair.name))
        const b = await hashFile(join(replicaDir, pair.name))
        const same = a.hash === b.hash && a.bytes === b.bytes
        const evidence = `对 ${pair.name}:源 sha256:${a.hash.slice(0, 16)}…/${a.bytes} B vs 副本 sha256:${b.hash.slice(0, 16)}…/${b.bytes} B(只报哈希与字节数)`
        rows.push(
          same
            ? { id: 'P7c·配置包同哈希', state: 'ok', detail: `${evidence} ⇒ 同值` }
            : { id: 'P7c·配置包同哈希', state: 'finding', detail: `${evidence} ⇒ **不同值**,副本那份不是源的重拷(等同步追平或人工重拷)` },
        )
      } catch (e) {
        rows.push({ id: 'P7c·配置包同哈希', state: 'undetermined', detail: `配对 ${pair.name} 的哈希读不到:${String(e?.message || e).slice(0, 160)} ⇒ 未判定` })
      }
    }
  }

  // ④ 云端备份加密钥匙:换机后没有它,所有 .enc 备份(含配置小包里的密钥)都解不开。
  //   钥匙由机主手动放到网盘 密钥\,不住在仓库里 —— 只要它不在位就喊。
  const keyPath = replicaDir ? join(dirname(dirname(replicaDir)), '密钥', 'backup_encryption_key.txt') : null
  const localKeyPath = join(devEnv, 'secrets', 'backup_encryption_key.txt')
  if (!keyPath) {
    rows.push({ id: 'P7c·备份加密钥匙', state: 'undetermined', detail: '网盘根解析不到 ⇒ 未判定' })
  } else if (!existsSync(keyPath)) {
    rows.push({ id: 'P7c·备份加密钥匙', state: 'finding', detail: `网盘备份加密钥匙不在位:${keyPath} ⇒ 换机后所有 .enc 都解不开` })
  } else {
    let hex = ''
    try {
      hex = readFileSync(keyPath, 'utf8').trim()
    } catch { /* 读不到按未判定 */ }
    if (!hex) {
      rows.push({ id: 'P7c·备份加密钥匙', state: 'undetermined', detail: '钥匙文件读不到内容 ⇒ 未判定' })
    } else {
      // 云端那把必须与**本机现用的**那把逐字相同 —— 只查"在位"不够:机主换过钥匙却忘了
      // 覆盖网盘那份时,换机拿旧钥解新备份依然解不开,且没有任何响声。
      let localHex = null
      try {
        localHex = readFileSync(localKeyPath, 'utf8').trim()
      } catch { /* 本机取不到按未判定,不判红 */ }
      const formatOk = /^[0-9a-fA-F]{64}$/.test(hex)
      if (localHex === null) {
        rows.push({
          id: 'P7c·备份加密钥匙',
          state: 'undetermined',
          detail: `网盘备份加密钥匙在位(${hex.length} 字符${formatOk ? '、64 位十六进制' : '、⚠️不是 64 位十六进制'}),但本机 ${localKeyPath} 取不到 ⇒ 无法比对是否同一把,未判定`,
        })
      } else if (localHex === hex) {
        rows.push({ id: 'P7c·备份加密钥匙', state: 'ok', detail: `网盘备份加密钥匙在位且与本机现用那把逐字一致(${hex.length} 字符${formatOk ? '、64 位十六进制' : '、⚠️不是 64 位十六进制'})` })
      } else {
        rows.push({
          id: 'P7c·备份加密钥匙',
          state: 'finding',
          detail: `网盘备份加密钥匙与本机现用那把**不一致** ⇒ 换机时用网盘那把解不开最新备份(出路:把本机 ${localKeyPath} 覆盖到网盘 ${keyPath};旧备份仍需旧钥)`,
        })
      }
    }
  }
  return rows
}

/**
 * P7d（2026-12-28 立）—— PITR（回到误删前某一刻）的原料：`prod-base` 基础备份 + `prod-wal` WAL 归档的网盘副本新鲜度。
 *
 * 立因：P7 只量日常 `.dump`、P7c 只量配置小包；要"回到几点几分"靠的是 `prod-base`（每 6 天一份）
 * 与 `prod-wal`（WAL 段）。这两处云同步若悄悄停了，换机时只能回到 03:00 的日常备份。
 * 只判"最新一份距今"与在位 —— 不做同哈希对拍（WAL 体量大，且归档守护另有自证）。
 */
function checkPitrReplicaPresence({
  now = Date.now(),
  replicaRoot = defaultOffsiteReplicaDir() ? dirname(defaultOffsiteReplicaDir()) : null,
  baseMaxAgeHours = LIMITS.pitrBaseMaxAgeHours,
  walMaxAgeHours = LIMITS.walReplicaMaxAgeHours,
} = {}) {
  const rows = []
  if (!replicaRoot) {
    rows.push({ id: 'P7d·PITR基础备份副本', state: 'undetermined', detail: '网盘根解析不到 ⇒ 未判定' })
    rows.push({ id: 'P7d·WAL归档副本', state: 'undetermined', detail: '网盘根解析不到 ⇒ 未判定' })
    return rows
  }
  const ageRow = (id, dir, pick, label, maxHours) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return { id, state: 'undetermined', detail: `副本目录取不到:${dir} ⇒ 未判定` }
    }
    let newest = null
    for (const e of entries) {
      if (!pick(e)) continue
      try {
        const st = statSync(join(dir, e.name))
        if (!newest || st.mtimeMs > newest.mtimeMs) newest = { name: e.name, mtimeMs: st.mtimeMs }
      } catch { /* 单条取不到不算整目录失败 */ }
    }
    if (!newest) {
      return { id, state: 'finding', detail: `副本 ${dir} 里没有可用的${label} ⇒ 云端断更` }
    }
    const ageMin = Math.round((now - newest.mtimeMs) / 60000)
    return {
      id,
      state: ageVerdict(now - newest.mtimeMs, maxHours * 60),
      detail: `副本最新 ${newest.name} 距今 ${ageMin} 分钟 | 阈 ${maxHours}h`,
    }
  }
  rows.push(
    ageRow(
      'P7d·PITR基础备份副本',
      join(replicaRoot, 'prod-base'),
      (e) => e.isDirectory() && /^ihui_base_\d{8}_\d{6}$/.test(e.name),
      '基础备份目录(ihui_base_*)',
      baseMaxAgeHours,
    ),
  )
  rows.push(
    ageRow(
      'P7d·WAL归档副本',
      join(replicaRoot, 'prod-wal'),
      (e) => e.isFile() && /\.enc$/i.test(e.name),
      'WAL 段(.enc)',
      walMaxAgeHours,
    ),
  )
  return rows
}

/**
 * P7e（2026-12-28 立）—— 密钥云端托管行在位对账（checkin / publish 两把 Fernet 钥）。
 *
 * 立因：托管表是「换机时没 env、没文件也能解」的最后一条路；它若被清行、换 KEK 或表丢了，
 * 平时毫无感觉（env/文件在，业务照跑）⇒ 等到真换机那天才断。这里用本地现用钥的 sha256 前 32 位
 * 去对库里的 fingerprint，对不上就喊。只读一条 SELECT；取不到 psql/库/本地钥一律未判定（不判红）。
 */
function checkKeyEscrowPresence({ devEnv = devEnvArtifactRoot('backups/config'), query = null } = {}) {
  const targets = [
    {
      id: 'P7e·签到密钥托管行',
      table: 'checkin_fernet_key_backups',
      keyFile: devEnv ? join(devEnv, 'ihui-prod', 'apps', 'ai-service', 'data', 'checkin_fernet_key') : '',
      text: true,
    },
    {
      id: 'P7e·发布密钥托管行',
      table: 'publish_credentials_key_backups',
      keyFile: devEnv ? join(devEnv, 'ihui-prod', 'apps', 'ai-service', 'data', 'credentials_key') : '',
      text: false,
    },
  ]
  const rows = []
  if (!devEnv) {
    for (const t of targets) rows.push({ id: t.id, state: 'undetermined', detail: 'DevEnv 根解析不到 ⇒ 未判定' })
    return rows
  }
  const runSql = (sql) => {
    if (typeof query === 'function') return query(sql)
    const psql = join(devEnv, 'runtimes', 'pgsql', 'bin', 'psql.exe')
    if (!existsSync(psql)) throw new Error(`psql 不在:${psql}`)
    const pwFile = join(devEnv, 'secrets', 'pg_password.txt')
    if (!existsSync(pwFile)) throw new Error(`口令文件不在:${pwFile}`)
    const pw = readFileSync(pwFile, 'utf8').trim()
    return execFileSync(psql, ['-w', '-h', '127.0.0.1', '-p', '8810', '-U', 'ihui', '-d', 'ihui', '-Atc', sql], {
      env: { ...process.env, PGPASSWORD: pw },
      encoding: 'utf8',
      timeout: 8000,
      windowsHide: true,
    }).trim()
  }
  for (const t of targets) {
    let want = ''
    try {
      if (t.text) {
        want = createHash('sha256').update(readFileSync(t.keyFile, 'utf8').trim()).digest('hex').slice(0, 32)
      } else {
        let buf = readFileSync(t.keyFile)
        while (buf.length && buf[0] <= 0x20) buf = buf.subarray(1)
        while (buf.length && buf[buf.length - 1] <= 0x20) buf = buf.subarray(0, buf.length - 1)
        want = createHash('sha256').update(buf).digest('hex').slice(0, 32)
      }
    } catch (e) {
      rows.push({ id: t.id, state: 'undetermined', detail: `本地现用钥读不到(${String(e?.message || e).slice(0, 120)}) ⇒ 未判定` })
      continue
    }
    try {
      const got = runSql(`select fingerprint from ${t.table}`).split(/\s+/).filter(Boolean)
      if (!got.length) {
        rows.push({ id: t.id, state: 'finding', detail: `库表 ${t.table} 没有任何托管行 ⇒ 换机缺 env/文件时这把钥没法从库恢复` })
      } else if (got.includes(want)) {
        rows.push({ id: t.id, state: 'ok', detail: `托管行在位且指纹与本地现用钥一致(${want.slice(0, 10)}…)` })
      } else {
        rows.push({ id: t.id, state: 'finding', detail: `库表 ${t.table} 有 ${got.length} 行但没有当前钥指纹 ${want.slice(0, 10)}… ⇒ 托管与现用钥不一致` })
      }
    } catch (e) {
      rows.push({ id: t.id, state: 'undetermined', detail: `托管表量不到(${String(e?.message || e).slice(0, 120)}) ⇒ 未判定` })
    }
  }
  return rows
}

/**
 * P12:G-181「HEAD 面能否类型检查」的**主动出口** —— 已有的是构建失败时归因(巡检 P5b)，
 * 没有的是"没人构建也想知道"。本条不自建判据：整条结论(landed / 疑似在飞 / 未判定 三态、
 * 脏树"候选"告示、耗时与预算)一律取自 scripts/check-head-typecheck.mjs 自己的末行读数，
 * 本文件只做三件事 —— 何时跑一次、三态怎么落巡检档、跑不到时怎么如实落未判定。
 *
 * 三条不可动摇(AGENTS §0.3 / §0.9 / §12e)：
 *  ① 现测全档一次 43.9s(20 端 / 预算 600s)是重活 ⇒ 必须上窗口缓存；未到窗口时**复述**上次
 *    结论并写明距今多久，绝不冒充"这一轮又验过"；
 *  ② 未到窗口且没有上次结论 ⇒ undetermined（没跑过就是没跑过，不得读成"没问题"）；
 *  ③ 派生失败 / 末行解不出 ⇒ undetermined，永不把"问不到"折成 0 或 ok；
 *  ④ 它判的是仓库整体状态 ⇒ 只进巡检档，刻意不进提交链（挂 blocking 就是每台每次被逼跳门）。
 */
const HEAD_TYPECHECK_WINDOW_MS = 6 * 3600 * 1000
const HEAD_TYPECHECK_LINE_RE = /判定=(\S+) \| 端 (\d+)\(通过 (\d+) \/ 已入库红 (\d+) \/ 疑似在飞 (\d+) \/ 未判定 (\d+)\)/

/**
 * 默认派生：跑门体本身，只取它的 stdout（门体自己负责三态归因，这里不重算）。
 *
 * **嵌套超时纪律（2026-10-26 立）**：这一层的上限必须**小于**调用方的墙钟上限，
 * 否则慢一步就把整个巡检连根拔掉。现场：本函数默认 600s，而 git-guardian 派发整轮巡检
 * 只给 180s ⇒ 共享 git 争用下巡检被 SIGTERM，守护只拿到 `spawnSync … ETIMEDOUT`，
 * 既没有可解析结论、也没有任何一维读数，于是每轮寄一封「元运维巡检红」——
 * 报的是"巡检自己没跑完"，与"哪一维坏了"完全无关。
 * 现在：本层 240s（超时即由 checkHeadTypecheckLanded 的 catch 落 P12=未判定，单维降级），
 * 外层 360s（OPS_PATROL_TIMEOUT_MS），两层都留足余量且内 < 外。
 * 240 不是拍的：部署构建那 19 分钟会把 CPU 打满，20 个端的 tsc 实测从 ~65s 涨到 >180s，
 * 180 会让 P12 在「部署每 30 分钟一轮、构建占 19 分钟」的常态下长期掉进未判定（=这一维常瞎）。
 */
function runHeadTypecheck({ repoRoot, timeoutMs = 570_000 } = {}) {
  return execFileSync(
    process.execPath,
    [
      join(repoRoot, 'scripts', 'check-head-typecheck.mjs'),
      // 2027-01-02 复测:满仓 23 端在共享工作树 900+ 在飞改动下整轮 416s,其中 apps/web 单端就撞到
      // 240s 默认上限被 SIGTERM ⇒ P12 每轮 ETIMEDOUT 未判定。这里显式给子进程放宽:单端 330s、
      // 整轮预算 520s(到预算即停并记"未跑到"→未判定,不会无限拖);本层墙钟 570s < 巡检总墙钟
      // 720s(OPS_PATROL_TIMEOUT_MS),嵌套超时纪律仍成立(内 < 外)。
      '--timeout-ms=330000',
      '--budget-ms=520000',
    ],
    {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
      timeout: timeoutMs,
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  )
}

async function checkHeadTypecheckLanded(opts = {}) {
  const now = typeof opts.now === 'number' ? opts.now : Date.now()
  const repoRoot = opts.repoRoot ?? REPO
  const windowMs = opts.windowMs ?? HEAD_TYPECHECK_WINDOW_MS
  const tickFile = opts.tickFile ?? join(repoRoot, '.ihui-agent', 'state', 'head-typecheck-last-run')
  const lastFile = opts.lastFile ?? join(repoRoot, '.ihui-agent', 'state', 'head-typecheck-last-row')
  const runner = opts.runner ?? (() => runHeadTypecheck({ repoRoot }))
  const readRow = () => {
    try {
      return JSON.parse(readFileSync(lastFile, 'utf8'))
    } catch {
      return null
    }
  }
  let lastRunMs = 0
  try {
    lastRunMs = statSync(tickFile).mtimeMs
  } catch {
    lastRunMs = 0
  }
  let headNow = ''
  const readHead =
    opts.headReader ??
    (() => {
      if (headNow) return headNow
      try {
        headNow = String(gitRaw(['rev-parse', 'HEAD'], repoRoot, { timeout: 30_000 }) || '').trim()
      } catch {
        headNow = ''
      }
      return headNow
    })
  if (lastRunMs && now - lastRunMs < windowMs) {
    const prev = readRow()
    if (!prev || typeof prev.state !== 'string') {
      return { id: 'P12', state: 'undetermined', detail: '未到复跑窗口且没有可复述的上次结论 ⇒ 未判定（不读成"没问题"）' }
    }
    // **复述不得跨过它没量过的那枚 commit**(2026-10-19 立):本格量的是"HEAD 面能否类型检查",
    // 而窗口是按墙钟折的 —— 墙钟没走完而 HEAD 已经换了,复述就是在替一份**当前仓里不存在的代码**作证。
    // 现读代价:22:10 复跑已判"净 20/20",而 22:27 本格仍复述 20:41 那枚"已入库红 4 端"的旧结论
    // ⇒ 一条已被推翻的红色会继续被报、继续被寄,收件人按它去查什么也查不到(§5e-1)。
    // 落不到 commit 时不硬判:取不到当前 HEAD ⇒ 未判定(比不了不等于仍成立);
    // 旧行没有 commit 锚 ⇒ 重跑一次,之后就有可比的锚了。
    const headNow2 = readHead()
    const anchor = String(prev.headSha || '')
    if (headNow2 && anchor && headNow2 === anchor)
      return { id: 'P12', state: prev.state, detail: '复述 ' + Math.round((now - lastRunMs) / 60000) + 'min 前结论（窗口 ' + Math.round(windowMs / 60000) + 'min,commit ' + anchor.slice(0, 9) + ' 未变）：' + String(prev.detail ?? '') }
    if (!headNow2 && !anchor)
      // 两侧都没有锚(不是 git 仓 / 老台账行)⇒ 保持改前口径:按墙钟复述,并如实写明锚没判成。
      // 不因此判红也不因此判绿 —— 本格的节流契约(窗口内不重复派生 108s 的重活)不该被一次读不到 HEAD 打掉。
      return { id: 'P12', state: prev.state, detail: '复述 ' + Math.round((now - lastRunMs) / 60000) + 'min 前结论（窗口 ' + Math.round(windowMs / 60000) + 'min;commit 锚两侧都取不到 ⇒ 这一维未判定,只按墙钟复述）：' + String(prev.detail ?? '') }
    if (!headNow2)
      return {
        id: 'P12',
        state: 'undetermined',
        detail: `复述被降级为未判定:当前 HEAD 取不到,无法确认旧结论(${String(prev.headSha || '(无 commit 锚)').slice(0, 9)})还在描述这份代码 —— "比不了"不得读成"仍成立"`,
      }
    // **代码面零 diff 时不许重跑(2026-11-21 立,治"巡检自己把机器拖到卡死")**:
    // commit 锚变 ≠ 本格量到的东西变。本仓常态是文档/README/数字/清单类提交每分钟一枚 ——
    // 每一枚都让这一格冷跑一次全端 tsc(实测 apps/web 单端 3–4 分钟),与部署环那 19 分钟的
    // next build 抢同一台机器的 CPU ⇒ 单端 240s 墙钟被**自身争用**顶穿(spawnSync ETIMEDOUT)
    // ⇒ P12 长期"未判定",机器看着像卡死。判法只问一句:"anchor..HEAD 在代码面有没有 diff?"
    // 取不到 diff(null)一律照旧重跑 —— 失效方向永远是"多跑一次",不是替人作证。
    const codeFaceReader =
      opts.codeFaceReader ??
      ((from, to) => {
        try {
          return String(
            gitRaw(['diff', '--name-only', from, to, '--', 'apps', 'packages', 'package.json', 'pnpm-lock.yaml', '*tsconfig*.json'], repoRoot, { timeout: 30_000 }) || '',
          ).trim()
        } catch {
          return null
        }
      })
    const faceDiff = codeFaceReader(anchor, headNow2)
    if (faceDiff === '') {
      // 结论仍描述这份代码 ⇒ 复述;同时把锚滑到新 HEAD,免得下一枚文档提交再判一次。
      try {
        writeFileSync(lastFile, JSON.stringify({ ...prev, headSha: headNow2, slidFrom: anchor }), 'utf8')
        writeFileSync(tickFile, String(now), 'utf8')
      } catch {
        /* 落不下只是下轮再算 */
      }
      return {
        id: 'P12',
        state: prev.state,
        detail:
          '复述 ' +
          Math.round((now - lastRunMs) / 60000) +
          'min 前结论（窗口 ' +
          Math.round(windowMs / 60000) +
          'min；代码面自 commit ' +
          anchor.slice(0, 9) +
          ' 起零 diff，HEAD 虽动到 ' +
          headNow2.slice(0, 9) +
          ' 但本格没变，不重跑）：' +
          String(prev.detail ?? ''),
      }
    }
    // 走到这里 = 代码面确实变了(或 diff 取不到)⇒ 不复述,按本轮重跑走下面的真实判定
  }
  let stdout = ''
  try {
    const out = await runner()
    stdout = typeof out === 'string' ? out : String(out?.stdout ?? '')
  } catch (e) {
    // 关键分型：门体**判到红就以非 0 退出**，execFileSync 于是抛错，但 err.stdout 里是完整结论。
    // 把"非 0 退出"当成"派生失败"等于把红读成"没判" —— 那正是本仓禁的那一型。
    const partial = typeof e?.stdout === 'string' ? e.stdout : ''
    if (!partial.trim()) {
      return { id: 'P12', state: 'undetermined', detail: 'check-head-typecheck 派生失败：' + String(e?.message ?? e).slice(0, 160) + ' ⇒ 未判定' }
    }
    stdout = partial
  }
  try {
    writeFileSync(tickFile, String(now), 'utf8')
  } catch {
    /* 打不进时戳只意味着下一轮还会跑，不影响本轮结论 */
  }
  const tail = stdout.split(/\r?\n/).filter((l) => l.trim()).slice(-3).join(' / ')
  const m = stdout.match(HEAD_TYPECHECK_LINE_RE)
  if (!m) {
    try {
      writeFileSync(lastFile, JSON.stringify({ state: 'undetermined', detail: '末行解不出：' + tail }), 'utf8')
    } catch { /* 落不下就下轮重跑 */ }
    return { id: 'P12', state: 'undetermined', detail: '末行解不出"判定=… 端 N(通过…)"结构 ⇒ 未判定，不冒绿：' + tail.slice(0, 200) }
  }
  const judged = Number(m[2])
  const okN = Number(m[3])
  const landedN = Number(m[4])
  const inFlightN = Number(m[5])
  const undN = Number(m[6])
  const skippedN = (stdout.match(/未跑到 (\d+)/) ?? [])[1]
  // 脏树候选(2027-01-02):门体自己写明"共享工作树有 N 个在飞改动 ⇒ 已入库红是候选而非结论"
  // (实测:他席暂存删除 mobile-rn/light.generated.ts、未提交删 packages/app/master-chat-feed.ts 导出,
  // 让 4 个端被读成"已入库红")。候选红不得当 finding 发出去 = 误报;未判定并点名在飞改动数。
  // -1 表示门体自己也不知道脏不脏(git 问不到)⇒ 同样按不可定论处理。
  const dirtyM = stdout.match(/在飞改动\s+(-?\d+)/)
  const dirtyN = dirtyM ? Number(dirtyM[1]) : 0
  let state = 'ok'
  let candidate = false
  if (judged === 0) state = 'undetermined'
  else if (landedN > 0) {
    if (dirtyN !== 0) {
      state = 'undetermined'
      candidate = true
    } else state = 'finding'
  } else if (inFlightN > 0 || undN > 0 || Number(skippedN ?? 0) > 0 || okN !== judged) state = 'undetermined'
  const detail =
    m[0] +
    (skippedN ? '' : ' | 未跑到 未读出⇒按未判定处理') +
    (candidate ? ` | 共享工作树有 ${dirtyN} 个在飞改动 ⇒ 已入库红只是候选、不可定论(不判红,防误报);要定论须净面复跑` : '') +
    '（判据源=check-head-typecheck 末行；脏树时它是候选不是定论）'
  try {
    writeFileSync(lastFile, JSON.stringify({ state, detail, headSha: readHead() }), 'utf8')
  } catch { /* 同上 */ }
  return { id: 'P12', state, detail }
}

export async function patrol({ now = Date.now(), apply = false, strict = false, devEnv = devEnvRoot(REPO), ledgerFile = join(REPO, 'scripts/data/ops-patrol-adjudications.json') } = {}) {
  const amUrl = 'http://127.0.0.1:9093/-/reload'
  const promUrl = 'http://127.0.0.1:8815/-/reload'
  const rows = []
  // 分档一律按**最终状态**算(见文件末尾),不在推入时定死 —— 本脚本有几条判据是
  // "先判出 finding/needs-reload,执行修复后再改写结论",推入时分桶会让失败的条目留在绿档里。
  const add = (r) => {
    rows.push(r)
    return r
  }

  add(checkPrometheusLive({ apply }))
  const rules = await checkRulesLoaded({ alertsFile: join(REPO, 'monitoring/prometheus/alerts.yml') })
  if (rules.state === 'finding') {
    if (!apply) {
      rules.detail += ' —— 本轮只读未触发'
    } else {
      const code = await reloadEndpoint(promUrl)
      const after = await checkRulesLoaded({ alertsFile: join(REPO, 'monitoring/prometheus/alerts.yml') })
      rules.state = after.state === 'ok' ? 'fixed' : after.state
      rules.detail =
        after.state === 'ok'
          ? `已 POST ${promUrl}(返回 ${code})并复验:规则文件不晚于加载时刻`
          : `重载返回 ${code} 但复验仍${after.state === 'finding' ? '未上岗' : '判不出'}:${after.detail}`
    }
  }
  add(rules)
  // P11:规则**语义**的机器自证(promtool 正反用例)。写在 P1/P2 之后是刻意的 ——
  // 前两条判"规则文件有没有上岗",这一条判"上岗的规则还对不对"(全过/点名失败/未判定三态)。
  add(checkPromtoolRules({ devEnv: devEnvArtifactRoot('monitor/prometheus') }))
  // P6:规则引用的指标序列在不在。取不到一律未判定(机器态),不判红 —— 见该判据头注。
  const p6 = await checkInertAlertRules({ now })
  p6.rows.forEach(add)
  const am = add(checkAlertmanagerLive({ now, apply, devEnv: devEnvArtifactRoot('monitor/alertmanager') }))
  if (am.state === 'needs-reload') {
    const code = await reloadEndpoint(amUrl)
    const hit = code === 200 || code === '200'
    am.state = hit ? 'fixed' : 'finding'
    am.detail = hit
      ? `新副本已写入并热加载(POST ${amUrl} = 200)`
      : `新副本已写入但热加载返回 ${code} —— 需人工重启 ihui-alertmanager 才生效,别让"写了文件"冒充"生效了"`
    // 注意:上面 add() 已把这一条计入分档,这里只就地改写结论,**不得再 add 一次**
    // (同一条被计两遍会让"红/绿"计数同时虚高 —— 报数失真与判据失明同样贵)。
  }
  add(checkClock({ now }))
  checkGrowth({
    devEnv,
    logsDir: join(devEnvArtifactRoot('logs'), 'logs'),
    archivesDir: join(devEnvArtifactRoot('backups/archives'), 'backups/archives'),
  }).forEach(add)
  heartbeatRows({ now, devEnv: devEnvArtifactRoot('backups/pg') }).forEach((r) => add({ id: `P5·${r.label}`, state: r.state, detail: `${r.detail}${r.note ? ` | ${r.note}` : ''}` }))
  add(checkDeployLoopOutcome(makeBuildAttributionDeps()))
  const cs = await cloudSyncHealthy()
  let p5
  if (cs.mode === 'gui') {
    const g = baiduSyncRunning()
    p5 = { running: g.running, why: g.why, via: g.via }
  } else {
    p5 = cs
  }
  add({
    id: 'P5·网盘同步客户端',
    state: p5.running === null ? 'undetermined' : p5.running ? 'ok' : 'finding',
    detail:
      cs.mode === 'headless'
        ? (p5.running
            ? `无头同步通道健康(最近成功 sync 于 ${p5.lastSuccessTs ? new Date(p5.lastSuccessTs).toISOString() : '未知'},取用=${p5.via})`
            : `无头同步通道最近 ${p5.staleHours}h 无成功 sync ⇒ 云同步腿不成立(${p5.why})`)
        : (p5.running === false
            ? '网盘同步客户端进程不在 ⇒ 云同步腿这一腿此刻不成立(备份复制到网盘目录,而同步没在跑),且全仓没有"同步是否完成"的判据'
            : p5.running === true
              ? `进程在位(注:同步**完成与否**仍无判据,这里只判进程;取用=${p5.via})`
              : p5.why),
  })
  // P7:副本在位/新鲜/同哈希三维。"网盘客户端在不在跑"这一维**留在上面 P5 那一行**,
  // 这里只量副本本身 —— 同一条债不在两个判据各计一次(机主明令)。
  ;(await checkBackupReplicaPresence({ now, devEnv: devEnvArtifactRoot('backups/pg') })).forEach(add)
  // P7c:配置小包(含各 .env/secrets/checkin_fernet_key 等密钥)与网盘备份加密钥匙
  // 同样要走云同步腿 —— 整机掉了/换机时缺了它们,库里的密文全部解不开。
  ;(await checkConfigBackupReplicaPresence({ now, devEnv: devEnvArtifactRoot('backups/config') })).forEach(add)
  // P7d:PITR 原料(prod-base 基础备份 + prod-wal WAL 归档)的网盘副本新鲜度 —— P7/P7c 都没量到这两样。
  checkPitrReplicaPresence({ now }).forEach(add)
  // P7e:两把 Fernet 钥的库表托管行在位对账 —— 换机没 env/文件时的最后一条路。
  checkKeyEscrowPresence({}).forEach(add)
  // P8:投递失败标记。放在 P7 之后是刻意的 —— P7 量"副本在不在",P8 量"上一轮故障有没有人知道",
  // 两问不同,不得合并成一条(合并后任一侧变绿都会替另一侧作证)。
  add(checkUndeliveredAlertMarkers())
  // P9:通道**活性**(零投递握手)。放在 P8 之后是因为这两问的方向相反 ——
  // P8 是"有没有人记下过失败"(被动、只有失败过才有账),P9 是"通道现在到底能不能用"
  // (主动、没事也要验一次)。只留 P8 的那一格,正是 P8 自己末句写着的"不证明通道可用"。
  add(await checkMailChannelLiveness({ now, repoRoot: REPO }))
  // P12:G-181 的主动出口。放在 P9 之后是刻意的 —— P9 验"邮件通道现在能不能用"，
  // P12 验"已入库代码能不能编译"，两问不同、不得合并（合并后任一侧变绿都会替另一侧作证）。
  add(await checkHeadTypecheckLanded({ now }))
  // P10:未送达欠账。P8 的标记会被下一次任意成功投递清掉,而"那件事到底有没有到人"
  // 是另一条账 —— 同一条债不得在两个判据各计一次,但**不得把两条合成一条**。
  // 裁决台账在这里读、判据在下面判:读不到/坏 JSON 一律按"零裁决"继续问责,
  // 并把这一格落未判定 —— 静默当空台账等于让坏掉的裁决文件反而放宽判据。
  const debtAcks = loadDebtAcks()
  const debtRow = checkUndeliveredAlertDebt({ repoRoot: REPO, now, acks: debtAcks.entries, apply })
  if (debtAcks.readError) {
    debtRow.detail = `${debtRow.detail} | ⚠️ ${debtAcks.readError} ⇒ 本轮按零裁决判,不静默当空台账`
    if (debtRow.state === 'ok') debtRow.state = 'undetermined'
  }
  add(debtRow)
  // P10 登记覆盖(2026-11-04 立):P10 的清偿只对"登记表里确有读数件"的身份开放,于是登记表
  // 自己成了新的单点 —— 漏登记一个读数件 = 该源告警永远 unknown、永不清偿,且**没有任何判据会喊**。
  // 这一行按磁盘上的读数件产出反查登记表,把"没登记/登记失效"判红。放在 P10 之后:先判欠账,
  // 再判"欠账清偿能力的覆盖面",两问不同、不得合并(合并后任一侧变绿都会替另一侧作证)。
  add(checkDebtConditionRegistry({ repoRoot: REPO }))

  /**
   * 裁决台账:把"机主已裁、且只有他能解除"的那条红挪出红档(照旧逐轮打印,只是不再触发发信),
   * 带**到期日**自动回红。放在分档之前、且分档按**最终状态**算 —— 若在 add() 时分桶,
   * 被降级的行会留在红档里,那等于降级动作没发生(与本文件上方"先判后分桶"同一条理由)。
   */
  const ledger = loadAdjudications(ledgerFile)
  const adjud = applyAdjudications({ rows, entries: ledger.entries, readError: ledger.readError, now })
  const findings = adjud.rows.filter((r) => r.state === 'finding')
  const adjudicated = adjud.rows.filter((r) => r.state === 'adjudicated')
  const undetermined = [...adjud.rows.filter((r) => r.state === 'undetermined'), ...adjud.ledgerFindings]
  const ok = adjud.rows.filter((r) => r.state !== 'finding' && r.state !== 'undetermined' && r.state !== 'adjudicated')
  const rc = findings.length ? 1 : strict && undetermined.length ? 2 : 0
  return {
    at: ISO(now),
    devEnv,
    counts: {
      findings: findings.length,
      undetermined: undetermined.length,
      ok: ok.length,
      adjudicated: adjudicated.length,
      rotten: adjud.rotten.length,
    },
    rc,
    findings,
    undetermined,
    ok,
    adjudicated,
    rotten: adjud.rotten,
  }
}

/**
 * 裁决台账的读取口。三条不可漂的读法:
 *  - **文件不存在** ⇒ 零条目、不报错(确实没有待裁项,这与"读不到"是两件事);
 *  - **坏 JSON / 读失败** ⇒ 落 `readError`,由 applyAdjudications 折成一条**未判定**行 ——
 *    绝不静默当空台账。静默当空 = 把所有已裁的重新判成红(噪声风暴),而读报告的人会以为"裁决丢了";
 *  - 条目缺四件套任一字段 ⇒ **不生效**(站点照旧红),并在行内点名原因。
 */
function loadAdjudications(ledgerFile = join(REPO, 'scripts/data/ops-patrol-adjudications.json')) {
  try {
    const parsed = JSON.parse(readFileSync(ledgerFile, 'utf8'))
    const list = Array.isArray(parsed?.entries) ? parsed.entries : null
    if (!list) return { entries: [], readError: null, note: '台账里没有 entries 数组(按零条目判)' }
    return { entries: list, readError: null }
  } catch (e) {
    if (e?.code === 'ENOENT') return { entries: [], readError: null, note: '台账文件不在位(按零条目判)' }
    return { entries: [], readError: `裁决台账 JSON 取不到/解析失败:${e?.message || e}` }
  }
}

/**
 * 把"已裁且未到期"的红行降级成 `adjudicated`(纯函数,零 I/O —— 与 P6 那把尺子同形,
 * 这样镜像测试能构造输入证明四条分支各有牙,而不是靠改真台账文件)。
 * 降级**只改两件事**:是否进取红计数(= 是否触发发信)、打印前缀。判据本身、行文本、
 * 到期日都不动 —— 改判据把它改成"只报数"就是造一条永久静音的通道,那是本仓明令禁止的方向。
 */
function applyAdjudications({ rows, entries = [], readError = null, now = Date.now() }) {
  const ledgerFindings = []
  const rotten = []
  if (readError) {
    ledgerFindings.push({
      id: 'P0·裁决台账',
      state: 'undetermined',
      detail: `${readError} ⇒ 本轮所有红一律照旧(不静默当空台账,也不静默降级)`,
    })
    return { rows, ledgerFindings, rotten }
  }
  const byAnchor = new Map()
  for (const e of entries) {
    const anchor = String(e?.anchor ?? '').trim()
    if (!anchor) {
      ledgerFindings.push({ id: 'P0·裁决条目', state: 'finding', detail: '有一条裁决没有 anchor ⇒ 无法定位它裁的是哪一格,按未生效处理' })
      continue
    }
    byAnchor.set(anchor, e)
  }
  const next = rows.map((r) => {
    const e = byAnchor.get(r.id)
    if (!e) return r
    const missing = ['reason', 'owner', 'reviewBy'].filter((k) => !String(e[k] ?? '').trim())
    if (missing.length) return { ...r, detail: `${r.detail} | ⚠️ 裁决条目不完整(缺 ${missing.join('/')})⇒ 不生效,站点照旧红` }
    // 到期判定按**当天 23:59:59 UTC 之后**才算过期(与 P6 那把尺子同口径),日期串本身做形状校验。
    const until = Date.parse(`${String(e.reviewBy).trim()}T23:59:59Z`)
    if (!Number.isFinite(until)) return { ...r, detail: `${r.detail} | ⚠️ reviewBy 不是 YYYY-MM-DD(等于没有死亡机制)⇒ 不生效` }
    if (now > until) return { ...r, detail: `${r.detail} | ❗ 裁决已到期(${e.reviewBy})未复裁 ⇒ 回到红队,出路只有续期或真修` }
    if (r.state !== 'finding') return r
    return { ...r, state: 'adjudicated', detail: `⏸ 已裁(owner:${e.owner};到期 ${e.reviewBy}):${String(e.reason).split(/\s+/)[0]}… | 原判据:${r.detail}` }
  })
  for (const [anchor] of byAnchor) {
    if (!next.some((r) => r.id === anchor)) rotten.push({ anchor, why: '被审行里找不到这个 id ⇒ 台账腐烂,报名不判红(判红就是一台与任何现场都无关的恒红)' })
  }
  return { rows: next, ledgerFindings, rotten }
}

/**
 * 心跳件的形状(纯函数,自检与镜像测试都判这一份,§22c)。
 * `mode` 记录**是哪一档留的痕**(`json` = 唯一调度器 `auditOpsPatrol` 那一档),
 * `undetermined` 存原因原文而不是只存计数 —— 盲区说不出为什么瞎,下一轮就还是同一条盲区(§0.3)。
 * 有界:最多 40 条、单条 detail 截 300 字符(这一格每 15 分钟被量一次,不设界等于往盘上堆无限账)。
 */
function heartbeatRecord({ at, counts, rc, json = false, findings = [], undetermined = [] } = {}) {
  const clip = (rows) =>
    (Array.isArray(rows) ? rows : [])
      .slice(0, 40)
      .map((x) => ({ id: x.id, detail: String(x.detail || '').slice(0, 300) }))
  return { at, counts, rc, mode: json ? 'json' : 'human', findings: clip(findings), undetermined: clip(undetermined) }
}

async function main(argv) {
  const apply = argv.includes('--apply')
  const strict = argv.includes('--strict')
  const json = argv.includes('--json')
  if (argv.includes('--self-test')) return selfTest()
  const r = await patrol({ apply, strict })
  if (json) {
    console.info(JSON.stringify(r, null, 2))
  } else {
    for (const x of r.findings) console.log(`❌ ${x.id} ${x.detail}`)
    for (const x of r.undetermined) console.log(`⚠️ 未判定 ${x.id} ${x.detail}`)
    for (const x of r.adjudicated) console.log(`⏸ ${x.id} ${x.detail}`)
    for (const x of r.ok) console.log(`✓ ${x.id} ${x.detail}`)
    for (const x of r.rotten) console.log(`♻ 台账腐烂:${x.anchor} —— ${x.why}`)
    // 已裁与腐烂都进这一行:降级只改"是否计入红/是否触发发信",把它藏进计数里就等于
    // 又造出一条"没人看守的安静档"(AGENTS:抑制必须有终态、理由必须可见)。
    console.log(
      `—— 巡检完 ${r.at} | 红 ${r.counts.findings} / 未判定 ${r.counts.undetermined} / 绿 ${r.counts.ok} / 已裁 ${r.counts.adjudicated}${r.counts.rotten ? ` / 台账腐烂 ${r.counts.rotten}` : ''}${apply ? ' | 已 --apply' : ''}`,
    )
    if (!r.findings.length && r.counts.undetermined) console.log('   (没有红不等于健康:上面那些"未判定"是本脚本没看见的格子)')
    if (r.counts.adjudicated) console.log('   (已裁 ≠ 已修:那一格仍在原地被量着,只是机主已裁"不代为处置";到期日之后自动回红)')
  }
  // 心跳**两档都写**(2026-10-16 改,原先 `if (!json)` 让班次那一档永远不写)。
  // 立因:唯一调度器 `auditOpsPatrol()` 用的正是 `--json --apply`,而守卫只让人工那一档留痕 ⇒
  // "守护最近一次量过是什么时候、它当时瞎了哪几格"在盘上根本没有凭据,盲区当场抓不住、事后也补不回来。
  // 现在把红档与**未判定的原因原文**一起落盘(有界:每条截 300 字符、最多 40 条),
  // 下一轮班次跑完就能直接读出瞎在哪。
  try {
    mkdirSync(join(REPO, '.ihui-agent', 'state'), { recursive: true })
    writeFileSync(join(REPO, '.ihui-agent/state/ops-patrol-last.json'), JSON.stringify(heartbeatRecord({ at: r.at, counts: r.counts, rc: r.rc, json, findings: r.findings, undetermined: r.undetermined })), 'utf8')
  } catch {
    /* 心跳自记失败不改判定:它只影响下一轮看没看到这一轮 */
  }
  return r.rc
}

/**
 * 自检全部走**构造面**与纯函数,零副作用、不派生任何外部进程:
 * 每条判据都配"它应当红"与"它应当绿"两个输入 —— 只留一条,尺子就可能只是把实现复读一遍。
 */
/**
 * P8 投递失败标记的四态成对夹具(2026-10-01 立)。每条都配"应红"与"应绿"两面,
 * 再加一条**稳定性**面:同一枚标记连判两次,结论串必须逐字相同 ——
 * 守护按"身份 + 内容指纹"去重,文案每轮变动就等于每轮生成一封新信(重复告警即缺陷)。
 */
function undeliveredMarkerFixture() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'ops-p8-'))
  try {
    const repo = join(base, 'repo')
    const wb = join(repo, '.ihui-agent', 'state')
    mkdirSync(wb, { recursive: true })
    const marker = join(wb, 'pg-backup-alert-UNDELIVERED.json')
    const at = '2026-10-01 09:08:29 +08:00'
    writeFileSync(
      marker,
      JSON.stringify({ producer: 'deploy/win/ihui-pg-backup.ps1', alertId: 'pg-backup-failure', title: '数据库备份失败', reason: '品牌与降级两条通道均未送达', at }),
      'utf8',
    )
    const red = checkUndeliveredAlertMarkers({ repoRoot: repo })
    if (red.state !== 'finding') return { ok: false, why: '有标记却没判红' }
    if (!red.detail.includes('pg-backup-failure') || !red.detail.includes(at)) return { ok: false, why: '红档没点名身份或未送达时刻' }
    const again = checkUndeliveredAlertMarkers({ repoRoot: repo })
    if (again.detail !== red.detail) return { ok: false, why: '同一枚标记两次结论不同形 ⇒ 会逐轮生成新告警' }
    rmSync(marker, { force: true })
    const green = checkUndeliveredAlertMarkers({ repoRoot: repo })
    // 没有标记这一面**不得**被写成"通道可用"—— 那正是本票要防的把没判写成判过了
    if (green.state !== 'ok' || !green.detail.includes('不证明邮件通道可用')) return { ok: false, why: '空档措辞放弃了能力边界' }
    writeFileSync(marker, '{不是 JSON', 'utf8')
    const broken = checkUndeliveredAlertMarkers({ repoRoot: repo })
    if (broken.state !== 'undetermined' || !broken.detail.includes('pg-backup-alert-UNDELIVERED.json')) return { ok: false, why: '坏 JSON 未落未判定或未点名文件' }
    writeFileSync(marker, '\uFEFF' + JSON.stringify({ producer: 'deploy/win/ihui-pg-backup.ps1', alertId: 'pg-backup-failure', title: '数据库备份失败', reason: '双通道未送达', at }), 'utf8')
    const bom = checkUndeliveredAlertMarkers({ repoRoot: repo })
    if (bom.state !== 'finding' || bom.detail.includes('解析不出')) return { ok: false, why: '带 BOM 的正常标记被误判成坏 JSON(2026-12-25 实测刷屏根因)' }
    rmSync(marker, { force: true })
    const absent = checkUndeliveredAlertMarkers({ repoRoot: join(base, 'no-such-repo') })
    if (absent.state !== 'undetermined') return { ok: false, why: '目录取不到应判未判定' }
    return { ok: true, why: '' }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

/**
 * P9 通道活性夹具(2026-10-01)。全部走**注入的 runner**,自检零网络 —— 真握手只由巡检轮
 * 自己去做,自检要证的是"三种结论各归各位、取不到时不冒绿、结论串逐轮不漂移"。
 * 四对成对:可用→绿 / 认证失败→红 / 双未配置→未判定 / 输出解不出→未判定,
 * 外加"未到窗口时复述上次结论"与"未到窗口而没有上次结论 ⇒ 未判定(不得读成已验过)"。
 */
async function mailProbeFixture() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'ops-p9-'))
  const now = Date.parse('2026-10-01T12:00:00.000Z')
  try {
  const mk = async (stdout, status = 0) => {
    const repo = join(base, 'repo')
    // 探针入口必须在位才会真派生:造两份空文件占位(runner 已注入,内容无人读)
    mkdirSync(join(repo, 'apps', 'api', 'node_modules', 'tsx', 'dist'), { recursive: true })
    mkdirSync(join(repo, 'apps', 'api', 'scripts'), { recursive: true })
    writeFileSync(join(repo, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs'), '', 'utf8')
    writeFileSync(join(repo, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts'), '', 'utf8')
    const row = await checkMailChannelLiveness({
      now,
      repoRoot: repo,
      tickFile: join(base, `tick-${Math.random().toString(36).slice(2)}`),
      lastFile: join(base, `last-${Math.random().toString(36).slice(2)}`),
      runner: () => ({ status, stdout, stderr: '' }),
    })
    return row
  }
  const okRow = await mk('[probe] smtp=ok 握手与认证通过(smtp.qq.com:587)\n[probe] resend=undetermined 无零投递出口\n[probe] 结论:至少一条通道确证可用;零投递,未占用收件人', 0)
  if (okRow.state !== 'ok' || !okRow.detail.includes('smtp=ok')) return { ok: false, why: '可用档没判绿或未复述握手结论' }
  const failRow = await mk('[probe] smtp=fail 535 Login fail\n[probe] resend=undetermined x\n[probe] 结论:有通道确证不可用', 1)
  if (failRow.state !== 'finding' || !failRow.detail.includes('smtp=fail')) return { ok: false, why: '认证失败档没判红或未点名' }
  const unRow = await mk('[probe] smtp=unconfigured 缺 SMTP_HOST\n[probe] resend=unconfigured 缺 RESEND_API_KEY\n[probe] 结论:无法判定', 2)
  if (unRow.state !== 'undetermined' || !unRow.detail.includes('不得读成')) return { ok: false, why: '双未配置档被并成了红或绿(三态并桶)' }
  const junkRow = await mk('node: internal error', 2)
  if (junkRow.state !== 'undetermined') return { ok: false, why: '输出解不出却给出了确定结论' }
  // 未到窗口 + 有上次结论 ⇒ 复述,不得再派生
  const repo = join(base, 'repo2')
  mkdirSync(join(repo, '.ihui-agent', 'state'), { recursive: true })
  const tick = join(base, 'tick2')
  const last = join(base, 'last2')
  writeFileSync(tick, String(now - 3600_000), 'utf8')
  writeFileSync(last, JSON.stringify({ atMs: now - 3600_000, probe: { rc: 1, channels: { smtp: { verdict: 'fail', why: 'x' } }, verdict: 'y' } }), 'utf8')
  let spawned = 0
  const cached = await checkMailChannelLiveness({ now, repoRoot: repo, tickFile: tick, lastFile: last, runner: () => { spawned += 1; return { status: 0, stdout: '', stderr: '' } } })
  if (spawned !== 0) return { ok: false, why: '未到窗口仍派生了探针(节流失效)' }
  if (cached.state !== 'finding' || !cached.detail.includes('上次探测')) return { ok: false, why: '未到窗口没复述上次结论' }
  // 措辞稳定性(守护的发信指纹吃整条 detail ⇒ 逐轮变动的数字 = 每轮一封新信)。
  // 两条都要:**形状锁**盯"距今/已挂 N 分钟"这类字样(它抓得住用 Date.now() 现拼的漂移,
  // 那种漂移两次同墙钟调用是等值的,只比对会被绕过 —— 本条断言的第一版就是这样无牙的,
  // 由变异自证 p9-drift / p10-drift 各 0 条红当场暴露);**等值锁**盯"随注入的 now 变化"。
  if (/距今|已挂\s*\d+\s*分钟/.test(cached.detail))
    return { ok: false, why: `结论串里还有逐轮变动的量 ⇒ 每轮一封新告警:${cached.detail}` }
  const later = await checkMailChannelLiveness({ now: now + 10 * 60_000, repoRoot: repo, tickFile: tick, lastFile: last, runner: () => { spawned += 1; return { status: 0, stdout: '', stderr: '' } } })
  if (later.detail !== cached.detail)
    return { ok: false, why: `结论串随读数时刻漂移 ⇒ 每轮生成一封新告警\n  A:${cached.detail}\n  B:${later.detail}` }
  // 节流单位:24 小时**不是** 24 分钟。写成 hours*60000 时差一秒到班次的这一臂会被判成
  // "未到窗口"(变异自证:把 mailProbeDue 的 *3600_000 改成 *60000,本条即红)。
  if (mailProbeDue(now + 86399999, now) !== false) return { ok: false, why: '差一秒到班次却被判该重探 ⇒ 节流单位不对' }
  if (mailProbeDue(now + 86400001, now) !== true) return { ok: false, why: '满 24 小时仍不重探' }
  // tick 取不到 ⇒ 一律视为"该跑了"(首次/被清理都得能自愈,否则永远不探)
  if (mailProbeDue(now, NaN) !== true) return { ok: false, why: '取不到 tick 被读成"未到窗口"' }
  rmSync(last, { force: true })
  const noCache = await checkMailChannelLiveness({ now, repoRoot: repo, tickFile: tick, lastFile: last, runner: () => ({ status: 0, stdout: '', stderr: '' }) })
  if (noCache.state !== 'undetermined') return { ok: false, why: '未到窗口而无上次结论被读成"已验过"' }
  // 稳定性:同一份 last 连判两次必须逐字同形(否则每轮生成一封新告警)
  const again = await checkMailChannelLiveness({ now: now + 1000, repoRoot: repo, tickFile: tick, lastFile: join(base, 'last-missing'), runner: () => ({ status: 0, stdout: '', stderr: '' }) })
  if (again.state !== 'undetermined' || !again.detail.includes('取不到')) return { ok: false, why: '结论文件缺失档未点名原因' }

  // ── 零投递加载探针(2026-10-19 立;当晚 19:29→21:32 邮件通道静默死了两小时,而 SMTP 探针
  //    要么还在复述缓存结论、要么把"模块崩"读成未判定 —— 没有告警要寄的时段,通道坏了量不到)──
  const repo3 = join(base, 'repo3')
  mkdirSync(join(repo3, 'apps/api/scripts'), { recursive: true })
  mkdirSync(join(repo3, 'apps/api/node_modules/tsx/dist'), { recursive: true })
  writeFileSync(join(repo3, 'apps/api/scripts/notify-deploy-failure.ts'), 'export {}\n', 'utf8')
  writeFileSync(join(repo3, 'apps/api/node_modules/tsx/dist/cli.mjs'), '', 'utf8')
  const t3 = join(base, 'tick3')
  const l3 = join(base, 'last3')
  writeFileSync(t3, String(now), 'utf8') // 未到班次 ⇒ 只有加载探针会跑,正好证明"每轮都探"这一格
  writeFileSync(l3, JSON.stringify({ atMs: now, probe: { rc: 0, channels: { smtp: { verdict: 'ok', why: 'x' } }, verdict: 'ok' } }), 'utf8')
  const CRASH =
    "node:internal/modules/esm/resolve:272\nError [ERR_MODULE_NOT_FOUND]: Cannot find module 'D:\\\\IHUI-AI\\\\packages\\\\types\\\\dist\\\\ai-world.js' imported from D:\\\\IHUI-AI\\\\packages\\\\types\\\\dist\\\\index.js\n"
  let smtpSpawned = 0
  const dead = await checkMailChannelLiveness({
    now: now + 1000,
    repoRoot: repo3,
    tickFile: t3,
    lastFile: l3,
    loadRunner: () => ({ status: 1, stdout: '', stderr: CRASH }),
    runner: () => {
      smtpSpawned += 1
      return { status: 0, stdout: '{"rc":0}', stderr: '' }
    },
  })
  if (dead.state !== 'finding') return { ok: false, why: `出口崩了却被读成没判:${dead.state} / ${dead.detail}` }
  if (!dead.detail.includes('ai-world.js')) return { ok: false, why: `判红必须点名缺的是哪个模块:${dead.detail}` }
  if (smtpSpawned !== 0) return { ok: false, why: '加载探针已判坏还去派 SMTP 探针(白派一次,且会把红顶成绿)' }
  // 阳性对照 A:同样 rc≠0 但**不是**缺模块形态 ⇒ 必须回到未判定,不许冒红(§0.3 两个方向都要钉)
  const other = await checkMailChannelLiveness({
    now: now + 2000,
    repoRoot: repo3,
    tickFile: t3,
    lastFile: l3,
    loadRunner: () => ({ status: 1, stdout: '', stderr: 'Error: 某个与模块解析无关的失败' }),
    runner: () => {
      smtpSpawned += 1
      return { status: 0, stdout: '{"rc":0}', stderr: '' }
    },
  })
  if (other.state !== 'undetermined' || !other.detail.includes('不是缺模块形态'))
    return { ok: false, why: `非缺模块的崩溃被读成通道坏了(方向错):${other.state} / ${other.detail}` }
  // 阳性对照 B:加载成功 ⇒ 一律照旧走原探针口径(新格不得把既有结论洗成红或洗成绿)
  const alive = await checkMailChannelLiveness({
    now: now + 3000,
    repoRoot: repo3,
    tickFile: t3,
    lastFile: l3,
    loadRunner: () => ({ status: 0, stdout: 'usage: notify-deploy-failure', stderr: '' }),
    runner: () => ({ status: 0, stdout: '{"rc":1,"channels":{"smtp":{"verdict":"fail","why":"auth"}},"verdict":"y"}', stderr: '' }),
  })
  if (alive.state === 'finding' && alive.detail.includes('根本起不来'))
    return { ok: false, why: '加载探针过了却仍判"起不来"' }
  return { ok: true, why: '' }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

/**
 * P10 未送达欠账夹具:同一份台账,只换"delivered 键有没有 / 是否超过宽限期",
 * 结论必须逐档翻 —— 四态各有正反例,并含"解析不出不得被没有欠账的措辞洗成通过"。
 */
function undeliveredDebtFixture() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'ops-p10-'))
  const now = Date.parse('2026-10-01T12:00:00.000Z')
  const repo = join(base, 'repo')
  try {
  const wb = join(repo, '.ihui-agent', 'state')
  mkdirSync(wb, { recursive: true })
  const st = join(wb, 'git-guardian-notify-state.json')
  const write = (obj) => writeFileSync(st, JSON.stringify(obj), 'utf8')
  write({ 备份失败: { fp: 'a'.repeat(40), ts: now - 6 * 3600_000, delivered: false }, 已送达的: { fp: 'b'.repeat(40), ts: now - 6 * 3600_000, delivered: true } })
  const red = checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now })
  if (red.state !== 'finding' || !red.detail.includes('备份失败')) return { ok: false, why: '挂账未判红或未点名身份' }
  if (red.detail.includes('已送达的')) return { ok: false, why: '把已送达的条目也算进欠账' }
  // 形状锁(不是等值锁):点名串里**不许出现任何随读数时刻变化的量**。
  // 等值比较对"同一时刻调两次"天然同串,抓不住这类漂移 —— 本条断言的第一版就是这样无牙的,
  // 由变异自证(把 `已挂 N 分钟` 放回点名串)当场 0 条红暴露。守护的发信指纹吃整条 detail,
  // 逐轮变动的数字 = 同一件故障每轮一封新信(AGENTS §5e;重复告警本身就是缺陷)。
  if (/已挂\s*\d+\s*分钟|距今/.test(red.detail))
    return { ok: false, why: `红档点名串含逐轮变动的量:${red.detail}` }
  const again = checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now })
  if (again.detail !== red.detail) return { ok: false, why: '同一本台账两次结论不同形 ⇒ 逐轮新告警' }
  write({ 备份失败: { fp: 'a'.repeat(40), ts: now - 5 * 60_000, delivered: false } })
  if (checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now }).state !== 'ok') return { ok: false, why: '宽限期内的重发窗口被判成欠账' }
  write({ 旧形态条目: { fp: 'c'.repeat(40), ts: now - 9 * 3600_000 } })
  const legacy = checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now })
  if (legacy.state !== 'ok' || !legacy.detail.includes('旧形态条目 1 条')) return { ok: false, why: '无 delivered 键的存量被当成红(上线即恒红型)' }
  write({ 备份失败: { fp: 'a'.repeat(40), ts: now - 6 * 3600_000, delivered: true } })
  if (checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now }).state !== 'ok') return { ok: false, why: '已清偿的账没回到绿' }
  writeFileSync(st, '{坏了', 'utf8')
  const broken = checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now })
  if (broken.state !== 'undetermined' || !broken.detail.includes('git-guardian-notify-state.json')) return { ok: false, why: '坏台账未落未判定或未点名文件' }
  rmSync(st, { force: true })
  const none = checkUndeliveredAlertDebt({ repoRoot: join(base, 'nope'), now })
  if (none.state !== 'undetermined') return { ok: false, why: '目录取不到应判未判定' }
  // ── 逐条裁决:这条队列的死亡机制(没有它,一条永远修不动的红会把整维读成噪声)──────
  const FP_A = 'a'.repeat(40)
  write({ 备份失败: { fp: FP_A, ts: now - 6 * 3600_000, delivered: false } })
  const ackGood = {
    alert: '备份失败',
    fp: FP_A,
    atTs: new Date(now - 6 * 3600_000).toISOString(),
    reason: '机主已人工确认这条故障当时不影响数据,无需补发',
    owner: '机主',
    reviewBy: '2099-01-01',
  }
  const ackedRow = checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now, acks: [ackGood] })
  if (ackedRow.state !== 'ok' || !ackedRow.detail.includes('已逐条裁过 1 条'))
    return { ok: false, why: `有效裁决没免掉欠账:${ackedRow.detail}` }
  if (ackedRow.detail.includes('从未到人')) return { ok: false, why: '已裁条目仍按"从未到人"判红' }
  if (checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now, acks: [{ ...ackGood, fp: 'b'.repeat(40) }] }).state !== 'finding')
    return { ok: false, why: '指纹不匹配的裁决把欠账免了(= 一条静音挡掉未来所有同类)' }
  // 时刻档:同名同指纹的**另一笔**未送达必须照旧红。缺这一档,"上次我裁过"就自动免掉下一次复发
  // (同一件故障复发时 detail 只有绝对时刻 ⇒ 指纹常常就是同一个,单靠 fp 分不开两次)。
  if (
    checkUndeliveredAlertDebt({
      channelOkAtMs: 0,
      repoRoot: repo,
      now,
      acks: [{ ...ackGood, atTs: new Date(now - 30 * 24 * 3600_000).toISOString() }],
    }).state !== 'finding'
  )
    return { ok: false, why: '时刻不符的裁决免掉了这一笔 ⇒ 一次裁决变成一个告警名的永久静音' }
  if (checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now, acks: [{ ...ackGood, atTs: undefined }] }).state !== 'finding')
    return { ok: false, why: '不带 atTs 的裁决仍生效(五件套退化成四件套 = 复发无声)' }
  if (checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now, acks: [{ ...ackGood, owner: '  ' }] }).state !== 'finding')
    return { ok: false, why: '缺 owner 的四件套不全也生效了' }
  if (checkUndeliveredAlertDebt({ channelOkAtMs: 0, repoRoot: repo, now, acks: [{ ...ackGood, reviewBy: '2020-01-01' }] }).state !== 'finding')
    return { ok: false, why: '已到期的裁决仍在免账 —— 抑制必须有终态' }
  const unmatched = checkUndeliveredAlertDebt({
    channelOkAtMs: 0,
    repoRoot: repo,
    now,
    acks: [ackGood, { ...ackGood, alert: '一件早被真投递清偿了的事', fp: 'c'.repeat(40) }],
  })
  if (unmatched.state !== 'ok' || !unmatched.detail.includes('本轮找不到对应欠账'))
    return { ok: false, why: '失效裁决未被点名(清单悄悄胖起来 = 替人做出"已想过"的判断)' }
  // ── 清偿三分支(2026-11-04 立):"条件已恢复"是清偿的**前提**,通道可用是**必要条件** ──────
  // 三档必须成对:只测"能清偿"那一臂,等于让另外两臂(通道坏 / 条件仍红)失去护栏。
  const settleFile = join(wb, 'undelivered-debt-settlements.json')
  const T0 = now - 6 * 3600_000
  const FP_D = 'd'.repeat(40)
  write({ 备份失败: { fp: FP_D, ts: T0, delivered: false } })
  const condGreen = { 备份失败: { state: 'green', basis: '测试:判据已转绿 @ 2026-10-01T11:00:00Z' } }
  const condRed = { 备份失败: { state: 'red', basis: '测试:判据仍红' } }
  // ③ 条件仍未恢复 ⇒ 原样保留(既不清偿,也不许把 delivered:false 洗掉)
  const cRed = checkUndeliveredAlertDebt({ repoRoot: repo, now, apply: true, conditions: condRed, channelProvenOkAtMs: now })
  if (cRed.state !== 'finding' || !cRed.detail.includes('备份失败'))
    return { ok: false, why: `条件仍红的欠账被放过:${cRed.detail}` }
  if (existsSync(settleFile)) return { ok: false, why: '条件仍红却写了注销记录' }
  // ② 条件已恢复 + 通道坏 ⇒ 保留 delivered:false 并记"通道阻塞",P10 仍红
  const cBlocked = checkUndeliveredAlertDebt({ repoRoot: repo, now, apply: true, conditions: condGreen, channelProvenOkAtMs: 0 })
  if (cBlocked.state !== 'finding') return { ok: false, why: '通道坏时未送达欠账被静默放过' }
  if (!cBlocked.detail.includes('通道阻塞')) return { ok: false, why: '通道坏未点名"通道阻塞"' }
  if (existsSync(settleFile)) return { ok: false, why: '通道坏也写了注销记录(把通道坏当已送达)' }
  // ① 条件已恢复 + 通道 ok ⇒ 清偿且 P10 转绿;生产者台账的 delivered:false 必须一字不改
  const cOk = checkUndeliveredAlertDebt({ repoRoot: repo, now, apply: true, conditions: condGreen, channelProvenOkAtMs: now })
  if (cOk.state !== 'ok' || !cOk.detail.includes('已注销 1 条'))
    return { ok: false, why: `条件恢复+通道可用仍未清偿/未转绿:${cOk.detail}` }
  const ledgerAfter = JSON.parse(readFileSync(st, 'utf8'))
  if (ledgerAfter.备份失败?.delivered !== false)
    return { ok: false, why: '清偿时改写了生产者台账 —— "曾未送达"的痕迹被删除' }
  const settleRows = JSON.parse(readFileSync(settleFile, 'utf8'))?.entries ?? []
  if (settleRows.length !== 1) return { ok: false, why: '注销记录条数不是 1' }
  if (settleRows[0]?.by !== 'ops-patrol:P10' || !String(settleRows[0]?.basis || '').includes('判据已转绿'))
    return { ok: false, why: '注销审计行缺"谁 / 依据哪条判据转绿"' }
  if (!Number.isFinite(settleRows[0]?.debtTsMs) || settleRows[0]?.original?.delivered !== false)
    return { ok: false, why: '注销审计行缺欠账原时刻或原件快照' }
  // 幂等:同一笔复跑不得再写一条(每轮一封新信的老毛病)
  const cAgain = checkUndeliveredAlertDebt({ repoRoot: repo, now: now + 60_000, apply: true, conditions: condGreen, channelProvenOkAtMs: now + 60_000 })
  if (cAgain.state !== 'ok') return { ok: false, why: `已注销的账下一轮又回红:${cAgain.detail}` }
  if ((JSON.parse(readFileSync(settleFile, 'utf8'))?.entries ?? []).length !== 1)
    return { ok: false, why: '同一笔欠账重复写注销记录' }
  return { ok: true, why: '' }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

/**
 * P5「数据库备份产出」改为逐库、只认本链产物的成对夹具(2026-10-01)。
 * 立因现场:目录里同时有本链 35h 前的档与**旁生产者**1h 前的档 —— 旧判据(目录最新文件)
 * 会判绿,新判据必须判红并且**说出为什么没用那个更新的文件**。这里两臂都跑,
 * 旧规则那一臂用同目录现算一次,证明"不是巧合红,而是规则换了才有牙"。
 */
function backupPerDbFixture() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'ops-p5-dump-'))
  try {
    const pg = join(base, 'backups', 'pg')
    mkdirSync(pg, { recursive: true })
    const now = Date.now()
    const touch = (name, ageHours) => {
      const p = join(pg, name)
      writeFileSync(p, 'x', 'utf8')
      const ts = new Date(now - ageHours * 3600 * 1000)
      utimesSync(p, ts, ts)
    }
    touch('ihui_dev_20260930_030001.dump', 35) // 本链,已越 26h
    touch('keycloak_20261001_150000.dump', 1) // 本链,新鲜
    touch('ihui-dev-20261001-143000.dump', 0.5) // 旁生产者(短横线命名),最新
    const dbs = ['ihui_dev', 'keycloak']
    const rows = heartbeatRows({ now, devEnv: base, databases: dbs })
    const row = rows.find((r) => r.label.startsWith('数据库备份产出'))
    if (!row) return { ok: false, why: '没有产出备份那一行' }
    if (row.state !== 'finding') return { ok: false, why: `本链最坏库 35h 却判成 ${row.state}` }
    if (!row.label.endsWith('ihui_dev')) return { ok: false, why: `出头的是 ${row.label},应为最坏库 ihui_dev(一库齐备不得替另一库作证)` }
    if (!String(row.note).includes('旁族文件')) return { ok: false, why: '没有点名旁族文件未当证据' }
    // 阳性对照:旧规则(目录里最新 .dump)在同一份夹具上会判绿 ⇒ 证明新规则确实咬住了那一型
    const oldNewest = newestMatching(pg, /\.dump$/)
    const oldAgeMin = Math.round((now - oldNewest.mtimeMs) / 60000)
    if (!(oldNewest.name === 'ihui-dev-20261001-143000.dump' && oldAgeMin < LIMITS.pgDumpMaxAgeHours * 60)) {
      return { ok: false, why: '对照面失效:旧规则这次并没有被蒙住,本夹具无牙' }
    }
    // 两库都新鲜 ⇒ 必须绿(反向对照:新判据不是"逢旁族即红"也不是恒红)
    touch('ihui_dev_20261001_152000.dump', 0.2)
    const ok2 = heartbeatRows({ now, devEnv: base, databases: dbs }).find((r) => r.label.startsWith('数据库备份产出'))
    if (ok2.state !== 'ok') return { ok: false, why: `两库都新鲜时应判绿,实际 ${ok2.state}` }
    // 某库完全没有本链产物 ⇒ 缺账必须 finding,不得落 undetermined 蒙过去
    const pg2 = join(base, 'empty', 'backups', 'pg')
    mkdirSync(pg2, { recursive: true })
    touch2(join(pg2, 'ihui_dev_20261001_152000.dump'), now - 60000)
    const missing = heartbeatRows({ now, devEnv: join(base, 'empty'), databases: ['ihui_dev', 'keycloak'] }).find((r) => r.label.startsWith('数据库备份产出'))
    if (missing.state !== 'finding' || !String(missing.detail).includes('keycloak')) return { ok: false, why: '缺账库没判红或没点名' }
    // 清单解析不出 ⇒ 未判定并写原因(不得读成"备份齐备")
    const unparsed = heartbeatRows({ now, devEnv: base, databases: { parsed: false, reason: '夹具注入' } }).find((r) => r.label.startsWith('数据库备份产出'))
    if (unparsed.state !== 'undetermined' || !String(unparsed.detail).includes('夹具注入')) return { ok: false, why: '清单解析不出没落未判定' }
    return { ok: true, why: '' }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

function touch2(p, ms) {
  writeFileSync(p, 'x', 'utf8')
  const ts = new Date(ms)
  utimesSync(p, ts, ts)
}

/**
 * 真造一个重解析点来证明"不跟随":目标目录里放一个 1000 B 的文件,链接目录里除链接外再放一个
 * 10 B 的文件 —— 若跟随了链接,字节数会 ≥1010;不跟随则恰为 10。
 * 这条必须有**反向对照**(直接量目标目录要能读到 1000),否则"恒 0"会被读成"不跟随"。
 * 夹具落在 §26 规定的 scratch 根,不用 os.tmpdir()。
 */
function junctionNotFollowed() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'ops-patrol-'))
  try {
    const target = join(base, 'target')
    const holder = join(base, 'holder')
    mkdirSync(target, { recursive: true })
    mkdirSync(holder, { recursive: true })
    writeFileSync(join(target, 'big.bin'), Buffer.alloc(1000, 1))
    writeFileSync(join(holder, 'small.bin'), Buffer.alloc(10, 2))
    const link = join(holder, 'link')
    symlinkSync(target, link, 'junction')
    const viaLink = measureDir(holder)
    const direct = measureDir(target)
    return !!viaLink && viaLink.bytes === 10 && !!direct && direct.bytes >= 1000
  } catch {
    return false
  } finally {
    // §26:递归删除前先断链 —— 让 rmSync 没有"顺着 junction 穿透到真实目标"的机会。
    try {
      const l = join(base, 'holder', 'link')
      if (existsSync(l) && lstatSync(l).isSymbolicLink()) rmSync(l)
    } catch {
      /* 断链失败下面整目录删也会带走它 */
    }
    try {
      rmSync(base, { recursive: true, force: true, filter: (p) => !/link$/.test(p) || !lstatSync(p).isSymbolicLink() })
    } catch {
      /* 清理失败不改判定 */
    }
  }
}

/** P5b 的三态成对:红/绿/未判定各喂一份构造日志(只测其中一态等于没测)。 */
function p5bThreeStates() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'p5b-'))
  try {
    const bad = join(base, 'bad.log')
    const good = join(base, 'good.log')
    const busy = join(base, 'busy.log')
    writeFileSync(bad, '[09:08:34] FAIL  git merge --ff-only 本轮远端 tip 分叉需人工收敛\n———— 部署轮询结束(exit=1) ————\n', 'utf8')
    writeFileSync(good, '———— 部署轮询结束(exit=0) ————\n', 'utf8')
    writeFileSync(busy, '[09:14:56] 构建尝试 1/4 -> .next-staging\n', 'utf8')
    const a = checkDeployLoopOutcome({ logFile: bad })
    const b = checkDeployLoopOutcome({ logFile: good })
    const c = checkDeployLoopOutcome({ logFile: busy })
    return a.state === 'finding' && a.detail.includes('分叉') && b.state === 'ok' && c.state === 'undetermined'
  } catch {
    return false
  } finally {
    try {
      rmSync(base, { recursive: true, force: true })
    } catch {
      /* 清理失败不改判定 */
    }
  }
}

/**
 * P6 的端到端夹具(只走构造文件 + 注入的 probe,**不真连 Prometheus**):
 * A 臂 = 接口不可达 ⇒ 整条 P6 必须落"未判定"且**一条红都不产**(机器态判红 = 恒红门,§12e);
 * B 臂 = 同一份构造规则 + 同一份指标名 + 带未到期台账 ⇒ deferred,不判红。
 * 两臂各写一份临时规则文件/台账落在 §26 规定的 scratch 根,跑完即删(零副作用)。
 */
async function p6EndToEnd() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'p6-'))
  try {
    const alertsFile = join(base, 'alerts.yml')
    const ledgerFile = join(base, 'ledger.json')
    const yaml = ['groups:', '  - name: t', '    rules:', '      - alert: GhostRule', '        expr: ghost_metric_total > 0', '        for: 5m'].join('\n')
    writeFileSync(alertsFile, yaml, 'utf8')
    writeFileSync(
      ledgerFile,
      JSON.stringify(
        { rules: [{ anchor: 'GhostRule', reason: '预留待指标出现', owner: 'LLM 指标面持有人', reviewBy: '2026-10-29' }] },
        null,
        2,
      ),
      'utf8',
    )
    const a = await checkInertAlertRules({
      alertsFile,
      ledgerFile,
      now: Date.parse('2026-10-01T00:00:00Z'),
      probe: async () => ({ err: '模拟:接口不可达' }),
    })
    const b = await checkInertAlertRules({
      alertsFile,
      ledgerFile,
      now: Date.parse('2026-10-01T00:00:00Z'),
      probe: async () => ({ names: new Set(['up', 'process_start_time_seconds']) }),
    })
    const aOk = a.counts.red === 0 && a.rows.length === 1 && a.rows[0].state === 'undetermined'
    const bOk = b.counts.red === 0 && b.counts.deferred === 1 && b.rows.every((r) => r.state !== 'finding')
    return aOk && bOk
  } catch {
    return false
  } finally {
    try {
      rmSync(base, { recursive: true, force: true })
    } catch {
      /* 清理失败不改判定 */
    }
  }
}

/**
 * P7 的五组构造面夹具(真小文件 + 真流式哈希,时间戳用 utimes 钉死 ⇒ 判定与真实时钟无关;
 * **绝不碰真备份目录、绝不起任何同步进程**):
 *  A 副本齐且同哈希 ⇒ 三行全绿;保留期外文件不参与覆盖要求
 *  B 副本缺一份 ⇒ 覆盖必红且点到文件名,其余行不重复计红
 *  C 两侧目录都取不到 ⇒ 三行全未判定、零红(机主明令:"没读到"两头都不许写)
 *  D 同名而内容不同 ⇒ 同哈希必红,且 detail 里不得出现任何一个字符的内容(只哈希+字节)
 *  E 副本目录在位但为空 ⇒ 只产出一条红(缺份由覆盖点名),新鲜度/同哈希落未判定不重复记账
 */
async function p7BackupFixture() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'p7-'))
  try {
    const DAY = 86400000
    const NOW = Date.parse('2026-09-29T00:00:00Z')
    const mk = (dir, name, content, ageMs) => {
      const d = join(base, dir)
      mkdirSync(d, { recursive: true })
      const p = join(d, name)
      writeFileSync(p, content, 'utf8')
      const t = (NOW - ageMs) / 1000
      utimesSync(p, t, t)
    }
    mk('A-src', 'a.dump', 'ALPHA-AAA', 2 * 3600000)
    mk('A-src', 'b.dump', 'BETA-BBB', 3 * 3600000)
    mk('A-src', 'old.dump', 'OLD-OLD-OLD', 10 * DAY)
    mk('A-rep', 'a.dump', 'ALPHA-AAA', 2 * 3600000)
    mk('A-rep', 'b.dump', 'BETA-BBB', 3 * 3600000)
    mk('B-src', 'a.dump', 'ALPHA-AAA', 2 * 3600000)
    mk('B-src', 'b.dump', 'BETA-BBB', 3 * 3600000)
    mk('B-rep', 'a.dump', 'ALPHA-AAA', 2 * 3600000)
    mk('D-src', 'a.dump', 'SECRET-ALPHA-DO-NOT-PRINT', 1 * 3600000)
    mk('D-rep', 'a.dump', 'SECRET-BETA-DO-NOT-PRINT', 1 * 3600000)
    mk('E-src', 'a.dump', 'E-AAA', 0)
    mkdirSync(join(base, 'E-rep'), { recursive: true })
    const run = (tag) =>
      checkBackupReplicaPresence({
        now: NOW,
        sourceDir: join(base, `${tag}-src`),
        replicaDir: join(base, `${tag}-rep`),
      })
    const A = await run('A')
    const B = await run('B')
    const C = await checkBackupReplicaPresence({ now: NOW, sourceDir: join(base, 'C-none-src'), replicaDir: join(base, 'C-none-rep') })
    const D = await run('D')
    const E = await run('E')
    const rowOf = (rows, id) => rows.find((r) => r.id === id) || {}
    const reds = (rows) => rows.filter((r) => r.state === 'finding').length
    return {
      aAllGreen: A.length === 3 && A.every((r) => r.state === 'ok') && reds(A) === 0,
      // 保留期外的 old.dump 没被复制,不得算缺项:覆盖行报的是"保留期内 2 份(全量 3 份)"
      aRetentionScoped: rowOf(A, 'P7·覆盖对账').detail?.includes('保留期内 2 份(全量 3 份)') === true,
      bMissingNamed: reds(B) === 1 && rowOf(B, 'P7·覆盖对账').state === 'finding' && rowOf(B, 'P7·覆盖对账').detail?.includes('b.dump') === true,
      bOthersNotRed: rowOf(B, 'P7·新鲜度对账').state === 'ok' && rowOf(B, 'P7·同哈希').state === 'ok',
      cAllUndetermined: C.length === 3 && C.every((r) => r.state === 'undetermined') && reds(C) === 0,
      dHashDiffRed: reds(D) === 1 && rowOf(D, 'P7·同哈希').state === 'finding' && rowOf(D, 'P7·同哈希').detail?.includes('sha256:') === true,
      dNoContentLeak: ![...D.map((r) => r.detail)].join('\n').includes('SECRET-') === true,
      // 配对取"同名且都在"里 mtime 最新的一对:这里两侧都只有 a.dump
      dPairNameShown: rowOf(D, 'P7·同哈希').detail?.includes('对 a.dump') === true,
      eSingleRedNoDouble: reds(E) === 1 && rowOf(E, 'P7·覆盖对账').state === 'finding' && rowOf(E, 'P7·新鲜度对账').state === 'undetermined' && rowOf(E, 'P7·同哈希').state === 'undetermined',
    }
  } finally {
    try {
      rmSync(base, { recursive: true, force: true })
    } catch {
      /* 清理失败不改判定 */
    }
  }
}

/**
 * P10 登记覆盖夹具(2026-11-04):五臂成对 —— 已登记 ⇒ 绿 / 新增未登记读数件 ⇒ 红 /
 * 读数件坏掉 ⇒ 登记失效红 / 读数件缺席 ⇒ 登记失效红 / 一个产出都没有 ⇒ 未判定。
 * 只用构造面(临时仓 + 临时读数件),不碰本机真实台账。
 */
function debtRegistryFixture() {
  const base = mkdtempSync(join(scratchRoot(), 'ops-p10-reg-'))
  const repo = join(base, 'repo')
  const wb = join(repo, '.ihui-agent', 'state')
  const pathOf = (kind) => join(wb, debtConditionFileName(kind))
  const good = () => ({
    overall: 'ok',
    dims: { task_registered: { verdict: 'ok' } },
    checkedAt: '2026-11-04T05:18:41.929Z',
  })
  const writeArtifact = (kind, obj) => writeFileSync(pathOf(kind), JSON.stringify(obj), 'utf8')
  try {
    mkdirSync(wb, { recursive: true })
    // ① 已登记 ⇒ 不红。清单必须可枚举:名字 / 路径 / 有没有登记 / 最近产出时间四件都在。
    writeArtifact('qoder', good())
    writeArtifact('workbuddy', good())
    const green = checkDebtConditionRegistry({ repoRoot: repo })
    if (green.state !== 'ok') return { ok: false, why: `已登记齐全却判 ${green.state}:${green.detail}` }
    for (const needle of ['qoder(', '.ihui-agent/state/qoder-sync-task-last.json', '已登记', '最近产出=']) {
      if (!green.detail.includes(needle)) return { ok: false, why: `清单缺「${needle}」:${green.detail}` }
    }
    // ② 新增一个未登记读数件 ⇒ 判红并点名(这就是"漏登记永远静默"被抓住的那一臂)。
    writeArtifact('thirdleg', good())
    const red = checkDebtConditionRegistry({ repoRoot: repo })
    if (red.state !== 'finding' || !red.detail.includes('thirdleg-sync-task-last.json') || !red.detail.includes('未登记'))
      return { ok: false, why: `未登记读数件没被抓:${red.state}:${red.detail}` }
    rmSync(pathOf('thirdleg'), { force: true })
    // ③ 已登记读数件坏掉 ⇒ 登记失效判红(登记还在,但救不出告警)。
    writeFileSync(pathOf('workbuddy'), '{坏了', 'utf8')
    const broken = checkDebtConditionRegistry({ repoRoot: repo })
    if (broken.state !== 'finding' || !broken.detail.includes('登记失效'))
      return { ok: false, why: `坏读数件未被判登记失效:${broken.detail}` }
    writeArtifact('workbuddy', good())
    // ④ 登记指向的读数件不在位 ⇒ 判红(有其它产出说明这台机在跑,缺席即失效)。
    rmSync(pathOf('qoder'), { force: true })
    const missing = checkDebtConditionRegistry({ repoRoot: repo })
    if (missing.state !== 'finding' || !missing.detail.includes('不在位'))
      return { ok: false, why: `读数件缺席未被判失效:${missing.detail}` }
    // ⑤ 一个读数产出都没有 ⇒ 未判定(不冒充"已全部登记");目录取不到同理。
    for (const n of readdirSync(wb)) rmSync(join(wb, n), { force: true })
    if (checkDebtConditionRegistry({ repoRoot: repo }).state !== 'undetermined')
      return { ok: false, why: '空产出未判未判定' }
    if (checkDebtConditionRegistry({ repoRoot: join(base, 'nope') }).state !== 'undetermined')
      return { ok: false, why: '目录取不到未判未判定' }
    return { ok: true }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

/** P11 的构造面入口:注入 runner + 夹具目录 —— 三态与"promtool 缺失不判红"都在构造面上证明。 */
function promtoolFixture() {
  const root = scratchRoot()
  mkdirSync(root, { recursive: true })
  const base = mkdtempSync(join(root, 'ops-p11-'))
  const why = (m) => ({ ok: false, why: m })
  try {
    const tdir = join(base, 'monitoring', 'prometheus', 'tests')
    mkdirSync(tdir, { recursive: true })
    writeFileSync(join(tdir, 'fixture.test.yml'), 'rule_files: []\ntests: []\n')
    const okRow = checkPromtoolRules({
      devEnv: base,
      repoRoot: base,
      promtool: 'PROMTOOL',
      runner: () => ({ code: 0, out: 'SUCCESS' }),
    })
    if (okRow.state !== 'ok') return why(`全过档应为 ok,实得 ${okRow.state}:${okRow.detail}`)
    const badRow = checkPromtoolRules({
      devEnv: base,
      repoRoot: base,
      promtool: 'PROMTOOL',
      runner: () => ({ code: 1, out: 'FAILED: something changed' }),
    })
    if (badRow.state !== 'finding') return why(`失败档应为 finding,实得 ${badRow.state}:${badRow.detail}`)
    if (!badRow.detail.includes('fixture.test.yml')) return why('finding 必须点名失败文件')
    const noDir = checkPromtoolRules({
      devEnv: base,
      repoRoot: join(base, '__none__'),
      promtool: 'PROMTOOL',
      runner: () => ({ code: 0 }),
    })
    if (noDir.state !== 'undetermined') return why(`用例目录取不到应为 undetermined,实得 ${noDir.state}`)
    const noTool = checkPromtoolRules({ devEnv: base, repoRoot: base, promtool: null, runner: () => ({ code: 0 }) })
    if (noTool.state !== 'undetermined') return why(`promtool 找不到应为 undetermined,实得 ${noTool.state}`)
    return { ok: true }
  } finally {
    rmSync(base, { recursive: true, force: true })
  }
}

async function selfTest() {
  const cases = []
  const t = (name, cond) => cases.push({ name, pass: (() => { if (typeof cond === 'function') throw new Error(`${name}: cond 是函数 ⇒ 断言从未求值`); return cond === true })() })
  const DAY = 86400000
  t('年龄超阈必判红', ageVerdict(3 * DAY, 10) === 'finding')
  t('年龄未超阈必判绿', ageVerdict(60000, 10) === 'ok')
  t('量不到不得冒充结论', ageVerdict(NaN, 10) === 'undetermined' && ageVerdict(undefined, 10) === 'undetermined')
  // 下面三行夹具**逐字取自本机 `w32tm /query /status` 的当次实测输出**(GBK 解码后),
  // 不是我按实现编的形状 —— 第一版就是拿"连字符两位月"的自造串测过的,真机那行一个都匹配不上。
  const REAL_ZH = '客户端配置:\r\n记录源: time.windows.com,0x9\r\n上次成功同步时间: 2026/9/28 19:52:42\r\n查询频率: 11 (2048s)'
  const EN = 'Client configuration:\nLast Successful Sync Time:2026/9/29 3:37:00 AM\nStratum :5'
  t('真实中文输出(斜杠+单位数月)能解出时刻', parseLastSync(REAL_ZH) === Date.parse('2026-09-28T19:52:42'))
  t('英文标签 + 斜杠 + 单位数小时能解出时刻', parseLastSync(EN) === Date.parse('2026-09-29T03:37:00'))
  t('缺标签不得编造时刻', parseLastSync('没有这一行\nStratum :5') === null)
  t('有标签但日期形态认不出 ⇒ 未判定而非猜', parseLastSync('上次成功同步时间: 未知') === null)
  // 同步状态位(2026-10-03 立,P3 补维):夹具逐字取自本机 GBK 输出实测三行。
  const SYNC_BAD = 'Leap 指示符: 3(未同步)\r\n层次: 0 (未指定)\r\n上次成功同步时间: 2026/10/3 9:56:06'
  const SYNC_GOOD = 'Leap 指示符: 0 (未指定)\r\n层次: 3 (secondary - synchronized)\r\n上次成功同步时间: 2026/10/3 9:56:06'
  t('层次 0 / leap 3 ⇒ 判未同步(本机真实现:resync 成功但时钟没被校准)', (() => { const q = parseSyncQuality(SYNC_BAD); return !!q && q.unsynced === true && q.stratum === 0 })())
  t('层次 ≥1 且 leap≠3 ⇒ 判已同步(不得把正常时钟误报)', (() => { const q = parseSyncQuality(SYNC_GOOD); return !!q && q.unsynced === false })())
  t('同步状态位量不到 ⇒ null(调用方按未判定,**不猜**)', parseSyncQuality('只有一行无关文本') === null)
  // P12 夹具(G-181)：只测"三态怎么落巡检档 + 缓存与未判定纪律"，判据本体在门体里，不在此重算。
  const p12base = () => { const b = mkdtempSync(join(scratchRoot(), 'ops-p12-')); mkdirSync(join(b, 'x'), { recursive: true }); return b }
  {
    const root = p12base()
    const d = join(root, 'x')
    const mkRunner = (stdout) => async () => stdout
    const NET = '✅ apps/api · 3.1s · 0 处类型错误\n判定=净 | 端 20(通过 20 / 已入库红 0 / 疑似在飞 0 / 未判定 0)| 在飞改动 0 | 耗时 43.9s / 预算 600s | 未跑到 0'
    const RED = '❌ apps/web · 9.9s · 2 处报错 ⇒ 红在已入库代码\n判定=已入库代码红 | 端 20(通过 19 / 已入库红 1 / 疑似在飞 0 / 未判定 0)| 在飞改动 0 | 耗时 44.1s / 预算 600s | 未跑到 0'
    const FLY = '⚠️ 疑似在飞\n判定=疑似在飞(不定论) | 端 20(通过 18 / 已入库红 0 / 疑似在飞 2 / 未判定 0)| 在飞改动 123 | 耗时 44s / 预算 600s | 未跑到 0'
    const r1 = await checkHeadTypecheckLanded({ now: 1_000, repoRoot: d, tickFile: join(d, 'tick'), lastFile: join(d, 'last'), runner: mkRunner(RED) })
    t('P12 已入库红 ⇒ finding 且复述门体末行', r1.state === 'finding' && r1.detail.includes('已入库红 1'))
    const CAND = '判定=已入库代码红 | 端 20(通过 19 / 已入库红 1 / 疑似在飞 0 / 未判定 0)| 在飞改动 7 | 耗时 44.1s / 预算 600s | 未跑到 0'
    const r1c = await checkHeadTypecheckLanded({ now: 1_400, repoRoot: d, tickFile: join(d, 'tick1c'), lastFile: join(d, 'last1c'), runner: mkRunner(CAND) })
    t('P12 脏树候选红(在飞改动>0) ⇒ 未判定、不判红（候选不是结论,防误报）', r1c.state === 'undetermined' && r1c.detail.includes('候选'))
    const r2 = await checkHeadTypecheckLanded({ now: 2_000, repoRoot: d, tickFile: join(d, 'tick2'), lastFile: join(d, 'last2'), runner: mkRunner(NET) })
    t('P12 全端通过 ⇒ ok', r2.state === 'ok')
    const r3 = await checkHeadTypecheckLanded({ now: 3_000, repoRoot: d, tickFile: join(d, 'tick3'), lastFile: join(d, 'last3'), runner: mkRunner(FLY) })
    t('P12 疑似在飞 ⇒ 未判定（不定论、不冒绿也不判红）', r3.state === 'undetermined')
    const r4 = await checkHeadTypecheckLanded({ now: 4_000, repoRoot: d, tickFile: join(d, 'tick4'), lastFile: join(d, 'last4'), runner: mkRunner('胡说八道没有结构') })
    t('P12 末行解不出 ⇒ 未判定', r4.state === 'undetermined')
    const r5 = await checkHeadTypecheckLanded({ now: 5_000, repoRoot: d, tickFile: join(d, 'tick5'), lastFile: join(d, 'last5'), runner: async () => { throw new Error('派生炸了') } })
    t('P12 派生失败 ⇒ 未判定（不得折成 0 或 ok）', r5.state === 'undetermined')
    const r5b = await checkHeadTypecheckLanded({
      now: 5_500,
      repoRoot: d,
      tickFile: join(d, 'tick5b'),
      lastFile: join(d, 'last5b'),
      runner: async () => { const err = new Error('Command failed'); err.stdout = RED; throw err },
    })
    t('P12 门体判红而以非 0 退出 ⇒ 仍须判 finding（把非 0 当派生失败就是把红读成"没判"）', r5b.state === 'finding' && r5b.detail.includes('已入库红 1'))
    const r6 = await checkHeadTypecheckLanded({ now: 9_000, repoRoot: d, tickFile: join(d, 'tick'), lastFile: join(d, 'last'), windowMs: 10 ** 9, runner: async () => { throw new Error('未到窗口时不该再派生') } })
    t('P12 未到窗口 ⇒ 复述上次结论并写明距今（不再派生）', r6.state === 'finding' && r6.detail.includes('复述') && r6.detail.includes('已入库红 1'))
    const t7 = join(d, 'tick7')
    writeFileSync(t7, 'x', 'utf8')
    const r7 = await checkHeadTypecheckLanded({
      now: 1_000,
      repoRoot: d,
      tickFile: t7,
      lastFile: join(d, 'nope-last'),
      windowMs: 10 ** 9,
      runner: async () => { throw new Error('未到窗口时不该再派生') },
    })
    // ── commit 锚三臂(2026-10-19 立:复述不得跨过它没量过的那枚 commit;现读 22:10 已判净而 22:27 仍复述旧红)──
    {
      const tA = join(d, 'tickA')
      const lA = join(d, 'lastA')
      writeFileSync(tA, String(20_000), 'utf8')
      writeFileSync(lA, JSON.stringify({ state: 'finding', detail: '旧结论X', headSha: 'a'.repeat(40) }), 'utf8')
      let sp1 = 0
      const rA = await checkHeadTypecheckLanded({
        now: 20_000 + 60_000,
        repoRoot: d,
        tickFile: tA,
        lastFile: lA,
        windowMs: 10 ** 9,
        headReader: () => 'a'.repeat(40),
        runner: async () => { sp1 += 1; return RED },
      })
      t(
        'P12 锚未变 ⇒ 仍按窗口复述且一次都不派生(节流契约不得被新判据打掉)',
        rA.state === 'finding' && rA.detail.includes('复述') && sp1 === 0,
      )
      let sp2 = 0
      const rB = await checkHeadTypecheckLanded({
        now: 20_000 + 60_000,
        repoRoot: d,
        tickFile: tA,
        lastFile: lA,
        windowMs: 10 ** 9,
        headReader: () => 'b'.repeat(40),
        runner: async () => { sp2 += 1; return NET },
      })
      t(
        'P12 HEAD 变了 ⇒ 必须重跑、不得复述(摘掉锚比对这一支,本例直接翻绿)',
        sp2 === 1 && !rB.detail.includes('复述'),
      )
      // 代码面零 diff 支(2026-11-21 立):锚变了但代码面没变 ⇒ 复述且不派生,同时把锚滑到新 HEAD。
      {
        let spB = 0
        writeFileSync(lA, JSON.stringify({ state: 'finding', detail: '旧结论X', headSha: 'a'.repeat(40) }), 'utf8')
        const rB2 = await checkHeadTypecheckLanded({
          now: 20_000 + 60_000,
          repoRoot: d,
          tickFile: tA,
          lastFile: lA,
          windowMs: 10 ** 9,
          headReader: () => 'b'.repeat(40),
          codeFaceReader: () => '',
          runner: async () => {
            spB += 1
            return NET
          },
        })
        let slid = ''
        try {
          slid = String(JSON.parse(readFileSync(lA, 'utf8')).headSha || '')
        } catch {
          slid = ''
        }
        t(
          'P12 锚变了但代码面零 diff ⇒ 复述且不派生、锚滑到新 HEAD(否则文档类提交每分钟逼一次全端 tsc,把机器拖到卡死)',
          spB === 0 && rB2.state === 'finding' && rB2.detail.includes('代码面自 commit') && slid === 'b'.repeat(40),
        )
      }
      {
        let spC = 0
        writeFileSync(lA, JSON.stringify({ state: 'finding', detail: '旧结论X', headSha: 'a'.repeat(40) }), 'utf8')
        const rB3 = await checkHeadTypecheckLanded({
          now: 20_000 + 60_000,
          repoRoot: d,
          tickFile: tA,
          lastFile: lA,
          windowMs: 10 ** 9,
          headReader: () => 'b'.repeat(40),
          codeFaceReader: () => null,
          runner: async () => {
            spC += 1
            return NET
          },
        })
        t(
          'P12 代码面 diff 取不到 ⇒ 照旧重跑(失效方向永远是"多跑一次",不得替人作证)',
          spC === 1 && !rB3.detail.includes('代码面自 commit'),
        )
      }
      let sp3 = 0
      writeFileSync(lA, JSON.stringify({ state: 'finding', detail: '旧结论X', headSha: 'a'.repeat(40) }), 'utf8')
      const rC = await checkHeadTypecheckLanded({
        now: 20_000 + 60_000,
        repoRoot: d,
        tickFile: tA,
        lastFile: lA,
        windowMs: 10 ** 9,
        headReader: () => '',
        runner: async () => { sp3 += 1; return RED },
      })
      t(
        'P12 当前 HEAD 取不到而旧行有锚 ⇒ 未判定、不冒红也不派生',
        rC.state === 'undetermined' && rC.detail.includes('取不到') && sp3 === 0,
      )
    }
    t('P12 未到窗口而无历史 ⇒ 未判定（不得读成"没问题"）', r7.state === 'undetermined' && r7.detail.includes('没有可复述'))
    rmSync(root, { recursive: true, force: true })
  }
  const dir = join(REPO, 'scripts')
  const m = measureDir(dir)
  t('能量到真实目录且非空', !!m && m.entries > 0 && m.bytes > 0)
  t('预算截断必须自己喊出来', (() => { const s = measureDir(dir, { maxEntries: 2 }); return s.truncated === true })())
  t('重解析点不得被跟随(真造 junction 测)', junctionNotFollowed())
  t('不存在的目录量不到(返回 null 而非 0)', measureDir(join(REPO, '__no_such_dir__')) === null)
  // ── P4 归属点名(2026-10-16 立;机主裁"删已验死的 + 改判据,阈值不动")────────────────
  // 旧出路写的是"robocopy 镜像空目录清该目录",而现读那 5 万条目里最大的三枚是**正在用**的
  // 第三方缓存(Trae agent toolhost 14,554、Node 编译缓存 7,485、tsx 3,701)—— 照做就是毁掉
  // 在跑的工具(AGENTS §5e-1「文档不得写跑不通的出路」同型)。红档必须点名归属,且**判定口径不变**。
  const fixNow = Date.parse('2026-10-16T08:00:00.000Z')
  const fixTop = [
    { name: 'trae-agent-toolhost', files: 14554, bytes: 21_000_000, newestMs: fixNow - 2 * 3600_000 },
    { name: 'nscD071.tmp', files: 1123, bytes: 1_229_682_776, newestMs: fixNow - 7.2 * 86_400_000 },
    { name: '(顶层散文件)', files: 5556, bytes: 76_000, newestMs: fixNow - 9 * 86_400_000 },
  ]
  const fixOver = { bytes: 1.56 * 1024 ** 3, entries: 60_001, truncated: false, top: fixTop }
  const rowOver = growthRow('P4a', fixOver, LIMITS.devenvTempBytes, LIMITS.devenvTempEntries, { now: fixNow })
  t('P4 加了归属之后越阈照旧判红(判定口径一字未动)', rowOver.state === 'finding' && /条目数 60001>60000/.test(rowOver.detail))
  t('红档点名大头并按文件数从大到小排(14554 的 Trae 必须排在 5556 散文件前)', (() => {
    const iTrae = rowOver.detail.indexOf('trae-agent-toolhost')
    const iStray = rowOver.detail.indexOf('(顶层散文件)')
    return iTrae > 0 && iStray > iTrae && /nscD071\.tmp\(1123 文件\/[0-9.]+MB\/已闲置 7 天\)/.test(rowOver.detail)
  })())
  t('在用与闲置分别标出(近 24h 有动 = 在用,7 天没动 = 已闲置)', /trae-agent-toolhost\([^)]*近 24h 有动,在用\)/.test(rowOver.detail))
  t('出路不得再写"镜像空目录清该目录"(那是叫人毁在用缓存的指令)', !/镜像空目录清该目录/.test(rowOver.detail) && /不得照做/.test(rowOver.detail) && rowOver.detail.includes(SCRUB_TEMP_FIXTURES_ROUTE))
  t('反向锁:摘掉 top ⇒ 正文不凭空点名,而判定照旧 finding(归属只影响文案,不影响红绿)', (() => {
    const r = growthRow('P4a', { ...fixOver, top: null }, LIMITS.devenvTempBytes, LIMITS.devenvTempEntries, { now: fixNow })
    return r.state === 'finding' && !/大头:/.test(r.detail)
  })())
  t('绿档不带归属也不带出路(点名只在红档发生)', (() => {
    const r = growthRow('P4a', { bytes: 1.56 * 1024 ** 3, entries: 59_999, truncated: false, top: fixTop }, LIMITS.devenvTempBytes, LIMITS.devenvTempEntries, { now: fixNow })
    return r.state === 'ok' && !/大头:/.test(r.detail) && !/出路:/.test(r.detail)
  })())
  t('P4b/P4c 不套 P4a 的出路文案(出路是逐格的话,不是一句通用口号)', !/出路:/.test(growthRow('P4b', fixOver, 1, 1, { now: fixNow }).detail))
  t('预算截断仍落未判定(有了归属也不得把截断读成结论)', growthRow('P4a', { ...fixOver, truncated: true }, LIMITS.devenvTempBytes, LIMITS.devenvTempEntries, { now: fixNow }).state === 'undetermined')
  t('byTop 不改总量口径:同一真实目录带/不带 byTop,bytes 与 entries 逐字同值,且归属加总==总文件数', (() => {
    const d = join(REPO, 'scripts/lib')
    const a = measureDir(d)
    const b = measureDir(d, { byTop: true })
    return a.bytes === b.bytes && a.entries === b.entries && a.truncated === b.truncated && b.top.reduce((x, t2) => x + t2.files, 0) === b.entries && a.top === null
  })())
  // ── 外部件取用与"盲区必须说得清为什么瞎"(2026-10-16 立)──────────────────────
  // 现读现场:唯一调度器那一档的执行体身份是 **NT AUTHORITY\SYSTEM**(nssm 服务 IHUI-GIT-GUARD,
  // 现读 pid 27512;另一档计划任务是 Administrator),而 P3 与 P5·网盘同步客户端是全部 21 格里
  // **仅有的两处裸名派生** —— 这两格在班次里每轮落"未判定"、手工跑却是绿的。同一把尺子两个读数,
  // 两边都得补:①取用改绝对路径优先(照既有先例 check-service-binary-paths.mjs 的 netstat 候选,
  // 不依赖 PATH),②失败原因落进 detail 与心跳,③时钟解析补上 SYSTEM 默认区域(en-US)那一形。
  t('systemExePaths:有 %SystemRoot% 时绝对路径在前、裸名兜底在后', (() => {
    const p = systemExePaths('w32tm.exe', { SystemRoot: 'C:\\windows' })
    return p.length === 2 && /[\\/]System32[\\/]w32tm\.exe$/.test(p[0]) && p[1] === 'w32tm.exe'
  })())
  t('systemExePaths:量不到根 ⇒ 只剩裸名一档(不得硬编码 C 盘,§26)', systemExePaths('tasklist.exe', {}).length === 1 && systemExePaths('tasklist.exe', [])[0] === 'tasklist.exe')
  t('resolveSystemExe:绝对路径一档命中就用它(注入 exists,不在真实盘上造现场)', (() => {
    const r = resolveSystemExe('w32tm.exe', { env: { SystemRoot: 'C:\\windows' }, exists: (c) => c.includes('System32') })
    return r.exe.includes('System32') && r.via === '绝对路径' && r.tried.length === 2
  })())
  t('resolveSystemExe 反向:两档都不在 ⇒ 回落裸名并写明"绝对路径一档都没命中"(不得静默读成量到了)', (() => {
    const r = resolveSystemExe('w32tm.exe', { env: { SystemRoot: 'C:\\windows' }, exists: () => false })
    return r.exe === 'w32tm.exe' && /都没命中/.test(r.via) && r.tried.length === 2
  })())
  t('形态锁:w32tm/tasklist 两处调用点必须走解析器,且 baiduSyncRunning 失败必须带 why(原裸 catch 把 error 当场丢弃)', (() => {
    const src = String(runW32tm) + String(baiduSyncRunning)
    if (CALLSITE_SHAPE.bareCallRe.test(src)) return false
    if ((src.match(CALLSITE_SHAPE.resolverCallRe) || []).length !== CALLSITE_SHAPE.resolverCalls) return false
    return CALLSITE_SHAPE.whyRe.test(String(baiduSyncRunning)) && CALLSITE_SHAPE.viaRe.test(src)
  })())
  t('时钟解析补档:月在前(en-US,SYSTEM 档默认区域)能解出时刻且 PM 换算对', parseLastSync('Last Successful Sync Time:9/28/2026 7:52:42 PM') === Date.parse('2026-09-28T19:52:42'))
  t('时钟解析:12:05:00 AM 是 0 点(不是 12 点),1:30:00 AM 是凌晨 —— AM/PM 两支各一条', parseLastSync('Last Successful Sync Time:1/5/2026 12:05:00 AM') === Date.parse('2026-01-05T00:05:00') && parseLastSync('Last Successful Sync Time:1/5/2026 1:30:00 AM') === Date.parse('2026-01-05T01:30:00'))
  t('旧档不得被新档挤掉:年份在前(zh-CN 那形)照旧解得出', parseLastSync('上次成功同步时间: 2026/9/28 19:52:42') === Date.parse('2026-09-28T19:52:42'))
  t('真·日/月/年(en-GB 那形)不得被读成一个错时刻:月份位 >12 ⇒ null ⇒ 未判定(失效方向是多要一次说明,绝不是把时钟读成"刚同步过")', parseLastSync('Last Successful Sync Time:28/9/2026 7:52:42 PM') === null)
  t('盲区要说清"看见了什么形状":数字一律遮成 N 且有界(逐轮变动的时刻进结论串 = 每轮一封新信)', (() => {
    const s = rawShapeSample('上次成功同步时间: 2026-10-16 17:52:42\nStratum :3\n' + 'x'.repeat(400))
    return !/\d/.test(s.split(' ⏎ ')[0]) && s.length <= 200
  })())
  t('心跳两档都留痕:调度器那一档(--json)也必须写,且 mode 记明是哪一档、原因原文照带', (() => {
    const j = heartbeatRecord({ at: 'X', counts: { ok: 1 }, rc: 0, json: true, findings: [], undetermined: [{ id: 'P3', detail: 'w32tm 派生失败:ENOENT(取用档=裸名兜底)' }] })
    const h = heartbeatRecord({ at: 'X', counts: { ok: 1 }, rc: 0, json: false, findings: [], undetermined: [] })
    return j.mode === 'json' && h.mode === 'human' && j.undetermined.length === 1 && /ENOENT/.test(j.undetermined[0].detail) && Array.isArray(h.findings)
  })())
  t('心跳有界:41 条只留 40,单条 detail 超 300 字符被截', (() => {
    const rows = Array.from({ length: 41 }, (_, i) => ({ id: `P${i}`, detail: 'y'.repeat(500) }))
    const r = heartbeatRecord({ json: true, undetermined: rows })
    return r.undetermined.length === 40 && r.undetermined[0].detail.length === 300
  })())
  t('装车锁:心跳必须真由 main 走 heartbeatRecord,且不再有"只人工档才写"的守卫', (() => {
    const src = readFileSync(join(SELF_DIR, 'check-ops-patrol.mjs'), 'utf8')
    const i = src.indexOf('async function main(argv)')
    const seg = src.slice(i, i + 3000)
    return seg.includes('heartbeatRecord({') && !/if \(!json\) \{/.test(seg) && seg.includes('ops-patrol-last.json')
  })())
  t('P5b 三态成对(exit=1 红 / exit=0 绿 / 正在构建 未判定)', p5bThreeStates())
  // 2026-10-01 补的两条:失败通报的下游可见性(P8)与备份产出的**归属**(P5 逐库、只认本链)。
  // 各自的旧形态都在同一份夹具上现算对照 —— 只测新规则那一臂,等于把实现复读一遍。
  const p8fix = undeliveredMarkerFixture()
  t(`P8 未送达标记四态成对(有标记红 / 空档不吹"通道可用" / 坏 JSON 未判定 / 结论串逐字稳定)${p8fix.ok ? '' : ` —— ${p8fix.why}`}`, p8fix.ok === true)
  // P9 / P10(2026-10-01 补):P8 只能证明"没人记下过失败",这两格才回答
  // "通道现在能不能用"与"那些记下没寄出的事,后来到底到人没有"。
  const p9fix = await mailProbeFixture()
  t(`P9 通道活性四态成对(可用绿 / 失败红 / 双未配置未判定 / 输出解不出未判定)+ 节流派生与缓存复述${p9fix.ok ? '' : ` —— ${p9fix.why}`}`, p9fix.ok === true)
  const p10fix = undeliveredDebtFixture()
  t(`P10 未送达欠账五态成对(挂账红 / 宽限内绿 / 旧形态只报数 / 已清偿回绿 / 坏台账未判定)+ 清偿三分支(条件恢复+通道 ok 清偿 / 通道坏仍红 / 条件仍红不动)${p10fix.ok ? '' : ` —— ${p10fix.why}`}`, p10fix.ok === true)
  // 登记覆盖(2026-11-04):漏登记读数件 = 该源告警永远静默 unknown,这一格是它的尺子。
  const p10reg = debtRegistryFixture()
  t(`P10 登记覆盖五臂成对(已登记绿 / 未登记红并点名 / 读数件坏失效红 / 读数件缺席失效红 / 空产出未判定)${p10reg.ok ? '' : ` —— ${p10reg.why}`}`, p10reg.ok === true)
  t('装车锁:patrol 必须真把 P10 登记覆盖接进巡检', (() => {
    const selfSrc = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    return patrolWiringGaps(patrolAssemblyText(selfSrc), ['P10-registry']).length === 0
  })())
  // P11(2026-10-02 补):promtool 规则单测 —— "写完没人跑"那一格的尺子,三态与装车锁成对。
  const p11fix = promtoolFixture()
  t(`P11 promtool 三态成对(全过绿 / 任一失败红且点名文件 / promtool 或用例目录取不到未判定)${p11fix.ok ? '' : ` —— ${p11fix.why}`}`, p11fix.ok === true)
  t('装车锁:patrol 必须真把 P11 接进巡检', (() => {
    const selfSrc = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    return patrolWiringGaps(patrolAssemblyText(selfSrc), ['P11']).length === 0
  })())
  // 装车锁(与本文件其它判据同一条理由):判据写出来而 patrol() 没接上 = 本仓最高频失效型。
  // 摘掉任意一行 add(...) 调用,这一条必须翻红 —— 所以它判的是**调用点**,不是函数存在性。
  // 锚点名单与取景在 `PATROL_WIRING` / `patrolAssemblyText`(§22c:只这一份,镜像测试也调它)。
  t('装车锁:patrol 必须真把 P8/P9/P10 三格接进巡检', (() => {
    const src = readFileSync(fileURLToPath(import.meta.url), 'utf8')
    return (
      patrolWiringGaps(patrolAssemblyText(src), ['P8', 'P9', 'P10', 'P10-ack-read', 'P10-ack-feed'])
        .length === 0
    )
  })())
  const p5fix = backupPerDbFixture()
  t(`P5 备份产出逐库且只认本链(旧规则同夹具判绿做对照)${p5fix.ok ? '' : ` —— ${p5fix.why}`}`, p5fix.ok === true)
  // ── P6(2026-09-29 补):规则引用的指标序列在不在。以下**全部是构造面** —— 自己造 YAML 文本、
  //    自己造指标名集合、自己造台账数组,既不读 monitoring/prometheus/alerts.yml 也不连 Prometheus。
  //    核心四对成对喂:同一段文本换台账/换日期/换锚点,结论必须翻(只测一态 = 把实现复读一遍)。
  const P6_GHOST_YAML = [
    'groups:',
    '  - name: llm',
    '    rules:',
    '      - alert: GhostSurge',
    '        expr: (sum(rate(ghost_metric_total{job="svc"}[15m])) or on() vector(0)) > 100',
    '        for: 5m',
    '        labels:',
    '          severity: warning',
  ].join('\n')
  const P6_NOW = Date.parse('2026-09-29T08:00:00Z')
  // 完整四件套、且 reviewBy 恰取"今天" —— 顺带锁死"到期按当天 23:59:59 算,当天不算过期"这条口径
  const P6_GOOD_LEDGER = [{ anchor: 'GhostSurge', reason: '预留待指标出现(引用注释)', owner: 'LLM 指标面持有人', reviewBy: '2026-09-29' }]
  const P6_LIVE_THIN = new Set(['up', 'process_start_time_seconds'])
  const P6_LIVE_HAS = new Set(['ghost_metric_total', 'up'])
  const p6go = (liveNames, ledgerEntries, extra = {}) => scanInertAlertRules({ yamlText: P6_GHOST_YAML, liveNames, ledgerEntries, now: P6_NOW, ...extra })
  // 判红**逐条点名**才是 P6 的产出;'P6' 是维度的汇总行(它自己也会随子条目变红,所以这里
  // 必须把它从"站点"名单里摘出去 —— 混在一起会让"有几条规则坏了"这个数虚高一行)。
  const p6red = (r) => r.rows.filter((x) => x.state === 'finding' && x.id !== 'P6').map((x) => x.id)
  const p6row = (r, id) => r.rows.find((x) => x.id === id) || {}

  t('P6 成对①:引用不存在的指标 + 无台账 ⇒ 必判红(点名到规则名)', (() => {
    const r = p6go(P6_LIVE_THIN, [])
    return (
      r.counts.inert === 1 && r.counts.red === 1 && p6red(r).join() === 'P6·GhostSurge' && p6row(r, 'P6').state === 'finding' && p6row(r, 'P6·GhostSurge').detail?.includes('ghost_metric_total') === true
    )
  })())
  t('P6 成对②:同一段文本 + 未过期四件套台账 ⇒ 一条不判红,但汇总行逐条报名(只报数)', (() => {
    const r = p6go(P6_LIVE_THIN, P6_GOOD_LEDGER)
    return (
      r.counts.red === 0 &&
      r.counts.deferred === 1 &&
      r.rows.every((x) => x.state !== 'finding') &&
      p6row(r, 'P6').state === 'ok' &&
      p6row(r, 'P6').detail.includes('GhostSurge(到期 2026-09-29)') === true
    )
  })())
  t('P6 成对③:台账 reviewBy 改成过去日期 ⇒ 必判红(到期未复裁,站点回到队列)', (() => {
    const r = p6go(P6_LIVE_THIN, [{ ...P6_GOOD_LEDGER[0], reviewBy: '2026-09-01' }])
    return r.counts.red === 1 && p6red(r).join() === 'P6·GhostSurge' && p6row(r, 'P6·GhostSurge').detail.includes('已到期未复裁') === true
  })())
  t('P6 成对④:台账锚点指向不存在的规则名 ⇒ 必判红(清单腐烂)', (() => {
    const r = p6go(P6_LIVE_HAS, [{ anchor: 'GhostRuleWasDeleted', reason: '构造', owner: '构造', reviewBy: '2026-09-29' }])
    return (
      r.counts.live === 1 && r.counts.red === 1 && p6red(r).join() === 'P6·GhostRuleWasDeleted' && p6row(r, 'P6·GhostRuleWasDeleted').detail.includes('腐烂') === true
    )
  })())
  t('P6 反向对照:引用的指标真在采 ⇒ 不判红也不判未判定(绿)', (() => {
    const r = p6go(P6_LIVE_HAS, [])
    return r.counts.live === 1 && r.counts.red === 0 && r.counts.undetermined === 0 && r.rows.length === 1 && r.rows[0].state === 'ok'
  })())
  t('P6 死亡机制①:台账字段不齐(缺 owner)⇒ 判红,写坏的条目不得免检', (() => {
    const bad = [{ anchor: 'GhostSurge', reason: '构造', reviewBy: '2026-09-29' }]
    const r = p6go(P6_LIVE_THIN, bad)
    return r.counts.red === 1 && p6row(r, 'P6·GhostSurge').detail.includes('字段不齐') === true
  })())
  t('P6 死亡机制②:reviewBy 不是 YYYY-MM-DD ⇒ 判红(等于没有到期日)', (() => {
    const r = p6go(P6_LIVE_THIN, [{ anchor: 'GhostSurge', reason: '构造', owner: '构造', reviewBy: '30 天后再说' }])
    return r.counts.red === 1 && p6row(r, 'P6·GhostSurge').detail.includes('没有死亡机制') === true
  })())
  t('P6 台账记的是已经采上的指标 ⇒ 只报数不判红,并催撤条目', (() => {
    const r = p6go(P6_LIVE_HAS, P6_GOOD_LEDGER)
    return r.counts.red === 0 && p6row(r, 'P6·GhostSurge').state === 'ok' && p6row(r, 'P6·GhostSurge').detail.includes('只报数') === true
  })())
  t('P6 提不出候选指标名的规则 ⇒ 逐条点名未判定(不得读成"这维干净")', (() => {
    const yaml = ['groups:', '  - name: n', '    rules:', '      - alert: NoRefRule', '        expr: vector(0) > 0'].join('\n')
    const r = scanInertAlertRules({ yamlText: yaml, liveNames: P6_LIVE_THIN, ledgerEntries: [], now: P6_NOW })
    return r.counts.red === 0 && r.counts.undetermined === 1 && p6row(r, 'P6·NoRefRule').state === 'undetermined' && p6row(r, 'P6').state === 'undetermined'
  })())
  t('P6 引用 recording rule 派生名而它此刻也不在 ⇒ 未判定而非判红', (() => {
    const yaml = [
      'groups:',
      '  - name: rec',
      '    rules:',
      '      - record: job:ghost_rate:5m',
      '        expr: sum(rate(ghost_metric_total[5m]))',
      '      - alert: DerivedGhost',
      '        expr: job:ghost_rate:5m > 0',
    ].join('\n')
    const r = scanInertAlertRules({ yamlText: yaml, liveNames: P6_LIVE_HAS, ledgerEntries: [], now: P6_NOW })
    return r.counts.red === 0 && r.counts.undetermined === 1 && p6row(r, 'P6·DerivedGhost').state === 'undetermined'
  })())
  t('P6 解析不到任何规则 ⇒ 未判定(尺子失效,不是"没有永不触发的规则")', (() => {
    const r = scanInertAlertRules({ yamlText: '# 空文件\n', liveNames: P6_LIVE_THIN, ledgerEntries: [], now: P6_NOW })
    return r.counts.red === 0 && r.counts.undetermined === 1 && r.rows.length === 1 && r.rows[0].state === 'undetermined'
  })())
  t('P6 指标名集合为空 ⇒ 未判定(枚举到 0 不记绿)', (() => {
    const r = scanInertAlertRules({ yamlText: P6_GHOST_YAML, liveNames: new Set(), ledgerEntries: P6_GOOD_LEDGER, now: P6_NOW })
    return r.counts.red === 0 && r.counts.deferred === 0 && r.rows.length === 1 && r.rows[0].state === 'undetermined'
  })())
  t('P6 台账读坏了 ⇒ 仍按零条目判红,但把原因写进汇总行(fail-closed + fail-loud)', (() => {
    const r = p6go(P6_LIVE_THIN, [], { ledgerWhy: '台账 JSON 取不到/解析失败' })
    return r.counts.red === 1 && p6row(r, 'P6').detail.includes('台账:台账 JSON 取不到/解析失败') === true
  })())
  t('P6 摘噪:函数名 / 标签名 / 范围选择器都不得当成指标名', (() => {
    const a = metricRefsFromExpr('(sum(rate(ghost_metric_total{job="svc"}[15m])) or on() vector(0)) > 100')
    const b = metricRefsFromExpr('histogram_quantile(0.95, sum by (route, code) (rate(http_server_requests_seconds_count{uri=~"/api/.*"}[5m]))) / sum by (route) (rate(http_server_requests_seconds_count[5m]))')
    return a.join() === 'ghost_metric_total' && b.join() === 'http_server_requests_seconds_count'
  })())
  t('P6 版式:块标量 expr(`>-` 续行)也能取到规则名与指标名', (() => {
    const yaml = [
      'groups:',
      '  - name: api',
      '    rules:',
      '      - alert: BlockGhost',
      '        expr: >-',
      '          sum(rate(block_ghost_total{job="api"}[5m]))',
      '            > 10',
      '        for: 10m',
    ].join('\n')
    const got = parseAlertRules(yaml)
    return got.length === 1 && got[0].name === 'BlockGhost' && metricRefsFromExpr(got[0].expr).join() === 'block_ghost_total'
  })())
  t('P6 端到端(构造文件 + 注入 probe):接口不可达 ⇒ 整条未判定且零红;可达+有台账 ⇒ deferred', await p6EndToEnd())
  // ── P7(2026-09-29 补,机主裁决):副本在位/新鲜/同哈希三维。**全部走构造面**(scratch 里真造
  //    .dump 小文件 + utimesSync 摆 mtime),既不读真实备份目录,也不启动任何同步客户端。
  //    成对喂:A 全绿 ↔ B 缺一份必红且点名 ↔ C 两侧都读不到必须全未判定零红 ↔ D 内容不同必红。
  //    只测"绿"的那一态会让尺子沦为把实现复读一遍 —— 所以每维都配了它会红的输入。
  const p7 = await p7BackupFixture()
  t('P7 副本齐且同哈希 ⇒ 三行全绿、零红', p7.aAllGreen)
  t('P7 覆盖按保留期取范围:保留期外那份未复制不得算缺项', p7.aRetentionScoped)
  t('P7 副本缺一份 ⇒ 必红,且把缺的文件名念出来(不是只报个数)', p7.bMissingNamed)
  t('P7 缺份那一红不牵连另两维:新鲜度/同哈希各判各的', p7.bOthersNotRed)
  t('P7 两侧目录都读不到 ⇒ 三行全未判定、零红("没读到"不许写成"没事"也不许写成"出事")', p7.cAllUndetermined)
  t('P7 同名而内容不同 ⇒ 同哈希那一行必红且只报哈希', p7.dHashDiffRed)
  t('P7 判红也不得把文件内容打印出来(detail 里只有哈希与字节数)', p7.dNoContentLeak)
  t('P7 同哈希行要说清比的是哪一对文件', p7.dPairNameShown)
  t('P7 副本目录在位但为空 ⇒ 只在覆盖行点名一次,另两维落未判定(同债不双计)', p7.eSingleRedNoDouble)
  // ── P0 裁决台账(2026-09-29 立):"已裁"这一档**必须同时**证它会降级与会把降级收回去。
  //    只留降级那一臂,它就是一条只会被喂绿的静音键 —— 而本仓对告警噪声的定性是"噪声即缺陷",
  //    对抑制的定性是"必须有终态"。两条一起证,才既不吵也不藏。
  const NOW = Date.parse('2026-09-29T12:00:00Z')
  const ADJ = 'P5·网盘同步客户端'
  const row = (id, state = 'finding') => ({ id, state, detail: `${id} 的原判据文本` })
  const okEntry = { anchor: ADJ, reason: '机主裁决:不代为启动第三方客户端', owner: '机主', reviewBy: '2026-10-29' }
  const A = applyAdjudications({ rows: [row(ADJ)], entries: [okEntry], now: NOW })
  t('台账未到期 ⇒ 该格不进取红计数、行仍被打印且带"已裁"与到期日', (() => {
    return A.rows[0].state === 'adjudicated' && /已裁/.test(A.rows[0].detail) && /2026-10-29/.test(A.rows[0].detail)
  })())
  t('降级只改计数与发信方向,**不改判据本身**(原判据文本必须仍在行里)', A.rows[0].detail.includes('原判据文本'))
  const B = applyAdjudications({ rows: [row(ADJ)], entries: [{ ...okEntry, reviewBy: '2026-09-01' }], now: NOW })
  t('到期 ⇒ 自动回红并写明"已到期未复裁"(不留"永久已裁"这一档)', B.rows[0].state === 'finding' && /已到期/.test(B.rows[0].detail))
  const C = applyAdjudications({ rows: [row(ADJ)], entries: [{ ...okEntry, reason: '' }], now: NOW })
  t('条目缺 reason ⇒ 不生效、站点照旧红(登记坏掉不等于免检)', C.rows[0].state === 'finding' && /不完整/.test(C.rows[0].detail))
  const D = applyAdjudications({ rows: [row('P3·时钟')], entries: [okEntry], now: NOW })
  t('登记的 anchor 在本轮找不到对应行 ⇒ 报名"台账腐烂"且**不改任何计数**', D.rows.length === 1 && D.rotten.length === 1 && D.rows[0].state === 'finding')
  const E = applyAdjudications({ rows: [row(ADJ), row('P5b·部署环')], entries: [], readError: '坏 JSON:boom', now: NOW })
  t('台账坏 JSON ⇒ 一律照旧红 + 一条未判定(绝不静默当空台账)', E.rows.every((r) => r.state === 'finding') && E.ledgerFindings.length === 1 && E.ledgerFindings[0].state === 'undetermined')
  const F = applyAdjudications({ rows: [row(ADJ)], entries: [], now: NOW })
  t('台账没登记任何条目 ⇒ 零红零未判定,站点照旧(没有裁决 ≠ 出了故障)', F.rows[0].state === 'finding' && F.ledgerFindings.length === 0 && F.rotten.length === 0)
  const G = applyAdjudications({ rows: [row(ADJ, 'ok')], entries: [okEntry], now: NOW })
  t('非 finding 的行不被降级;"本轮不红"也不算台账腐烂', G.rows[0].state === 'ok' && G.rotten.length === 0)
  t('装车锁:applyAdjudications 必须真被 patrol 接上(判据写出来而没装车 = 本仓最高频失效型)', (() => {
    const src = readFileSync(join(SELF_DIR, 'check-ops-patrol.mjs'), 'utf8')
    return patrolWiringGaps(patrolAssemblyText(src), ['ledger-read', 'ledger-apply', 'ledger-bucket']).length === 0
  })())

  // ── P5b 构建失败归因:三态不并桶,undetermined 不得冒充 landed(2026-09-30 立)──
  t('归因:文件与 HEAD 无差 ⇒ landed(净面取材=HEAD,这就是对已入库代码的红)', (() => {
    const seg = "src/components/chat/x.tsx(26,8): error TS6133: 'StreamAlertKind' is declared but its value is never read."
    const r = attribBuildFailures(seg, { readHeadLine: (p, n) => (n === 26 ? '  type StreamAlertKind,' : ''), isDirty: () => false })
    return r.includes('已入库') && r.includes('不会自愈') && r.includes('26')
  })())
  t('归因:文件在飞且 HEAD 同行找不到报错标识符 ⇒ in-flight,不得顺带判成 landed', (() => {
    const seg = "src/components/chat/y.tsx(59,26): error TS18047: 'alert' is possibly 'null'."
    const r = attribBuildFailures(seg, { readHeadLine: () => 'return null', isDirty: (p) => p.endsWith('y.tsx') })
    return r.includes('疑似在飞') && !r.includes('不会自愈')
  })())
  t('归因:文件在飞但 HEAD 同行同样有该标识符 ⇒ 仍是 landed(在飞副本没修掉)', (() => {
    const seg = "src/components/chat/z.tsx(12,3): error TS6133: 'foo' is declared but its value is never read."
    const r = attribBuildFailures(seg, { readHeadLine: () => "  const foo = makeFoo()", isDirty: () => true })
    return r.includes('已入库') && r.includes('没修掉')
  })())
  t('归因:解析不出文件定位 ⇒ 只能 undetermined(0 条报错 ≠ 红已入库 —— 反假绿锁)', (() => {
    const r = attribBuildFailures('Failed to type check.(没有文件定位)')
    return r.includes('无法确认') && r.includes('解析不出') && !r.includes('不会自愈') && !r.includes('疑似在飞')
  })())
  t('归因:HEAD 取不到该文件 ⇒ undetermined(路径映射失败不许"大概就是它")', (() => {
    const seg = "src/nope/ghost.ts(3,1): error TS2304: 'Ghost' is not defined."
    const r = attribBuildFailures(seg, { readHeadLine: () => null, isDirty: () => false })
    return r.includes('无法确认') && r.includes('取不到')
  })())
  // ── 生产装配自己必须有牙(G-1118438,2026-10-11)──
  // 上面四条全部注入**替身** readHeadLine,因此它们对"真装配能不能取到正文"结构上失明:
  // 旧实现把 `catBatch` 的 `Map<rev,内容>` 当 `Map<路径,内容>` 用,替身臂照绿、真实归因恒未判定。
  // 这一族断的是**装配本身**,并且带一份旧形状的反例 —— 只断新写法会取到,等于允许"两种写法都绿"。
  t('生产装配(G-1118438):真仓 HEAD 面上必须真取到正文,派生失败一格也不许有', (() => {
    const d = makeBuildAttributionDeps({ root: REPO })
    const line = d.readHeadLine('scripts/check-ops-patrol.mjs', 1)
    const s = d._stats()
    return s.fetchFailed === 0 && typeof line === 'string' && line.includes('#!/usr/bin/env node') && s.fetched >= 1 && s.absent === 0
  })())
  t('反例对照(G-1118438):同一面上旧形状必须取不到 ⇒ 证明改的是结论,不是措辞', (() => {
    const p = 'scripts/check-ops-patrol.mjs'
    /** 旧形状逐字回放(`catBatch(root,['HEAD'])` 的 Map 按 rev 键,`.get(路径)` 无从命中)。 */
    const oldHeadLine = (() => {
      let headFiles = null
      try {
        headFiles = catBatch(REPO, ['HEAD']).get('HEAD') ?? new Map()
      } catch {
        headFiles = new Map()
      }
      const got = headFiles instanceof Map ? headFiles.get(p) : undefined
      return got === undefined ? null : String(got)
    })()
    const freshLine = makeBuildAttributionDeps({ root: REPO }).readHeadLine(p, 1)
    return oldHeadLine === null && typeof freshLine === 'string' && freshLine.length > 0
  })())
  t('装车锁:生产装配必须真把 makeBuildAttributionDeps 喂给 checkDeployLoopOutcome', (() => {
    const src = readFileSync(join(SELF_DIR, 'check-ops-patrol.mjs'), 'utf8')
    return src.includes('checkDeployLoopOutcome(makeBuildAttributionDeps())') && src.includes("from './lib/face-reader.mjs'")
  })())
  // ── P7c 配置小包/备份加密钥匙云端副本(2026-12-28 立):三态与钥匙逐字比对 ──
  {
    const hexKey = (ch) => ch.repeat(64)
    const mkP7c = ({
      srcFiles = ['ihui_config_20261228_030558.zip.enc'],
      repFiles = ['ihui_config_20261228_030558.zip.enc'],
      srcBody = 'A',
      repBody = 'A',
      localKey = hexKey('a'),
      cloudKey = hexKey('a'),
    } = {}) => {
      const b = mkdtempSync(join(scratchRoot(), 'ops-p7c-'))
      const devEnv = join(b, 'dev')
      mkdirSync(join(devEnv, 'backups', 'config'), { recursive: true })
      mkdirSync(join(devEnv, 'secrets'), { recursive: true })
      for (const n of srcFiles) writeFileSync(join(devEnv, 'backups', 'config', n), srcBody)
      const replicaDir = join(b, 'sync', 'prod-config')
      mkdirSync(replicaDir, { recursive: true })
      for (const n of repFiles) writeFileSync(join(replicaDir, n), repBody)
      mkdirSync(join(b, '密钥'), { recursive: true })
      if (cloudKey !== null) writeFileSync(join(b, '密钥', 'backup_encryption_key.txt'), cloudKey)
      if (localKey !== null) writeFileSync(join(devEnv, 'secrets', 'backup_encryption_key.txt'), localKey)
      return { devEnv, sourceDir: join(devEnv, 'backups', 'config'), replicaDir }
    }
    const runP7c = (g) => checkConfigBackupReplicaPresence({ ...g, now: Date.now() })
    const r1 = await runP7c(mkP7c())
    t('P7c 全绿:覆盖/新鲜度/同哈希/钥匙逐字一致 四行都是 ok', r1.length === 4 && r1.every((r) => r.state === 'ok') && r1.some((r) => r.id === 'P7c·备份加密钥匙' && r.detail.includes('逐字一致')))
    const r2 = await runP7c(mkP7c({ cloudKey: hexKey('b') }))
    t('P7c 钥匙不一致(换过钥匙忘更新网盘)⇒ finding,不得冒绿', r2.find((r) => r.id === 'P7c·备份加密钥匙')?.state === 'finding' && r2.find((r) => r.id === 'P7c·备份加密钥匙')?.detail.includes('不一致'))
    const r3 = await runP7c(mkP7c({ localKey: null }))
    t('P7c 本机钥匙取不到 ⇒ 钥匙行 undetermined(不判红也不冒绿)', r3.find((r) => r.id === 'P7c·备份加密钥匙')?.state === 'undetermined')
    const r4 = await runP7c(mkP7c({ repFiles: [] }))
    t('P7c 副本缺配置包 ⇒ 覆盖 finding,新鲜度/同哈希 undetermined', r4.find((r) => r.id === 'P7c·配置包覆盖')?.state === 'finding' && r4.find((r) => r.id === 'P7c·配置包新鲜度')?.state === 'undetermined' && r4.find((r) => r.id === 'P7c·配置包同哈希')?.state === 'undetermined')
    const r5 = await runP7c(mkP7c({ repBody: 'B' }))
    t('P7c 源/副本同哈希不等 ⇒ finding(副本不是源的重拷)', r5.find((r) => r.id === 'P7c·配置包同哈希')?.state === 'finding')
  }
  // ── P7d PITR 原料(基础备份+WAL)云端副本新鲜度(2026-12-28 立)──
  {
    const mkP7d = ({ baseAgeH = 1, walAgeH = 0.1, noBase = false, noWal = false } = {}) => {
      const b = mkdtempSync(join(scratchRoot(), 'ops-p7d-'))
      if (!noBase) {
        const d = join(b, 'prod-base', 'ihui_base_20261228_000000')
        mkdirSync(d, { recursive: true })
        const t = (Date.now() - baseAgeH * 3600000) / 1000
        utimesSync(d, t, t)
      }
      if (!noWal) {
        const f = join(b, 'prod-wal', '0000000100000023000000E0.enc')
        mkdirSync(dirname(f), { recursive: true })
        writeFileSync(f, 'x')
        const t = (Date.now() - walAgeH * 3600000) / 1000
        utimesSync(f, t, t)
      }
      return b
    }
    const r1 = checkPitrReplicaPresence({ replicaRoot: mkP7d(), now: Date.now() })
    t('P7d 基础备份 1h / WAL 6 分钟 ⇒ 两行 ok', r1.length === 2 && r1.every((r) => r.state === 'ok'))
    const r2 = checkPitrReplicaPresence({ replicaRoot: mkP7d({ baseAgeH: 9 * 24, walAgeH: 5 }), now: Date.now() })
    t('P7d 基础备份超 8 天 / WAL 超 2h ⇒ 两行 finding', r2.every((r) => r.state === 'finding'))
    const r3 = checkPitrReplicaPresence({ replicaRoot: join(mkP7d({ noBase: true, noWal: true }), 'nope'), now: Date.now() })
    t('P7d 副本目录取不到 ⇒ 两行 undetermined(不冒绿也不判红)', r3.every((r) => r.state === 'undetermined'))
    const r4 = checkPitrReplicaPresence({ replicaRoot: null, now: Date.now() })
    t('P7d 网盘根解析不到 ⇒ 两行 undetermined', r4.every((r) => r.state === 'undetermined'))
  }
  // ── P7e 密钥托管行对账(2026-12-28 立)──
  {
    const b = mkdtempSync(join(scratchRoot(), 'ops-p7e-'))
    const devEnv = join(b, 'dev')
    const dataDir = join(devEnv, 'ihui-prod', 'apps', 'ai-service', 'data')
    mkdirSync(dataDir, { recursive: true })
    const ck = 'k'.repeat(44)
    writeFileSync(join(dataDir, 'checkin_fernet_key'), ck)
    const pk = Buffer.from('p'.repeat(32), 'ascii')
    writeFileSync(join(dataDir, 'credentials_key'), pk)
    const ckFp = createHash('sha256').update(ck).digest('hex').slice(0, 32)
    const pkFp = createHash('sha256').update(pk).digest('hex').slice(0, 32)
    const qOk = (sql) => (sql.includes('checkin') ? ckFp : pkFp)
    const e1 = checkKeyEscrowPresence({ devEnv, query: qOk })
    t('P7e 托管行指纹与本地现用钥一致 ⇒ 两行 ok', e1.length === 2 && e1.every((r) => r.state === 'ok'))
    const e2 = checkKeyEscrowPresence({ devEnv, query: () => '' })
    t('P7e 托管表没有行 ⇒ 两行 finding', e2.every((r) => r.state === 'finding'))
    const e3 = checkKeyEscrowPresence({ devEnv, query: () => 'deadbeef'.repeat(4) })
    t('P7e 托管行指纹对不上现用钥 ⇒ 两行 finding', e3.every((r) => r.state === 'finding'))
    const e4 = checkKeyEscrowPresence({ devEnv, query: () => { throw new Error('db down') } })
    t('P7e 库查不到 ⇒ 两行 undetermined(不误红也不冒绿)', e4.every((r) => r.state === 'undetermined'))
    const e5 = checkKeyEscrowPresence({ devEnv: join(b, 'no-dev-env'), query: qOk })
    t('P7e 本地现用钥读不到 ⇒ 两行 undetermined', e5.every((r) => r.state === 'undetermined'))
  }
  t('装车锁:P7 / P7c / P7d / P7e 副本与托管巡检必须真住在 patrol 装配里', (() => {
    const src = readFileSync(join(SELF_DIR, 'check-ops-patrol.mjs'), 'utf8')
    return patrolWiringGaps(patrolAssemblyText(src), ['P7', 'P7c', 'P7d', 'P7e']).length === 0
  })())
  let pass = 0
  for (const c of cases) {
    console.log(`${c.pass ? '✅' : '❌'} ${c.name}`)
    if (c.pass) pass += 1
  }
  console.log(`—— 自检 ${pass}/${cases.length}`)
  return pass === cases.length ? 0 : 1
}

/**
 * 装车锁的**判据本体**(2026-10-08 批次 J 收口,AGENTS §22c / 守门 191 的 F1 靶子)。
 *
 * 这一维原先散在本文件 `--self-test` 的三格里,而镜像测试 T26/TP4/TP7 又把同样的锚点各抄了
 * 一遍 —— 两份清单必漂开(§22c 的成因原话):漂开的表现是 patrol 里真摘掉一行接线,而门自检仍绿、
 * 测试仍绿,因为两边各自数的是自己那份名单。锚点名单与取景只留这里一份,两侧都调它裁定。
 *
 * 位置是**刻意的**:必须在 `patrol` 与 `loadAdjudications` 之后。装配段按**首次出现**取景,
 * 名单若写在那之前,`indexOf` 会先命中名单自己的声明行,窗口就会把名单算成"已接线"。
 */
const PATROL_ASSEMBLY_FROM = 'export async function patrol'
const PATROL_ASSEMBLY_TO = 'export function loadAdjudications'

/** 接线锚点:每条都是 patrol **装配段**里必须出现的一次调用(不是函数定义),摘掉即报这一格。 */
const PATROL_WIRING = [
  { id: 'P7', needle: 'checkBackupReplicaPresence(', why: 'P7 日常 .dump 副本巡检没接线 ⇒ 云副本断了没人知道' },
  { id: 'P7c', needle: 'checkConfigBackupReplicaPresence(', why: 'P7c 配置小包/备份钥匙云端副本巡检没接线 ⇒ 换机缺密钥没人知道' },
  { id: 'P7d', needle: 'checkPitrReplicaPresence(', why: 'P7d PITR 原料(基础备份+WAL)云端副本新鲜度没接线 ⇒ 换机只能回 03:00 日常备份' },
  { id: 'P7e', needle: 'checkKeyEscrowPresence(', why: 'P7e 密钥托管行对账没接线 ⇒ 托管行被清/换钥没人喊，换机才断' },
  { id: 'P11', needle: 'checkPromtoolRules(', why: 'P11 写了没接线 = 没有这台尺子' },
  { id: 'P8', needle: 'checkUndeliveredAlertMarkers()', why: 'P8 未送达标记没进巡检 ⇒ 投递失败没人知道' },
  { id: 'P9', needle: 'await checkMailChannelLiveness(', why: 'P9 写了没接线 = 没有这台尺子' },
  { id: 'P12', needle: 'await checkHeadTypecheckLanded(', why: 'P12 写了没接线 = HEAD 面类型层仍然没人主动看（G-181 那格）' },
  { id: 'P10', needle: 'checkUndeliveredAlertDebt(', why: 'P10 写了没接线 = 没有这台尺子' },
  {
    id: 'P10-registry',
    needle: 'checkDebtConditionRegistry(',
    why: '登记覆盖尺子没接线 = 漏登记读数件又回到"永久静默 unknown"（登记表成为新单点）',
  },
  { id: 'P10-ack-read', needle: 'loadDebtAcks()', why: '裁决台账没人读 ⇒ 这条队列没有死亡机制,会一路红到有人删判据' },
  { id: 'P10-ack-feed', needle: 'acks: debtAcks.entries', why: '读了台账却不喂给判据 ⇒ "已裁"在账面上永远不生效' },
  { id: 'ledger-read', needle: 'loadAdjudications(', why: 'patrol 没读台账 ⇒ 台账成了没人读的装饰' },
  { id: 'ledger-apply', needle: 'applyAdjudications(', why: 'patrol 没调降级 ⇒ 台账成了没人读的装饰' },
  { id: 'ledger-bucket', needle: 'adjudicated', why: '降级结果没单独成档 ⇒ 已裁的行仍被计进红档(一条债计两次)' },
]

/** 取景 patrol 的装配段;取不到 ⇒ null(调用方必须按"无从证明"处理,绝不静默当成已接线)。 */
function patrolAssemblyText(sourceText) {
  const s = String(sourceText ?? '')
  const from = s.indexOf(PATROL_ASSEMBLY_FROM)
  const to = s.indexOf(PATROL_ASSEMBLY_TO)
  return from >= 0 && to > from ? s.slice(from, to) : null
}

/**
 * 裁定:装配段里**缺哪些**接线(返回缺项清单,不是布尔 —— 只说"没过"不说哪儿没过的尺子没人能修)。
 * 装配段取不到 ⇒ 全数列为缺项:取不到正文不等于通过(本仓最贵的假绿就是这一型)。
 */
function patrolWiringGaps(assemblyText, ids = null) {
  const want = Array.isArray(ids) ? PATROL_WIRING.filter((w) => ids.includes(w.id)) : PATROL_WIRING
  if (typeof assemblyText !== 'string' || assemblyText === '') {
    return want.map((w) => ({ id: w.id, why: `${w.why}(patrol 装配段取不到 ⇒ 无从证明已接线)` }))
  }
  return want.filter((w) => !assemblyText.includes(w.needle)).map((w) => ({ id: w.id, why: w.why }))
}

/** §22d 标准形态:只有被直接 node 执行才跑 CLI,被测试 import 时零副作用。 */
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code
    })
    .catch((e) => {
      console.error(`❌ 巡检脚本自身异常(不是仓库结论):${e?.message}\n${e?.stack}`)
      process.exitCode = 2
    })
}

export const __test__ = {
  measureDir,
  // "线上此刻"两条 oracle 的取材根解析器(2026-10-30 补挂):此前**零测试覆盖**，于是
  // devEnvRoot 双形态把 prod checkout 挡在探测面外时没人发现 —— 镜像测试用这里的实现判，
  // 不得在测试里再抄一份候选序(§22c)。
  prodCheckoutRoot,
  prodDeployLoopLog,
  growthRow,
  SCRUB_TEMP_FIXTURES_ROUTE,
  SYSTEM32_SUBDIR,
  CALLSITE_SHAPE,
  systemExePaths,
  resolveSystemExe,
  heartbeatRecord,
  ageVerdict,
  parseLastSync,
  LIMITS,
  patrol,
  selfTest,
  checkDeployLoopOutcome,
  checkRulesLoaded,
  parseAlertRules,
  metricRefsFromExpr,
  scanInertAlertRules,
  checkInertAlertRules,
  // P7 的构造面入口:镜像测试(import __test__)必须复用同一把尺子,不得在测试里重写判定(§22c)。
  checkBackupReplicaPresence,
  checkConfigBackupReplicaPresence,
  checkPitrReplicaPresence,
  checkKeyEscrowPresence,
  listDumpFiles,
  sha256File,
  P7_BOUNDARY_NOTE,
  // 裁决台账同一条理由:降级动作与它的四条分支都由这里那一份实现判,测试不得再抄一份。
  loadAdjudications,
  applyAdjudications,
  // P5 备份产出(逐库)与 P8 未送达标记同此规矩:镜像测试用这里的实现判,不得在测试里重写一遍。
  heartbeatRows,
  checkUndeliveredAlertMarkers,
  // P9 / P10 同一条规矩:镜像测试引这里的实现判,不得在测试里再抄一份"什么算未判定"
  // —— 两处各写一遍必然漂开,而漂开的表现是把"没判"读成"可用"(§22c / 守门 118 同族)。
  parseProbeOutput,
  mailProbeDue,
  mailProbeRow,
  checkMailChannelLiveness,
  loadDebtAcks,
  ackCoversDebt,
  debtAnchor,
  checkUndeliveredAlertDebt,
  // P10 登记覆盖(2026-11-04):读数件名式/登记表/判据本体都从这里出口 —— 镜像测试只许 import 判,
  // 不得在测试里另拼一份 `${kind}-sync-task-last.json`(§22c 同一条理由)。
  DEBT_CONDITION_READERS,
  debtConditionFileName,
  readDebtCondition,
  inspectDebtConditionRegistry,
  checkDebtConditionRegistry,
  // P11 同一条规矩:镜像测试引这里的实现判"三态与不把未判定读成红",不得重抄。
  checkPromtoolRules,
  // 装车锁同一条规矩(§22c):锚点名单与装配段取景只住在这里,门自检与镜像测试都调它裁定。
  PATROL_WIRING,
  patrolAssemblyText,
  patrolWiringGaps,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
