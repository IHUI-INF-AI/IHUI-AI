#!/usr/bin/env node
// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/* eslint-disable no-console -- CLI 工具,需 console 输出诊断信息 */
/** 〈原 36 行头注已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-24.md#git-guardian-L7〉 git-guardian.mjs — `.git` 存活守护 + 秒级自愈(2026-09-12 立)。 */
import { finiteNumberOrNull, sleepSync, isDryRunChannelReady, packAllRefs } from './lib/script-utils.mjs'
import { resolveNssmExe } from './lib/nssm-path.mjs'
import { isNestedRef } from './lib/git-paths.mjs'
import { LOG, log as guardianLog, makeRetryStamper, makeTickStamper } from './lib/git-guardian-log.mjs'
export const log = guardianLog
export { sleepSync }
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import {
  appendFileSync,
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename, dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

import { buildAlertIdentity, watchPushDivergence } from './lib/push-divergence-watch.mjs'
import { resolvePowerShell } from './lib/pwsh-bin.mjs'
// 冷却量级与决定器同源(§0.6):本腿只问"上一次真派生是否已过冷却",不另造一个时钟。
import { decideDevDbRotation, DEV_DB_ROTATION_COOLDOWN_MS } from './lib/dev-db-rotation-policy.mjs'
// 窗口探测判据单源(§0.6):巡检腿与被派生的器物必须问同一把尺,各写一份必然漂移。
import { liveServicePorts } from './rotate-local-dev-db-password.mjs'
// 轮级互斥(2026-11-02):daemon 与 2 分钟计划任务双跑的唯一闸。原子创建 + 死 pid 墓碑回收 +
// mtime 心跳;活进程的锁绝不偷。`IHUI_GUARDIAN_LOCK_MODE=off` 可整体回滚。
import {
  DEFAULT_STALE_MS,
  acquireGuardianLock,
  heartbeatGuardianLock,
  releaseGuardianLock,
  startHeartbeatGuardianLock,
} from './lib/guardian-lock.mjs'

/** 单步最长阻塞上限：小程序产物重建 45min（器物内部 25+8+8）；其余长腿 32/30/20/12/10min。 */
const MAX_BLOCKING_STEP_TIMEOUT_MS = 45 * 60 * 1000
/** 可被 env 放大的长腿：阈值必须跟着抬，否则一次合法长步骤就会把自己判成 `stale-alive`。 */
const STEP_TIMEOUT_ENV_KEYS = [
  'IHUI_MINIAPP_STYLE_TIERS_TIMEOUT_MS',
  'IHUI_RN_STYLE_TIERS_TIMEOUT_MS',
  'IHUI_WEB_STYLE_TIERS_TIMEOUT_MS',
  'IHUI_CROSS_END_SHELL_TIMEOUT_MS',
  'IHUI_HAND_UPGRADE_TIMEOUT_MS',
  'IHUI_IOS_RELAY_TIMEOUT_MS',
  'IHUI_TEMP_SCRUB_TIMEOUT_MS',
]
/** 当前轮持有的锁：长步骤内部据此续心跳，不改调用点签名（同文件里有别人的镜像断言）。 */
let activeRoundLock = null

/**
 * stale 阈值必须**大于最长单步 timeout** —— 否则一个合法的 45min 子步骤会把锁判成 `stale-alive`。
 * 默认 5min 是下限，长步骤抬到 46min；`IHUI_GUARDIAN_STALE_MS` 可覆盖下限（不能低于 max(5min, 最长单步+60s)）。
 */
function roundStaleMs() {
  const env = Number(process.env.IHUI_GUARDIAN_STALE_MS)
  const base = Number.isFinite(env) && env > 0 ? env : DEFAULT_STALE_MS
  const step = STEP_TIMEOUT_ENV_KEYS.reduce((max, k) => {
    const v = Number(process.env[k])
    return Number.isFinite(v) && v > max ? v : max
  }, MAX_BLOCKING_STEP_TIMEOUT_MS)
  return Math.max(base, step + 60_000)
}

function bindRoundLock(handle) {
  activeRoundLock = handle && handle.ok && !handle.disabled ? handle : null
  return activeRoundLock
}

/** 长步骤完成点立即续一次 mtime;失锁只停用本轮句柄,交给 tick/main 的重取逻辑。 */
function beatRoundLock() {
  if (!activeRoundLock) return
  const r = heartbeatGuardianLock(activeRoundLock)
  if (!r.ok && r.lost) activeRoundLock = null
}

import { auditLintStagedPins as pinsAudit } from './lib/lint-staged-pin-audit.mjs'
import { rotateAppendLog } from './lib/log-rotation.mjs'
// 会话全文落盘腿(第 4 格·观测腿,2026-11-01 立)的过期回收:保留期判据全在 lib(单一真相源),本处只取盘 + 调判据 + 留声 + 删。
import { decideRetention, isTranscriptName, TRANSCRIPT_DIR } from './lib/session-transcript.mjs'
import { runRegistrySyncHealth } from './lib/registry-sync-audit.mjs'
import { createHash } from 'node:crypto'
import { homedir, hostname } from 'node:os'
import { isInteractiveUserHome } from './check-home-junctions.mjs'
import { judgeTaskForm, taskFormAcceptable } from './lib/schtasks-form.mjs'
// §0.6 单一真相源:PowerShell 解释器候选复用 check-service-binary-paths 的出口,禁抄第二份。
// 2026-10-25 立:本机的 schtasks.exe 在程序黑名单里 —— spawn 它不是报错,而是**把本 node 进程
// 连同守护本身一起杀掉**(RC=143 = 128+SIGTERM,try/catch 救不了)。计划任务的存在性与
// XML 改走 Get-ScheduledTask / Export-ScheduledTask,形态判据仍是 lib/schtasks-form.mjs 那一份。
import { pickPowerShell } from './check-service-binary-paths.mjs'
// P5 云同步自愈腿曾静态引用 ./heal-baidu-sync.mjs 与 ./cloud-sync/heal-cloud-sync.mjs:两枚模块
// 从未入库(2026-11-01 现读:全仓 0 命中、git 历史 0 枚添加)⇒ 静态 import 让守护在加载期就
// ERR_MODULE_NOT_FOUND,整个自愈层停摆。要复活这条腿必须先把模块本体落进仓里再补 import。
// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l38(门 103 C1 收口)〉首意: 死值分流必须与 `git-refs-heal.mjs` **共用同一份实现**。本文件原先有一份同名同实现的私有
import { splitDeadRefs, objectExists } from './git-refs-heal.mjs'
import {
  HOME_HEAL_FIXER_TIMEOUT_MS,
  HOME_HEAL_TTL_MS,
  healLockDecision,
  healLockText,
} from './lib/home-heal-lock.mjs'
import { parseScrubReport, tempScrubDue } from './lib/git-guardian-temp-sweepers.mjs'
import {
  resolveGitBin,
  gitVersion,
  resolveWorktree,
  resolveGitdir,
  parseGitdirPointer,
  needsGitdirPointer,
  resolveBackupDir,
  gitdirArchivePath,
  brokenRefsFromSnapshot,
} from './lib/gitdir.mjs'
// 凭据形状脱敏的**唯一实现**住在 lib(G-334 / G-400):本文件原先自带一份逐字相同的副本,
// 两份实现必漂移是本仓记过最多次的失效型,而这一族的失败形态是安静的 —— 漂了的一侧只会让
// 某些告警少打码或多打码,没有任何门会喊。`redactChildOutput` 在本文件里已不再有实现。
import { redactChildOutput } from './lib/secret-shape-redact.mjs'
// AI 自进化调度层(第 0 期)的接线锚点:取票面/闸门/台账/锁全部 import 自器物本身(§0.6 单一真相源),
// 派发层不另写"什么算可派/今日已派几轮/成本还剩多少"的第二份判据 —— 两处各算一次必漂移。
import {
  COST_LEDGER as AE_COST_LEDGER,
  DISPATCH_ARGS as AE_DISPATCH_ARGS,
  LEDGER as AE_LEDGER,
  LOCK_FILE as AE_LOCK_FILE,
  PLAN_TASKS as AE_PLAN_TASKS,
  isPidAlive as isAutoEvolvePidAlive,
  loadGates as loadAutoEvolveGates,
  matchWhitelist as matchAutoEvolveWhitelist,
  parseTicketRows as parseAutoEvolveTicketRows,
  todayKey as autoEvolveTodayKey,
} from './auto-evolve.mjs'
import {
  evaluate as evaluateCostBudget,
  loadCaps as loadCostCaps,
  parseLedger as parseCostLedger,
} from './cost-breaker.mjs'
// 公网探测的**告警身份归一**住在尺子那侧(§0.6 单一真相源,2026-10-17 立):派发层只负责把它填进
// dedupKey,不再自己拼含计数的身份。模块有 §22d 直跑守卫,import 不会触发采样。
import { classifyAlertIdentity } from './check-public-path-probe.mjs'
import { auditProdForeignWork } from './git-guardian-prod-foreign.mjs'
// G-24 事故归档回收器的调度接线臂(2026-10-26,席位 goal-20261026-b14r3):dry-run 只判不删、
// 开关面默认关、读数写日志通道留痕;实现单源在 lib(守门 103 C1 行数上限,主文件只留挂点)。
import {
  archiveGcDryRun,
  archiveGcArmDue,
  loadArchiveGcArmConfig,
  parseArchiveGcSummary,
} from './lib/git-guardian-archive-gc.mjs'
// G-50 DevEnv 搬迁「探测器找静默窗口自动执行」的调度接线(2026-10-28):器物本体
// (scripts/devenv-migrate.mjs)与镜像测试早已在,唯独没有派发点 ⇒ 按 §0.9「造好没装车
// = 没有」票面不成立。窗口三态/待做盘点/apply 判据全部 import 自本体(§0.6 单一真相源),
// 本文件只挂点:默认只 probe 留痕,真搬须 scripts/data/devenv-migrate-arm.json enabled=true。
import { devenvMigratePatrol } from './devenv-migrate.mjs'
// 告警投递降噪策略(2026-11-02):规则表在 scripts/data/alert-delivery-policy.json,本层只读不改判据。
// 目的:把「同一环境类告警族」的寄信窗口拉长到 24h 并汇总抑制次数,而不是逐封轰炸(§5e-1)。
import {
  ALERT_DELIVERY_POLICY_FILE as ALERT_POLICY_REL,
  STANDING_REMINDER_DEFAULT_MS,
  loadAlertDeliveryPolicy,
  matchAlertDeliveryPolicy,
} from './lib/alert-delivery-policy.mjs'

// 纯判据层(2026-10-21 原样搬出:守门 103 C1 行数上限;实现单源在 lib/git-guardian-pure.mjs)
import {
  NOTIFY_DEFAULT_WINDOW_MS,
  NOTIFY_DEFAULT_FAIL_COOLDOWN_MS,
  alertFingerprint,
  stableAlertFingerprint,
  parseNotifyState,
  shouldAlert,
  withAlertMark,
  maskEmail,
  notifyWindowMs,
  notifyFailCooldownMs,
  notifyClassMinIntervalMs,
  alertHeldTier,
  noteUndeterminedStreak,
  clearUndeterminedStreak,
  judgeRefsHealth,
  homeHealDue,
  classifyMergeLossOutcome,
  parseMergeLossCount,
} from './lib/git-guardian-pure.mjs'
// worktree 自动回收调度层(2026-10-30):判据/执行在 scripts/agent-worktree.mjs --reap,
// 本层只负责节流与结论落日志(归属纪律同 TEMP 清扫)。
import { reapWorktrees } from './lib/git-guardian-worktree-reap.mjs'
// 自陈述版本的判定口径:本进程 import 闭包单源(§0.6 不在守护里再拼一份 import 解析)
import { relativeImportClosure } from './lib/scratch-module-closure.mjs'
// 回收站「到期清理」调度层(2026-11-05 立,goal-b49 W7 未竟 1):判据与执行全在端内
// (apps/cli/src/tools/trash-prune-entry.ts + packages/shared/src/delete-guard/),
// 本层只负责 24h 节流地派生它、读它那一行结论、并把「自动退休」这一档寄到人通道。
import { sweepTrashExpiry } from './lib/git-guardian-trash-expiry.mjs'
// 「远端分支现在在哪」的唯一取法(ls-remote 当次真值);收编腿的基线让路判据不许拿
// 会被宿主清理层删掉的跟踪 ref 落槌(§5b)。
import { resolveRemoteHead } from './lib/face-reader.mjs'
// 全局写锁落点的唯一真相源(§0.6):2026-11-14 起锁从 <gitDir> 迁到仓内 .ihui-agent/state。
import { resolveWriteLockDir } from './lib/git-dir-boundary.mjs'
import { fetchHeadMain } from './lib/fetch-head.mjs'

// 对外出口与搬出前保持一致(原先这些是 export function;实现已单源到 lib,这里只做原路径再导出)。
export {
  alertFingerprint,
  stableAlertFingerprint,
  parseNotifyState,
  shouldAlert,
  withAlertMark,
  maskEmail,
  alertHeldTier,
  notifyClassMinIntervalMs,
  noteUndeterminedStreak,
  clearUndeterminedStreak,
  judgeRefsHealth,
  homeHealDue,
  classifyMergeLossOutcome,
  parseMergeLossCount,
}

// 工作树 / 真实 gitdir / 备份目录动态解析(不再硬编码 D: 盘;见 scripts/lib/gitdir.mjs 2026-09-15)
export const WORKTREE = resolveWorktree()
const GITDIR = resolveGitdir(WORKTREE)
const BACKUP = resolveBackupDir(WORKTREE)
// ── 长期派生检出寿命闸(Y-71,唯一生产本体)───────────────────────────────────────
// 镜像测试:`scripts/tests/git-guardian-worktree-age.test.mjs` + `...-derive.test.mjs`(两枚都只 import 本处,不复制判据)。
// 双轴口径:静默(距 mtime)>= 24h 只 warn;账龄(距出生时刻与 git 元数据里较新者)>= 48h 才判长期滞留。
// 阈值 env 可覆盖(判据不写死盘符);取不到 stat ⇒ NaN ⇒ 双轴都不判(未判定不冒红,§0.3)。
const WORKTREE_STALE_SILENT_MS = Number(
  process.env.IHUI_WORKTREE_REAP_STALE_SILENT_MS || 24 * 60 * 60 * 1000,
)
const WORKTREE_STALE_AGE_MS = Number(
  process.env.IHUI_WORKTREE_REAP_STALE_AGE_MS || 48 * 60 * 60 * 1000,
)

/** @returns {{staleBySilent:boolean, staleByAge:boolean, silentMs:number, ageMs:number}} */
export function assessWorktreeAge(entry = {}, now = Date.now()) {
  // 孤儿壳(git worktree prune 可清)不走寿命判据
  if (entry.exists === false)
    return { staleBySilent: false, staleByAge: false, silentMs: NaN, ageMs: NaN }
  const mtime = Number(entry.mtimeMs)
  const silentMs = Number.isFinite(mtime) ? now - mtime : NaN
  // 账龄取 birthtime 与 git 元数据里**较新**的那个,不冤枉刚复用的在飞检出
  const bases = [Number(entry.birthtimeMs), Number(entry.gitAgeMs)].filter((v) => Number.isFinite(v))
  const ageMs = bases.length ? now - Math.max(...bases) : NaN
  return {
    staleBySilent: Number.isFinite(silentMs) && silentMs >= WORKTREE_STALE_SILENT_MS,
    staleByAge: Number.isFinite(ageMs) && ageMs >= WORKTREE_STALE_AGE_MS,
    silentMs,
    ageMs,
  }
}

/**
 * `git worktree list --porcelain` 文本 → 行对象。fsProbe 缺省 ⇒ exists=true(不猜"不存在")。
 * @returns {Array<{path:string, head:string, branch:string, detached:boolean, bare:boolean, exists:boolean}>}
 */
export function parseWorktreeListPorcelain(text, fsProbe = null) {
  const src = String(text ?? '')
  if (!src.trim()) return []
  const chunks = []
  let cur = []
  for (const line of src.split(/\r?\n/)) {
    if (line.trim() === '') {
      if (cur.length) {
        chunks.push(cur)
        cur = []
      }
      continue
    }
    cur.push(line)
  }
  if (cur.length) chunks.push(cur)
  const rows = []
  for (const chunk of chunks) {
    const row = { path: '', head: '', branch: '', detached: false, bare: false }
    for (const line of chunk) {
      const t = line.trim()
      if (t.startsWith('worktree ')) row.path = t.slice(9)
      else if (t.startsWith('HEAD ')) row.head = t.slice(5)
      else if (t.startsWith('branch ')) row.branch = t.slice(7)
      else if (t === 'detached') row.detached = true
      else if (t === 'bare') row.bare = true
    }
    if (!row.path) continue
    const probe = typeof fsProbe === 'function' ? fsProbe(row.path) : null
    row.exists = probe && probe.exists === false ? false : true
    if (probe && Number.isFinite(Number(probe.mtimeMs))) row.mtimeMs = Number(probe.mtimeMs)
    if (probe && Number.isFinite(Number(probe.birthtimeMs))) row.birthtimeMs = Number(probe.birthtimeMs)
    rows.push(row)
  }
  return rows
}

// ── 守护暂停标记(P0-1 封口票 2026-11-09)──────────────────────────────────────────
// 立因:守护只扫"启动它的那块盘"(WORKTREE=resolveWorktree()),此前没有任何跳过名单 ⇒
// 要封一块盘只能停服务+禁任务,恢复时一重启就复活(交接实测:06:30 与 08:30 各抢落一次)。
// 新增盘级标记:`.ihui-agent/state/guardian-pause.json` 存在 ⇒ 守护(一次性轮次与常驻 tick
// 两个承载体)不执行任何副作用腿;删标记即恢复,零重启。标记内容供人读/审计,不参与判定;
// 标记存在但读不懂 ⇒ 照停(fail-closed,绝不把"读不到"当"没暂停")。
const GUARDIAN_PAUSE_FILE = join('.ihui-agent', 'state', 'guardian-pause.json')
export function guardianPauseState(root) {
  let raw
  try {
    raw = readFileSync(join(root, GUARDIAN_PAUSE_FILE), 'utf8')
  } catch (e) {
    if (e && e.code === 'ENOENT') return { paused: false, why: '' }
    return {
      paused: true,
      why: `暂停标记读取异常(${e && e.code ? e.code : String(e)}) ⇒ fail-closed 停`,
    }
  }
  let why = '暂停标记存在(内容不可解析 ⇒ fail-closed 停)'
  try {
    const j = JSON.parse(raw)
    why = [j && j.reason, j && j.setBy, j && j.ts].filter(Boolean).join(' / ') || '暂停标记存在'
  } catch {
    /* 坏标记照停,措辞用上一行默认值 */
  }
  return { paused: true, why }
}
/** origin = GitHub SSH(仓库唯一权威源;严禁改回 https,见 AGENTS.md §5b 铁律) */
const GITHUB_SSH_URL = 'ssh://git@ssh.github.com:443/IHUI-INF-AI/IHUI-AI.git'
// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l132(门 103 C1 收口)〉首意: 2026-10-23 机主令:GitCode/Gitee **代码镜像仓早已弃用**,此处不再保留任何镜像远端常量。
const SSH_COMMAND =
  'ssh -i C:/Users/Administrator/.ssh/id_ed25519_deploy -o IdentitiesOnly=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=20'
const TASK_NAME = 'IHUI-AI git-guardian'
/**
 * 轮次游标(2026-11-07 立,RP-75 ①):本机唯一执行体是计划任务单轮,而一轮实测跨 1 小时以上
 * (> 2 分钟调度周期,故调度器每趟都被"多实例"拒掉)。轮次一旦静默死,A8 只能看见「腿黑了」,
 * 看不见「死在哪一段」—— 实测 2026-11-06T22:29Z→2026-11-07T00:53Z 有 2h24m 零日志、零痕迹。
 * 游标只在粗粒度检查点写(每轮 ≤7 次),不做逐腿埋点:逐腿写会把诊断件本身变成新的日志病害。
 */
const ROUND_CURSOR = join(WORKTREE, '.ihui-agent', 'state', 'guardian-round-cursor.json')
/**
 * 崩溃现场(2026-11-07 立,RP-75 ①):执行体是 `git-guardian-hidden.vbs` 起的**隐藏窗口**,
 * stderr 落在无人可见的窗口里 ⇒ 未捕获异常此前零痕迹。此件只记最近一次异常的
 * kind/stage/message/stack,A8 与人工都据此判「承载体死在哪个检查点」。
 */
const CRASH_LAST = join(WORKTREE, '.ihui-agent', 'state', 'guardian-crash-last.json')
/** 本轮进程启动时刻(算「一轮跑了多久」的唯一起点;游标件里逐次带上,不另存第二份) */
const ROUND_STARTED_MS = Date.now()
const POINTER = join(WORKTREE, '.git')
const EXPECTED_POINTER = `gitdir: ${GITDIR}\n`
// 嵌套 ref( depth>=2 )的期望值清单 —— gitdir 顶层文件,宿主清理不到(2026-09-12 立)
const REFS_MANIFEST = join(GITDIR, 'refs-manifest.json')

// —— 判红 → 邮件到人层(2026-09-24 立,§5e 唯一通道)——
// 此前守护判红只写 .ihui-agent/state/git-guardian.log:实测"合并吞并对账"抓到 38 个路径被合并抹掉
// 那类事,只有去翻日志的人才知道,而它的后果是**已入库功能被静默回滚**。到人一律经品牌派发器
// (apps/api/scripts/notify-deploy-failure.ts),不在本文件自拼 SMTP/Resend(守门 81 硬拦);
// 形态照抄 scripts/check-credential-health.mjs(同为 scripts/ 下 .mjs 的现役生产者)。
const NOTIFY_STATE = join(WORKTREE, '.ihui-agent', 'state', 'git-guardian-notify-state.json')
/** 投递失败标记:邮件寄不出去必须留可诊断痕迹(§5e),下一次成功投递自动清除 */
const NOTIFY_UNDEL = join(WORKTREE, '.ihui-agent', 'state', 'git-guardian-notify-UNDELIVERED.json')
/**
 * 发信台账**不在这里写**(2026-10-18 收口):账记在唯一出口
 * `apps/api/scripts/notify-deploy-failure.ts` 的 `recordMailAttempt` 上。
 * 本层原先也写一份(4 支各一行)—— 那会让每一次经我寄的信在发信量里**被数两遍**,
 * 用一个新谎替换掉旧的盲区;而生产侧的 `name`/`fp` 在出口行里已经有等价物
 * (subject 与 --alert-id),没有信息损失。
 */
const TSX_ENTRY = join(WORKTREE, 'apps', 'api', 'node_modules', 'tsx', 'dist', 'cli.mjs')
const BRAND_MAIL_SCRIPT = join(WORKTREE, 'apps', 'api', 'scripts', 'notify-deploy-failure.ts')
/** 正文临时文件目录(§15 临时物项目内;§26 服务身份 TEMP 指向不定,不得信任 os.tmpdir) */
const NOTIFY_MSG_DIR = join(WORKTREE, '.ihui-agent', 'tmp', 'git-guardian-notify')
/** 派发器单次调用墙上时钟上限:tsx 冷启 + SMTP 握手最坏叠加(同 check-credential-health 实测值) */
const NOTIFY_DISPATCH_TIMEOUT_MS = 90_000

// —— 自陈述版本(2026-11-04 立)——
// 失效形态(只读审计实证):守护是常驻内存进程,`startDaemon` 的 setTimeout 链从不重读本文件;
// 盘上 `scripts/git-guardian.mjs` / `devenv-migrate.mjs` / `check-relay-capacity-zero.mjs` 都已改过,
// 进程却还是十几小时前启动的那一枚 —— 全仓此前**没有任何判据**比对「进程启动时刻 vs 源文件 mtime」,
// 于是修复一条都没加载,而且没有任何人会知道。本格让「代码比进程新」自己喊出来。
/** 自身进程启动时刻:uptime 口径(不依赖任何被改文件,也不依赖外部 WMI 查询)。 */
const SELF_START_AT_MS = Date.now() - Math.floor(process.uptime() * 1000)
const SELF_SCAN_ROOT = join(WORKTREE, 'scripts')
/** 扫描排除面:测试夹具与 scripts/data(配置/台账恒定在变,算进"代码"会天天假红)。 */
const SELF_SCAN_SKIP_DIRS = new Set(['tests', 'data', 'node_modules'])
/** 熔断:每窗口最多 1 次自重启;**失败同样占坑**(失败不重试)。可用 env 覆盖。 */
const SELF_RESTART_BREAKER_MS = Number(
  process.env.IHUI_GUARDIAN_SELF_RESTART_BREAKER_MS || 60 * 60 * 1000,
)
const SELF_RESTART_STATE = join(WORKTREE, '.ihui-agent', 'state', 'guardian-self-restart-last.json')
const SELF_RESTART_AUDIT = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'guardian-self-restart-audit.jsonl',
)
/** 温和重启的执行器:本机既有托管是 nssm(`sc` 只认 nssm.exe 包装器)⇒ 只走 `nssm restart`。 */
const NSSM_EXE = resolveNssmExe()

// —— 收敛器收尾对齐停摆 → 到人(2026-09-25 票 O74)——
// git-sync-converge 的 alignWorktreeAfterHeadMove 失败原先"只记日志":锁被长期占用时,
// 工作区会无声地一直落后 HEAD(§12d 的静默回滚温床)。收敛器本体是一次性进程不适合发信,
// 而本守护每 2 分钟一轮、已是全部自愈告警的派发点 ⇒ 状态由收敛器写
// (.ihui-agent/state/converge-align-state.json),这里读它并按阈值喊人。
// 阈值两个数都可被 env 覆盖(IHUI_ALIGN_STALL_FAILS / IHUI_ALIGN_STALL_AGE_MS),默认 3 / 600000。
const CONVERGE_ALIGN_STATE = join(WORKTREE, '.ihui-agent', 'state', 'converge-align-state.json')
const ALIGN_STALL_DEFAULT_FAILS = 3
const ALIGN_STALL_DEFAULT_AGE_MS = 10 * 60 * 1000

// —— 自动修复的节流与熔断(2026-10-04 立,立因与两道护栏明细移 .ihui-agent/archive/AGENTS_trim-2026-10-25.md)——
// 接进本守护已有自愈链(与 heal*/healRefs 同挂点),顺序固定为**先自己修 → 修不好才喊**,两道护栏:
//   ① 节流 ALIGN_HEAL_THROTTLE_MS(对齐器单跑 40–51 秒,每 2 分钟一轮不节流会把「修」变成新负载源);
//   ② 熔断 ALIGN_HEAL_MAX_ATTEMPTS(自愈失败也要有上限,否则只是换更吵的形态)。
// 两道都可用 env 调;设 ALIGN_HEAL_DISABLED=1 可整体关掉自愈(回到纯喊人),便于取证对照。
const ALIGN_HEAL_THROTTLE_MS = Number(process.env.IHUI_ALIGN_HEAL_THROTTLE_MS || 30 * 60 * 1000)
const ALIGN_HEAL_MAX_ATTEMPTS = Number(process.env.IHUI_ALIGN_HEAL_MAX_ATTEMPTS || 3)
const ALIGN_HEAL_ATTEMPT_LOG = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'converge-align-heal-attempts.json',
)

// 〈原 24 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-25.md#guardian-l168(门 103 C1 收口)〉首意: // 通用自动修复骨架(2026-10-04 第二批,李总"要 AI 自动修"授权后立)

// 〈原 29 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-25.md#guardian-l194(门 103 C1 收口)〉首意: // 全量告警格的**自动修复分档台账**(2026-10-04 第二批,李总"要 AI 自动修"授权后立)
export const AUTO_HEAL_LEDGER = {
  'converge-align': {
    mode: 'auto',
    where: 'checkConvergeAlignStall → healConvergeAlignStall',
    why: '幂等(重复跑同形)+ 只读判据(heal-worktree-tracked 自带对齐判据)+ 无回滚需求(只改索引/工作树副本,从不 checkout 别人的未提交文件)',
  },
  'ops-patrol': {
    mode: 'auto',
    where: 'auditOpsPatrol → check-ops-patrol.mjs --apply',
    why: '派发时已带 --apply,且动作自带 .stale-<stamp> 现场归档',
  },
  'merge-addition-loss': {
    // ⚠ 2026-10-04 复核改判(历史叙述移 .ihui-agent/archive/AGENTS_trim-2026-10-25.md):
    //   该格真实形态是「只喊人 + 人来点」(union-converge --apply 由人执行),并已补对账测试。
    mode: 'manual',
    where:
      'auditMergeAdditionLoss → check-merge-addition-loss.mjs --all-new(只判);出口由人点 union-converge.mjs --apply',
    why: '代码只判不修、出口由人点(:1539 明写"自动重做合并的风险远大于收益");而 union-converge --apply 实测一次 2–13 分钟且会**改写历史合并内容** —— 误自动执行等于在不可回滚的动作上拿别人的合并赌一把(需人判)',
  },
  'service-heal': {
    mode: 'auto',
    where: 'healUnresponsiveServices → heal-unresponsive-services.mjs --apply',
    why: '派发时已带 --apply,且自带三重封顶(consecutiveRounds/cooldown/maxRestartsPerWindow)',
  },
  // 复核改判(2026-10-04):原先把 7 个动作面塞进一个复合 key、where 只写"remediate() 阶梯",
  // 而其中三项**实际不在 remediate() 内** —— 挂在 main() 健康轮次的独立调用点
  // (worktree :3667 / rootseal :3669 / junction :3672)。台账是权威清单,where 定位不准
  // 会让下一个接手的人按错位置去查。已按真实挂点拆开。
  'pointer/env/refs/head': {
    mode: 'auto',
    where: 'remediate() 分层自愈阶梯(:3218 起,health 判据不通过时进入)',
    why: '幂等 + 由 coreHealthy 健康判据驱动(本仓 :243 记过"造好没装车"的教训,判据已覆盖工作树可用性)',
  },
  worktree: {
    mode: 'auto',
    where: 'main() 健康轮次独立调用点 healWorktreeTracked()(:3667),不在 remediate() 内',
    why: '幂等(索引==HEAD 且工作区内容==某祖先版本才动),任一不成立即放过 ⇒ 不覆盖他人未提交文件',
  },
  rootseal: {
    mode: 'auto',
    where: 'main() 健康轮次独立调用点 healRootSeal()(:3669),不在 remediate() 内',
    why: '幂等(重启会清掉 junction,而第三方重建真目录只需一次启动);只在真恢复时写日志',
  },
  junction: {
    mode: 'auto',
    where: 'main() 健康轮次独立调用点 healHomeJunctions()(:3672),不在 remediate() 内',
    why: '幂等;改道树被清掉后工具会立刻在 C 盘重建实体目录,不自动补回等于逼每一次提交绕过全部守门',
  },
  'recovery-source-refresh': {
    // 2026-10-04 复核补登记(此前**漏登记** —— 台账唯一会漂的方向就是漏登记,因为
    // 新增一格的人不会想到要回来改它,而现有测试遍历的是台账自身,抓不到)。
    mode: 'auto',
    where: 'refreshRecoverySource() 自身重跑(§5b 唯一空白层,15 分钟封顶)',
    why: '已带自动重跑 + 增量追平;恢复源陈旧会让 .git 真坏时**没有可回滚的副本**,故此格必须自己先修',
  },
  'host-timezone': {
    mode: 'manual',
    why: '尺子头注明写「只读:不改时区、不写注册表、不停/启服务」,且定级要求「不得自作主张改」—— 自动改时区会影响全机所有时间戳判读,后果面远超本守护',
  },
  'env-drift': {
    mode: 'manual',
    why: '动作面是生产凭据回填。自动回填等于无人核对地改密钥;错一个值的代价远大于停摆本身,且判据只报键名不给值(脱敏要求),无法在本层完成比对',
  },
  'disk-root-hygiene': {
    mode: 'manual',
    why: '动作面是删除文件,无回滚材料;误删不可逆,属"不可逆 + 无人工确认"这一档',
  },
  'public-path': {
    mode: 'manual',
    why: '告警正文自己要求「先用 --report 确认是目标端慢/失败(而非探针机抖动)」⇒ 判红不蕴含本机可修;此时自动重启本机服务属于在错误判断上动手',
  },
  'orphan-deletion-refs': {
    mode: 'manual',
    why: '命中的是「疑似误删他人文件」,字节归属需人判(§12d 零触碰他人未提交文件);自动回滚会覆盖当前持有者的现场',
  },
  'egress-ip-drift': {
    // 2026-10-21 立档时即登记(台账唯一会漂的方向是漏登记)。
    mode: 'manual',
    why: '可整改动作在腾讯云 EdgeOne 控制台改源站那一格,而本机无 EO API 凭据(实测 D:/DevEnv/secrets/ 无 tencent/edgeone 条目)⇒ 器物只能量到漂了并到人;自动"修"在这里不存在合法形态',
  },
  'prod-foreign-work': {
    // 2026-10-21 立档时即登记(生产签出外来工作,尺子 scripts/check-prod-checkout-foreign-work.mjs)。
    mode: 'manual',
    where: 'auditProdForeignWork → check-prod-checkout-foreign-work.mjs --json(只判不修)',
    why: '生产签出里的外来改动只有两条出路——"把活落进仓"或"确认可丢",都需人判;在别人的签出上代删代提交等于覆盖他人未提交工作(§12d 零触碰),器物绝不代做',
  },
}

const CHECK_ONLY = process.argv.includes('--check')
const STATUS_ONLY = process.argv.includes('--status')
const INSTALL = process.argv.includes('--install')
const DAEMON = process.argv.includes('--daemon')


// —— RP-75 ② 单轮分片 + 断点续跑(2026-11-11 立) ——
// 现场:单轮实测跨 1h+(2026-11-07 手动轮 18min 零日志、锁 mtime 冻死),调度器每趟被
// "多实例"拒掉 ⇒ 轮永远跑不完、节流戳结构性缺失、A8 恒判 rotting。
// 分片纪律:轮按既有段界(markRoundStage 落点)切成片,单片预算 ≤120s(env 只可下调);
// 预算到即在段界让出余轮并落游标,下一轮跳过已完成段从断点续跑。
// 续跑粒度:非节流腿所在段(post-heal/post-heals)按段跳过;其余腿早已带 legThrottle 戳,
// 重跑已完成段 = 读一枚戳即过 —— 续跑由既有戳件自动达成,不另造第二份清单(A9 已判齐平,§0.6)。
// 位置纪律:本块必须排在 markRoundStage 之前 —— A11 结构锁按「markRoundStage 到下一节标记」
// 切片验只读态短路,本块的 CHECK_ONLY 守卫若落进切片会撞掉那把变异自证(2026-11-11 实测)。
/** 单片预算:票面纪律 ≤120s;IHUI_GUARDIAN_SHARD_BUDGET_MS 只可下调、不可上调。 */
export const ROUND_SHARD_BUDGET_MS = (() => {
  const n = Number(process.env.IHUI_GUARDIAN_SHARD_BUDGET_MS)
  return Number.isFinite(n) && n > 0 ? Math.min(120_000, n) : 120_000
})()
/** 分片段序:边界 = 既有 markRoundStage 段界检查点(不是第二份清单,就是分片锚点本身)。 */
export const ROUND_SEGMENT_ORDER = [
  'main:post-heal',
  'main:post-sweeps',
  'main:post-heals',
  'main:post-feedback-loop',
  'main:post-self-audit',
  'main:pre-dispatch',
  'main:post-rn-shell',
  'main:pre-round-close',
  'main:round-done',
]
let roundSegmentsDone = new Set()
/** 断点判定(纯函数,测试钉):游标属另一轮且未到 round-done ⇒ 跳过其已完成段。 */
export function planRoundResume(cursor, currentStartedAtMs, order = ROUND_SEGMENT_ORDER) {
  if (!cursor || typeof cursor.stage !== 'string' || !Array.isArray(cursor.segmentsDone)) return []
  if (cursor.stage === 'main:round-done') return []
  if (Number(cursor.startedAtMs) === currentStartedAtMs) return []
  return cursor.segmentsDone.filter((s) => order.includes(s) && s !== 'main:round-done')
}
/** 单片预算判定(纯函数,测试钉)。 */
export function shardBudgetExceeded(nowMs, roundStartMs, budgetMs = ROUND_SHARD_BUDGET_MS) {
  return nowMs - roundStartMs >= budgetMs
}
/** 轮起点:读游标,上一轮未跑完(停在段中间)⇒ 本轮跳过已完成段续跑。仅真实轮调用,--check 不落。 */
function initRoundShardResume() {
  roundSegmentsDone = new Set()
  try {
    const cur = JSON.parse(readFileSync(ROUND_CURSOR, 'utf8'))
    const done = planRoundResume(cur, ROUND_STARTED_MS)
    if (done.length > 0) {
      roundSegmentsDone = new Set(done)
      log(`⏩ 断点续跑:上一轮停在 ${cur.stage} ⇒ 本轮跳过 ${done.length} 个已完成段(${done.join(', ')}),余段按单片预算 ≤${Math.round(ROUND_SHARD_BUDGET_MS / 1000)}s 继续`)
    }
  } catch { /* 无游标/坏形态 ⇒ 从零开 */ }
}
/** 分片让出点:预算到 ⇒ 记一行日志并在段界让出余轮(游标已由 markRoundStage 落好)。 */
function roundShardYield(lastStage) {
  if (CHECK_ONLY || STATUS_ONLY) return false
  if (!shardBudgetExceeded(Date.now(), ROUND_STARTED_MS)) return false
  log(`⏳ 分片预算到(${Math.round((Date.now() - ROUND_STARTED_MS) / 1000)}s ≥ ${Math.round(ROUND_SHARD_BUDGET_MS / 1000)}s)⇒ ${lastStage} 后让出余轮,下一轮从断点段续跑(游标 .ihui-agent/state/guardian-round-cursor.json)`)
  return true
}

/**
 * 记一个粗粒度检查点(2026-11-07 立,RP-75 ①)。语义 = 「本轮活着走过这里」:
 * 崩溃后读 `.ihui-agent/state/guardian-round-cursor.json` 的最后一枚 stage,
 * 就能把「腿为什么黑」从「轮次没跑到」收敛到「轮次死在哪一段」。
 * 三条纪律:
 *  ① **写失败一律吞掉** —— 游标是诊断件,绝不能让它把巡检本身拖死(失效方向必须是"少一条线索",
 *     不是"多一次故障");
 *  ② 只在段边界写,不逐腿写(每轮 ≤7 次);
 *  ③ 不报错、不写日志行 —— 它每次都跑,写日志就把 2 分钟节流的静默面全填满了。
 */
export function markRoundStage(stage) {
  // 只记**真巡检轮次**。`--check` 是 CI 口径的只读态:它的健康分支会把 `if (!CHECK_ONLY)`
  // 那一排腿全部跳过,若照样记 `main:round-done`,等于把"一条腿都没跑"写成"跑完了"——
  // 那正是本维最不能出的假绿(§0.3)。`--status` 同理,它连 main 都不进。
  if (CHECK_ONLY || STATUS_ONLY) return
  // 2026-11-07 补:检查点顺带续一次轮级锁心跳。
  // 为什么挂在这里:`main:block-enter` 到下一个段界之间实测有 22 条腿(heal / 8 个 sweep /
  // 4 个 audit / gc / env-drift…),任一条在 I/O 争用下都可能单步跨过 180s 心跳阈值,
  // 而 A11 只看到"心跳停了"看不到"停在哪条腿上"。段界是**已经存在**的粗粒度锚点,
  // 让它顺带 beat 等于零成本把心跳点从 7 个加密,不新增任何日志行
  // (逐腿写日志会把诊断件本身变成新的日志病害 —— 见本函数头注)。
  beatRoundLock()
  try {
    mkdirSync(dirname(ROUND_CURSOR), { recursive: true })
    // RP-75 ②(2026-11-11):段界即分片完成标记 —— 先记入本轮已完成段,游标同枚带上,
    // 让"断点续跑"与"死在哪一段"共用同一份诊断件,不另造第二份清单。
    if (ROUND_SEGMENT_ORDER.includes(stage)) roundSegmentsDone.add(stage)
    writeFileSync(
      ROUND_CURSOR,
      `${JSON.stringify({
        stage,
        at: new Date().toISOString(),
        atMs: Date.now(),
        startedAtMs: ROUND_STARTED_MS,
        elapsedMs: Date.now() - ROUND_STARTED_MS,
        pid: process.pid,
        mode: DAEMON ? 'daemon' : CHECK_ONLY ? 'check' : STATUS_ONLY ? 'status' : 'round',
        segmentsDone: [...roundSegmentsDone],
      })}\n`,
      'utf8',
    )
  } catch {
    /* 游标写不下去不影响巡检 */
  }
}

// —— git 可执行文件解析:复用共享库(不依赖 PATH,服务账户如 LocalSystem 仍可定位 PortableGit) ——
// 解析结果缓存于共享库;本处仅镜像 GIT_BIN / GIT_VERSION 供日志与 status() 展示。
let GIT_BIN = null
let GIT_VERSION = null
function syncGitMeta() {
  GIT_BIN = resolveGitBin()
  GIT_VERSION = gitVersion()
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l304(门 103 C1 收口)〉首意: 每次 git 调用显式带 `-c safe.directory=*`:
const GIT_SAFE_ARGS = ['-c', 'safe.directory=*']

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l311(门 103 C1 收口)〉首意: 守护派生 git 的输出预算(256MB)。取名而不逐点写数字:`for-each-ref` 这类**整表枚举**的输出
const GIT_ENUM_MAX_BUFFER = 256 * 1024 * 1024

function git(args, allowFail = false) {
  const bin = resolveGitBin()
  if (!bin) {
    if (allowFail) return null
    throw new Error('git 不可用:候选可执行文件均不可调用')
  }
  try {
    return execFileSync(bin, [...GIT_SAFE_ARGS, '-C', WORKTREE, ...args], {
      encoding: 'utf8',
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 180000,
      windowsHide: true,
      // 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l331(门 103 C1 收口)〉首意: 2026-10-16 立:缺省 maxBuffer = 1MiB,而 `for-each-ref refs/heads refs/tags refs/remotes`
      maxBuffer: GIT_ENUM_MAX_BUFFER,
      // 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l337(门 103 C1 收口)〉首意: 2026-10-22 立:**守护的 git 派生一律不抢"可选锁"**。
      env: { ...process.env, GIT_OPTIONAL_LOCKS: '0', GIT_TERMINAL_PROMPT: '0', GCM_INTERACTIVE: 'never' },
    }).trim()
  } catch (e) {
    if (allowFail) return null
    throw e
  }
}

// 〈原 7 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l351(门 103 C1 收口)〉首意: `.git` 指针文件是否与期望一致。
function pointerOk() {
  if (!needsGitdirPointer()) {
    // 常规仓库:`.git` 即 gitdir 目录,存在即可
    return existsSync(POINTER)
  }
  try {
    return pointerContentOk(readFileSync(POINTER, 'utf8'), EXPECTED_POINTER)
  } catch {
    return false
  }
}

/** 实体 gitdir 是否具备可用骨架 */
function gitdirOk() {
  return (
    existsSync(join(GITDIR, 'HEAD')) &&
    existsSync(join(GITDIR, 'objects')) &&
    existsSync(join(GITDIR, 'refs'))
  )
}

/** git 命令视角是否可用(最终判据) */
function gitUsable() {
  const head = git(['rev-parse', 'HEAD'], true)
  return !!head
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l385(门 103 C1 收口)〉首意: 工作树视角是否可用 —— 与 gitUsable() **不是同一件事**,这一格此前无人看守。
function worktreeUsable() {
  return git(['rev-parse', '--is-inside-work-tree'], true) === 'true'
}

// 〈原 9 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l402(门 103 C1 收口)〉首意: 核心健康判据 —— main 与 daemon **共用这一份实现**(两处各写必然漂移)。
function coreHealthy(s) {
  return Boolean(s.pointerOk && s.gitdirOk && s.gitUsable && s.worktreeUsable)
}

/** 用显式 `--git-dir` 读写某个 gitdir 的 core.bare(裸档下 `-C 工作树` 这条路是走不通的) */
function readBareFlag(gitdir = GITDIR) {
  const bin = resolveGitBin()
  if (!bin) return null
  try {
    return execFileSync(
      bin,
      [...GIT_SAFE_ARGS, '--git-dir', gitdir, 'config', '--get', 'core.bare'],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 60000,
        windowsHide: true,
      },
    ).trim()
  } catch {
    return null
  }
}

function writeBareFalse(gitdir = GITDIR) {
  const bin = resolveGitBin()
  if (!bin) return false
  try {
    execFileSync(bin, [...GIT_SAFE_ARGS, '--git-dir', gitdir, 'config', 'core.bare', 'false'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 60000,
      windowsHide: true,
    })
    return readBareFlag(gitdir) === 'false'
  } catch {
    return false
  }
}

/**
 * 远端配置归一的**纯判据**(2026-12-12 立,事故驱动)。
 *
 * 立因:整份 gitdir 从备份 cpSync 恢复时,备份仓库自己的 config 一起回来。实测形态是
 * `core.bare=true` + `remote.origin.url=C:/IHUI-AI/.git`(指向 gitdir 自己)+ `mirror=true`
 * + `fetch=+refs/*:refs/*`。`healWorktreeBare` 只把 core.bare 改回 false,于是仓库
 * 「能读不能推」:HEAD/log 全正常、push/fetch 全错乱 —— 账面一片绿而双远端同源已废。
 *
 * 三条边界:
 *  ① origin **缺失时不补**:无远端的本地仓库是合法形态,乱塞 URL 等于篡改别人的仓库;
 *  ② 只认"自指"与"镜档"两型故障,正常 https/ssh 地址一律不动(哪怕不是本仓标准地址);
 *  ③ 纯函数,不碰网络、不读盘 —— 现场读数由调用方喂,镜像测试直接喂故障现场那份 config。
 */
const ORIGIN_FETCH_CANONICAL = '+refs/heads/*:refs/remotes/origin/*'

export function remoteConfigPlan({
  originUrl = null,
  originFetch = null,
  originMirror = null,
  gitdir = '',
} = {}) {
  const norm = (p) =>
    String(p || '')
      .replace(/\\/g, '/')
      .replace(/\/+$/, '')
      .toLowerCase()
  const has = Boolean(originUrl && String(originUrl).trim())
  const selfRef = has && norm(originUrl) === norm(gitdir)
  const mirror =
    String(originMirror || '')
      .trim()
      .toLowerCase() === 'true'
  const wholeRefs = String(originFetch || '').includes('+refs/*:refs/*')
  const actions = []
  if (has && (selfRef || mirror)) actions.push('origin-url')
  if (has && (mirror || wholeRefs)) actions.push('origin-fetch')
  if (has && mirror) actions.push('origin-unmirror')
  return { healthy: actions.length === 0, has, selfRef, mirror, wholeRefs, actions }
}

function readGitConfigValue(gitdir, key) {
  const bin = resolveGitBin()
  if (!bin) return null
  try {
    return execFileSync(bin, [...GIT_SAFE_ARGS, '--git-dir', gitdir, 'config', '--get', key], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 60000,
      windowsHide: true,
    }).trim()
  } catch {
    return null
  }
}

function writeGitConfigValue(gitdir, key, value) {
  const bin = resolveGitBin()
  if (!bin) return false
  try {
    execFileSync(
      bin,
      [...GIT_SAFE_ARGS, '--git-dir', gitdir, 'config', '--local', '--replace-all', key, value],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000, windowsHide: true },
    )
    return readGitConfigValue(gitdir, key) === value
  } catch {
    return false
  }
}

function unsetGitConfigValue(gitdir, key) {
  const bin = resolveGitBin()
  if (!bin) return false
  try {
    execFileSync(
      bin,
      [...GIT_SAFE_ARGS, '--git-dir', gitdir, 'config', '--local', '--unset', key],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 60000,
        windowsHide: true,
      },
    )
  } catch {
    /* 键本来就不存在 —— 目标状态已达成,不算失败 */
  }
  return readGitConfigValue(gitdir, key) === null
}

/** 执行器:读现场 → 纯判据 → 逐项写回。幂等,健康时零写盘。 */
export function healRemoteConfig({ gitdir = GITDIR } = {}) {
  const plan = remoteConfigPlan({
    originUrl: readGitConfigValue(gitdir, 'remote.origin.url'),
    originFetch: readGitConfigValue(gitdir, 'remote.origin.fetch'),
    originMirror: readGitConfigValue(gitdir, 'remote.origin.mirror'),
    gitdir,
  })
  if (plan.healthy) return true
  let ok = true
  if (plan.actions.includes('origin-url')) {
    ok = writeGitConfigValue(gitdir, 'remote.origin.url', GITHUB_SSH_URL) && ok
  }
  if (plan.actions.includes('origin-fetch')) {
    ok = writeGitConfigValue(gitdir, 'remote.origin.fetch', ORIGIN_FETCH_CANONICAL) && ok
  }
  if (plan.actions.includes('origin-unmirror')) {
    ok = unsetGitConfigValue(gitdir, 'remote.origin.mirror') && ok
  }
  log(
    `修复: origin 远端配置归一(${plan.actions.join(' / ')})` +
      ` 自指=${plan.selfRef} 镜档=${plan.mirror} 结果=${ok ? '成功' : '失败'}`,
  )
  return ok
}

// 〈原 7 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l447(门 103 C1 收口)〉首意: 把"活仓库 + 本地恢复源"两侧的 `core.bare` 一起归一为 false。
function healWorktreeBare({
  gitdir = GITDIR,
  backup = BACKUP,
  probeUsable = worktreeUsable,
  captureAudit = captureBareFlipAudit,
} = {}) {
  const liveWas = readBareFlag(gitdir)
  const backupWas = existsSync(join(backup, 'config')) ? readBareFlag(backup) : null
  if (liveWas !== 'true' && backupWas !== 'true') {
    // 裸档没翻车不等于 config 干净:整份恢复可能只带回了"origin 指向自己"这另一半(同一事故的另一种落点)
    const usableEarly = probeUsable()
    return usableEarly && healRemoteConfig({ gitdir })
  }
  // 修复**之前**先取全文指纹(healthy 路径不付这个代价);取证与这里的取样同一时刻两侧。
  const cfgBeforeLive = configFingerprint(gitdir)
  const cfgBeforeBackup = existsSync(join(backup, 'config')) ? configFingerprint(backup) : null
  // —— 取证必须在修复**之前**(2026-09-29 立)——
  // 写回 false 之后,config 的 mtime 就是"我修的那一刻"而非"别人翻车的那一刻",而当时开着的
  // 进程也大概率已经退了;先落一份现场审计,规则②(进程生日 ≈ config mtime)才有锚点。
  // 它不参与任何判定、不改退出码、不改下面的修复与日志(失败也不得拦住修复)。
  try {
    captureAudit({ gitdir, backup, liveWas, backupWas })
  } catch (e) {
    log('现场取证未落盘(不影响修复): ' + String((e && e.message) || e))
  }
  const liveOk = writeBareFalse(gitdir)
  const backupOk = backupWas === 'true' ? writeBareFalse(backup) : true
  const usable = probeUsable()
  // 同一次恢复的另一半:bare 归一了,origin 可能还指着 gitdir 自己 + mirror(2026-12-12 实拍形态)
  const remoteOk = healRemoteConfig({ gitdir })
  // G-111 机主拍板出路②:归一那一刻顺手把**前后 config 全文哈希**落进守护日志。
  // 完整 64 位而不是短前缀 —— 这条行的用途是将来与 `flip-*.json`(修复前那份取证)以及
  // 任何可疑进程的写入痕迹做**逐字比对**,截断就没法比(§1 那条"短 sha 会腐烂"说的是文档指针,
  // 这里是机器取证面,越全越好)。读不到一律印「未判定」,不印空哈希。
  const fpText = (b, a) =>
    `${b.sha256 || '未判定'}→${a.sha256 || '未判定'}(${b.bytes ?? '?'}B→${a.bytes ?? '?'}B)`
  log(
    `${usable && liveOk && backupOk && remoteOk ? '修复' : '修复失败'}: core.bare 归一为 false ` +
      `(活仓库 ${liveWas}→${readBareFlag(gitdir)},恢复源 ${backupWas}→${existsSync(join(backup, 'config')) ? readBareFlag(backup) : '无 config'})` +
      ` | 工作树可用=${usable}` +
      ` | 远端配置=${remoteOk ? '干净' : '未归一'}` +
      ` | config 全文哈希 live ${fpText(cfgBeforeLive, configFingerprint(gitdir))}` +
      (cfgBeforeBackup
        ? ` | backup ${fpText(cfgBeforeBackup, configFingerprint(backup))}`
        : ' | backup 无 config(不参与)'),
  )
  return usable && liveOk && backupOk && remoteOk
}

// 〈原 20 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l493(门 103 C1 收口)〉首意: core.bare 翻车的现场取证件(2026-09-29 立)
const BARE_AUDIT_DIR = join(WORKTREE, '.ihui-agent', 'state', 'git-bare-flip-audit')
/** 只留最新 20 份(每小时一次翻车也够看近两天,而运行态目录不得无限长) */
const BARE_AUDIT_KEEP = 20
// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l516(门 103 C1 收口)〉首意: 人读报告里"只被时间窗命中"的条目上限。真机实测一次快照 351 进程 / 83 条时间窗命中,
const BARE_AUDIT_REPORT_TIME_ONLY_CAP = 15
/** 规则②时间窗:进程生日落在 config mtime ±10 分钟内即算嫌疑人 */
const BARE_AUDIT_WINDOW_MS = 10 * 60 * 1000
/** 本维在位的日期 —— 报告里"尚无记录"必须带上它,否则读的人会把"零记录"当成"零事故" */
const BARE_AUDIT_SINCE = '2026-09-29'
/** 审计件名形状(唯一的保留判据) */
const BARE_AUDIT_FILE_RE = /^flip-[0-9A-Za-z._-]+\.json$/
/**
 * 规则①(命令行内容)的模式串 **唯一一份**。candidates 的命中判定与写进 JSON 的规则名
 * 都从这个数组推导;在任何一端再抄一份正则就是第二个真相。
 */
const BARE_AUDIT_CMD_RULES = [
  { id: 'cmdline:live-gitdir-name', re: /IHUI-AI-git-repo/i },
  { id: 'cmdline:git-repo-token', re: /git-repo/i },
  { id: 'cmdline:core-bare-arg', re: /core\.bare/i },
  { id: 'cmdline:workbuddy-portable-git', re: /\.workbuddy[\\/]+binaries/i },
]
/** 派生 PowerShell 的绝对路径候选:裸名在本机不在 PATH(计划任务/服务身份下必然落空)。
 *  pwsh 7 优先(统一解析见 lib/pwsh-bin.mjs),系统自带 powershell.exe 绝对路径兜底。 */
function resolvePowerShellBin() {
  const picked = resolvePowerShell()
  if (picked && existsSync(picked)) return picked
  const roots = []
  if (process.env.SystemRoot) roots.push(join(process.env.SystemRoot, 'System32'))
  roots.push('C:/Windows/System32')
  for (const r of roots) {
    const p = join(r, 'WindowsPowerShell', 'v1.0', 'powershell.exe')
    if (existsSync(p)) return p
  }
  return null
}

// 〈原 11 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l550(门 103 C1 收口)〉首意: 取进程清单的 PowerShell 脚本。**必须纯 ASCII**(§26:控制台代码页会把非 ASCII 命令串吃掉),
const PS_PROCESS_SNAPSHOT = [
  'try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }',
  'Get-CimInstance Win32_Process | ForEach-Object {',
  '  $cd = ""',
  '  if ($_.CreationDate) { $cd = [string]$_.CreationDate }',
  '  $cl = ""',
  '  if ($_.CommandLine) { $cl = ("" + $_.CommandLine) -replace "[\\r\\n\\t]+", " " }',
  '  $pp = ""',
  '  if ($_.ParentProcessId) { $pp = [string]$_.ParentProcessId }',
  '  Write-Output ("" + $_.Name + "|" + $_.ProcessId + "|" + $pp + "|" + $cd + "|" + $cl)',
  '}',
].join('\n')

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l574(门 103 C1 收口)〉首意: 跑一次进程快照。返回值刻意是**三态**(不是"要么数组要么空数组"):
function snapshotProcesses() {
  if (process.platform !== 'win32') {
    return {
      state: 'not-win32',
      reason: `非 win32 平台(${process.platform}),Windows 进程清单无从取`,
      stdout: '',
    }
  }
  const bin = resolvePowerShellBin()
  if (!bin) {
    return { state: 'no-powershell', reason: 'Windows PowerShell 绝对路径候选均不存在', stdout: '' }
  }
  try {
    const stdout = execFileSync(
      bin,
      [
        '-NoProfile',
        '-NonInteractive',
        '-ExecutionPolicy',
        'Bypass',
        '-Command',
        PS_PROCESS_SNAPSHOT,
      ],
      {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 20000,
        maxBuffer: 16 * 1024 * 1024,
        windowsHide: true,
      },
    )
    return { state: 'ok', reason: null, stdout: String(stdout || '') }
  } catch (e) {
    const code = e && (e.code === 'ENOENT' ? 'ENOENT' : '')
    const killed = Boolean(
      e &&
      (e.signal === 'SIGTERM' ||
        code === 'ETIMEDOUT' ||
        /timed out|ETIMEDOUT/i.test(String((e && e.message) || ''))),
    )
    if (code === 'ENOENT') {
      return { state: 'enoent', reason: `派生 ${bin} 失败(ENOENT:文件在而不可执行)`, stdout: '' }
    }
    if (killed) {
      return { state: 'timeout', reason: 'PowerShell 被本件自己的 timeout(20s)终止', stdout: '' }
    }
    return {
      state: 'failed',
      reason: `PowerShell 非零退出:${String((e && e.message) || e).split('\n')[0]}`,
      stdout: String((e && e.stdout) || ''),
    }
  }
}

// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l617(门 103 C1 收口)〉首意: 解析进程 CreationDate。**必须同时认两种形态**:
function parseProcessCreationDate(raw) {
  const s = String(raw === null || raw === undefined ? '' : raw).trim()
  if (!s) return { iso: null, ms: null }
  const m = s.match(
    /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.(\d+))?\s*(?:([+-])(\d{1,4}))?$/,
  )
  if (m) {
    if (m[8] === undefined || m[9] === undefined) return { iso: s, ms: null } // 没有偏移 ⇒ 无从定 UTC 时刻,不猜
    const frac = Number((m[7] || '0').slice(0, 3))
    let t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], Number.isFinite(frac) ? frac : 0)
    const off = Number(m[9])
    t -= (m[8] === '-' ? -off : off) * 60_000
    return { iso: new Date(t).toISOString(), ms: t }
  }
  const alt = Date.parse(s)
  if (Number.isFinite(alt)) return { iso: new Date(alt).toISOString(), ms: alt }
  return { iso: s, ms: null }
}

/**
 * 解析快照文本 —— **纯函数**,证明判据取材面的用例只喂构造面,不依赖此刻真仓的进程状态
 * (守门 103 T12 那一课:瞬时状态会让断言时对时错)。
 */
function parseProcessSnapshot(stdout) {
  const processes = []
  const malformed = []
  for (const raw of String(stdout || '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line) continue
    const parts = line.split('|')
    if (parts.length < 4) {
      malformed.push(line)
      continue
    }
    const name = parts[0].trim()
    const pid = parts[1].trim()
    const ppid = parts[2].trim()
    const created = parseProcessCreationDate(parts[3])
    // 第五段起整体是命令行:命令行自己含 `|` 时不得被切碎(切碎了就把一次 git 调用读成两条)
    const cmdline = parts.slice(4).join('|')
    processes.push({
      Name: name || null,
      ProcessId: pid !== '' && Number.isFinite(Number(pid)) ? Number(pid) : pid || null,
      ParentProcessId: ppid !== '' && Number.isFinite(Number(ppid)) ? Number(ppid) : ppid || null,
      CreationDate: created.iso,
      CommandLine: cmdline,
      // 内部字段:规则②用;不落 JSON 顶层(顶层按规格只留那五个字段名)
      __createdMs: Number.isFinite(created.ms) ? created.ms : null,
      // "命令行取不到(权限)"与"命令行确实为空"是两件事,分开报
      __cmdlineReadable: parts.length >= 5 && cmdline !== '',
    })
  }
  return { processes, malformed }
}

/** 规则①/②的嫌疑人挑选 —— 纯函数;命中任一规则即进名单,并写明是被**哪条**规则命中的 */
function selectBareFlipCandidates(processes, { anchorMs, windowMs = BARE_AUDIT_WINDOW_MS } = {}) {
  const out = []
  for (const p of processes || []) {
    const rules = []
    const cl = typeof p.CommandLine === 'string' ? p.CommandLine : ''
    for (const rule of BARE_AUDIT_CMD_RULES) {
      if (rule.re.test(cl)) rules.push(rule.id)
    }
    if (
      Number.isFinite(anchorMs) &&
      Number.isFinite(p.__createdMs) &&
      Math.abs(p.__createdMs - anchorMs) <= windowMs
    ) {
      rules.push(`time-window:within-${windowMs}ms-of-config-mtime`)
    }
    if (rules.length > 0) {
      out.push({
        Name: p.Name,
        ProcessId: p.ProcessId,
        ParentProcessId: p.ParentProcessId,
        CreationDate: p.CreationDate,
        CommandLine: cl,
        matchedRules: rules,
      })
    }
  }
  return out
}

/**
 * 这份快照到底成不成立 —— 三种"没量到"各自点名,且**空清单不得记 ok**。
 * `candidates` 为空而清单本身量到了,结论是 `ok`(那说明写入者不在清单里,是**证据**不是故障)。
 */
function bareAuditSelfCheck({
  spawn,
  processes,
  malformedCount,
  cmdlineMissing,
  timeMissing,
  anchorMs,
}) {
  const reasons = []
  if (!spawn || spawn.state !== 'ok') {
    reasons.push(
      `进程清单未取到:${spawn ? spawn.state + '(' + (spawn.reason || '未写原因') + ')' : '取数函数没有返回'}`,
    )
  }
  const count = (processes || []).length
  if (spawn && spawn.state === 'ok' && count === 0) {
    reasons.push('进程清单为空(0 行可解析)—— 空扫不得读成"已确认没有嫌疑人"')
  }
  if (cmdlineMissing > 0) {
    reasons.push(
      `${cmdlineMissing} 个进程的命令行取不到(多为权限不足:跨会话/受保护进程)⇒ 规则①对这些进程未判定`,
    )
  }
  if (timeMissing > 0) {
    reasons.push(`${timeMissing} 个进程的 CreationDate 量不到/解不出 ⇒ 规则②对这些进程未判定`)
  }
  if (malformedCount > 0) {
    reasons.push(`${malformedCount} 行形态不认(既不是有效记录也不是空行),未计入清单`)
  }
  if (!Number.isFinite(anchorMs)) {
    reasons.push('config mtime 量不到 ⇒ 规则②(进程生日落在 mtime 附近)整维未判定')
  }
  const undetermined = reasons.length > 0
  const partial = undetermined && count > 0 && spawn && spawn.state === 'ok'
  return {
    verdict: undetermined ? (partial ? 'partial' : 'undetermined') : 'ok',
    reasons,
    counts: {
      processes: count,
      malformed: malformedCount || 0,
      cmdlineMissing: cmdlineMissing || 0,
      timeMissing: timeMissing || 0,
      candidates: 0, // 由调用方补
    },
  }
}

// 〈原 9 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l742(门 103 C1 收口)〉首意: 某一侧 gitdir 的现场读数(path + bare 现值 + config 的 mtime/ctime);取不到的字段一律点名原因 */
export function configFingerprint(gitdir) {
  const configFile = gitdir ? join(gitdir, 'config') : null
  if (!configFile || !existsSync(configFile)) {
    return {
      configFile: configFile || null,
      sha256: null,
      bytes: null,
      reason: 'config 文件取不到',
    }
  }
  try {
    const buf = readFileSync(configFile)
    return {
      configFile,
      sha256: createHash('sha256').update(buf).digest('hex'),
      bytes: buf.length,
      reason: null,
    }
  } catch (e) {
    return {
      configFile,
      sha256: null,
      bytes: null,
      reason: '读 config 全文失败:' + String((e && e.message) || e),
    }
  }
}

function bareAuditSide(gitdir, { readBare = readBareFlag } = {}) {
  const configFile = gitdir ? join(gitdir, 'config') : null
  const fp = configFingerprint(gitdir)
  const side = {
    path: gitdir || null,
    configFile,
    bare: null,
    configSha256: fp.sha256,
    configBytes: fp.bytes,
    configMtime: null,
    configCtime: null,
    configMtimeMs: null,
    undetermined: [],
  }
  if (fp.sha256 === null) side.undetermined.push('config 全文哈希未判定:' + fp.reason)
  if (!configFile || !existsSync(configFile)) {
    side.undetermined.push('config 文件不存在 ⇒ bare/mtime/ctime 全部未判定(不读成"没有裸档")')
    return side
  }
  try {
    const st = statSync(configFile)
    side.configMtime = new Date(st.mtimeMs).toISOString()
    side.configCtime = new Date(st.ctimeMs).toISOString()
    side.configMtimeMs = st.mtimeMs
  } catch (e) {
    side.undetermined.push('config stat 失败:' + String((e && e.message) || e))
  }
  let v = null
  try {
    v = readBare(gitdir)
  } catch (e) {
    side.undetermined.push('读 core.bare 抛错:' + String((e && e.message) || e))
    return side
  }
  if (v === null || v === undefined)
    side.undetermined.push('core.bare 取不到(git 不可调用或键不存在)')
  else side.bare = v
  return side
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l803(门 103 C1 收口)〉首意: 保留期决策 —— **纯函数**,输入是目录条目(名字 + 是否普通文件 + 是否重解析点)。
function decideBareFlipRetention(entries, keep = BARE_AUDIT_KEEP) {
  const matched = []
  const skipped = []
  for (const e of entries || []) {
    const shapeOk = BARE_AUDIT_FILE_RE.test(String(e.name))
    if (!shapeOk) {
      skipped.push({ name: e.name, reason: '不是 flip-*.json 形状(保留期不得碰它)' })
      continue
    }
    if (e.isLink) {
      skipped.push({
        name: e.name,
        reason: '是重解析点/符号链接 —— 删它等于删链接指向的真实文件(§26 同型事故)',
      })
      continue
    }
    if (!e.isFile) {
      skipped.push({ name: e.name, reason: '不是普通文件(目录/设备),不递归不删' })
      continue
    }
    matched.push(e.name)
  }
  const sorted = [...matched].sort()
  const overflow = Math.max(0, sorted.length - Math.max(0, keep))
  return {
    delete: sorted.slice(0, overflow),
    kept: sorted.slice(overflow),
    skipped,
    overflow,
  }
}

/** 目录条目的实地读取(把 lstat 的判定与"名字形状"分开,便于纯函数取证) */
function readBareFlipEntries(dir) {
  let names = []
  try {
    names = readdirSync(dir)
  } catch (e) {
    return { entries: null, error: String((e && e.message) || e) }
  }
  const entries = []
  for (const name of names) {
    let isFile = false
    let isLink = false
    try {
      const st = lstatSync(join(dir, name)) // lstat:绝不跟随重解析点
      isLink = st.isSymbolicLink() || st.isFIFO() || st.isSocket()
      isFile = st.isFile() && !st.isSymbolicLink()
    } catch {
      isFile = false
      isLink = false
    }
    entries.push({ name, isFile, isLink })
  }
  return { entries, error: null }
}

/** 审计件名(UTC 时间戳,字典序即时间序) */
function bareAuditFileName(now = Date.now()) {
  return 'flip-' + new Date(now).toISOString().replace(/[:]/g, '').replace(/\./g, '') + '.json'
}

/** 最近一份审计件(供 --status 的 bareAudit 字段与报告入口共用);取不到一律 null 并给原因 */
function latestBareFlipAuditFile(dir = BARE_AUDIT_DIR) {
  if (!existsSync(dir))
    return { file: null, reason: '目录尚不存在(本维自 ' + BARE_AUDIT_SINCE + ' 起才在位)' }
  const { entries, error } = readBareFlipEntries(dir)
  if (error) return { file: null, reason: '读目录失败:' + error }
  const names = entries
    .filter((e) => BARE_AUDIT_FILE_RE.test(e.name) && e.isFile)
    .map((e) => e.name)
  if (names.length === 0)
    return { file: null, reason: '目录里没有 flip-*.json(不等于没翻过 —— 见报告首行)' }
  names.sort()
  return { file: names[names.length - 1], reason: null }
}

/**
 * 检出裸档那一刻的现场取证落盘。**全程 best-effort**:任何一步失败都不抛、不改修复行为,
 * 但**必须留一行可见日志**(§5e 的"失败必须响"—— 静默失败的取证等于没取证)。
 */
function captureBareFlipAudit({
  gitdir = GITDIR,
  backup = BACKUP,
  liveWas = null,
  backupWas = null,
  dir = BARE_AUDIT_DIR,
  now = Date.now(),
  runSnapshot = snapshotProcesses,
  readBare = readBareFlag,
} = {}) {
  const spawn = (() => {
    try {
      return runSnapshot() || { state: 'failed', reason: '取数函数返回空', stdout: '' }
    } catch (e) {
      return { state: 'failed', reason: '取数抛错:' + String((e && e.message) || e), stdout: '' }
    }
  })()
  const live = bareAuditSide(gitdir, { readBare })
  const backupSide = existsSync(join(backup, 'config'))
    ? bareAuditSide(backup, { readBare })
    : {
        path: backup,
        configFile: join(backup, 'config'),
        bare: null,
        configMtime: null,
        configCtime: null,
        configMtimeMs: null,
        undetermined: ['恢复源没有 config 文件(不参与 mtime 锚点)'],
      }
  const { processes, malformed } = parseProcessSnapshot(spawn.stdout)
  // 锚点取**被翻坏那一侧**的 config mtime;取不到 ⇒ 规则②整维未判定(不猜、也不记成"没有")
  const anchorMs = Number.isFinite(live.configMtimeMs) ? live.configMtimeMs : null
  const candidates = selectBareFlipCandidates(processes, { anchorMs })
  const cmdlineMissing = processes.filter((p) => !p.__cmdlineReadable).length
  const timeMissing = processes.filter((p) => !Number.isFinite(p.__createdMs)).length
  const selfCheck = bareAuditSelfCheck({
    spawn,
    processes,
    malformedCount: malformed.length,
    cmdlineMissing,
    timeMissing,
    anchorMs,
  })
  selfCheck.counts.candidates = candidates.length
  const payload = {
    schema: 'git-bare-flip-audit/v1',
    detectedAt: new Date(now).toISOString(),
    detectedBy: 'scripts/git-guardian.mjs healWorktreeBare(修复前取证)',
    repairIntent: { liveWas, backupWas },
    sides: {
      liveGitdir: { ...live, undeterminedReasons: live.undetermined },
      backup: { ...backupSide, undeterminedReasons: backupSide.undetermined },
    },
    anchor: {
      configFile: live.configFile,
      configMtimeMs: anchorMs,
      windowMs: BARE_AUDIT_WINDOW_MS,
      rule: '规则①命令行模式命中(见 cmdRules)∨ 规则②进程 CreationDate 落在 config mtime ±windowMs',
    },
    cmdRules: BARE_AUDIT_CMD_RULES.map((r) => ({ id: r.id, pattern: r.re.source })),
    processSnapshot: {
      source:
        'Get-CimInstance Win32_Process -> Name|ProcessId|ParentProcessId|CreationDate|CommandLine(CIM 原样串,由本件解析成 ISO-UTC)',
      powershellBin: resolvePowerShellBin(),
      spawnState: spawn.state,
      spawnReason: spawn.reason || null,
      count: processes.length,
      malformedLines: malformed.length,
      processes: processes.map((p) => ({
        Name: p.Name,
        ProcessId: p.ProcessId,
        ParentProcessId: p.ParentProcessId,
        CreationDate: p.CreationDate,
        CommandLine: p.CommandLine,
      })),
    },
    candidates,
    selfCheck,
  }
  try {
    mkdirSync(dir, { recursive: true })
    const file = join(dir, bareAuditFileName(now))
    writeFileSync(file, JSON.stringify(payload, null, 2), 'utf8')
    const decision = decideBareFlipRetention(readBareFlipEntries(dir).entries || [])
    for (const name of decision.delete) {
      try {
        rmSync(join(dir, name), { force: true })
      } catch (e) {
        log(`保留期清理失败(不递归、不重试别的): ${name} — ${String((e && e.message) || e)}`)
      }
    }
    log(
      `现场取证已落盘: ${basename(file)}(进程 ${processes.length} 条 / 嫌疑 ${candidates.length} 条 / 自证 ${selfCheck.verdict})` +
        (decision.delete.length ? ` | 按保留期删 ${decision.delete.length} 份旧件` : ''),
    )
    return basename(file)
  } catch (e) {
    log('现场取证未落盘(不影响修复): ' + String((e && e.message) || e))
    return null
  }
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l975(门 103 C1 收口)〉首意: **打印面**的命令行脱敏。落盘的审计件留在 `.ihui-agent/state/`(gitignored、不出机)保留原文 ——
function redactCmdlineForPrint(cl) {
  return String(cl || '')
    .replace(
      /((?:token|secret|password|passwd|api[_-]?key|access[_-]?key|authorization|bearer)[\w-]*\s*[=:]\s*)\S+/gi,
      '$1***',
    )
    .replace(/([?&](?:key|token|sig|access_token|password)=)[^&\s]+/gi, '$1***')
}

/**
 * `--bare-audit-report` 的组装 —— 纯格式化(输入是已读出的记录数组),便于零副作用取证。
 * 首行必须回答"零记录 ≠ 零事故",否则读的人会把"这里还没在位"当成"仓库从没翻过车"。
 */
function formatBareFlipAuditReport(
  records,
  { dir = BARE_AUDIT_DIR, unreadable = [], missingDir = null } = {},
) {
  const lines = []
  lines.push(`core.bare 翻车现场审计(${dir})— 保留最近 ${BARE_AUDIT_KEEP} 份`)
  lines.push(
    '提示:命令行在本报告里已对凭据值脱敏(`--password=xxx` → `--password=***`),审计件内保留原文;件在 .ihui-agent/state 下,gitignored、不出机。',
  )
  if (!records.length) {
    lines.push(
      `尚无记录(不等于没翻过 —— 守护这一维从 ${BARE_AUDIT_SINCE} 起才在位` +
        (missingDir ? ';目录本身还不存在:' + missingDir : '') +
        ')',
    )
  }
  for (const r of records) {
    const cands = Array.isArray(r.candidates) ? r.candidates : []
    let shownTimeOnly = 0
    let hiddenTimeOnly = 0
    lines.push(
      `· ${r.detectedAt || '(无 detectedAt)'} | 活仓库=${r.sides?.liveGitdir?.bare ?? '未判定'}` +
        ` 恢复源=${r.sides?.backup?.bare ?? '未判定'} | 自证=${r.selfCheck?.verdict ?? '未判定'}` +
        ` | 进程=${r.processSnapshot?.count ?? '?'} 嫌疑=${cands.length}`,
    )
    for (const c of cands) {
      // 只被规则②(时间窗)命中的条目可以很多(实测一次 351 进程里 83 条),打印面截断但
      // **必须报名**并指向件内原文 —— 静默截断与"这一族没有嫌疑人"在账面上长得一样。
      const onlyTimeWindow =
        (c.matchedRules || []).length > 0 &&
        (c.matchedRules || []).every((r) => r.startsWith('time-window'))
      if (onlyTimeWindow && shownTimeOnly >= BARE_AUDIT_REPORT_TIME_ONLY_CAP) {
        hiddenTimeOnly += 1
        continue
      }
      if (onlyTimeWindow) shownTimeOnly += 1
      lines.push(
        `    ↳ ${c.Name || '?'} pid=${c.ProcessId ?? '?'} ppid=${c.ParentProcessId ?? '?'} ` +
          `born=${c.CreationDate || '未判定'} rules=[${(c.matchedRules || []).join(', ')}]`,
      )
      const cl = redactCmdlineForPrint(c.CommandLine)
      if (cl) lines.push(`        cmd: ${cl.length > 240 ? cl.slice(0, 240) + '…' : cl}`)
    }
    if (hiddenTimeOnly > 0) {
      lines.push(
        `    …另有 ${hiddenTimeOnly} 条只被时间窗(规则②)命中的条目未打印(打印上限 ${BARE_AUDIT_REPORT_TIME_ONLY_CAP}),` +
          '全量在件内 candidates 数组里 —— 规则①的命令行命中一律逐条打印',
      )
    }
    for (const why of r.selfCheck?.reasons || []) lines.push(`    ⚠️ ${why}`)
  }
  for (const u of unreadable) lines.push(`⚠️ 无法读取(不计入结论): ${u.name} — ${u.reason}`)
  return lines.join('\n')
}

/** 读那批 JSON(只读问责入口) */
function readBareFlipAuditRecords(dir = BARE_AUDIT_DIR) {
  if (!existsSync(dir)) {
    return { records: [], unreadable: [], missingDir: '目录不存在', dir }
  }
  const { entries, error } = readBareFlipEntries(dir)
  if (error) return { records: [], unreadable: [], missingDir: error, dir }
  const records = []
  const unreadable = []
  const names = entries
    .filter((e) => BARE_AUDIT_FILE_RE.test(e.name) && e.isFile)
    .map((e) => e.name)
  names.sort()
  for (const name of names) {
    try {
      records.push({ file: name, ...JSON.parse(readFileSync(join(dir, name), 'utf8')) })
    } catch (e) {
      unreadable.push({ name, reason: String((e && e.message) || e) })
    }
  }
  return { records, unreadable, missingDir: null, dir }
}

function bareAuditReportMain(json) {
  const { records, unreadable, missingDir, dir } = readBareFlipAuditRecords()
  if (json) {
    console.log(
      JSON.stringify(
        { dir, keep: BARE_AUDIT_KEEP, since: BARE_AUDIT_SINCE, records, unreadable, missingDir },
        null,
        1,
      ),
    )
  } else {
    console.log(formatBareFlipAuditReport(records, { dir, unreadable, missingDir }))
  }
  // 目录本身读不到 ⇒ 这一维**未判定**,不得以 0 冒充"没有翻车"(exit 2 = 无法判定)
  if (missingDir && !String(missingDir).startsWith('目录不存在')) return 2
  return 0
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1071(门 103 C1 收口)〉首意: 重建 `.git` 指针文件(原子写 + 回读校验)。

/**
 * 一行 gitfile 就是几十字节;远超此体积的普通文件**不可能是合法指针**,也没必要把整份读进内存
 * 再判(2026-10-16 00:21 现场那一枚是 25,433,594 字节的 `.git`)。上限取得比 git 自己的
 * `gitfile` 余量宽得多,只为把"垃圾 blob"与"合法指针"分开,不承担精确解析。
 */
export const GITFILE_MAX_BYTES = 4096

/**
 * 「现读到的 `.git` 形态 → 指针腿该怎么处置」的**纯判据**(零 IO,可构造面取证)。
 *
 * 立因(台账票「修复面假定 `.git` 是目录」那一格):两条兜底恢复路径早在 2026-10-16 就都排在
 * `gitdirTargetSafe()` 之后了,`EEXIST … mkdir` 那一型已在 HEAD 不成立;仍然活着的是**指针腿自己**——
 * 旧 `healPointer()` 无条件 `rmSync(POINTER)` + 覆盖,于是那枚 25MB 现场会被守护**静默删掉**
 * (既没归档也没留证),违反 §5b「破坏性覆盖前必须先归档」与票面正解②。
 *
 * 五态各有一条出路,且**失效方向恒为"多要一次定向说明",绝不写成"已修好"也不写成"没救"**(§0.3/§0.10):
 *  - `absent`            ⇒ 直接落指针(没有现场可归档)
 *  - `valid-pointer`     ⇒ 直接重写(内容就是期望那一行,不可损失)
 *  - `stray-file`        ⇒ **先归档现场再落指针**;归档不成 ⇒ 拒绝覆盖
 *  - `directory`         ⇒ 拒绝动它(那是本机形态;覆盖等于删库)
 *  - `unreadable`        ⇒ **未判定**并点名原因,既不覆盖也不删
 * @param {{exists?:boolean,isDirectory?:boolean,sizeBytes?:number,pointerTarget?:string|null,preview?:string,unreadable?:boolean,reason?:string}} input
 */
export function pointerFormVerdict({
  exists = false,
  isDirectory = false,
  sizeBytes = 0,
  pointerTarget = null,
  preview = '',
  unreadable = false,
  reason = '',
} = {}) {
  if (unreadable)
    return {
      state: 'unreadable',
      action: 'refuse',
      writes: false,
      archives: false,
      why: `形态读不出来(${reason || 'stat/read 失败'}) ⇒ 未判定:不猜它是指针也不是猜它是目录,不覆盖不删,交人工`,
    }
  if (!exists)
    return {
      state: 'absent',
      action: 'write',
      writes: true,
      archives: false,
      why: '无 `.git` ⇒ 没有现场可归档,直接落指针',
    }
  if (isDirectory)
    return {
      state: 'directory',
      action: 'refuse',
      writes: false,
      archives: false,
      why: '`.git` 是目录形态 ⇒ 指针腿覆盖它等于删库',
    }
  if (sizeBytes > GITFILE_MAX_BYTES)
    return {
      state: 'stray-file',
      action: 'archive-then-write',
      writes: true,
      archives: true,
      why: `普通文件 ${sizeBytes} 字节 > gitfile 上限 ${GITFILE_MAX_BYTES} ⇒ 不可能是合法指针(2026-10-16 那枚 25,433,594 字节现场同型)`,
    }
  if (!pointerTarget)
    return {
      state: 'stray-file',
      action: 'archive-then-write',
      writes: true,
      archives: true,
      why: `普通文件而内容不含 \`gitdir:\` 行(前 40 字:${JSON.stringify(String(preview).slice(0, 40))})⇒ 形态不认识 ⇒ 按现场归档,不许直接覆盖`,
    }
  return {
    state: 'valid-pointer',
    action: 'write',
    writes: true,
    archives: false,
    why: `合法 gitfile 指针(指向 ${pointerTarget})⇒ 一行文本可由期望值复原,直接重写、不产归档`,
  }
}

/**
 * 指针腿四态到人事件的**稳定身份**(2026-11-02 补,§5e-1)。
 * 为什么按标题查表而不在调用点拼:`writeGitdirPointer` 的 notify 回调面是**两参**
 * (`git-guardian-pointer-stray.test.mjs` 的夹具自证钉死了该接线文本),第三参到不了出口;
 * 出口侧按同一张表兜底 ⇒ 身份只在这一处定义,两处不会漂。
 * 未登记的标题返回 `''` ⇒ 身份退回 name+detail 指纹,与补之前逐字相同(fail-open,不多压一封)。
 */
const GITDIR_POINTER_ALERT_KEYS = new Map([
  ['.git 形态无法判定(指针腿未判定)', 'gitdir-pointer;state=unreadable'],
  // 「落点取不到」与「落点与指针同目录」是同一个结论(拒绝覆盖),状态名相同即同一件事
  ['.git 异形现场未能归档(已拒绝覆盖)', 'gitdir-pointer;state=refused-no-archive'],
  ['.git 是指针位上的异形文件(现场已归档并落指针)', 'gitdir-pointer;state=stray-archived'],
  ['.git 异形现场归档失败(已拒绝覆盖)', 'gitdir-pointer;state=refused-no-archive;why=copy-failed'],
])

/** 标题 → 稳定身份;查不到给空串(调用方据此退回旧口径) */
export function gitdirPointerDedupKey(name) {
  return GITDIR_POINTER_ALERT_KEYS.get(String(name ?? '')) || ''
}

/**
 * 现问形态(§5b「gitdir 形态是七类必须每次实测的机器事实」的修复面一侧)。只读不写。
 * @param {string} pointerPath 工作区 `.git`
 * @returns 同 `pointerFormVerdict`
 */
export function inspectGitdirPointer(pointerPath) {
  let st
  try {
    st = statSync(pointerPath)
  } catch (e) {
    if (e && e.code === 'ENOENT') return pointerFormVerdict({ exists: false })
    return pointerFormVerdict({ unreadable: true, reason: `stat ${e && e.code ? e.code : e}` })
  }
  if (st.isDirectory())
    return pointerFormVerdict({ exists: true, isDirectory: true, sizeBytes: st.size })
  if (st.size > GITFILE_MAX_BYTES) return pointerFormVerdict({ exists: true, sizeBytes: st.size })
  let raw
  try {
    raw = readFileSync(pointerPath, 'utf8')
  } catch (e) {
    return pointerFormVerdict({ unreadable: true, reason: `read ${e && e.code ? e.code : e}` })
  }
  return pointerFormVerdict({
    exists: true,
    sizeBytes: st.size,
    pointerTarget: parseGitdirPointer(raw),
    preview: String(raw).trim().slice(0, 40),
  })
}

/**
 * 修复面两形态分流(纯判据,`remediate` 消费它):
 * 指针形态机上「真身还在」与「真身没了」是两件事,旧写法靠两条 `if` 各判各的、判序无处取证。
 *  - 目标(gitdir 本体)骨架不全/不在 ⇒ `restore-gitdir`:这才轮到恢复源,恢复前该归档的归档;
 *  - 目标在而指针坏 ⇒ `rewrite-pointer`:**只重写 gitfile,绝不 mkdir、绝不灌整份备份**
 *    (2026-10-16 10:05–10:07 那三次「活仓 config 被覆盖 + 23GB cpSync」就是这一格没分清);
 *  - 两者都好 ⇒ `none`。
 * @param {{gitdirOk?:boolean,pointerOk?:boolean}} input
 * @returns {'restore-gitdir'|'rewrite-pointer'|'none'}
 */
export function gitdirRepairPlan({ gitdirOk = false, pointerOk = false } = {}) {
  if (!gitdirOk) return 'restore-gitdir'
  if (!pointerOk) return 'rewrite-pointer'
  return 'none'
}

/** 指针内容是否与期望一致(纯判据;`pointerOk()` 与夹具侧执行单元共用同一把尺子,§0.6) */
export function pointerContentOk(rawText, expectedPointer) {
  return String(rawText ?? '').trim() === String(expectedPointer ?? '').trim()
}

/**
 * 落 `.git` 指针的**执行单元**(路径全入参 ⇒ 能在夹具上真跑,不碰活仓)。
 * 写前按 `inspectGitdirPointer()` 现读的形态处置:异形现场先归档再覆盖,归档不成 ⇒ 拒绝覆盖。
 *
 * 归档落点两条硬约束(§5b 原文,不是建议):
 *  1. 必须由唯一出口 `gitdirArchivePath()` 给出(生产侧),它返回 null ⇒ **拒绝覆盖**;
 *     不许像 `archiveGitdir()` 那样退回 `${GITDIR}.broken-*`,因为指针文件的同级就是工作区根,
 *     「现场 mv 到一级目录 = 把它送回宿主批量清理层的射程」。
 *  2. 落点目录不得与指针文件同目录(同目录 = 工作区根那一格)⇒ 当场拒绝。
 * @param {{pointer:string,expectedPointer:string,archiveNameFor?:(tag:number)=>string|null,logger?:(msg:string)=>void,notify?:(title:string,detail:string)=>void,inspect?:(p:string)=>object}} opts
 * @returns {{ok:boolean,state:string,archived:string|null,why:string}}
 */
export function writeGitdirPointer({
  pointer,
  expectedPointer,
  archiveNameFor = null,
  logger = () => {},
  notify = () => {},
  // 形态探查可注入:唯一用途是让「读不出来」那一支在夹具上真跑(Windows 上没有可靠的
  // 权限位能造出稳定 EACCES,而"未判定不得写成已修好"这条必须有牙,不能只靠纯函数构造面)。
  inspect = inspectGitdirPointer,
} = {}) {
  const v = inspect(pointer)
  const say = (m) => {
    try {
      logger(m)
    } catch {
      /* 日志层坏了不得把自愈一起带走 */
    }
  }
  const callNotify = (title, detail) => {
    try {
      // 身份随标题查表(与出口侧兜底同一张表):why/路径只作正文,不进指纹
      notify(title, detail, { dedupKey: gitdirPointerDedupKey(title) })
    } catch (e) {
      say(`通知层异常(不影响自愈判定): ${String((e && e.message) || e)}`)
    }
  }

  if (v.action === 'refuse') {
    say(`⛔ 指针腿让路:${v.why}(${pointer})`)
    if (v.state === 'unreadable')
      callNotify(
        '.git 形态无法判定(指针腿未判定)',
        `${v.why}\n路径:${pointer}\n期望指针:${String(expectedPointer).trim()}`,
      )
    return { ok: false, state: v.state, archived: null, why: v.why }
  }

  let archived = null
  if (v.archives) {
    let dst = null
    try {
      dst = archiveNameFor ? archiveNameFor(Date.now()) : null
    } catch {
      dst = null
    }
    if (!dst || samePath(dirname(dst), dirname(pointer))) {
      const why = !dst
        ? '现场归档落点取不到(gitdirArchivePath 返回 null)⇒ 拒绝覆盖:宁可仓库继续不可用,不许把唯一现场删掉'
        : `现场归档落点与指针同目录(${dst})⇒ 等于把 .git* 留在工作区根,违反 §5b ⇒ 拒绝覆盖`
      say(`⛔ 拒绝覆盖指针:${why}`)
      callNotify('.git 异形现场未能归档(已拒绝覆盖)', `${why}\n指针路径:${pointer}\n形态:${v.why}`)
      return { ok: false, state: 'refused-no-archive', archived: null, why }
    }
    try {
      mkdirSync(dirname(dst), { recursive: true })
      cpSync(pointer, dst)
      archived = dst
      say(`归档: .git 现场已备份 -> ${dst}(${v.why})`)
      callNotify(
        '.git 是指针位上的异形文件(现场已归档并落指针)',
        `${v.why}\n归档:${dst}\n指针路径:${pointer}`,
      )
    } catch (e) {
      const why = `归档失败 ⇒ 放弃覆盖,现场必须可回溯: ${String((e && e.message) || e)}`
      say(`⛔ 拒绝覆盖指针:${why}`)
      callNotify('.git 异形现场归档失败(已拒绝覆盖)', `${why}\n指针路径:${pointer}`)
      return { ok: false, state: 'refused-no-archive', archived: null, why }
    }
  }

  const tmp = `${pointer}.tmp-${process.pid}`
  let ok = false
  try {
    writeFileSync(tmp, expectedPointer)
    try {
      rmSync(pointer, { recursive: true, force: true })
    } catch {
      /* 目标可能不存在 */
    }
    renameSync(tmp, pointer)
    ok = pointerContentOk(readFileSync(pointer, 'utf8'), expectedPointer)
  } catch (e) {
    say(`指针落盘异常: ${String((e && e.message) || e)}`)
    ok = false
  } finally {
    try {
      if (existsSync(tmp)) rmSync(tmp, { force: true })
    } catch {
      /* 清不掉不追加噪音 */
    }
  }
  return { ok, state: v.state, archived, why: v.why }
}

function healPointer() {
  if (!needsGitdirPointer()) {
    log('修复跳过: 当前为常规仓库(.git 即 gitdir 目录),无需也不应重建指针文件')
    return true
  }
  const r = writeGitdirPointer({
    pointer: POINTER,
    expectedPointer: EXPECTED_POINTER,
    // 归档落点唯一出口(lib 侧同名函数已带夹具闸:落点 null ⇒ 执行单元拒绝覆盖)
    archiveNameFor: (tag) => gitdirArchivePath(`${basename(GITDIR)}.gitfile-stray-${tag}`),
    logger: log,
    notify: (title, detail) => notifyGuardRed(title, detail),
  })
  log(`${r.ok ? '修复' : '修复失败'}: 重建 .git 指针文件 -> ${GITDIR}`)
  return r.ok
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1094(门 103 C1 收口)〉首意: 环境自愈:`git=true` 之外的唯一分支 —— pointer/gitdir 都在但 git 命令不可用。
function healEnv() {
  syncGitMeta()
  const bin = GIT_BIN
  if (!bin) {
    log('环境修复失败: 未找到可调用的 git 可执行文件')
    return false
  }
  log(`环境修复: 使用 git=${bin} (${gitVersion() || 'unknown'})`)
  for (const scope of ['--system', '--global']) {
    for (const p of [WORKTREE, GITDIR]) {
      try {
        const cur = execFileSync(bin, ['config', scope, '--get-all', 'safe.directory'], {
          encoding: 'utf8',
          // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        }).trim()
        const list = cur.split(/\r?\n/).filter(Boolean)
        if (list.includes(p) || list.includes('*')) continue
        execFileSync(bin, ['config', scope, '--add', 'safe.directory', p], {
          // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        })
        log(`环境修复: ${scope} safe.directory += ${p}`)
      } catch {
        /* 权限不足(非管理员)或无该 scope 配置,忽略 —— 命令行 -c 已兜底 */
      }
    }
  }
  return gitUsable()
}

/** HEAD 文件原文(空串表示读不到) */
function headContent() {
  try {
    return readFileSync(join(GITDIR, 'HEAD'), 'utf8').trim()
  } catch {
    return ''
  }
}

/** HEAD 语法是否合法:`ref: refs/...` 或 40 位 SHA */
function headSyntacticallyOk() {
  const h = headContent()
  return /^ref: refs\/[^\s]+$/.test(h) || /^[0-9a-f]{40}$/.test(h)
}

/** 兜底 0.5:HEAD 内容损坏(截断/乱码)→ 重写为常规分支符号引用(无损) */
function healHead() {
  if (headSyntacticallyOk()) return false
  log(
    `修复: HEAD 内容非法(${JSON.stringify(headContent().slice(0, 60))}) -> 重置为 ref: refs/heads/main`,
  )
  writeFileSync(join(GITDIR, 'HEAD'), 'ref: refs/heads/main\n')
  return gitUsable()
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1157(门 103 C1 收口)〉首意: ─────────── 嵌套 ref 存续(2026-09-12 立) ───────────
function readRefsManifest() {
  try {
    const m = JSON.parse(readFileSync(REFS_MANIFEST, 'utf8'))
    return m && typeof m === 'object' ? m : {}
  } catch {
    return {}
  }
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1183(门 103 C1 收口)〉首意: 当前全部 ref(name → sha),含 packed 与松散。
function currentRefs() {
  const out = git(
    [
      'for-each-ref',
      '--format=%(refname) %(objectname)',
      'refs/heads',
      'refs/tags',
      'refs/remotes',
    ],
    true,
  )
  const map = {}
  if (out === null) return null
  if (!out) return map
  for (const line of out.split('\n')) {
    const [ref, sha] = line.trim().split(/\s+/)
    if (ref && sha) map[ref] = sha
  }
  return map
}

/** 清单中解析不到(或值与清单不符)的 ref;移动型 remote HEAD 由 lib 统一放过(见 refExpectationSatisfied) */
function missingRefs() {
  const broken = brokenRefsFromSnapshot(readRefsManifest(), currentRefs())
  return broken === null ? null : broken.map(([ref]) => ref)
}

/** 把松散 ref 固化进 packed-refs(顶层单文件, 宿主清理不到) */

// 〈原 7 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1220(门 103 C1 收口)〉首意: 直写松散 ref:`git update-ref` 对嵌套命名空间静默不落盘,故用 node fs。
function writeLooseRef(ref, sha) {
  if (!objectExists(sha)) {
    log(
      `  ⚠️ 拒绝写 ${ref} = ${String(sha).slice(0, 12)}:该对象不可解析(写下去就是一次 fetch 全死)`,
    )
    return false
  }
  const p = join(GITDIR, ref)
  mkdirSync(dirname(p), { recursive: true })
  writeFileSync(p, sha + '\n', 'utf8')
  return true
}

/**
 * 从 FETCH_HEAD(gitdir 顶层文件 → 宿主清理不到)取 `origin/main` 的权威值。
 *
 * 为什么需要:git fetch 把新值写成**松散** refs/remotes/origin/main(嵌套目录),
 * 该文件实测在 1 秒内即被宿主清理;若 packed-refs 里还留着上一次的旧值,
 * git 就回落到旧值 → 明明同 sha 却显示 `## main...origin/main [ahead 1]`。
 */
// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1261(门 103 C1 收口)〉首意: ref 自愈:①把当前可见的嵌套 ref 纳入清单(自维护,含 manifest 缺失时的 bootstrap)
function healRefs() {
  const cur = currentRefs()
  if (cur === null) {
    log(
      '  ⚠️ ref 面取不到(for-each-ref 未产出)⇒ 本轮**不重建**:按清单撒数千枚松散 ref 是把"读不到"当"被删了"来治,方向反了',
    )
    return false
  }
  const map = readRefsManifest()
  let learned = 0
  for (const [ref, sha] of Object.entries(cur)) {
    if (!isNestedRef(ref)) continue
    if (map[ref] !== sha) {
      map[ref] = sha
      learned++
    }
  }
  // FETCH_HEAD 是 fetch 自己写的顶层文件,权威度高于残留的 packed 旧值
  const fh = fetchHeadMain(GITDIR)
  if (fh && map['refs/remotes/origin/main'] && map['refs/remotes/origin/main'] !== fh) {
    log(
      `修复: origin/main 以 FETCH_HEAD 为准 ${map['refs/remotes/origin/main'].slice(0, 12)} -> ${fh.slice(0, 12)}`,
    )
    map['refs/remotes/origin/main'] = fh
    learned++
  }
  if (learned) {
    try {
      writeFileSync(REFS_MANIFEST, JSON.stringify(map, null, 1) + '\n', 'utf8')
    } catch (e) {
      log(`refs 清单写入失败: ${String(e.message || e)}`)
    }
  }

  // 合并后清单里"当前不可见或值不符"的即为待修复项
  // (移动型 refs/remotes/<remote>/HEAD 不比 sha,见 lib/gitdir.mjs refExpectationSatisfied)
  // 取上面**同一份** for-each-ref 快照判定:清单与内容同面同轮(§0.4),且不再逐条派 git
  const broken = brokenRefsFromSnapshot(map, cur)
  if (broken.length === 0) return true

  // 先分流:清单值本身可能是死值(宿主抹过 objects/),死值一律不写 ref,
  // 而是从清单剔除并指明恢复途径 —— 与 git-refs-heal.mjs 同口径、同一份纯函数。
  const { dead, rebuildable } = splitDeadRefs(broken, objectExists)
  log(
    `修复: 重建 ${rebuildable.length} 个缺失的嵌套 ref(宿主清理 depth>=2 目录所致)` +
      (dead.length ? `,另 ${dead.length} 个清单值为死值(不写 ref,已从清单剔除)` : ''),
  )
  for (const [ref, sha] of rebuildable) {
    if (writeLooseRef(ref, sha)) log(`  - ${ref} = ${sha.slice(0, 12)}`)
  }
  if (dead.length) {
    for (const [ref] of dead) delete map[ref]
    for (const [ref, sha] of dead) {
      log(
        `  ⚠️ 死值 ${ref} = ${String(sha).slice(0, 12)}:对象不可解析,需联网校准 ` +
          `(node scripts/git-refs-heal.mjs --refresh-remote)`,
      )
    }
    try {
      writeFileSync(REFS_MANIFEST, JSON.stringify(map, null, 1) + '\n', 'utf8')
    } catch (e) {
      log(`refs 清单剔除死值失败: ${String(e.message || e)}`)
    }
  }
  packAllRefs(git)
  // 复检口径与旧逐条档一致:旧写法问的是"这条 ref 现在解析得到吗"(值不符也算过),
  // 所以这里按"快照里没有这条"判,不得换成 refExpectationSatisfied —— 那会把 origin/main
  // 这类"清单值取 FETCH_HEAD、packed 值还在滞后"的正常形态每轮报成未达标,连到人通知一起刷。
  const after = currentRefs()
  if (after === null) {
    log('❌ refs 修复后复检面取不到(for-each-ref 未产出)⇒ 本轮判「未判定」,不记成功')
    return false
  }
  const still = Object.keys(map).filter((ref) => !after[ref])
  if (still.length) {
    log(`refs 修复未完全达标: ${still.join(', ')}`)
    return false
  }
  log(`✅ refs 自愈成功(${rebuildable.length} 个已重建并固化进 packed-refs)`)
  return true
}

/** 盘上当前可见的嵌套 ref 个数(只在清单为空这一支量,避免热路径多一次 for-each-ref);null = 面问不到 */
function visibleNestedRefCount() {
  const cur = currentRefs()
  if (cur === null) return null
  let n = 0
  for (const ref of Object.keys(cur)) if (isNestedRef(ref)) n++
  return n
}

/** refs 健康结论的唯一取材点:status()/remediate()/anomalyLine 三处共用这一份,不得各算各的 */
function refsVerdict() {
  const manifestCount = Object.keys(readRefsManifest()).length
  if (manifestCount === 0) {
    const visible = visibleNestedRefCount()
    return judgeRefsHealth({
      manifestCount,
      visibleNestedCount: visible === null ? 0 : visible,
      faceReadable: visible !== null,
    })
  }
  const missing = missingRefs()
  return judgeRefsHealth({
    manifestCount,
    visibleNestedCount: 0,
    missingCount: missing === null ? null : missing.length,
    faceReadable: missing !== null,
  })
}

function refsOk() {
  return refsVerdict().ok
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1381(门 103 C1 收口)〉首意: 工作区已跟踪文件存续自愈(2026-09-23 立)。宿主清理层会成批删除工作区目录
function healWorktreeTracked() {
  // 2026-10-04 复核补节流(细节移 .ihui-agent/archive/AGENTS_trim-2026-10-25.md):本函数与收敛对齐
  // 自愈同轮写同一索引,无节流会抢 index.lock 并多花一次 40–51 秒;节流判据用「对齐层跑过的窗口」,
  // 对齐真实动作面而不是随便加个时间戳。
  const now = Date.now()
  let lastAlign = 0
  try {
    lastAlign = Number(readFileSync(WORKTREE_ALIGN_TICK, 'utf8')) || 0
  } catch {
    /* 首次:没有 tick 就是该跑 */
  }
  if (now - lastAlign < WORKTREE_HEAL_INTERVAL_MS) {
    log(
      `ℹ️ 工作区存续自愈跳过:对齐层 ${Math.round((now - lastAlign) / 1000)}s 前刚跑过(同一轮不必跑两遍写索引动作)`,
    )
    return
  }
  try {
    mkdirSync(dirname(WORKTREE_ALIGN_TICK), { recursive: true })
    writeFileSync(WORKTREE_ALIGN_TICK, String(now), 'utf8')
  } catch {
    /* tick 写不下去也要跑:否则一次盘错就永久失明 */
  }
  const script = join(dirname(fileURLToPath(import.meta.url)), 'heal-worktree-tracked.mjs')
  if (!existsSync(script)) return
  // 两层共用一个调用出口:恢复层 `--json`,对齐层 `--align-drift --json`。
  // 做成具名 helper 也是为了镜像测试能按**调用形态**钉装车证明(见
  // scripts/tests/git-guardian-drift-align.test.mjs)。
  const run = (args, extraEnv) => {
    // 2026-11-07:本调用是 execFileSync ⇒ 同步阻塞事件循环,而本文件 :13718 的 30s 心跳是
    // setInterval(连注释都写明"定时器在单步内不会响,所以长步骤完成点另有 beatRoundLock()")。
    // 问题在于**本函数此前一处 beatRoundLock 都没有**:实测 --json 跑 11 分钟、--align-drift
    // 跑满 20 分钟预算,A11 因此恒判 `轮级锁心跳停了:426s 未续`。
    // 前后各补一次只是"尽快回绿",治本是把单轮耗时压到心跳周期量级 —— 同批已把
    // rev-reference-graph 的逐文件 git show、check-stale-revert 的逐路径全历史 git log
    // 改成批量/采样(那两条合起来占本调用的 90%+ 墙钟)。
    beatRoundLock()
    try {
      const out = execFileSync(process.execPath, [script, ...args], {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true, // §5b:漏此参数在计划任务下必弹控制台窗
        maxBuffer: 1 << 24,
        // 2026-11-03 补:本调用**缺 timeout**,于是守护整轮可以被它无限期挂住 —— 当日实测:
        // `--align-drift` 从 13:11:44 跑到 16:22:55(3 小时 11 分)才被人杀掉,期间
        // 心跳、根护栏清单巡检、生产签出哨兵……整轮守护全部静默(日志零行)。
        // "关键自愈层不得挂死"与本仓"停摆必须被量到"(守门 80 热路径派生一律带上限)是同一条纪律:
        // 超时是**这条**判据的合法出路,不是跳门 —— 超了记一行失败、下一轮照常重试。
        timeout: Number(process.env.IHUI_WORKTREE_HEAL_TIMEOUT_MS || 20 * 60 * 1000),
        // 2026-10-04 补:本调用**缺 stdio**。本机派生 git/node 命中 EBUSY 面时,症状是
        // 这里 catch 到 err、只落一行"工作区存续自愈失败" —— 而真正原因是派生通道,
        // 与工作区毫无关系,读日志的人会往错的方向查(本仓反复登记的同型)。
        // 无 input ⇒ ignore 三态(见 MEMORY 派生 git 判据)。
        stdio: ['ignore', 'pipe', 'pipe'],
        env: { ...process.env, ...extraEnv },
      })
        .trim()
        .split('\n')
        .pop()
      return { r: JSON.parse(out || '{}'), err: null }
    } catch (e) {
      return { r: null, err: String(e && e.message ? e.message : e).slice(0, 160) }
    } finally {
      // 无论成功/超时/派生失败,退出本调用即续一次 mtime:失败那档同样可能已阻塞数分钟。
      beatRoundLock()
    }
  }
  const brief = (o) => {
    const paths = o.paths || o.touched || []
    return `${paths.slice(0, 3).join(', ')}${paths.length > 3 ? ' …' : ''}`
  }
  const briefList = (paths) =>
    `${(paths || []).slice(0, 3).join(', ')}${(paths || []).length > 3 ? ' …' : ''}`

  const { r, err } = run(['--json'])
  // 2026-11-07 修(空值打死整轮,生产中实际发生):run() 在超时/派生失败时返回
  // `{ r: null, err: 'spawnSync … ETIMEDOUT' }`,而原代码把 err 记完一行日志后**继续往下走**,
  // 紧随其后的 `if (r.intentLost)` 是**无条件解引用** ⇒ 崩溃现场实测:
  //   TypeError: Cannot read properties of null (reading 'intentLost')
  //     at healWorktreeTracked (git-guardian.mjs:1820:9)   elapsedMs=1249537
  // 也就是说超时这一档真正杀掉的不是自愈(自愈本来就失败了),是**整轮守护**。
  // 而这一层自己的日志文案自称「不阻断其余」—— 文案与行为相反是本维最不能出的假话,
  // 比对错更严重:读日志的人会以为"自愈失败但其余照常",实际后面一条腿都没跑。
  // 因此把「err 之外的一切结论」全部收进 else:取不到数据就没有结论,不是"结论为空"。
  if (err) log('工作区存续自愈失败(不阻断其余守护): ' + err)
  else {
    if (r.restored) log(`✅ 工作区存续自愈:恢复 ${r.restored} 个被外部删除的跟踪文件(${brief(r)})`)
    else if (r.held)
      log(`ℹ️ 工作区 ${r.held} 个跟踪文件缺失,但索引里已是删除(他人在制)⇒ 不代裁恢复`)
    // G-1018292:删除意图丢失这一档必须单独出声 —— 它与上面那档的差别是本质的:
    // `held` 的证据在索引面(标记还在,只是不碰),这一档的标记**已经被摘掉**
    // (某次 `git reset HEAD` 清空共享索引时没的)。折进 held 或只在 restored 时顺带提一句,
    // 读日志的人就会以为"标记还在、只是没碰",而真相是标记已经没了。
    if (r.intentLost)
      log(
        `⚠️ 工作区 ${r.intentLost} 个跟踪文件缺失且删除意图已丢失(暂存标记被共享索引清空摘掉)⇒ ` +
          `分不清是宿主误删还是有意删除,不代裁恢复(${briefList(r.intentLostPaths)})`,
      )
  }

  // 第二层:幻影漂移对齐 + 落后索引刷新(2026-09-24 立,190730d3a67 交付,
  // 被同日 b805d31da44 整文件回写连带删掉 —— 现按原语义前向恢复)。
  // 只等 git-sync-converge 的成功出口才对齐,意味着"没人跑收敛"期间索引会一直停在
  // 祖先版本,下一次 `git add <file>` 就交旧基线(实测 503 文件落后 486 提交)。
  if (process.env.IHUI_SKIP_DRIFT_ALIGN === '1') return
  const { r: d, err: derr } = run(['--align-drift', '--json'], {
    IHUI_DRIFT_ANALYZE_MAX:
      process.env.IHUI_DRIFT_ANALYZE_MAX || String(DRIFT_ANALYZE_MAX_DEFAULT),
  })
  if (derr) log('幻影漂移对齐失败(不阻断其余守护): ' + derr)
  else {
    if (d.aligned)
      log(`✅ 幻影漂移对齐:${d.aligned} 个文件回到 HEAD(内容==祖先版本,零独有数据)(${brief(d)})`)
    if (d.refreshed) log(`✅ 落后索引刷新:${d.refreshed} 个路径的索引回到 HEAD(工作区未触碰)`)
    // 第五层:活文档的"落地欠回写"(2026-10-14 立)。前两层的判据都从"索引里的 blob"出发,
    // 而 ALIGN_EXEMPT_PATHS 刻意把台账整体绕行 —— 于是旁路落地推进 HEAD 后留下的那条脏索引
    // 长期无人负责(实测 22:45:55 那枚 union-converge 之后悬到机主亲自来问)。本层只补那一格,
    // 且**只写索引不写工作区**;判不住的一律点名,不许把"没判"读成"干净"。
    if (d.landingAligned)
      log(
        `✅ 落地欠回写对齐:${d.landingAligned} 个活文档路径的索引回到 HEAD(判据=索引 blob 逐字节等于某枚旁路落地自述的前像,故零独有;工作区未触碰)` +
          `(${(d.landingPaths || []).slice(0, 5).join(', ')})`,
      )
    for (const h of (d.landingHeld || []).slice(0, 3))
      log(`ℹ️ 落地欠回写未对齐:${h.path} —— ${String(h.reason).slice(0, 130)}`)
    for (const u of (d.landingUndetermined || []).slice(0, 3))
      log(`⚠️ 落地欠回写未判定:${u.path} —— ${String(u.reason).slice(0, 130)}`)
    if (d.landingDeferred?.length)
      log(`⚠️ 落地欠回写本轮撞锁延后:${d.landingDeferred.slice(0, 5).join(', ')}`)
  }
}

/** 〈原 10 行头注已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-24.md#git-guardian-L1569〉 盘根封口自愈(2026-09-24 立)。`seal-c-root-stray.mjs` 把"第三方以 CWD=C:\ 写歪"的 */
/** §26 家目录改道自愈:门 96 判红就调修复器。
 *  为什么挂在守护而不是等人跑:2026-09-24 实测 `D:\DevEnv\cache\userhome` 整棵消失,
 *  16 项登记里 9 项退回 C 盘实体目录,而门 96 是 blocking ⇒ **每一次提交都被逼成绕过钩子**,
 *  一次绕过等于约 110 道守门对该提交全部作废(§12e 同型)。每日 03:00 体检兜不住 23 小时空窗
 *  —— 与盘根封口同一个道理(见 healRootSeal 上方 §26 说明)。
 *  两条节流:① 判定用门 96(它把体积遍历封在 8000 条内,便宜),修复器只在判红时才跑;
 *  ② 被进程占用而失败的项目记 30 分钟冷却,避免每轮都重抄一遍 108MB 再去撞 EBUSY。 */
/**
 * 家目录改道自愈(§26)。**2026-09-24 重做节流**,起因是实测到的死循环:
 *   守护每 2 分钟一趟 ⇒ 每趟都调修复器 `--apply`;而修复器被给的超时是 **240 秒**,
 *   待搬的最大一项是 `.trae-cn`(实测 371MB / 13973 个文件),robocopy 在 240 秒内搬不完
 *   ⇒ 子进程被 SIGTERM 掐死。冷却文件 `.ihui-agent/state/home-junctions-cooldown.json` 是修复器
 *   **正常结束时才写**的,被杀就等于"没失败也没成功",于是下一轮从头再搬 ——
 *   实测门 96 连续判红 11 分钟、日志里每 2 分钟一条"修复后仍判红",且当时**只有 1 项**
 *   没治好(其余 10 项 16:41 那轮已改道成功),冷却表还是空的 `{}` ⇒ 不是 EBUSY。
 *   而 C 盘上留下了一个半完成现场:`.trae-cn` 是实体目录、`.trae-cn.pre-junction-<08:41:30Z>`
 *   却是指向 `G:\DevEnv\cache\userhome\.trae-cn`(15871 文件)的 junction —— 数据没丢,
 *   但"源已改名 / 链接已建 / 结论没落"这种状态正是 §26 警告过的那一类。
 *
 * 三条改法:
 *  ① **单实例锁**:一轮没跑完前,后来的 tick 直接跳过(2 分钟节奏 × 25 分钟工作量必然重叠,
 *     而重叠就是上面那个半完成现场的制造者)。锁里带 pid + 起始时间,持锁进程已死或超 TTL 才抢。
 *  ② **超时给到能搬完**(240s → 25min),并区分"被掐死"与"修复器自己报错"。
 *  ③ **如实报因**:旧文案写"多为进程占用(EBUSY)",是猜的且方向不对(实测冷却表为空)。
 *     改为统计修复器自己打的 action 标签,并显式区分 timed-out / copy-failed / EBUSY 类。
 */
const HOME_HEAL_LOCK = join(WORKTREE, '.ihui-agent', 'state', 'home-junctions.heal.lock')
const HOME_HEAL_STAMP = join(WORKTREE, '.ihui-agent', 'state', 'home-junctions.last-heal.txt')

function healHomeJunctions() {
  const dir = dirname(fileURLToPath(import.meta.url))
  const judge = join(dir, 'check-home-junctions.mjs')
  const fixer = join(dir, 're-home-junctions.mjs')
  if (!existsSync(judge) || !existsSync(fixer)) return
  // 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1529(门 103 C1 收口)〉首意: ── ⓪ 身份闸(2026-09-27,排在节流与锁之前)──
  if (!isInteractiveUserHome(homedir())) return
  // ── ⓪b 墙钟节流 ──
  let lastRaw = ''
  try {
    lastRaw = readFileSync(HOME_HEAL_STAMP, 'utf8')
  } catch {
    lastRaw = ''
  }
  if (!homeHealDue(lastRaw, Date.now())) return
  try {
    mkdirSync(dirname(HOME_HEAL_STAMP), { recursive: true })
    writeFileSync(HOME_HEAL_STAMP, String(Date.now()), 'utf8')
  } catch {
    /* 时间戳写不进去只失去节流这一层的保护,不得因此不跑本轮 */
  }
  const call = (script, args, timeout) => {
    try {
      const out = execFileSync(process.execPath, [script, ...args], {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
        timeout,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
      return { code: 0, out: String(out || ''), timedOut: false }
    } catch (e) {
      const killed = Boolean((e && e.killed) || (e && e.signal === 'SIGTERM'))
      return {
        code: typeof e.status === 'number' ? e.status : 2,
        out: String((e && e.stdout) || ''),
        timedOut: killed,
      }
    }
  }
  const first = call(judge, [], 120000)
  // 残留的 stash(改道中途被掐断留下的 `<原名>.pre-junction-<ts>`)不进门 96 的 blocking 退出码
  // —— 那是机器态,不是提交者能改的东西,拿它判红等于逼人跳门。但它必须有人收:所以守护
  // 单独问一次,体检绿而 stash 非空时照样叫修复器(修复器每轮无条件清,与"有没有项要搬"无关)。
  const stash = call(judge, ['--check-stash'], 60000)
  if (first.code === 0 && stash.code === 0) return
  if (first.code !== 0 && first.code !== 1) {
    log(`家目录改道体检异常(忽略,不阻断其余守护):exit ${first.code}`)
    return
  }
  if (first.code === 0 && stash.code === 1)
    log('ℹ️ 家目录改道体检已绿,但盘上还有改道中断留下的旧名 ⇒ 叫修复器收口')

  // ── ① 单实例锁 ──
  // 用 `wx`(排他创建)而不是"先 existsSync 再写":后者两步之间两个 tick 都能判到"无锁",
  // 于是同时开搬 —— 那正是本票要防的半完成现场。抢不到即读回判定。
  try {
    mkdirSync(dirname(HOME_HEAL_LOCK), { recursive: true })
    try {
      writeFileSync(HOME_HEAL_LOCK, healLockText(process.pid, Date.now()), {
        encoding: 'utf8',
        flag: 'wx',
      })
    } catch (e) {
      if (!e || e.code !== 'EEXIST') throw e
      const raw = readFileSync(HOME_HEAL_LOCK, 'utf8')
      const decision = healLockDecision(raw, Date.now(), HOME_HEAL_TTL_MS)
      if (decision === 'skip') {
        const [pidS, startS] = raw.split('\n')
        log(
          `ℹ️ 家目录改道已有另一轮在修(pid ${pidS},起于 ${Math.max(0, Math.round((Date.now() - Number(startS)) / 60000))} 分钟前)⇒ 本轮跳过,不并发搬同一批目录`,
        )
        return
      }
      log(
        `⚠️ 家目录改道锁判定为接管(持有者已死或超 ${Math.round(HOME_HEAL_TTL_MS / 60000)} 分钟)⇒ 本轮继续`,
      )
      writeFileSync(HOME_HEAL_LOCK, healLockText(process.pid, Date.now()), 'utf8')
    }
  } catch (e) {
    // 拿不到锁不阻断其余守护,但也不能因此并发搬 —— 直接跳过本轮
    log(`家目录改道锁不可用(跳过本轮,不阻断其余守护):${String(e && e.message).slice(0, 120)}`)
    return
  }

  try {
    const applied = call(fixer, ['--apply'], HOME_HEAL_FIXER_TIMEOUT_MS)
    if (applied.timedOut) {
      log(
        `⚠️ 家目录改道修复器跑满 ${Math.round(HOME_HEAL_FIXER_TIMEOUT_MS / 60000)} 分钟被掐断 ⇒ 现场可能停在"已复制未改名"的中间态;下一轮接管前请先看 re-home-junctions --check`,
      )
    } else if (applied.code === 2) {
      log(`⚠️ 家目录改道修复器自身异常(exit 2)⇒ 不重试,需人工看 re-home-junctions 输出`)
    }
    const count = (tag) => (applied.out.match(new RegExp('\\[' + tag + '\\]', 'g')) || []).length
    const moved = count('moved')
    if (moved) log(`✅ 家目录改道自愈:重新改道 ${moved} 项(§26)`)
    const after = call(judge, [], 120000)
    if (after.code === 0) return
    // ③ 报"实测到的原因",不再猜"多为进程占用"
    const whyRows = [
      ['cooldown', '冷却中(上轮 EBUSY/校验失败)'],
      ['copy-failed', 'robocopy 失败(源未动)'],
      ['rename-failed', '源改名失败(通常是被占用)'],
      ['verify-failed', '逐文件校验不一致(仍在被写)'],
    ].filter(([tag]) => count(tag))
    // 正文带条数(`3×robocopy 失败`),身份只带类别标签 —— 下面那句注释说的"身份只取失败原因
    // 类别"在实现里原来没做到:`${count(tag)}×` 被拼进了 why,而 why 又整串进了 dedupKey ⇒
    // 冷却项 0/1/11 各被当成一种身份(实测 09-30/10-01 两天 94 封)。
    const why = whyRows.map(([tag, text]) => `${count(tag)}×${text}`).join(' / ')
    const whyTags = whyRows
      .map(([tag]) => tag)
      .sort()
      .join('+')
    const cool = (() => {
      try {
        return Object.keys(
          JSON.parse(
            readFileSync(
              join(WORKTREE, '.ihui-agent', 'state', 'home-junctions-cooldown.json'),
              'utf8',
            ),
          ),
        ).length
      } catch {
        return -1
      }
    })()
    log(
      `⚠️ 家目录改道修复后仍判红(exit ${after.code})⇒ 实测原因:${why || '修复器未给出失败标签'};冷却项 ${cool < 0 ? '读不到' : cool} 个${applied.timedOut ? ';本轮被超时掐断' : ''}`,
    )
    // 门 96 是 blocking:这一红若不到人,每一次提交都在被逼成 --no-verify(§12e 同型事故)
    notifyGuardRed(
      '家目录改道修复后仍判红',
      `re-home-junctions --apply 之后 check-home-junctions 仍 exit ${after.code} ⇒ 实测原因:${why || '修复器未给出失败标签'};冷却项 ${cool < 0 ? '读不到' : cool} 个${applied.timedOut ? ';本轮被超时掐断' : ''}。手动:node scripts/re-home-junctions.mjs --check`,
      // dedupKey(§5e-1 配套,102 封同因):detail 里 `冷却项 N 个` 与 `N×…` 都是**实时计数**,
      // 逐轮变动 ⇒ 指纹变 ⇒ shouldAlert 判"新故障"立即重发,4 小时窗口只剩名字
      // (实测 09-30/10-01 两天寄出 94 封,`冷却项 0/1/11 个`各被当成一种身份)。
      // 身份只取"失败原因类别标签",条数与冷却项个数仍进正文(它们是诊断,不是身份)。
      { dedupKey: `home-heal-exit=${after.code};why=${whyTags || 'no-tag'}` },
    )
  } finally {
    try {
      rmSync(HOME_HEAL_LOCK, { force: true })
    } catch {}
  }
}

// 〈原 20 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1673(门 103 C1 收口)〉首意: 守门 100 的"别人造好再推来"面(2026-09-24 立)。
const TZ_AUDIT_TICK = join(WORKTREE, '.ihui-agent', 'state', 'host-timezone-audit-tick.ts')
const TZ_AUDIT_INTERVAL_MS = 30 * 60 * 1000

function auditHostTimezone() {
  try {
    let last = 0
    try {
      last = Number(readFileSync(TZ_AUDIT_TICK, 'utf8')) || 0
    } catch {
      /* 首次:没有 tick 就是该跑 */
    }
    if (Date.now() - last < TZ_AUDIT_INTERVAL_MS) return
    try {
      mkdirSync(dirname(TZ_AUDIT_TICK), { recursive: true })
      writeFileSync(TZ_AUDIT_TICK, String(Date.now()))
    } catch {
      /* tick 写不下去也要判一次:否则一次盘错就永久失明 */
    }
    const script = join(dirname(fileURLToPath(import.meta.url)), 'check-host-timezone.mjs')
    if (!existsSync(script)) {
      log('ℹ️ 主机时区对账:尺子脚本不在位(scripts/check-host-timezone.mjs)⇒ 本轮跳过,不记为已判')
      return
    }
    let parsed = null
    try {
      const out = execFileSync(process.execPath, [script, '--quick', '--json'], {
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd: WORKTREE,
        windowsHide: true,
        timeout: 90_000,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
      })
      parsed = JSON.parse(String(out).trim())
    } catch (e) {
      // 判红也是非零退出:必须先看有没有可解析的载荷,不能把"退出码非零"直接当尺子失效。
      const body = e && e.stdout ? String(e.stdout).trim() : ''
      try {
        parsed = JSON.parse(body)
      } catch {
        log(
          `ℹ️ 主机时区对账:未判定(派生失败或载荷不可 parse:${String(e && e.message).slice(0, 120)})—— 不寄信,也别当已判过`,
        )
        return
      }
    }
    if (!parsed || !['green', 'red'].includes(parsed.verdict)) {
      log(
        `ℹ️ 主机时区对账:未判定(${(parsed && parsed.reasons && parsed.reasons[0]) || '载荷是 error'})`,
      )
      return
    }
    if (parsed.verdict === 'red') {
      const lines = (parsed.reasons || []).join('\n')
      const h2 = parsed.h2 || {}
      notifyGuardRed(
        '主机时区漂移:本机时钟与声明不符',
        `${lines}\n\n声明:config/host-timezone.json(changedAt ${parsed.changedAt})\n` +
          `实测:${parsed.measured && parsed.measured.registry} / node ${parsed.measured && parsed.measured.nodeIana}\n` +
          `最近一次时区变更归属:${
            (h2.events || [])
              .slice(0, 2)
              .map((x) => `${x.utc} ← ${x.proc || '?'}`)
              .join(' / ') || '(未取到)'
          }\n` +
          `H3 落地维逐条:${parsed.h3 && parsed.h3.rows ? parsed.h3.rows.map((r) => `${r.file}=${r.state}${r.gapHours !== undefined ? `(${r.gapHours}h)` : ''}`).join(', ') : '(无)'}\n` +
          `若是 stale-cache:改完时区必须重启对应常驻服务(进程在启动时就把区读进缓存)。取证:node scripts/check-host-timezone.mjs`,
        // 身份取"实测到的那对时区",这是状态量:同一条漂移持续多久都是同一身份(4h 窗生效);
        // 时钟真的换了一个值才算新事实。此前无 key ⇒ detail 里 `changedAt`/逐文件 gapHours 每分钟在变。
        {
          severity: 'warning',
          dedupKey: `tz=${String((parsed.measured && parsed.measured.registry) || '?')};node=${String((parsed.measured && parsed.measured.nodeIana) || '?')}`,
        },
      )
      log(`⚠️ 主机时区对账判红:${lines}`)
      return
    }
    log(
      `✅ 主机时区对账:无漂移(${parsed.measured && parsed.measured.registry};未判定 ${parsed.undeterminedCount} 维)`,
    )
  } catch (e) {
    log(`⚠️ 主机时区对账自身异常(不改自愈与退出码):${String(e && e.message).slice(0, 160)}`)
  }
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1765(门 103 C1 收口)〉首意: 盘根卫生巡检(2026-09-30 立,尺子本体 = `scripts/check-disk-root-hygiene.mjs`)。
const DISK_ROOT_AUDIT_TICK = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'disk-root-hygiene-audit-tick.ts',
)
const DISK_ROOT_AUDIT_INTERVAL_MS = 30 * 60 * 1000

// 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1781(门 103 C1 收口)〉首意: 告警去重的**计数分档**:档内抖动不重报,跨档才算真恶化/真缓解。
function auditDiskRootHygiene() {
  try {
    let last = 0
    try {
      last = Number(readFileSync(DISK_ROOT_AUDIT_TICK, 'utf8')) || 0
    } catch {
      /* 首次:没有 tick 就是该跑 */
    }
    if (Date.now() - last < DISK_ROOT_AUDIT_INTERVAL_MS) return
    try {
      mkdirSync(dirname(DISK_ROOT_AUDIT_TICK), { recursive: true })
      writeFileSync(DISK_ROOT_AUDIT_TICK, String(Date.now()))
    } catch {
      /* tick 写不下去也要判一次:否则一次盘错就永久失明 */
    }
    const script = join(dirname(fileURLToPath(import.meta.url)), 'check-disk-root-hygiene.mjs')
    if (!existsSync(script)) {
      log('ℹ️ 盘根卫生:尺子脚本不在位(scripts/check-disk-root-hygiene.mjs)⇒ 本轮跳过,不记为已判')
      return
    }
    let parsed = null
    try {
      const out = execFileSync(process.execPath, [script, '--json'], {
        cwd: WORKTREE,
        windowsHide: true,
        timeout: 90_000,
        maxBuffer: 8 * 1024 * 1024,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
      })
      parsed = JSON.parse(String(out).trim())
    } catch (e) {
      const body = e && e.stdout ? String(e.stdout).trim() : ''
      try {
        parsed = JSON.parse(body)
      } catch {
        log(
          `ℹ️ 盘根卫生:未判定(派生失败或载荷不可 parse:${String(e && e.message).slice(0, 120)})—— 不寄信,也别当已判过`,
        )
        return
      }
    }
    if (!parsed || !['green', 'red', 'undetermined'].includes(parsed.verdict)) {
      log('ℹ️ 盘根卫生:未判定(载荷缺 verdict)—— 不寄信,也别当已判过')
      return
    }
    const c = parsed.counts || {}
    const uN = Number(c.diskRootUndetermined) || 0
    // 第 83 项(2026-11-21):H3 起尺子单列 `declaredContentUndetermined`,但消费侧从未定义过它 ——
    // 下面 red 分支的日志行引用了 `${cuN}`,每次判红都在拼字符串那一刻抛 ReferenceError,
    // 被外层 catch 接住后只落一行「盘根卫生自身异常:cuN is not defined」⇒ **判红这件事本身
    // 变成一次异常**,整改方向(哪几维没判)也从日志里消失。这正是「读数把人读错」。
    // 取数面与尺子 counts 逐字同名,不再另起口径。
    const cuN = Number(c.declaredContentUndetermined) || 0
    const wN = Number(c.worktreeUndetermined) || 0
    const nN = Number(c.diskRootNotApplicable) || 0
    if (parsed.verdict === 'undetermined') {
      // 未判定必须**逐维**报名:旧写法只印 worktree 一维,于是"本机盘根没在 config 申报"
      // 这一整格在日志里长得像"盘根那维已经判过了"(把没判写成判过了,同一条禁令)。
      // 第 83 项:内容维(H3 申报目录对账)也必须有人念,否则它缺位时和"已判干净"同形。
      log(
        `ℹ️ 盘根卫生:未判定(盘根维 ${uN}、申报内容维 ${cuN}、worktree 维 ${wN};不适用盘根 ${nN})—— 不寄信,也别当已判过`,
      )
      return
    }
    if (parsed.verdict === 'red') {
      // 违规类别 → 措辞。未识别的类别**单独报名**,不得顺手当成 worktree 那型渲染
      // (旧写法是 `kind !== 'stray-root-entry'` 一律印 "worktree 落点外: undefined",
      // 那会把"尺子看不懂载荷"伪装成"又有一处落点外",既误导整改方向也污染信文)。
      const LABEL = {
        'stray-root-entry': (v) => `盘根外流: ${v.path || `${v.root}${v.entry}`}`,
        // 第 83 项:尺子的 H3 内容维从 2026-11-13 起就会产出这一型(申报目录内、白名单外的
        // 项目产物),而消费侧词汇表一直没登记它 ⇒ 信文把"申报目录内项目外流"喊成
        // "未识别的违规类别,请核对尺子与本守护是否同代",整改方向直接被误导。措辞带账龄。
        'stray-content-in-declared-dir': (v) =>
          `申报目录内项目外流: ${v.path}(不在该目录白名单 ${String(v.entry ?? '')} 内,账龄 ${Number(v.ageHours) || 0}h ⇒ 移送白名单或清理)`,
        'worktree-outside-sanctioned-root': (v) =>
          `worktree 落点外: ${v.path}${v.prunable ? '(prunable)' : ''}`,
        // Y-71(临时派生检出寿命闸@2026-11-14):孤儿壳 = .git 链接已断,git prune 与
        // worktree 登记面双盲。账龄已量出 ⇒ 措辞带账龄,出路给归属席自决(不自动回收)。
        'orphan-worktree-shell': (v) =>
          `孤儿壳(派生检出 .git 链接已断): ${v.path}(账龄 ${v.ageHours}h,断链目标 ${v.brokenGitdir};归属席确认无人用后 rm -rf 该壳 + git worktree prune)`,
      }
      const lines = (parsed.violations || [])
        .map((v) =>
          LABEL[v.kind]
            ? LABEL[v.kind](v)
            : `未识别的违规类别 kind=${String(v.kind)} ⇒ 请核对尺子与本守护是否同代`,
        )
        .join('\n')
      // 合法落点由本机路径推导:旧信文写死 `G:\IHUI-AI\.worktrees\`,在别的 checkout 上
      // 是一句跑不通的出路(§26 盘符按当次实测取值)。
      const landing = join(WORKTREE, '.worktrees')
      notifyGuardRed(
        '盘根外流:项目产物出现在声明白名单之外',
        `${lines}\n\n白名单:config/disk-root-allowlist.json(封闭集合,新增合法条目必须显式改配置并随 commit 提交)\n` +
          `worktree 合法落点:${landing}(AGENTS §12d);回收前逐条核实归属 —— 不可 prune 的登记项很可能是别的会话**正在用**的隔离检出\n` +
          `⚠️ 本信不构成删除依据:主工作树与 §5b 的外置 gitdir / *.git-backup-* 恢复源**禁止删除**;明细里若出现这类路径,那是尺子又瞎了,先查尺子不要动手\n` +
          `手动问责:node scripts/check-disk-root-hygiene.mjs --strict`,
        {
          severity: 'warning',
          // 〈原 10 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1865(门 103 C1 收口)〉首意: 去重身份只取"违规类别 + **计数分档**",明细行不进指纹(2026-10-03 立;
          dedupKey: `stray=${alertCountTier(c.diskRootStray)};content=${alertCountTier(c.declaredContentStray)};wtOutside=${alertCountTier(c.worktreeOutside)};orphan=${alertCountTier(c.orphanWorktreeShell)};held=${alertHeldTier(noteUndeterminedStreak(join(WORKTREE, '.ihui-agent', 'state', 'disk-root-stray-first.json')).firstMs).tier}`,
        },
      )
      log(
        `⚠️ 盘根卫生判红:外流 ${Number(c.diskRootStray) || 0} / 申报目录内 ${Number(c.declaredContentStray) || 0} / worktree 落点外 ${Number(c.worktreeOutside) || 0} / 孤儿壳 ${Number(c.orphanWorktreeShell) || 0}` +
          `(未判定 盘根维 ${uN}、申报内容维 ${cuN}、worktree 维 ${wN};不适用盘根 ${nN})`,
      )
      return
    }
    // 已判干净 ⇒ 摘掉外流持续计时起点(与上面 dedupKey 的 held 档成套,否则起点会背着历史时长)
    clearUndeterminedStreak(join(WORKTREE, '.ihui-agent', 'state', 'disk-root-stray-first.json'))
    log(
      `✅ 盘根卫生:0 违规(白名单对账 + 申报目录内容对账 + worktree 落点全在 ${join(WORKTREE, '.worktrees')} + 孤儿壳 0)` +
        (nN ? `;另有 ${nN} 个声明盘根在本机不适用(不是"已判干净",是"本机没有这块盘")` : ''),
    )
  } catch (e) {
    log(`⚠️ 盘根卫生自身异常(不改自愈与退出码):${String(e && e.message).slice(0, 160)}`)
  }
}

// ── git filter 残留巡检(2026-10-31 立) ──
// 立因(一手取证):Qoder CN 桌面端每次会话启动都跑
// `git config --name-only --get-regexp '^filter\..*\.(clean|smudge|process|required)$'`;
// 只要**任一作用域**(system/global/local)命中 filter 键,它就把工作树快照标成不可信
// (`(not collected: Git content filters are configured; working-tree cleanliness is unknown)`),
// 会话里从此看不到真实 git status。本机根因 = git-lfs 安装器把 `filter.lfs.*` 同时写进
// system(<Git 安装目录>/etc/gitconfig)与 global(~/.gitconfig);56 个仓库 `git lfs ls-files`
// 全空 ⇒ 这些键在本机没有任何消费者。复发通道 = 重装/升级 Git for Windows 或再跑一次
// `git lfs install`。处置边界:**只**摘 `lfs`;一旦出现非 lfs 的 filter 名就只报数点名、
// 绝不代删(那是别人的过滤器,删错一次 = 对方 checkout 全线失败)。
// 判机器状态 ⇒ 只写日志、不到人、不进提交链(§12e)。
// 注:本文件模块级日志函数名是 `log`(各函数的 opts 形参才叫 `logger`),本腿一律用 `log`。
const GIT_FILTER_AUDIT_TICK = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'git-filter-residue-audit-tick.ts',
)
const GIT_FILTER_AUDIT_INTERVAL_MS = 60 * 60 * 1000
// 探针 argv 单源(数组形参,禁止字符串拼接):--name-only 只回键名,不把可能带凭据的 value 读进日志
const GIT_FILTER_PROBE_ARGS = [
  'config',
  '--name-only',
  '--get-regexp',
  '^filter\\..*\\.(clean|smudge|process|required)$',
]

/**
 * 探针输出 ⇒ filter 名清单(去重,保持首次出现顺序)。
 * 行形如 `filter.<name>.<key>`:name = 首段之后到**最后一个点**之前的全部
 * (名里带点的 `filter.my.x.clean` 归 `my.x`,不是 `my`;只按第二个点切会把名字切坏)。
 * CRLF / 前后空白 / 空行一律忽略(Windows 上 git 的 stdout 是 CRLF);非 `filter.` 行丢弃。
 */
function parseGitFilterKeys(raw) {
  const names = []
  for (const line of String(raw ?? '').split(/\r?\n/)) {
    const key = line.trim()
    if (!key.startsWith('filter.')) continue
    const parts = key.split('.')
    if (parts.length < 3) continue
    const name = parts.slice(1, -1).join('.')
    if (name && !names.includes(name)) names.push(name)
  }
  return names
}

/**
 * 跑一次探针。git 的 `--get-regexp` 在**无匹配**时退出码是 1(不是故障)⇒ 这一支必须判"干净",
 * 不能与"取不到结论"并桶(§0.3:取不到落 null,由调用方记未判定,不记绿也不冒红)。
 */
function probeGitFilterKeys(bin) {
  try {
    return String(
      execFileSync(bin, [...GIT_SAFE_ARGS, ...GIT_FILTER_PROBE_ARGS], {
        cwd: WORKTREE,
        // §12g / 守门 193:派生 git 必须显式接管 stdio;不吃的子进程不写 stdio 本机会报 EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        timeout: 15000,
        encoding: 'utf8',
      }),
    )
  } catch (e) {
    if (e && e.status === 1) return ''
    return null
  }
}

function auditGitFilterResidue() {
  try {
    let last = 0
    try {
      last = Number(readFileSync(GIT_FILTER_AUDIT_TICK, 'utf8')) || 0
    } catch {
      /* 首次:没有 tick 就是该跑 */
    }
    if (Date.now() - last < GIT_FILTER_AUDIT_INTERVAL_MS) return
    try {
      mkdirSync(dirname(GIT_FILTER_AUDIT_TICK), { recursive: true })
      writeFileSync(GIT_FILTER_AUDIT_TICK, String(Date.now()))
    } catch {
      /* tick 写不下去也要判一次:否则一次盘错就永久失明 */
    }
    // git 不可用时退到 PATH 上的 git;真取不到结论由 probeGitFilterKeys 回 null(不猜)
    const bin = resolveGitBin() || 'git'
    const out = probeGitFilterKeys(bin)
    if (out === null) {
      log('ℹ️ git filter 配置巡检:未判定(git 取不到结论)⇒ 不记绿,下轮重试')
      return
    }
    const before = parseGitFilterKeys(out)
    if (before.length === 0) {
      log('✅ git filter 配置巡检:无 filter 键')
      return
    }
    if (!before.every((n) => n === 'lfs')) {
      // 非 lfs ⇒ 绝不代删,只点名(§0.10:失效方向是多要一次定向说明,不是多删一次)
      log(
        `⚠️ git filter 配置巡检:命中 ${before.length} 个 filter(${before.join(', ')})⇒ 含非 lfs,不自动摘除;` +
          '请人工确认后按作用域 git config <--system|--global|--local> --remove-section filter.<name>',
      )
      return
    }
    // 只有 lfs ⇒ 自动摘两个已知复发作用域(system = 安装器写、global = `git lfs install` 写)。
    // 逐作用域 try/catch:某个作用域本来就没有这一段是常态(git 会非零退出),不得渲染成故障;
    // 结论一律看**复测**,不看删除命令的退出码(那正是"没判写成判过"的那一型)。
    const failed = []
    for (const scope of ['--system', '--global']) {
      try {
        execFileSync(bin, [...GIT_SAFE_ARGS, 'config', scope, '--remove-section', 'filter.lfs'], {
          cwd: WORKTREE,
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
          timeout: 15000,
          encoding: 'utf8',
        })
      } catch (e) {
        const why = String((e && (e.stderr || e.message)) || '')
          .trim()
          .slice(0, 80)
        if (why) failed.push(`${scope}:${why}`)
      }
    }
    const afterRaw = probeGitFilterKeys(bin)
    if (afterRaw === null) {
      log(
        `⚠️ git filter 配置巡检:摘除后复测取不到结论(未判定)⇒ 不记"已摘除";逐作用域:${failed.join(' | ') || '无失败'}`,
      )
      return
    }
    const after = parseGitFilterKeys(afterRaw)
    if (after.length === 0) {
      log(
        '✅ git filter 配置巡检:已自动摘除 filter.lfs(system/global)' +
          (failed.length ? `;未命中的作用域(正常):${failed.join(' | ')}` : ''),
      )
      return
    }
    // 只写日志不喊人(§5e-1:这一格收信人除"管理员权限"外无整改动作;local 作用域也不归本腿删)
    log(
      `⚠️ git filter 配置巡检:摘除失败,仍有 filter(${after.join(', ')})(可能落在 local 作用域或需管理员权限);逐作用域:${failed.join(' | ') || '无失败'}`,
    )
  } catch (e) {
    log(`⚠️ git filter 配置巡检自身异常(不改自愈与退出码):${String(e && e.message).slice(0, 160)}`)
  }
}

const MERGE_LOSS_UNDET_FILE = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'merge-loss-undetermined-first.json',
)
// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1896(门 103 C1 收口)〉首意: "这一轮取不到结论"与"对账层真的坏了"在到人信上必须是两件事。2026-10-17 上午共享 git 争用让该
const MERGE_LOSS_UNDET_HORIZON_MS = Number(
  process.env.IHUI_MERGE_LOSS_UNDET_HORIZON_MS || 30 * 60 * 1000,
)

/** 记"未判定"的起点并返回已持续时长(实现归 `noteUndeterminedStreak`,本格只绑定自己的状态件)。 */
function noteMergeLossUndetermined(nowMs = Date.now(), file = MERGE_LOSS_UNDET_FILE) {
  return noteUndeterminedStreak(file, nowMs)
}

function clearMergeLossUndetermined(file = MERGE_LOSS_UNDET_FILE) {
  clearUndeterminedStreak(file)
}

function auditMergeAdditionLoss() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-merge-addition-loss.mjs')
  if (!existsSync(script)) return
  let res = ''
  let outcome
  let errFirst = ''
  try {
    const out = execFileSync(process.execPath, [script, '--all-new'], {
      cwd: WORKTREE,
      encoding: 'utf8',
      windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
      timeout: 240000, // 守门 80:热路径派生一律带上限
      stdio: ['ignore', 'pipe', 'pipe'], // §12g;stderr 也必须接:否则"取不到输入"的信里连病名都没有(2026-10-17 那封只有结论没有原因)
    })
    res = String(out || '')
    outcome = classifyMergeLossOutcome(null)
  } catch (e) {
    res = String((e && e.stdout) || '')
    errFirst =
      String((e && e.stderr) || '')
        .split(/[\r\n]+/)
        .map((s) => s.trim())
        .filter(Boolean)[0] || ''
    outcome = classifyMergeLossOutcome(e)
  }
  if (outcome.kind === 'ok') {
    clearMergeLossUndetermined()
    return
  }
  if (outcome.kind === 'breach') {
    clearMergeLossUndetermined()
    // 取数归 `parseMergeLossCount`(单一真相源):令牌优先、散文兜底。2026-10-26 前这里内联
    // `丢失新增路径` 正则,而对账脚本措辞早已改成「丢失路径或回退内容」⇒ 恒取不到数,
    // 判红信正文写「共 ? 个路径」。
    const n = parseMergeLossCount(res)
    log(
      `⚠️ 合并吞并对账判红:发现合并抹掉对侧独有新增共 ${n} 个路径 —— 修法:node scripts/union-converge.mjs --apply(文件面零丢失 union,先不带 --apply 看报告)`,
    )
    notifyGuardRed(
      '合并吞并对账判红',
      `发现合并抹掉对侧独有新增共 ${n} 个路径 —— 后果是已入库功能被静默回滚,且这枚合并不产生冲突也不进 diff 报告。修法:node scripts/union-converge.mjs --apply(文件面零丢失 union,先不带 --apply 看报告)`,
      // 身份带**路径数的档位**(型③):多一个少一个路径不算新故障,跨档(含清到 0)才算。
      { severity: 'critical', dedupKey: `merge-loss-breach;tier=${alertCountTier(n)}` },
    )
    return
  }
  const { heldMs, firstMs } = noteMergeLossUndetermined()
  const why = [outcome.why, errFirst].filter(Boolean).join(' ⊕ ').slice(0, 240)
  if (heldMs >= MERGE_LOSS_UNDET_HORIZON_MS) {
    log(
      `⚠️ 合并吞并对账已连续 ${Math.round(heldMs / 60000)} 分钟取不到结论(${why})⇒ 按结构性故障喊人`,
    )
    // 身份走 `alertHeldTier` 那一把通用尺子(6h/24h/72h)。原先自造 30 分钟一档
    // (`Math.floor(heldMs / 30min)`)⇒ 一场"尺子瞎了"的故障一天最多可寄 48 封,与它自己
    // 想压的那个噪声是同一个形态(§5e-1:实时读数进正文,不进身份)。
    const held = alertHeldTier(firstMs)
    notifyGuardRed(
      '合并吞并对账持续取不到结论',
      `check-merge-addition-loss.mjs --all-new 连续 ${Math.round(heldMs / 60000)} 分钟没有可采信的结论 ⇒ 这一层现在是瞎的(别人机器上推来的合并只有这里判得到,提交链那道门不跑 commit-tree 旁路)。\n最近一次原因:${why}\n本段已持续 ${held.hours ?? '?'} 小时(档 ${held.tier})\n手工复跑取证:node scripts/check-merge-addition-loss.mjs --all-new`,
      { severity: 'warning', dedupKey: `merge-loss-undet;held=${held.tier}` },
    )
  } else {
    log(
      `ℹ️ 合并吞并对账未判定(${why})⇒ 单轮不冒"尺子坏了"的信;连满 ${Math.round(MERGE_LOSS_UNDET_HORIZON_MS / 60000)} 分钟(≈15 趟)才到人,当前已持续 ${Math.round(heldMs / 60000)} 分钟`,
    )
  }
}

// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l1976(门 103 C1 收口)〉首意: 本地恢复源的增量刷新层(§5b 里那条"唯一空白层")。
function refreshRecoverySource() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'git-backup-refresh.mjs')
  if (!existsSync(script)) return
  const call = (args, timeout) => {
    try {
      const out = execFileSync(process.execPath, [script, ...args], {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
        timeout,
        stdio: ['ignore', 'pipe', 'ignore'],
      })
      return { code: 0, out: String(out || '') }
    } catch (e) {
      return { code: typeof e.status === 'number' ? e.status : 2, out: String(e.stdout || '') }
    }
  }
  const judge = call(['--check'], 180000)
  if (judge.code === 0) return
  if (judge.code !== 1) {
    log(`恢复源体检异常(忽略,不阻断其余守护):exit ${judge.code}`)
    return
  }
  // 第 84 项(2026-11-21):必须把「恢复源缺席」与「恢复源落后」分开,否则读数把人读错。
  // 现场(现读):本机 D:/DevEnv/backups/git/IHUI-AI.git-backup-20260912 整个不在 ⇒ `--check`
  // 打印 `备份=(无)[missing]`、exit 1 ⇒ 旧逻辑接下去真跑一次 fetch(必然失败)、落一行
  // 「刷新失败 ⇒ 下次 tick 自动重试」并按"刷新失败"寄信。而这一态**重试一万轮也不会自愈**
  // (自动档禁建仓:--init 之外不许悄悄长出一棵仓),真实出路是人工建一份。
  // 失效方向:缺席 ⇒ 如实说缺席 + 给可执行出路 + 24h 只报一次 + 不寄"刷新失败"信;
  //           落后/损坏 ⇒ 原路径(重试 + 到人)一字不改。
  if (/备份=\(无\)|\[missing\]/.test(String(judge.out || ''))) {
    if (
      legThrottle(
        join(WORKTREE, '.ihui-agent', 'state', 'backup-absent-notice-last.json'),
        24 * 60 * 60 * 1000,
        Date.now(),
        log,
      )
    )
      log(
        `ℹ️ 本地恢复源缺席(不是刷新失败:自愈层没有对象可刷)⇒ 需人工建一份:node scripts/git-backup-refresh.mjs --init(建完 --check 即转 exit 0;自动档不代建,§5b)`,
      )
    return
  }
  const applied = call([], 15 * 60 * 1000) // 增量 fetch 大 gitdir 可到分钟级
  if (applied.code === 0) {
    const to = (applied.out.match(/→\s*([0-9a-f]{7,})/) || [])[1]
    log(`✅ 本地恢复源已增量追平(§5b 空白层)${to ? ` → ${to}` : ''}`)
    // 追平即清偿"这场故障已经多久"的起点,否则下一场失败会拿上一场的账直接落到最高档。
    clearUndeterminedStreak(
      join(WORKTREE, '.ihui-agent', 'state', 'backup-refresh-fail-first.json'),
    )
    return
  }
  log(
    `⚠️ 本地恢复源刷新失败(exit ${applied.code})⇒ 下次 tick 自动重试;手动:node scripts/git-backup-refresh.mjs`,
  )
  // 恢复源不追平 = 宿主再删一次 .git 时只能恢复到旧提交(§5b 记的"回滚 97 个提交"同型),
  // 属"只有守护看得见"的红 —— 判红必须到人,邮件是旁路,失败不影响下轮重试本身。
  notifyGuardRed(
    '本地恢复源刷新失败',
    `git-backup-refresh.mjs 刷新 exit ${applied.code} ⇒ 本地恢复源正在落后于 main,宿主清除 .git 后从它恢复等价回滚。手动:node scripts/git-backup-refresh.mjs`,
    // 身份带出口形态与**已持续档**(2026-10-17;实测 21 封平铺、间隔均值 4.05h,细节移
    // .ihui-agent/archive/AGENTS_trim-2026-10-25.md):6h/24h/72h 各升级一次(跨档即新身份 ⇒ 立即到人),
    // 同档内由窗口压住;起点件在追平成功时清除,不拿上一场故障的账续命。
    {
      severity: 'critical',
      dedupKey: `backup-refresh-fail;exit=${applied.code};held=${alertHeldTier(noteUndeterminedStreak(join(WORKTREE, '.ihui-agent', 'state', 'backup-refresh-fail-first.json')).firstMs).tier}`,
    },
  )
}

// 〈原 15 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2026(门 103 C1 收口)〉首意: ══ 判红 → 邮件到人层(2026-09-24 立,§5e 唯一通道)═══════════════════════════════
export function alertCountTier(n) {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return '0'
  if (v === 1) return '1'
  if (v <= 3) return '2-3'
  if (v <= 7) return '4-7'
  return '8+'
}

/**
 * 收件人 = apps/api/.env 的 ALERT_EMAIL_TO(§5e:缺该键 ⇒ 告警链整条排除)。
 * process.env 优先,便于当场取证;本函数只读,绝不写回任何 env 域。
 */
function resolveAlertTo() {
  const fromEnv = String(process.env.ALERT_EMAIL_TO || '').trim()
  if (fromEnv) return fromEnv
  try {
    for (const line of readFileSync(join(WORKTREE, 'apps', 'api', '.env'), 'utf8').split(/\r?\n/)) {
      const m = /^\s*ALERT_EMAIL_TO\s*=\s*(.+?)\s*$/.exec(line)
      if (m) return m[1].replace(/^["']|["']$/g, '')
    }
  } catch {
    /* .env 读不到 = 无收件人,由调用方如实降级并写明原因 */
  }
  return ''
}

/**
 * 拼派发器 argv(纯函数,镜像测试钉契约)。
 * ⚠️ 绝不传 `--env-file`:tsx v4 会把它劫持转发给 node 自身,路径不存在时 node 直接 exit 9
 * (§5e 实测坑;check-credential-health 同款约束)。多行中文正文一律 --message-file。
 */
export function buildGuardMailArgv({
  to,
  title,
  severity,
  messageFile,
  dryRun = false,
  alertId = '',
  forceAlert = false,
}) {
  return [
    TSX_ENTRY,
    BRAND_MAIL_SCRIPT,
    '--to',
    to,
    '--title',
    title,
    '--severity',
    severity,
    '--source',
    'git-guardian',
    '--message-file',
    messageFile,
    // 把本层真正拿去重的那个身份交给出口(2026-10-19):不给它,出口的投递台账只能按标题分组,
    // 于是"元运维巡检红"两条**不同身份**的重报会被量算仪数成"同一身份 15 分钟 2 封"的假风暴。
    // 交出去之后:台账按真身份分桶,真·同一身份重复才叫风暴;而本层与出口窗口同为 4 小时、
    // 键又同为该身份 ⇒ 本层放行时出口必然也放行,不会出现"守护以为寄了、出口悄悄压下"。
    ...(alertId ? ['--alert-id', alertId] : []),
    ...(forceAlert ? ['--force-alert'] : []),
    ...(dryRun ? ['--dry-run'] : []),
    '--strict', // 成功 exit 0 / 失败 exit 1,本层据此写/清 UNDELIVERED 标记
  ]
}

// 〈原 10 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2099(门 103 C1 收口)〉首意: 子进程输出转诊断文本:逐行脱敏 + 截断。
export { redactChildOutput }

/** dry-run 通道判定:派发器自报"至少一条通道齐备"才算可用(与 check-credential-health 同判据) */
export const judgeDryRunChannel = isDryRunChannelReady

/**
 * 出口 exit 0 的结论判定(纯函数,2026-11-02)。
 * 出口 `notify-deploy-failure.ts` 被 `--alert-id` 窗口压住时**同样 exit 0**(退出码不能动:
 * 它被 bridge / monitor / credential-health 三条调用方共用),所以"寄出"与"压住"只能靠
 * stdout 上的 `__DISPOSITION__=<kind>` 区分:
 *   · 明确 delivered ⇒ 只有它算寄出;
 *   · 明确 suppressed ⇒ 未寄出(调用方只计数、不得续窗口起点);
 *   · 其它明确标记 ⇒ 也不算寄出(不认识的失败标记不得折成送达);
 *   · 取不到标记 ⇒ **fail-open 按旧行为当成功**,绝不因读不懂输出而制造新的漏报。
 */
export function judgeDispatchStdout(stdout) {
  // 容忍 CRLF(子进程输出经管道时可能是 \r\n):标记必须独占一行,避免正文里偶发同名字串被误读
  const m = /^__DISPOSITION__=([a-z]+)\r?$/m.exec(String(stdout ?? ''))
  const kind = m ? m[1] : ''
  if (kind === 'suppressed')
    return { ok: false, suppressed: true, why: '出口按标识去重压住(本轮未寄)' }
  if (kind === 'delivered') return { ok: true, why: '已送达' }
  if (kind === '') return { ok: true, why: '已送达(出口未给处置标记,按旧行为)' }
  return { ok: false, why: `出口处置=${kind},非投递` }
}

/** 品牌派发器的一次调用:异常/超时一律归为失败,绝不抛出(通知层不能把守护带崩) */
function dispatchGuardMail({
  title,
  desp,
  severity,
  dryRun = false,
  alertId = '',
  forceAlert = false,
}) {
  if (!existsSync(TSX_ENTRY) || !existsSync(BRAND_MAIL_SCRIPT)) {
    return {
      ok: false,
      why: `品牌派发器缺失(tsx=${existsSync(TSX_ENTRY)} 脚本=${existsSync(BRAND_MAIL_SCRIPT)})`,
    }
  }
  const to = resolveAlertTo()
  if (!to) return { ok: false, why: '无收件人(apps/api/.env 缺 ALERT_EMAIL_TO)' }
  let msgFile = null
  try {
    mkdirSync(NOTIFY_MSG_DIR, { recursive: true })
    // 无 BOM UTF-8 文件:命令行参数要过一层控制台代码页(GBK),多行中文必被截坏(§5e)
    msgFile = join(NOTIFY_MSG_DIR, `${Date.now()}-${process.pid}.txt`)
    writeFileSync(msgFile, desp, 'utf8')
    const r = spawnSync(
      process.execPath,
      buildGuardMailArgv({
        to,
        title,
        severity,
        messageFile: msgFile,
        dryRun,
        alertId,
        forceAlert,
      }),
      {
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
        timeout: NOTIFY_DISPATCH_TIMEOUT_MS,
      },
    )
    if (r.error)
      return {
        ok: false,
        why: `派发器进程异常(${r.error.code || r.error.name}): ${redactChildOutput(r.error.message)}`,
      }
    if (dryRun)
      return { ok: judgeDryRunChannel(r.stdout), why: `通道判定: ${redactChildOutput(r.stdout)}` }
    // 压住 ≠ 寄出:出口在身份窗口内会静默压下并 exit 0,旧写法把它当成功,于是族窗口
    // 拿一次根本没寄出的尝试重新起算(2026-11-02 实测:16:54:42.043Z 台账 suppressed,
    // 同秒日志却写"已寄出")。判定单源在 judgeDispatchStdout。
    if (r.status === 0) return judgeDispatchStdout(r.stdout)
    return { ok: false, why: `exit=${r.status} ${redactChildOutput(r.stderr || r.stdout)}` }
  } catch (e) {
    return { ok: false, why: `派发器调用异常: ${redactChildOutput((e && e.message) || e)}` }
  } finally {
    // §26:临时物用完必须删 —— 守护身份下落错的临时文件没人回收
    if (msgFile) rmSync(msgFile, { force: true })
  }
}

function readNotifyText(file) {
  try {
    return readFileSync(file, 'utf8')
  } catch {
    return ''
  }
}

function writeNotifyJson(file, obj) {
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, JSON.stringify(obj, null, 1), 'utf8')
}

// 〈原 16 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2164(门 103 C1 收口)〉首意: 守护判红时的唯一出口。**旁路通知,不改自愈行为本身**:整个函数体裹 try,
export function auditDispatchSites(src) {
  const lines = String(src || '').split('\n')
  const sites = []
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i]
    // 注释里提到的 `notifyGuardRed()` 不是派发点(§0.3:判据要落在真调用的那一行)
    const t = raw.trim()
    if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue
    // 回调接线不是派发点:`notify: (t, d) => notifyGuardRed(t, d)` 只是把出口函数接进执行单元,
    // 真正那一次派发在执行单元内的 `callNotify` 侧 —— 同一物理调用计两次,会把"补一处"变成"补两处"。
    if (/^(?:notify|notifyGuardRed)\s*:\s*\([^)]*\)\s*=>\s*(?:notify|notifyGuardRed)\(/.test(t))
      continue
    // 调用点:标识符前不得是 `= , : ( ! . & |`(赋值/默认参数/引用都不是派发)
    if (!/(?:^|[^\w.$=,:(!&|?])(?:notify|notifyGuardRed)\(/.test(raw)) continue
    // 选项块 = 本次调用自身:直到出现"整行只有一个右括号"那行为止(多行调用即闭合行)
    let j = i
    while (j < lines.length && j < i + 40 && !/^\s*\)/.test(lines[j])) j += 1
    const block = lines.slice(i, Math.min(j + 1, lines.length)).join('\n')
    const name = (block.match(/(?:notify|notifyGuardRed)\(\s*[`']([^`'\n]+)[`']/) || [])[1] || '?'
    sites.push({
      line: i + 1,
      name,
      hasDedupKey: /dedupKey/.test(block),
      hasForce: /force:\s*true/.test(block),
    })
  }
  return sites
}

/**
 * §T6 自愈层(2026-11-12 扩容):报警前按「族 id 优先 / name 回退」找路由,只跑**已登记的安全幂等器物**,
 * 且必须「器物跑通 + 同一把只读尺子复判判绿」两段都成立才 return true 抑制发信。
 *
 * 为什么认族 id:策略表 scripts/data/alert-delivery-policy.json 现 33 条,旧表只有一条精确 name
 * 路由 ⇒ 30+ 族零覆盖。族 id(policyEntry.id,:2917 已算好,本层只复用不重算)是稳定身份;
 * 而「lint-staged stdio 三针缺口」没有对应族条目,必须保留 name 精确匹配作兜底(行为不得变)。
 * 两级都找不到 ⇒ return false(fail-open 照寄),与扩容前完全一致。
 *
 * 为什么每条路由都必须 healer + recheck 两段:器物 exit 0 只证明"跑完",不证明"修好"
 * (例:补丁器物在上游改版的安装副本上可能 exit 0 却一针没打上)。复判必须再跑**只读**尺子,
 * 两绿才抑制;任一异常/未判定/超时一律 return false 落到发信面,绝不因自愈失败漏报真故障。
 *
 * 登记门槛(六条全满足才进表,宁可空表也不造危险路由):器物幂等 / 不改 git 历史 /
 * 不碰任何工作树未提交文件 / 不写生产签出 D:/DevEnv/ihui-prod / 不重启服务 / 不改判据本身。
 * AUTO_HEAL_LEDGER 里标 manual 的族(prod-foreign-work / merge-addition-loss / 逐字回潮等)
 * 一律不接自动自愈 —— 它们要改历史或覆盖他人未提交工作。逐条核实与排除清单见本次报告。
 *
 * 三态节流 + 熔断 + 在途占位,状态落 .ihui-agent/state/git-guardian-self-heal-state.json:
 * 形态照抄 :339-345 / :3225-3240 的对齐自愈 —— 节流 30min 防「每 2 分钟一轮把修变成新负载」,
 * 最多 3 次熔断防「失败也换个更吵的形态」,inFlight 占位防并发重派且 finally 必清(异常不留僵死锁)。
 * 读状态失败一律按空表处理(fail-open):台账坏了不该把自愈永久禁用,更不该打穿整轮 tick。
 * 本层与 AUTO_HEAL_LEDGER(健康轮次派发器物)是两套,互不改写。
 */

// —— 状态与护栏常量(与对齐自愈同形;路径/阈值只在这里定义一次)——
const SELF_HEAL_STATE_FILE = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'git-guardian-self-heal-state.json',
)
const SELF_HEAL_THROTTLE_MS = 30 * 60 * 1000
const SELF_HEAL_MAX_ATTEMPTS = 3
// 器物单步封顶:超时必被 execFileSync 抛成异常 ⇒ trySelfHeal 的 catch 一律 return false 照寄。
// 在途占位僵死阈值 = 单步 timeout + 余量:进程被带走没走到 finally 时,下一轮(2min)要能放行,
// 绝不让残留的 inFlight:true 把该族永久挡在自愈之外(需求:异常后下轮不被永久挡住)。
const SELF_HEAL_STEP_TIMEOUT_MS = 120_000
const SELF_HEAL_INFLIGHT_STALE_MS = SELF_HEAL_STEP_TIMEOUT_MS + 60_000

/** 读自愈状态:坏 JSON / 非对象 / 读不到 ⇒ 空表(fail-open),形态同 readAlignHealAttempts(:3196)。 */
function readSelfHealState(p = SELF_HEAL_STATE_FILE) {
  try {
    const v = JSON.parse(readFileSync(p, 'utf8'))
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    return v
  } catch {
    return {}
  }
}
/** 写自愈状态:原子 tmp+rename,失败只返回 false(台账写不进不得打断整轮 tick),形态同 :3207。 */
function writeSelfHealState(map, p = SELF_HEAL_STATE_FILE) {
  try {
    mkdirSync(dirname(p), { recursive: true })
    const tmp = `${p}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify(map, null, 1), 'utf8')
    renameSync(tmp, p)
    return true
  } catch {
    return false
  }
}

// —— 原样板两段化:lint-staged 三针(name 精确匹配兜底,行为与原 healLintStagedPins 逐字等价)——
// 器物 scripts/lib/patch-lint-staged-stdio.mjs:头注 :7 明写「Idempotent」、:8「--check 只读判针」,
// 只改 node_modules 里 lint-staged@17.3.0 的 3 个文件(gitignored,非工作树未提交文件),
// 不碰历史/生产签出/服务/判据。原函数把 apply 与 --check 塞进一个 try,现拆成 healer/recheck,
// 调用顺序、timeout=60_000、stdio 三态、异常语义、复判正则逐字不变。
function healLintStagedPinsApply({ logger = log } = {}) {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'patch-lint-staged-stdio.mjs')
  if (!existsSync(script)) {
    logger(`ℹ️ 自愈:补丁脚本不在位(${script})⇒ 跳过`)
    return false
  }
  try {
    execFileSync(process.execPath, [script], {
      cwd: WORKTREE,
      windowsHide: true,
      timeout: 60_000,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return true
  } catch (e) {
    logger(`⚠️ 自愈:lint-staged 重打异常:${String((e && e.message) || e).slice(0, 120)}`)
    return false
  }
}
function healLintStagedPinsRecheck({ logger = log } = {}) {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'patch-lint-staged-stdio.mjs')
  try {
    const out = execFileSync(process.execPath, [script, '--check'], {
      cwd: WORKTREE,
      windowsHide: true,
      timeout: 60_000,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const ok = !/NEEDS-PATCH/.test(String(out)) && /check done/.test(String(out))
    logger(`ℹ️ 自愈:lint-staged 三针重打${ok ? '成功' : '后仍未全齐'}`)
    return ok
  } catch (e) {
    logger(`⚠️ 自愈:lint-staged 重打异常:${String((e && e.message) || e).slice(0, 120)}`)
    return false
  }
}

// —— 族 id 路由:local-restore-refresh-family(策略表 prefix「本地恢复源刷新失败」)——
// 器物 scripts/git-backup-refresh.mjs:头注 :25 明写「全程只读工作树仓库、只写工作树之外」,
// :14 增量 fetch(幂等)、:18「--check(零副作用体检,守护每轮跑)」、:24「--check 与 --dry-run 一支都不建」。
// 只写工作区外的备份 gitdir,不改主仓历史、不碰工作树未提交文件、不写 D:/DevEnv/ihui-prod、
// 不重启服务、不改判据。healer 跑 apply(增量 fetch),recheck 跑同一器物的 --check ——
// 与巡检腿 refreshRecoverySource() :2617 判红用的是**同一把只读尺子**(code 0 已追平 / 1 落后 / 其它未判定)。
// 绝不把 apply exit 0 当修成:--check 非绿(execFileSync 抛)一律 return false 照寄。
function healLocalRestoreRefreshApply({ logger = log } = {}) {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'git-backup-refresh.mjs')
  if (!existsSync(script)) {
    logger(`ℹ️ 自愈:恢复源器物不在位(${script})⇒ 跳过`)
    return false
  }
  try {
    execFileSync(process.execPath, [script], {
      cwd: WORKTREE,
      windowsHide: true,
      timeout: SELF_HEAL_STEP_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return true
  } catch (e) {
    logger(`⚠️ 自愈:恢复源刷新异常:${String((e && e.message) || e).slice(0, 120)}`)
    return false
  }
}
function healLocalRestoreRefreshRecheck({ logger = log } = {}) {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'git-backup-refresh.mjs')
  try {
    execFileSync(process.execPath, [script, '--check'], {
      cwd: WORKTREE,
      windowsHide: true,
      timeout: SELF_HEAL_STEP_TIMEOUT_MS,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    // --check exit 0 = 已追平(绿);非 0 会抛进 catch ⇒ 未判定/落后都绝不抑制。
    return true
  } catch (e) {
    const code = typeof (e && e.status) === 'number' ? e.status : '?'
    logger(`ℹ️ 自愈:恢复源复判 --check 非绿(exit ${code})⇒ 不抑制`)
    return false
  }
}

/**
 * 自愈路由表:键优先按 policyEntry.id(族 id)查,查不到回退 name 精确匹配,再找不到 return false。
 * 值统一 { healer, recheck }:healer 跑幂等器物,recheck 用同一把只读尺子复判;两段都 true 才抑制。
 * 只登记上面逐条核实过六条门槛的族;找不到合格器物的族一律不登记(fail-open 照寄)。
 */
const SELF_HEAL_ROUTES = {
  // 保留原路由(键名逐字不动);策略表无对应族 id,只能走 name 回退。
  'lint-staged stdio 三针缺口': {
    healer: healLintStagedPinsApply,
    recheck: healLintStagedPinsRecheck,
  },
  'local-restore-refresh-family': {
    healer: healLocalRestoreRefreshApply,
    recheck: healLocalRestoreRefreshRecheck,
  },
}

/**
 * 派发前自愈决策:任何异常/未判定/超时一律 return false(fail-open,落到 :3007 继续发信)。
 * 所有外部依赖(routes / stateFile / 阈值 / familyId)都可注入 ⇒ 单元级可零真跑、零真写默认位置、
 * 零真发信地复现六态。severity / 正文 / alertId / dedupKey / 族窗口计数一律不碰。
 */
function trySelfHeal({
  name,
  familyId,
  now = Date.now(),
  logger = log,
  routes = SELF_HEAL_ROUTES,
  stateFile = SELF_HEAL_STATE_FILE,
  throttleMs = SELF_HEAL_THROTTLE_MS,
  maxAttempts = SELF_HEAL_MAX_ATTEMPTS,
  inflightStaleMs = SELF_HEAL_INFLIGHT_STALE_MS,
} = {}) {
  try {
    // ① 两级查表:族 id 优先 → name 回退 → 都没有就 return false(行为与扩容前完全一致)。
    const route = (familyId && routes[familyId]) || routes[name] || null
    if (!route || typeof route.healer !== 'function' || typeof route.recheck !== 'function') return false
    const key = familyId || name

    // ② 三态护栏:读状态(失败按空表)/熔断/节流/在途占位。
    const state = readSelfHealState(stateFile)
    const entry = state[key] || {}
    const attempts = Number(entry.attempts) || 0
    if (attempts >= maxAttempts) return false // 熔断:失败也要有上限,转人工照寄
    if (Number(entry.lastAttemptAt) && now - Number(entry.lastAttemptAt) < throttleMs) return false // 节流
    if (entry.inFlight === true) {
      // 正常路径 finally 必清;残留占位超过僵死阈值(进程被带走没走到 finally)一律放行,
      // 绝不让一个 inFlight:true 把该族永久挡住(需求:异常后下轮不被永久挡住)。
      if (Number(entry.inFlightAt) && now - Number(entry.inFlightAt) < inflightStaleMs) return false
    }
    // 先落「已尝试 + 在途」再跑:即使器物把本进程带走,也不会留下"没记过却跑了"的半拉账。
    writeSelfHealState(
      {
        ...state,
        [key]: {
          ...entry,
          lastAttemptAt: now,
          attempts: attempts + 1,
          inFlight: true,
          inFlightAt: now,
        },
      },
      stateFile,
    )
    let healed = false
    try {
      // ③ 器物 + 复判:healer 的 true 只是"跑通",必须再过 recheck 这把只读尺子才算修成。
      const ran = route.healer({ now, logger })
      healed = ran === true && route.recheck({ now, logger }) === true
    } finally {
      // ④ inFlight 必清(异常也不留僵死锁);成功则 attempts 归零,失败保留计数供熔断用。
      const after = readSelfHealState(stateFile)
      const cur = after[key] || {}
      writeSelfHealState(
        {
          ...after,
          [key]: {
            ...cur,
            attempts: healed ? 0 : cur.attempts,
            inFlight: false,
            inFlightAt: 0,
          },
        },
        stateFile,
      )
    }
    return healed === true
  } catch (e) {
    logger(`⚠️ 自愈层异常(忽略,回退报警):${String((e && e.message) || e).slice(0, 120)}`)
    return false
  }
}

export function notifyGuardRed(name, detail, opts = {}) {
  const {
    severity = 'warning',
    now = Date.now(),
    dispatch = dispatchGuardMail,
    stateFile = NOTIFY_STATE,
    undelFile = NOTIFY_UNDEL,
    windowMs: windowMsIn = notifyWindowMs(),
    failCooldownMs = notifyFailCooldownMs(),
    dedupKey = '',
    force = false,
    // 策略表落点可注入:单元测试必须能测「无策略时的默认窗口」,否则生产策略表一改
    // (例如给某告警族加 8h/24h 冷却)测试就跟着变,红的不是产品而是夹具。默认值不变。
    policyFile = ALERT_DELIVERY_POLICY_FILE,
    logger = log,
  } = opts
  try {
    // §噪声治理:severity==='info' 的派发只登记不寄信(尺子哑了/自愈成功汇报/良性抖动),
    // 绝不占人通道。真实故障一律 warning(默认)或更高,不受影响。
    if (severity === 'info') {
      logger(`ℹ️ 仅登记不发信(severity=info):${name}`)
      return { sent: false, suppressed: true, why: 'log-only severity=info' }
    }
    // 降噪策略(2026-11-02):同族 24h 窗口 + 抑制计数。只改"多久寄一封",不改正文/判据;
    // 策略表到期 ⇒ 自动回到默认窗口(多喊一次),绝不因配置陈旧而静默。
    const policyHit = force
      ? null
      : matchAlertDeliveryPolicy(name, loadAlertDeliveryPolicy(policyFile).entries, {
          today: new Date(now).toISOString().slice(0, 10),
        })
    const policyEntry = policyHit && !policyHit.expired ? policyHit.entry : null
    if (policyHit?.expired)
      logger(
        `⚠️ 告警降噪策略已到期(${policyHit.entry.id} reviewBy=${policyHit.entry.reviewBy})⇒ 本轮按默认窗口,不再压:${name}`,
      )
    const windowMs = Math.max(windowMsIn, policyEntry ? policyEntry.cooldownMs : 0)
    if (!force) {
      // --check 是 CI 口径(零副作用),通知归真巡检轮;显式开关只关"要不要发",不关"发几封"
      if (process.env.GIT_GUARDIAN_NOTIFY_DISABLED === '1')
        return { sent: false, why: 'GIT_GUARDIAN_NOTIFY_DISABLED=1,已关闭' }
      if (CHECK_ONLY) return { sent: false, why: '--check 模式零副作用,不发' }
      // 同类最小间隔:同一告警类(按名)在 CLASS_MIN 内已通报过则压住,止住"详情微变就每 2 分钟重发"
      // 的告警疲劳;首报与跨档(持续档/计数档)重报不受影响。默认 0 = 不节流(行为不变)。
      const classMinMs = notifyClassMinIntervalMs()
      if (classMinMs > 0) {
        const prev = parseNotifyState(readNotifyText(stateFile))[name]
        if (prev && now - prev.ts < classMinMs) {
          return {
            sent: false,
            suppressed: true,
            why: `同类(${name}) ${Math.round(classMinMs / 60000)} 分钟内已通报,本轮压住`,
          }
        }
      }
    }
    // 指针腿四态的回调面是两参(夹具钉死),第三参到不了这里 ⇒ 按标题查同一张稳定身份表兜底
    const stableKey = dedupKey || gitdirPointerDedupKey(name)
    const fp = stableKey ? stableAlertFingerprint(name, stableKey) : alertFingerprint(name, detail)
    const state = parseNotifyState(readNotifyText(stateFile))
    const prevEntry = state[name]
    // 族级窗口(2026-11-02):策略命中的告警按「族前缀」冷却,而不是按指纹 —— 同一段外部线路
    // 故障的 sev 档会在 90% 阈值上下抖(2↔3),指纹抖动不得把 24h 窗口绕成 1.5~2h 一封。
    // 首次上线还没有族标记时,用同族已有告警的最晚 ts 作窗口起点(升级后不补寄一封)。
    const policyLedgerKey = policyEntry ? `__policy__:${policyEntry.id}` : ''
    let familyMark = policyLedgerKey ? state[policyLedgerKey] : null
    if (policyLedgerKey && !(familyMark && Number.isFinite(familyMark.ts))) {
      let latest = 0
      for (const [k, v] of Object.entries(state)) {
        if (k === policyLedgerKey || !k.startsWith(policyEntry.prefix)) continue
        const ts = Number(v && v.ts)
        if (Number.isFinite(ts) && ts > latest) latest = ts
      }
      if (latest > 0) familyMark = { fp: name, ts: latest, delivered: true, n: 0 }
    }
    const policyHold = Boolean(
      policyEntry && familyMark && now - Number(familyMark.ts) < policyEntry.cooldownMs,
    )
    // 2026-12-09 存量结构态档(standing):「分叉/推送阻塞/清单漂移/反馈积压/既有缺口」这类
    // 结构性欠账不是新故障,按 24h 族窗仍会攒成每天十几封(实测 12-09 27 次投递)。
    // 策略表 standing:true 的族改按 standingReminderMs(缺省 30 天;9 个紧族自带 7 天)
    // 才再提醒一次,其余轮次一律压住并计数 —— 判据照旧逐轮判红,只改"多久寄一封"。
    const standingMs =
      policyEntry && policyEntry.standing
        ? Number(policyEntry.standingReminderMs) || STANDING_REMINDER_DEFAULT_MS
        : 0
    const standingHold = Boolean(
      standingMs > 0 &&
        familyMark &&
        Number.isFinite(Number(familyMark.ts)) &&
        familyMark.delivered !== false &&
        now - Number(familyMark.ts) < standingMs,
    )
    if (
      !force &&
      (standingHold || policyHold || !shouldAlert(state, name, fp, now, { windowMs, failCooldownMs }))
    ) {
      // 压住不是丢弃:同一窗口内每次重报都计数落盘,下一封正文给"已压住 N 次"的汇总读数。
      const counter = standingHold || policyHold ? familyMark : prevEntry
      const n = (Number(counter && counter.n) || 0) + 1
      try {
        if (standingHold || policyHold)
          writeNotifyJson(stateFile, {
            ...state,
            [policyLedgerKey]: { ...familyMark, fp: name, n },
          })
        else if (prevEntry && prevEntry.fp === fp)
          writeNotifyJson(stateFile, { ...state, [name]: { ...prevEntry, n } })
      } catch {
        /* 计数写不进去只影响下一封的汇总读数,不影响压住本身 */
      }
      logger(
        `ℹ️ 同类身份窗口内已通报,本轮压住(本窗口累计 ${n} 次):${name}${policyEntry ? ` [策略 ${policyEntry.id}]` : ''}`,
      )
      return {
        sent: false,
        suppressed: true,
        why: `同一原因窗口内已通报,本轮压住(累计 ${n} 次${
          standingHold
            ? `,存量结构态 ${Math.round(standingMs / 3600000)}h 后再提醒`
            : policyHold
              ? `,族窗口 ${Math.round(policyEntry.cooldownMs / 3600000)}h`
              : ''
        })`,
      }
    }
    // §T6 自愈层:发信前先按族 id / name 找路由,只跑已登记的安全幂等器物;
    // 必须「器物跑通 + 只读尺子复判判绿」两段都成立才跳过发信(记 info),
    // 任何异常/未判定/超时/未登记一律回退原报警(fail-safe,绝不因自愈失败漏报真故障)。
    if (!force) {
      try {
        const healed = trySelfHeal({
          name,
          familyId: policyEntry ? policyEntry.id : undefined, // :2917 已算好的 policyEntry,复用不重算
          now,
          logger,
          // 单元注入口(仅测试用):可覆盖 routes/stateFile/阈值/familyId,零真跑、零真写默认位置、零真发信。
          ...(opts.selfHeal && typeof opts.selfHeal === 'object' ? opts.selfHeal : {}),
        })
        if (healed === true) {
          logger(`✅ 自愈成功,跳过报警:${name}(下轮复检确认)`)
          return { sent: false, selfHealed: true, why: `自愈成功:${name}` }
        }
      } catch (e) {
        logger(`⚠️ 自愈层异常(忽略,回退报警):${String((e && e.message) || e).slice(0, 120)}`)
      }
    }
    const title = `【git-guardian】${name}`
    // 策略命中的族用族计数(它才是"本窗口共压住几次"的真相源);其余沿用同名计数。
    const suppressedCount = Number(
      (policyEntry && familyMark ? familyMark.n : prevEntry && prevEntry.n) || 0,
    )
    const desp =
      `${detail}\n\n` +
      (suppressedCount > 0
        ? `本窗口内同族重报已压住 ${suppressedCount} 次(只计数、不逐封寄;下一次汇总在窗口届满时)。\n`
        : '') +
      `来源:git-guardian 周期守护(计划任务 "${TASK_NAME}",每 2 分钟一趟)@ ${hostname()}。\n` +
      `去重:同指纹 ${Math.round(windowMs / 60000)} 分钟窗口内只寄一封(按身份去重、无总量封顶);` +
      `内容变化视为新故障立即重报。投递失败按 ${Math.round(failCooldownMs / 60000)} 分钟退避重试并留 UNDELIVERED 标记。\n` +
      (stableKey
        ? `本告警按稳定身份去重(判据:违规类别与计数),明细行不进指纹 —— 清单里多一个条目/路径变化不算新故障,` +
          `否则多会话并发建删 worktree 会把窗口绕成虚设。真变化(违规类别或计数变了)仍立即重报。\n`
        : '') +
      `本层只是旁路通知,不改变守护的自愈行为;紧急静音:GIT_GUARDIAN_NOTIFY_DISABLED=1。`
    const callDispatch = () => {
      // 身份交给出口(台账按真身份分桶);force 档必须同时给 --force-alert,否则
      // "人工核验一次通道"会被出口那一侧的窗口悄悄压下,而自测的本意就是"必须真发一封"。
      const alertId = `git-guardian;${name};${fp.slice(0, 12)}`
      // 派发器抛异常 = 投递失败(写 UNDELIVERED、按退避重试),不是"通知层炸了就走人" ——
      // 失败必须响(§5e);真正的兜底是外层 catch,它接的是落盘/状态这类结构性异常。
      try {
        return dispatch({ title, desp, severity, dryRun: false, alertId, forceAlert: force })
      } catch (e) {
        return {
          ok: false,
          why: `派发器调用异常(通知层接住): ${String((e && e.message) || e).slice(0, 160)}`,
        }
      }
    }
    if (force) {
      // 人工核验入口(--notify-test):不读写去重状态(一次手工测试不该污染或抢占窗口)
      const r = callDispatch()
      if (r.ok) {
        // 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2259(门 103 C1 收口)〉首意: **自测成功也清 UNDELIVERED 标记**(2026-10-03 补)。原先只有真实告警那条路径清,
        try {
          rmSync(undelFile, { force: true })
        } catch {
          /* 标记清不掉不影响"通道已验通"这个事实,下一轮真实投递还会再清 */
        }
        logger(`✅ 通知自测已送达: ${name} → ${maskEmail(resolveAlertTo())}`)
        // 投递台账由唯一出口 `notify-deploy-failure.ts` 记(`--probe-deliver` 那一趟也算),
        // 本层不再另写一份 —— 两边都写就是把一封数成两封。
      } else {
        writeNotifyJson(undelFile, { ts: now, name, fp, why: r.why })
        logger(`⚠️ 通知自测失败: ${name} — ${r.why}`)
      }
      return { sent: Boolean(r.ok), why: r.why }
    }
    const r = callDispatch()
    if (r.ok) {
      const sentState = withAlertMark(state, name, fp, now, true, { n: 0 })
      if (policyLedgerKey) sentState[policyLedgerKey] = { fp: name, ts: now, delivered: true, n: 0 }
      writeNotifyJson(stateFile, sentState)
      rmSync(undelFile, { force: true }) // 下一次成功投递自动清除失败标记(§5e)
      logger(`✅ 判红通报已寄出: ${name} → ${maskEmail(resolveAlertTo())}`)
    } else if (r.suppressed) {
      // 出口窗口压住(2026-11-02):这一轮**根本没有寄出**。只累加抑制计数,绝不写 ts / 绝不 n=0 ——
      // 一次没寄出的尝试不得成为族窗口的新起点(实测那是重喊时刻被无限推后的真因)。
      // 不写 UNDELIVERED:压住不是投递失败,按失败退避重试只会制造第二轮噪声。
      const counter = policyEntry ? familyMark : prevEntry
      const n = (Number(counter && counter.n) || 0) + 1
      try {
        if (policyEntry && familyMark)
          writeNotifyJson(stateFile, {
            ...state,
            [policyLedgerKey]: { ...familyMark, fp: name, n },
          })
        else if (prevEntry && prevEntry.fp === fp)
          writeNotifyJson(stateFile, { ...state, [name]: { ...prevEntry, n } })
        // 没有任何可保留的旧时刻 ⇒ 宁可不落这一格计数,也绝不凭空写一个 ts(那正是本缺陷的形态)。
      } catch {
        /* 计数写不进去只影响下一封的汇总读数,不影响"压住"本身 */
      }
      logger(
        `ℹ️ 出口身份窗口内已通报,本轮压住(本窗口累计 ${n} 次):${name}${policyEntry ? ` [策略 ${policyEntry.id}]` : ''}`,
      )
      return { sent: false, suppressed: true, why: r.why }
    } else {
      // 失败不记"已送达"⇒ 下轮(退避后)还会重试;标记落盘让人在 --status/日志里看得见
      writeNotifyJson(stateFile, withAlertMark(state, name, fp, now, false))
      writeNotifyJson(undelFile, { ts: now, name, fp, why: r.why })
      logger(
        `⚠️ 判红通报投递失败: ${name} — ${r.why}(已写 UNDELIVERED 标记,${Math.round(failCooldownMs / 60000)} 分钟后重试)`,
      )
    }
    return { sent: Boolean(r.ok), why: r.why }
  } catch (e) {
    // 兜底:通知层自身任何异常都吞掉 —— 守护崩了比不发邮件严重得多(原自愈与退出码不受影响)
    try {
      logger(`⚠️ 通知层自身异常(已忽略,不影响自愈): ${String((e && e.message) || e).slice(0, 160)}`)
    } catch {}
    return { sent: false, why: '通知层自身异常(已忽略)' }
  }
}

/** 通知层健康摘要(供 --status 如实显示:已配置/无收件人/上次投递失败) */
function notifySummary() {
  try {
    const to = resolveAlertTo()
    const undel = readNotifyText(NOTIFY_UNDEL)
    let undelivered = null
    if (undel) {
      try {
        undelivered = JSON.parse(undel)
      } catch {
        undelivered = { raw: undel.slice(0, 200) }
      }
    }
    const state = parseNotifyState(readNotifyText(NOTIFY_STATE))
    return {
      configured: Boolean(to) && existsSync(TSX_ENTRY) && existsSync(BRAND_MAIL_SCRIPT),
      to: to ? maskEmail(to.split(',')[0].trim()) : '(无收件人:apps/api/.env 缺 ALERT_EMAIL_TO)',
      disabled: process.env.GIT_GUARDIAN_NOTIFY_DISABLED === '1',
      windowMs: notifyWindowMs(),
      alerts: Object.entries(state).map(([k, v]) => ({
        name: k,
        delivered: v.delivered,
        ts: new Date(v.ts).toISOString(),
      })),
      undelivered,
    }
  } catch (e) {
    return {
      configured: false,
      error: `通知层状态无法判定(${String((e && e.message) || e).slice(0, 120)})`,
    }
  }
}

// ── 收敛器收尾对齐停摆的阈值判据与检查(2026-09-25 票 O74,纯函数化以便构造输入取证) ──

/** 阈值解析:cfg 显式值 > env(IHUI_ALIGN_STALL_FAILS / IHUI_ALIGN_STALL_AGE_MS)> 默认 3 / 600000 */
function alignStallThresholds(cfg = {}) {
  const envFails = parseInt(process.env.IHUI_ALIGN_STALL_FAILS ?? '', 10)
  const envAge = parseInt(process.env.IHUI_ALIGN_STALL_AGE_MS ?? '', 10)
  return {
    minFails: Number.isFinite(cfg.minFails)
      ? cfg.minFails
      : Number.isFinite(envFails)
        ? envFails
        : ALIGN_STALL_DEFAULT_FAILS,
    minAgeMs: Number.isFinite(cfg.minAgeMs)
      ? cfg.minAgeMs
      : Number.isFinite(envAge)
        ? envAge
        : ALIGN_STALL_DEFAULT_AGE_MS,
  }
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2351(门 103 C1 收口)〉首意: 该不该喊人:**连续失败 ≥ minFails 且 最后失败距今 ≥ minAgeMs** 才 alert。
export function shouldAlertAlignStall(state, nowMs, cfg = {}) {
  const { minFails, minAgeMs } = alignStallThresholds(cfg)
  if (
    !state ||
    typeof state !== 'object' ||
    Array.isArray(state) ||
    !Number.isFinite(state.consecutiveFailures)
  ) {
    return { alert: false, reason: '状态缺失或不可读(无法判定 ⇒ 不喊)', fails: null, ageMs: null }
  }
  const fails = state.consecutiveFailures
  if (fails < minFails) {
    return { alert: false, reason: `连续失败 ${fails} 次 < 阈值 ${minFails}`, fails, ageMs: null }
  }
  if (!Number.isFinite(state.lastFailAt)) {
    return { alert: false, reason: 'lastFailAt 缺失(无法判定 ⇒ 不喊)', fails, ageMs: null }
  }
  const ageMs = nowMs - state.lastFailAt
  if (ageMs < minAgeMs) {
    return {
      alert: false,
      reason: `最后失败距今 ${Math.round(ageMs / 1000)}s < 阈值 ${minAgeMs}ms`,
      fails,
      ageMs,
    }
  }
  return {
    alert: true,
    reason: `连续失败 ${fails} 次且 ${Math.round(ageMs / 60000)} 分钟未恢复`,
    fails,
    ageMs,
  }
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2390(门 103 C1 收口)〉首意: 自愈尝试台账(跨轮):读不出/坏 JSON 一律当"空台账"重新开始,**不得**因此永久禁用自愈
export function readAlignHealAttempts(p = ALIGN_HEAL_ATTEMPT_LOG) {
  try {
    const v = JSON.parse(readFileSync(p, 'utf8'))
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    return v
  } catch {
    return {}
  }
}

/** 写尝试台账:失败只返回 false(自愈记录丢不得让本层抛,抛了会打断整轮 tick) */
export function writeAlignHealAttempts(map, p = ALIGN_HEAL_ATTEMPT_LOG) {
  try {
    mkdirSync(dirname(p), { recursive: true })
    const tmp = `${p}.${process.pid}.tmp`
    writeFileSync(tmp, JSON.stringify(map, null, 1), 'utf8')
    renameSync(tmp, p) // 原子替换:与收敛器侧 recordAlignOutcome 同一形态
    return true
  } catch {
    return false
  }
}

// 〈原 12 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2418(门 103 C1 收口)〉首意: 纯判据(导出以便独立钉死):这一轮该不该派一次对齐自愈。
export function decideAlignHeal(state, ledger, now, cfg = {}) {
  const throttleMs = Number.isFinite(cfg.throttleMs) ? cfg.throttleMs : ALIGN_HEAL_THROTTLE_MS
  const maxAttempts = Number.isFinite(cfg.maxAttempts) ? cfg.maxAttempts : ALIGN_HEAL_MAX_ATTEMPTS
  const disabled = Boolean(cfg.disabled)

  if (disabled) return { heal: false, why: '自愈被 ALIGN_HEAL_DISABLED=1 显式关掉' }
  // 计数为 0 = 上轮对齐是好的,没有任何事要修。别在健康时也去派生对齐器。
  const fails = state && Number.isFinite(state.consecutiveFailures) ? state.consecutiveFailures : 0
  if (fails < 1) return { heal: false, why: '对齐台账无失败(无需自愈)' }
  const lastTry = ledger && Number.isFinite(ledger.lastAttemptAt) ? ledger.lastAttemptAt : 0
  const used = ledger && Number.isFinite(ledger.attempts) ? ledger.attempts : 0
  if (used >= maxAttempts) {
    return { heal: false, why: `自愈已用满 ${used}/${maxAttempts} 次 ⇒ 熔断,转人工` }
  }
  if (lastTry && now - lastTry < throttleMs) {
    return {
      heal: false,
      why: `距上次自愈 ${Math.round((now - lastTry) / 60000)} 分钟 < 节流 ${Math.round(throttleMs / 60000)} 分钟`,
    }
  }
  return { heal: true, why: `失败 ${fails} 次且可自愈(第 ${used + 1}/${maxAttempts} 次)`, used }
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2450(门 103 C1 收口)〉首意: 收尾对齐停摆的**自愈**(2026-10-04 立)。
export function healConvergeAlignStall(opts = {}) {
  const {
    now = Date.now(),
    statePath = CONVERGE_ALIGN_STATE,
    attemptLogPath = ALIGN_HEAL_ATTEMPT_LOG,
    cfg = {},
    // 测试注入口:镜像测试绝不在真仓库里派生对齐器
    run = null,
    log: logFn = log,
  } = opts

  const disabled = cfg.disabled ?? process.env.IHUI_ALIGN_HEAL_DISABLED === '1'
  const state = readAlignStateSafe(statePath)
  const ledger = readAlignHealAttempts(attemptLogPath)
  const d = decideAlignHeal(state, ledger, now, { ...cfg, disabled })
  if (!d.heal) {
    if (d.why && !disabled) logFn(`ℹ️ 收尾对齐自愈未派发:${d.why}`)
    return { healed: false, ok: false, why: d.why, attempts: ledger.attempts ?? 0 }
  }

  // 〈原 10 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2483(门 103 C1 收口)〉首意: 先落"已尝试",再跑:这样即使派发器本身把本进程带走(超时/异常),也不会留下一条
  const nextAttempts = (d.used ?? 0) + 1
  const ledgerWritten = writeAlignHealAttempts(
    { lastAttemptAt: now, attempts: nextAttempts, lastWhy: d.why },
    attemptLogPath,
  )
  if (!ledgerWritten) {
    logFn(
      `⚠️ 收尾对齐自愈台账写入失败(${attemptLogPath}):节流/熔断将从下一轮起失效(每轮都会重派)—— 请修该路径的可写性`,
    )
  }
  // 刻意**不**再写一份进程内副本:跨轮时进程内存不可靠,台账文件才是唯一真凭据 ——
  // 两处各记一次必然漂移(本仓反复登记的同型)。

  const timeoutMs = Number(cfg.runTimeoutMs ?? 15 * 60 * 1000)
  let ran = { ok: false, why: '未执行(注入替身缺席)' }
  try {
    ran = run
      ? run()
      : (() => {
          const r = spawnSync(process.execPath, ['scripts/git-sync-converge.mjs', '--align-only'], {
            cwd: WORKTREE,
            encoding: 'utf8',
            windowsHide: true,
            timeout: timeoutMs,
            stdio: ['ignore', 'pipe', 'pipe'], // 无 input ⇒ ignore 三态(本机派生 git 的既有判据)
          })
          if (r.error) return { ok: false, why: `派发异常:${r.error.code || r.error.name}` }
          if (r.timedOut) return { ok: false, why: `派发超时(${timeoutMs}ms)` }
          return { ok: r.status === 0, why: `exit=${r.status}` }
        })()
  } catch (e) {
    ran = { ok: false, why: `自愈调用异常:${String((e && e.message) || e).slice(0, 120)}` }
  }

  // **回读台账**判成败(见函数头注:不能只信 rc)
  const after = readAlignStateSafe(statePath)
  const failsAfter =
    after && Number.isFinite(after.consecutiveFailures) ? after.consecutiveFailures : null
  const ok = failsAfter === 0
  // 2026-10-04 复核补:对齐层跑完也写同一个 tick —— 否则 healWorktreeTracked 的节流
  // 永远看不到"对齐层刚跑过",节流形同虚设(两边各写一次才是闭环,单写不读或单读不写都是半拉)。
  // 写失败只记日志:节流戳丢一次的后果是多跑一遍,不是正确性问题。
  try {
    mkdirSync(dirname(WORKTREE_ALIGN_TICK), { recursive: true })
    writeFileSync(WORKTREE_ALIGN_TICK, String(now), 'utf8')
  } catch (e) {
    logFn(
      `ℹ️ 对齐层节流戳写入失败(下轮可能多跑一遍工作区自愈):${String((e && e.message) || e).slice(0, 100)}`,
    )
  }
  logFn(
    `${ok ? '✅ 自愈成功' : '⚠️ 自愈未修复'}: 收尾对齐(${ran.why}) ⇒ 失败计数 ${
      failsAfter === null ? '读不到' : failsAfter
    }${ok ? '' : ' ⇒ 仍需人工'}`,
  )
  if (ok) {
    // 归零台账:故障已除,留着的计数会让下一轮真故障一开始就撞上熔断余量。
    try {
      writeAlignHealAttempts(
        { lastAttemptAt: now, attempts: 0, lastWhy: `已恢复:${ran.why}` },
        attemptLogPath,
      )
    } catch {
      /* 台账写失败不影响"已恢复"这个结论 */
    }
  }
  return { healed: true, ok, why: ran.why, attempts: nextAttempts, failsAfter }
}

/** 读对齐台账;读不到/坏 JSON 一律返回 null("无法判定"),不抛(同收敛器侧 readAlignState 形态) */
function readAlignStateSafe(p) {
  try {
    const v = JSON.parse(readFileSync(p, 'utf8'))
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null
    return v
  } catch {
    return null
  }
}

// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2567(门 103 C1 收口)〉首意: 每轮 tick 的收尾对齐停摆检查。notify 出口可注入(镜像测试用假派发器断言参数,
export function checkConvergeAlignStall(opts = {}) {
  const {
    now = Date.now(),
    statePath = CONVERGE_ALIGN_STATE,
    notify = notifyGuardRed,
    cfg = {},
    // 自愈出口可注入(镜像测试绝不在真仓库里派生对齐器)
    heal = healConvergeAlignStall,
  } = opts
  try {
    let state = null
    try {
      state = JSON.parse(readFileSync(statePath, 'utf8'))
    } catch {
      return { alert: false, reason: '状态文件读不到/坏 JSON ⇒ 无法判定,不喊' }
    }
    // 2026-10-04:**先自愈,再判要不要喊**(顺序不能反 —— 反了就还是"先发信再说")。
    // 只有自愈没把失败计数归零、且已用满熔断次数,才升级为喊人;否则等于每轮发一封
    // "正在修"的邮件,那比不修更吵。
    let healNote = ''
    try {
      const h = heal({ now, statePath, cfg: cfg.heal ?? {} })
      if (h?.healed) {
        healNote = `\n自动修复:已派 ${'git-sync-converge.mjs --align-only'}(${h.why}) ⇒ ${
          h.ok
            ? '失败计数已归零,本条自行解除'
            : `仍未修复(失败计数 ${h.failsAfter ?? '读不到'}),需人工`
        }`
        if (h.ok) {
          return {
            alert: false,
            reason: `已自动修复(对齐自愈成功,尝试 ${h.attempts} 次)${healNote ? '' : ''}`,
            healed: true,
          }
        }
      } else if (h && h.why) {
        // 2026-10-04 复核补(细节移 .ihui-agent/archive/AGENTS_trim-2026-10-25.md):熔断/节流两档的 why
        // 也要写进 healNote —— 熔断是「自动修已停手,等人」,最该让人看见;节流档原先既不修也不喊,
        // 现在至少把「为什么这次没修」写进日志与正文,不再是静默重试。
        healNote = `\n自动修复:本轮未派发(${h.why}) ⇒ 机器已自愈 ${h.attempts ?? 0} 次;仍需人工`
        log(`ℹ️ 收尾对齐自愈未派发:${h.why}`)
      }
    } catch (e) {
      // 自愈自身异常**不得**阻断喊人:这是最后一层,静默退化比抛出去危险得多。
      healNote = `\n自动修复:自愈层自身异常,已跳过(${String((e && e.message) || e).slice(0, 120)})`
    }
    const d = shouldAlertAlignStall(state, now, cfg)
    if (!d.alert) return d
    const detail =
      `收敛器收尾对齐(git-sync-converge → heal-worktree-tracked --align-drift)连续失败 ${d.fails} 次,` +
      `已 ${Math.round((d.ageMs ?? 0) / 60000)} 分钟未恢复。长期失败意味着工作区持续落后 HEAD(§12d 静默回滚温床)。\n` +
      `最后失败时间: ${new Date(state.lastFailAt).toISOString()}\n` +
      `rc/真因(收敛器 alignFailureNote 原文): ${String(state.lastNote ?? '(无)').slice(0, 200)}\n` +
      `状态文件: ${statePath}\n` +
      // 出口 1(§5e-1):此前这一格**连尺子命令都没给**,只给一个状态文件路径 ——
      // 比"手动:xxx"还退一档,收信人拿到信完全无从下手。补三条真能用的:
      // ① 只读复现对齐器这一格;② **只跑对齐**(2026-10-04 新增,见下);
      // ③ 真跑收敛(它自身幂等,失败会留 note)。
      // ② 为什么必需(实测 24.8 小时停摆的结构性原因):`alignWorktreeAfterHeadMove` 只在
      // **真的推进了 HEAD** 之后才被调,而"本地提交已被远端包含"那一轮实测 7 秒 rc=0 且
      // 整段跳过 ⇒ 台账不归零 ⇒ **只给 ③ 时,收信人在本地已同步的常态下怎么跑都解不掉这条告警**。
      `出路:node scripts/git-sync-converge.mjs --align-only(只跑收尾对齐,幂等,台账即归零) / node scripts/git-sync-converge.mjs --status(只读看对齐状态) / node scripts/git-sync-converge.mjs(跑一轮收敛,幂等)` +
      // 自愈痕迹入正文:收信人第一眼就要知道"机器已经自己试过几次、为什么没成",
      // 否则每次都得回头翻日志才知道这封信是自动修复失败后的升级(2026-10-04)。
      healNote
    notify('converge-align-stall', detail, {
      // dedupKey(§5e-1 配套,6 封):正文含 `已 N 分钟未恢复` 与失败时刻,逐轮变。
      // 身份取"失败次数档位 + 真因类别"。原写法 `Math.min(fails,9)` 只**截顶**未折档
      // —— 1→2→…→9 每一档都是新身份(注释却自称"分档"),同一场停摆最多另寄 9 封;
      // 现走 `alertCountTier` 这一把通用尺子(0/1/2-3/4-7/8+,跨档才算真恶化)。
      dedupKey: `align-stall;fails=${alertCountTier(d.fails)}`,
    })
    return d
  } catch (e) {
    log(
      `⚠️ 收敛对齐停摆检查自身异常(已忽略,不影响自愈): ${String((e && e.message) || e).slice(0, 160)}`,
    )
    return { alert: false, reason: '检查异常(已吞)' }
  }
}

/** 〈原 22 行头注已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-24.md#git-guardian-L2743〉 受管 `.env` 的「键值被悄悄清空」巡检 + 到人(2026-09-26 立,PLAN G-223 第三格)。 */
/**
 * `.env` 那一族"这一轮取不到输入"的信(不可判定 / 未判定 / 退出码与结论不符)必须有持续性门槛。
 *
 * 为什么(2026-10-17 同族审计点名的型②残留格):守护每 2 分钟一趟(任务 `IHUI-AI git-guardian`,
 * 本文件 :36/:107 现读),而这把尺子的正常一趟是秒级读数 ⇒ **单轮**取不到输入最常见的成因就是本机
 * 并发争用(别席正在重写 env / 派生被抢),它不是"这一格瞎了",寄信只会把人叫来看一个已经好了的东西。
 * 连满 30 分钟(≈15 趟)全是取不到,才够格按结构性故障到人。方向照 §0.10:短窗只报名并写明已持续多久,
 * 绝不是放行;跨持续档(`alertHeldTier`)即新身份立刻重报,不会被压成静音。
 */
const ENV_UNDET_FILE = join(WORKTREE, '.ihui-agent', 'state', 'env-drift-undetermined-first.json')
const ENV_UNDET_HORIZON_MS = Number(process.env.IHUI_ENV_UNDET_HORIZON_MS || 30 * 60 * 1000)

export function notifyEnvUndetermined(
  name,
  detail,
  notify,
  logger,
  file = ENV_UNDET_FILE,
  horizonMs = ENV_UNDET_HORIZON_MS,
  keyPrefix = 'env-undet',
) {
  const { firstMs, heldMs } = noteUndeterminedStreak(file)
  const held = alertHeldTier(firstMs)
  if (heldMs >= horizonMs) {
    notify(
      name,
      `${detail}\n这已连到 ${Math.round(heldMs / 60000)} 分钟(门槛 ${Math.round(horizonMs / 60000)} 分钟 ≈ 守护 15 趟)⇒ 这一格现在是**瞎的**,不再只是"这一轮抢不到"。\n持续档=${held.tier}(跨档即刻重报;起点件 ${file},取到任一确定结论即清零)`,
      { dedupKey: `${keyPrefix};name=${name};tier=${held.tier}`, severity: 'info' },
    )
    logger(`⚠️ ${name}:连续 ${Math.round(heldMs / 60000)} 分钟取不到结论 ⇒ 已派发到邮件通道`)
    return { mailed: true, heldMs, tier: held.tier }
  }
  logger(
    `ℹ️ ${name}:单轮取不到输入 ⇒ 只报名不寄信(连满 ${Math.round(horizonMs / 60000)} 分钟才到人;当前已持续 ${Math.round(heldMs / 60000)} 分钟)`,
  )
  return { mailed: false, heldMs, tier: held.tier }
}

export function auditEnvDrift(opts = {}) {
  const {
    notify = notifyGuardRed,
    run = runEnvDriftProbe,
    logger = log,
    // 这两枚只为准成对夹具而开(测试不得碰真 .ihui-agent/state 的台账、也不得等真 30 分钟):
    // 生产调用一律走默认值,语义与不带参数逐字相同。
    undetFile = ENV_UNDET_FILE,
    horizonMs = ENV_UNDET_HORIZON_MS,
  } = opts
  const probe = run()
  if (probe.missing) {
    // 判据被摘线的形态必须能被发现:尺子不在位 ≠ 一切正常(守门 70/76/81 同型)。
    // 两个文件都是被跟踪的,任何检出都该同时在场 ⇒ 这一档不是"机器态",不享受静默未判定。
    logger('⚠️ .env 漂移巡检没装车:scripts/check-env-drift.mjs 不在这台机上 ⇒ 这一格当前无人看守')
    notify(
      '.env 漂移巡检没装车(尺子文件不在这台机上)',
      'check-env-drift.mjs 不存在或被删 ⇒ 这一格当前无人看守,而账面看起来"什么都没发生"。',
      // dedupKey 必填(2026-10-19 全量派发点审计补齐):不写就退回 `alertFingerprint(name, detail)`
      // —— 那把尺子把 detail 归一成指纹,今天这段 detail 是常量所以碰巧稳定,但**任何一次改措辞
      // 都会静默换身份**,窗口当场作废、重寄一轮(§5e-1 型②)。身份只认语义主键,措辞只进正文。
      { dedupKey: 'env-drift;not-installed' },
    )
    return { state: 'not-installed' }
  }
  let parsed = null
  try {
    parsed = JSON.parse(probe.stdout)
  } catch {
    parsed = null
  }
  if (!parsed || !Array.isArray(parsed.verdicts)) {
    logger(
      `⚠️ .env 漂移巡检不可判定(exit ${probe.code},输出不是可解析 JSON)⇒ 手动:node scripts/check-env-drift.mjs`,
    )
    notifyEnvUndetermined(
      '.env 漂移巡检不可判定(尺子输出不是 JSON)',
      `派生 exit ${probe.code} 而 stdout 不可解析 ⇒ 判据本身坏了,不得当作"已通过"。` +
        `\nstdout 前 400 字符:${String(probe.stdout || '').slice(0, 400)}\n手动:node scripts/check-env-drift.mjs`,
      notify,
      logger,
      undetFile,
      horizonMs,
    )
    return { state: 'unreadable', code: probe.code }
  }
  const c = parsed.counts || {}
  if (Number(c.drift || 0) > 0) {
    logger(
      `❌ 受管 .env 检出键值漂移:${parsed.verdicts
        .filter((v) => v.state === 'drift')
        .map((v) => `${v.id}(${v.drift.length} 键)`)
        .join(', ')}`,
    )
    notify('.env 键值漂移(有键从非空变成空/整键缺失)', envDriftDetail(parsed, '漂移'), {
      severity: 'critical',
      // 键集漂移是**状态量**(§5e-1 可整改:收信人能干的事就是回填那一枚键),照旧一轮即到人。
      // 身份只放"漂掉的键名集合",实时条数进正文。
      dedupKey: `env-drift;keys=${parsed.verdicts
        .filter((v) => v.state === 'drift')
        .flatMap((v) => v.drift || [])
        .sort()
        .join('+')
        .slice(0, 600)}`,
    })
    clearUndeterminedStreak(undetFile)
    return { state: 'drift', counts: c }
  }
  if (Number(c.undetermined || 0) > 0) {
    logger(
      `❓ 受管 .env 巡检未判定:${parsed.verdicts
        .filter((v) => v.state === 'undetermined')
        .map((v) => v.id)
        .join(', ')}(不记为通过)`,
    )
    notifyEnvUndetermined(
      '.env 漂移巡检未判定(现文件缺失或无同目标备份可比)',
      envDriftDetail(parsed, '未判定'),
      notify,
      logger,
      undetFile,
      horizonMs,
    )
    return { state: 'undetermined', counts: c }
  }
  if (Number(probe.code) !== 0) {
    logger(
      `⚠️ .env 漂移巡检退出码与结论不符(exit ${probe.code} 却零漂移零未判定)⇒ 尺子坏了,手动:node scripts/check-env-drift.mjs`,
    )
    notifyEnvUndetermined(
      '.env 漂移巡检自身异常(退出码与结论不符)',
      envDriftDetail(parsed, '结论与退出码矛盾'),
      notify,
      logger,
      undetFile,
      horizonMs,
    )
    return { state: 'inconsistent', code: probe.code }
  }
  // 取到任何**确定结论**(绿 / 真漂移)⇒ 清掉"取不到"的起点:不得拿上一场争用的账续命。
  clearUndeterminedStreak(undetFile)
  return { state: 'clean', counts: c }
}

/** 派生那把尺子的唯一出口(可被测试整层替换):只读、带超时、不带控制台窗(§5b / 守门 52·80)。 */
function runEnvDriftProbe() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-env-drift.mjs')
  if (!existsSync(script)) return { missing: true, code: 2, stdout: '' }
  try {
    const stdout = String(
      execFileSync(process.execPath, [script, '--check', '--json'], {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
        timeout: 60000, // 守门 80:热路径派生一律带上限,挂死不拖垮整轮巡检
        maxBuffer: 1 << 22,
        stdio: ['ignore', 'pipe', 'ignore'],
      }) || '',
    )
    return { code: 0, stdout }
  } catch (e) {
    return { code: typeof e.status === 'number' ? e.status : 2, stdout: String(e.stdout || '') }
  }
}

// 〈原 5 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2791(门 103 C1 收口)〉首意: 告警正文的唯一拼装处。**只写键名与所用对照面的文件名/mtime**,一个值都不写(§5d)。
function envDriftDetail(parsed, kindLabel) {
  const lines = [
    `判定面:${parsed.face || '磁盘运行态'}`,
    `备份目录:${parsed.backupDir || '(未知)'}`,
  ]
  for (const v of parsed.verdicts || []) {
    if (v.state === 'drift') {
      const b = v.backup
        ? `对照=${v.backup.name}@${new Date(v.backup.mtimeMs).toISOString()}`
        : '对照=(无)'
      lines.push(
        `[漂移] ${v.id}(${b})\n  ${v.drift.map((d) => `${d.key}=${d.kind === 'missing' ? '整键缺失' : '值为空'}`).join('、')}`,
      )
    } else if (v.state === 'undetermined') {
      lines.push(`[未判定] ${v.id} —— ${v.reason};现文件:${v.currentPath}`)
    } else if (v.state === 'registered-only') {
      lines.push(`[登记不判] ${v.id} —— ${v.reason}`)
    }
  }
  const c = parsed.counts || {}
  return (
    `${kindLabel}:受管 .env 的目标 ${c.targets ?? 0} 个中,漂移 ${c.drift ?? 0} 个(键合计 ${c.driftKeys ?? 0})、` +
    `未判定 ${c.undetermined ?? 0} 个、登记不判 ${c.registeredOnly ?? 0} 个。\n` +
    `${lines.join('\n')}\n` +
    '这是"键从非空变成空/整键消失"的对账(判机器状态,不判提交内容);本信不含任何凭据值,只列键名。\n' +
    '手动复核:node scripts/check-env-drift.mjs(或 --verbose 追加每个键在备份里的值长度)。'
  )
}

/**
 * 家宽公网出口 IPv4 ↔ EdgeOne 源站期望 的巡检 + 到人(2026-10-21 立)。
 *
 * 立因(现读):2026-10 起公网链路改为 EdgeOne **源站直填家宽公网 IPv4**(取代 Cloudflare Tunnel
 * 跨境回源,实测回源 ttfb 10~45s → 0.28~0.34s)。该地址是动态的 —— 一变即全公网 5xx,而此前
 * 全仓无任何尺子看守。2026-10-21 立时写"本机无 EO API 凭据 ⇒ 只能量到 + 到人";**2026-10-28
 * 实测证伪**:生产 api 的 `.env` 里 TENCENT_SMS_* 能签名通过 teo.tencentcloudapi.com 且能
 * ModifyAccelerationDomain(同值回写 200 OK)⇒ 漂移先走 `scripts/repair-eo-origin.mjs` 自愈,
 * 自愈不成才到人(信里仍给人工出口,EO 控制台改源站那一格);期望值不再只靠人工台账,而是
 * 由 `refreshEoLiveLedger()` 把 EO 现配投影成运行时台账喂给判据,仓内台账仅作回落。
 * 判据仍住 `scripts/check-egress-ip-drift.mjs`(判机器状态 ⇒ 绝不进提交链 §12e,
 * 唯一调度器 = 本守护)。
 *
 * 三态分流(与尺子退出码同形,互不顶掉):
 *   drift     ⇒ log ❌ + notifyGuardRed(critical)。身份 = `egress-drift;faces=<漂的面>;tier=<持续档>`
 *              —— §5e-1:类别+主体,不含 sha/时刻/原始计数(门 224 射程);起点件钉住起始形状
 *              (§5e-1 型②,同 deploy-stall 教训),4h 窗口 + 跨 6h/24h/72h 档即新身份 ⇒ 同一漂移
 *              不会每轮(2 分钟)重寄,只会越拖越响。
 *   unjudged  ⇒ 走 notifyEnvUndetermined 持续门槛(探测公网有瞬时抖动,单轮不可达不是故障;
 *              连满 30 分钟 ≈ 15 趟才按"这一格瞎了"到人 —— 与 env-drift 同一把量过的尺子,不自拍新数)。
 *   ok        ⇒ 安静,并清掉两本起点账(不得拿上一场抖动的账续命)。
 * run/notify/logger 全可注入(§22c:镜像测试用假派发器断言"哪种结论发哪种身份",绝不真发信)。
 */
const EGRESS_UNDET_FILE = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'egress-ip-drift-undetermined-first.json',
)
const EGRESS_DRIFT_FILE = join(WORKTREE, '.ihui-agent', 'state', 'egress-ip-drift-first.json')
const EGRESS_UNDET_HORIZON_MS = Number(process.env.IHUI_EGRESS_UNDET_HORIZON_MS || 30 * 60 * 1000)

/**
 * 自愈腿(2026-10-28 立):EO 源站"可活读、可改写"之后,漂移不再只能到人。
 *
 * 前提变更如实登记:2026-10-21 立巡检时写的"本机无 EO API 凭据",2026-10-28 实测证伪 ——
 * 生产 api 的 `.env` 里 TENCENT_SMS_* 能签名通过 teo.tencentcloudapi.com,
 * 且 ModifyAccelerationDomain 同值回写 200 OK。于是期望值从"人工登记的台账"升级为
 * **EO 现配的投影**(运行时台账,写在 .ihui-agent/state/,不进仓),漂移则直接改回。
 * 唯一器物 = scripts/repair-eo-origin.mjs;本文件只负责派生与解析,判定留在那个脚本里。
 * 任何缺失/失败都返回可判对象并**回落**旧路(台账巡检 + 到人),自愈绝不把巡检本身拖死。
 */
const EGRESS_LIVE_LEDGER_FILE = join(WORKTREE, '.ihui-agent', 'state', 'eo-origin-live-ledger.json')

/** 把 EO 现配写成运行时台账。true = 成功(调用方据此换 --ledger);false = 回落仓内台账。 */
function refreshEoLiveLedger() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'repair-eo-origin.mjs')
  if (!existsSync(script)) return false
  try {
    const stdout = String(
      execFileSync(process.execPath, [script, '--print-ledger'], {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 60000,
        maxBuffer: 1 << 20,
        stdio: ['ignore', 'pipe', 'ignore'],
      }) || '',
    )
    const doc = JSON.parse(stdout)
    if (!doc || !Array.isArray(doc.rows)) return false
    mkdirSync(dirname(EGRESS_LIVE_LEDGER_FILE), { recursive: true })
    writeFileSync(EGRESS_LIVE_LEDGER_FILE, JSON.stringify(doc), 'utf8')
    return true
  } catch {
    return false
  }
}

/** 派生自愈器唯一出口:--apply 漂移即改并从公网入口验证(失败回滚),解析它的结论行。 */
function runEoRepair() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'repair-eo-origin.mjs')
  if (!existsSync(script)) return { missing: true }
  const args = [script, '--apply', '--json']
  try {
    const stdout = String(
      execFileSync(process.execPath, args, {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 300000, // 改源站 + 等 EO 部署 + 公网入口验证(默认 180s)的上限 + 富余
        maxBuffer: 1 << 20,
        stdio: ['ignore', 'pipe', 'ignore'],
      }) || '',
    )
    return { missing: false, ...JSON.parse(stdout) }
  } catch (e) {
    let parsed = null
    try {
      parsed = JSON.parse(String(e.stdout || ''))
    } catch {
      parsed = null
    }
    return {
      missing: false,
      state: (parsed && parsed.state) || 'failed',
      reason: (parsed && parsed.reason) || 'repair-crashed',
      ...(parsed || {}),
    }
  }
}

/** 派生那把尺子的唯一出口:只读、带超时、不带控制台窗(§5b / 守门 52·80)。 */
function runEgressProbe() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-egress-ip-drift.mjs')
  if (!existsSync(script)) return { missing: true, code: 2, stdout: '' }
  // 2026-10-28:期望改由 EO 现配投影(运行时可读),活读失败才回落仓内台账(旧行为)。
  const live = refreshEoLiveLedger()
  const args = [script, '--check', '--json']
  if (live) args.push('--ledger', EGRESS_LIVE_LEDGER_FILE)
  try {
    const stdout = String(
      execFileSync(process.execPath, args, {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true,
        timeout: 60000, // 探测三路公网 endpoint 各 8s 上限 + 富余;挂死不拖垮整轮巡检
        maxBuffer: 1 << 22,
        stdio: ['ignore', 'pipe', 'ignore'],
      }) || '',
    )
    return { code: 0, stdout }
  } catch (e) {
    return { code: typeof e.status === 'number' ? e.status : 2, stdout: String(e.stdout || '') }
  }
}

/** 告警正文唯一拼装处:面/逐源读数/逐行裁决 + 人工出路(EO 控制台改哪一格、端口多少)。 */
export function egressAlertDetail(parsed, kindLabel) {
  const lines = [
    `判定面:${parsed.face || '本机实时公网探测 vs 台账期望'}`,
    `台账:${parsed.ledgerPath || '(未知)'}`,
  ]
  lines.push(
    `探测源:${(parsed.sources || []).map((s) => `${s.url} => ${s.ok ? s.ip : `FAIL(${s.why})`}`).join(' | ')}`,
  )
  lines.push(`现测出口 IPv4:${parsed.currentIp || '(未取得)'}`)
  for (const v of parsed.verdicts || []) {
    if (v.state === 'drift')
      lines.push(
        `[漂移] ${v.face}:期望 ${v.expectedIPv4}:${v.port ?? '?'} ⇒ 现测 ${parsed.currentIp}。人工出路:腾讯云 EdgeOne 控制台 → 站点 ${v.face} → 源站配置,把源站 IP 改为 ${parsed.currentIp}(端口 ${v.port ?? 8801});归属:${v.owner || '(未登记)'}`,
      )
    else if (v.state === 'unjudged') lines.push(`[未判定] ${v.face} —— ${v.reason}`)
    else if (v.state === 'registered') lines.push(`[登记不判] ${v.face} —— ${v.reason}`)
  }
  return (
    `${kindLabel}:EdgeOne 源站直填的是**家宽动态公网 IPv4**;自愈腿已先尝试改源站,未成功才发这封信(失败形状见下行),现在需要人工接手。\n` +
    `${lines.join('\n')}\n` +
    "手动复核:node scripts/check-egress-ip-drift.mjs(结论行 PROBE-RESULT 恒纯 ASCII;curl 复现须 --noproxy '*' 强制 IPv4)。"
  )
}

export function auditEgressIpDrift(opts = {}) {
  const {
    notify = notifyGuardRed,
    run = runEgressProbe,
    logger = log,
    now = Date.now(),
    undetFile = EGRESS_UNDET_FILE,
    driftFile = EGRESS_DRIFT_FILE,
    horizonMs = EGRESS_UNDET_HORIZON_MS,
  } = opts
  const probe = run()
  if (probe.missing) {
    logger(
      '⚠️ 出口 IP 漂移巡检没装车:scripts/check-egress-ip-drift.mjs 不在这台机上 ⇒ 这一格当前无人看守',
    )
    notify(
      '出口 IP 漂移巡检没装车(尺子文件不在这台机上)',
      'check-egress-ip-drift.mjs 不存在或被删 ⇒ EdgeOne 源站直填的家宽动态 IP 无人看守,而账面看起来"什么都没发生"。',
      { dedupKey: 'egress-undet;not-installed' },
    )
    return { state: 'not-installed' }
  }
  let parsed = null
  try {
    parsed = JSON.parse(probe.stdout)
  } catch {
    parsed = null
  }
  // 2026-12-09:尺子新增 skipped 态(EO 站点被暂停/链路不在 EO 时,源站期望这件事本身
  // 不存在了)。这是**合法结论**,不是"输出越界":只落日志,绝不进到人通道。
  if (parsed && parsed.state === 'skipped') {
    logger(`⏭ 出口 IP 判据本轮跳过:${parsed.skipReason || 'EO 未在线上链路中'}`)
    return { state: 'skipped' }
  }
  if (!parsed || !['ok', 'drift', 'unjudged'].includes(parsed.state)) {
    notifyEnvUndetermined(
      '出口 IP 巡检不可判定(尺子输出不是可解析 JSON 或状态越界)',
      `派生 exit ${probe.code};stdout 前 300 字符:${String(probe.stdout || '').slice(0, 300)}\n手动:node scripts/check-egress-ip-drift.mjs`,
      notify,
      logger,
      undetFile,
      horizonMs,
      'egress-undet',
    )
    return { state: 'unreadable', code: probe.code }
  }
  if (parsed.state === 'drift') {
    // 2026-10-28:先自愈,自愈不成才喊人。镜像测试注入 run 时默认不跑真自愈(无 heal 注入 ⇒ null),
    // 旧用例行为不变;生产两条路径都不注入 ⇒ runEoRepair 生效。
    const healFn = Object.prototype.hasOwnProperty.call(opts, 'heal')
      ? opts.heal
      : Object.prototype.hasOwnProperty.call(opts, 'run')
        ? null
        : runEoRepair
    const heal = healFn ? healFn() : null
    if (heal && !heal.missing && (heal.state === 'repaired' || heal.state === 'ok')) {
      let probeOk = heal.state === 'ok'
      if (heal.state === 'repaired') {
        const again = run()
        try {
          probeOk = JSON.parse(again.stdout).state === 'ok'
        } catch {
          probeOk = false
        }
      }
      clearUndeterminedStreak(driftFile)
      clearUndeterminedStreak(undetFile)
      logger(
        heal.state === 'repaired'
          ? `✅ 公网出口 IP 漂移已自愈:EO 源站 ${heal.oldOrigin || parsed.expectedSet || '?'} → ${heal.origin}(出口 ${parsed.currentIp}),公网入口已验证${probeOk ? '' : ';运行时台账下轮重读'}`
          : `✅ 公网出口 IP 巡检:EO 现配 == 现测出口(${parsed.currentIp}),链路正常(仓内台账过期不影响判定)`,
      )
      return { state: 'self-healed', healed: heal.state, wan: parsed.currentIp }
    }
    const faces =
      (parsed.verdicts || [])
        .filter((v) => v.state === 'drift')
        .map((v) => v.face)
        .sort()
        .join('+') || 'na'
    // 起始形状钉 face 集合(同 deploy-stall 型②):事件中途又漂一枚面会进正文,但不另开身份刷屏
    const { firstMs, heldMs } = noteUndeterminedStreak(driftFile, now, { faces })
    const held = alertHeldTier(firstMs, now)
    logger(
      `❌ 公网出口 IP 与 EdgeOne 源站期望不一致(drift):${faces}(已持续 ${Math.round(heldMs / 60000)} 分钟,持续档=${held.tier})`,
    )
    const healNote =
      heal && !heal.missing && heal.state
        ? `\n自愈未完成:${heal.state}${heal.reason ? `(${heal.reason})` : ''}${heal.rolledBack === false ? ' [回滚也失败]' : ''}`
        : ''
    notify(
      '公网出口 IP 与 EdgeOne 源站期望不一致(全公网链路正在或即将 5xx)',
      `${egressAlertDetail(parsed, '漂移')}${healNote}\n已持续 ${Math.round(heldMs / 60000)} 分钟;持续档=${held.tier}(跨 6h/24h/72h 档即新身份重报)。`,
      {
        severity: 'critical',
        dedupKey: `egress-drift;faces=${faces};tier=${held.tier}`,
      },
    )
    clearUndeterminedStreak(undetFile)
    return {
      state: 'drift',
      faces,
      tier: held.tier,
      heal: heal && !heal.missing ? heal.state : 'skipped',
    }
  }
  // 2026-12-14: 台账所有面均"登记不判"(judge=false,EdgeOne 停用后无期望值可比)时,
  // 0 个可判面不是"看守层瞎了",而是没有这一维要判 —— 干净跳过并清起点账,不按未判定到人。
  // 判据取探测器 JSON 的 verdicts(单一真相源输出,本层不复算台账)。
  if (
    parsed.state === 'unjudged' &&
    Array.isArray(parsed.verdicts) &&
    parsed.verdicts.length > 0 &&
    parsed.verdicts.every((v) => v && v.state === 'registered')
  ) {
    logger('ℹ️ 出口 IP 巡检:台账无判据面(全部登记不判)⇒ 本轮干净跳过,不记为看守层瞎了')
    clearUndeterminedStreak(driftFile)
    clearUndeterminedStreak(undetFile)
    return { state: 'clean' }
  }
  if (parsed.state === 'unjudged') {
    logger('❓ 出口 IP 巡检未判定(探测源交叉不足或台账不可读/过期),不记为通过')
    notifyEnvUndetermined(
      '出口 IP 巡检未判定(公网探测交叉不足或台账不可读)',
      egressAlertDetail(parsed, '未判定'),
      notify,
      logger,
      undetFile,
      horizonMs,
      'egress-undet',
    )
    return { state: 'undetermined' }
  }
  clearUndeterminedStreak(driftFile)
  clearUndeterminedStreak(undetFile)
  return { state: 'clean' }
}

// 〈原 18 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l2949(门 103 C1 收口)〉首意: 生产签出外来工作巡检已外置至 scripts/git-guardian-prod-foreign.mjs
function rotateRunLogs() {
  const targets = [LOG, join(WORKTREE, '.ihui-agent', 'state', 'hook-logs', 'pre-commit.log')]
  const hookDir = join(WORKTREE, '.ihui-agent', 'state', 'hook-logs')
  try {
    for (const n of readdirSync(hookDir)) {
      if (!n.endsWith('.log')) continue
      const p = join(hookDir, n)
      if (!targets.includes(p)) targets.push(p)
    }
  } catch {
    // 目录不存在 = 还没人写过,不是故障;如实喊一行,免得"没清"和"清完了"长得一样。
    log('ℹ️ 运行日志回收:未找到 hook-logs 目录,本轮跳过')
  }
  let touched = 0
  for (const p of targets) {
    const r = rotateAppendLog(p)
    if (r.rotated) {
      touched += 1
      log(
        `✅ 运行日志回收:已归档 ${basename(p)} → ${basename(String(r.movedTo))}${r.removed.length ? ` / 删最旧 ${r.removed.length} 份` : ''}`,
      )
    }
    if (r.failed) {
      // 失败必须响:静默失败的表现永远是"看起来只是没到量"
      log(`⚠️ 运行日志回收失败:${r.path} —— ${r.failed}`)
    }
  }
  if (touched === 0) return
  log(`ℹ️ 运行日志回收本轮动了 ${touched} 个文件(其余按尺寸/稳定窗判定为无需动作)`)
}

// 会话全文落盘(第 4 格·观测腿)的过期回收:每会话一个独立 .log,按"天数 + 条数"双闸删旧,
// 但**最新一份永远豁免**(它是"最近一次到底怎么死的"唯一证据,删了等于把自愈能力削掉一块)。
// 判据全部 import 自 lib/session-transcript.mjs 的 decideRetention(单一真相源,§0.6),
// 本处只负责"取盘 + 调用 + 留声 + 删除",绝不在此复算保留期(第二份判据必漂移,§22c)。
function gcSessionTranscripts() {
  const dir = join(WORKTREE, TRANSCRIPT_DIR)
  let names = []
  try {
    names = readdirSync(dir)
  } catch {
    // 目录不存在 = 还没人派过会话,不是故障;如实喊一行,免得"没清"和"清完了"长得一样。
    log('ℹ️ 会话全文回收:未找到 transcripts 目录,本轮跳过')
    return
  }
  const entries = []
  for (const n of names) {
    if (!isTranscriptName(n)) continue // 只删自己人,绝不误删同目录里别的东西
    let mtimeMs = NaN
    try {
      mtimeMs = statSync(join(dir, n)).mtimeMs
    } catch {
      mtimeMs = NaN
    }
    entries.push({ rel: n, mtimeMs })
  }
  if (entries.length === 0) return
  const { keep, drop, undetermined } = decideRetention(entries)
  let removed = 0
  for (const d of drop) {
    try {
      unlinkSync(join(dir, d.rel))
      removed += 1
      log(`🗑️ 会话全文回收:删 ${d.rel}(${d.why})`)
    } catch (e) {
      // 删失败必须响:静默失败的表现永远是"看起来只是没到量",与 §5b 同一族失效。
      log(`⚠️ 会话全文回收失败:${d.rel} —— ${e?.code ?? e?.message ?? e}`)
    }
  }
  if (removed === 0 && undetermined.length === 0 && drop.length === 0) return
  log(
    `ℹ️ 会话全文回收:保留 ${keep.length} 份 / 删 ${removed} 份${undetermined.length ? ` / ${undetermined.length} 份 mtime 取不到未动(不猜,§0.3)` : ''}`,
  )
}

function healRootSeal() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'seal-c-root-stray.mjs')
  if (!existsSync(script)) return
  const call = (args) => {
    try {
      const out = execFileSync(process.execPath, [script, ...args], {
        cwd: WORKTREE,
        encoding: 'utf8',
        windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
        timeout: 120000, // 守门 80:热路径派生一律带上限,挂死不拖垮整轮巡检
        stdio: ['ignore', 'pipe', 'ignore'],
      })
      return { code: 0, out: String(out || '') }
    } catch (e) {
      return { code: typeof e.status === 'number' ? e.status : 2, out: String(e.stdout || '') }
    }
  }
  const first = call(['--check'])
  if (first.code === 0) return
  if (first.code !== 1) {
    log(`盘根封口体检异常(忽略,不阻断其余守护):exit ${first.code}`)
    return
  }
  const applied = call(['--apply'])
  const resealed = (applied.out.match(/\[(?:MISSING|REAL-DIR)→sealed\]/g) || []).length
  if (resealed) log(`✅ 盘根封口自愈:重封 ${resealed} 个被外部删除/回退的改道点`)
  const after = call(['--check'])
  if (after.code !== 0) {
    // 第 85 项(2026-11-21):旧写法只喊「需人工看 seal-c-root-stray 输出」——原因全在被吞掉的
    // 子进程 stdout 里,读的人还得自己再跑一遍才知道该干什么。现读实测本机:C:\tmp / C:\tools
    // 是既存 junction 而 node 侧 lstat 抛 EINVAL(读不到 ⇒ 曾被判 MISSING ⇒ 反复"建"→EEXIST),
    // 另两项在 C:\ 根建链接被拒(EPERM,管理员身份实测同样 Access is denied)⇒ 结构性不可达。
    // 失效方向:① 把逐条原因(≤3 条)直接打进日志;② 该态不是"重试就会好",提示按 24h 节流。
    const why = String(after.out || '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => /^✖|^⚠|UNREADABLE|建 junction 失败/.test(l))
      .slice(0, 3)
    if (
      legThrottle(
        join(WORKTREE, '.ihui-agent', 'state', 'c-root-seal-blocked-last.json'),
        24 * 60 * 60 * 1000,
        Date.now(),
        log,
      )
    )
      log(
        `⚠️ 盘根封口仍有未处置项(exit ${after.code}):不是"再跑一次就会好",逐条原因见下` +
          (why.length ? `\n     ${why.join('\n     ')}` : '(子进程未给出行级原因,手动:node scripts/seal-c-root-stray.mjs --check)')
      )
  }
}

// 〈原 10 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3027(门 103 C1 收口)〉首意: 看门人的看守(2026-09-23 立)。凭据/部署停摆巡检靠 schtasks 每 6 小时自跑,而它的故障
const WATCHDOG_HEARTBEAT = join(WORKTREE, '.ihui-agent', 'state', 'credential-health-last.json')
const WATCHDOG_KICK = join(WORKTREE, '.ihui-agent', 'state', 'credential-health-kick.ts')
const WATCHDOG_STALL_MS = 18 * 3600 * 1000
const WATCHDOG_KICK_COOLDOWN_MS = 6 * 3600 * 1000

function watchWatchdog() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-credential-health.mjs')
  if (!existsSync(script)) return
  try {
    let ageMs = Infinity
    if (existsSync(WATCHDOG_HEARTBEAT)) {
      try {
        const ts = JSON.parse(readFileSync(WATCHDOG_HEARTBEAT, 'utf8')).ts
        const t = Date.parse(ts)
        if (Number.isFinite(t)) ageMs = Date.now() - t
      } catch {
        /* 心跳内容不可解析 ⇒ 等同丢失,走自愈 */
      }
    }
    if (ageMs < WATCHDOG_STALL_MS) return
    if (existsSync(WATCHDOG_KICK)) {
      const k = Date.parse(String(readFileSync(WATCHDOG_KICK, 'utf8')).trim())
      if (Number.isFinite(k) && Date.now() - k < WATCHDOG_KICK_COOLDOWN_MS) return
    }
    mkdirSync(join(WORKTREE, '.ihui-agent', 'state'), { recursive: true })
    writeFileSync(WATCHDOG_KICK, new Date().toISOString(), 'utf8')
    log(
      `⚠️ 凭据/停摆巡检心跳已 ${(ageMs / 3600000).toFixed(1)} 小时未更新(任务被删/停用或 node 路径失效都会是这个形态)⇒ 重注册任务 + 就地拉起一轮`,
    )
    execFileSync(process.execPath, [script, '--install'], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: WORKTREE,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120000,
    })
    execFileSync(process.execPath, [script, '--json'], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      cwd: WORKTREE,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 300000,
      maxBuffer: 1 << 22,
    })
  } catch (e) {
    log('巡检自愈失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
  }
}

/**
 * 元运维巡检的**心跳消费者**(2026-10-17 立)。
 *
 * 盲区:巡检由本文件的 `auditOpsPatrol()` 派发,并每轮落 `.ihui-agent/state/ops-patrol-last.json`。
 * 但那份心跳**一直只有写入者、没有读者** —— 巡检自己停摆时(调度器瞎了、auditOpsPatrol
 * 被并发提交整份写回而静默消失、脚本抛错早退),账面没有任何一格会红:它判的是"别的任务
 * 没在跑",而"它自己没在跑"没有任何判据。这正是本仓反复记的那一型:故障形态是**安静**。
 *
 * 与 watchWatchdog 同一条挂点语义、同一套处置:心跳超时(3× 派发周期 = 45 分钟,
 * 避开机器休眠/夜间空档误报)⇒ 写日志 + 当场起跳一轮 `--json`(它自己会决定报不报红),
 * 起跳标记落盘做 6h 冷却,避免每 2 分钟重复拉起。
 *
 * 三态纪律(与 §12 同规矩,**不从"读不到"推"坏了"**):
 *   - 文件不存在 / 内容不可解析 / `at` 不是合法时间 ⇒ 记「未判定」并点名原因,**不喊人**
 *     (新装的机器还没跑过第一轮,那是"没发生"而非"坏了";喊了就是噪音);
 *   - 判定为超时 ⇒ 日志 + 起跳自愈,同样**不直接发信**(起跳那一轮跑完会自己按尺度报);
 *   - 任何异常只写日志,不改本守护退出码(它是调度层,不是判据)。
 */
const PATROL_HEARTBEAT = join(WORKTREE, '.ihui-agent', 'state', 'ops-patrol-last.json')
const PATROL_KICK = join(WORKTREE, '.ihui-agent', 'state', 'ops-patrol-kick.ts')
// 阈值在**函数内**按 `OPS_PATROL_INTERVAL_MS` 惰性求值:那个常量定义在本文件更下方(派发点那一节),
// 在模块顶层这里直接引用会踩 TDZ(`Cannot access before initialization`)—— 实测导入即崩。
const PATROL_STALL_FACTOR = 3
const PATROL_KICK_COOLDOWN_MS = 6 * 3600 * 1000

export function watchPatrolHeartbeat(opts = {}) {
  const {
    now = Date.now(),
    heartbeatFile = PATROL_HEARTBEAT,
    kickFile = PATROL_KICK,
    stallMs = OPS_PATROL_INTERVAL_MS * PATROL_STALL_FACTOR,
    cooldownMs = PATROL_KICK_COOLDOWN_MS,
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-ops-patrol.mjs')
  if (!existsSync(script)) return { ok: false, why: '尺子脚本不在位' }
  if (!existsSync(heartbeatFile)) {
    logger('ℹ️ 巡检心跳消费者:还没有 ops-patrol-last.json(尚未跑过第一轮)⇒ 未判定,不喊人')
    return { ok: false, why: '心跳未生成' }
  }
  let atRaw
  try {
    atRaw = JSON.parse(readFileSync(heartbeatFile, 'utf8'))?.at
  } catch (e) {
    logger(
      `ℹ️ 巡检心跳消费者:心跳内容不可解析(${String(e?.message || e).slice(0, 60)})⇒ 未判定,不喊人`,
    )
    return { ok: false, why: '心跳不可解析' }
  }
  const at = Date.parse(String(atRaw ?? ''))
  if (!Number.isFinite(at)) {
    logger(`ℹ️ 巡检心跳消费者:心跳里没有可解析的 at(${String(atRaw).slice(0, 40)})⇒ 未判定,不喊人`)
    return { ok: false, why: 'at 不可解析' }
  }
  const ageMs = now - at
  if (ageMs < stallMs) return { ok: true, ageMs }
  if (existsSync(kickFile)) {
    const k = Date.parse(String(readFileSync(kickFile, 'utf8')).trim())
    if (Number.isFinite(k) && now - k < cooldownMs)
      return { ok: false, why: '冷却窗口内,已起跳过', ageMs }
  }
  try {
    mkdirSync(dirname(kickFile), { recursive: true })
    writeFileSync(kickFile, new Date(now).toISOString(), 'utf8')
    logger(
      `⚠️ 元运维巡检心跳已 ${(ageMs / 3600000).toFixed(1)} 小时未更新(派发周期 ${(OPS_PATROL_INTERVAL_MS / 60000).toFixed(0)} 分钟,阈值 ${(stallMs / 60000).toFixed(0)} 分钟)⇒ 调度器可能瞎了,就地起跳一轮`,
    )
    const call =
      runner ??
      ((args) =>
        execFileSync(process.execPath, [script, ...args], {
          // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
          stdio: ['ignore', 'pipe', 'pipe'],
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 300000,
          maxBuffer: 1 << 22,
        }))
    call(['--json'])
    logger('✅ 巡检心跳消费者:已起跳一轮(结果由该轮自身按尺度决定是否报红)')
    return { ok: true, kicked: true, ageMs }
  } catch (e) {
    logger('巡检心跳自愈失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
    return { ok: false, why: '起跳失败', ageMs }
  }
}

// 〈原 17 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3175(门 103 C1 收口)〉首意: 公网路径与换流窗口的**常驻**探测派发点(台账票 G-301;尺子本体 = `scripts/check-public-path-probe.mjs`)。
const PUBLIC_PROBE_TICK = join(WORKTREE, '.ihui-agent', 'state', 'public-path-probe-tick.ts')
const PUBLIC_PROBE_LAST = join(WORKTREE, '.ihui-agent', 'state', 'public-path-probe-last.json')
const PUBLIC_PROBE_INTERVAL_MS = Number(process.env.IHUI_PUBLIC_PROBE_INTERVAL_MS || 30 * 60 * 1000)
/** 尺子最坏墙钟:90 次公网 × 上限 15s 的极端不可能全中,但一次守护不能被网络拖死 ⇒ 硬超时 */
const PUBLIC_PROBE_TIMEOUT_MS = Number(process.env.IHUI_PUBLIC_PROBE_TIMEOUT_MS || 240_000)
/** 持续性门槛的状态件:按身份记"同一结论连了几轮" */
const PUBLIC_PROBE_STREAK_FILE = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'public-path-probe-streak.json',
)
// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3199(门 103 C1 收口)〉首意: 同一身份连续第几轮越阈才到人。**默认 2 = 最长约 30 分钟**(一轮节流 30 分钟)。
const PUBLIC_PROBE_STREAK_REQUIRED = Number(process.env.IHUI_PUBLIC_PROBE_STREAK || 2)
/** 身份本轮没再出现(改名/换段/不再越阈)时,streak 条目超过这个年龄即回收 —— 工作队列必须有死亡机制 */
const PUBLIC_PROBE_STREAK_TTL_MS = Number(
  process.env.IHUI_PUBLIC_PROBE_STREAK_TTL_MS || 24 * 60 * 60 * 1000,
)
/**
 * 严重度峰值档案(2026-11-02 立):同一段 breach 内 sev 档**只升不降**。
 * 实测 B/公网·常态·入口段 的慢样本率在 90% 阈值上下抖,sev=2↔3 各成身份 ⇒
 * 4h 窗口被绕成 1.5~2h 一封(13f98cfd04ff/c2d8e516ff26 交替)。峰值钉住后:
 * 同段内回落不再产生新身份,真恶化(2→4)仍换身份立即重报。
 */
const PUBLIC_PROBE_SEV_PEAK = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'public-path-probe-sev-peak.json',
)
/** 降噪策略表(只决定"同族多久最多一封",不改判据;到期自动失效) */
const ALERT_DELIVERY_POLICY_FILE = join(WORKTREE, ALERT_POLICY_REL)
/**
 * 元运维巡检节流:尺子要开 PowerShell 问服务/任务/时钟,还要走一遍 Temp(4.8 万条目),
 * 2 分钟一轮太贵、每天一轮又兜不住"环停了 3 小时"这一型 ⇒ 15 分钟。
 * 两个执行体(2 分钟计划任务 + 常驻 daemon)**共用这一个戳**,谁先到谁干活。
 */
const OPS_PATROL_TICK = join(WORKTREE, '.ihui-agent', 'state', 'ops-patrol-tick.ts')
const SERVICE_HEAL_INTERVAL_MS = Number(process.env.IHUI_SERVICE_HEAL_INTERVAL_MS || 30 * 60 * 1000)
// 带伤快档(2026-10-29):自愈状态里存在未恢复的 down 链时,下一轮隔这么久而非标称 30 分钟 ——
// 成本按现读取过(自愈一轮实测 5.3 秒 ⇒ 2 分钟档约 4% 占空),窗口封顶 15 分钟:超窗说明已喊过人,
// 不再自行加密(§「抑制告警必须有终态」同一条纪律)。三个旋钮都可 env 覆盖;置 0 即回旧行为。
const SERVICE_HEAL_RETRY_MS = Number(process.env.IHUI_SERVICE_HEAL_RETRY_MS || 2 * 60 * 1000)
const SERVICE_HEAL_RETRY_WINDOW_MS = Number(
  process.env.IHUI_SERVICE_HEAL_RETRY_WINDOW_MS || 15 * 60 * 1000,
)

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3216(门 103 C1 收口)〉首意: 工作区写索引动作的节流(2026-10-04 复核补)。
const WORKTREE_HEAL_INTERVAL_MS = Number(
  process.env.IHUI_WORKTREE_HEAL_INTERVAL_MS || 5 * 60 * 1000,
)
const WORKTREE_ALIGN_TICK = join(WORKTREE, '.ihui-agent', 'state', 'worktree-align-tick')
// 漂移判定每轮采样档(2026-11-17 立):heal 默认 8 条,积压却是成批产生的(旁路落地只推进
// HEAD 不写工作树)。实测 30 条 40s、200 条 341–467s ⇒ 40 条约 55–90s,落在 5 分钟节流窗内。
const DRIFT_ANALYZE_MAX_DEFAULT = 40
const SERVICE_HEAL_TIMEOUT_MS = Number(process.env.IHUI_SERVICE_HEAL_TIMEOUT_MS || 420_000)

// 〈原 24 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-25.md#guardian-l3279(门 103 C1 收口)〉首意:
// ── daemon 档自我存活兜底(2026-10-29 立)────────────────────────────────────
// 立因:IHUI-GIT-GUARD 在 heal-unresponsive-services 的台账里是 excluded(「动作器就跑在
// 这个执行体里,重启自己 = 自杀」),而 SCM 的失败动作对 **exit 0** 不触发 —— daemon 正常
// 退出后既没有恢复动作,也没有任何一格巡检去看它。2026-10-29 实测它停在 Stopped,期间全靠
// 计划任务档(每 2 分钟一轮)维持巡检,账面零判据喊过 —— 失效方向是安静(§12f)。
//
// 只挂在**非 daemon 执行体**上:daemon 里调它等于自己拉自己(函数内部还有一道 daemon 挡板,
// 供镜像测试与误挂防御)。判据取 SCM 现值,不探端口(daemon 无监听面);取不到 ⇒ 未判定、不动作。
// 不喊人:daemon 停摆只是把巡检从"连续"降到"每 2 分钟一次",计划任务档仍在跑,够不上人到场;
// 日志行是唯一留痕,人工复现 = sc query IHUI-GIT-GUARD。
export const GUARD_SERVICE_NAME = 'IHUI-GIT-GUARD'
const SC_EXE = process.env.IHUI_SC_EXE || 'C:\\Windows\\System32\\sc.exe'
/** 同步小睡(不派生进程):sc start 是异步的,复验要等,见 ensureGuardDaemonAlive 的轮询段。 */


/**
 * 纯判据:SCM 两段文本 → 该不该代拉。零 IO、零副作用。
 * 过渡态(START_PENDING=2 / STOP_PENDING=3)一律不插一脚:插了会吃 1056 或把正在停的拽回来。
 */
export function judgeGuardDaemonAlive({ daemon, queryOutput, configOutput }) {
  if (daemon) return { action: 'noop', reason: 'daemon-self' }
  const m = String(queryOutput ?? '').match(/\bSTATE\s*:\s*(\d+)/i)
  if (!m) return { action: 'undetermined', reason: 'state-unreadable' }
  const code = Number(m[1])
  if (code === 4) return { action: 'noop', reason: 'running' }
  if (code === 2 || code === 3) return { action: 'noop', reason: 'pending' }
  if (code !== 1) return { action: 'undetermined', reason: `state-${code}` }
  const cfg = String(configOutput ?? '')
  // 手动启动的服务被人刻意停掉是人的决定,不代拉;只有"自动启动"语义才补这一腿。
  if (!/START_TYPE/i.test(cfg)) return { action: 'undetermined', reason: 'config-unreadable' }
  if (!/AUTO_START/i.test(cfg)) return { action: 'noop', reason: 'not-auto-start' }
  return { action: 'start', reason: 'stopped' }
}

export function ensureGuardDaemonAlive(opts = {}) {
  const { logger = log, runner = null, daemon = DAEMON, waitMs = 20_000, sleep = sleepSync } = opts
  if (daemon) return { ran: false, why: 'daemon-self' }
  const run =
    runner ||
    ((args) =>
      execFileSync(SC_EXE, args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        windowsHide: true,
        timeout: 20_000,
      }))
  const tap = (args) => {
    try {
      return { out: String(run(args) ?? '') }
    } catch (e) {
      return { out: String(e?.stdout ?? '') }
    }
  }
  const q = tap(['query', GUARD_SERVICE_NAME])
  const pre = judgeGuardDaemonAlive({ daemon, queryOutput: q.out })
  // 只有 STOPPED 才需要 START_TYPE 那一维(RUNNING / 过渡态 / 取不到值都不必再派生一次 sc)
  const needsConfig = pre.reason === 'config-unreadable'
  const c = needsConfig ? tap(['qc', GUARD_SERVICE_NAME]) : { out: '' }
  const verdict = needsConfig
    ? judgeGuardDaemonAlive({ daemon, queryOutput: q.out, configOutput: c.out })
    : pre
  if (verdict.action === 'undetermined') {
    logger(`ℹ️ daemon 存活兜底:未判定(${verdict.reason})⇒ 本轮不动作,不记绿也不冒红`)
    return { ran: true, ok: false, why: verdict.reason }
  }
  if (verdict.action === 'noop') return { ran: true, ok: true, why: verdict.reason }
  tap(['start', GUARD_SERVICE_NAME])
  // sc start 是**异步返回**的:返 0 时服务往往还在 START_PENDING。轮询到非过渡态或超时 ——
  // 把过渡态当失败会误报(2026-10-29 变异自证实测:日志喊"代拉后仍非 RUNNING",3 秒后它已是 RUNNING)。
  let post = { action: 'undetermined', reason: 'timeout' }
  const deadline = Date.now() + waitMs
  for (;;) {
    post = judgeGuardDaemonAlive({
      daemon,
      queryOutput: tap(['query', GUARD_SERVICE_NAME]).out,
      configOutput: c.out,
    })
    if (post.reason !== 'pending' || Date.now() >= deadline) break
    sleep(500)
  }
  const ok = post.reason === 'running'
  logger(
    ok
      ? '⚠️ daemon 存活兜底:IHUI-GIT-GUARD 曾非 RUNNING(exit 0 型静默停摆),已代拉并复验 RUNNING'
      : `⚠️ daemon 存活兜底:IHUI-GIT-GUARD 代拉后仍非 RUNNING(${post.reason})⇒ 需人工看 sc query 与服务日志`,
  )
  return { ran: true, ok, why: ok ? 'restarted' : post.reason }
}

export function healUnresponsiveServices(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = SERVICE_HEAL_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'service-heal-tick.iso'),
    stateFile = join(WORKTREE, '.ihui-agent', 'state', 'service-heal-state.json'),
    retryMs = SERVICE_HEAL_RETRY_MS,
    retryWindowMs = SERVICE_HEAL_RETRY_WINDOW_MS,
    cappedFile = join(WORKTREE, '.ihui-agent', 'state', 'service-heal-capped-first.json'),
    offlistFile = join(WORKTREE, '.ihui-agent', 'state', 'service-offlist-down-first.json'),
    blindFile = join(WORKTREE, '.ihui-agent', 'state', 'service-heal-blind-first.json'),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'heal-unresponsive-services.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 服务自愈:动作器不在位(scripts/heal-unresponsive-services.mjs)⇒ 本轮跳过,不记为已巡检',
    )
    return { ran: false, why: '动作器不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  // 择档(2026-10-29):带伤 ⇒ 快档,其余一律标称。状态读不到 ⇒ 标称 + mode=undetermined ——
  // 既不猜"还带伤"(那会把节流永久钉死在快档),也不猜"已恢复"(那会维持半小时空档)。
  let stateText = null
  let stateReadError = null
  try {
    stateText = existsSync(stateFile) ? String(readFileSync(stateFile, 'utf8')) : null
  } catch (e) {
    stateReadError = e?.message ?? String(e)
  }
  const cadence = serviceHealCadence({
    stateText,
    readError: stateReadError,
    nowMs: now,
    nominalMs: intervalMs,
    retryMs,
    retryWindowMs,
  })
  if (!publicProbeDue(now, lastTick, cadence.intervalMs))
    return { ran: false, why: '未到节流窗口', mode: cadence.mode, intervalMs: cadence.intervalMs }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      runner ||
      (() => {
        try {
          const stdout = execFileSync(process.execPath, [script, '--json', '--apply'], {
            cwd: WORKTREE,
            windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
            timeout: SERVICE_HEAL_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
            maxBuffer: 1 << 22,
            stdio: ['ignore', 'pipe', 'pipe'],
            encoding: 'utf8',
          })
          return { status: 0, stdout: String(stdout || ''), stderr: '' }
        } catch (e) {
          return {
            status: typeof e.status === 'number' ? e.status : 2,
            stdout: String(e.stdout || ''),
            stderr: String(e.stderr || e.message || ''),
          }
        }
      })
    const r = call()
    let parsed = null
    try {
      parsed = JSON.parse(String(r.stdout || ''))
    } catch {
      /* 落到下面的未判定分支 */
    }
    if (!parsed || !parsed.counts) {
      logger(
        `⚠️ 服务自愈未拿到可解析结论(rc=${r.status}):${([r.stderr, r.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/).slice(0, 2).join(' | ')}`,
      )
      return { ran: true, ok: false, why: '结论不可解析', mode: cadence.mode }
    }
    const c = parsed.counts
    const acted = (parsed.results || []).filter((x) => String(x.kind).startsWith('restarted'))
    const failed = (parsed.results || []).filter((x) => x.kind === 'restart-failed')
    // `restarted-unverified` = 重启动作发出去了,但复验仍不应答(2026-10-21 事故型:boot 期抛错,
    // 重启一百次也没用)。它**不是**"全部拉起成功",不能被下面的静音档吞掉;只有
    // `restarted-recovered` 才属于"自愈的预期结果,只记日志不占人通道"。
    const unverified = (parsed.results || []).filter((x) => x.kind === 'restarted-unverified')
    if (acted.length > 0 || failed.length > 0) {
      const body = [...acted, ...failed].map((x) => `· ${x.name} ${x.kind} — ${x.why}`).join('\n')
      const desp = `本轮拉起 ${acted.length} 台 / 失败 ${failed.length} 台 / 重启后仍不应答 ${unverified.length} 台(实时计数只进正文,不进身份):\n${body}\n\n在册 ${c.checked ?? '?'} 台:应答 ${c.answering ?? '?'} / 设计内停止 ${c.expectedStopped ?? '?'} / 未判定 ${c.undetermined ?? '?'} / 观察 ${c.watch ?? '?'} / 冷却 ${c.cooldown ?? '?'} / 窗口封顶 ${c.capped ?? '?'}\n手动复现:node scripts/heal-unresponsive-services.mjs(只读)`
      // §噪声治理:全部拉起成功是自愈的"预期结果",只记日志不占人通道;
      // 只有真异常(restart-failed / 重启后仍不应答)才发信到人。
      if (failed.length > 0 || unverified.length > 0) {
        notify(
          // 名字里不许带计数(型③,同元运维巡检那一格):原先每轮拉起/失败台数一变就是新身份,
          // 4 小时窗口形同虚设。计数进正文,身份里只留档位与服务名集合。
          '服务自愈动作',
          desp,
          // 2026-10-04 复核补(细节移 .ihui-agent/archive/AGENTS_trim-2026-10-25.md):原传 alertName 被
          // notifyGuardRed 静默丢弃 ⇒ 改传 dedupKey(真正被消费的字段),身份取「哪些服务」集合、有序无关。
          {
            dedupKey: `service-heal;svcs=${
              [...acted, ...failed]
                .map((x) => x.name)
                .sort()
                .join('+') || 'fail'
            };acted=${alertCountTier(acted.length)};failed=${alertCountTier(failed.length)}`,
          },
        )
      } else {
        logger(
          `✅ 服务自愈动作:本轮拉起 ${acted.length} 台全部成功(无失败),只记日志不寄信:\n${body}`,
        )
      }
    }
    // ── "自愈只能交人"这一型终态必须到人(2026-10-21 实测)────────────────────────────
    // 现场:IHUI-API 因 Fastify 重复路由声明在 boot 期抛错,崩溃循环 126 次、8802 从未监听、
    // 登录全量 500 持续 45 分钟,而**一封信都没有**。原因是上面的发信条件只认
    // `restarted` / `restart-failed`,而自愈按 60 分钟窗口最多拉两次(`maxRestartsPerWindow: 2`),
    // 两次都无效之后就进入 `window-capped` —— 既不在 acted 也不在 failed,从此只往日志写一行
    // "请人看"。于是**越是不重启能解决的故障越安静**,恰好把最该喊人的那一型留成静默。
    // 同型的第二个入口是**名单外故障**(`not-in-list` 且真坏了):排除台账的 reason 通篇写着
    // "只喊人",而"只喊人"从来没有生产者 —— 门 153 只是提交链上的 warn,几天没人提交就几天不响。
    // 2026-10-21 现读:IHUI-OLLAMA `STATE=STOPPED`、Application 路径已不存在、11434 无应答,
    // 全仓无一行发信代码看得到它。
    // 两个入口共用一件器物(§0.6 单一真相源):身份 = 服务名集合 × 持续档(跨档即新身份 ⇒
    // 越拖越响,不会被窗口压成静音),解除即摘起点状态件,正文必须带可执行出路(§5e-1)。
    //
    // `firstAlertAfterMs` 是给**第三个入口(量不到)**用的:一轮未判定必须只报名(§0.3 —— 把
    // "没判"读成"坏了"等于让一把量不到的尺子获得重启权与发信权),但"连续六小时量不到"本身
    // 就是一起事故:**看守层瞎了**。这一档原先只写日志,于是"门 153 整个坏了"这件事恰好落在
    // 唯一能发现它的那封信根本没发出来的位置上。门槛取 6h 不另拍新数 = `alertHeldTier` 的第一
    // 条已登记档界(6h/24h/72h),到点第一封就是 6-24h 档,之后照常跨档升级。
    const alertTerminalHeld = ({
      list,
      kind,
      file,
      titleFor,
      intro,
      steps,
      firstAlertAfterMs = 0,
    }) => {
      if (list.length === 0) {
        // 终态必须会清:恢复应答、不再封顶、或重新量到了,都把起点摘掉,
        // 否则下一次真故障会被算成"已经拖了很久"。
        clearUndeterminedStreak(file)
        // `n` 与 `mailed` 必须分开报:只返回"寄没寄"会把"有事但没到门槛"和"没事"读成同一件事
        // —— 那正是本仓最贵的假绿(§0.3),而这一格本身就是为"安静"而设计的。
        return { n: 0, mailed: 0 }
      }
      const names = [...new Set(list.map((x) => x.name))].sort().join(' / ')
      const streak = noteUndeterminedStreak(file, now, { firstServices: names })
      const held = alertHeldTier(streak.firstMs, now)
      if (firstAlertAfterMs > 0 && now - streak.firstMs < firstAlertAfterMs) {
        // 未到门槛只报名,但**报名必须留痕**:静默 return 与"根本没判"在读数上同形(§0.3)。
        logger(
          `ℹ️ 服务自愈:${kind} 累计 ${names} 已持续 ${Math.round((now - streak.firstMs) / 60_000)} 分钟,未到人门槛 ${Math.round(firstAlertAfterMs / 60_000)} 分钟 ⇒ 本轮只报名,不寄信`,
        )
        return { n: list.length, mailed: 0 }
      }
      const detail = list.map((x) => `· ${x.name} — ${x.why || '(动作器未给原因)'}`).join('\n')
      notify(
        // 标题与身份里都只放"哪几台 + 档",台数/时刻/原始读数一律进正文(型③、§5e-3、门 224)。
        titleFor(names),
        `${intro}\n` +
          `本轮明细:\n${detail}\n` +
          `起点 ${new Date(streak.firstMs).toISOString()}(已钉为这一段的最初时刻,后续轮次不覆盖);已持续 ${held.hours ?? '?'} 小时(档 ${held.tier}:6h/24h/72h 跨档即新身份 ⇒ 越拖越响,不会被压成静音)\n` +
          `按序判:\n${steps}\n` +
          `在册 ${c.checked ?? '?'} 台:应答 ${c.answering ?? '?'} / 未判定 ${c.undetermined ?? '?'} / 冷却 ${c.cooldown ?? '?'} / 窗口封顶 ${c.capped ?? '?'} / 名单外故障 ${c.offlist ?? '?'}(未登记 ${c.offlistUnregistered ?? 0} / 豁免到期 ${c.offlistAckExpired ?? 0})`,
        { severity: 'critical', dedupKey: `${kind};svcs=${names};held=${held.tier}` },
      )
      return { n: list.length, mailed: 1 }
    }
    // 取的是 **`parsed.actions` 不是 `parsed.results`**:动作器把逐台决策写在 actions,
    // results 里只有"真动过手"的三档(restart-failed / restarted-recovered / restarted-unverified)。
    // 照上面那两个过滤器抄 `results` 会**恒为空**——一把永远不响的铃,比原来更坏。
    const healActions = parsed.actions || []
    const capped = alertTerminalHeld({
      list: healActions.filter((x) => x.kind === 'window-capped'),
      kind: 'service-heal-capped',
      file: cappedFile,
      titleFor: (names) => `服务自愈重启预算用完:${names} 仍无应答(这是启动即崩,不是没起)`,
      intro: '自愈已按窗口上限拉起过仍无应答 ⇒ **"重启"这一维已被排除**,问题在进程自己起不来。',
      steps:
        `  ① 读该机启动日志找抛错(nssm 的 stdout 是 UTF-16):D:\\DevEnv\\logs\\svc-<机名小写>-nssm*.log\n` +
        `  ② 若属启动期抛错(Fastify 路由重复声明 / 缺 env / 插件注册失败)—— **部署环不会自愈**:它的回滚只恢复 web 构建产物,既不回退 api 源码也不重启 api,所以会一直"构建→门禁 api=fail→回滚"活锁(2026-10-21 实测 45 分钟)。\n` +
        `  ③ 出路只有向前修 main:等生产签出前移到含修复的 commit(git -C <生产签出> merge-base --is-ancestor <修复枚> HEAD),再 nssm restart <服务名>。\n` +
        `  ④ 只读复现本判定:node scripts/heal-unresponsive-services.mjs --json`,
    })
    // 名单外故障三档各有各的出路(动作器把 `ackState` 逐台给出来,派发侧不重算台账形态):
    // 未登记 ⇒ 补登记;豁免到期 ⇒ 重新裁定;已登记 ⇒ 按登记的处置。方向恒为**多喊一次**(§0.10)。
    const offDown = alertTerminalHeld({
      list: healActions.filter((x) => x.kind === 'not-in-list'),
      kind: 'service-offlist-down',
      file: offlistFile,
      titleFor: (names) => `服务已停但按台账不得自动重启:${names}(这型自愈不会动,只能交人)`,
      intro: '这台落在自愈白名单**之外** ⇒ "重启它"不是本层的授权动作,而台账对它的原话是"只喊人"。',
      steps:
        `  ① 先分清楚是哪一档:正文每台都带了 ackState —— 已登记排除 / 复核日已过 / 压根没登记。\n` +
        `  ② 只读复现并看全表:node scripts/heal-unresponsive-services.mjs --json(判据一律取门 153,本层不再量一遍)。\n` +
        `  ③ 要它进自动重启名单 ⇒ 在 scripts/data/service-auto-restart.json 的 services 里登记四件(name/reason/owner/reviewBy);\n` +
        `     要它继续"只喊人" ⇒ 在 excluded 里补一行**单台**的排除(一行只许一台、必须带 reason 与可解析 reviewBy,否则不构成豁免)。\n` +
        `  ④ 若这台已经不再需要(实测 IHUI-OLLAMA 的 Application 指向一个不存在的 exe)⇒ 把服务本身摘掉,而不是让它留在表里天天喊。`,
    })
    // 第三个入口:**量不到**。一轮未判定只报名(§0.3 —— 把"没判"当坏了,等于让一把量不到的尺子
    // 获得发信权);但白名单服务连续 6 小时量不到,事故对象是**看守层自己**(门 153 派生不起来、
    // 应答维取不到、台账复核日过了把整台降级),这一型原先只写日志,而写日志没有人看。
    // 判据仍是那一把尺子给的 `kind`,派发侧不自立第二档门槛:6h = `alertHeldTier` 的第一条档界。
    const blind = alertTerminalHeld({
      list: healActions.filter((x) => x.kind === 'undetermined'),
      kind: 'service-heal-blind',
      file: blindFile,
      firstAlertAfterMs: 6 * 3_600_000,
      titleFor: (names) =>
        `服务自愈连续六小时量不到这几台:${names}(本层没判出它是好是坏,报的是看守层瞎了)`,
      intro:
        '本层**没有判定这几台的好坏** —— 它连"是否 RUNNING / 是否应答"都没读到。这不是"都没事"。',
      steps:
        `  ① 先分清两种"量不到":门 153 自己派生不起来(rc≥2 / ENOENT / 被信号终止),还是这台服务确实取不到值。\n` +
        `  ② 只读复现:node scripts/check-service-binary-paths.mjs --json(看 totals 与这台服务的 blind/hardBlind 各自点名了什么)。\n` +
        `  ③ 若这台是任务型无端口 ⇒ 它不该待在自动重启白名单里,移到 scripts/data/service-auto-restart.json 的 excluded(带 reason 与 reviewBy)。\n` +
        `  ④ 若是台账复核日已过 ⇒ 过期只挡那一条不挡整轮,把 reviewBy 重新拍一个日期即恢复动作权。`,
    })
    if (c.undetermined > 0 || c.planned > 0) {
      logger(
        `ℹ️ 服务自愈:未判定 ${c.undetermined ?? 0} 台 / 计划未执行 ${c.planned ?? 0} 台(只读档才会留在"计划";单轮未判定不喊人,连续 6 小时才喊 ⇒ 见 service-heal-blind 那一格)`,
      )
    }
    logger(
      `✅ 服务自愈:在册 ${c.checked ?? 0} 台,应答 ${c.answering ?? 0},拉起 ${acted.length},失败 ${failed.length},封顶 ${capped.n},名单外故障 ${offDown.n},量不到 ${blind.n}${blind.n > 0 && blind.mailed === 0 ? '(未达 6 小时门槛,本轮只报名)' : ''}`,
    )
    return {
      ran: true,
      ok: failed.length === 0,
      checked: c.checked,
      acted: acted.length,
      failed: failed.length,
      capped: capped.n,
      offDown: offDown.n,
      blind: blind.n,
      blindMailed: blind.mailed,
      undetermined: c.undetermined ?? 0,
      mode: cadence.mode,
    }
  } catch (e) {
    logger(`⚠️ 服务自愈异常:${String(e?.message || e).slice(0, 200)}`)
    return { ran: true, ok: false, why: String(e?.message || e) }
  }
}

const OPS_PATROL_INTERVAL_MS = Number(process.env.IHUI_OPS_PATROL_INTERVAL_MS || 15 * 60 * 1000)
// 2026-10-26 由 180s 提到 300s:整轮巡检本机实测 ≈101s(其中 HEAD 类型检查 ≈64s 跑 20 个端),
// 180s 在共享 git 争用/他席并发 tsc 时不够 ⇒ 巡检被 SIGTERM,守护只拿到 `ETIMEDOUT`、
// 拿不到任何一维读数,于是每轮寄一封「元运维巡检红」——报的是巡检自己没跑完,不是哪一维坏了。
// 360s 仍是有界上限(守门 80),且**大于**内层 runHeadTypecheck 的 240s(嵌套超时纪律:
// 内层先超时只会把 P12 降成未判定,不会连根拔掉整轮结论)。
// 2026-11-07 由 360s 提到 720s(实测取证):成功 5 次的耗时 247.3 / 249.0 / 253.7 / 267.2 / 325.5s
// —— 最坏那次余量只剩 34.5s(9.6%),而失败 9 次全部卡在 360.0~367.3s 被杀。
// 即「预算贴着实测上限」,不是子进程挂住。720s = 最坏实测的 2.2 倍,
// 且仍 **大于** `check-ops-patrol.mjs` 内层超时 240s、**小于**上面 15 分钟(900s)节流窗 ——
// 不会出现"下一趟被上一趟堵住"的自我排队。改这一处常量,不动 guardian-executor 的门超时(那条明令禁止)。
const OPS_PATROL_TIMEOUT_MS = Number(process.env.IHUI_OPS_PATROL_TIMEOUT_MS || 720_000)
// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3429(门 103 C1 收口)〉首意: ── 巡检发信的持续性门槛(2026-10-16 立,与 auditPublicPathProbe 共用 `bumpProbeStreak` 同一份实现)──
const OPS_PATROL_STREAK_FILE = join(WORKTREE, '.ihui-agent', 'state', 'ops-patrol-streak.json')
const OPS_PATROL_STREAK_REQUIRED = Number(process.env.IHUI_OPS_PATROL_STREAK || 3)
const OPS_PATROL_STREAK_TTL_MS = Number(
  process.env.IHUI_OPS_PATROL_STREAK_TTL_MS || 24 * 60 * 60 * 1000,
)

/** 节流判定(纯函数):距上次派发是否已够一个间隔。取不到 tick 文件 ⇒ 视为**该跑了**。 */
export function publicProbeDue(nowMs, tickMs, intervalMs = PUBLIC_PROBE_INTERVAL_MS) {
  if (!Number.isFinite(tickMs)) return true
  return nowMs - tickMs >= intervalMs
}

/**
 * 服务自愈的**派发节奏**择档(2026-10-29 立;纯函数,零 IO ⇒ 可构造面锁)。
 *
 * 立因是当晚量出来的一个空档:09:31:54 本机重启把 web 入口留在 Manual 态,09:33:15 这一轮自愈
 * 已经看见它 down 了(`strikes=1`),但 `consecutiveRounds=2` 要求下一轮才动手,而下一轮排在
 * **30 分钟之后** ⇒ 从"已经发现"到"真的去拉"要等半小时,期间站点 522。确认轮数不能减(它就是防
 * 瞬时抖动的),能动的只有"一轮隔多久":带伤(有未恢复的 down 链且开账未满 `retryWindowMs`)时压到
 * `retryMs`,恢复或超窗即回 nominal。成本按现读取过:自愈一轮实测 5.3 秒 ⇒ 2 分钟档约占 4%,封顶 15 分钟。
 *
 * 失效方向照 §0.3:状态文件读不到/解不出 ⇒ 回 nominal 并点名 `undetermined`,绝不因为"看不见"就
 * 判定"没有带伤",也绝不反过来把 nominal 当 retry(那会把节流永久钉死在 2 分钟)。
 */
export function serviceHealCadence({
  stateText = null,
  readError = null,
  nowMs = Date.now(),
  nominalMs,
  retryMs,
  retryWindowMs,
}) {
  if (readError)
    return {
      intervalMs: nominalMs,
      open: null,
      mode: 'undetermined',
      why: `自愈状态读不出(${readError})⇒ 按标称节流,不猜带伤`,
    }
  let parsed = null
  try {
    parsed = stateText === null || stateText === undefined ? null : JSON.parse(String(stateText))
  } catch (e) {
    return {
      intervalMs: nominalMs,
      open: null,
      mode: 'undetermined',
      why: `自愈状态不可解析(${e?.message ?? e})⇒ 按标称节流,不猜带伤`,
    }
  }
  if (!parsed || typeof parsed !== 'object')
    return {
      intervalMs: nominalMs,
      open: null,
      mode: 'nominal',
      why: '还没有跑过任何一轮 ⇒ 无带伤链',
    }
  const services = parsed.services && typeof parsed.services === 'object' ? parsed.services : {}
  const ages = []
  for (const [name, s] of Object.entries(services)) {
    const strikes = Number(s?.strikes ?? 0)
    if (!(strikes > 0)) continue
    const since = Number(s?.sinceMs)
    // 开账时刻缺失(旧状态文件形态)⇒ 按"本轮才发现"处理:先给一次快档,下一轮 healer 自己会把 sinceMs 写上。
    ages.push({ name, strikes, ageMs: Number.isFinite(since) ? Math.max(0, nowMs - since) : 0 })
  }
  if (ages.length === 0)
    return {
      intervalMs: nominalMs,
      open: null,
      mode: 'nominal',
      why: '在册服务均已恢复 ⇒ 回标称节流',
    }
  const oldest = ages.reduce((a, b) => (a.ageMs >= b.ageMs ? a : b))
  if (oldest.ageMs >= retryWindowMs)
    return {
      intervalMs: nominalMs,
      open: oldest,
      mode: 'window-expired',
      why: `带伤链已开账 ${Math.round(oldest.ageMs / 60_000)} 分钟,超过快档窗口 ${Math.round(retryWindowMs / 60_000)} 分钟 ⇒ 回标称节流(已经喊过人,不再自行加密)`,
    }
  return {
    intervalMs: retryMs,
    open: oldest,
    mode: 'retry',
    why: `${oldest.name} 连续 down ${oldest.strikes} 轮 / 开账 ${Math.round(oldest.ageMs / 1000)} 秒 ⇒ 快档 ${Math.round(retryMs / 1000)} 秒后再问一轮`,
  }
}

/**
 * 元运维巡检的**常驻**派发点(尺子本体 = `scripts/check-ops-patrol.mjs`)。
 *
 * 为什么必须挂在这里:这把尺子判的是"某件事**没有发生**"(任务消失、规则没上岗、运行副本漂了、
 * 时钟 13 小时没同步、备份不产出、云同步那条腿的同步客户端根本没开)。这类故障不产生任何一行错误日志,
 * 而它按设计**不能进提交链** —— 判据落在机器状态上,提交者结构上满足不了,挂 blocking 就是每台每次
 * 被逼 `--no-verify`、连带链上全部守门对该提交作废(§12e/§12f)。"留作手动问责"的实际含义是
 * **只有人在跑、没有班次在跑**,而本仓对这一型的名字就叫"造好没装车"。本守护是唯一的调度器。
 *
 * 2026-09-29 实录(本条目自身被这一型咬过,故把教训写在装它的函数头上):本派发点曾于
 * `2dfb456fce` 装好并实测发信成功,一小时内被并发提交 `a3ad07092f`(一枚"扫码死链修复")
 * **按旧基线整份写回** `git-guardian.mjs` 而抹掉(净删 1552 行)—— 尺子还在、判据还对、
 * 账面全绿,而它已经无人调度。镜像测试 T1/T2/T4 就是为抓住这一次而存在的。
 *
 * 三个执行体细节,漏一个都会变成"看起来在跑":
 * - 节流戳与 `--apply` **两个执行体共用**:谁先到谁干活,同窗口内另一个直接跳过;
 * - 红经 `notifyGuardRed` 走邮件,沿用"身份 + 内容指纹 4h 去重",无总量封顶;
 * - 未判定**只写日志不喊人**(与 auditPublicPathProbe 同规矩),但必须报名。
 */
// 2026-11-07 起是 async:默认 runner 走 spawn + Promise(见下方长注),
// 调用方必须 await —— 漏 await 会让"巡检还在跑"被当成"巡检已结束",把红档吞成静默。
export async function auditOpsPatrol(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = OPS_PATROL_INTERVAL_MS,
    tickFile = OPS_PATROL_TICK,
    streakFile = OPS_PATROL_STREAK_FILE,
    requiredStreak = OPS_PATROL_STREAK_REQUIRED,
    streakTtlMs = OPS_PATROL_STREAK_TTL_MS,
    minGapMs = Math.floor(OPS_PATROL_INTERVAL_MS / 2),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-ops-patrol.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 元运维巡检:尺子脚本不在位(scripts/check-ops-patrol.mjs)⇒ 本轮跳过,不记为已巡检')
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(lastTick) && now - lastTick < intervalMs)
    return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      runner ||
      (() =>
        // 2026-11-07 修(实测生产事故):这条腿单轮 250~720s,原实现用 `execFileSync` ——
        // 同步阻塞会在这整段时间里把事件循环占死,轮级锁心跳(`setInterval` 30s)一次都响不了。
        // 后果不是"巡检慢"而是"守护被判死":A11 读到 `心跳停了 620s 未续 ⇒ 停在 main:post-feedback-loop`,
        // 而真相是轮次正在正常巡检。改用 spawn + Promise 后事件循环空出来,心跳照常续,
        // 让「腿耗时长」与「轮次是否活着」彻底解耦。
        new Promise((resolve) => {
          const child = spawn(process.execPath, [script, '--json', '--apply'], {
            cwd: WORKTREE,
            windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
            stdio: ['ignore', 'pipe', 'pipe'],
          })
          let out = ''
          let errOut = ''
          let timedOut = false
          // 守门 80:热路径派生一律带上限。异步化之后超时仍是必需的 ——
          // 只是它现在只掐子进程,不再顺带把整轮守护的判活一起掐掉。
          const timer = setTimeout(() => {
            timedOut = true
            try {
              child.kill('SIGKILL')
            } catch {
              /* 已自行退出 */
            }
          }, OPS_PATROL_TIMEOUT_MS)
          child.stdout.on('data', (b) => {
            if (out.length < 1 << 22) out += b
          })
          child.stderr.on('data', (b) => {
            if (errOut.length < 1 << 20) errOut += b
          })
          // error 与 close 都会到,先到者定稿;resolve 幂等,不会被第二次覆盖。
          child.on('error', (e) => {
            clearTimeout(timer)
            resolve({ status: 2, stdout: out, stderr: String(e?.message || e) })
          })
          child.on('close', (code) => {
            clearTimeout(timer)
            resolve({
              status: timedOut ? 2 : typeof code === 'number' ? code : 2,
              stdout: out,
              stderr: timedOut ? `超时 ${Math.round(OPS_PATROL_TIMEOUT_MS / 1000)}s 被掐` : errOut,
            })
          })
        }))
    const r = await call()
    let parsed = null
    try {
      parsed = JSON.parse(String(r.stdout || ''))
    } catch {
      /* 落到下面的未判定分支 */
    }
    if (!parsed || !parsed.counts) {
      logger(
        `⚠️ 元运维巡检未拿到可解析结论(rc=${r.status}):${([r.stderr, r.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/).slice(0, 2).join(' | ')}`,
      )
      return { ran: true, ok: false, why: '结论不可解析' }
    }
    const findings = parsed.findings || []
    const undet = parsed.undetermined || []
    if (undet.length) {
      logger(
        `ℹ️ 元运维巡检:${undet.length} 格未判定(只登记不喊人)—— ${undet.map((x) => x.id).join(', ')}`,
      )
      // 只报格名等于"下一轮还是同一条无名盲区"(§0.3)。原因逐格带上界 120 字符、最多 5 条,
      // 超出部分指回 `.ihui-agent/state/ops-patrol-last.json`(门在 --json 档也会落盘)——
      // 这一格每 15 分钟一轮,不设界就是往守护日志里堆无限账。
      for (const x of undet.slice(0, 5))
        logger(`   · 未判定原因 ${x.id}:${String(x.detail || '(门没给原因)').slice(0, 120)}`)
      if (undet.length > 5)
        logger(
          `   · 另有 ${undet.length - 5} 格未判定,原因见 .ihui-agent/state/ops-patrol-last.json`,
        )
    }
    // ── 持续性门槛(与公网探测同一份 `bumpProbeStreak`,不写第二份,§22c)──────────────
    // 身份 = 格 id;`ok` 清零、`unjudged` 不推进也不清零、`breach` +1(不足 minGapMs 的重复测量只报名)。
    // 账本读不出的失效方向钉死为**多喊一次**:除"文件本来就不在(第一轮)"外,任何读失败都按门槛 1
    // 立即到人(§0.10:绝不能因为账本坏了就静默)。
    const verdicts = {}
    for (const x of parsed.ok || []) verdicts[x.id] = { verdict: 'ok' }
    for (const x of parsed.adjudicated || []) verdicts[x.id] = { verdict: 'ok' } // 已裁 = 本轮不需要到人
    for (const x of undet) verdicts[x.id] = { verdict: 'unjudged' }
    for (const x of findings) verdicts[x.id] = { verdict: 'breach' }
    let prevStreak = {}
    let effRequired = requiredStreak
    try {
      const parsedStreak = JSON.parse(readFileSync(streakFile, 'utf8'))
      if (parsedStreak && typeof parsedStreak === 'object' && !Array.isArray(parsedStreak))
        prevStreak = parsedStreak
      else effRequired = 1
    } catch (e) {
      if (String(e?.code || '') !== 'ENOENT') effRequired = 1
      logger(
        `ℹ️ 元运维巡检连击账本:${String(e?.code || e?.message || e).slice(0, 60)}${effRequired === 1 && requiredStreak !== 1 ? ' ⇒ 读不出,本轮按"越阈即寄"处理(宁多勿默)' : ''}`,
      )
    }
    const bump = bumpProbeStreak(prevStreak, verdicts, {
      now,
      required: effRequired,
      ttlMs: streakTtlMs,
      minGapMs,
    })
    for (const c of bump.cleared)
      logger(`✅ 元运维巡检连击清零:${c.key}(此前连 ${c.from} 轮,本轮已判定合规)`)
    for (const [key, i] of Object.entries(bump.info))
      if (i.merged)
        logger(
          `ℹ️ 元运维巡检重复测量(距上轮 ${Math.round(i.gapMs / 1000)}s < 最小间隔 ${Math.round(minGapMs / 1000)}s,两个执行体撞进同一个节流窗口)⇒ 不推进连击:${key} 仍算连 ${i.streak}/${i.required} 轮`,
        )
    for (const p of bump.pruned)
      logger(`ℹ️ 元运维巡检连击条目回收(${p.reason}):${p.key} 连 ${p.streak} 轮`)
    if (bump.bogus.length)
      logger(
        `⚠️ 元运维巡检连击账本里有 ${bump.bogus.length} 条时刻不可信的条目(在未来):${bump.bogus.join(', ')} —— 已回收,且不参与本轮连击`,
      )
    try {
      mkdirSync(dirname(streakFile), { recursive: true })
      writeFileSync(streakFile, JSON.stringify(bump.state, null, 1), 'utf8')
    } catch (e) {
      logger(
        `⚠️ 元运维巡检连击账本写不进(不改判定,下一轮按"读不出即多喊"处理):${String(e?.code || e?.message || e).slice(0, 60)}`,
      )
    }
    if (findings.length) {
      const body = findings.map((x) => `· ${x.id} ${x.detail}`).join('\n')
      logger(`❌ 元运维巡检判红 ${findings.length} 格:\n${body}`)
      const due = findings.filter((x) => bump.info[x.id] && bump.info[x.id].due === true)
      if (!due.length) {
        // 未达门槛:红档与原因照旧逐轮打印、照旧落盘,只是这一轮不发信。写明"下一轮约多久、几轮到头",
        // 让抑制有可见的终态,而不是一张静音键。
        logger(
          `ℹ️ 元运维巡检判红但未达持续性门槛:${findings.map((x) => `${x.id} 连 ${bump.info[x.id]?.streak ?? 1}/${effRequired} 轮`).join('、')}` +
            ` ⇒ 本轮只报名不寄信(约 ${Math.round(OPS_PATROL_INTERVAL_MS / 60000)} 分钟一轮;同一身份连续 ${effRequired} 轮即到人)`,
        )
      } else {
        notify(
          // 名字里**不许带计数**(型③):原先 `元运维巡检红(N 格)` 每轮红格数一变就是新身份,
          // 实测 09-30~10-05 同一件事寄了 34 封。计数进正文,身份里只留档位。
          '元运维巡检红',
          `本次红 ${findings.length} 格(实时计数只进正文,不进身份):\n${body}\n\n同一身份连续第 ${due.map((x) => `${x.id}=${bump.info[x.id].streak}`).join('、')} 轮越阈(门槛 ${effRequired} 轮,单轮尖峰不寄信)。` +
            `\n手动复现:node scripts/check-ops-patrol.mjs(只读) / --apply(顺手修可修的)` +
            `\n连击账本:.ihui-agent/state/ops-patrol-streak.json;盲区与逐格读数:.ihui-agent/state/ops-patrol-last.json`,
          {
            severity: 'warning',
            // 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3582(门 103 C1 收口)〉首意: dedupKey(§5e-1 配套,24 封):聚合告警的正文是**逐格 detail 清单**,而每格 detail
            dedupKey: (() => {
              const epFile = join(WORKTREE, '.ihui-agent', 'state', 'ops-patrol-episode-first.json')
              const idsArr = findings.map((x) => x.id).sort()
              const ep = noteUndeterminedStreak(epFile, now, {
                cells: idsArr.join('+'),
                count: findings.length,
              })
              const pinnedArr = String(ep.meta.cells || idsArr.join('+'))
                .split('+')
                .filter(Boolean)
              const newIds = idsArr.filter((id) => !pinnedArr.includes(id)).sort()
              const tier = alertCountTier(Math.max(Number(ep.meta.count) || 0, findings.length))
              const held = alertHeldTier(ep.firstMs, now)
              return `cells0=${pinnedArr.join('+')};new=${newIds.join('+') || '-'};tier=${tier};held=${held.tier}`
            })(),
          },
        )
      }
    } else {
      // 零红 ⇒ 这一段结束:摘掉起点件,下一场故障从新起点算(不摘会把上一段的时长算到下一头上,
      // 而那是"刚冒头就直接进高档"的成因 —— 与"愈合半格就重寄"是同一枚硬币的两面)。
      // prettier-ignore
      clearUndeterminedStreak(join(WORKTREE, '.ihui-agent', 'state', 'ops-patrol-episode-first.json'))
      logger(`✅ 元运维巡检:${parsed.counts.ok} 格绿,无红(${undet.length} 格未判定)`)
    }
    return { ran: true, ok: true, findings: findings.length, undetermined: undet.length }
  } catch (e) {
    // 派发点自身异常不得改守护退出码(与 auditPublicPathProbe 同一条禁令):巡检失败不等于 .git 失败。
    logger(`⚠️ 元运维巡检派发异常(忽略,不影响本轮自愈):${e?.message || e}`)
    return { ran: true, ok: false, why: String(e?.message || e) }
  }
}

// 〈原 16 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3617(门 103 C1 收口)〉首意: 持续性门槛的判据(纯函数,镜像测试直接调它,不在测试里复制第二份判据 §22c)。
export function bumpProbeStreak(prev, results, opt = {}) {
  const now = opt.now ?? Date.now()
  const required = Number.isFinite(Number(opt.required)) ? Math.max(0, Number(opt.required)) : 2
  const ttlMs = Number.isFinite(Number(opt.ttlMs)) ? Number(opt.ttlMs) : 24 * 60 * 60 * 1000
  // 两轮之间至少隔这么久才算"又过了一轮"(0 = 关闭这一维)。见函数头注的 2026-10-16 实测。
  const minGapMs = Number.isFinite(Number(opt.minGapMs)) ? Math.max(0, Number(opt.minGapMs)) : 0
  const iso = (t) => new Date(t).toISOString()
  const src = prev && typeof prev === 'object' ? prev : {}
  const state = {}
  const info = {}
  const cleared = []
  // 本轮**被问到过**的身份(不论结论是哪种)。回填只准动"本轮根本没出现"的条目 ——
  // 少了这一维,`ok` 清零会被下面的回填原样复活(测试抓到过这一型:恢复一轮再尖仍然直接到人)。
  const handled = new Set()
  for (const [key, r] of Object.entries(results || {})) {
    const verdict = String((r && r.verdict) || '')
    if (verdict === 'breach' || verdict === 'ok' || verdict === 'unjudged') handled.add(key)
    const before = src[key] && typeof src[key] === 'object' ? src[key] : null
    // **来历不明的账不拿来加连击**:条目的时刻在未来(实测一例:测试夹具把 `now` 固定成 2027 年
    // 又没覆写状态件路径,污染了生产账本)⇒ 按不可信处理,prior 记 0 并点名。否则同身份真越阈的
    // 第一轮会被这条脏数据顶成"第 2 轮"当场放行,持续性门槛等于被绕过。
    const beforeTs = Date.parse(String(before?.lastSeenAt || before?.firstAt || ''))
    const beforeOk = before !== null && !(Number.isFinite(beforeTs) && beforeTs > now)
    const prior =
      beforeOk && Number.isFinite(Number(before?.streak)) ? Math.max(0, Number(before.streak)) : 0
    if (verdict === 'breach') {
      const prevLast = Date.parse(String(before?.lastSeenAt || ''))
      // **同一节流窗口里的重复测量不推进连击**:守护在这台机上有两个执行体(2 分钟计划任务 +
      // 常驻 daemon)共用一个节流戳,谁先到谁干活,但"读到戳→写戳"之间没有互斥 ⇒ 实测 2026-10-16
      // 13:19 与 13:20 各派了一轮(相隔 60 秒),把"连续 2 轮"凑成了一次尖峰的两倍采样,
      // 门槛被绕过去、又多寄了一封。连击的计量单位必须是**时间**,不是"进过几次这段代码"。
      const dup = prior > 0 && Number.isFinite(prevLast) && now - prevLast < minGapMs
      if (dup) {
        const firstAt = before?.firstAt || iso(prevLast)
        state[key] = { streak: prior, firstAt, lastSeenAt: before?.lastSeenAt || iso(now) }
        // firstAt 必须**同时进 info**:派发侧读的是 info 那一份(它还要读 `required`,而 required
        // 只住在 info 里)⇒ 只写 state 的话 `Date.parse(st.firstAt)` 恒为 NaN,"已持续档"这一维
        // 结构上永不跨档,同因持续恶化会被 24h 窗口压成同一身份不再重报。
        // 契约与反证:scripts/tests/git-guardian-probe-firstat.test.mjs
        info[key] = {
          streak: prior,
          required,
          due: false,
          merged: true,
          gapMs: now - prevLast,
          minGapMs,
          firstAt,
        }
        continue
      }
      const streak = prior + 1
      const firstAt = before?.firstAt || iso(now)
      state[key] = { streak, firstAt, lastSeenAt: iso(now) }
      info[key] = { streak, required, due: streak >= required, firstAt }
    } else if (verdict === 'ok') {
      if (prior > 0) cleared.push({ key, from: prior })
      info[key] = { streak: 0, required, due: false }
    } else if (verdict === 'unjudged') {
      const firstAt = before?.firstAt || iso(now)
      if (prior > 0) state[key] = { streak: prior, firstAt, lastSeenAt: before?.lastSeenAt || null }
      info[key] = { streak: prior, required, due: false, unjudged: true, firstAt }
    }
  }
  const pruned = []
  const bogus = []
  for (const [key, entry] of Object.entries(src)) {
    if (state[key] || handled.has(key)) continue
    const first = Date.parse(String(entry?.firstAt || ''))
    const last = Date.parse(String(entry?.lastSeenAt || ''))
    // 年龄锚:有 breach 用 firstAt(从第一次红算起),纯 stale 用 lastSeenAt;两个都读不出 ⇒ 直接回收。
    const ageAnchor = Number.isFinite(first) ? first : Number.isFinite(last) ? last : null
    // **时刻在未来 ⇒ 这条账不可信,必须回收并点名**。实测成因:一版测试夹具的 `now` 固定成
    // 2027-01-15,而它没覆写状态件路径就调了生产派发点 ⇒ 真账本里落了一条"未来"条目;
    // `now - ageAnchor` 为负 ⇒ 永远 ≤ ttl ⇒ 这条永生,并且同身份真越阈第一轮就被它顶成 due。
    const inFuture = ageAnchor !== null && ageAnchor > now
    if (!inFuture && ageMsSafe(ageAnchor, now) <= ttlMs) {
      state[key] = entry
      continue
    }
    pruned.push({
      key,
      streak: Number(entry?.streak) || 0,
      ageAnchor: ageAnchor === null ? null : iso(ageAnchor),
      lastSeenAt: entry?.lastSeenAt || null,
      reason: inFuture ? '时刻在未来(不可信)' : '本轮未再出现且超龄',
    })
    if (inFuture) bogus.push(key)
  }
  return { state, info, cleared, pruned, bogus }
}

/** 年龄(毫秒);锚点读不出 ⇒ Infinity(按"最坏年龄"处理,直接回收而不是留在册上)。 */
function ageMsSafe(anchor, now) {
  return anchor === null ? Infinity : now - anchor
}

export function auditPublicPathProbe(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = PUBLIC_PROBE_INTERVAL_MS,
    tickFile = PUBLIC_PROBE_TICK,
    lastFile = PUBLIC_PROBE_LAST,
    streakFile = PUBLIC_PROBE_STREAK_FILE,
    peakFile = PUBLIC_PROBE_SEV_PEAK,
    requiredStreak = PUBLIC_PROBE_STREAK_REQUIRED,
    streakTtlMs = PUBLIC_PROBE_STREAK_TTL_MS,
    minGapMs = Math.floor(PUBLIC_PROBE_INTERVAL_MS / 2),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-public-path-probe.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 公网路径探测:尺子脚本不在位(scripts/check-public-path-probe.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    // 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3743(门 103 C1 收口)〉首意: 判序(2026-10-03 补修,此前是本仓**唯一没修**的一处同型):`runner || (iife())` 在
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(
                process.execPath,
                [script, '--burst', '--sequence', 'both', '--json'],
                {
                  cwd: WORKTREE,
                  encoding: 'utf8',
                  windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
                  timeout: PUBLIC_PROBE_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                  maxBuffer: 1 << 22,
                  stdio: ['ignore', 'pipe', 'pipe'],
                },
              )
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    const v = readProbeVerdict(call)
    if (!v.parsed) {
      // 只写日志不发信:没量到 ≠ 出事了(§5e 的"失败必须响"针对的是**投递失败**,不是"没跑")
      logger(`⚠️ 公网路径探测未产出结论(未判定,不记为已探测):${v.why}`)
      return { ran: true, judged: false, why: v.why }
    }
    const results = v.parsed.results && typeof v.parsed.results === 'object' ? v.parsed.results : {}
    // ── 持续性门槛(2026-10-16 立):同一身份要连着几轮越阈才到人,单轮尖峰只报名。
    // 成因现读:健康轮也会出现 1/10 条 ≥8s(慢样本率正好压在 10% 线上),而这类尖峰下一轮就没了
    // —— 为它寄一封信,收信人除了"刚才那一下很慢"什么也做不了(§5e-1 答不上"红了能做什么")。
    // 账本读不出的失效方向钉死为**多喊一次**:除"文件本来就不在(第一轮)"外,任何读失败都按
    // 门槛 1 立即到人(§0.10:绝不能因为账本坏了就静默)。
    let prevStreak = {}
    let effRequired = requiredStreak
    try {
      const parsedStreak = JSON.parse(readFileSync(streakFile, 'utf8'))
      if (parsedStreak && typeof parsedStreak === 'object' && !Array.isArray(parsedStreak))
        prevStreak = parsedStreak
      else effRequired = 1
    } catch (e) {
      if (String(e?.code || '') !== 'ENOENT') effRequired = 1
      logger(
        `ℹ️ 公网探测连击账本:${String(e?.code || e?.message || e).slice(0, 60)}${effRequired === 1 && requiredStreak !== 1 ? ' ⇒ 读不出,本轮按"越阈即寄"处理(宁多勿默)' : ''}`,
      )
    }
    const bump = bumpProbeStreak(prevStreak, results, {
      now,
      required: effRequired,
      ttlMs: streakTtlMs,
      minGapMs,
    })
    for (const c of bump.cleared)
      logger(`✅ 公网探测连击清零:${c.key}(此前连 ${c.from} 轮,本轮已判定合规)`)
    for (const [key, i] of Object.entries(bump.info))
      if (i.merged)
        logger(
          `ℹ️ 公网探测重复测量(距上轮 ${Math.round(i.gapMs / 1000)}s < 最小间隔 ${Math.round(minGapMs / 1000)}s,两个执行体撞进同一个节流窗口)⇒ 不推进连击:${key} 仍算连 ${i.streak}/${i.required} 轮`,
        )
    for (const p of bump.pruned)
      logger(
        `ℹ️ 公网探测连击条目回收(${p.reason},距 ${p.ageAnchor || p.lastSeenAt || '不可知'}):${p.key} 连 ${p.streak} 轮`,
      )
    if (bump.bogus.length)
      logger(
        `⚠️ 公网探测连击账本里有 ${bump.bogus.length} 条时刻不可信的条目(在未来):${bump.bogus.join(', ')} —— 已回收,且不参与本轮连击;来历通常是夹具或时钟漂移`,
      )
    try {
      mkdirSync(dirname(streakFile), { recursive: true })
      writeFileSync(streakFile, JSON.stringify(bump.state, null, 1), 'utf8')
    } catch (e) {
      logger(
        `⚠️ 公网探测连击账本写失败(下轮从第一轮重连,不影响本轮结论):${String(e?.message || e).slice(0, 80)}`,
      )
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      const streakView = {}
      for (const [key, r] of Object.entries(results))
        streakView[key] = { ...(bump.info[key] || {}), verdict: String(r?.verdict || '') }
      writeFileSync(
        lastFile,
        JSON.stringify(
          {
            at: new Date(now).toISOString(),
            rc: v.parsed.rc,
            requiredStreak: effRequired,
            streak: streakView,
            results,
          },
          null,
          1,
        ),
        'utf8',
      )
    } catch {
      /* 状态件写不掉只影响 --status 的可见性,不影响告警本身 */
    }
    let breaches = 0
    let unjudged = 0
    // 严重度峰值档案(见 PUBLIC_PROBE_SEV_PEAK 注释):同段 breach 内只升不降。
    let sevPeaks = {}
    try {
      const parsedPeaks = JSON.parse(readFileSync(peakFile, 'utf8'))
      if (parsedPeaks && typeof parsedPeaks === 'object' && !Array.isArray(parsedPeaks))
        sevPeaks = parsedPeaks
      else logger(`⚠️ 公网探测严重度峰值档案形状不对 ⇒ 本轮从零起算,不沿用旧峰值`)
    } catch (e) {
      if (String(e?.code || '') !== 'ENOENT')
        logger(
          `⚠️ 公网探测严重度峰值档案读不出(${String(e?.code || e?.message || e).slice(0, 60)})⇒ 本轮按现读档,不沿用峰值`,
        )
    }
    // 同轮多择项合并成一封摘要(2026-11-02):逐个择项单独寄信 = 收件人被同一件事刷屏。
    const dueAlerts = []
    for (const [key, r] of Object.entries(results)) {
      const verdict = String(r?.verdict || '')
      const reasons = Array.isArray(r?.reasons) ? r.reasons : []
      if (verdict === 'breach') {
        breaches += 1
        // 〈原 11 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3819(门 103 C1 收口)〉首意: alert 身份**按序列+目标分开**:A(换流窗口)与 B(常态公网)是两个不同的故障,
        if (key.includes('本地')) {
          logger(
            `⚠️ 公网探测对照组失真(${key}):${String(r?.numbers || '').slice(0, 160)} —— 本地服务未起,不按公网故障到人(§5e-1);真故障归服务自愈层`,
          )
          continue
        }
        const st = bump.info[key] || { streak: 1, required: effRequired, due: true }
        if (st.due !== true) {
          logger(
            `ℹ️ 公网探测越阈但未达持续性门槛:${key} 连 ${st.streak}/${st.required} 轮 ⇒ 本轮只报名不寄信(下一轮约 ${Math.round(PUBLIC_PROBE_INTERVAL_MS / 60000)} 分钟后;同一身份连续 ${st.required} 轮即到人)`,
          )
          continue
        }
        // 出路按**定位到的那一段**给(§5e-1 出口 1):一封"公网慢"的信没法执行,一封"入口段慢、
        // 对照 20ms"的信才有人能动手。尺子没给定位(A 序列、旧版尺子)时退回原文那条通用出路,
        // 绝不因为新维缺失就把出路那一行省掉。
        const leg = String(r?.leg || '')
        const exitLine =
          leg === 'egress'
            ? '出路:本轮定位是**本机出口 ↔ Cloudflare 边缘**这一跳(握手没完成的样本停在 TCP/TLS 段;本地直连同轮很快,已排除 web;经节点的参照腿可证真实访客不经此路)。按序问:①`node scripts/net-doctor.mjs` 对比直连与节点腿;②看本机上行是否被占(构建/推送/同步);③链路侧丢包要换出口或找运营商 —— **不必**去查隧道或 web 服务。'
            : leg === 'entry'
              ? '出路:本轮定位是**公网入口 ↔ 本机隧道**这一段(web 直连同轮很快,已排除服务本体)。按序问:①`node scripts/check-tunnel-leg-health.mjs --json` 看五维(腿数 / 源地址寿命 / 单点 / 重启账 / **edge-location 落点 PoP**);②若 edge-location 报"全部落在非亚太 PoP" ⇒ 跨境 RTT 与丢包是硬约束,**站点本体无故障,不必查 web/api**,真要动只有换出口(代理/中转机)或提高边缘缓存命中率以减少回源;③`Get-Service Cloudflared` 与隧道日志(该服务以 --protocol http2 跑;运行期错误不落任何文件,是结构性盲区);④`node scripts/net-doctor.mjs` 量出口与代理;⑤看当时上行是否被占(构建/推送/同步)。'
              : leg === 'service'
                ? '出路:本地对照组同轮也越阈 ⇒ 洞在**服务段**(web 本体),查 IHUI-WEB 进程与 8801 自身健康(heal-unresponsive-services 归口),不必查公网链路。'
                : leg === 'unlocated'
                  ? '出路:本轮**定位拿不到**(分阶段读数不全)⇒ 先确认尺子跑的是带 stages 的新传输层(--report 里每条样本应有 stageReached),别按"公网坏了"动手。'
                  : leg === 'undetermined'
                    ? '出路:本轮**定位拿不到**(对照组没样本)⇒ 先问对照组为什么没采到(尺子被掐/8801 未监听/取证未跑完),别按"公网坏了"动手。'
                    : '出路:先用 --report 确认是**目标端**慢/失败(而非探针机抖动);目标真不可用时查该服务自身健康' +
                      '(本机 web/api/ai-service 由 heal-unresponsive-services 自愈;外部目标查其服务端与链路)。'
        // 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3859(门 103 C1 收口)〉首意: 身份 = **成因 × 严重度档 × 已持续档**(归一住在尺子那侧,§0.6),而不是"序列+结论"。
        const hasStat = !!r?.stat && typeof r.stat === 'object'
        if (!hasStat)
          logger(
            `⚠️ 公网探测越阈但身份缺少 stat(尺子未出口序列读数)⇒ 严重度档只能按档 0,本轮「恶化即重报」失明:${key}`,
          )
        const alertId = classifyAlertIdentity(key, hasStat ? r.stat : {}, {
          firstBreachAtMs: Date.parse(String(st.firstAt || '')),
          nowMs: now,
          leg,
        })
        // 峰值钉住(2026-11-02):同段 breach 内 sev 档回落不产生新身份,真恶化仍立即重报。
        const anchor = String(st.firstAt || '')
        const prevPeak =
          sevPeaks[key] && String(sevPeaks[key].firstAt || '') === anchor
            ? Number(sevPeaks[key].peak) || 0
            : 0
        const peak = Math.max(prevPeak, alertId.sevTier)
        if (peak !== prevPeak) sevPeaks[key] = { firstAt: anchor, peak }
        if (peak > alertId.sevTier)
          logger(
            `ℹ️ 公网探测 ${key} 严重度档从 ${alertId.sevTier} 回落到本段峰值档 ${peak}(沿用峰值,防 90% 阈值抖动把同一故障刷成新身份)`,
          )
        dueAlerts.push({
          key,
          st,
          alertId,
          numbers: String(r?.numbers || '(无读数控)'),
          reasons,
          exitLine,
          identity: `${alertId.causeKey};sev=${peak};held=${alertId.heldTier}`,
        })
      } else if (verdict === 'unjudged') {
        unjudged += 1
        logger(`ℹ️ 公网路径探测 ${key}:未判定 —— ${reasons.join(' | ') || '(无原因)'}`)
      }
    }
    // 一封摘要覆盖本轮全部 due 项(2026-11-02):此前是每项一封,多择项同轮 = 连发 N 封。
    if (dueAlerts.length) {
      const names = dueAlerts.map((a) => a.key)
      const blocks = dueAlerts.map(
        (a) =>
          `【${a.key}】\n成因与档位:${a.alertId.why}\n同一身份连续第 ${a.st.streak}/${a.st.required} 轮越阈(门槛 ${a.st.required} 轮,单轮尖峰不寄信)。\n${a.numbers}\n${a.reasons.join('\n')}\n` +
          `尺子:scripts/check-public-path-probe.mjs 序列 ${a.key}。取证回读:node scripts/check-public-path-probe.mjs --report .ihui-agent/tmp/probers/public-path-burst.jsonl\n${a.exitLine}`,
      )
      notify(
        `公网路径探测越阈值:${names.join('+')}`,
        `本轮共 ${dueAlerts.length} 项越阈,合并为一封摘要:\n\n${blocks.join('\n\n')}`,
        {
          severity: 'warning',
          // 身份 = 本轮出现的键集合 × 每键「成因 × 峰值严重度 × 持续档」(不含实时读数,防小数抖动)。
          // 窗口由 scripts/data/alert-delivery-policy.json 的 public-entry-env 给(同族 24h);
          // 策略表缺失/到期时回退默认窗口。
          dedupKey: `seq=${names.join('+')};verdict=breach;${dueAlerts.map((a) => a.identity).join('|')}`,
        },
      )
      if (dueAlerts.length > 1)
        logger(`ℹ️ 公网探测本轮 ${dueAlerts.length} 项越阈 ⇒ 合并为 1 封摘要:${names.join('+')}`)
    }
    // 峰值档案只保留仍 breach 的键:恢复/消失即摘,防陈旧峰值把真恶化压回旧身份。
    const liveKeys = new Set(
      Object.entries(results)
        .filter(([, r]) => String(r?.verdict) === 'breach')
        .map(([k]) => k),
    )
    for (const k of Object.keys(sevPeaks)) if (!liveKeys.has(k)) delete sevPeaks[k]
    try {
      mkdirSync(dirname(peakFile), { recursive: true })
      writeFileSync(peakFile, JSON.stringify(sevPeaks, null, 1), 'utf8')
    } catch (e) {
      logger(
        `⚠️ 公网探测严重度峰值档案写失败(下轮从零起算,只多寄一次,不影响判据):${String(e?.message || e).slice(0, 60)}`,
      )
    }
    if (breaches === 0 && unjudged === 0)
      logger(
        '✅ 公网路径探测:已判定且未越阈值(A/B 两条序列各自的结论见 .ihui-agent/state/public-path-probe-last.json)',
      )
    return { ran: true, judged: true, breaches, unjudged }
  } catch (e) {
    logger(
      '⚠️ 公网路径探测派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

// 〈原 16 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3904(门 103 C1 收口)〉首意: 隧道腿健康哨的**常驻**派发点(尺子本体 = `scripts/check-tunnel-leg-health.mjs`)。
const TUNNEL_LEG_TICK = join(WORKTREE, '.ihui-agent', 'state', 'tunnel-leg-tick.ts')
const TUNNEL_LEG_LAST = join(WORKTREE, '.ihui-agent', 'state', 'tunnel-leg-health-last.json')
const TUNNEL_LEG_INTERVAL_MS = Number(process.env.IHUI_TUNNEL_LEG_INTERVAL_MS || 15 * 60 * 1000)
const TUNNEL_LEG_TIMEOUT_MS = Number(process.env.IHUI_TUNNEL_LEG_TIMEOUT_MS || 90_000)

// 〈原 17 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l3925(门 103 C1 收口)〉首意: 隧道指标落台账的**常驻**派发点(尺子本体 = `scripts/record-tunnel-metrics.mjs`)。
const TUNNEL_METRICS_TICK = join(WORKTREE, '.ihui-agent', 'state', 'tunnel-metrics-tick.ts')
const TUNNEL_METRICS_LAST = join(WORKTREE, '.ihui-agent', 'state', 'tunnel-metrics-last.json')
const TUNNEL_METRICS_INTERVAL_MS = Number(
  process.env.IHUI_TUNNEL_METRICS_INTERVAL_MS || 15 * 60 * 1000,
)
const TUNNEL_METRICS_TIMEOUT_MS = Number(process.env.IHUI_TUNNEL_METRICS_TIMEOUT_MS || 60_000)

export function auditTunnelMetrics(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = TUNNEL_METRICS_INTERVAL_MS,
    tickFile = TUNNEL_METRICS_TICK,
    lastFile = TUNNEL_METRICS_LAST,
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'record-tunnel-metrics.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 隧道指标台账:尺子脚本不在位(scripts/record-tunnel-metrics.mjs)⇒ 本轮跳过,不记为已落盘',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true,
                timeout: TUNNEL_METRICS_TIMEOUT_MS,
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'],
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || typeof parsed !== 'object') {
      logger(
        `ℹ️ 隧道指标台账:本轮未取到(未判定,不落行)—— ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    if (parsed.ok !== true) {
      logger(`ℹ️ 隧道指标台账:未判定 —— ${String(parsed.reason || '(尺子未给原因)').slice(0, 200)}`)
      return { ran: true, judged: false, why: '尺子未取到' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(
        lastFile,
        JSON.stringify({ at: new Date(now).toISOString(), ...parsed }, null, 1),
        'utf8',
      )
    } catch {
      /* 状态件写不掉只影响 --status 可见性 */
    }
    const d = parsed.diff && typeof parsed.diff === 'object' ? parsed.diff : {}
    if (d.restarted === true)
      logger(
        `⚠️ 隧道指标台账报数:cloudflared 进程在本轮与上一轮之间**重启过**(累计计数已归零重来,差分按 null 处理)`,
      )
    if (d.popChanged === true)
      logger(
        `⚠️ 隧道指标台账报数:隧道落点 PoP 变了 ⇒ 上一轮 ${String(parsed.previousPops?.join('/') || '(未读)')} → 本轮 ${String((parsed.pops || []).join('/') || '(未读)')}`,
      )
    if (Number.isFinite(d.errorsDelta) && d.errorsDelta > 0)
      logger(
        `⚠️ 隧道指标台账报数:本轮新增回源错误 ${d.errorsDelta} 次(累计 ${parsed.requestErrors ?? '(未读)'})`,
      )
    logger(
      `✅ 隧道指标台账:已落一行(腿 ${parsed.haConnections ?? '?'} 条,落点 ${(parsed.pops || []).join('/') || '(未读)'},累计请求 ${parsed.totalRequests ?? '?'},回源错误 ${parsed.requestErrors ?? '?'})⇒ ${String(parsed.ledger || '.ihui-agent/state/tunnel-metrics.jsonl')}`,
    )
    return { ran: true, judged: true, ok: true, ledger: parsed.ledger || null, diff: d }
  } catch (e) {
    logger(
      '⚠️ 隧道指标台账派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

// 〈原 21 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-25.md#guardian-l4089(门 103 C1 收口)〉首意:
/**
 * Gitee 发版资产国内侧自动补齐(2026-11-21 立,结构性缺陷根治):
 *   `sync-gitee` job 跑在 GitHub 托管 runner 上,87MB 的 AppImage 过国际链路在 60 分钟
 *   预算内传不完(0.1.83/0.1.84/0.1.86 三版实测 cancelled),所以 `.github/scripts/sync-gitee.py`
 *   里 AppImage 是硬跳过 —— 每版都留一个"要人工补"的缺口。而本机上传同一份只要 ~21 秒。
 *   ⇒ 谁有带宽谁补:runner 出小件,本腿 30 分钟级把 Latest release 的缺口补齐(幂等、绝不同名双份)。
 *   三态只认器物自己的结论行(§0.3):无结论行 ⇒ 未判定,不记绿。
 */
export function sweepGiteeAssetBackfill(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 30 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'gitee-backfill-tick.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'gitee-release-backfill.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ Gitee 资产补齐:器物不在位(scripts/gitee-release-backfill.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '补齐器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ Gitee 资产补齐:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--auto'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 20 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  beatRoundLock()
  const line = String(r.out ?? '')
    .split(/\r?\n/)
    .map((l) => l.match(/GITEE-BACKFILL\s+state=([A-Za-z-]+)(.*)$/))
    .find(Boolean)
  const state = line ? line[1] : null
  const kv = (key) => {
    const m = line ? String(line[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  if (state === 'ok') {
    const added = kv('added')
    logger(
      added === '0'
        ? `ℹ️ Gitee 资产补齐:无需补(tag=${kv('tag') || '-'},读数来自器物)`
        : `✅ Gitee 资产补齐:已补 ${added} 件(tag=${kv('tag') || '-'})`,
    )
    return { ran: true, judged: true, ok: true, state, added: Number(added || 0) }
  }
  if (state === 'partial') {
    logger(`⚠️ Gitee 资产补齐:部分失败(failed=${kv('failed')})⇒ 下轮幂等重试`)
    return { ran: true, judged: true, ok: false, state }
  }
  if (state === 'undetermined') {
    logger(`ℹ️ Gitee 资产补齐:未判定(${kv('reason') || '-'})—— 不记绿`)
    return { ran: true, judged: false, state }
  }
  logger(
    `⚠️ Gitee 资产补齐:器物未给出结论行 ⇒ 本轮未判定(${String(r.err ?? '').slice(0, 110)})`,
  )
  return { ran: true, judged: false, state: null }
}

/** 违禁桶兜底清扫派发层(2026-10-25,与 sweepStaleClosedRows 同型):5 分钟节流 + 器物不在位
 *  明报"跳过不记为已探测"(§0.3),三态读数只认器物自己的 SWEEP-RESULT 结论行。 */
export function sweepBannedBuckets(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 5 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'banned-bucket-sweep-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'strip-banned-buckets.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 违禁桶清扫:器物不在位(scripts/strip-banned-buckets.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '清扫器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 违禁桶清扫:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  beatRoundLock()
  const rows = String(r.out ?? '').split(/\r?\n/)
  const resultLine = rows
    .map((l) => l.match(/SWEEP-RESULT\s+state=([A-Za-z-]+)(.*)$/))
    .find(Boolean)
  const state = resultLine ? resultLine[1] : null
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  if (state === 'clean') {
    logger('ℹ️ 违禁桶清扫:干净(waiting-env/waiting-human 未勾行 0,读数来自器物)')
    return { ran: true, judged: true, ok: true, state }
  }
  if (state === 'stripped' && Number(kv('stripped')) > 0) {
    logger(`✅ 违禁桶清扫:摘除 ${kv('stripped')} 条(留痕 f12-purge;禁令循环回潮已自动收敛)`)
    return { ran: true, judged: true, ok: true, state, stripped: Number(kv('stripped')) }
  }
  if (state === 'undetermined') {
    logger('⚠️ 违禁桶清扫:未判定(取材取不到/落地被拒)——不记通过,下轮重试')
    return { ran: true, judged: true, ok: false, state }
  }
  // stripped=0 且非 clean(pending 型 dry-run 语义不应出现在 --apply 档;记一笔不猜)
  logger(`ℹ️ 违禁桶清扫:结论 state=${state ?? '读不到'}(stripped=${kv('stripped') ?? '?'})`)
  return { ran: true, judged: state !== null, ok: state !== null, state }
}

/** HEAD 面回捞件清扫派发腿(2026-10-30 立,与 sweepBannedBuckets / sweepStaleClosedRows 同型)。
 *
 *  为什么这一型必须由守护派发而不是"谁看见谁删":带回它的是**旁路落地与手工 merge**,它们不跑提交链
 *  上的门(AGENTS §5b 回潮通道①),而普通 `git merge` 那一条更是结构上绕开 union 判据(实测枚
 *  7864cde002:父1=40/父2=338/结果=342)。所以"拦"(守门 268 差值棘轮)与"清"(本腿)必须同批,
 *  只装一边都算没修 —— 只拦 ⇒ 下一枚合并照样带回来;只清 ⇒ 带回与清除之间那段窗口里派单口径读数是假的。
 *
 *  三态读数只认器物自己的 SWEEP-RESULT 结论行(§0.3):`clean` 与 `all-held` 都是零写零推,
 *  `pending` 只可能来自 dry-run 档 ⇒ 如实记一笔不猜;`undetermined` / `refused` 记不通过,下轮重试。
 *  器物不在位 ⇒ 明报跳过,**不记为已探测**。
 */
export function sweepHeadRecallRows(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 5 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'head-recall-sweep-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'strip-head-recall-rows.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 回捞件清扫:器物不在位(scripts/strip-head-recall-rows.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '清扫器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 回捞件清扫:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 20 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  beatRoundLock()
  const resultLine = String(r.out ?? '')
    .split(/\r?\n/)
    .map((l) => l.match(/SWEEP-RESULT\s+state=([A-Za-z-]+)(.*)$/))
    .find(Boolean)
  const state = resultLine ? resultLine[1] : null
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  if (state === 'clean') {
    logger('ℹ️ 回捞件清扫:干净(HEAD 面无"台账已声明删除却仍在面上"的登记行)')
    return { ran: true, judged: true, ok: true, state }
  }
  if (state === 'all-held') {
    logger(`ℹ️ 回捞件清扫:命中全部让路(held=${kv('held') ?? '?'},带牌/同主键他行在册)⇒ 零写零推`)
    return { ran: true, judged: true, ok: true, state, held: Number(kv('held') ?? 0) }
  }
  if (state === 'stripped' && Number(kv('stripped')) > 0) {
    logger(
      `✅ 回捞件清扫:摘除 ${kv('stripped')} 枚并落地(留痕 form:dropped;推送腿自带,origin 同步追平)`,
    )
    return { ran: true, judged: true, ok: true, state, stripped: Number(kv('stripped')) }
  }
  if (state === 'undetermined' || state === 'refused' || state === 'pending') {
    logger(`⚠️ 回捞件清扫:state=${state}(未判定/落地被拒/dry-run 语义)——不记通过,下轮重试`)
    return { ran: true, judged: true, ok: false, state }
  }
  logger(`ℹ️ 回捞件清扫:结论读不到(state=${state ?? 'null'})`)
  return { ran: true, judged: false, ok: false, state }
}

/**
 * 暴露凭据主动轮换派发腿(2026-10-30 立,goal-b35 s6)。
 *
 * 立因:取票/续票能力早有(scripts/lib/trae-auth-extract.mjs 取、refreshOne 续、
 * sync-trae-client-session.mjs 回灌),但**续票是被动的**(撞 401 / 临期才换)。凭据一旦被
 * 误提交入库(2026-10-25 那枚 1.8MB Trae 会话导出附件,34036e6a83 已从跟踪摘除、历史 blob 仍在),
 * 没有任何腿主动把它换掉 ⇒ 泄露的旧值在被动的下一次 401 之前一直是活的。这一格是功能缺口,
 * 不是"去控制台点一下"的运维活。
 *
 * 器物:`scripts/rotate-exposed-upstream-credentials.mjs`(清单↔号池对账 → 走既有 refresh 通道
 * 轮换 → 自证旧值不再被接受;判据一律 import 单源,本腿零复算)。
 *
 * 三态与到人(§5e-1「可整改性」):
 * - clean / rotated ⇒ **静默**,只留日志(换成功不该喊人);
 * - fake-rotation(换成功但旧值仍被上游接受 = 最危险那一型)/ failed ⇒ 判红到人;
 * - undetermined(取不到清单/旧值无法自证/库不在线)⇒ 到人,但绝不记绿(§0.3)。
 * 去重身份 = `exposed-credential-rotation;<state>`:明细(uid/fp/条数)一律不进指纹,否则同一场
 * 停摆每轮重寄(§5e-3 / 守门 224 同族)。
 *
 * 空转零写零推零派生:pending==0 那一档由器物自己短路(不连库、不打上游),本腿只写节流台账。
 * 判机器状态 ⇒ 绝不进提交链(§12e)。
 */
const EXPOSED_CRED_INTERVAL_MS = Number(process.env.IHUI_EXPOSED_CRED_INTERVAL_MS || 30 * 60 * 1000)

/**
 * 本机 dev 库口令轮换的巡检腿(票 O69,2026-11-01)。
 *
 * 口径照 `sweepExposedCredentialRotation` 同族,只把"节律"拆成两个**互不冒充**的维度:
 *  ① `attemptAt` = 冷却锚,**只在真派生出结论时写**(成功 rc=0 / 真失败 rc=1 / 超时被杀 rc=null);
 *     让路(window-busy)与未判定绝不写它 —— 否则"一次让路把随后出现的空闲窗口锁死 1 小时",
 *     而"窗口出现在两轮之间"恰恰是本票要消灭的"靠人盯"(§0.10:失效方向必须是多要一次说明,
 *     绝不能是多放一次跳门;这里是反方向:多拦一次该干的活)。
 *  ② `probeAt` = 窗口探测节律(默认 5 分钟,与既有清扫族同量级),只压 netstat 的频次,
 *     不进决定器的冷却档。
 *
 * 登记面取材(器物自己的账,现读接口零猜字段):
 *  `.ihui-agent/state/dev-db-rotation-pending.json` —— 在位且解析得出非空条目 ⇒ 有欠账;
 *  **不存在** ⇒ `no-pending`(零派生、零写盘、连 netstat 都不点);
 *  在位但读不动/空文件/坏 JSON ⇒ `pending-unreadable` 未判定(不猜成"无条目"就永不轮换,§0.3)。
 *  器物 `--apply` 成功后自己 rmSync 该标记 ⇒ 结清由器物闭环,本腿只在 rc=0 时代为删除。
 *
 * 窗口判据**不在本层复算**(§0.6):直接吃器物的 `liveServicePorts()`,让"派生侧"和"被派生侧"
 * 问同一把尺 —— 两把尺判出不同结果时,guardian 会派生一个必然 exit 2 的子进程并把它记成失败。
 *
 * 结论行恒写 state,不写"成功/无需":换没换由器物自己的留痕(`dev-db-credential-rotation.jsonl`)
 * 与其"旧值拒收 ∧ 新值通过"两行验证给,本腿无权替它宣布(§0.3)。
 * 判机器状态 ⇒ 绝不进提交链(§12e)。
 */
const DEV_DB_PROBE_INTERVAL_MS = Number(process.env.IHUI_DEV_DB_ROTATION_PROBE_MS || 5 * 60 * 1000)

export async function sweepLocalDevDbRotation(opts = {}) {
  const {
    now = Date.now(),
    root = dirname(dirname(fileURLToPath(import.meta.url))),
    tickFile = join(dirname(LOG), 'dev-db-rotation-last.json'),
    pendingFile = join(dirname(LOG), 'dev-db-rotation-pending.json'),
    probeIntervalMs = DEV_DB_PROBE_INTERVAL_MS,
    logger = log,
    runner = null,
    livePortsProbe = null,
  } = opts
  const script = join(root, 'scripts', 'rotate-local-dev-db-password.mjs')
  if (!existsSync(script)) {
    logger(
      '⚠️ dev 库口令轮换:未判定 —— 器物不在位(scripts/rotate-local-dev-db-password.mjs)⇒ 本轮不派生,不记绿也不记红',
    )
    return { ran: false, ok: false, state: 'no-script', why: '器物不在位(未判定)' }
  }
  // 节流戳只借这一份读;写盘一律 merge,绝不用新字段把旧 attemptAt 洗掉。
  let tick = null
  try {
    tick = JSON.parse(readFileSync(tickFile, 'utf8'))
  } catch {
    /* 没跑过 */
  }
  const writeTick = (patch) => {
    const body = { ...(tick ?? {}), ...patch }
    try {
      mkdirSync(dirname(tickFile), { recursive: true })
      writeFileSync(tickFile, JSON.stringify(body), 'utf8')
      tick = body
      return true
    } catch (e) {
      logger(
        `⚠️ dev 库口令轮换:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
      )
      return false
    }
  }

  // ① 登记面:读得出才算"读过";读不到 ≠ 没有条目。
  let pending = false
  if (!existsSync(pendingFile)) {
    // 无欠账 ⇒ 交给决定器的第一档,且**连窗口都不探测**(零派生、零写盘、零子进程)。
    const verdict = decideDevDbRotation({ pending: false, livePorts: [], nowMs: now })
    logger(`ℹ️ dev 库口令轮换:${verdict.state} —— ${verdict.why}(本轮零派生零写盘)`)
    return { ran: false, ok: false, state: verdict.state, why: verdict.why, spawned: false }
  }
  try {
    const raw = String(readFileSync(pendingFile, 'utf8')).trim()
    const parsed = raw.length === 0 ? null : JSON.parse(raw)
    const hasEntry =
      parsed !== null &&
      (Array.isArray(parsed)
        ? parsed.length > 0
        : typeof parsed === 'object'
          ? Object.keys(parsed).length > 0
          : Boolean(parsed))
    if (!hasEntry) {
      logger(
        '⚠️ dev 库口令轮换:pending-unreadable —— 登记面在位但解析不出条目 ⇒ 未判定,不猜成"无条目"也不派生',
      )
      return {
        ran: false,
        ok: false,
        state: 'pending-unreadable',
        why: '登记面解析不出条目',
        spawned: false,
      }
    }
    pending = true
  } catch (e) {
    logger(
      `⚠️ dev 库口令轮换:pending-unreadable —— 登记面读不动(${String(e?.message ?? e).slice(0, 80)})⇒ 未判定`,
    )
    return {
      ran: false,
      ok: false,
      state: 'pending-unreadable',
      why: '登记面读不动',
      spawned: false,
    }
  }

  // ② 窗口:有欠账才探测;探测本身按 probeIntervalMs 压频次(不进冷却档,只压 netstat)。
  const probeAt = Number.isFinite(Date.parse(String(tick?.probeAt ?? '').trim()))
    ? Date.parse(String(tick.probeAt))
    : NaN
  // 冷却到期那一轮**必须**优先于探测节律:否则"5 分钟前刚量过窗口"会把这一次合法重试再推后,
  // 而窗口恰恰可能就在这一轮出现(本票要治的就是"窗口靠人盯")。
  const lastAttemptAt = Number.isFinite(Date.parse(String(tick?.attemptAt ?? '').trim()))
    ? Date.parse(String(tick.attemptAt))
    : NaN
  const retryDue =
    Number.isFinite(lastAttemptAt) && now - lastAttemptAt >= DEV_DB_ROTATION_COOLDOWN_MS
  if (!retryDue && Number.isFinite(probeAt) && now - probeAt < probeIntervalMs) {
    const state = String(tick?.state ?? 'window-probe')
    logger(`ℹ️ dev 库口令轮换:未到窗口探测节律(state=${state})⇒ 本轮不派生,不记绿`)
    return {
      ran: false,
      ok: false,
      state: 'probe-throttled',
      why: '未到窗口探测节律',
      spawned: false,
    }
  }
  let livePorts = null
  try {
    if (typeof livePortsProbe === 'function') {
      const r = livePortsProbe()
      livePorts = Array.isArray(r) ? r : Array.isArray(r?.live) && r?.ok !== false ? r.live : null
    } else {
      // 判据单源:用器物自己的 liveServicePorts。它 netstat 取不到时返回 {ok:false, live:[]} ——
      // 那一档**必须**落成 null(未判定),按 live 取会把它读成"空闲"⇒ 正好是 §0.3 禁的那一型。
      const probe = liveServicePorts()
      livePorts = probe?.ok === true && Array.isArray(probe.live) ? probe.live : null
    }
  } catch {
    livePorts = null
  }
  const verdict = decideDevDbRotation({
    pending,
    livePorts,
    lastAttemptIso: tick?.attemptAt ?? null,
    nowMs: now,
  })
  if (!verdict.act) {
    // 让路/未判定/冷却中:只记探测节律,绝不写 attemptAt(那是冷却锚,让路不配占它)。
    writeTick({ probeAt: new Date(now).toISOString(), state: verdict.state, why: verdict.why })
    logger(`ℹ️ dev 库口令轮换:${verdict.state} —— ${verdict.why}(本轮未派生,不记绿)`)
    return { ran: false, ok: false, state: verdict.state, why: verdict.why, spawned: false }
  }

  // ③ 窗口空闲且有欠账 ⇒ 派生 --apply(§12g:显式 stdio + windowsHide,走 runLegChild 同一把尺)。
  writeTick({ probeAt: new Date(now).toISOString(), state: 'dispatched' })
  const run =
    typeof runner === 'function'
      ? runner
      : () => runLegChildAsync(script, ['--apply'], 5 * 60 * 1000)
  const r = await (async () => {
    try {
      return await run()
    } catch (e) {
      return {
        status: typeof e?.status === 'number' ? e.status : null,
        stdout: String(e?.stdout ?? ''),
        stderr: String(e?.stderr ?? e?.message ?? e),
      }
    }
  })()
  const rc = typeof r?.status === 'number' ? r.status : null
  const out = `${String(r?.stdout ?? '')}${String(r?.stderr ?? '')}`
  const tail = out
    .split(/\r?\n/)
    .filter((l) => l.trim() !== '')
    .slice(-3)
    .join(' | ')
    .slice(0, 300)
  if (rc === 0) {
    // 器物成功即自删标记;它没删成时本腿代删(否则下一轮会把已结清的欠账再派一次)。
    try {
      rmSync(pendingFile, { force: true })
    } catch {
      /* 删不掉就在结论里点名,不谎报结清 */
    }
    writeTick({
      attemptAt: new Date(now).toISOString(),
      state: 'applied',
      rc,
      outcome: 'rotated-by-device',
    })
    logger(`🔄 dev 库口令轮换:已派生并结清(state=applied rc=0)${tail ? ` —— ${tail}` : ''}`)
    return { ran: true, ok: true, state: 'applied', rc, tail, spawned: true }
  }
  if (rc === 2) {
    // 器物的 fail-closed(它自证窗口未到/输入取不到)⇒ 未判定,**不占冷却锚**:下轮探测到空闲即动。
    writeTick({ state: 'device-refused', rc, why: '器物判窗口未到/输入取不到(未判定,不记绿)' })
    logger(
      `⚠️ dev 库口令轮换:未判定(state=device-refused rc=2)⇒ 器物 fail-closed 拒执行,不记绿也不记红${tail ? ` —— ${tail}` : ''}`,
    )
    return { ran: true, ok: false, state: 'device-refused', rc, tail, spawned: true }
  }
  // rc=1(换票失败/已回滚)或 rc=null(超时被杀、spawn 起不来)⇒ 真失败:写冷却锚,1 小时后可重试。
  writeTick({
    attemptAt: new Date(now).toISOString(),
    state: 'failed',
    rc,
    why: '派生失败(冷却 1 小时后重试)',
  })
  logger(
    `❌ dev 库口令轮换:失败(state=failed rc=${rc ?? 'null(被杀/起不来)'})⇒ 不记绿,按 1 小时冷却重试${tail ? ` —— ${tail}` : ''}`,
  )
  return { ran: true, ok: false, state: 'failed', rc, tail, spawned: true }
}

export function sweepExposedCredentialRotation(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = EXPOSED_CRED_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'exposed-credential-rotation-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  const script = join(
    dirname(fileURLToPath(import.meta.url)),
    'rotate-exposed-upstream-credentials.mjs',
  )
  if (!existsSync(script)) {
    logger(
      'ℹ️ 暴露凭据轮换:器物不在位(scripts/rotate-exposed-upstream-credentials.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 暴露凭据轮换:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // 1 = 假轮换/换票失败,2 = 未判定;两种都不是"尺子坏了",结论整份在输出里
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.stderr ?? e?.message ?? e),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const text = String(r.out ?? r.stdout ?? '')
  const m = text
    .split(/\r?\n/)
    .map((l) => l.match(/ROTATE-RESULT\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  let state = m ? m[1] : null
  const tail = m ? String(m[2]) : ''
  // §T2 修复:轮换器在 --json 档把结论(state/counts)写进 stdout 的 JSON 行,而 ROTATE-RESULT
  // 文本行走 stderr;execFileSync 在 exit 0 时不返回 stderr ⇒ 优先解析 stdout JSON 的 state 字段。
  {
    try {
      const jsonLine = text.split('\n').filter(Boolean).pop()
      const j = jsonLine ? JSON.parse(jsonLine) : null
      if (j && typeof j.state === 'string') state = j.state
    } catch {}
  }
  const kv = (key) => {
    const mm = tail.match(new RegExp(`\\b${key}=(\\S+)`))
    return mm ? mm[1] : null
  }
  if (state === null) {
    // 未判定:轮换器没交出任何结论(取数面故障/库离线),不等于"有暴露条目"。
    // 降级为安静日志,不向机主发 WARNING(误报治理;真暴露走 fake-rotation/failed 分支)。
    logger(
      `ℹ️ 暴露凭据轮换:未取到结论(state=null)⇒ 本轮读数未判定,不等于"没有暴露条目"(§0.3);不报警,下轮重试。stderr 前 200:${String(r.err ?? '').slice(0, 200) || '(空)'}`,
    )
    return { ran: true, ok: false, state: 'no-result-line' }
  }
  const counts = `entries=${kv('entries') ?? '?'} matched=${kv('matched') ?? '?'} rotated=${kv('rotated') ?? '?'} dead=${kv('dead') ?? '?'} alive=${kv('alive') ?? '?'} absent=${kv('absent') ?? '?'} unjudged=${kv('unjudged') ?? '?'} failed=${kv('failed') ?? '?'}`
  if (state === 'clean' || state === 'preflight') {
    logger(
      `✅ 暴露凭据轮换:${state === 'clean' ? '无未结清暴露条目(零派生零写入)' : '预演档'}(${counts})`,
    )
    return { ran: true, ok: true, state }
  }
  if (state === 'rotated') {
    logger(`✅ 暴露凭据轮换:已换票并自证旧值被上游拒死(dead=${kv('dead') ?? '?'};${counts})`)
    return { ran: true, ok: true, state }
  }
  const named = text
    .split(/\r?\n/)
    .filter((l) => /点名|未判定|❌|⚠/.test(l))
    .slice(-6)
    .join('\n')
    .slice(0, 1500)
  if (state === 'fake-rotation') {
    logger(`❌ 暴露凭据轮换:假轮换(alive=${kv('alive') ?? '?'})——换了票但旧值仍被上游接受 ⇒ 已到人`)
    notify(
      '暴露凭据轮换无效(假轮换)',
      `轮换器判定:换票成功而**旧值仍被上游接受**,即暴露的那一枚凭据还活着。\n${counts}\n\n点名行:\n${named || '(器物未附点名行)'}\n\n可执行下一步:① node scripts/rotate-exposed-upstream-credentials.mjs --list 看清单与终态;② 手工跑一轮看它为何判 rotated-alive(多为该型凭据上游本就不即时失效,需按 --retire --reason 结清或补对应平台的撤销通道)。`,
      { severity: 'error', dedupKey: 'exposed-credential-rotation;fake-rotation', logger },
    )
    return { ran: true, ok: false, state, counts }
  }
  if (state === 'failed') {
    logger(`❌ 暴露凭据轮换:换票失败(failed=${kv('failed') ?? '?'})⇒ 已到人`)
    notify(
      '暴露凭据轮换失败',
      `清单里有暴露条目,但换票这一动作为否。\n${counts}\n\n点名行:\n${named || '(器物未附点名行)'}\n\n可执行下一步:node scripts/rotate-exposed-upstream-credentials.mjs(看它点名的 uid 与 errorKind;refreshOne=false 多为适配器无该平台续期通道)。`,
      { severity: 'error', dedupKey: 'exposed-credential-rotation;failed', logger },
    )
    return { ran: true, ok: false, state, counts }
  }
  logger(
    `⚠️ 暴露凭据轮换:未判定(unjudged=${kv('unjudged') ?? '?'} rot=${kv('rot')} why=${kv('why') ?? '-'})⇒ 本轮没判,不等于"没有暴露"`,
  )
  notify(
    '暴露凭据轮换未判定',
    `清单与号池对账后仍有条目取不到输入(库不在线 / 密文解不出 / 旧值无法自证 / 清单腐烂)。\n${counts}\n\n点名行:\n${named || '(器物未附点名行)'}\n\n可执行下一步:① node scripts/rotate-exposed-upstream-credentials.mjs --list;② 若清单行本身坏了,按 parseLedger 点名的行号修 scripts/data/exposed-credentials.jsonl(只住 fp,不得写回凭据原文)。`,
    // 安全域盲点:即便 undetermined(库不在线/密文解不出/清单腐烂)= 尺子自己哑了,
    // 也照 keepalive-forever/pool-isolation 同族口径保留 warning(这不等于"没有暴露"),
    // 与 §0.3 通用 log-only 例外,故不归 info 闸门。真暴露且换票失败走上方 state==='failed' 的 error。
    { severity: 'warning', dedupKey: 'exposed-credential-rotation;undetermined', logger },
  )
  return { ran: true, ok: false, state: 'undetermined', counts }
}

/**
 * 永久保活腿(2026-11-01 立)—— 把号池续期从「只活在 api 进程里」解绑出来。
 *
 * 立因:号池巡检由 apps/api 的 BullMQ worker 每 5 分钟驱动,而本机 api 是 tsx dev 进程
 * (2026-10-31 实测 `sc query` 只有 PostgreSQL16IHUI,没有 api 服务)⇒ 进程一停,登记成
 * 永久保活的那枚 Trae 号就没人续。机主已不能靠验证码重登,「没人续」不是降级而是丢号。
 * 唯一常驻的承载体就是本守护(计划任务每 2 分钟 + daemon),所以这一格挂在这里。
 *
 * 器物:`scripts/relay-account-keepalive.mjs --once`(它 spawn tsx 跑
 * apps/api/scripts/relay-account-keepalive.ts,判据一律走调度层单源,本腿零复算)。
 *
 * 三态(§0.3):ok ⇒ 静默只留日志;alert ⇒ 也只留日志(喊人由器物自己经
 * notify-deploy-failure 唯一出口完成,这里再 notify 就是同一故障两封信 §5e-3);
 * undetermined ⇒ 这是「腿自己哑了」,与「号掉线」是两个身份 ⇒ 归本守护 notify。
 * 判机器状态 ⇒ 绝不进提交链(§12e)。
 *
 * 为什么把成功间隔从 6h 降到 1h(2026-11-10 现读):minimax 的 access token 实测寿命只有
 * 约 4h(17:41 续期 ⇒ 21:41 到期),6h 节拍必然跨过到期点 ⇒ 池里那枚号每小时都有一段
 * 时间不可用,而 api 常驻已按 §18 撤下,这条腿就是唯一承载体。1h ≪ 4h 才有「永久」可言。
 * 监听成本:大多数轮次无事可做(只续候选集里的号),不动 qoder/trae 未临期的票。
 */
const KEEPALIVE_FOREVER_INTERVAL_MS = Number(
  process.env.IHUI_KEEPALIVE_FOREVER_INTERVAL_MS || 60 * 60 * 1000,
)
const KEEPALIVE_FOREVER_FAILURE_COOLDOWN_MS = 60 * 60 * 1000
/**
 * alert(号掉线)窗口:钉死 6 小时,与成功间隔**解耦**。
 * 2026-11-10 把成功间隔降到 1h 时,原实现靠「window = intervalMs」把 alert 也一起压到了
 * 1h —— 那是拿坏票每小时撞一次上游鉴权点(本仓点名的封号前兆型)。测试 T10 正是这条反向牙。
 */
const KEEPALIVE_FOREVER_ALERT_INTERVAL_MS = Number(
  process.env.IHUI_KEEPALIVE_FOREVER_ALERT_INTERVAL_MS || 6 * 60 * 60 * 1000,
)
/**
 * 「临期窗口必须跟得上节拍」的余量(2026-11-13 立)。
 *
 * 立因:器物(scripts/relay-account-keepalive.mjs)把临期窗口钉死在 90 分钟 —— 那是按
 * 1 小时**成功**节测算的。而 alert 档的派发节流是 6 小时(T10 的反向牙:防坏票每小时
 * 撞上游鉴权点)。两个数一旦相乘就出洞:token 寿命 10 小时的 codearts 号,6 小时节拍 +
 * 90 分钟窗口 ⇒ 两轮之间必然跨过到期点(实测 16:02 续期 ⇒ 次日 02:02 到期,下一轮
 * 04:02 才刷,中间约 2 小时不可调度)。
 *
 * 修法**不动节流**(派发频率与撞上游次数一字不变,只让窗口按本轮真实 window 传下去),
 * 让「该刷的号」在它自己的节拍里一定被覆盖。判据仍只有调度层一份
 * (RELAY_ACCOUNT_REFRESH_AHEAD_MS),本层只给值不复算。
 */
const KEEPALIVE_FOREVER_AHEAD_MARGIN_MS = 30 * 60 * 1000

export function sweepKeepAliveForever(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = KEEPALIVE_FOREVER_INTERVAL_MS,
    failureCooldownMs = KEEPALIVE_FOREVER_FAILURE_COOLDOWN_MS,
    alertIntervalMs = KEEPALIVE_FOREVER_ALERT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'keepalive-forever-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'relay-account-keepalive.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 永久保活:腿不在位(scripts/relay-account-keepalive.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '腿不在位' }
  }
  let last = NaN
  let lastState = ''
  try {
    const rec = JSON.parse(readFileSync(tickFile, 'utf8'))
    last = Date.parse(String(rec.attemptAt ?? '').trim())
    lastState = String(rec.state ?? '')
  } catch {
    /* 没跑过 */
  }
  // 上一轮「腿自己哑了」⇒ 只冷却一小时,不能让一次 Redis 抖动把保活停摆六小时(头注原话)。
  // 但哑的形态有两个名,原判据只认其中一个:`undetermined` 是器物自己报的未判定,
  // `no-result-line` 是结论行根本没取到 —— 2026-11-05 实测:07:13 那轮派发器 spawnSync
  // ETIMEDOUT,落笔就是 no-result-line,于是按 6 小时冷却,兜底续票空窗 4.4 小时无人管,
  // 而这段代码自己的头注写的是「失败只冷却 1 小时」。判据与名字漂移 = 注释绿灯、行为红灯。
  // alert 反向**留在 6 小时**:那是「号掉线」不是「尺子哑」,器物自己已经经唯一出口喊过人,
  // 把它也压到一小时等于拿坏票每小时撞一次上游鉴权点(本仓点名的封号前兆型)。
  const window =
    lastState === 'undetermined' || lastState === 'no-result-line'
      ? failureCooldownMs
      : lastState === 'alert'
        ? alertIntervalMs
        : intervalMs
  if (Number.isFinite(last) && now - last < window) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 永久保活:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : (ctx = {}) => {
          const aheadMs =
            Number(ctx.refreshAheadMs) > 0
              ? Number(ctx.refreshAheadMs)
              : window + KEEPALIVE_FOREVER_AHEAD_MARGIN_MS
          try {
            const out = execFileSync(process.execPath, [script, '--once', '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
              // 窗口 = 本轮真实节流窗口 + 余量(见 KEEPALIVE_FOREVER_AHEAD_MARGIN_MS 立因)
              env: { ...process.env, RELAY_ACCOUNT_REFRESH_AHEAD_MS: String(aheadMs) },
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // 1 = 业务失败,2 = 未判定:两种都不是"尺子坏了",结论整份在输出里
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.stderr ?? e?.message ?? e),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run({ windowMs: window, refreshAheadMs: window + KEEPALIVE_FOREVER_AHEAD_MARGIN_MS })
  beatRoundLock()
  const text = String(r.out ?? '')
  const line = text
    .split(/\r?\n/)
    .map((l) => l.match(/KEEPALIVE-RESULT\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  const state = line ? line[1] : null
  const tail = line ? String(line[2]) : ''
  const kv = (key) => {
    const mm = tail.match(new RegExp(`\\b${key}=(\\S+)`))
    return mm ? mm[1] : null
  }
  const counts = `registered=${kv('registered') ?? '?'} refreshed=${kv('refreshed') ?? '?'} refreshFailed=${kv('refreshFailed') ?? '?'} keepalive=${kv('keepalive') ?? '?'} heartbeat=${kv('heartbeat') ?? '?'} alerts=${kv('alerts') ?? '?'} mailed=${kv('mailed') ?? '?'}`
  try {
    writeFileSync(
      tickFile,
      JSON.stringify({ attemptAt: new Date(now).toISOString(), state: state ?? 'no-result-line' }),
      'utf8',
    )
  } catch {
    /* 台账二次写失败不遮蔽结论 */
  }
  if (state === null) {
    logger('⚠️ 永久保活:未取到结论行(KEEPALIVE-RESULT)⇒ 本轮读数未判定,不等于"号池健康"(§0.3)')
    notify(
      '永久保活腿未判定',
      `派发了 scripts/relay-account-keepalive.mjs --once 但没拿到结论行。这条腿是号池续期在 api 进程之外的唯一承载体,它哑了等于登记成永久保活的号(机主已无法验证码重登)没人续。\nstderr 前 200:${String(r.err ?? '').slice(0, 200) || '(空)'}\n\n可执行下一步:① node scripts/relay-account-keepalive.mjs --once;② node scripts/relay-account-keepalive.mjs --explain <uid> 逐闸读数。`,
      { severity: 'warning', dedupKey: 'keepalive-forever;no-result-line', logger },
    )
    return { ran: true, ok: false, state: 'no-result-line' }
  }
  if (state === 'ok') {
    logger(`✅ 永久保活:本轮已巡检(${counts})`)
    return { ran: true, ok: true, state, counts }
  }
  if (state === 'alert') {
    // 邮件由器物自己经唯一出口发过(mailed 就是它的投递计数),这里再 notify 就是双封信
    logger(`⚠️ 永久保活:有号需要人看(${counts})⇒ 邮件已由器物发出,本守护不重复投递(§5e-3)`)
    return { ran: true, ok: false, state, counts }
  }
  logger(`⚠️ 永久保活:本轮未判定(${counts})⇒ 不记绿,下轮按一小时冷却重试`)
  notify(
    '永久保活腿未判定',
    `器物交出 state=undetermined(号池巡检输入取不到 / 汇总行解析不出)。这不等于「号池健康」。\n${counts}\n\n可执行下一步:① node scripts/relay-account-keepalive.mjs --once 看完整 stderr;② 若 api 的库/Redis 都不在线,这条腿本来就只能报未判定。`,
    { severity: 'warning', dedupKey: 'keepalive-forever;undetermined', logger },
  )
  return { ran: true, ok: false, state, counts }
}

/**
 * 号池隔离性体检(2026-11-01 立;判机器状态 ⇒ 刻意不进提交链,§12e)。
 *
 * 盲区监测器:上一轮给机主本机 Trae 号做「永久保活档」时,交付面如实登记了三处
 * 「号与号之间会互相牵连」的维(设备指纹整机共用 / 同 uid 跨池双行 / 池与本机客户端互顶),
 * 当时只有一句口头结论。本尺把那三处扩成六维机读结论(D1 设备簇 / D2 共用 rt /
 * D3 同 uid 双行 / D4 rt 终点证据 / D5 出口亲和 / D6 死副本),周期量、倒退才到人的邮箱。
 *
 * 器物:`scripts/check-pool-isolation.mjs --json`(spawn tsx 跑
 * apps/api/scripts/relay-pool-isolation-audit.ts,判据一律走审计模块单源,本腿零复算)。
 *
 * 与永久保活腿的关键差别:那条腿的器物自己经 notify-deploy-failure 发信,本腿器物
 * 只输出结论、不发信 ⇒ breach / undetermined 都由本守护经 notifyGuardRed 投递,
 * 否则该喊的没人喊(§5e-3 的「双封信」反向不适用:这里根本没有工具侧那封信)。
 *
 * 三态(§0.3):ok ⇒ 静默只留日志;breach ⇒ 喊人(列明哪一维 breach + 点名明细,不回显凭据);
 * undetermined ⇒ 这是「尺子自己哑了」,与「池真不隔离」是两个身份 ⇒ 同样喊人但 severity=warning。
 * 失败只冷却 1 小时(成功才按 6 小时窗口)。判机器状态 ⇒ 绝不进提交链(§12e)。
 */
const POOL_ISOLATION_INTERVAL_MS = Number(
  process.env.IHUI_POOL_ISOLATION_INTERVAL_MS || 6 * 60 * 60 * 1000,
)
const POOL_ISOLATION_FAILURE_COOLDOWN_MS = 60 * 60 * 1000

export function sweepPoolIsolation(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = POOL_ISOLATION_INTERVAL_MS,
    failureCooldownMs = POOL_ISOLATION_FAILURE_COOLDOWN_MS,
    tickFile = join(dirname(LOG), 'pool-isolation-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-pool-isolation.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 号池隔离体检:腿不在位(scripts/check-pool-isolation.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '腿不在位' }
  }
  let last = NaN
  let lastState = ''
  try {
    const rec = JSON.parse(readFileSync(tickFile, 'utf8'))
    last = Date.parse(String(rec.attemptAt ?? '').trim())
    lastState = String(rec.state ?? '')
  } catch {
    /* 没跑过 */
  }
  // 上一轮没判出来 ⇒ 只冷却一小时,不能让一次库抖动把体检停摆六小时
  const window =
    lastState === 'undetermined' || lastState === 'no-result-line' ? failureCooldownMs : intervalMs
  if (Number.isFinite(last) && now - last < window) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 号池隔离体检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // 1 = 业务 breach,2 = 未判定:两种都不是"尺子坏了",结论整份在输出里
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.stderr ?? e?.message ?? e),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const text = String(r.out ?? '')
  const line = text
    .split(/\r?\n/)
    .map((l) => l.match(/POOL-ISOLATION\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  const state = line ? line[1] : null
  const tail = line ? String(line[2]) : ''
  const total = (() => {
    const mm = tail.match(/\btotal=(\S+)/)
    return mm ? mm[1] : '?'
  })()
  try {
    writeFileSync(
      tickFile,
      JSON.stringify({ attemptAt: new Date(now).toISOString(), state: state ?? 'no-result-line' }),
      'utf8',
    )
  } catch {
    /* 台账二次写失败不遮蔽结论 */
  }
  // 解析 --json 的明细(只在有 breach/undetermined 时需要);解析不出不阻塞结论
  let dims = []
  try {
    const jsonLine = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.startsWith('{') && l.endsWith('}'))
    if (jsonLine) dims = JSON.parse(jsonLine).dims ?? []
  } catch {
    /* 解析不出明细不阻塞 */
  }
  const breached = dims.filter((d) => d && d.state === 'breach')
  const detailText = breached.length
    ? breached
        .map((d) => `  • ${d.key}(${d.count}): ${d.detail.join('; ') || '(无点名)'} ⇒ ${d.fix}`)
        .join('\n')
    : ''

  if (state === null) {
    logger('⚠️ 号池隔离体检:未取到结论行(POOL-ISOLATION)⇒ 本轮读数未判定,不等于"号池健康"(§0.3)')
    notify(
      '号池隔离体检未判定',
      `派发了 scripts/check-pool-isolation.mjs --json 但没拿到结论行。这条尺是机主本机 Trae 号永久保活档的交付收口件,它哑了等于"号与号互相牵连"没人量。\nstderr 前 240:${String(r.err ?? '').slice(0, 240) || '(空)'}\n\n可执行下一步:① node scripts/check-pool-isolation.mjs --json;② 若 api 的库不在线,这条尺本来就只能报未判定。`,
      { severity: 'warning', dedupKey: 'pool-isolation;no-result-line', logger },
    )
    return { ran: true, ok: false, state: 'no-result-line' }
  }
  if (state === 'ok') {
    logger(`✅ 号池隔离体检:本轮 ok(total=${total})`)
    return { ran: true, ok: true, state, total }
  }
  if (state === 'breach') {
    logger(`⚠️ 号池隔离体检:有维 breach(total=${total})⇒ 喊人`)
    notify(
      '号池隔离体检 breach',
      `号池隔离性体检尺本轮判出 breach(total=${total}):\n${detailText}\n\n注:D1 设备簇为 info(设备身份本机一份、不可整改、已上防护),不计入 breach;其余维见点名。\n可执行下一步:① node scripts/check-pool-isolation.mjs --json 看全量;② 按各维 fix 处置。`,
      { severity: 'warning', dedupKey: 'pool-isolation;breach', logger },
    )
    return { ran: true, ok: false, state, total, breached: breached.map((d) => d.key) }
  }
  logger(`⚠️ 号池隔离体检:本轮未判定(total=${total})⇒ 不记绿,下轮按一小时冷却重试`)
  notify(
    '号池隔离体检未判定',
    `器物交出 state=undetermined(号池巡检输入取不到 / 汇总行解析不出)。这不等于「号池健康」。\ntotal=${total}\n\n可执行下一步:① node scripts/check-pool-isolation.mjs --json 看完整 stderr;② 若 api 的库不在线,这条尺本来就只能报未判定。`,
    { severity: 'warning', dedupKey: 'pool-isolation;undetermined', logger },
  )
  return { ran: true, ok: false, state, total }
}

/**
 * ref 位移丢提交守夜人派发(2026-11-18)。
 *
 * 为什么必须接进本轮节拍:Windows 计划任务在 2026-11-18 02:30 被实测删除(create→run→query 之后
 * task 不再存在),而它曾是这条判据的**唯一挂点** —— 这正是 §5b「关键自愈层不得挂在会自己消失的
 * 计划任务上」那一条。判据/账本/保全全部住在 `scripts/check-ref-move-loss.mjs` 自身,本层只派发,
 * 零复算(§0.6 单一真相源)。
 *
 * 失效方向:派发失败只报 warn 不阻断本轮(下一轮重试);节流 5 分钟,与计划任务同档。
 */
export function sweepRefMoveLoss(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = REF_MOVE_WATCH_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'ref-move-watch-last.json'),
    logger = log,
    spawner = spawn,
  } = opts
  try {
    const last = Number(JSON.parse(readFileSync(tickFile, 'utf8')).ts) || 0
    if (now - last < intervalMs) return { ran: false, why: 'throttled' }
  } catch {
    /* 无 tick 文件 ⇒ 首跑 */
  }
  try {
    const child = spawner(
      process.execPath,
      [join(WORKTREE, 'scripts', 'check-ref-move-loss.mjs')],
      { cwd: WORKTREE, stdio: 'ignore', windowsHide: true, detached: true, env: process.env },
    )
    child.unref?.()
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ ts: now }), 'utf8')
    return { ran: true }
  } catch (e) {
    logger(`⚠️ ref 位移守夜人派发失败:${e?.message || e}(下一轮重试)`)
    return { ran: false, why: 'spawn-failed' }
  }
}

/**
 * IP 归属可信度巡检轮(第 78 项,2026-11-21)。
 *
 * 立因:尺子 `scripts/check-ip-attribution-trust.mjs` 头注自述"调度面 = git-guardian 巡检轮",
 * 而守护器里零引用 —— 门 `check-guardian-dispatch-claims` 现读把它逐点名(
 * `❌ … 头注声称走 git-guardian 周期派发,但 scripts/git-guardian.mjs 代码面零引用`)。
 * 这一格瞎掉的后果不是"少一条读数":它判的是"admin 网络分段 / IP 信誉封禁 / 限流键会不会
 * 退化成『填 127.0.0.1 即以内网身份通行』",靠的就是"没人往信任表里加公网地址"这个巧合。
 * 没人按节拍看 ⇒ 巧合消失的那一刻没人知道。
 *
 * 只判不修(与本守护其余巡检轮同一取向):函数体内唯一写盘目标 = 节流戳。
 * 三态绝不并桶(§0.3):ok 一行读数;breach 逐档点名与出路(§5e-2:出路是 agent 当场能做的
 * 「先改 cf-connecting-ip 口径再保留本表项」⇒ 不寄信,出声在日志与节流戳两处);
 * unjudged(.env 取不到)记未判定,不记绿 —— 下一轮照旧重判。
 */
const IP_TRUST_INTERVAL_MS = Number(process.env.IHUI_IP_TRUST_INTERVAL_MS || 30 * 60 * 1000)

export async function sweepIpAttributionTrust(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = IP_TRUST_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'ip-attribution-dispatch-last.json'),
    logger = log,
    runner = null,
    scriptFile = null,
  } = opts
  const script =
    scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'check-ip-attribution-trust.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ IP 归属:尺子不在位(scripts/check-ip-attribution-trust.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let tick = null
  try {
    tick = JSON.parse(readFileSync(tickFile, 'utf8'))
  } catch {
    /* 没跑过 */
  }
  const lastAt = tick ? Date.parse(String(tick.attemptAt ?? '').trim()) : NaN
  if (Number.isFinite(lastAt) && now - lastAt < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ IP 归属:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧重判`)
  }
  const raw =
    typeof runner === 'function' ? runner() : await runLegChild(script, ['--json'], 5 * 60 * 1000)
  beatRoundLock()
  const r = typeof raw === 'string' ? { status: 0, stdout: raw, stderr: '' } : raw
  const stdout = String(r?.stdout ?? '')
  let verdict = null
  try {
    verdict = JSON.parse(stdout.trim().split(/\r?\n/).filter(Boolean).pop() ?? '')
  } catch {
    verdict = null
  }
  const state = String(verdict?.state ?? '')
  if (state === 'ok') {
    logger(`🧭 IP 归属:ok —— ${String(verdict.reason ?? '').slice(0, 140)}`)
    return { ran: true, state: 'ok' }
  }
  if (state === 'breach') {
    logger(`🚨 IP 归属:breach —— ${String(verdict.reason ?? '').slice(0, 200)}`)
    if (verdict.fix) logger(`   出路: ${String(verdict.fix).slice(0, 200)}`)
    return { ran: true, state: 'breach' }
  }
  // 取不到结论 ⇒ 未判定(§0.3):不记绿、不冒红,逐条点名取不到的形态
  logger(
    `⚠️ IP 归属:未判定(${state === 'unjudged' ? String(verdict?.reason ?? '').slice(0, 140) : `结论取不到(exit=${r?.status ?? '?'};stdout 末尾=${stdout.trim().slice(-60) || '(空)'})`})`,
  )
  return { ran: true, state: 'unjudged' }
}

/**
 * user_feedback 单源入口派发器(第 79 项,2026-11-21)。
 *
 * 立因:`scripts/user-feedback-intake.mjs` 的头注自述"全仓零调用点 —— 没有 guardian 派发、
 * 没有 npm script、没有 CI 步骤(§0.9「造好没装车 = 没有」)",而它是 user_feedback 源的
 * **单源入口**(身份/映射/去重全部 import monitor-signal-intake 与 incident-cluster,不另造判据)。
 * 门 `check-guardian-dispatch-claims` 把它列为"诚实说明"(不判红)—— 诚实写在纸面,但那一源
 * 事实上永远进不了账:本地导出件再新也没人读。
 *
 * 三态只认器物自己的结论行(§0.3):`USER-FEEDBACK-INTAKE judged=0 undetermined=1`
 * (导出件缺失/陈旧/契约坏)⇒ `ok=false` 且逐行 warn,不记绿;`signals=0` 属已判定,记绿。
 * 器物缺席 ⇒ `ran=false` 不写戳;节流 30 分钟(`IHUI_USER_FEEDBACK_INTAKE_INTERVAL_MS` 可调),
 * 关断开关 `IHUI_GUARDIAN_DISABLE_USER_FEEDBACK_INTAKE=1`。
 */
const USER_FEEDBACK_INTERVAL_MS = Number(
  process.env.IHUI_USER_FEEDBACK_INTAKE_INTERVAL_MS || 30 * 60 * 1000,
)

export function dispatchUserFeedbackIntake(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = USER_FEEDBACK_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'user-feedback-intake-dispatch-last.json'),
    logger = log,
    runner = null,
    exists = existsSync,
    scriptFile = null,
  } = opts
  if (String(process.env.IHUI_GUARDIAN_DISABLE_USER_FEEDBACK_INTAKE || '') === '1')
    return { ran: false, why: 'kill-switch(IHUI_GUARDIAN_DISABLE_USER_FEEDBACK_INTAKE=1)' }
  const script = scriptFile ?? join(WORKTREE, 'scripts', 'user-feedback-intake.mjs')
  if (!exists(script)) {
    logger('ℹ️ user_feedback 入库:器物不在位(scripts/user-feedback-intake.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物缺席' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 ⇒ 首跑 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  // 2026-12-09:本源已于 2026-11-04 退役(scripts/export-user-feedback.mjs 头注:自动派发移除、
  // auto-triage-config.json 里的 userFeedback.jsonl 同时摘除),但守护仍在每 30 分钟派发 ⇒
  // 器物恒返回「导出件路径为空 ⇒ undetermined」,日志每轮一条 ⚠️ 未判定,纯噪音。
  // 派发面按退役状态收口:导出件路径没配 就是「源未接线」,明确写一行跳过,不再派子进程。
  // 只在真实派发(无注入 runner)时读配置:镜像测试注入 runner,必须能照原口径验三态。
  if (typeof runner !== 'function') {
    try {
      const cfgPath = join(WORKTREE, 'scripts', 'data', 'auto-triage-config.json')
      const jf = String(JSON.parse(readFileSync(cfgPath, 'utf8'))?.userFeedback?.jsonl ?? '').trim()
      if (!jf) {
        logger(
          'ℹ️ user_feedback 入库:本源已退役(auto-triage-config 未配 userFeedback.jsonl,生产者 2026-11-04 下线)⇒ 本轮不派发,不记为未判定',
        )
        return { ran: false, why: '源已退役' }
      }
    } catch {
      /* 配置读不到就照旧派发:不因读不到配置而假装源已退役 */
    }
  }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ user_feedback 入库:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply', '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return { ok: false, out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`, err: String(e?.message ?? e) }
          }
        }
  const r = run()
  const out = String(r?.out ?? '')
  const rows = out.split(/\r?\n/)
  const resultLine = rows.map((l) => l.match(/USER-FEEDBACK-INTAKE(?:[^\r\n]*)/) ?? null).find(Boolean)
  if (!resultLine) {
    logger(`⚠️ user_feedback 入库:无结论行(${String(r?.err ?? out).slice(0, 120) || '静默'})⇒ 未判定,不记绿`)
    return { ran: true, ok: false }
  }
  const line = String(resultLine[0])
  const undetermined = /judged=0|undetermined=[1-9]/.test(line)
  if (undetermined) logger(`⚠️ user_feedback 入库:未判定 —— ${line.slice(0, 160)}(导出件缺失/陈旧或契约坏,不记绿)`)
  else logger(`🧾 user_feedback 入库:${line.slice(0, 160)}`)
  return { ran: true, ok: !undetermined }
}


/**
 * 本机 dev 库口令轮换窗口巡检(第 81 项,2026-11-21)。
 *
 * 立因:尺子 `scripts/check-dev-db-rotation-window.mjs` 头注自述"默认只报 would-run,绝不 spawn"、
 * "挂进 guardian 巡检轮的前提就是它不能把一次 commit/push 拖成几十秒的停服务窗口",但守护器里
 * 零引用 —— 门 `check-guardian-dispatch-claims` 把它列为"诚实说明"(不判红):话是诚实的,
 * 代价是"距上次轮换超期"这一维**永远没人看**(现读 `state=undetermined`:轮换留痕不在位 ⇒
 * 本机 dev 库从未成功轮换过,而这条事实此前没有任何读数面)。
 *
 * 只判不换(与尺子同一条取向):本函数体内唯一写盘目标 = 节流戳,**绝不** `--trigger`。
 * 三态不并桶(§0.3):ok/deferred/skip 记已判;due 逐行点名并给出可执行下一步(§5e-2:
 * 该动作是 `node scripts/rotate-local-dev-db-password.mjs --apply`,不替机器决定窗口);
 * undetermined(留痕不可判 / 端口探测未判定)记未判定,不记绿。
 */
const DEV_DB_ROTATION_INTERVAL_MS = Number(
  process.env.IHUI_DEV_DB_ROTATION_INTERVAL_MS || 6 * 60 * 60 * 1000,
)

export async function sweepDevDbRotationWindow(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DEV_DB_ROTATION_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'dev-db-rotation-window-dispatch-last.json'),
    logger = log,
    runner = null,
    scriptFile = null,
  } = opts
  const script =
    scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'check-dev-db-rotation-window.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ dev 库轮换窗口:尺子不在位(scripts/check-dev-db-rotation-window.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let tick = null
  try {
    tick = JSON.parse(readFileSync(tickFile, 'utf8'))
  } catch {
    /* 没跑过 */
  }
  const lastAt = tick ? Date.parse(String(tick.attemptAt ?? '').trim()) : NaN
  if (Number.isFinite(lastAt) && now - lastAt < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ dev 库轮换窗口:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧重判`)
  }
  const raw =
    typeof runner === 'function' ? runner() : await runLegChild(script, [], 5 * 60 * 1000)
  beatRoundLock()
  const r = typeof raw === 'string' ? { status: 0, stdout: raw, stderr: '' } : raw
  const stdout = String(r?.stdout ?? '')
  const m = stdout.match(/\[dev-db-rotation-window\] state=(\w+) —— ([^\r\n]*)/)
  if (!m) {
    logger(`⚠️ dev 库轮换窗口:无结论行(exit=${r?.status ?? '?'};stdout 末尾=${stdout.trim().slice(-80) || '(空)'})⇒ 未判定,不记绿`)
    return { ran: true, state: 'unjudged' }
  }
  const state = m[1]
  if (state === 'due') {
    logger(`⚠️ dev 库轮换窗口:due —— ${String(m[2]).slice(0, 160)}`)
    logger('   出路: node scripts/rotate-local-dev-db-password.mjs --apply(仅在 8801/8802/8803 全空时执行;本巡检不代做)')
    return { ran: true, state: 'due' }
  }
  if (state === 'undetermined') {
    logger(`⚠️ dev 库轮换窗口:未判定 —— ${String(m[2]).slice(0, 160)}(不记绿:取不到输入 ≠ 没超期)`)
    return { ran: true, state: 'undetermined' }
  }
  logger(`🧭 dev 库轮换窗口:${state} —— ${String(m[2]).slice(0, 140)}`)
  return { ran: true, state }
}

/**
 * 监控三源入库派发器(第 58 项 / 第 77 项,2026-11-21)。
 *
 * 立因:契约 `monitor-signal-intake.mjs` 头注写明"由 git-guardian.mjs 的 dispatchMonitorSignalIntake
 * 周期派发(--apply --json,30 分钟节流)",全仓零实现 —— 器物在、契约在、调度面一条不存在。
 * 现读证据:`.ihui-agent/state/incident-signals.jsonl` 37 行全部 `source=deploy_outcome`,
 * 三源(api_logs / grafana_alert / user_feedback)一条都没进过账;感知腿"名义四源、实际一源"
 * (§0.9「造好没装车 = 没有」)。契约测试 `scripts/tests/monitor-signal-intake-dispatch.test.mjs`
 * 逐条钉住下面每一行的形状,本函数照它实现,不另立判据。
 *
 * 三态只认器物自己的结论行(§0.3):无 `MONITOR-INTAKE` 结论行 ⇒ `ok=false`(未判定,不记绿)。
 * 器物默认 dry-run ⇒ 调度面必须显式 `--apply`,否则永远零信号(测试①钉的就是这一条)。
 * 节流 30 分钟、`IHUI_MONITOR_INTAKE_INTERVAL_MS` 可调、`IHUI_GUARDIAN_DISABLE_MONITOR_INTAKE=1` 可关;
 * 器物缺席 ⇒ `ran=false`(不写戳,不把"没跑"记成"跑过")。
 */
export function dispatchMonitorSignalIntake(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = Number(process.env.IHUI_MONITOR_INTAKE_INTERVAL_MS) || 30 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'monitor-signal-intake-dispatch-last.json'),
    logger = log,
    runner = null,
    exists = existsSync,
  } = opts
  if (String(process.env.IHUI_GUARDIAN_DISABLE_MONITOR_INTAKE || '') === '1')
    return { ran: false, why: 'kill-switch(IHUI_GUARDIAN_DISABLE_MONITOR_INTAKE=1)' }
  const script = join(WORKTREE, 'scripts', 'monitor-signal-intake.mjs')
  if (!exists(script)) {
    logger('ℹ️ 监控入库:器物不在位(scripts/monitor-signal-intake.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物缺席' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 ⇒ 首跑 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 监控入库:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply', '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return { ok: false, out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`, err: String(e?.message ?? e) }
          }
        }
  const r = run()
  const out = String(r?.out ?? '')
  const rows = out.split(/\r?\n/)
  const resultLine = rows.map((l) => l.match(/MONITOR-INTAKE(?:[^\r\n]*)/) ?? null).find(Boolean)
  const tail = rows.filter((l) => /未判定|MONITOR-INTAKE|❌|拒绝/.test(l)).slice(-2).join(' / ')
  if (!resultLine) logger(`⚠️ 监控入库:无结论行(${String(r?.err ?? out).slice(0, 120) || '静默'})⇒ 未判定,不记绿`)
  else logger(`🧾 监控入库:${String(resultLine[0]).slice(0, 160)}`)
  if (tail && !resultLine) logger(`   ${tail.slice(0, 160)}`)
  return { ran: true, ok: !!r?.ok }
}

/**
 * lost-commit tag 体量闸派发层(2026-11-25,与 sweepStaleClosedRows 同型):
 * 24 小时节流(tag 增长是低频事件,不需要 5 分钟粒度);器物不在位 ⇒ 明报跳过、不记为已探测(§0.3);
 * 三态读数只认器物自己的 SWEEP-RESULT 结论行。
 *
 * 背景:check-commit-loss-guard.mjs 的 autoBackupDanglingCommits 对「窗内新出现且未备份」的悬空
 * commit 逐枚打 lost-commit/auto-<sha7>,无留存期、无上限 ⇒ 实测栈到 26,043 枚,把 .git size-pack
 * 顶到 2.73GiB,而 pre-push 的 pack 门对存量判 blocking ⇒ 所有分支推送永久红(violation: AGENTS §0.2)。
 * 2026-11-25 已人工清空存量(26589→53 refs);本层是防反弹的常驻闸。
 */
export function pruneLostCommitTags(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 24 * 60 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'lost-commit-prune-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'prune-lost-commit-tags.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ lost-commit 体量闸:器物不在位(scripts/prune-lost-commit-tags.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ lost-commit 体量闸:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 30 * 60 * 1000,
              maxBuffer: 1 << 23,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return { ok: false, out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`, err: String(e?.message ?? e) }
          }
        }
  const r = run()
  beatRoundLock()
  const rows = String(r.out ?? '').split(/\r?\n/)
  const resultLine = rows
    .map((l) => l.match(/SWEEP-RESULT\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  const state = resultLine ? resultLine[1] : null
  let reading = null
  if (state === 'clean') reading = 'lost-commit 0 枚(账面干净,读数来自器物)'
  else if (state === 'pruned')
    reading = `已删 ${kv('dropped') ?? '?'} 枚(存量 ${kv('stale') ?? '?'},保留 ${kv('kept') ?? '?'},bundle ${kv('bundled') ?? '?'})`
  else if (state === 'preflight') reading = `预演档(不应出现在 --apply 派发里):存量 ${kv('stale') ?? '?'}`
  logger(
    reading !== null
      ? `${state === 'clean' || state === 'pruned' ? '✅' : '⚠️'} lost-commit 体量闸轮:${reading}`
      : `⚠️ lost-commit 体量闸:未判定(无 SWEEP-RESULT 结论行;runner ok=${!!r?.ok})⇒ 本轮没判,不等于"账面干净"`,
  )
  return { ran: true, ok: !!r?.ok, state }
}

/**
 * 对象库体积护栏派发层(2026-11-25,与 pruneLostCommitTags 同型):
 * 6 小时节流(体积增长是低频事件,不需要 5 分钟粒度);器物不在位 ⇒ 明报跳过、不记为已探测(§0.3);
 * 三态读数只认器物自己的 SWEEP-RESULT 结论行。
 *
 * 背景(2026-11-25 实测):仓库重做(11-22 历史压平)后 .git size-pack 仍是 1.73GiB,而真正可达
 * 内容只有 201MiB —— 4 条 origin/dependabot 远端副本(各 1.60GB)、45 枚 desktop-v* 发布 tag
 * (各回溯 1,556MB)、6 条 archive/checkpoint/ihui-backup 快照 tag(各 1.2~1.4GB)全部指向重建前
 * 旧历史;另 2 个 pack 带 `fetch-pack 25040/47660 on 服务器` 的中断残留 .keep,让 git repack
 * 永久跳过它们(所以前一轮 repack 跑了 1247 秒也没清掉 684.8MB 旧包)。
 * 器物判据的关键一维:非主线可达 ∧ **tip 早于基线最老提交(重建点)** 才算旧历史;只按 merge-base
 * 判会把 feat/*、ios-nightly 这类重建后的并行活跃线误判成孤 ref(干跑实测 8 条全中此坑)。
 */
export function pruneRepoBloat(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 6 * 60 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'repo-bloat-prune-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'prune-repo-bloat.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 对象库体积护栏:器物不在位(scripts/prune-repo-bloat.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 对象库体积护栏:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 60 * 60 * 1000,
              maxBuffer: 1 << 24,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return { ok: false, out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`, err: String(e?.message ?? e) }
          }
        }
  const r = run()
  beatRoundLock()
  const rows = String(r.out ?? '').split(/\r?\n/)
  const resultLine = rows
    .map((l) => l.match(/SWEEP-RESULT\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  const state = resultLine ? resultLine[1] : null
  let reading = null
  if (state === 'clean') reading = `size-pack ${kv('sizeMb') ?? '?'}MB 在预算内(读数来自器物)`
  else if (state === 'pruned')
    reading = `已回收 ⇒ 现 ${kv('sizeMb') ?? '?'}MB(扫到非主线 ref ${kv('orphans') ?? '?'} 条,删 ${kv('dropped') ?? '?'} 枚,bundle ${kv('bundled') ?? '?'})`
  else if (state === 'over-budget') reading = `⚠️ 超预算但无旧历史孤 ref ⇒ 主线真内容偏大,需人裁(未自动删)`
  else if (state === 'preflight') reading = `预演档(不应出现在 --apply 派发里):size-pack ${kv('sizeMb') ?? '?'}MB`
  else if (state === 'undetermined' || state === 'refused') reading = `器物判「未判定/拒绝」⇒ 本轮没判,不等于账面干净`
  logger(
    reading !== null
      ? `${state === 'clean' || state === 'pruned' ? '✅' : '⚠️'} 对象库体积护栏轮:${reading}`
      : `⚠️ 对象库体积护栏:未判定(无 SWEEP-RESULT 结论行;runner ok=${!!r?.ok})⇒ 本轮没判,不等于"账面干净"`,
  )
  return { ran: true, ok: !!r?.ok, state }
}

export function sweepStaleClosedRows(opts = {}) {
  const {
    now = Date.now(),
    // 2026-10-23:30min → 5min(理由见本函数头注)。无滞留那一档零落地,不会刷爆共享仓。
    intervalMs = 5 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'plan-closed-sweep-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'strip-stale-closed-rows.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 完成即删清扫:器物不在位(scripts/strip-stale-closed-rows.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '清扫器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 完成即删清扫:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            // exit 1 = 只读预演语义"有滞留但未落地"或落地被拒;都按"记一笔、下轮再试"处理
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  beatRoundLock()
  const rows = String(r.out ?? '').split(/\r?\n/)
  // 三态读数**只认清扫器自己打的机读结论行**(SWEEP-RESULT state=…),不靠中文文案猜:
  //  "摘了 N 条" / "无滞留" / "有滞留但全部被判『仍保护』而一条未摘" 必须长得不一样 ——
  //  把第三种显示成"无需清扫"就是把"没做"写成"做过"(§0.3/§0.10 同一条禁令)。
  const resultLine = rows
    .map((l) => l.match(/SWEEP-RESULT\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  const keep = rows.filter((l) =>
    /滞留|清扫完成|未判定|拒绝|守恒|跳过|仍保护|SWEEP-RESULT|❌/.test(l),
  )
  const line = keep
    .filter((l) => !/SWEEP-RESULT/.test(l))
    .slice(-2)
    .join(' / ')
  const state = resultLine ? resultLine[1] : null
  let reading = null
  if (state === 'clean') reading = `无跨枚滞留(账面已勾 0 条,读数来自清扫器)`
  else if (state === 'stripped')
    reading = `摘除 ${kv('stripped') ?? '?'} 条(滞留 ${kv('stale') ?? '?'},另跳过 ${kv('held') ?? '?'} 条仍保护者交人工)`
  else if (state === 'all-held')
    reading =
      `有滞留 ${kv('stale') ?? '?'} 条,但**全部**被守门 71 判为「仍保护」⇒ 本轮一条未摘,交人工处置` +
      `(摘了会被按未勾形态还原;这一档不等于"账面干净")`
  else if (state === 'undetermined')
    reading = `未判定(${kv('why') ?? '尺子取不到'})⇒ 本轮没判,不等于"账面干净"`
  else if (state === 'refused')
    reading = `整批不落(refused:${kv('why') ?? '守恒/归因不过'})—— 滞留仍在,交人工`
  else if (state === 'preflight')
    reading = `预演档(不应出现在 --apply 派发里):滞留 ${kv('stale') ?? '?'}`
  logger(
    reading !== null
      ? `${state === 'clean' || state === 'stripped' ? '✅' : '⚠️'} 完成即删清扫轮:${reading}${line ? ` ｜ ${line.slice(0, 160)}` : ''}`
      : `${r.ok ? '✅' : '⚠️'} 完成即删清扫轮:${line || r.err || '未取到清扫器结论行(SWEEP-RESULT)⇒ 本轮读数未判定,不等于"账面干净"'}`,
  )
  return { ran: true, ok: r.ok, state: state ?? 'no-result-line', summary: line, reading }
}

// dev api 活体体检派发层(2026-11-18 立,与 sweepStaleClosedRows / sweepStaleClaimMarks 同型)。
//
// 为什么必须挂常驻面:本机实测 api(`apps/api`,8802)跑满约 3 小时后 `/api/auth/me` 从毫秒级
// 退化成 **20s 超时**,而 `/health` 仍 200 —— 只看端口/健康面测不出。后果一路放大到前端:
// refresh 走瞬时失败 ⇒ 冷启动停在"已登录无 token"混合态 ⇒ 模型选择器退回硬编码兜底。
// 判据(连续 N 次超阈 / 24h 重启配额 / 目标进程必须自证是本仓 dev api)全在器物里,
// 本层只负责**节流 + 派发 + 读结论行**,零复算(§0.6 单一真相源)。
export function sweepApiLiveness(opts = {}) {
  const {
    now = Date.now(),
    // 5 分钟:与完成即删清扫同档 —— 器物只读一轮 HTTP 探活,无滞留不落盘,不会刷爆共享仓
    intervalMs = 5 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'api-liveness-dispatch-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-api-liveness.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ api 活体体检:器物不在位(scripts/check-api-liveness.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '体检器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ api 活体体检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 5 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            // rc=2 = 器物显式"未判定"(端口未监听/拿不到进程):不是红,是没判 —— 原样带回给它自己说明
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  const rows = String(r.out ?? '').split(/\r?\n/)
  // 只认器物自己打的机读结论行,不靠中文文案猜(§0.3:没判 ≠ 判过)
  const resultLine = rows
    .map((l) => l.match(/API-LIVENESS\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find((m) => m !== null)
  const state = resultLine ? resultLine[1] : null
  const kv = (key) => {
    const m = resultLine?.[2]?.match(new RegExp(`${key}=([^\\s]+)`)) ?? null
    return m ? m[1] : null
  }
  const line = resultLine ? resultLine[0].trim() : ''
  let reading = null
  if (state === 'ok') {
    reading = `业务面回 ${kv('ms') ?? '?'}ms(秒回)`
  } else if (state === 'restarted') {
    reading = `退化后本轮已重启并复测就绪(重启前 ${kv('ms') ?? '?'}ms,24h 内第 ${kv('restarts24h') ?? '?'} 次)`
  } else if (state === 'degraded') {
    reading = `慢响应 ${kv('ms') ?? '?'}ms(连续 ${kv('consecutive') ?? '?'} 次)⇒ 未达重启条件或配额已满,下轮再看`
  } else if (state === 'refused') {
    reading = `拒绝重启:目标进程未自证是本仓 dev api(不动别人的进程)`
  } else if (state === 'undetermined') {
    reading = `未判定(${kv('why') ?? '端口/进程读不到'})⇒ 本轮没判,不等于"服务健康"`
  }
  logger(
    reading !== null
      ? `${state === 'ok' || state === 'restarted' ? '✅' : '⚠️'} api 活体体检:${reading}${line ? ` ｜ ${line.slice(0, 140)}` : ''}`
      : `${r.ok ? '✅' : '⚠️'} api 活体体检:${line || r.err || '未取到结论行(API-LIVENESS)⇒ 本轮读数未判定,不等于"服务健康"'}`,
  )
  return { ran: true, ok: r.ok, state: state ?? 'no-result-line', summary: line, reading }
}

// tmp 体积只读哨兵派发腿(2026-11-20 立,与 sweepApiLiveness 同型)。
// `.ihui-agent/tmp/` 是 gitignored 运行时落盘面,提交链 stagedTriggers 结构上永远扫不到,
// 只能由常驻 tick 的周期腿每轮枚举。判据(三读数 + 两档阈值点名)全在器物
// `scripts/check-tmp-bloat.mjs`,本层只负责节流 + 派发 + 读结论行,零复算(§0.6)。
// 阈值:单枚 >50MB = alarm / >20MB = watch;本腿只读不清理,越阈只读数点名。
export function auditTmpBloat(opts = {}) {
  const {
    now = Date.now(),
    // 5 分钟:与 api 活体体检同档 —— 器物只读一轮目录枚举,无落地不刷仓。
    intervalMs = 5 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'tmp-bloat-dispatch-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-tmp-bloat.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ tmp 体积哨兵:器物不在位(scripts/check-tmp-bloat.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '哨兵不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ tmp 体积哨兵:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 5 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, code: 0, out: String(out ?? '') }
          } catch (e) {
            // rc=1 = 已判定越阈(watch/alarm);rc=2 = 未判定;都按"记一笔、下轮再看"带回
            return {
              ok: false,
              code: typeof e?.status === 'number' ? e.status : 1,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  const rows = String(r.out ?? '').split(/\r?\n/)
  // 第 92 项:结论行尾部多了一维 `kept=`(登记保留件)。旧正则把 `state=` 钉死在 `over20=` 后面,
  // 多一维就**整行匹配不上** ⇒ 派发腿永远读到"未取到结论行",而器物那边明明已判定 ——
  // 这是"契约加了字段、消费者没跟上"的老型。这里把 kept 设为可选捕获,state 取最后一维。
  const resultLine = rows
    .map((l) => l.match(/TMP-BLOAT\s+files=(\d+)\s+total=([\d.]+)\s+MB\s+max=([\d.]+)\s+MB\s+over50=(\d+)\s+over20=(\d+)(?:\s+kept=(\d+))?\s+state=([A-Za-z]+)/) ?? null)
    .find(Boolean)
  const state = resultLine ? resultLine[7] : null
  const kv = (i) => (resultLine ? resultLine[i] : null)
  const line = resultLine ? resultLine[0].trim() : ''
  const keptN = kv(6) === null ? null : Number(kv(6))
  let reading = null
  if (state === 'ok') {
    reading = `tmp ${kv(1)} 枚 / ${kv(2)}MB,最大 ${kv(3)}MB,无越阈单枚${keptN ? `(登记保留 ${keptN} 枚,已点名)` : ''}`
  } else if (state === 'watch') {
    reading = `${kv(5)} 枚 >20MB(watch 档,未达 50MB alarm 线);最大 ${kv(3)}MB${keptN ? `;另登记保留 ${keptN} 枚` : ''}`
  } else if (state === 'alarm') {
    reading = `🚨 ${kv(4)} 枚 >50MB 失控单枚;另 ${kv(5)} 枚 >20MB${keptN ? `(登记保留 ${keptN} 枚不计入)` : ''}`
  } else if (state === 'undetermined') {
    reading = `未判定(尺子取不到 tmp 目录或枚列举)⇒ 本轮没判,不等于"盘面干净"`
  }
  logger(
    reading !== null
      ? `${state === 'ok' ? '✅' : '⚠️'} tmp 体积哨兵:${reading}${line ? ` ｜ ${line.slice(0, 160)}` : ''}`
      : `${r.ok ? '✅' : '⚠️'} tmp 体积哨兵:${line || r.err || '未取到结论行(TMP-BLOAT)⇒ 本轮读数未判定,不等于"盘面干净"'}`,
  )
  return { ran: true, ok: r.ok, state: state ?? 'no-result-line', summary: line, reading }
}

// tmp 长期累积清扫器派发腿(2026-11-25 立,机主令"彻底根治 不允许再出现膨胀了")。
// 上面那条腿只喊不处置:实测 tmp 冲到 7.3GB 时,其中几百个一次性探查/截图/测试目录
// (mp-auto / shot-* / *.pre-merge.bak / index-snapshot-* …)从 8 月一路堆到 11 月,
// 哨兵天天喊、喊完没人动 —— 缺的正是"判据与处置之间那一层"。器物
// scripts/prune-tmp-scratch.mjs 按两档判据(超龄 14 天 / 命名族 3 天)把条目**移**到仓外
// <仓库根>/../DevEnv/ihui-scratch-archive(每批带 MANIFEST.txt,可凭清单原样搬回,不销毁内容),
// tmp-bloat-keep 台账命中(含指向目录内某件的 rel)一律不动。本层只节流 + 派发 --apply + 读结论行,零复算。
// 6 小时:迁移含写盘与跨目录 rename,比只读枚举重得多,不值得 5 分钟一趟。
export function pruneTmpScratch(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 6 * 60 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'tmp-scratch-prune-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'prune-tmp-scratch.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ tmp 累积清扫:器物不在位(scripts/prune-tmp-scratch.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '清扫器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ tmp 累积清扫:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              // 迁移是逐项 rename/copy,单批上限 400 项;给足 30 分钟再判超时
              timeout: 30 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, code: 0, out: String(out ?? '') }
          } catch (e) {
            // rc=1 = 有候选但只是 dry-run 的读数(本腿不会出现);rc=2 = 未判定或部分迁移失败;
            // 都按"记一笔、下轮再看"带回,不在这里判绿。
            return {
              ok: false,
              code: typeof e?.status === 'number' ? e.status : 1,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  const rows = String(r.out ?? '').split(/\r?\n/)
  // archive= 在行尾取到行末(路径含空格时不截断);其余各维定长数字,与器件结论行逐字对齐
  const resultLine = rows
    .map((l) => l.match(/SCRATCH-PRUNE\s+state=([A-Za-z]+)\s+ageDays=(\d+)\s+familyDays=(\d+)\s+candidates=(\d+)\s+moved=(\d+)\s+mb=([\d.]+)\s+failed=(\d+)\s+archive=(\S.*)$/) ?? null)
    .find(Boolean)
  const state = resultLine ? resultLine[1] : null
  const kv = (i) => (resultLine ? resultLine[i] : null)
  const line = resultLine ? resultLine[0].trim() : ''
  let reading = null
  if (state === 'clean') {
    reading = '无到期条目,一项未动'
  } else if (state === 'pruned') {
    reading = `迁出 ${kv(5)} 项 / ${kv(6)}MB 到 ${kv(8)}${Number(kv(7)) ? `(失败 ${kv(7)} 项)` : ''}`
  } else if (state === 'planned') {
    reading = `${kv(4)} 项待迁(${kv(6)}MB;该档只在 dry-run 出现,本腿常驻 --apply)`
  } else if (state === 'undetermined') {
    reading = `未判定(取不到 tmp 或归档面,或迁移失败 ${kv(7)} 项)⇒ 本轮未处置,不等于"盘面干净"`
  }
  logger(
    reading !== null
      ? `${state === 'pruned' || state === 'clean' ? '✅' : '⚠️'} tmp 累积清扫:${reading}${line ? ` ｜ ${line.slice(0, 160)}` : ''}`
      : `${r.ok ? '✅' : '⚠️'} tmp 累积清扫:${line || r.err || '未取到结论行(SCRATCH-PRUNE)⇒ 本轮未处置,不等于"盘面干净"'}`,
  )
  return { ran: true, ok: r.ok, state: state ?? 'no-result-line', summary: line, reading }
}

// 防膨胀器物"还在不在"的存活守门派发腿(2026-11-25 立,机主令"彻底根治 不允许再出现膨胀了")。
// 立因实测:机制造好后被 5b96a6e3(commit message 只写 docs)相对其父把
// git-guardian 删 91 行、prune-tmp-scratch 退回旧锚点,整份退回,**且逃过 pre-push 的旧底稿
// 整份回退哨兵**(退回后的内容 = 旧版 + 别处改动混合,不等于任何单一祖先 blob,哨兵按等值判认不出)。
// ⇒ "造好"不等于"还在"。器物 check-bloat-guards-alive.mjs 按**终态符号存在性**判(不看 diff,
// 重构不会误红),判面默认 origin/main(主仓 HEAD 常与远端分叉,以 HEAD 为面会恒红 ⇒ 恒红门禁令)。
// 本层只节流 + 派发 + 读结论行,零复算。12 小时:判的是远端面存量,不必 5 分钟一趟。
export function auditBloatGuardsAlive(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = 12 * 60 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'bloat-guards-alive-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-bloat-guards-alive.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 器物存活守门:器物不在位(scripts/check-bloat-guards-alive.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '守门不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 器物存活守门:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              // 只读 git show,19 条断言;给 10 分钟足够
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, code: 0, out: String(out ?? '') }
          } catch (e) {
            // rc=1 = 真判 missing(机制被退回); rc=2 = 判面取不到(未判定)。都带回,不在这里判绿。
            return {
              ok: false,
              code: typeof e?.status === 'number' ? e.status : 1,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  const rows = String(r.out ?? '').split(/\r?\n/)
  const resultLine = rows.map((l) => l.match(/BLOAT-GUARDS\s+state=([A-Za-z]+)\s+face=(\S+)\s+checked=(\d+)\s+missing=(\d+)\s+unaccounted=(\d+)/) ?? null).find(Boolean)
  const state = resultLine ? resultLine[1] : null
  const kv = (i) => (resultLine ? resultLine[i] : null)
  const line = resultLine ? resultLine[0].trim() : ''
  let reading = null
  if (state === 'ok') {
    reading = `${kv(3)} 条断言全在（判面 ${kv(2)}）${Number(kv(5)) ? `;另 ${kv(5)} 个器物未登记` : ''}`
  } else if (state === 'missing') {
    reading = `🚨 ${kv(4)} 条机制符号在判面 ${kv(2)} 上不见了(被退回或删了);未登记器物 ${kv(5)} 个`
  } else if (state === 'undetermined') {
    reading = '未判定(判面取不到)⇒ 本轮没判,不等于"机制还在"'
  }
  logger(
    reading !== null
      ? `${state === 'ok' ? '✅' : '⚠️'} 器物存活守门:${reading}${line ? ` ｜ ${line.slice(0, 160)}` : ''}`
      : `${r.ok ? '✅' : '⚠️'} 器物存活守门:${line || r.err || '未取到结论行(BLOAT-GUARDS)⇒ 本轮未判定,不等于"机制还在"'}`,
  )
  return { ran: true, ok: r.ok, state: state ?? 'no-result-line', summary: line, reading }
}
// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l4105(门 103 C1 收口)〉首意: 超龄认领牌代摘轮(2026-10-22 立,同日补回:这一层曾被一枚已入库的提交整段删掉而无人发现
export function sweepStaleClaimMarks(opts = {}) {
  const {
    now = Date.now(),
    // 2026-10-23:30min → 5min(与 sweepStaleClosedRows 同档)。此前 30 分钟那一档实测护栏③
    // 整批让路 ⇒ 器物永久空转、45 枚超龄牌从 10-22 07:45 起一枚未摘;护栏收窄后无滞留即
    // 零落地零推送,压到 5 分钟不会刷爆共享仓。
    intervalMs = 5 * 60 * 1000,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'stale-claim-strip-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'strip-stale-claim-marks.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 超龄认领代摘:器物不在位(scripts/strip-stale-claim-marks.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '代摘器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 超龄认领代摘:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true,
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? '') }
          } catch (e) {
            return {
              ok: false,
              out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
              err: String(e?.message ?? e),
            }
          }
        }
  const r = run()
  beatRoundLock()
  const rows = String(r.out ?? '').split(/\r?\n/)
  const resultLine = rows
    .map((l) => l.match(/SWEEP-RESULT\s+state=([A-Za-z-]+)(.*)$/) ?? null)
    .find(Boolean)
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  const keep = rows.filter((l) =>
    /代摘|释放|认领|超龄|未判定|拒绝|守恒|跳过|SWEEP-RESULT|❌/.test(l),
  )
  const line = keep
    .filter((l) => !/SWEEP-RESULT/.test(l))
    .slice(-2)
    .join(' / ')
  const state = resultLine ? resultLine[1] : null
  let reading = null
  if (state === 'clean')
    reading = `无超龄认领牌(在册 ${kv('held') ?? '?'} 枚均未超龄,读数来自代摘器)`
  else if (state === 'stripped')
    reading = `代摘 ${kv('stripped') ?? '?'} 枚超龄牌(超龄 ${kv('stale') ?? '?'},仍持租约跳过 ${kv('held') ?? '?'} 枚)`
  else if (state === 'refused')
    reading = `整批不落(refused:${kv('why') ?? '守恒/工作树不净'})⇒ 牌仍在,交人工`
  logger(
    reading !== null
      ? `${state === 'clean' || state === 'stripped' ? '✅' : '⚠️'} 超龄认领代摘轮:${reading}${line ? ` ｜ ${line.slice(0, 160)}` : ''}`
      : `${r.ok ? '✅' : '⚠️'} 超龄认领代摘轮:${line || r.err || '未取到代摘器结论行(SWEEP-RESULT)⇒ 本轮读数未判定,不等于"账面没有超龄牌"'}`,
  )
  return {
    ran: true,
    ok: r.ok,
    state: state ?? 'undetermined',
    // 机读三键原样带出(测试与问责都读这三枚):把"摘了多少"藏在中文文案里就等于没报
    stale: kv('stale'),
    held: kv('held'),
    stripped: kv('stripped'),
    summary: line,
    reading,
  }
}

const LESSON_DRAFT_INTERVAL_MS = Number(process.env.IHUI_LESSON_DRAFT_INTERVAL_MS || 5 * 60 * 1000)
const LESSON_DRAFT_COOLDOWN_MS = Number(process.env.IHUI_LESSON_DRAFT_COOLDOWN_MS || 60 * 60 * 1000)
const LESSON_DRAFT_WINDOW_HOURS = Number(process.env.IHUI_LESSON_DRAFT_WINDOW_HOURS || 24)
const LESSON_DRAFT_LIMIT = 50
/** 经验归档腿(2026-11-01 立):候选稿此前只落 gitignored 临时目录,全仓无 applier ⇒
 *  提炼出来的教训既不归档也不去重,机器侧永不沉淀。本腿把它们提升进正式经验库
 *  `.ihui-agent/lessons/`(仍不碰 AGENTS.md —— 那边是 rule-doc + 体积门,写回必须人工带
 *  immutable-exempt)。 */
const LESSON_APPLY_INTERVAL_MS = Number(process.env.IHUI_LESSON_APPLY_INTERVAL_MS || 15 * 60 * 1000)
const LESSON_APPLY_COOLDOWN_MS = Number(process.env.IHUI_LESSON_APPLY_COOLDOWN_MS || 60 * 60 * 1000)
/** 候选稿落点:gitignored(§15);写回面(AGENTS.md / memory)结构上不碰,只报候选。 */
const LESSON_DRAFT_OUT_REL = '.ihui-agent/tmp/lesson-draft'

// ── 格式对账尺巡检轮(2026-11-04 立)──
const FORMAT_PARITY_INTERVAL_MS = Number(
  process.env.IHUI_FORMAT_PARITY_INTERVAL_MS || 30 * 60 * 1000,
)
// 判过档与"这格瞎了"分开冷却:输入取不到时 5 分钟后再试一次毫无意义,给 1 小时(同 sweepLessonDraft 那档)
const FORMAT_PARITY_COOLDOWN_MS = Number(
  process.env.IHUI_FORMAT_PARITY_COOLDOWN_MS || 60 * 60 * 1000,
)
const FORMAT_PARITY_UNDET_HORIZON_MS = Number(
  process.env.IHUI_FORMAT_PARITY_UNDET_HORIZON_MS || 6 * 60 * 60 * 1000,
)

/**
 * 格式对账尺巡检轮(§0.9「判据在、工具在、没人调度」= 没有)。
 *
 * 立因:尺子 `scripts/check-format-support-parity.mjs` 判据齐全(自检 16 例 + 镜像 11 例)、具名
 * 豁免台账在仓(`scripts/data/format-parity-waivers.json`),而全仓此前**零派发** —— 十面(上传白名单
 * ↔ 六张文档实现面 + 三张媒体实现面)的漂移只能靠人想起来手动敲一次,而"没人敲"在盘面上不留任何
 * 痕迹。同型收口先例:`sweepLessonDraft`、`auditCrossEndParityDrift`。本函数是它唯一的调度器。
 *
 * 只判不修:不改任何端上表,函数体内唯一写盘目标 = 节流戳;不改本守护退出码。按 §12e 与尺子头注
 * 同一口径**刻意不进提交链**(判的是跨端十面漂移,单个提交结构上满足不了"十面同时对齐",存量非零时
 * 挂上去即恒红门)。
 *
 * 三态绝不并桶(§0.3),读数只认尺子自己 `--json` 的结论,本层零复算:
 *   ok       ⇒ 一行读数(常态不刷屏),并清掉在册的「这格瞎了」连击起点
 *   drift    ⇒ 日志逐档点名 ②/③ 与生效豁免。出路归 agent 当场做(补白名单 + 魔数分支 + 夹具 /
 *              摘消费面虚假承诺 / 出具名豁免),按 §5e-2「能自己做的不推回机主」⇒ 本档不寄信,
 *              出声在日志与节流戳两处
 *   未判定   ⇒ 面文件被改名/移动或枚举到 0 候选 ⇒ 这一格现在是瞎的(没有第二把尺看得见它),
 *              走 notifyEnvUndetermined 的稳定身份,连满 horizon 才到人;单轮只报不寄
 *   结论取不到(派生失败 / JSON 坏 / 没有 state 键)⇒ 同样按未判定处理,不记绿也不记 drift
 */
export async function sweepFormatParity(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = FORMAT_PARITY_INTERVAL_MS,
    cooldownMs = FORMAT_PARITY_COOLDOWN_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'format-parity-sweep-last.json'),
    undetFile = join(WORKTREE, '.ihui-agent', 'state', 'format-parity-undet-first.json'),
    undetHorizonMs = FORMAT_PARITY_UNDET_HORIZON_MS,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
    // 只为成对夹具开(测试不得依赖仓内真实尺子路径):生产调用一律走默认值
    scriptFile = null,
  } = opts
  const script =
    scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'check-format-support-parity.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 格式对账:尺子不在位(scripts/check-format-support-parity.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let tick = null
  try {
    tick = JSON.parse(readFileSync(tickFile, 'utf8'))
  } catch {
    /* 没跑过 */
  }
  const lastAt = tick ? Date.parse(String(tick.attemptAt ?? '').trim()) : NaN
  const lastJudged = tick?.judged === true
  if (Number.isFinite(lastAt) && now - lastAt < (lastJudged ? intervalMs : cooldownMs)) {
    return { ran: false, why: lastJudged ? '未到节流窗口' : '未判定冷却中' }
  }
  const raw =
    typeof runner === 'function' ? runner() : await runLegChild(script, ['--json'], 5 * 60 * 1000)
  // runner 两种契约都收:生产派生与镜像夹具(字符串 / {status,stdout,stderr} 对象)
  const r = typeof raw === 'string' ? { status: 0, stdout: raw, stderr: '' } : raw
  beatRoundLock()
  const stdout = String(r?.stdout ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面「结论不可用」那一支 */
  }
  const state = typeof parsed?.state === 'string' ? parsed.state : null
  const judged = state === 'ok' || state === 'drift'
  const hollow = Array.isArray(parsed?.buckets?.hollow) ? parsed.buckets.hollow : null
  // ③ 只认**剔掉具名豁免后的有效集**(与尺子 verdict 同一份,不得一处 4 一处 3)
  const unreg = Array.isArray(parsed?.waiver?.unregistered) ? parsed.waiver.unregistered : null
  const reasonText = judged
    ? null
    : String(r?.stderr ?? stdout ?? '').slice(0, 160) || '未取到 state 键'
  const tickBody = {
    attemptAt: new Date(now).toISOString(),
    judged,
    state: state ?? 'no-result',
    registry: typeof parsed?.registryCount === 'number' ? parsed.registryCount : null,
    hollow: hollow?.length ?? null,
    unregistered: unreg?.length ?? null,
    reason: reasonText,
  }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify(tickBody), 'utf8')
  } catch (e) {
    logger(`⚠️ 格式对账:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  if (state === 'ok' || state === 'drift') {
    if (existsSync(undetFile)) clearUndeterminedStreak(undetFile)
    if (state === 'ok') {
      logger(`✅ 格式对账:十面对齐(登记 ${tickBody.registry} 档,②0/③0)`)
      return { ran: true, judged: true, ok: true, state }
    }
    logger(
      `⚠️ 格式对账漂移:②空头 ${(hollow ?? []).join(',') || '无'} / ③有实现未登记 ${
        (unreg ?? []).join(',') || '无'
      } ⇒ 出路三选一:该档补进 apps/api/src/utils/file-type-validator.ts 的 EXT_MIME_MAP(同批改 checkMagicNumber 分支与 apps/api 夹具)、或摘掉消费面那条虚假承诺、或进 scripts/data/format-parity-waivers.json 出具名豁免(owner/reason/expires 三键齐备且会到期)`,
    )
    return { ran: true, judged: true, ok: false, state, hollow, unregistered: unreg }
  }
  logger(`⚠️ 格式对账:未判定(${reasonText})⇒ 本轮没判,不等于「十面都对齐」`)
  const n = notifyEnvUndetermined(
    '格式对账·这轮取不到结论',
    `派生 rc=${r?.status ?? '?'};未取到 --json 的 state 键。这表示**十面格式对账这一格现在是瞎的**` +
      `(某张面文件被改名/移动、或该面枚举到 0 个扩展名候选),不是「没有漂移」。\n` +
      `出路:node scripts/check-format-support-parity.mjs --worktree 直接看它点名哪一面取不到`,
    notify,
    logger,
    undetFile,
    undetHorizonMs,
    'format-parity-undet',
  )
  return { ran: true, judged: false, state: 'unjudged', mailed: n?.mailed === true }
}

/**
 * 经验提炼派发腿(2026-10-31 立,与 sweepBannedBuckets / sweepStaleClaimMarks 同型)。
 *
 * 立因:器物 `scripts/lesson-draft.mjs` 早已造好(只读 git log、只写候选稿、frontmatter 恒
 * `writeBack: immutable-exempt-required`),但全仓**没有任何调度器调用它** —— 只能人工敲,
 * 于是"每次改动/事故后提炼教训"这一步结构上永远不发生(§0.9:造好没装车 = 没有)。
 *
 * 边界(与票面一致):本腿只把候选稿落到 `.ihui-agent/tmp/lesson-draft/`,**写回 AGENTS.md /
 * memory 仍归人工**(AGENTS.md 在 immutable-guard 的 rule-doc 面 + 96,000 B 体积门;那里自动
 * 写一步等于同时绕过两道护栏)。所以本函数体内只有 tickFile 一个写盘目标,不出现任何写回面。
 *
 * 三态读数只认器物自己的 `LESSON-DRAFT-RESULT` 结论行(§0.3,不复制器物判据):
 *  `state=ok` ⇒ 产出候选(drafted);`undetermined + reason=no-extractable-lesson` ⇒ 跑通了但
 *  零可提炼(clean,零写);其余(取不到 git / 区间为空 / 读不到结论行)⇒ 未判定,不记绿。
 * `state=empty` 按未判定处理:区间内 0 枚提交是"没取到输入",不是"没有教训"。
 *
 * 节流(照 scrub-temp-fixtures 2026-10-30 的教训):戳**只在判完之后**写 —— 先写后判会把
 * "整轮没跑成"记成"刚跑过";未判定档冷却 1 小时,判过档 5 分钟。器物不在位 ⇒ 明报跳过,
 * 不写戳(补回器物后下一轮立刻能跑)。
 */
export async function sweepLessonDraft(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = LESSON_DRAFT_INTERVAL_MS,
    cooldownMs = LESSON_DRAFT_COOLDOWN_MS,
    windowHours = LESSON_DRAFT_WINDOW_HOURS,
    limit = LESSON_DRAFT_LIMIT,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'lesson-draft-sweep-last.json'),
    outDir = join(WORKTREE, '.ihui-agent', 'tmp', 'lesson-draft'),
    logger = log,
    runner = null,
    scriptFile = null,
  } = opts
  const script = scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'lesson-draft.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 经验提炼:器物不在位(scripts/lesson-draft.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  let tick = null
  try {
    tick = JSON.parse(readFileSync(tickFile, 'utf8'))
  } catch {
    /* 没跑过 */
  }
  const lastAt = tick ? Date.parse(String(tick.attemptAt ?? '').trim()) : NaN
  const lastJudged = tick?.judged === true
  if (Number.isFinite(lastAt) && now - lastAt < (lastJudged ? intervalMs : cooldownMs)) {
    return { ran: false, why: lastJudged ? '未到节流窗口' : '未判定冷却中' }
  }
  // 窗口用固定回看(器物只接受 ISO 单点时刻,相对时间不可复现);同名候选稿覆盖写,幂等。
  const since = new Date(now - windowHours * 3600 * 1000).toISOString()
  const r =
    typeof runner === 'function'
      ? { status: 0, stdout: String(runner() ?? ''), stderr: '' }
      : await runLegChild(
          script,
          ['--since', since, '--out', outDir, '--limit', String(limit)],
          5 * 60 * 1000,
        )
  const resultLine = String(r.stdout ?? '')
    .split(/\r?\n/)
    .map((l) => l.match(/LESSON-DRAFT-RESULT\s+state=([A-Za-z-]+)(.*)$/))
    .find(Boolean)
  const state = resultLine ? resultLine[1] : null
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  const drafted = state === 'ok'
  const clean = state === 'undetermined' && kv('reason') === 'no-extractable-lesson'
  const judged = drafted || clean
  const tickBody = {
    attemptAt: new Date(now).toISOString(),
    judged,
    state: drafted ? 'drafted' : clean ? 'clean' : 'undetermined',
    since,
    commits: kv('commits') ?? null,
    written: drafted ? Number(kv('written') ?? 0) : 0,
    reason: judged ? null : (kv('reason') ?? state ?? 'no-result-line'),
  }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify(tickBody), 'utf8')
  } catch (e) {
    logger(`⚠️ 经验提炼:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  if (drafted) {
    logger(
      `✅ 经验提炼:产出 ${tickBody.written} 条候选稿(commits=${kv('commits') ?? '?'} skipped=${kv('skipped') ?? '?'}),落 ${LESSON_DRAFT_OUT_REL}(写回仍须人工)`,
    )
    return { ran: true, judged: true, ok: true, state: 'drafted', written: tickBody.written }
  }
  if (clean) {
    logger(
      `ℹ️ 经验提炼:判过,零可提炼候选(commits=${kv('commits') ?? '?'} skipped=${kv('skipped') ?? '?'})⇒ 零写`,
    )
    return { ran: true, judged: true, ok: true, state: 'clean' }
  }
  logger(
    `⚠️ 经验提炼:未判定(state=${state ?? '读不到结论行'} reason=${kv('reason') ?? '?'})⇒ 不记通过,${Math.round(cooldownMs / 60000)} 分钟后重试`,
  )
  return { ran: true, judged: false, ok: false, state: 'undetermined' }
}

/**
 * 经验归档腿(2026-11-01 立)。
 * 立因:提炼腿(sweepLessonDraft)把候选稿落进 gitignored 的 `.ihui-agent/tmp/lesson-draft/`,
 * 而全仓**没有任何 applier** —— 那些稿子既不去重也不进库,机器侧永不沉淀,只是临时目录里的
 * 一堆文件。本腿按指纹把它们提升进 `.ihui-agent/lessons/` 并维护索引。
 * 边界:绝不碰 AGENTS.md / memory —— 那边是 immutable rule-doc + 96KB 体积门,写回必须人工
 * 带 `immutable-exempt:`;本腿只解决"提炼出来的东西没人收"。
 */
export async function sweepLessonApply(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = LESSON_APPLY_INTERVAL_MS,
    cooldownMs = LESSON_APPLY_COOLDOWN_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'lesson-apply-sweep-last.json'),
    logger = log,
    runner = null,
    scriptFile = null,
  } = opts
  const script = scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'lesson-apply.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 经验归档:器物不在位(scripts/lesson-apply.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  let tick = null
  try {
    tick = JSON.parse(readFileSync(tickFile, 'utf8'))
  } catch {
    /* 没跑过 */
  }
  const lastAt = tick ? Date.parse(String(tick.attemptAt ?? '').trim()) : NaN
  const lastJudged = tick?.judged === true
  if (Number.isFinite(lastAt) && now - lastAt < (lastJudged ? intervalMs : cooldownMs)) {
    return { ran: false, why: lastJudged ? '未到节流窗口' : '未判定冷却中' }
  }
  const r =
    typeof runner === 'function'
      ? { status: 0, stdout: String(runner() ?? ''), stderr: '' }
      : await runLegChild(script, ['--apply'], 5 * 60 * 1000)
  const resultLine = String(r.stdout ?? '')
    .split(/\r?\n/)
    .map((l) => l.match(/LESSON-APPLY-RESULT\s+state=([A-Za-z-]+)(.*)$/))
    .find(Boolean)
  const state = resultLine ? resultLine[1] : null
  const kv = (key) => {
    const m = resultLine ? String(resultLine[2]).match(new RegExp(`\\b${key}=(\\S+)`)) : null
    return m ? m[1] : null
  }
  const promoted = state === 'ok'
  // empty(临时目录空)与 none(全被跳过)都是"判过了、没有可提升的" —— 记通过,避免每轮重扫。
  const clean = state === 'empty' || state === 'none'
  const judged = promoted || clean
  const tickBody = {
    attemptAt: new Date(now).toISOString(),
    judged,
    state: promoted ? 'promoted' : clean ? 'clean' : 'undetermined',
    scanned: kv('scanned') ?? null,
    promoted: promoted ? Number(kv('promoted') ?? 0) : 0,
    duplicate: kv('duplicate') ?? null,
    invalid: kv('invalid') ?? null,
    reason: judged ? null : (kv('reason') ?? state ?? 'no-result-line'),
  }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify(tickBody), 'utf8')
  } catch (e) {
    logger(`⚠️ 经验归档:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  if (promoted) {
    logger(
      `✅ 经验归档:提升 ${tickBody.promoted} 枚进 .ihui-agent/lessons/(scanned=${kv('scanned') ?? '?'} dup=${kv('duplicate') ?? '0'} invalid=${kv('invalid') ?? '0'};写回 AGENTS.md 仍须人工)`,
    )
    return { ran: true, judged: true, ok: true, state: 'promoted', promoted: tickBody.promoted }
  }
  if (clean) {
    logger(`ℹ️ 经验归档:判过,无可提升候选(state=${state} scanned=${kv('scanned') ?? '?'})⇒ 零写`)
    return { ran: true, judged: true, ok: true, state: 'clean' }
  }
  logger(
    `⚠️ 经验归档:未判定(state=${state ?? '读不到结论行'} reason=${kv('reason') ?? '?'})⇒ 不记通过,${Math.round(cooldownMs / 60000)} 分钟后重试`,
  )
  return { ran: true, judged: false, ok: false, state: 'undetermined' }
}

const DANGLING_AUTOTAG_INTERVAL_MS = Number(
  process.env.IHUI_DANGLING_AUTOTAG_INTERVAL_MS || 15 * 60 * 1000,
)

/**
 * 悬空 commit 自动保活腿(2026-10-30 立,goal-b35 g35-s1;器物 = scripts/lib/dangling-commit-autotag.mjs)。
 *
 * 立因是本会话实测三次的结构性缺口:守门 30a(blocking)的「悬空 commit 30 天窗」维反复红 ——
 * 手工打 10 枚 `lost-commit/<name>` tag 把它修绿,几十分钟后又冒 2 枚新的未备份,于是每台机器周期性
 * 重新制造「所有人被迫 `--no-verify`」那一型(AGENTS §12e)。§22/§29 早就写明处置 = `git tag
 * lost-commit/<name> <hash>`(加法、不改历史),但**没有任何自动腿在悬空出现的当下做它**。本条把
 * 这一格补上:判据零复算(直接吃 30a 自己的 `--list-unbacked` 机读清单,那条旗的存在理由正是
 * "喂给 git tag 的清单"),只加不减,超窗只报数,取不到 ⇒ 未判定不记绿(§0.3)。
 *
 * 为什么节流 15 分钟而不是同族清扫器的 5 分钟:本腿每轮要跑一整趟 30a(fsck + 1.8 万枚悬空对象的
 * subject/date 批量派生 + 2.4 万枚 tag 的 for-each-ref),门体头注实测 2~5 分钟;5 分钟节流等于
 * 让守护常驻烧全仓 fsck。而悬空 commit 的产生速率是"分钟级偶发"(reset / 旁路落地被取代),
 * 15 分钟既压得住 30a 的下一次问责(提交链自带 30 分钟结论缓存,两档同量级),又不至于把
 * 巡检轮的预算吃光。真撞上门时人是被 30a 自己拦住的,不靠本腿提速。
 *
 * 三条硬要求的落点:① 器物只做 `git tag`,**永不删 tag / 永不 GC**(§29 归人工);
 * ② 30a 未判定或清单与自报枚数对不上 ⇒ `state=undetermined`,一个 tag 也不打;
 * ③ `state=clean`(窗内未备份 0 枚)⇒ 本层连日志行都不写,器物侧零留痕零推送(§5e-1:
 *    只在能整改/真失败时才占到人通道)。
 * 判机器状态 ⇒ 不进提交链(§12e)。
 */
export async function sweepDanglingCommitAutotag(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DANGLING_AUTOTAG_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'dangling-autotag-last.json'),
    logger = log,
    runner = null,
    scriptFile = null,
    enabled,
    notify = notifyGuardRed,
  } = opts
  const script =
    scriptFile ??
    join(dirname(fileURLToPath(import.meta.url)), 'lib', 'dangling-commit-autotag.mjs')
  // 增长闸默认关(2026-11-05 机主令):显式 enabled=false 时连子进程都不派生(ecd93149b9 摘了
  // enabled 形参却没同步测试 A16 ⇒ 本器补回形参;生产不传 ⇒ 仍由器物自身的开关判据兜底)。
  if (enabled === false) {
    return { ran: false, state: 'disabled', why: '增长产线停用' }
  }
  if (!existsSync(script)) {
    logger(
      'ℹ️ 悬空 commit 保活:器物不在位(scripts/lib/dangling-commit-autotag.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  // 子进程上限必须大于器物内部超时之和(30a 一趟 20min + 推送一趟 10min ⇒ 最坏 30min),
  // 被掐死时 stdout 是半截、结论行解析不出 ⇒ 每轮白判一次(与 healStaleMiniappDist 同一条教训)。
  const r =
    typeof runner === 'function'
      ? { status: 0, stdout: String(runner() ?? ''), stderr: '' }
      : await runLegChildAsync(script, ['--apply', '--json'], 32 * 60 * 1000)
  beatRoundLock()
  let res = null
  try {
    const lastLine = String(r.stdout ?? '')
      .trim()
      .split('\n')
      .filter(Boolean)
      .pop()
    res = JSON.parse(lastLine ?? '')
  } catch {
    /* 下面统一按"未判定"报 */
  }
  if (!res || typeof res !== 'object' || typeof res.state !== 'string') {
    logger(
      `⚠️ 悬空 commit 保活:结论行解析不出(status=${r.status})⇒ 本轮未判定(不等于"没有悬空待备份"),下轮重试 ${String(
        r.stderr ?? '',
      ).slice(0, 120)}`,
    )
    return { ran: true, ok: false, state: 'undetermined', why: '结论解析失败', status: r.status }
  }
  // 空转零写零推零日志:clean 那一档不占守护日志、更不占到人通道(§5e-1)
  if (res.state === 'clean') return { ran: true, ok: true, ...res }
  logger(
    `${res.state === 'tagged' ? '✅' : '⚠️'} 悬空 commit 保活轮:state=${res.state} 打上=${res.tagged ?? '?'} ` +
      `窗内未备份=${res.unbacked ?? '?'} 超窗只报数=${res.outOfWeek ?? '?'} 已在册=${res.already ?? '?'} ` +
      `撞名=${res.conflicts ?? '?'} 让位=${res.deferred ?? '?'} 失败=${res.failed ?? '?'} 推送=${res.push ?? '?'}${
        res.why ? ` —— ${String(res.why).slice(0, 160)}` : ''
      }`,
  )
  // 到人只在"收信人能做什么"那一档:未判定(30a 取不到判据面)/ 撞名(要人改名处置)/
  // 打上但推送失败(远端备份没落地)/ 一枚也没打上 ⇒ 其余只写日志(§5e-1)。
  // 身份 = state + 计数族,明细不进指纹,否则同一场停摆每轮重寄(§5e-3 / 守门 224 同族)。
  const needsHuman =
    res.state === 'undetermined' ||
    res.state === 'conflict' ||
    res.state === 'refused' ||
    (res.state === 'tagged' && res.push === 'failed')
  if (needsHuman) {
    notify(
      `悬空 commit 保活腿:${res.state}`,
      `器物 scripts/lib/dangling-commit-autotag.mjs 本轮 state=${res.state} ` +
        `tagged=${res.tagged} unbacked=${res.unbacked} conflicts=${res.conflicts} push=${res.push}\n` +
        `${String(res.why || '').slice(0, 400)}\n` +
        `可整改动作:① 未判定 ⇒ 先让 node scripts/check-commit-loss-guard.mjs --filter-stash 能跑通` +
        `(fsck 判定面取不到即此型);② 撞名 ⇒ 该枚仍未保活,人工给一枚不同名的 lost-commit/<name> tag` +
        `(本器绝不覆盖别人的 tag);③ push=failed ⇒ 本仓 2026-11-22 已定案停用 tag 自动推送` +
        `(--auto-push 会直接报错退出,照跑必失败),远端备份改走冷归档 ` +
        `node scripts/sync-lost-commit-tags.mjs --bundle-archive=<仓库外目录> --if-changed;` +
        `本器只加不减:绝不删 tag、绝不 git gc(AGENTS §29 把 GC 归人工)。`,
      {
        dedupKey: `dangling-autotag;state=${res.state};push=${res.push};conflicts=${res.conflicts > 0 ? 'yes' : 'no'}`,
        // undetermined 档(取不到判据面)是"尺子自己哑了",照 §0.3 只报名不占人通道;
        // conflict/refused/push=failed 是收信人能处置的真异常,保留 warning 到人。
        severity: res.state === 'undetermined' ? 'info' : 'warning',
      },
    )
  }
  return { ran: true, ok: res.state !== 'undetermined', ...res }
}

const SWEEP_LIVENESS_INTERVAL_MS = Number(
  process.env.IHUI_SWEEP_LIVENESS_INTERVAL_MS || 30 * 60 * 1000,
)

// 〈原 17 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l4198(门 103 C1 收口)〉首意: 清扫背离巡检(2026-10-23 立,机主令"要"):判"派发在动、留痕静默"这一族空转 ——
export function auditSweeperLiveness(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = SWEEP_LIVENESS_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'sweeper-liveness-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-sweeper-liveness.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 清扫背离巡检:尺子不在位(scripts/check-sweeper-liveness.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 清扫背离巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 5 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // 非零退出**不是**"尺子坏了":stalled 就 exit 1、未判定 exit 2,结论整份在 stdout。
            // 把 status/stdout/stderr 全取回来交 readProbeVerdict 分三态(§5e 同型)。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const v = readProbeVerdict({ status: r.status ?? null, stdout: r.out, stderr: r.err ?? '' })
  if (!v.parsed) {
    // 尺子跑不动 ≠ 有空转;也 ≠ 可以静默。留一行,免得"账没了"和"账绿了"长得一样。
    logger(`⚠️ 清扫背离巡检:尺子结论不可用:未判定 —— ${v.why ?? '原因未取到'},不影响自愈与退出码`)
    return { ran: true, ok: false, why: v.why ?? 'unparsed' }
  }
  const fams = Array.isArray(v.parsed.families) ? v.parsed.families : []
  const stalled = fams.filter((f) => f && f.state === 'stalled')
  const und = fams.filter((f) => f && f.state === 'undetermined')
  if (stalled.length > 0) {
    for (const f of stalled) {
      logger(
        `⚠️ 清扫背离:${f.id}(${f.label})派发在动(节流 ${f.tickAgeMin ?? '?'} 分钟前刚醒)` +
          `但留痕${f.ledgerSilentMin === null ? '从未写过' : `已静默 ${f.ledgerSilentMin} 分钟`},` +
          `可清存量 ${f.stock} ⇒ 器物空转 ｜ ${f.detail} ｜ ${f.stockNote ?? ''}`,
      )
    }
  } else if (und.length > 0) {
    for (const f of und) {
      logger(`⚠️ 清扫背离巡检:${f.id} 未判定(${f.why})—— ${f.detail} ｜ ${f.stockNote ?? ''}`)
    }
  } else {
    // 探针自己的心跳证据:全绿也写行(与 reportBaselineFreshness 的"安静"刻意不同 ——
    // 这一格判的是别的层空转,它自己哑了同样没人知道,参考 watchPatrolHeartbeat)。
    logger(`✅ 清扫背离巡检:两族均无背离(${v.parsed.overall ?? '?'})`)
  }
  return {
    ran: true,
    ok: r.ok,
    overall: v.parsed.overall ?? null,
    stalled: stalled.length,
    undetermined: und.length,
    families: fams,
  }
}

const INDEX_UNMERGED_INTERVAL_MS = Number(
  process.env.IHUI_INDEX_UNMERGED_INTERVAL_MS || 15 * 60 * 1000,
)

// 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l4305(门 103 C1 收口)〉首意: index 烂尾(unmerged 条目)滞留哨兵(2026-10-24 立):凌晨一次违规 stash + rebase +
export function auditIndexUnmerged(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = INDEX_UNMERGED_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'index-unmerged-tick.json'),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-index-unmerged-age.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ index 烂尾哨兵:尺子不在位(scripts/check-index-unmerged-age.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ index 烂尾哨兵:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})—— 下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 60_000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // stale 就 exit 1、未判定 exit 2:非零退出不是尺子坏了,结论整份在 stdout。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const v = readProbeVerdict({ status: r.status ?? null, stdout: r.out, stderr: r.err ?? '' })
  if (!v.parsed) {
    logger(`⚠️ index 烂尾哨兵:尺子结论不可用:未判定 —— ${v.why ?? '原因未取到'},不影响自愈与退出码`)
    return { ran: true, ok: false, why: v.why ?? 'unparsed' }
  }
  const overall = String(v.parsed.overall ?? 'undetermined')
  const detail = String(v.parsed.detail ?? '')
  if (overall === 'stale') {
    logger(
      `❌ index 烂尾哨兵:unmerged 条目滞留超龄(${v.parsed.count ?? '?'} 枚 / ${v.parsed.ageMin ?? '?'} 分钟)⇒ 到人`,
    )
    notify('index 烂尾(unmerged)滞留', detail, { dedupKey: 'index-unmerged-stale' })
  } else if (overall === 'fresh') {
    logger(
      `ℹ️ index 烂尾哨兵:出现 ${v.parsed.count ?? '?'} 枚未合并条目(${v.parsed.ageMin ?? '?'} 分钟,未超龄)—— 若无合并进行中将转 stale 到人`,
    )
  } else if (overall === 'clean') {
    // 心跳证据:全绿也写行(auditSweeperLiveness 同族 —— 这一格判的是"别人的烂尾",
    // 它自己哑了同样没人知道)。
    logger('✅ index 烂尾哨兵:无未合并条目')
  } else {
    logger(`⚠️ index 烂尾哨兵:未判定(${detail.slice(0, 120) || '原因未取到'})—— 只报数不喊人`)
  }
  return {
    ran: true,
    ok: r.ok,
    overall,
    count: v.parsed.count ?? null,
    ageMin: v.parsed.ageMin ?? null,
  }
}

// lint-staged stdio 三针盯针(2026-10-27):判据/节流/到人住 lib/lint-staged-pin-audit.mjs;判机器状态 ⇒ 不进提交链(§12e)。
const PIN_TICK = join(WORKTREE, '.ihui-agent', 'state', 'lint-staged-pin-tick.json')
export function auditLintStagedPins(opts = {}) {
  return pinsAudit({ tickFile: PIN_TICK, logger: log, notify: notifyGuardRed, ...opts })
}
export function auditTunnelLegHealth(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = TUNNEL_LEG_INTERVAL_MS,
    tickFile = TUNNEL_LEG_TICK,
    lastFile = TUNNEL_LEG_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-tunnel-leg-health.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 隧道腿健康:尺子脚本不在位(scripts/check-tunnel-leg-health.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
                timeout: TUNNEL_LEG_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生 git/子进程必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !parsed.dims || typeof parsed.dims !== 'object') {
      logger(
        `⚠️ 隧道腿健康未产出结论(未判定,不记为已探测):rc=${call.status} ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    // **尺子自己的阳性对照失手 ⇒ 整轮不采信**:一把抓不到"已知必坏"目标的尺子没资格出具合格证,
    // 更没资格据此寄信(既不寄"坏了",也不寄"没坏")—— 只报名,等人来看。
    if (parsed.positiveControl && parsed.positiveControl !== 'pass') {
      logger(
        `⚠️ 隧道腿健康阳性对照未命中(${String(parsed.positiveControl).slice(0, 80)})⇒ 该尺子本轮失明,不采信其结论、不派信`,
      )
      return { ran: true, judged: false, why: '阳性对照未命中' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(
        lastFile,
        JSON.stringify({ at: new Date(now).toISOString(), ...parsed }, null, 1),
        'utf8',
      )
    } catch {
      /* 状态件写不掉只影响 --status 可见性,不影响告警本身 */
    }
    let breaches = 0
    let warns = 0
    let unjudged = 0
    for (const [dim, d] of Object.entries(parsed.dims)) {
      const verdict = String(d?.verdict || '')
      const reading = JSON.stringify(d?.reading ?? {}).slice(0, 300)
      if (verdict === 'breach') {
        breaches += 1
        // 身份必须带**持续档**(2026-10-18 补,与 `部署停摆`/`backup-refresh-fail` 同一把尺子):
        // deprecated-source 在本机是**节律性现象** —— 源地址首选寿命实测 ~12h,到期必退化,
        // 而唯一的出路(重启 Cloudflared)代价是 3 分钟 530,按 4h 平窗重报等于每 4 小时逼机主
        // 做一次比故障更贵的操作。现读 10-16 以来该族 8 封全是平窗重发。改后:同一段退化内
        // 只在跨 6h/24h/72h 档时重报,清掉起点即归零。
        const held = alertHeldTier(
          noteUndeterminedStreak(
            join(WORKTREE, '.ihui-agent', 'state', `tunnel-leg-${dim}-first.json`),
            now,
          ).firstMs,
          now,
        )
        const exit =
          dim === 'deprecated-source'
            ? '出路:重启 `Cloudflared` 服务让腿重选源地址。**实测代价(2026-10-16 15:40 那次)**:优雅关闭到旧进程退出约 3 分钟,期间监控现读到 `530` 与 `StopPending(公网入口将不可达)`;写"10-30 秒"是错的。不重启的后果则是源地址被删时 4 条腿同时断 ⇒ 入口长时间 530。挑低峰做,做完用本尺子复验腿数。'
            : '出路:进程在而腿数 0 ⇒ 隧道没连上 CF 边缘。①`node scripts/check-tunnel-leg-health.mjs --json` 看四维与重启账;②隧道**生命周期**落 Windows 事件日志(provider=`Cloudflared`,只到信息级:starting/stopped/graceful),用 `wevtutil qe Application "/q:*[System[Provider[@Name=\'Cloudflared\']]]" /f:XML /rd /c:20`;**运行期错误(握手/重连)不落任何地方**(stdout 被丢),那一段是结构性盲区;③本机出口 `node scripts/net-doctor.mjs`。'
        notify(
          `公网入口隧道腿异常:${dim}`,
          `读数:${reading}\n原因:${String(d?.reason || '(尺子未给原因)')}\n尺子:scripts/check-tunnel-leg-health.mjs(netsh 地址寿命 + netstat 腿 + 进程三路现读,只读)。\n取证:node scripts/check-tunnel-leg-health.mjs --json(或读 .ihui-agent/state/tunnel-leg-health-last.json)\n${exit}`,
          {
            severity: 'warning',
            dedupKey: `dim=${dim};verdict=${verdict};legs=${alertCountTier(parsed.legs)};held=${held.tier}`,
          },
        )
      } else if (verdict === 'warn') {
        // 报数维不影响起点;起点在循环后按 ok/warn 统一清扫 ⇒ 下一轮真退化时从 0 起算
        warns += 1
        logger(`⚠️ 隧道腿健康报数(${dim},不判红):${String(d?.reason || reading).slice(0, 200)}`)
      } else if (verdict === 'unjudged') {
        unjudged += 1
        logger(`ℹ️ 隧道腿健康 ${dim}:未判定 —— ${String(d?.reason || '(无原因)').slice(0, 200)}`)
      }
    }
    // 起点清扫:本轮该维判 ok/warn(即"没在坏")就摘掉它的持续计时;unjudged 既不续命也不清零(§0.3)
    for (const [dim, d] of Object.entries(parsed.dims)) {
      const v = String(d?.verdict || '')
      if (v === 'ok' || v === 'warn')
        clearUndeterminedStreak(
          join(WORKTREE, '.ihui-agent', 'state', `tunnel-leg-${dim}-first.json`),
        )
    }
    if (breaches === 0 && unjudged === 0)
      logger(`✅ 隧道腿健康:${parsed.legs} 条腿,源地址未见废弃(${warns} 格只报数)`)
    return { ran: true, judged: true, breaches, warns, unjudged, legs: parsed.legs }
  } catch (e) {
    logger('⚠️ 隧道腿健康派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
    return { ran: false, why: '派发异常' }
  }
}

/** 短信发送通道健康的**常驻**派发点(尺子本体 = `scripts/check-sms-channel-health.mjs`,2026-10-27 立) */
const SMS_HEALTH_TICK = join(WORKTREE, '.ihui-agent', 'state', 'sms-channel-health-tick.ts')
const SMS_HEALTH_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'sms-channel-health-first.json')
const SMS_HEALTH_LAST = join(WORKTREE, '.ihui-agent', 'state', 'sms-channel-health-last.json')
const SMS_HEALTH_INTERVAL_MS = Number(process.env.IHUI_SMS_HEALTH_INTERVAL_MS || 15 * 60 * 1000)
const SMS_HEALTH_TIMEOUT_MS = Number(process.env.IHUI_SMS_HEALTH_TIMEOUT_MS || 60_000)

export function auditSmsChannelHealth(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = SMS_HEALTH_INTERVAL_MS,
    tickFile = SMS_HEALTH_TICK,
    firstFile = SMS_HEALTH_FIRST,
    lastFile = SMS_HEALTH_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-sms-channel-health.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 短信通道健康:尺子脚本不在位(scripts/check-sms-channel-health.mjs)⇒ 本轮跳过')
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: SMS_HEALTH_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 20,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !['ok', 'breach', 'unjudged'].includes(parsed.verdict)) {
      logger(
        `⚠️ 短信通道健康未产出结论(未判定,不记为已探测):rc=${call.status} ${(
          [call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)'
        )
          .split(/\r?\n/)[0]
          .slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响 --status 可见性,不影响告警本身 */
    }
    const verdict = parsed.verdict
    if (verdict === 'breach') {
      // 身份按"类别 + 尝试量档 + 持续档"折叠:明细(失败条数、具体手机号)会抖,写进身份就是风暴。
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      notify(
        '短信通道不出量(登录验证码发不出去)',
        `读数:${String(parsed.detail || '(尺子未给原因)')}\n近 24h 尝试=${parsed.attempts} 成功=${parsed.success};近 1h 尝试=${parsed.lastHourAttempts}\n尺子:scripts/check-sms-channel-health.mjs(只读投递审计表 sms_delivery_logs,不碰云端接口)\n取证:node scripts/check-sms-channel-health.mjs --json(或读 .ihui-agent/state/sms-channel-health-last.json)\n出路:去阿里云费用中心充值 / 购买短信套餐包,然后复跑上面那条命令确认转 ok —— 这是本判据唯一能让它转绿的整改动作。`,
        {
          severity: 'warning',
          dedupKey: `verdict=breach;attempts=${alertCountTier(parsed.attempts)};held=${held.tier}`,
        },
      )
      logger(`❌ 短信通道不出量:${String(parsed.detail || '').slice(0, 200)}(已按身份去重发信)`)
      return { ran: true, judged: true, breaches: 1, unjudged: 0 }
    }
    if (verdict === 'unjudged') {
      // 未判定既不续命也不清零(§0.3);只写日志,不喊人 —— 取不到样本不等于通道坏了
      logger(`ℹ️ 短信通道健康:未判定 —— ${String(parsed.detail || '(无原因)').slice(0, 200)}`)
      return { ran: true, judged: false, why: '未判定' }
    }
    clearUndeterminedStreak(firstFile)
    logger(`✅ 短信通道健康:${String(parsed.detail || '').slice(0, 160)}`)
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    logger(
      '⚠️ 短信通道健康派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/**
 * 自开发/自修复「发起腿」健康的**常驻**派发点(尺子 = `scripts/check-autonomy-leg-health.mjs`,2026-11-01 立)。
 *
 * 为什么必须挂守护而不是挂提交链:这条腿断在"运行时"(执行体路径钉死别机盘符、服务面抖动),
 * 提交链门判的是文本,结构上判不出"这台机此刻能不能起会话" ⇒ 按 §12e 不能做成 blocking 门。
 * 病灶实测:auto-evolve 48 轮派发仅 1 成功,持续 6 天无任何判据在跑 —— 失败被记成"票失败"并封票,
 * 真因一行也没被点名。本函数是这条尺子唯一调度器。
 * drift ⇒ 经到人通道(身份 = state+维度名+计数,不掺时刻/明细,§5e-3);
 * 盲区四型(尺子不在位 / 结论解析不出 / unjudged / 派发异常)一律**到人**,
 * 身份取 `AUTONOMY_LEG_BLIND_IDENTITIES` 的固定串(§5e-3 同族)。"只写日志"那一档已于 2026-11-05 废止:
 * 审计席实测四型当时零邮件零维度,把环弄瞎比让环报红容易。
 */
const AUTONOMY_HEALTH_TICK = join(WORKTREE, '.ihui-agent', 'state', 'autonomy-leg-health-tick.ts')
const AUTONOMY_HEALTH_LAST = join(WORKTREE, '.ihui-agent', 'state', 'autonomy-leg-health-last.json')
const AUTONOMY_HEALTH_INTERVAL_MS = Number(
  process.env.IHUI_AUTONOMY_HEALTH_INTERVAL_MS || 30 * 60 * 1000,
)
const AUTONOMY_HEALTH_TIMEOUT_MS = Number(process.env.IHUI_AUTONOMY_HEALTH_TIMEOUT_MS || 240_000)

/**
 * 盲区四型的**稳定身份**（§5e-3：dedupKey 不掺计数 / 时刻 / sha / 明细——那些是会抖动的东西）。
 *
 * 立因（2026-11-05 审计席实测，契约测试 `scripts/tests/autonomy-leg-health-dispatch.test.mjs` D3–D5/W2 锁定）：
 * 尺子不在位 / 结论解析不出 / unjudged / 派发抛异常四型当时**零邮件、零维度、零台账 action**
 * ⇒ 底下 12 条腿有没有漂无人判——"把环弄瞎"比"让环报红"容易，这是结构性漏洞。
 * 故四型一律到人，且身份是固定串（同型 4h 内只寄一封，不因明细抖动反复喊）。
 */
export const AUTONOMY_LEG_BLIND_IDENTITIES = Object.freeze({
  'ruler-missing': 'autonomy-leg-health;blind=ruler-missing',
  unjudged: 'autonomy-leg-health;blind=unjudged',
  unparsed: 'autonomy-leg-health;blind=unparsed',
  'dispatch-error': 'autonomy-leg-health;blind=dispatch-error',
})

/** 盲区到人的单一出口（四型共用同一版式；身份表只在上面一处）。 */
function notifyLegBlind(kind, { notify, logger, detail = '' }) {
  const dedupKey = AUTONOMY_LEG_BLIND_IDENTITIES[kind]
  if (!dedupKey) throw new Error(`未知盲区类型:${kind}`)
  notify(
    '发起腿健康判据"瞎了"（不等于健康，等于这条链无人判）',
    `盲区类型:${kind}\n${detail ? `现场:${detail}\n` : ''}含义:本轮没得出结论，不是"没问题"—— 底下腿有没有漂，此刻无人判。\n尺子:scripts/check-autonomy-leg-health.mjs\n取证:node scripts/check-autonomy-leg-health.mjs --json`,
    { severity: 'critical', dedupKey },
  )
  logger(`⚠️ 发起腿健康盲区(${kind})已到人:${dedupKey}${detail ? ` — ${detail}` : ''}`)
}

export function sweepAutonomyLegHealth(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = AUTONOMY_HEALTH_INTERVAL_MS,
    tickFile = AUTONOMY_HEALTH_TICK,
    lastFile = AUTONOMY_HEALTH_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-autonomy-leg-health.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 发起腿健康:尺子脚本不在位(scripts/check-autonomy-leg-health.mjs)⇒ 本轮跳过,不记为已探测',
    )
    // 尺子不在位 = 这条链整轮无人判,必须到人（W2/D 组契约:盲区不许只在本地日志里烂掉）
    try {
      notifyLegBlind('ruler-missing', { notify, logger })
    } catch {
      /* 发信腿自身失败不能改变"未派生"的结论,也不能吞掉原返回值 */
    }
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: AUTONOMY_HEALTH_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 20,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !['ok', 'drift', 'unjudged'].includes(parsed.verdict)) {
      const why = `rc=${call.status} ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`
      logger(`⚠️ 发起腿健康未产出结论(未判定,不记为已探测):${why}`)
      // 结论解析不出 = 尺子哑了,必须到人（旧契约"只写日志"已废,见 D4）
      try {
        notifyLegBlind('unparsed', { notify, logger, detail: why.slice(0, 200) })
      } catch {
        /* 发信腿失败不改变未判定结论 */
      }
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响发信 */
    }
    if (parsed.verdict === 'drift') {
      const bad = (parsed.dims || []).filter((d) => d.state === 'drift')
      notify(
        '自开发发起腿不健康(自动派单这条链正在带病运行)',
        `读数:${parsed.summary || ''}\n逐维:${bad.map((d) => `${d.dim}=${d.readout}`).join(' ｜ ') || '(无点名)'}\n出路:${
          bad
            .map((d) => d.next)
            .filter(Boolean)
            .join('\n') || '见尺子点名'
        }\n尺子:scripts/check-autonomy-leg-health.mjs(判据 import scripts/lib/autonomy-runner.mjs)\n取证:node scripts/check-autonomy-leg-health.mjs --json 或读 .ihui-agent/state/autonomy-leg-health-last.json`,
        { severity: 'warning', dedupKey: parsed.identity || `verdict=drift;count=${bad.length}` },
      )
      logger(
        `❌ 发起腿 drift:${bad.map((d) => d.dim).join('+')}(${(parsed.summary || '').slice(0, 120)})已按身份去重发信`,
      )
      return { ran: true, judged: true, breaches: bad.length, unjudged: 0 }
    }
    if (parsed.verdict === 'unjudged') {
      const why = String(parsed.summary || '无原因').slice(0, 200)
      logger(`⚠️ 发起腿健康:未判定 —— ${why}`)
      // unjudged ≠ 健康:必须到人（D3;旧契约"只写日志"是审计席实测到的结构性漏洞）
      try {
        notifyLegBlind('unjudged', { notify, logger, detail: why })
      } catch {
        /* 发信腿失败不改变未判定结论 */
      }
      return { ran: true, judged: false, why: '未判定' }
    }
    logger(`✅ 发起腿健康:${(parsed.summary || '').slice(0, 160)}`)
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    const why = String((e && e.message) || e).slice(0, 160)
    logger('⚠️ 发起腿健康派发失败(不阻断其余守护): ' + why)
    // 派发抛异常 = 本轮压根没跑成,必须到人（D5;不许把"没跑"记成"健康"）
    try {
      notifyLegBlind('dispatch-error', { notify, logger, detail: why })
    } catch {
      /* 发信腿失败不改变"未派生"结论 */
    }
    return { ran: false, why: '派发异常' }
  }
}

/**
 * git status 余量哨兵的**常驻**派发点(尺子 = `scripts/check-git-probe-headroom.mjs`,2026-11-04 立)。
 *
 * 立因 = Qoder 的 GitRepository 探测以 5000ms 硬超时跑 `git status`,本机被上游顶到 5104~6467ms
 * (promtail 给 2.6 万个轮转日志副本各挂一个常驻 tailer ≈ 4/20 核)⇒ 一天内 12 次 timeout;
 * 超时后强杀子进程的清理又失败(cleanupBlockedScope=cwd),此后该工作区每次 git 读都以
 * durationMs=0 直接失败,用户侧读作"git 状态总是获取不到"且重启应用后 20 分钟内重新长回。
 * 安静失效型:改前没有任何尺子在量"余量"这件事本身。
 *
 * 节流取"有结论才写满窗口"档:judged ⇒ 30min,未判定 ⇒ 10min 后即重试。先写戳后判定会把
 * "整轮没跑成"记成"刚跑过",哨兵自己就变成静默源(§0.3;护栏③ 同型教训)。
 * drift ⇒ 到人邮件(dedupKey 用尺子的稳定身份,不掺时刻/明细,§5e-3);unjudged ⇒ 只写日志。
 */
const GIT_PROBE_TICK = join(WORKTREE, '.ihui-agent', 'state', 'git-probe-headroom-tick.json')
const GIT_PROBE_LAST = join(WORKTREE, '.ihui-agent', 'state', 'git-probe-headroom-last.json')
const GIT_PROBE_INTERVAL_MS = Number(process.env.IHUI_GIT_PROBE_INTERVAL_MS || 30 * 60 * 1000)
const GIT_PROBE_RETRY_MS = Number(process.env.IHUI_GIT_PROBE_RETRY_MS || 10 * 60 * 1000)
const GIT_PROBE_TIMEOUT_MS = Number(process.env.IHUI_GIT_PROBE_TIMEOUT_MS || 240_000)

export function sweepGitProbeHeadroom(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = GIT_PROBE_INTERVAL_MS,
    retryMs = GIT_PROBE_RETRY_MS,
    tickFile = GIT_PROBE_TICK,
    lastFile = GIT_PROBE_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-git-probe-headroom.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ git status 余量:尺子脚本不在位(scripts/check-git-probe-headroom.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let stamp = null
  try {
    stamp = JSON.parse(String(readFileSync(tickFile, 'utf8')))
  } catch {
    /* 没跑过 ⇒ 立即可跑 */
  }
  const gap =
    stamp && Number.isFinite(Number(stamp.attemptAt)) ? now - Number(stamp.attemptAt) : Infinity
  const window = stamp && stamp.judged === true ? intervalMs : retryMs
  if (gap < window) return { ran: false, why: '未到节流窗口' }
  try {
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: GIT_PROBE_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 20,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !['ok', 'drift', 'unjudged'].includes(parsed.verdict)) {
      mkdirSync(dirname(tickFile), { recursive: true })
      writeFileSync(
        tickFile,
        JSON.stringify({ attemptAt: now, judged: false, reason: '结论不可解析' }),
        'utf8',
      )
      logger(
        `⚠️ git status 余量未产出结论(未判定,不记为已探测):rc=${call.status} verdict=${String((parsed && parsed.verdict) ?? '(无)').slice(0, 24)} ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(
      tickFile,
      JSON.stringify({
        attemptAt: now,
        judged: parsed.verdict !== 'unjudged',
        state: parsed.verdict,
      }),
      'utf8',
    )
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响发信 */
    }
    if (parsed.verdict === 'drift') {
      const bad = (parsed.dims || []).filter((d) => d.state === 'drift')
      const rep = (parsed.dims || []).filter((d) => d.state === 'report')
      notify(
        'git 状态探测余量即将耗尽(源码管理面板会开始"获取不到")',
        `读数:${parsed.summary || ''}\n逐维:${bad.map((d) => `${d.dim}=${d.readout}`).join(' ｜ ') || '(无点名)'}\n归因参考:${rep.map((d) => d.readout).join(' ｜ ') || '(未采到)'}\n出路:${
          bad
            .map((d) => d.next)
            .filter(Boolean)
            .join('\n') || '见尺子点名'
        }\n尺子:scripts/check-git-probe-headroom.mjs(报警线 ${parsed.warnMs}ms / 消费者预算 ${parsed.budgetMs}ms,两者出处都写在头注)\n取证:node scripts/check-git-probe-headroom.mjs --json,或读 .ihui-agent/state/git-probe-headroom-last.json`,
        { severity: 'warning', dedupKey: parsed.identity || `verdict=drift;count=${bad.length}` },
      )
      logger(`❌ git status 余量 drift:${bad.map((d) => d.dim).join('+')} —— 已按稳定身份去重发信`)
      return { ran: true, judged: true, breaches: bad.length, unjudged: 0 }
    }
    if (parsed.verdict === 'unjudged') {
      logger(`ℹ️ git status 余量:未判定 —— ${(parsed.summary || '无原因').slice(0, 200)}`)
      return { ran: true, judged: false, why: '未判定' }
    }
    logger(`✅ git status 余量:${(parsed.summary || '').slice(0, 160)}`)
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    logger(
      '⚠️ git status 余量派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/**
 * 服务清单快照 ↔ 注册表现读的**常驻**派发点(尺子 = `scripts/check-service-inventory.mjs`,2026-11-03 立)。
 *
 * 立因:这把尺子此前**零自动派发点**(guardian-runner 0 命中、未进提交链/CI),入库快照烂在另一台
 * 机的读数(host=lichunchuan / repoRoot=G:)数月无人发现。判机器状态 ⇒ 不进提交链(§12e);
 * 本函数是它唯一的周期调度器。
 * 口径与既有审计同族:只有 drift 才走人通道;unjudged/取数失败只写日志(§0.3);FACE-RED 是
 * "仓里缺建服源"的债账面,不是本尺的漂移,绝不据此发信。身份只带 drift 计数(§5e-3);去重窗口
 * 由 notifyGuardRed 统一管理,不另造计时器。
 */
const SERVICE_INVENTORY_TICK = join(WORKTREE, '.ihui-agent', 'state', 'service-inventory-tick.ts')
const SERVICE_INVENTORY_LAST = join(WORKTREE, '.ihui-agent', 'state', 'service-inventory-last.json')
const SERVICE_INVENTORY_INTERVAL_MS = Number(
  process.env.IHUI_SERVICE_INVENTORY_INTERVAL_MS || 30 * 60 * 1000,
)
const SERVICE_INVENTORY_TIMEOUT_MS = Number(
  process.env.IHUI_SERVICE_INVENTORY_TIMEOUT_MS || 120_000,
)

export function auditServiceInventory(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = SERVICE_INVENTORY_INTERVAL_MS,
    tickFile = SERVICE_INVENTORY_TICK,
    lastFile = SERVICE_INVENTORY_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-service-inventory.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 服务清单:尺子脚本不在位(scripts/check-service-inventory.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
                timeout: SERVICE_INVENTORY_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    // --json 正文之后还会再打一行 `OK=… DRIFT=… FACE-RED=… UNJUDGED=…` 汇总;
    // 结论只认这一行 —— 它才是三态分桶的稳定出口,--json 只用来取漂移明细。
    const out = String(call.stdout || '')
    const lines = out.trimEnd().split(/\r?\n/)
    const tail = lines.length > 0 ? lines[lines.length - 1] : ''
    const m = /^OK=(\d+) DRIFT=(\d+) FACE-RED=(\d+) UNJUDGED=(\d+)/.exec(tail.trim())
    if (!m) {
      logger(
        `⚠️ 服务清单未产出结论(未判定,不记为已探测):rc=${call.status} ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    const [okCount, drift, faceRed, unjudged] = m.slice(1, 5).map(Number)
    let parsed = null
    try {
      parsed = JSON.parse(lines.slice(0, -1).join('\n'))
    } catch {
      /* 汇总行已取到;明细只影响信体可读性 */
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(
        lastFile,
        JSON.stringify(
          { at: new Date(now).toISOString(), ok: okCount, drift, faceRed, unjudged },
          null,
          1,
        ),
        'utf8',
      )
    } catch {
      /* 状态件写不掉只影响 --status 可见性,不影响判据 */
    }
    if (unjudged > 0) {
      logger(`ℹ️ 服务清单:未判定 ${unjudged} 项(取数通道或入库件不可读)⇒ 只写日志不喊人(§0.3)`)
      return { ran: true, judged: false, drift, unjudged }
    }
    if (drift > 0 && call.status !== 0) {
      const bad = (parsed && parsed.verdicts ? parsed.verdicts : [])
        .filter((v) => v.status === 'drift')
        .map((v) => `${v.name}=${((v.fields || []).map((f) => f.key) || []).join('+')}`)
      notify(
        '服务清单快照与注册表漂移(该闸门此前无自动派发点)',
        `读数:OK=${okCount} DRIFT=${drift} FACE-RED=${faceRed} UNJUDGED=${unjudged}\n` +
          `漂移项:${bad.slice(0, 12).join(' ｜ ') || '(尺子未给明细)'}${bad.length > 12 ? ` …共 ${bad.length} 枚` : ''}\n` +
          '尺子:scripts/check-service-inventory.mjs(只读注册表枚举 + 与入库清单逐字节对账)\n' +
          '取证:node scripts/check-service-inventory.mjs --json\n' +
          '出路:快照不得手改单条 —— 现读注册表后 `node scripts/check-service-inventory.mjs --snapshot > <临时文件>`,核对脱敏与跨机残留后覆写 scripts/data/service-inventory.json,再同步生产副本并复跑无 --snapshot 的对账。',
        { severity: 'warning', dedupKey: `service-inventory;drift=${drift}` },
      )
      logger(`❌ 服务清单漂移:${drift} 枚(已按身份去重发信)`)
      return { ran: true, judged: true, drift, unjudged: 0 }
    }
    if (drift > 0) {
      logger(
        `⚠️ 服务清单读数自相矛盾:DRIFT=${drift} 而 rc=${call.status}(正常应为非 0)⇒ 只报数不喊人`,
      )
      return { ran: true, judged: false, drift, unjudged: 0, why: '读数自相矛盾' }
    }
    logger(
      `✅ 服务清单:OK=${okCount} 条,drift=0${faceRed > 0 ? `(${faceRed} 条 FACE-RED 属仓内建服源债账,非本尺判据)` : ''}`,
    )
    return { ran: true, judged: true, drift: 0, unjudged: 0, faceRed }
  } catch (e) {
    logger('⚠️ 服务清单派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
    return { ran: false, why: '派发异常' }
  }
}

/**
 * drizzle 迁移链「文件 ↔ journal」双向对账的**常驻只读**巡检轮
 * (尺子 = `scripts/check-drizzle-journal-sync.mjs`,goal-b49 落地,2026-11-04 立)。
 *
 * 立因:本仓迁移链的「文件 ↔ journal」一致性此前**没有任何一面判据尺**(对侧 WorkBuddy 同型病灶更重也无尺)。
 * 首跑实测纠正了立因本身:席报"entries=364 / sql=366 / 2 枚孤儿"取自**落后于 HEAD 的工作树副本**,
 * HEAD blob 面现读 entries=366 与 sql=366 逐一对齐 ⇒ 那不是缺账,而是 §5b 的幻影漂移型。
 * 这一型恰好证明尺子必须**两面分判**(尺子头注 §取材面):缺陷结论只认 HEAD 面,盘面差记 diskLag 不定责。
 * 口径(§12e 恒红门禁令):**刻意不进提交链**——本尺量的是仓库/机器状态,把上一席的现场定责给下一席
 * 就是把恒红门装到提交口;本轮 warn-only:drift/unjudged 都只写日志与状态件、不发人通道邮件
 * (真 drift 那枚提交再同批接 notify,那时才谈"可整改性"§5e-1)。节流戳与尺子结论行(DRIZZLE-JOURNAL state=…)
 * 与 auditServiceInventory 同族;unjudged 不记绿也不冒红(§0.3)。
 */
const DRIZZLE_JOURNAL_TICK = join(WORKTREE, '.ihui-agent', 'state', 'drizzle-journal-sync-tick.ts')
const DRIZZLE_JOURNAL_LAST = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'drizzle-journal-sync-last.json',
)
const DRIZZLE_JOURNAL_INTERVAL_MS = Number(
  process.env.IHUI_DRIZZLE_JOURNAL_INTERVAL_MS || 30 * 60 * 1000,
)

export function auditDrizzleJournalSync(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DRIZZLE_JOURNAL_INTERVAL_MS,
    tickFile = DRIZZLE_JOURNAL_TICK,
    lastFile = DRIZZLE_JOURNAL_LAST,
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-drizzle-journal-sync.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 迁移链对账:尺子脚本不在位(scripts/check-drizzle-journal-sync.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
                timeout: 120_000, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              // 1=drift、2=unjudged:两种都不是"尺子坏了",结论整份在输出里
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    const out = String(call.stdout || '')
    const line = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find((l) => l.startsWith('DRIZZLE-JOURNAL state='))
    if (!line) {
      logger(
        `⚠️ 迁移链对账未产出结论行(未判定,不记绿):rc=${call.status} ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论行不可解析' }
    }
    const state = (line.match(/state=([a-z]+)/) || [])[1] ?? null
    try {
      writeFileSync(
        lastFile,
        JSON.stringify({ at: new Date(now).toISOString(), state, line }, null, 1),
        'utf8',
      )
    } catch {
      /* 状态件写不掉只影响 --status 可见性,不影响判据 */
    }
    if (state === 'ok') {
      logger(`✅ 迁移链对账:本轮 ok(${line.replace(/^DRIZZLE-JOURNAL /, '')})`)
      return { ran: true, judged: true, state }
    }
    if (state === 'drift') {
      // 点名明细走 --json 的 problems(stdout,稳定机读口);尺子的人读输出把明细打在 stderr,
      // 派发侧不依赖 stderr 的措辞(措辞改了不该让巡检轮哑)。
      let problems = []
      try {
        const jsonLine = out
          .split(/\r?\n/)
          .map((l) => l.trim())
          .find((l) => l.startsWith('{') && l.endsWith('}'))
        if (jsonLine) problems = JSON.parse(jsonLine).problems ?? []
      } catch {
        /* 明细解析不出不阻塞结论行 */
      }
      const names = problems.slice(0, 8).map((p) => '    · ' + String(p).slice(0, 160))
      logger(
        `⚠️ 迁移链对账:drift(${line.replace(/^DRIZZLE-JOURNAL /, '')})⇒ 只写日志不喊人(存量未归零,§12e;归零那枚提交同批接 notify)\n${names.join('\n')}`,
      )
      return { ran: true, judged: true, state }
    }
    logger(
      `ℹ️ 迁移链对账:未判定(${line.replace(/^DRIZZLE-JOURNAL /, '')})⇒ 不记绿也不冒红(§0.3),下轮照旧派发`,
    )
    return { ran: true, judged: false, state: state ?? 'no-state' }
  } catch (e) {
    logger('⚠️ 迁移链对账派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
    return { ran: false, why: '派发异常' }
  }
}

/**
 * 客户端会话回灌计划任务的**常驻**派发点(尺子 = `scripts/check-qoder-session-sync-task.mjs`,2026-10-31 立)。
 *
 * 两条腿共用同一把尺子与同一份派发逻辑,只差任务名/日志/文案(§0.6):
 * - qoder    : 登录态用 DPAPI 加密,服务身份(LocalSystem)读不到;
 * - workbuddy: 令牌密钥只在 WorkBuddy 主进程 inspector,服务身份同样看不到,且要求客户端在运行。
 * 两者的失效形态都是**安静** —— 池里那枚号照旧 healthy,直到票过期才发现没人续。
 * 判机器状态 ⇒ 刻意不进提交链(§12e),本函数是它们唯一调度器。
 * 未判定只写日志不喊人(§0.3);红项的出路直接给幂等重建命令(§5e-1 可整改性)。
 */
const CLIENT_SYNC_LEGS = {
  qoder: {
    label: 'Qoder',
    taskName: 'IHUI-Qoder-Session-Sync',
    logPath: 'D:\\DevEnv\\logs\\qoder-session-sync.log',
    title: 'Qoder 号池保活腿失效(本机会话不再回灌)',
    impact:
      '运营池里本机 Qoder 号不再自动回灌客户端新票,池侧只剩「票过期后兜底刷新」;' +
      '客户端长期不再续期时会掉号(池里其它 Qoder 号不受这条腿影响)。',
    hint: '若报 Qoder 数据目录缺失,先确认 Qoder 客户端已在 Administrator 会话登录',
    identityNote:
      'DPAPI 绑定登录用户,任务身份必须是 InteractiveToken;改成 S4U/服务账号结构上读不到凭据。',
  },
  workbuddy: {
    label: 'WorkBuddy',
    taskName: 'IHUI-WorkBuddy-Session-Sync',
    logPath: 'D:\\DevEnv\\logs\\workbuddy-session-sync.log',
    title: 'WorkBuddy 号池保活腿失效(本机会话不再回灌)',
    impact:
      '运营池里本机 WorkBuddy 号不再自动补「登录本机」配方三键;票面仍由池侧兜底,' +
      '但客户端换机/重登后配方会过期,转发侧拿不到正确设备画像。',
    hint: '该腿要求 WorkBuddy 客户端正在运行(令牌密钥只在主进程 inspector),先启动并登录 WorkBuddy',
    identityNote:
      'inspector 与登录态都绑定交互会话,任务身份必须是 InteractiveToken;S4U/服务账号看不到主进程。',
  },
}
const CLIENT_SYNC_INTERVAL_MS = Number(
  process.env.IHUI_CLIENT_SYNC_TASK_INTERVAL_MS ||
    process.env.IHUI_QODER_SYNC_TASK_INTERVAL_MS ||
    30 * 60 * 1000,
)
const CLIENT_SYNC_TIMEOUT_MS = Number(
  process.env.IHUI_CLIENT_SYNC_TASK_TIMEOUT_MS ||
    process.env.IHUI_QODER_SYNC_TASK_TIMEOUT_MS ||
    60_000,
)

export function auditClientSyncTask(kind, opts = {}) {
  const leg = CLIENT_SYNC_LEGS[kind]
  if (!leg) throw new Error(`unknown client sync kind: ${kind}`)
  const {
    now = Date.now(),
    intervalMs = CLIENT_SYNC_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', `${kind}-sync-task-tick.iso`),
    lastFile = join(WORKTREE, '.ihui-agent', 'state', `${kind}-sync-task-last.json`),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-qoder-session-sync-task.mjs')
  if (!existsSync(script)) {
    logger(
      `ℹ️ ${leg.label} 回灌任务存续:尺子脚本不在位(scripts/check-qoder-session-sync-task.mjs)⇒ 本轮跳过`,
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(
                process.execPath,
                [script, '--json', '--task', leg.taskName, '--log', leg.logPath],
                {
                  cwd: WORKTREE,
                  encoding: 'utf8',
                  windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                  timeout: CLIENT_SYNC_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                  maxBuffer: 1 << 20,
                  stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
                },
              )
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !parsed.dims || typeof parsed.dims !== 'object') {
      logger(
        `⚠️ ${leg.label} 回灌任务存续未产出结论(未判定,不记为已探测):rc=${call.status} ${(
          [call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)'
        )
          .split(/\r?\n/)[0]
          .slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响 --status 可见性,不影响告警本身 */
    }
    const breaches = Object.entries(parsed.dims).filter(([, d]) => String(d?.verdict) === 'breach')
    const unjudged = Object.entries(parsed.dims).filter(
      ([, d]) => String(d?.verdict) === 'unjudged',
    )
    if (breaches.length > 0) {
      // 身份 = 腿 + 违规维名集合(排序),读数/耗时/计数不进指纹 —— 否则每轮刷新都像新故障
      const dimNames = breaches
        .map(([k]) => k)
        .sort()
        .join(',')
      const detail = breaches
        .map(([k, d]) => `${k}: ${String(d?.reason || '')}${d?.reading ? ` (${d.reading})` : ''}`)
        .join('\n')
      notify(
        leg.title,
        `读数:\n${detail}\n` +
          `影响:${leg.impact}\n` +
          `尺子:scripts/check-qoder-session-sync-task.mjs(只读:计划任务 XML + 日志区段/新鲜度,不触库)\n` +
          `取证:node scripts/check-qoder-session-sync-task.mjs --json --task "${leg.taskName}" --log "${leg.logPath}"` +
          `(或读 .ihui-agent/state/${kind}-sync-task-last.json)\n` +
          `出路:① 幂等重建任务+pwsh -File scripts/setup-qoder-session-sync-task.ps1 -Kind ${kind} -RunNow;` +
          `② ${leg.hint};` +
          `③ 复跑上面的取证命令直到 overall=ok。\n` +
          `注意:${leg.identityNote}`,
        { severity: 'warning', dedupKey: `${kind};dims=${dimNames}` },
      )
      logger(`❌ ${leg.label} 回灌任务存续:${dimNames}(已按身份去重发信)`)
      return { ran: true, judged: true, breaches: breaches.length, unjudged: unjudged.length }
    }
    if (unjudged.length > 0) {
      logger(
        `ℹ️ ${leg.label} 回灌任务存续:未判定 —— ${unjudged
          .map(([k, d]) => `${k}:${String(d?.reason || '')}`)
          .join(';')
          .slice(0, 200)}`,
      )
      return { ran: true, judged: false, why: '未判定' }
    }
    logger(`✅ ${leg.label} 回灌任务存续:${Object.keys(parsed.dims).length} 维全绿`)
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    logger(
      `⚠️ ${leg.label} 回灌任务存续派发失败(不阻断其余守护): ` +
        String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

export function auditQoderSessionSyncTask(opts = {}) {
  return auditClientSyncTask('qoder', opts)
}

export function auditWorkbuddySessionSyncTask(opts = {}) {
  return auditClientSyncTask('workbuddy', opts)
}

/** 资产路径可达性 + 证书到期的**常驻**派发点(尺子 = `scripts/check-asset-path-health.mjs`,2026-10-28 立) */
const ASSET_PATH_TICK = join(WORKTREE, '.ihui-agent', 'state', 'asset-path-tick.ts')
const ASSET_PATH_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'asset-path-first.json')
const ASSET_PATH_LAST = join(WORKTREE, '.ihui-agent', 'state', 'asset-path-last.json')
const ASSET_PATH_INTERVAL_MS = Number(process.env.IHUI_ASSET_PATH_INTERVAL_MS || 6 * 60 * 60 * 1000)
const ASSET_PATH_TIMEOUT_MS = Number(process.env.IHUI_ASSET_PATH_TIMEOUT_MS || 120_000)

// 反馈闭环断点巡检(2026-10-28 立):闭环器件此前**没有任何自动调用者** ⇒ 链断了没人喊。
const FEEDBACK_CLOSURE_INTERVAL_MS = Number(
  process.env.IHUI_FEEDBACK_CLOSURE_INTERVAL_MS || 30 * 60 * 1000,
)
const FEEDBACK_CLOSURE_TIMEOUT_MS = Number(process.env.IHUI_FEEDBACK_CLOSURE_TIMEOUT_MS || 120_000)
const FEEDBACK_CLOSURE_WINDOW_MS = Number(
  process.env.IHUI_FEEDBACK_CLOSURE_WINDOW_MS || 48 * 60 * 60 * 1000,
)
const FEEDBACK_CLOSURE_TICK = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'feedback-loop-closure-tick.ts',
)
const FEEDBACK_CLOSURE_LAST = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'feedback-loop-closure-last.json',
)

// ── 源站回源鉴权守卫的存续哨兵(2026-10-30 立,尺子 = scripts/check-origin-guard-liveness.mjs)──
// 立因:守卫在 enforce 档下已实录拦下外部直连(现读 12h 内 40 个来源被拒),但全仓零条判据读 router
// 日志(`grep -r svc-web-router scripts/` 现读 0 命中)⇒ "有人正在试"与"守卫哪天被静默降档"都没人看。
// 为什么只喊降档、不喊数量:40 个/12h 属互联网背景扫描噪声,做进告警就是天天喊(§12e 恒红门同型);
// 而"档位不是 enforce"是二值事实且当场可整改(改 env + 重启)⇒ 符合 §5e-1 可整改性准入。
// 判机器状态 ⇒ 刻意不进提交链(§12e)。读数取进程**自述**而非 env:env 改了进程没重启是假绿。
const ORIGIN_GUARD_INTERVAL_MS = Number(
  process.env.IHUI_ORIGIN_GUARD_INTERVAL_MS || 6 * 60 * 60 * 1000,
)
const ORIGIN_GUARD_TICK = join(WORKTREE, '.ihui-agent', 'state', 'origin-guard-tick.iso')
const ORIGIN_GUARD_LAST = join(WORKTREE, '.ihui-agent', 'state', 'origin-guard-last.json')

export function auditOriginGuardLiveness(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = ORIGIN_GUARD_INTERVAL_MS,
    tickFile = ORIGIN_GUARD_TICK,
    lastFile = ORIGIN_GUARD_LAST,
    logger = log,
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-origin-guard-liveness.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 源站守卫存续:尺子不在位(scripts/check-origin-guard-liveness.mjs)⇒ 本轮跳过,不记为已巡检',
    )
    return { ran: false, why: '尺子不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    let call
    try {
      const out = execFileSync(process.execPath, [script, '--json'], {
        encoding: 'utf8',
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 120_000,
      })
      call = { status: 0, stdout: String(out || ''), stderr: '' }
    } catch (e) {
      call = {
        status: typeof e.status === 'number' ? e.status : 2,
        stdout: String(e.stdout || ''),
        stderr: String(e.stderr || e.message || ''),
      }
    }
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    const state = parsed?.liveness?.state
    if (typeof state !== 'string') {
      logger(
        `⚠️ 源站守卫存续未产出结论(未判定,不记为已巡检):rc=${call.status} ` +
          String([call.stderr, call.stdout].filter(Boolean).join(' ')).slice(0, 160),
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响发信本身 */
    }
    if (state === 'breach') {
      const mode = String(parsed?.liveness?.mode || '?')
      const p = parsed?.probes || {}
      notify(
        `源站回源鉴权已降档为 ${mode}(不再是 enforce)`,
        `router 最近一次启动自述 edgeGuard="${parsed?.liveness?.detail || mode}"(启动于 ${parsed?.liveness?.at || '?'})。\n` +
          '此刻任何知道源站 IP 的主体都能绕过 EdgeOne 直连,边缘限流与 DDoS 防护形同虚设。\n\n' +
          '整改次序:\n' +
          '  ① 查服务 env 的 IHUI_EDGE_SECRET_MODE / IHUI_EDGE_SECRET(值不外传):\n' +
          '     pwsh -c "(Get-ItemProperty \'HKLM:\\SYSTEM\\CurrentControlSet\\Services\\IHUI-WEB-ROUTER\\Parameters\').AppEnvironmentExtra"\n' +
          '  ② env 已对而档位仍低 ⇒ 进程没重启(改了不重读)⇒ nssm restart IHUI-WEB-ROUTER\n' +
          '  ③ 复跑尺子(它读进程自述而非 env,所以是唯一凭据):\n' +
          '     node scripts/check-origin-guard-liveness.mjs\n' +
          '  ④ 外网复验:不带回源头打源站 IP 应得 403\n\n' +
          `本窗口外部被拒来源 ${p.externalDistinct ?? '?'} 个 / 事件 ${p.events ?? '?'} 条(只报数,不喊人)。`,
        { severity: 'warning', dedupKey: `origin-guard:downgrade:${mode}` },
      )
      logger(`❌ 源站守卫存续:档位=${mode}(breach,已按身份去重发信)`)
      return { ran: true, judged: true, breaches: 1, mode }
    }
    if (state === 'unjudged') {
      logger(
        `ℹ️ 源站守卫存续:未判定 —— ${String(parsed?.liveness?.why || '(无原因)').slice(0, 200)}`,
      )
      return { ran: true, judged: false, why: '未判定' }
    }
    const p2 = parsed?.probes || {}
    logger(
      `✅ 源站守卫存续:enforce 在位(启动自述 ${parsed?.liveness?.at || '?'});` +
        `24h 外部被拒来源 ${p2.externalDistinct ?? '?'} 个(只报数)${parsed?.truncated ? ' [尾部截断]' : ''}`,
    )
    return { ran: true, judged: true, breaches: 0, externalDistinct: p2.externalDistinct ?? 0 }
  } catch (e) {
    logger(
      '⚠️ 源站守卫存续派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

export function auditAssetPathHealth(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = ASSET_PATH_INTERVAL_MS,
    tickFile = ASSET_PATH_TICK,
    firstFile = ASSET_PATH_FIRST,
    lastFile = ASSET_PATH_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-asset-path-health.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 资产路径健康:尺子脚本不在位(scripts/check-asset-path-health.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: ASSET_PATH_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !['ok', 'breach', 'warn', 'unjudged'].includes(parsed.verdict)) {
      logger(
        `⚠️ 资产路径健康未产出结论(未判定,不记为已探测):rc=${call.status} ${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').split(/\r?\n/)[0].slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响告警本身 */
    }
    const missing = Array.isArray(parsed?.env?.missing) ? parsed.env.missing : []
    const certErr = Number(parsed?.certs?.error || 0)
    const certWarn = Number(parsed?.certs?.warning || 0)
    if (parsed.verdict === 'breach') {
      // 身份按"断链数 + 证书错误数 + 持续档"折叠:具体路径会随整改位移,写进身份就是风暴
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      const lines = missing.slice(0, 12).map((m) => `· ${m.file}:${m.line} ${m.key} -> ${m.path}`)
      if (missing.length > 12) lines.push(`· …另 ${missing.length - 12} 条(计数已含)`)
      notify(
        `生产资产断链:${missing.length} 条路径不可达 / 证书错误 ${certErr}`,
        `断链清单(.env 指向的文件/目录在当前主机不在位):\n${lines.join('\n') || '(无)'}\n证书:ok=${parsed?.certs?.ok ?? 'n/a'} warn=${certWarn} err=${certErr}\n尺子:scripts/check-asset-path-health.mjs(只读,不打印值,证书到期委托 cert-expiry-check.mjs)\n取证:node scripts/check-asset-path-health.mjs --json(或读 .ihui-agent/state/asset-path-last.json)\n出路:按清单把键值改到真实位置(盘符迁移/同步盘换盘最常见),改完复跑上面那条命令;运行时改了 .env 需重启对应服务才生效。`,
        {
          severity: 'warning',
          dedupKey: `verdict=breach;missing=${alertCountTier(missing.length)};certErr=${alertCountTier(certErr)};held=${held.tier}`,
        },
      )
      logger(`❌ 资产路径断链 ${missing.length} 条 / 证书错误 ${certErr}(已按身份去重发信)`)
      return { ran: true, judged: true, breaches: 1, missing: missing.length, certErr }
    }
    if (parsed.verdict === 'warn') {
      logger(
        `⚠️ 资产路径健康报数(不判红):${String(parsed.why || `证书临近到期 ${certWarn} 张`).slice(0, 180)}`,
      )
      clearUndeterminedStreak(firstFile)
      return { ran: true, judged: true, breaches: 0, warns: 1 }
    }
    if (parsed.verdict === 'unjudged') {
      // 未判定既不续命也不清零(§0.3);取不到输入不等于坏
      logger(`ℹ️ 资产路径健康:未判定 —— ${String(parsed.why || '(无原因)').slice(0, 200)}`)
      return { ran: true, judged: false, why: '未判定' }
    }
    clearUndeterminedStreak(firstFile)
    logger(
      `✅ 资产路径健康:${parsed?.env?.scanned?.length ?? 0} 份 env 全部可达,证书 ok=${parsed?.certs?.ok ?? 'n/a'}`,
    )
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    logger(
      '⚠️ 资产路径健康派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/** 生产依赖漏洞巡检的**常驻**派发点(尺子 = `scripts/check-prod-dep-advisories.mjs`,2026-10-29 立) */
const PROD_DEP_TICK = join(WORKTREE, '.ihui-agent', 'state', 'prod-dep-audit-tick.ts')
const PROD_DEP_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'prod-dep-audit-first.json')
const PROD_DEP_LAST = join(WORKTREE, '.ihui-agent', 'state', 'prod-dep-audit-last.json')
// 6h 一次:新 CVE 的发现延迟上限就是它。快照本身有 30 天宽限,6h 远快于宽限 ⇒
// 正常路径下不会走到「快照过期才想起刷新」,那条只是兜底。
const PROD_DEP_INTERVAL_MS = Number(process.env.IHUI_PROD_DEP_INTERVAL_MS || 6 * 60 * 60 * 1000)
// 实测 `pnpm audit --registry` 6.8s;给 3 分钟余量覆盖网络抖动与首次冷启动。
const PROD_DEP_TIMEOUT_MS = Number(process.env.IHUI_PROD_DEP_TIMEOUT_MS || 180_000)

/**
 * 生产依赖漏洞巡检(2026-10-29 立)。
 *
 * 立因:守门 260 只在提交链/全量档判,而**提交链不会因为「上游发了新 CVE」而触发** ——
 * 没有这个派发点,新 CVE 要等到下一个人恰好提交且恰好跑全量档才会被发现,等于没守。
 *
 * 判定语义照抄资产路径那条(同族):
 *   · red ⇒ 发信(critical):生产可达的 critical/high 出现未豁免项;
 *   · warn ⇒ 发信(warning):豁免临期(30 天内到期)—— 到期本身不是错,「到期没人知道」才是;
 *   · unjudged ⇒ **只写日志不喊人**(§0.3):网络不通/registry 抽风不是缺陷,喊了就是狼来了;
 *   · clean ⇒ 清未判定连击。
 */
export function auditProdDepAdvisories(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = PROD_DEP_INTERVAL_MS,
    tickFile = PROD_DEP_TICK,
    firstFile = PROD_DEP_FIRST,
    lastFile = PROD_DEP_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-prod-dep-advisories.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 生产依赖审计:尺子脚本不在位(scripts/check-prod-dep-advisories.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: PROD_DEP_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !['clean', 'red', 'warn', 'unjudged'].includes(parsed.verdict)) {
      logger(
        `⚠️ 生产依赖审计未产出结论(未判定,不记为已探测):rc=${call.status} ${(
          [call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)'
        )
          .split(/\r?\n/)[0]
          .slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响告警本身 */
    }

    if (parsed.verdict === 'red') {
      const red = Array.isArray(parsed.red) ? parsed.red : []
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      const lines = red
        .slice(0, 12)
        .map(
          (r) =>
            `· ${r.module} [${r.severity}] ${r.kind}${r.patched ? ` 修复版:${r.patched}` : ''}`,
        )
      if (red.length > 12) lines.push(`· …另 ${red.length - 12} 条(计数已含)`)
      notify(
        `生产依赖出现未豁免的 critical/high:${red.length} 条`,
        `生产可达的 critical/high 必须为 0。当前未豁免项:\n${lines.join('\n') || '(无)'}\n\n` +
          `尺子:scripts/check-prod-dep-advisories.mjs(守门 260)\n` +
          `取证:node scripts/check-prod-dep-advisories.mjs --json(或读 .ihui-agent/state/prod-dep-audit-last.json)\n` +
          `出路只有两条:① 升级到修复版;② 确属运行时不可达 ⇒ 在 scripts/data/dep-audit-policy.json 加 waiver\n` +
          `(三要素 module/reason/expiresAt,reason 必须写清「为什么这个漏洞 API 不可达」,并给硬证据)。`,
        {
          severity: 'critical',
          dedupKey:
            `verdict=red;n=${alertCountTier(red.length)};` +
            `mods=${red
              .slice(0, 3)
              .map((r) => r.module)
              .sort()
              .join(',')};held=${held.tier}`,
        },
      )
      logger(`❌ 生产依赖:未豁免 critical/high ${red.length} 条(已按身份去重发信)`)
      return { ran: true, judged: true, breaches: red.length }
    }

    if (parsed.verdict === 'warn') {
      const soon = Array.isArray(parsed.expiringSoon) ? parsed.expiringSoon : []
      notify(
        `依赖豁免临期:${soon.map((s) => `${s.module}(${s.daysLeft}天)`).join(', ') || '若干枚'}`,
        `以下豁免将在 30 天内到期。到期当天守门 260 会转红,而那时没人记得当初验的是什么:\n` +
          soon.map((s) => `· ${s.module} → ${s.expiresAt}(剩 ${s.daysLeft} 天)`).join('\n') +
          `\n\n处置:重新验证「该漏洞 API 仍不可达」并把 expiresAt 顺延,或直接升级依赖到修复版后删掉豁免。\n` +
          `政策文件:scripts/data/dep-audit-policy.json`,
        {
          severity: 'warning',
          dedupKey: `verdict=warn;soon=${soon
            .map((s) => s.module)
            .sort()
            .join(',')}`,
        },
      )
      logger(`⚠️ 依赖豁免临期 ${soon.length} 枚(不判红,已发提醒)`)
      clearUndeterminedStreak(firstFile)
      return { ran: true, judged: true, breaches: 0, warns: 1 }
    }

    if (parsed.verdict === 'unjudged') {
      // 未判定既不续命也不清零(§0.3);取不到输入不等于坏,不喊人
      logger(`ℹ️ 生产依赖审计:未判定 —— ${String(parsed.why || '(无原因)').slice(0, 200)}`)
      return { ran: true, judged: false, why: '未判定' }
    }

    clearUndeterminedStreak(firstFile)
    logger(
      `✅ 生产依赖:未豁免 0 条,豁免 ${(parsed.waived || []).length} 枚,` +
        `构建链存量 ${parsed.devOnlyTotal || 0} 条(只报数,不拦)`,
    )
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    logger(
      '⚠️ 生产依赖审计派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

export function auditFeedbackLoopClosure(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = FEEDBACK_CLOSURE_INTERVAL_MS,
    windowMs = FEEDBACK_CLOSURE_WINDOW_MS,
    tickFile = FEEDBACK_CLOSURE_TICK,
    lastFile = FEEDBACK_CLOSURE_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'feedback-loop-status.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 反馈闭环巡检:尺子脚本不在位(scripts/feedback-loop-status.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
  } catch {
    /* 刻度写不掉不影响判据本身 */
  }
  const call =
    typeof runner === 'function'
      ? runner()
      : (() => {
          try {
            const out = execFileSync(process.execPath, [script, '--commits', '300', '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
              timeout: FEEDBACK_CLOSURE_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 23,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
            })
            return { status: 0, stdout: String(out || ''), stderr: '' }
          } catch (e) {
            return {
              status: typeof e.status === 'number' ? e.status : 2,
              stdout: String(e.stdout || ''),
              stderr: String(e.stderr || e.message || ''),
            }
          }
        })()
  const jsonLine = String(call.stdout || '')
    .split(/\r?\n/)
    .find((l) => l.trim().startsWith('{'))
  let parsed = null
  try {
    parsed = jsonLine ? JSON.parse(jsonLine) : null
  } catch {
    parsed = null
  }
  if (!parsed || !Array.isArray(parsed.incidents)) {
    logger(
      `⚠️ 反馈闭环巡检未产出结论(未判定,不记为已探测):rc=${call.status} ${(
        [call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)'
      )
        .split(/\r?\n/)[0]
        .slice(0, 140)}`,
    )
    return { ran: true, judged: false, why: '结论不可解析' }
  }
  const ORDER = ['perceived', 'ticketed', 'dispatched', 'fixed', 'deployed', 'verified']
  const DONE = new Set(['yes', 'bypassed', 'skip', 'not-requested'])
  const stuck = []
  for (const inc of parsed.incidents) {
    if (!inc || typeof inc !== 'object') continue
    if (inc.status === 'verified' || inc.status === 'rolled_back') continue
    const stages = inc.stages || {}
    // §T5:建单未落地(ticketed=undetermined,即 dry-run/skip/undetermined 登记残留)≠ 真"链路停滞待处理",
    // 跳过 —— 否则 guardian 自己产的 dry-run 登记残留会反复报"反馈闭环卡住"(见 deploy-feedback-ledger 的 dry-run 行)
    if (String(stages.ticketed ?? '') === 'undetermined') continue
    const at = inc.evidence?.feedbackAt || inc.evidence?.signalAt || ''
    const t = Date.parse(at)
    if (!Number.isFinite(t) || !(now - t > windowMs)) continue // 处置窗口内:先给人时间
    const stage = ORDER.find((k) => !DONE.has(String(stages[k] ?? ''))) || '(未达成)'
    stuck.push({
      identity: String(inc.identity || '(无身份)'),
      stage,
      why: String(inc.why || '').slice(0, 160),
    })
  }
  const summary = parsed.summary || {}
  try {
    mkdirSync(dirname(lastFile), { recursive: true })
    writeFileSync(
      lastFile,
      JSON.stringify(
        {
          at: new Date(now).toISOString(),
          incidents: summary.incidents ?? null,
          closed: summary.closed ?? null,
          open: summary.open ?? null,
          undetermined: summary.undetermined ?? null,
          stuck,
        },
        null,
        1,
      ),
      'utf8',
    )
  } catch {
    /* 状态件写不掉只影响可见性,不影响告警本身 */
  }
  if (stuck.length === 0) {
    logger(
      `✅ 反馈闭环巡检:${summary.incidents ?? 0} 条事故无超窗卡点(closed=${summary.closed ?? 0} open=${summary.open ?? 0} undetermined=${summary.undetermined ?? 0})`,
    )
    return { ran: true, red: 0, stuck: [] }
  }
  const hours = Math.round(windowMs / 3600_000)
  const keys = stuck.map((s) => `${s.identity}@${s.stage}`)
  notify(
    // 名字不带条数(条数进正文):每多一条卡点就是新身份 ⇒ 30 分钟一轮会把窗口绕成虚设;
    // 身份取稳定族名,降噪交给族策略(feedback-loop-backlog)。
    `反馈闭环卡住超 ${hours}h`,
    `本次 ${stuck.length} 条事故在处置窗口(${hours} 小时)之后仍卡在同一段,链路没有推进:\n` +
      stuck.map((s) => `· ${s.identity} ⇒ ${s.why || `断在 ${s.stage}`}`).join('\n'),
    { severity: 'warning', now, dedupKey: 'feedback-loop-backlog' },
  )
  logger(
    `⚠️ 反馈闭环巡检:${stuck.length} 条超窗卡点(${keys.slice(0, 3).join(' / ')}${keys.length > 3 ? ' …' : ''})`,
  )
  return { ran: true, red: stuck.length, stuck }
}

/**
 * 逐字回潮的**常驻**派发点(尺子 = `scripts/check-verbatim-resurrection.mjs`,2026-10-29 立)。
 * 立因 = 当天入库的一枚对象空间嫁接(`1fe3a2b42d`)把 9 枚"祖先已被显式删除"的路径带回主线,其中
 * `mirror-to-cn.yml` 与被删那份逐字节相同;而全链没有一道门为此响过 —— 守门 168 的 `auditMerge()`
 * 要求 ≥2 个父(单父落进它自己的"未判定"档),旁路落地走 commit-tree 结构上不跑钩子,守门 238 的射程
 * 是 10 个文档不含 workflow 本体。三个盲区叠在一起 = 这型**永远不会被提交链看见**,所以班次只能挂在
 * 这个"看得见一切面"的常驻进程上(按 §12e 它是只读尺子,刻意不进提交链)。
 *
 * 三态:hits>0 发信(身份按条数档折叠,具体靶名进正文不进身份,守门 224)、未判定只写日志不喊人
 * (§0.3,既不续命也不清零)、零命中才清连击。
 */
const VERBATIM_TICK = join(WORKTREE, '.ihui-agent', 'state', 'verbatim-resurrection-tick.ts')
const VERBATIM_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'verbatim-resurrection-first.json')
const VERBATIM_LAST = join(WORKTREE, '.ihui-agent', 'state', 'verbatim-resurrection-last.json')
const VERBATIM_INTERVAL_MS = Number(process.env.IHUI_VERBATIM_INTERVAL_MS || 6 * 60 * 60 * 1000)
const VERBATIM_WINDOW = Number(process.env.IHUI_VERBATIM_WINDOW || 300)
const VERBATIM_TIMEOUT_MS = Number(process.env.IHUI_VERBATIM_TIMEOUT_MS || 600_000)

export function auditVerbatimResurrection(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = VERBATIM_INTERVAL_MS,
    tickFile = VERBATIM_TICK,
    firstFile = VERBATIM_FIRST,
    lastFile = VERBATIM_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-verbatim-resurrection.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 逐字回潮巡检:尺子脚本不在位(scripts/check-verbatim-resurrection.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(
                process.execPath,
                [script, '--json', '--window', String(VERBATIM_WINDOW)],
                {
                  cwd: WORKTREE,
                  encoding: 'utf8',
                  windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                  timeout: VERBATIM_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                  maxBuffer: 1 << 22,
                  stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
                },
              )
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !Array.isArray(parsed.hits) || !Array.isArray(parsed.undetermined)) {
      logger(
        `⚠️ 逐字回潮未产出结论(未判定,不记为已探测):rc=${call.status} ` +
          `${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').slice(0, 200)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响告警本身 */
    }
    const hits = parsed.hits
    const und = parsed.undetermined
    if (hits.length > 0) {
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      // 明细先算好再进正文:嵌套 .map 的独立 `)` 会让 §E 派发点审计把选项块截断(identity 被读成缺失)
      const hitLines = hits
        .slice(0, 10)
        .map(
          (h) =>
            `· ${h.path} —— ${String(h.why || '').slice(0, 60)}(删于 ${(h.deletedBy || '').slice(0, 11)},加回于 ${(h.addedBy || '').slice(0, 11)})`,
        )
        .join('\n')
      notify(
        // 名里不带枚数(§5e-3 同型回潮,2026-11-10 收口):枚数已在 dedupKey 的 hits= 档位里,
        // 写进标题会让 8→2 这种自然回落也换一枚新身份、当场重寄一封。
        '逐字回潮:"祖先已声明删除"的路径仍在面上',
        `尺子 = scripts/check-verbatim-resurrection.mjs(被审面 ${parsed.ref},窗口 ${parsed.window})。本轮命中 ${hits.length} 枚。\n` +
          '每条给出"加回于哪枚 ← 删除于哪枚";逐条读过两侧内容后二选一:\n' +
          '  ① 就地再摘一次:LAND_REMOVE_PATHS="<路径>" LAND_MSG="chore(retire): …" node scripts/object-space-land.mjs\n' +
          '  ② 确应保留:在 scripts/data/deletion-survival-allowlist.json 登记 path+reason+reviewBy(会到期)\n' +
          hitLines +
          (hits.length > 10 ? `\n… 其余 ${hits.length - 10} 条见 ${lastFile}` : ''),
        {
          severity: 'warning',
          dedupKey: `verbatim;hits=${alertCountTier(hits.length)};held=${held.tier}`,
        },
      )
      logger(`❌ 逐字回潮:${hits.length} 条活命中(已按身份去重发信)`)
      return { ran: true, judged: true, hits: hits.length }
    }
    if (und.length > 0) {
      // 未判定既不续命也不清零(§0.3):取证取不到不是"没有回潮"
      logger(`ℹ️ 逐字回潮:未判定 ${und.length} 维 —— ${String(und[0] || '').slice(0, 200)}`)
      return { ran: true, judged: false, undetermined: und.length }
    }
    clearUndeterminedStreak(firstFile)
    logger(
      `✅ 逐字回潮:零命中(提交 ${parsed.commits} 枚 / 在面候选 ${parsed.candidates} 条 / 台账 ${parsed.allowEntries} 条)`,
    )
    return { ran: true, judged: true, hits: 0 }
  } catch (e) {
    logger('⚠️ 逐字回潮派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
    return { ran: false, why: '派发异常' }
  }
}

/**
 * AASA(apple-app-site-association)公网健康的**常驻**派发点(尺子 = `scripts/check-aasa-public-health.mjs`,
 * 2026-10-29 立)。立因:这台尺子造出来时没人按时跑它 —— 只接了 `pnpm check:aasa-health` 一个手工入口,
 * 而它判的是"公网两腿能不能取到与单源同构的 AASA",属机主面之外唯一可自动守的那半格
 * (UniversalLink 控制台填写那一半仍归机主)。按 §12e 它是只读尺子,刻意不进提交链,唯一调度器就是这里。
 *
 * 三态语义照抄资产路径那台:breach 发信、warn 只报数、unjudged 既不续命也不清零(§0.3)、ok 清零。
 * 身份按"breach 条数档"折叠:`alertCountTier` 管计数,具体靶名会随整改位移,写进身份就是风暴(守门 224)。
 */
const AASA_TICK = join(WORKTREE, '.ihui-agent', 'state', 'aasa-health-tick.ts')
const AASA_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'aasa-health-first.json')
const AASA_LAST = join(WORKTREE, '.ihui-agent', 'state', 'aasa-health-last.json')
const AASA_INTERVAL_MS = Number(process.env.IHUI_AASA_INTERVAL_MS || 6 * 60 * 60 * 1000)
const AASA_TIMEOUT_MS = Number(process.env.IHUI_AASA_TIMEOUT_MS || 120_000)

export function auditAasaPublicHealth(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = AASA_INTERVAL_MS,
    tickFile = AASA_TICK,
    firstFile = AASA_FIRST,
    lastFile = AASA_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-aasa-public-health.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ AASA 公网健康:尺子脚本不在位(scripts/check-aasa-public-health.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: AASA_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    if (!parsed || !['ok', 'breach', 'warn', 'unjudged'].includes(parsed.verdict)) {
      logger(
        `⚠️ AASA 公网健康未产出结论(未判定,不记为已探测):rc=${call.status} ` +
          `${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').slice(0, 200)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响告警本身 */
    }
    const breach = Array.isArray(parsed?.breach) ? parsed.breach : []
    if (parsed.verdict === 'breach') {
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      notify(
        `AASA 公网健康 breach:${breach.length} 维不达标`,
        `不达标维(逐条来自尺子 JSON 的 breach 数组):\n${
          breach
            .slice(0, 10)
            .map((b) => `· ${b}`)
            .join('\n') || '(无)'
        }`,
        {
          severity: 'warning',
          dedupKey: `verdict=breach;breach=${alertCountTier(breach.length)};held=${held.tier}`,
        },
      )
      logger(`❌ AASA 公网健康 breach ${breach.length} 维(已按身份去重发信)`)
      return { ran: true, judged: true, breaches: breach.length }
    }
    if (parsed.verdict === 'warn') {
      logger(`⚠️ AASA 公网健康报数(不判红):${String(parsed.why || '有机主面待办').slice(0, 180)}`)
      clearUndeterminedStreak(firstFile)
      return { ran: true, judged: true, breaches: 0, warns: 1 }
    }
    if (parsed.verdict === 'unjudged') {
      // 未判定既不续命也不清零(§0.3);取不到输入不等于坏,更不等于好
      logger(`ℹ️ AASA 公网健康:未判定 —— ${String(parsed.why || '(无原因)').slice(0, 200)}`)
      return { ran: true, judged: false, why: '未判定' }
    }
    clearUndeterminedStreak(firstFile)
    logger(
      `✅ AASA 公网健康:${Array.isArray(parsed?.legs) ? parsed.legs.length : 0} 腿可达且与单源同构`,
    )
    return { ran: true, judged: true, breaches: 0, unjudged: 0 }
  } catch (e) {
    logger(
      '⚠️ AASA 公网健康派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

// ─── App 内更新卡「latest 行」对账(2026-10-30 接线,Y-14;尺子本体 2026-10-29 立) ───
const APP_VER_TICK = join(WORKTREE, '.ihui-agent', 'state', 'app-version-latest-tick.ts')
const APP_VER_STATE_DIR = join(WORKTREE, '.ihui-agent', 'state')
/**
 * 逐端各写一份 first/last 状态件:两端的红是两件事(android 缺行时 iOS 未必缺,反之亦然),
 * 共用一本账会把另一端的连欠时长洗掉 —— 抑制窗因此失去终态(§5e-1 同族教训)。
 */
export function appVersionStateFiles(platform) {
  return {
    firstFile: join(APP_VER_STATE_DIR, `app-version-latest-first-${platform}.json`),
    lastFile: join(APP_VER_STATE_DIR, `app-version-latest-last-${platform}.json`),
  }
}
/**
 * 尺子按端档案(PLATFORM_PROFILES)决定探针该当回什么类型 ⇒ 派发面也必须按端各跑一次。
 * 只跑 android 的话,iOS 那条 latest 行(2026-11-03 上架)写错版本、站点腿回旧包都无人看见。
 */
export const APP_VER_PLATFORMS = ['android', 'ios']
const APP_VER_MAIL_LABELS = { android: '安卓包(apk)', ios: 'iOS 包(ipa)' }
const APP_VER_INTERVAL_MS = Number(
  process.env.IHUI_APP_VERSION_LATEST_INTERVAL_MS || 6 * 60 * 60 * 1000,
)
const APP_VER_TIMEOUT_MS = Number(process.env.IHUI_APP_VERSION_LATEST_TIMEOUT_MS || 120_000)

/**
 * App 内更新卡「latest 行」对账的**单端**执行腿(尺子 = `scripts/check-app-version-latest.mjs`)。
 * 节流、"尺子在不在位"与逐端循环都归外层 `auditAppVersionLatest`(其头注在本文件下方);
 * 这里只管"跑一端、读那一端的结论、按端发信、写那一端的状态件"。
 */
export function auditAppVersionPlatform(opts = {}) {
  const {
    platform = 'android',
    now = Date.now(),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
    firstFile = appVersionStateFiles(platform).firstFile,
    lastFile = appVersionStateFiles(platform).lastFile,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-app-version-latest.mjs')
  if (!existsSync(script)) {
    logger(
      `ℹ️ App 更新卡对账(${platform}):尺子脚本不在位(scripts/check-app-version-latest.mjs)⇒ 本轮跳过,不记为已探测`,
    )
    return { platform, ran: false, why: '尺子脚本不在位' }
  }
  try {
    const call =
      typeof runner === 'function'
        ? runner({ platform })
        : (() => {
            try {
              const out = execFileSync(
                process.execPath,
                [script, '--json', '--platform', platform],
                {
                  cwd: WORKTREE,
                  encoding: 'utf8',
                  windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                  timeout: APP_VER_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                  maxBuffer: 1 << 22,
                  stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
                },
              )
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    // 尺子的 `state` 三态(pass/fail/undetermined)与退出码 0/1/2 同源;读 state 不读退出码,
    // 因为 exit 1 也可能夹带"有红项 + 有未判定"的混合结论,退出码折不出红几条。
    if (!parsed || !['pass', 'fail', 'undetermined'].includes(parsed.state)) {
      logger(
        `⚠️ App 更新卡对账(${platform})未产出结论(未判定,不记为已探测):rc=${call.status} ` +
          `${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').slice(0, 200)}`,
      )
      return { platform, ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性,不影响告警本身 */
    }
    const label = APP_VER_MAIL_LABELS[platform] ?? platform
    const red = Array.isArray(parsed.red) ? parsed.red : []
    if (parsed.state === 'fail') {
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      notify(
        `App 更新卡取不到${label}:latest 行对账红 ${red.length} 项`,
        [
          `线上 GET /api/app-version/latest?platform=${platform} 的只读对账不达标(逐条来自尺子 JSON 的 red 数组):`,
          ...red.slice(0, 10).map((r) => `· ${r?.id ?? '?'}: ${r?.detail ?? ''}`),
          '',
          '可整改的那一步(登记器物已在仓内,幂等,默认 dry-run;--platform 换成出问题的那一端):',
          `  node scripts/register-app-version-latest.mjs --platform ${platform}                      # 先看计划`,
          `  node scripts/register-app-version-latest.mjs --apply --via api --admin-token "<管理员JWT>" --platform ${platform}`,
          '属 OWNER-ONLY:requireAdmin 只认人用 JWT;或在生产机上走 --via db。不得手改生产库。',
          '若是"行是对的、腿上是旧包"这一型,该动的是发布器(publish-mobile-apk.mjs / publish-mobile-ipa.mjs),不是登记表。',
        ].join('\n'),
        {
          severity: 'warning',
          // 端名必须进身份:android 红与 ios 红是两件事,共一条 key 会让第二端永远收不到信(§5e-3)。
          dedupKey: `platform=${platform};verdict=fail;red=${alertCountTier(red.length)};held=${held.tier}`,
        },
      )
      logger(`❌ App 更新卡对账(${platform})红 ${red.length} 项(已按身份去重发信)`)
      return { platform, ran: true, judged: true, reds: red.length }
    }
    if (parsed.state === 'undetermined') {
      // 未判定既不续命也不清零(§0.3):取不到输入既不是坏也不是好
      // 〔Y-14b 裁决@2026-10-31:本档**刻意不升**为喊人,按 §5e-1 可整改性准入逐条判过——
      //   ① undetermined 的残余成因(公网抖动/尺子超时/临时 DNS)收信人能做的只有"等窗口重跑",
      //      而这已由本巡检 6h 节流自动做掉,再发信不改变任何动作;
      //   ② 真正"公网腿自己断了"那型已有专哨(auditPublicPathProbe / check-tunnel-leg-health /
      //      auditAasaPublicHealth),这里再推 = 同一故障双身份风暴(§5e-3);
      //   ③ 本票实体整改面(android latest 行缺失)已从"等对账发现"前移为发布链当场拦截:
      //      publish-mobile-apk.mjs 登记腿不落地即非零退出并点名唯一整改命令(Y-14 根因修复),
      //      故 fail→发信 这腿维持原样作为兜底即可,升 undetermined 没有增量可整改面。〕
      const un = Array.isArray(parsed.undetermined) ? parsed.undetermined.length : 0
      logger(
        `ℹ️ App 更新卡对账(${platform}):未判定 ${un} 项 —— 不喊人(网络抖动不是缺陷;裁决见上,§5e-1)`,
      )
      return { platform, ran: true, judged: false, undetermined: un }
    }
    clearUndeterminedStreak(firstFile)
    logger(`✅ App 更新卡对账(${platform}):latest 行在位且下载地址指向自有腿`)
    return { platform, ran: true, judged: true, reds: 0 }
  } catch (e) {
    logger(
      `⚠️ App 更新卡对账(${platform})派发失败(不阻断其余守护): ` +
        String((e && e.message) || e).slice(0, 160),
    )
    return { platform, ran: false, why: '派发异常' }
  }
}

/**
 * App 内更新卡「latest 行」对账的**常驻**派发点(尺子 = `scripts/check-app-version-latest.mjs`)。
 *
 * 立因(Y-14,2026-10-30):那把尺子 2026-10-29 造好当天,五处权威点零命中、本守护也不调度 ——
 * 线上 `GET /api/app-version/latest?platform=android` 回 `{"data":{}}` 这件事没有任何器物在盯。
 * 用户侧表现是「更新卡没有可点的下载按钮」,监控侧却永远是一条 200;§0.9「造好没装车 = 没有」。
 *
 * 按 §12e 它**刻意不进提交链**:判的是公网端点与线上表里的数据,提交者结构上改不了那一格,
 * 挂上即恒堵门。唯一调度器就是这里;手工入口 = `node scripts/check-app-version-latest.mjs`。
 *
 * 逐端各跑一次(2026-11-03 补):尺子的第③条按 `PLATFORM_PROFILES` 判 Content-Type,iOS 也上了
 * 自有站点腿 ⇒ 只跑 android 等于给 iOS 那条新行留了一格无人看。**一次节流窗口 = 全部端各一遍**,
 * 节流戳共用(加端不改变发信频次),状态件与告警身份按端分开。
 *
 * 三态:fail 发信(正文给**可整改的那一步** —— 登记器物 `register-app-version-latest.mjs`
 * 已在仓内;它属 OWNER-ONLY:`requireAdmin` 只认人用 JWT,或生产机上走 `--via db`)、
 * undetermined 只写日志不喊人(§0.3 网络抖动不是缺陷)、pass 清欠账。
 * 身份按红项条数档折叠(守门 224):具体项名会随整改位移,写死进 dedupKey 就是下一场风暴。
 */
export function auditAppVersionLatest(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = APP_VER_INTERVAL_MS,
    tickFile = APP_VER_TICK,
    platforms = APP_VER_PLATFORMS,
    stateFilesFor = appVersionStateFiles,
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  if (!Array.isArray(platforms) || platforms.length === 0) {
    logger('⚠️ App 更新卡对账:端清单为空 ⇒ 本轮未判定(不得用"没有端"冒充"全部端已探测")')
    return { ran: false, judged: false, why: '端清单为空' }
  }
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-app-version-latest.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ App 更新卡对账:尺子脚本不在位(scripts/check-app-version-latest.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, judged: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
  } catch (e) {
    // 节流戳写不掉 ⇒ 下一轮还会再来一遍;继续跑,但如实记下(不冒充"已探测")
    logger('⚠️ App 更新卡对账:节流戳写不掉(' + String((e && e.message) || e).slice(0, 80) + ')')
  }
  const per = []
  for (const platform of platforms) {
    const sf = stateFilesFor(platform)
    per.push(
      auditAppVersionPlatform({
        platform,
        now,
        logger,
        notify,
        runner,
        firstFile: sf.firstFile,
        lastFile: sf.lastFile,
      }),
    )
  }
  const reds = per.reduce((n, r) => n + (typeof r.reds === 'number' ? r.reds : 0), 0)
  const undetermined = per.reduce(
    (n, r) => n + (typeof r.undetermined === 'number' ? r.undetermined : 0),
    0,
  )
  const judged = per.every((r) => r.judged === true)
  logger(
    `ℹ️ App 更新卡对账本轮:${per.map((r) => `${r.platform}=${r.judged === true ? (r.reds ? `红${r.reds}` : '绿') : '未判定'}`).join(' ')}(红合计 ${reds} / 未判定合计 ${undetermined})`,
  )
  return { ran: true, judged, reds, undetermined, per }
}

/**
 * 桌面版"发现射程"巡检(2026-11-02 立;尺子 = `scripts/check-desktop-release-discovery-budget.mjs`)。
 *
 * 治的是"以后还会翻不到"这一格:运行期解析桌面版靠分页翻 GitHub `/releases`(按创建时间倒序),
 * 而 Android nightly 每跑一次就多一枚 release ⇒ 桌面版离第一页越来越远。分页有上限(maxPages=10,
 * 射程 1000 枚),**顶穿的那一刻不会当场报错** —— 它只是安静地挑不出候选、退回入库快照,
 * 表现和"上游没通"一模一样,而页面躺旧号没人看得出(0.1.54 躺四天即同型)。
 * 所以这一档在顶穿**之前**喊:pages 触到上限或有页取不到 ⇒ 发信;取不到出口 ⇒ 未判定,不喊人(§0.3)。
 */
const DESKTOP_BUDGET_TICK = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'desktop-discovery-budget-tick.ts',
)
const DESKTOP_BUDGET_FIRST = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'desktop-discovery-budget-first.json',
)
const DESKTOP_BUDGET_LAST = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'desktop-discovery-budget-last.json',
)
const DESKTOP_BUDGET_INTERVAL_MS = Number(
  process.env.IHUI_DESKTOP_BUDGET_INTERVAL_MS || 6 * 60 * 60 * 1000,
)
const DESKTOP_BUDGET_TIMEOUT_MS = Number(process.env.IHUI_DESKTOP_BUDGET_TIMEOUT_MS || 90_000)

export function sweepDesktopDiscoveryBudget(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DESKTOP_BUDGET_INTERVAL_MS,
    tickFile = DESKTOP_BUDGET_TICK,
    firstFile = DESKTOP_BUDGET_FIRST,
    lastFile = DESKTOP_BUDGET_LAST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(
    dirname(fileURLToPath(import.meta.url)),
    'check-desktop-release-discovery-budget.mjs',
  )
  if (!existsSync(script)) {
    logger('ℹ️ 桌面发现射程巡检:尺子脚本不在位 ⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在守护/计划任务下必弹控制台窗
                timeout: DESKTOP_BUDGET_TIMEOUT_MS,
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || ''))
    } catch {
      /* 落到未判定 */
    }
    // 第 93 项(2026-11-21):原形是"存在性判定"——只要 state 是个字符串就往下走,
    // 于是尺子将来新增/拼错任何取值(breach / unjudged / 空串)都会掉进末尾那条 ✅ OK,
    // 等于"未知结论被写成判过且健康"(§0.3)。现改成**取值白名单**:不在契讥里的取值按未判定,
    // 而且白名单必须覆盖下方分支比较过的每一个取值(结构锁 git-guardian-verdict-fail-open
    // 的锁 1/锁 2 双向钉住)。契约取值现读器物 scripts/check-desktop-release-discovery-budget.mjs
    // 的 `state = red.length > 0 ? 'fail' : undetermined.length > 0 ? 'undetermined' : 'pass'`。
    if (!parsed || !['pass', 'fail', 'undetermined'].includes(parsed.state)) {
      logger(
        `⚠️ 桌面发现射程巡检未产出可判结论(state=${JSON.stringify(parsed?.state ?? null)} 不在契约 fail/pass/undetermined)` +
          `(未判定,不记为已探测):rc=${call.status} ` +
          `${([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').slice(0, 200)}`,
      )
      return { ran: true, judged: false, why: '结论不可解析' }
    }
    try {
      mkdirSync(dirname(lastFile), { recursive: true })
      writeFileSync(lastFile, JSON.stringify(parsed, null, 1), 'utf8')
    } catch {
      /* 状态件写不掉只影响可见性 */
    }
    const red = Array.isArray(parsed.red) ? parsed.red : []
    if (parsed.state === 'fail') {
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      // 身份只放"哪一维红了"(触顶 / 有页取不到),不放会抖动的页数与时刻(§5e-3)
      const cause = red.some((r) => r?.id === 'partial') ? 'page-unreachable' : 'pages-at-ceiling'
      notify(
        '桌面版可能翻不到最新发布:发现射程触顶',
        [
          '运行期解析桌面版时,分页枚举已经顶到上限或有页取不到(逐条来自尺子 JSON 的 red 数组):',
          ...red.slice(0, 10).map((r) => `· ${r?.id ?? '?'}: ${r?.detail ?? ''}`),
          '',
          '为什么必须现在动:再往后一页,解析器只是"安静地"退回入库快照,页面写旧号而每一环都是绿的。',
          '当场可改的两条(任选其一,都可回退):',
          '  ① 抬 apps/web/src/config/desktop-feed-live.ts 的 RELEASE_PAGE_MAX_PAGES(注意未认证',
          '     GitHub 上限 60 次/小时/IP,抬上限要同时看窗口 RELEASE_LIST_REVALIDATE_S);',
          '  ② 把"最新桌面 tag"缓存成一次 releases/tags/<tag> 直查(bake-desktop-latest.mjs 已用同一端点),',
          '     从此不依赖列表顺序。',
        ].join('\n'),
        { severity: 'warning', dedupKey: `verdict=fail;cause=${cause};held=${held.tier}` },
      )
      logger(`❌ 桌面发现射程红 ${red.length} 项(已按稳定身份去重发信)`)
      return { ran: true, judged: true, reds: red.length }
    }
    if (parsed.state === 'undetermined') {
      const un = Array.isArray(parsed.undetermined) ? parsed.undetermined.length : 0
      logger(`ℹ️ 桌面发现射程巡检:未判定 ${un} 项 —— 不喊人(出口取不到不是缺陷;§5e-1)`)
      return { ran: true, judged: false, undetermined: un }
    }
    clearUndeterminedStreak(firstFile)
    const s = parsed.scan || {}
    logger(
      `✅ 桌面发现射程 OK:第 ${String(s.pages ?? '?')}/${String(s.maxPages ?? '?')} 页,scanned=${String(s.scanned ?? '?')}`,
    )
    return { ran: true, judged: true, reds: 0 }
  } catch (e) {
    logger(
      '⚠️ 桌面发现射程巡检派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/**
 * iOS `.ipa` 中继到自有站点腿(2026-11-03 立;执行器 = `scripts/publish-mobile-ipa.mjs --from-release`)。
 *
 * 为什么必须由守护来跑:iOS 的包在 macOS runner 上构建,这台机器过去**从不需要**它的字节,
 * 所以站点腿上永远不会有 `.ipa` —— 下载栏里 iOS 是唯一还挂 GitHub 资产域名(2026-11-02 实测
 * API 0.9s 而资产下载 12s 超时 2/3 次)的实物包。没有调度器,这条链就是"器物造好了没人开车"(§0.9)。
 *
 * 三档语义(与 §0.3/§5e-1 对齐):
 *   rc 0 ⇒ 上腿成功,清持续台账;
 *   rc 1 ⇒ 真失败(包已落腿但登记不成 / 自证不过)⇒ 当场喊人(可整改动作在执行器打印的命令里);
 *   rc 2 ⇒ 未判定(还没可自证的版本号 / 跨境段取不到包 / 落点不在)⇒ 平时只写日志,
 *          **持续 72h+ 才升格喊人**(alertHeldTier 的 tierEscalated)——版本号自证那一步要靠
 *          iOS 构建链产出 ios-version.json,那枚资产要等下一次 iOS 构建才有,天天喊就是噪声;
 *          但也不能永远不喊:那样"腿一直空着"与"刚切完正常"长得一样。
 */
const IOS_RELAY_TICK = join(WORKTREE, '.ihui-agent', 'state', 'ios-ipa-relay-tick.ts')
const IOS_RELAY_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'ios-ipa-relay-first.json')
const IOS_RELAY_INTERVAL_MS = Number(process.env.IHUI_IOS_RELAY_INTERVAL_MS || 60 * 60 * 1000)
const IOS_RELAY_TIMEOUT_MS = Number(process.env.IHUI_IOS_RELAY_TIMEOUT_MS || 20 * 60 * 1000)

/**
 * 从执行器 tail 里取当轮真原因码(告警名只挂这个稳定码,§5e-3:小时数/原始读数不进身份)。
 * 执行器契约行形如 `[ipa] ✗ 未判定:<reason> ——…`(<reason> 允许冒号后缀,如 `version-asset-net:ETIMEDOUT@github.com`)。
 * 取不到 / 取到半截(后接非 ASCII,像旧代或截断输出)⇒ `no-reason-line`,不冒充具体分类。
 */
export function reasonCodeFromRelayOutput(tail) {
  const m = /[未判]定[:：]([A-Za-z][A-Za-z0-9_.:@-]{2,120})/.exec(String(tail || ''))
  if (!m) return 'no-reason-line'
  const start = m.index + m[0].indexOf(m[1])
  const after = String(tail || '').slice(start + m[1].length, start + m[1].length + 1)
  // 码后面紧跟非 ASCII(中文说明被截进捕获)⇒ 这是断头匹配,落诚实名
  if (
    after !== '' &&
    after !== ' ' &&
    after !== '\n' &&
    after !== '—' &&
    /[\u0080-\uFFFF]/.test(after)
  )
    return 'no-reason-line'
  return m[1]
}

export function sweepIosIpaRelay(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = IOS_RELAY_INTERVAL_MS,
    tickFile = IOS_RELAY_TICK,
    firstFile = IOS_RELAY_FIRST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'publish-mobile-ipa.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ iOS 站点腿中继:执行器不在位(scripts/publish-mobile-ipa.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '执行器不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--from-release'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b
                timeout: IOS_RELAY_TIMEOUT_MS,
                maxBuffer: 1 << 24,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g
                // 2026-11-10:github.com 资产域名被本机直连掐线是这一段"未判定"的真因;
                // 执行器内有 CONNECT 现测借道(Clash 7897/7890,与 release-mobile-rn 同形态),
                // 守护侧再兜一层:env 里给足 NODE_USE_ENV_PROXY 开关,现测不过时执行器自己回落直连。
                env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    beatRoundLock()
    const tail = ([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').slice(-600)
    if (call.status === 0) {
      clearUndeterminedStreak(firstFile)
      logger('✅ iOS 站点腿中继:版本副本已落地、指针已翻、登记腿已写(详见执行器输出)')
      return { ran: true, judged: true, state: 'published' }
    }
    if (call.status === 1) {
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      notify(
        'iOS 包已发到站点腿但没收口:登记或自证失败',
        [
          '执行器 `scripts/publish-mobile-ipa.mjs --from-release` 以 1 退出 —— 这一档是"包已经在腿上,',
          '但账没收平"(app_versions 没写上 / 本地源站自证不过),不是网络抖动:',
          tail,
          '',
          '可整改的那一步在执行器打印的整改命令里(register-app-version-latest,幂等,只补登记不重发包)。',
          '若失败的是自证:先 `nssm status IHUI-IMAGE-CDN` 与 `curl -sSI -H "Host: www.aizhs.top" ' +
            'http://127.0.0.1:80/downloads/mobile/ihui-ai-latest.ipa` 看指针有没有转 302。',
        ].join('\n'),
        { severity: 'warning', dedupKey: `verdict=fail;held=${held.tier}` },
      )
      logger('❌ iOS 站点腿中继:执行器以 1 退出(已发信)')
      return { ran: true, judged: true, state: 'fail' }
    }
    // rc 2 = 未判定
    const { firstMs } = noteUndeterminedStreak(firstFile, now)
    const held = alertHeldTier(firstMs, now)
    if (held.tierEscalated) {
      // 告警名只挂**稳定原因码**(执行器打出的 `未判定:<reason>`),小时数等计数一律进正文:
      // 旧写法把 `已持续 ${hours} 小时` 写进标题 ⇒ 标题=去重身份,每上一档换一枚新身份,
      // 同一场故障从 72h 起每小时寄一封(2026-11-05~09 实测 30+ 封,正是 §5e-3/门 224 定案禁止的形态)。
      const verdict = reasonCodeFromRelayOutput(tail)
      notify(
        `iOS 站点腿长期拿不到可自证的包:原因码=${verdict}`,
        [
          `执行器一直返回"未判定"(rc 2),已持续约 ${held.hours ?? '?'} 小时(起点 ${new Date(firstMs).toISOString()};档 ${held.tier} —— 跨档只进正文,不再换身份重寄)。`,
          '最常见形状仍是 release `ios-nightly` 缺/坏 `ios-version.json` 那枚自证资产;先按下面的原因码分型,别再默认它:',
          '原因码演变说明(2026-11-10 归因纠偏):此前长期报 `version-asset-shape`,经查是执行器把',
          '"github.com 资产下载域名被本机网络掐线"折叠成了"文件形状坏"——资产本体一直合法在位。',
          '现在名字里的 `原因码=` 就是执行器当轮打出的真分类:含 `-net:` ⇒ 取包那次请求本身失败',
          '(先看本地代理/出口腿:执行器已内置 CONNECT 现测借道 applyEgressProxyEnv,scripts/publish-mobile-ipa.mjs;',
          '含 `no-semver`/`not-json`/`shape` ⇒ 资产内容真有问题,那才轮到修 CI 的 resolve-mobile-version。',
          tail,
          '',
          '要么让下一次 iOS 构建产出/修好该资产,要么显式补一次:',
          '  node scripts/publish-mobile-ipa.mjs --ipa <path> --version X.Y.Z --build-number <纯数字>',
        ].join('\n'),
        { severity: 'warning', dedupKey: 'verdict=undetermined;escalated=72h+' },
      )
      logger(
        `❌ iOS 站点腿中继:未判定已持续 ${String(held.hours)}h ⇒ 升格喊人(§0.10 不许静默;原因码=${verdict})`,
      )
      return { ran: true, judged: false, state: 'undetermined-escalated', held: held.tier, verdict }
    }
    logger(`ℹ️ iOS 站点腿中继:未判定(${held.tier})—— 平时不喊人,持续 72h+ 才升格`)
    return { ran: true, judged: false, state: 'undetermined', held: held.tier }
  } catch (e) {
    logger(
      '⚠️ iOS 站点腿中继派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/**
 * 安卓官网正式包中继到自有站点腿(2026-12-30 立;执行器 = `scripts/publish-mobile-apk-from-release.mjs`)。
 *
 * 立因(李总实报「RN 端不自动更新到下载栏,还是老版本」):iOS 早已有 `sweepIosIpaRelay` 自动接力,
 * 而安卓正式包的构建此前只靠手工在本机跑(缺 JDK/Android SDK/签名位就彻底断更,停在 1.43.3)。
 * 现在改为与 iOS 同型的无人值守链:
 *   GitHub Actions `mobile-apk-official.yml` 出正式签名 APK → 固定 Release `android-nightly`
 *   → 本守护每小时调执行器下载、发 npm 国内镜像腿、Gitee 国内腿、站点腿并登记 app_versions
 *   ⇒ 下载栏(`/downloads.json` → 侧栏/详情页)自动切到新版本。
 *
 * 三档语义与 iOS 中继一致:
 *   rc 0 ⇒ 已发布 / 同版本 noop,清持续台账;
 *   rc 1 ⇒ 真失败(包已落盘但发布/登记/自证失败)⇒ 当场喊人;
 *   rc 2 ⇒ 未判定(还没出过官方 release / 网络取不到 / 账实不符)⇒ 平时只写日志,持续 72h+ 才升格。
 */
const ANDROID_RELAY_TICK = join(WORKTREE, '.ihui-agent', 'state', 'android-apk-relay-tick.ts')
const ANDROID_RELAY_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'android-apk-relay-first.json')
const ANDROID_RELAY_INTERVAL_MS = Number(process.env.IHUI_ANDROID_RELAY_INTERVAL_MS || 60 * 60 * 1000)
const ANDROID_RELAY_TIMEOUT_MS = Number(process.env.IHUI_ANDROID_RELAY_TIMEOUT_MS || 25 * 60 * 1000)

export function sweepAndroidApkRelay(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = ANDROID_RELAY_INTERVAL_MS,
    tickFile = ANDROID_RELAY_TICK,
    firstFile = ANDROID_RELAY_FIRST,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'publish-mobile-apk-from-release.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 安卓正式包中继:执行器不在位(scripts/publish-mobile-apk-from-release.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '执行器不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true,
                timeout: ANDROID_RELAY_TIMEOUT_MS,
                maxBuffer: 1 << 24,
                stdio: ['ignore', 'pipe', 'pipe'],
                env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    beatRoundLock()
    const tail = ([call.stderr, call.stdout].filter(Boolean).join(' ⊕ ') || '(无输出)').slice(-700)
    if (call.status === 0) {
      clearUndeterminedStreak(firstFile)
      logger('✅ 安卓正式包中继:下载/对账/发布链已完成(或同版本 noop),下载栏指针已同步')
      return { ran: true, judged: true, state: 'published' }
    }
    if (call.status === 1) {
      const held = alertHeldTier(noteUndeterminedStreak(firstFile, now).firstMs, now)
      notify(
        '安卓官网正式包已下载但发布没收口:发布链或登记失败',
        [
          '执行器 `scripts/publish-mobile-apk-from-release.mjs` 以 1 退出 —— npm 镜像腿 / Gitee 腿 /',
          '站点腿 / app_versions 登记任一步失败(不是网络抖动,包本身已下载并过 sha256 对账):',
          tail,
          '',
          '可整改动作:看上面失败的那支子脚本并在本机重跑同参数(全部幂等,可重复执行):',
          '  node scripts/publish-mobile-apk-from-release.mjs --force',
        ].join('\n'),
        { severity: 'warning', dedupKey: `verdict=fail;held=${held.tier}` },
      )
      logger('❌ 安卓正式包中继:执行器以 1 退出(已发信)')
      return { ran: true, judged: true, state: 'fail' }
    }
    // rc 2 = 未判定
    const { firstMs } = noteUndeterminedStreak(firstFile, now)
    const held = alertHeldTier(firstMs, now)
    if (held.tierEscalated) {
      const verdict = reasonCodeFromRelayOutput(tail)
      notify(
        `安卓官网正式包长期拿不到可发布的新包:原因码=${verdict}`,
        [
          `执行器一直返回"未判定"(rc 2),已持续约 ${held.hours ?? '?'} 小时(起点 ${new Date(firstMs).toISOString()};档 ${held.tier})。`,
          '最常见形状是 GitHub release `android-nightly` 还没出包 / 缺 android-version.json /',
          '资产取不到或 size·sha256 对账不通过;先按下面的原因码分型:',
          tail,
          '',
          '排查入口:GitHub Actions `mobile-apk-official.yml` 最近一次运行结果;',
          '  node scripts/publish-mobile-apk-from-release.mjs --dry-run',
        ].join('\n'),
        { severity: 'warning', dedupKey: 'verdict=undetermined;escalated=72h+' },
      )
      logger(
        `❌ 安卓正式包中继:未判定已持续 ${String(held.hours)}h ⇒ 升格喊人(§0.10 不许静默;原因码=${verdict})`,
      )
      return { ran: true, judged: false, state: 'undetermined-escalated', held: held.tier, verdict }
    }
    logger(`ℹ️ 安卓正式包中继:未判定(${held.tier})—— 平时不喊人,持续 72h+ 才升格`)
    return { ran: true, judged: false, state: 'undetermined', held: held.tier }
  } catch (e) {
    logger(
      '⚠️ 安卓正式包中继派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/**
 * GitHub Actions 排队疏导 + 安卓发版自动派发兜底（2026-12-31 立）。
 *
 * 立因：每次 push 触发十几条无关工作流（CI / Unattended Fix Intake…）把公共 runner 队列
 * 堆到几百上千条，安卓正式包构建排在队尾几分钟甚至半小时拿不到 runner，自动发版被饿死。
 * 执行器 = `scripts/github-actions-queue-relief.mjs`：只取消 queued 不碰 in_progress；
 * 只清旧提交僵尸；官方发版排队超 8 分钟时优先让路；无在途运行且版本未出包时自动 dispatch。
 * 节流 4 分钟（守护每 2 分钟一跳，不会每跳都打 GitHub API）。
 */
const ACTIONS_QUEUE_RELIEF_TICK = join(WORKTREE, '.ihui-agent', 'state', 'actions-queue-relief-tick.ts')
const ACTIONS_QUEUE_RELIEF_INTERVAL_MS = Number(
  process.env.IHUI_ACTIONS_QUEUE_RELIEF_INTERVAL_MS || 4 * 60 * 1000,
)
const ACTIONS_QUEUE_RELIEF_TIMEOUT_MS = Number(
  process.env.IHUI_ACTIONS_QUEUE_RELIEF_TIMEOUT_MS || 90_000,
)

export function sweepGithubActionsQueueRelief(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = ACTIONS_QUEUE_RELIEF_INTERVAL_MS,
    tickFile = ACTIONS_QUEUE_RELIEF_TICK,
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'github-actions-queue-relief.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ Actions 排队疏导:执行器不在位(scripts/github-actions-queue-relief.mjs)⇒ 本轮跳过')
    return { ran: false, why: '执行器不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true,
                timeout: ACTIONS_QUEUE_RELIEF_TIMEOUT_MS,
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'],
                env: { ...process.env, NODE_USE_ENV_PROXY: '1' },
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    beatRoundLock()
    const tail = ([call.stdout, call.stderr].filter(Boolean).join(' ⊕ ') || '(无输出)').trim().slice(-500)
    if (call.status === 0) {
      logger(`✅ Actions 排队疏导:${tail}`)
      return { ran: true, state: 'ok', detail: tail }
    }
    logger(`⚠️ Actions 排队疏导未判定(exit ${call.status}):${tail}`)
    return { ran: true, state: 'undetermined', detail: tail }
  } catch (e) {
    logger(
      '⚠️ Actions 排队疏导派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/** 〈原 25 行头注已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-24.md#git-guardian-L4586〉 部署停摆的**高频**派发点(尺子本体 = `scripts/check-credential-health.mjs --stall-only --json`) */
const DEPLOY_STALL_TICK = join(WORKTREE, '.ihui-agent', 'state', 'deploy-stall-tick.ts')
const DEPLOY_STALL_FIRST = join(WORKTREE, '.ihui-agent', 'state', 'deploy-stall-first.json')
/**
 * 「环已停写 + 线上落后」的一次定向升级台账(2026-10-29 Y-1)。身份落在**事件**(线上 sha 前缀)上,
 * 不落在正文上 —— 同一场停摆的静默分钟数每小时都在涨,靠 notify 的内容指纹去重会退化成每窗一封。
 */
const DEPLOY_STALL_ESCALATED = join(WORKTREE, '.ihui-agent', 'state', 'deploy-stall-escalated.json')
const DEPLOY_STALL_INTERVAL_MS = Number(process.env.IHUI_DEPLOY_STALL_INTERVAL_MS || 15 * 60 * 1000)
const DEPLOY_STALL_TIMEOUT_MS = Number(process.env.IHUI_DEPLOY_STALL_TIMEOUT_MS || 120_000)

export function auditDeployStall(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DEPLOY_STALL_INTERVAL_MS,
    tickFile = DEPLOY_STALL_TICK,
    firstFile = DEPLOY_STALL_FIRST,
    escalatedFile = DEPLOY_STALL_ESCALATED,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-credential-health.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 部署停摆:尺子脚本不在位(scripts/check-credential-health.mjs)⇒ 本轮跳过')
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!publicProbeDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--stall-only', '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b
                timeout: DEPLOY_STALL_TIMEOUT_MS, // 守门 80
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : null,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
                killed: Boolean(e && (e.killed || e.code === 'ETIMEDOUT')),
              }
            }
          })()
    // 超时被读成**未判定**,不是"停摆",也不是"尺子坏了"(型②同一条纪律)。
    if (call.killed === true || call.status === null) {
      logger(
        `ℹ️ 部署停摆:未判定 —— 派生超时/被杀(${String(call.stderr || '无原因')
          .split(/[\r\n]+/)[0]
          .slice(0, 140)})⇒ 不寄信也不记绿`,
      )
      return { ran: true, judged: false, why: '派生超时' }
    }
    const lines = String(call.stdout || '')
      .split(/[\r\n]+/)
      .filter((x) => x.trim())
    let p = null
    try {
      p = JSON.parse(lines[lines.length - 1] || '')
    } catch {
      /* 落到未判定 */
    }
    if (!p || !['ok', 'fail', 'unjudged'].includes(p.level)) {
      logger(
        `ℹ️ 部署停摆:未判定(rc=${call.status},读数不可解析)—— ${String(
          call.stderr || call.stdout || '(无输出)',
        )
          .split(/[\r\n]+/)[0]
          .slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '读数不可解析' }
    }
    // ── 定向升级(2026-10-29 Y-1):"落后 + 环已停写"时,把看不见的那一档升一次到人到得见的通道 ──
    // 资格完全由尺子给(`p.escalate`,判据在 check-credential-health.mjs 的 judgeStallSilence),
    // 派发侧不自立第二套判断 —— 这里只做两件派发层该做的事:去重身份、走既有品牌出口(守门 81)。
    //
    // 为什么两支(unjudged 与 ok)都要问它:现场 27 分钟静默既可能落 unknown(成功史读不到),
    // 也可能落**绿**("线上落后但最近 27 分钟刚成功过,不算停摆"——这正是 45 分钟阈值的盲区)。
    // 只挂 unjudged 就等于换个输入形态又漏一次;真正的护栏是"环自己不再写行"。
    const escalateSilence = (payload) => {
      const esc = payload.escalate && payload.escalate.eligible === true ? payload.escalate : null
      if (!esc)
        return {
          escalated: false,
          why: (payload.escalate && payload.escalate.why) || '尺子未给升级资格',
        }
      let escalatedKey = ''
      try {
        escalatedKey = String(JSON.parse(readFileSync(escalatedFile, 'utf8')).episodeKey || '')
      } catch {
        /* 没升过 */
      }
      if (escalatedKey && escalatedKey === esc.episodeKey) {
        return { escalated: false, deduped: true, why: '同一停摆事件已定向升级过一次' }
      }
      const outcome = notify(
        '部署停摆(环已停写)· 落后 origin/main 但判据看不见',
        `环本身已经停写 —— 这一次不再留在日志里(读数档位 ${String(payload.level || '?')}):\n${String(payload.why || '')}\n` +
          `线上 ${String(payload.liveSha || '(无)').slice(0, 12)} ≠ tip ${String(payload.tipSha || '?').slice(0, 12)}(来源 ${payload.tipSource || '未标注'})\n` +
          `deploy-loop.log 末行写入 ${payload.lastLogWriteIso || '(取不到)'};已静默 ${esc.silenceMin} 分钟 ≥ 派生阈值 ${esc.thresholdMin} 分钟(${esc.why})\n` +
          `阈值来源:按该日志相邻写入间隔实测分布派生,见读数里的 logGaps / silence 两键(非常数)\n` +
          `取证:node scripts/check-credential-health.mjs --stall-only --json(只读、零写盘、零发信)`,
        { severity: 'critical', dedupKey: `stall-silence;episode=${esc.episodeKey}` },
      )
      // 只在这封信**真的有了归宿**(寄出,或窗口内已由同身份寄出)时才落账:
      // 投递失败必须留给下一轮重试,否则"寄失败"会被记成"已经喊过了"——那正是本票要根治的静默。
      if (outcome && (outcome.sent || outcome.suppressed)) {
        try {
          mkdirSync(dirname(escalatedFile), { recursive: true })
          writeFileSync(
            escalatedFile,
            JSON.stringify({
              episodeKey: esc.episodeKey,
              at: new Date(now).toISOString(),
              silenceMin: esc.silenceMin,
              thresholdMin: esc.thresholdMin,
              liveSha: esc.episodeKey.replace(/^silence:/, ''),
              tipSha: String(payload.tipSha || ''),
              levelAtEscalation: String(payload.level || ''),
            }),
            'utf8',
          )
        } catch (e) {
          logger(
            `⚠️ 部署停摆:定向升级已寄出但台账写不进(${String((e && e.message) || e).slice(0, 120)})⇒ 下一轮可能重寄一次`,
          )
        }
      }
      logger(
        outcome && outcome.sent
          ? `❌ 部署停摆:环已停写(静默 ${esc.silenceMin} 分钟 ≥ ${esc.thresholdMin} 分钟)⇒ 已定向升级到邮件通道`
          : `⚠️ 部署停摆:定向升级未送达(${(outcome && outcome.why) || '无原因'})⇒ 下一轮重试`,
      )
      return { escalated: true, sent: Boolean(outcome && outcome.sent) }
    }
    if (p.level === 'unjudged') {
      const esc = escalateSilence(p)
      if (esc.escalated) return { ran: true, judged: true, ok: false, escalated: true }
      logger(
        `ℹ️ 部署停摆:未判定 —— ${String(p.why || '(尺子未给原因)').slice(0, 200)}(定向升级不介入:${String(esc.why).slice(0, 160)})`,
      )
      return { ran: true, judged: false, why: esc.deduped ? '同一事件已升级' : '尺子自报未判定' }
    }
    if (p.level === 'ok') {
      clearUndeterminedStreak(firstFile)
      // 升级台账只在**线上追平 tip**时结清:绿档也可能是"落后但刚成功过"(正是 27 分钟静默那一支),
      // 那种绿代表环已停写,结清它等于把下一轮的升级资格白送一次,结果就是每轮重寄。
      if (String(p.liveSha || '').trim() && p.liveSha === p.tipSha)
        clearUndeterminedStreak(escalatedFile)
      const esc = escalateSilence(p)
      if (esc.escalated) return { ran: true, judged: true, ok: false, escalated: true }
      logger(
        `✅ 部署停摆:绿(线上 ${String(p.liveSha || '(无)').slice(0, 9)},最近成功 ${p.lastSuccessIso || '?'})`,
      )
      return { ran: true, judged: true, ok: true }
    }
    // 〈原 7 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l4571(门 103 C1 收口)〉首意: 类别只取"人能做的动作"不同的那两种:标记缺失要先查线上产物,落后要先查环为什么不切流。
    const classNow = String(p.liveSha || '').trim() ? 'behind' : 'no-marker'
    const streak = noteUndeterminedStreak(firstFile, now, { stallClass: classNow })
    const stallClass = String(streak.meta.stallClass || classNow)
    const held = alertHeldTier(streak.firstMs, now)
    const outcome = notify(
      '部署停摆(线上构建 vs origin/main)',
      `${String(p.why || '')}\n线上 ${String(p.liveSha || '(无标记)').slice(0, 12)} / tip ${String(p.tipSha || '?').slice(0, 12)}(来源 ${p.tipSource || '未标注'})\n最近一次成功部署 ${p.lastSuccessIso || '(取不到)'}${p.lastSuccessFromClause ? `(${p.lastSuccessFromClause})` : ''};阈值 ${p.thresholdMin} 分钟;本轮已落后 ${p.behindHours ?? '?'} 小时;本段停摆已持续 ${held.hours ?? '?'} 小时(档 ${held.tier});本轮类别 ${classNow}${classNow !== stallClass ? `(身份沿用本段起点类别 ${stallClass} ⇒ 标记被 rebuild 洗掉不再被算成第二场停摆)` : ''}\n取证:node scripts/check-credential-health.mjs --stall-only --json(只读、零写盘、零发信)`,
      { severity: 'critical', dedupKey: `stall;class=${stallClass};held=${held.tier}` },
    )
    // 日志必须分得出"真寄了"与"窗口内压住" —— 原先两支都写"已派发到邮件通道",
    // 于是"这一轮有没有多寄一封"在日志里读不出来,而这正是本格改完之后唯一要看的那件事。
    logger(
      outcome && outcome.suppressed
        ? `ℹ️ 部署停摆:同一场停摆窗口内已通报,本轮压住 —— ${String(p.why || '').slice(0, 140)}`
        : `❌ 部署停摆:已派发到邮件通道 —— ${String(p.why || '').slice(0, 140)}`,
    )
    return { ran: true, judged: true, ok: false, behindHours: p.behindHours }
  } catch (e) {
    logger('⚠️ 部署停摆派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160))
    return { ran: false, why: '派发异常' }
  }
}

/**
 * 孤儿删除引用巡检的**常驻**派发点(尺子本体 = `scripts/check-orphan-deletion-refs.mjs`)。
 *
 * 为什么必须挂在这里而不是"留作手动问责":这把尺子判的是**此刻索引与 HEAD 的错位**
 * (HEAD 有该路径、索引与磁盘都没有、而树内仍有源码 import 它)—— 它按设计不能进提交链
 * (与某次提交内容无关的 blocking 红 = 每台每次被逼 --no-verify,§12e/§12f),而"手动问责入口"
 * 的实际含义是**只有人在跑、没有班次在跑**:2026-09-29 现读该尺子的五个权威接线点零命中,
 * 而同一型缺陷(HEAD 有 / 索引与磁盘都无 / 源码仍 import)当晚已两次炸构建。挂本守护是
 * 唯一不改提交链、又保证每 30 分钟必有一次现读的落点。
 * 挂点语义与 healWorktreeTracked / auditPublicPathProbe 同一条:**健康轮次的早退之前 + `!CHECK_ONLY`**。
 *
 * 三条不可漂的写法(照抄 auditPublicPathProbe):
 *  ① **节流而非封量**:两次真实巡检之间隔 `ORPHAN_AUDIT_INTERVAL_MS`(默认 30 分钟)是节奏控制,
 *     不是每日封顶 —— §5e 明令不得自设总量上限把"告警静默"再复制一遍。
 *  ② 告警一律经 `notifyGuardRed()`:按 alert 身份 + 内容指纹去重,不在本文件自拼 SMTP(守门 81)。
 *  ③ **判"未判定"不得静默也不得喊人**:尺子 rc=2 / JSON 取不到 ⇒ 只写日志并点名原因 ——
 *     发一封"我什么都没量到"的信是把噪音冒充成告警;但日志必须报名,不得沉默成"跑过了"。
 */
const ORPHAN_AUDIT_TICK = join(WORKTREE, '.ihui-agent', 'state', 'orphan-audit-tick.ts')
const ORPHAN_AUDIT_INTERVAL_MS = Number(process.env.IHUI_ORPHAN_AUDIT_INTERVAL_MS || 30 * 60 * 1000)
/** 尺子是纯只读 git 问答,正常 <1s;给 2 分钟硬上限只为"一次守护绝不被它拖死"(守门 80 同取向) */
const ORPHAN_AUDIT_TIMEOUT_MS = Number(process.env.IHUI_ORPHAN_AUDIT_TIMEOUT_MS || 120_000)

/** 节流判定(纯函数):距上次巡检是否已够一个间隔。取不到 tick 文件 ⇒ 视为**该跑了**。 */
export function orphanAuditDue(nowMs, tickMs, intervalMs = ORPHAN_AUDIT_INTERVAL_MS) {
  if (!Number.isFinite(tickMs)) return true
  return nowMs - tickMs >= intervalMs
}

export function auditOrphanDeletionRefs(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = ORPHAN_AUDIT_INTERVAL_MS,
    tickFile = ORPHAN_AUDIT_TICK,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-orphan-deletion-refs.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 孤儿删除引用巡检:尺子脚本不在位(scripts/check-orphan-deletion-refs.mjs)⇒ 本轮跳过,不记为已巡检',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!orphanAuditDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    // 注意判序:`runner || (iife())` 那种写法在传入了假 runner 时会让 `call` **等于函数本身**
    // (短路掉调用),而不是它的返回值 —— 本仓 auditPublicPathProbe 此刻就是这一型(无调用方所以未爆),
    // 本函数按"显式注入优先调用"写,镜像测试才能在不派生真进程的前提下取到三态。
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
                timeout: ORPHAN_AUDIT_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'],
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    if (call.status === 2) {
      logger(
        `ℹ️ 孤儿删除引用巡检:未判定(尺子 rc=2,用法/环境错 —— ${String(call.stderr || '').slice(0, 120)})`,
      )
      return { ran: true, judged: false, why: '尺子 rc=2' }
    }
    let parsed = null
    try {
      parsed = JSON.parse(String(call.stdout || '').trim())
    } catch {
      parsed = null
    }
    if (!parsed || !Array.isArray(parsed.hits)) {
      logger(
        '⚠️ 孤儿删除引用巡检:输出取不到 JSON ⇒ 未判定,不记为已巡检(不得把"没解析出"写成"没有命中")',
      )
      return { ran: true, judged: false, why: 'JSON 取不到' }
    }
    const undet = Array.isArray(parsed.undetermined) ? parsed.undetermined : []
    if (parsed.hits.length) {
      const list = parsed.hits
        .slice(0, 12)
        .map(
          (h) =>
            `  · ${h && h.path ? h.path : '(无名)'} ← 仍被引用于 ${h && h.via ? h.via : '(出处未判定)'}${h && h.kind ? ` [型:${h.kind}]` : ''}`,
        )
        .join('\n')
      const more =
        parsed.hits.length > 12 ? `\n  …另有 ${parsed.hits.length - 12} 条,回读命令见下行` : ''
      notify(
        '孤儿删除引用巡检命中',
        `HEAD 树里还有这些路径,而索引与磁盘都没有它们,且源码仍 import 它们 ⇒ 任何一次干净检出/CI 构建都会 Module not found。\n${list}${more}\n\n尺子:node scripts/check-orphan-deletion-refs.mjs(只读;修法是把该文件补回索引,或改掉那处引用 —— 二者由该路径的持有人定)`,
        // 身份 = 命中数的档位 + **路径集合本身**(排序后拼)。原写法没有 key ⇒ 正文里的
        // "另有 N 条"与 12 条截断清单每轮抖 ⇒ 每次巡检都像新故障(型③)。集合进身份是有意的:
        // 多出一个孤儿路径确实是新事实,该重报;单纯计数抖动不该。
        {
          severity: 'warning',
          dedupKey: `orphan-hits;tier=${alertCountTier(parsed.hits.length)};set=${parsed.hits
            .map((h) => (h && h.path) || '(无名)')
            .sort()
            .join('+')
            .slice(0, 600)}`,
        },
      )
      logger(`❌ 孤儿删除引用巡检:命中 ${parsed.hits.length} 条(已派发到邮件通道)`)
    } else if (undet.length) {
      logger(
        `ℹ️ 孤儿删除引用巡检:零命中,但有 ${undet.length} 条未判定 —— ${undet.slice(0, 3).join(' | ')}`,
      )
    } else {
      logger('✅ 孤儿删除引用巡检:已判定且零命中')
    }
    return { ran: true, judged: true, hits: parsed.hits.length, undetermined: undet.length }
  } catch (e) {
    logger(
      '⚠️ 孤儿删除引用巡检派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

const MIGRATION_GAPS_TICK = join(WORKTREE, '.ihui-agent', 'state', 'migration-gaps-tick.ts')
const MIGRATION_GAPS_INTERVAL_MS = Number(
  process.env.IHUI_MIGRATION_GAPS_INTERVAL_MS || 30 * 60 * 1000,
)
const MIGRATION_GAPS_TIMEOUT_MS = Number(process.env.IHUI_MIGRATION_GAPS_TIMEOUT_MS || 120_000)

// 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l4739(门 103 C1 收口)〉首意: 迁移账本「中间缺口」巡检(尺子 = `scripts/check-db-migration-gaps.mjs`,2026-10-25 立)。
export function migrationGapsDue(nowMs, tickMs, intervalMs = MIGRATION_GAPS_INTERVAL_MS) {
  if (!Number.isFinite(tickMs)) return true
  return nowMs - tickMs >= intervalMs
}

export function auditMigrationGaps(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = MIGRATION_GAPS_INTERVAL_MS,
    tickFile = MIGRATION_GAPS_TICK,
    logger = log,
    notify = notifyGuardRed,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-db-migration-gaps.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 迁移缺口审计:尺子脚本不在位(scripts/check-db-migration-gaps.mjs)⇒ 本轮跳过,不记为已巡检',
    )
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!migrationGapsDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
    const call =
      typeof runner === 'function'
        ? runner()
        : (() => {
            try {
              const out = execFileSync(process.execPath, [script, '--json'], {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b
                timeout: MIGRATION_GAPS_TIMEOUT_MS, // 守门 80
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g
              })
              return { status: 0, stdout: String(out || ''), stderr: '' }
            } catch (e) {
              return {
                status: typeof e.status === 'number' ? e.status : 2,
                stdout: String(e.stdout || ''),
                stderr: String(e.stderr || e.message || ''),
              }
            }
          })()
    const lines = String(call.stdout || '')
      .split(/[\r\n]+/)
      .filter((x) => x.trim())
    let p = null
    try {
      p = JSON.parse(lines[lines.length - 1] || '')
    } catch {
      p = null
    }
    if (!p || !Array.isArray(p.lateGap)) {
      logger(
        `ℹ️ 迁移缺口审计:未判定(rc=${call.status},读数不可解析)—— ${String(
          call.stderr || call.stdout || '(无输出)',
        )
          .split(/[\r\n]+/)[0]
          .slice(0, 140)}`,
      )
      return { ran: true, judged: false, why: '读数不可解析' }
    }
    const late = p.lateGap
    const pending = Array.isArray(p.pending) ? p.pending : []
    const drift = Array.isArray(p.hashDrift) ? p.hashDrift : []
    if (late.length === 0) {
      logger(
        `✅ 迁移缺口审计:无中间缺口(applied=${p.applied ?? '?'} / pending=${pending.length} / hashDrift=${drift.length} 只报数)`,
      )
      return { ran: true, judged: true, ok: true }
    }
    const tags = late.map((x) => (x && x.tag) || '(无名)').sort()
    const outcome = notify(
      'DB 迁移账本存在中间缺口(drizzle 永不应用)',
      `缺口 ${late.length} 条:${tags.join(', ')}\npending=${pending.length}(下轮会补)/ hashDrift=${drift.length}(内容后改或水印,已应用)。\n处置:node scripts/check-db-migration-gaps.mjs --repair --yes(先快照账本,再逐条单事务应用+补账本);不要手改 drizzle.__drizzle_migrations。\n取证:node scripts/check-db-migration-gaps.mjs --json`,
      { severity: 'critical', dedupKey: `migration-gap;set=${tags.join('+').slice(0, 600)}` },
    )
    logger(
      outcome && outcome.suppressed
        ? `ℹ️ 迁移缺口审计:同一缺口窗口内已通报,本轮压住 —— ${tags.join(', ').slice(0, 140)}`
        : `❌ 迁移缺口审计:已派发到邮件通道 —— ${tags.join(', ').slice(0, 140)}`,
    )
    return { ran: true, judged: true, ok: false, lateGap: late.length }
  } catch (e) {
    logger(
      '⚠️ 迁移缺口审计派发失败(不阻断其余守护): ' + String((e && e.message) || e).slice(0, 160),
    )
    return { ran: false, why: '派发异常' }
  }
}

/**
 * 资源目录同步停更哨兵(2026-10-25 立)。实测宕型:批内复合键重复触发 PG 21000,
 * 整轮 760 条全军 synced=0,而可见面只有一行 WARN —— "静默"就是这一格的立项理由。
 * 判定住在 lib(守护顶着门 103 C1 的 6000 行天花板,与 sweeper/batch-write 归位 lib 同一先例)。
 */
const REGISTRY_SYNC_AUDIT_TICK = join(
  WORKTREE,
  '.ihui-agent',
  'state',
  'registry-sync-health-tick.ts',
)

export function auditRegistrySyncHealth(opts = {}) {
  return runRegistrySyncHealth({
    script: join(dirname(fileURLToPath(import.meta.url)), 'check-registry-sync-health.mjs'),
    tickFile: REGISTRY_SYNC_AUDIT_TICK,
    cwd: WORKTREE,
    logger: log,
    notify: notifyGuardRed,
    ...opts,
  })
}

// 〈原 10 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l4856(门 103 C1 收口)〉首意: 把本守护的计划任务确保为 S4U(幂等;已是 S4U 时脚本自己秒退)。
function ensureS4u() {
  const vbs = join(dirname(fileURLToPath(import.meta.url)), 'task-set-s4u.vbs')
  if (!existsSync(vbs)) return
  try {
    const out = execFileSync('cscript.exe', ['//nologo', vbs, TASK_NAME], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      windowsHide: true,
      timeout: 90000,
    })
    if (/switched to S4U/.test(out))
      log('✅ 计划任务已升级为 S4U(无人登录时也照常巡检;已验证弹窗结构上不可能)')
    else if (/register failed|VERIFY FAILED|refusing/i.test(out))
      log('S4U 升级未完成(不阻断守护): ' + out.replace(/\r?\n/g, ' | ').slice(0, 160))
  } catch (e) {
    log('S4U 升级调用失败(不阻断守护): ' + String((e && e.message) || e).slice(0, 160))
  }
}

/** 破坏性覆盖前先归档现场(保留可回溯副本;同一轮只归档一次) */
let ARCHIVED_PATH = null

function archiveGitdir(tag) {
  if (ARCHIVED_PATH) return ARCHIVED_PATH
  // 归档统一落 §15b 唯一备份目录(见 scripts/lib/gitdir.mjs);取不到才退回旧的兄弟命名
  const dst = gitdirArchivePath(`${basename(GITDIR)}.broken-${tag}`) || `${GITDIR}.broken-${tag}`
  try {
    cpSync(GITDIR, dst, { recursive: true, force: true })
    ARCHIVED_PATH = dst
    log(`归档: 现场已备份 -> ${dst}`)
    return dst
  } catch (e) {
    log(`归档失败(放弃破坏性恢复,避免数据不可回溯): ${String(e.message || e)}`)
    return null
  }
}

/**
 * 统一修复阶梯(单例,main 与 daemon 共用):
 *   指针 -> 环境 -> HEAD 语法 -> 备份 -> 远端
 * 任一步成功即止;每次破坏性覆盖前先归档现场。
 */
function remediate(before) {
  // 两形态分流交给同一把尺子(纯判据 `gitdirRepairPlan`,镜像可在夹具上真跑取证):
  // 真身在 ⇒ 只重写 gitfile;真身没了 ⇒ 才轮到恢复源。旧写法两条 `if` 各判各的,判序无从验证。
  const plan = gitdirRepairPlan({ gitdirOk: before.gitdirOk, pointerOk: before.pointerOk })
  if (plan === 'restore-gitdir') {
    const ok = !!(healFromBackup() || healFromRemote())
    // 恢复源是整份 gitdir 副本 ⇒ cpSync 会把它自己的 core.bare 一起带回来,恢复后必须再归一一次
    if (ok && !worktreeUsable()) return healWorktreeBare()
    // 同一份恢复带来的另一半:origin 可能自指 + mirror(2026-12-12 实拍)
    if (ok) healRemoteConfig()
    return ok
  }
  if (plan === 'rewrite-pointer') healPointer()
  if (!gitUsable()) healEnv()
  if (!gitUsable()) healHead()
  if (!gitUsable()) {
    if (!archiveGitdir(Date.now())) return false
    const ok = !!(healFromBackup() || healFromRemote())
    if (ok && !worktreeUsable()) return healWorktreeBare()
    if (ok) healRemoteConfig()
    return ok
  }
  // git 可用 ≠ 工作树可用:core.bare=true 时 rev-parse 成功而每条工作树命令都失败;
  // 放在恢复阶梯之后跑,任何一次 cpSync 恢复带回来的裸档都在这里被归一(活仓库 + 恢复源两侧)
  if (!worktreeUsable()) healWorktreeBare()
  else healRemoteConfig()
  // git 可用 ≠ 健康:宿主会单独清理 depth>=2 的嵌套 ref 目录(见上文事故注释)
  if (!refsOk()) healRefs()
  return true
}

/** 路径同形判定(盘符/分隔符/大小写三处归一化) */
function samePath(a, b) {
  return String(a).replace(/\\/g, '/').toLowerCase() === String(b).replace(/\\/g, '/').toLowerCase()
}

// 〈原 24 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-25.md#guardian-l5008(门 103 C1 收口)〉首意:
export function gitdirTargetVerdict({
  samePointer = false,
  exists = false,
  isDirectory = false,
  unreadable = false,
} = {}) {
  if (samePointer)
    return {
      ok: false,
      why: 'GITDIR 解析成指针文件自身 —— 自指损坏态,写它等于删库;先修 scripts/lib/gitdir.mjs 的解析,勿在此放行',
    }
  if (unreadable)
    return { ok: false, why: 'GITDIR 形态读不出来 ⇒ 不猜它是目录,拒绝恢复(宁可不修,不可误删)' }
  if (exists && !isDirectory)
    return { ok: false, why: 'GITDIR 已存在却不是目录 ⇒ 先人工确认,勿覆盖' }
  return { ok: true, why: exists && isDirectory ? '已存在且是目录' : '不存在,可安全建目录' }
}

/**
 * 「恢复面按**当次实测**的 gitdir 形态分派」的纯判据(形态三事实 → `gitdirTargetVerdict` 输入)。
 *
 * 立因(台账票「git-guardian 的 `.git` 修复路径在"指针文件那台机"失效」本席收的格):
 * 旧 `gitdirTargetSafe()` 把 `samePath(GITDIR, POINTER)` **无条件**当"自指损坏态"喂给判据。
 * 而 §5b 明令 gitdir 形态属七类必须每次现读的机器事实 —— 工作区 `.git` 本身就是目录的那类机
 * (健康的目录形态仓 `resolveGitdir` 恒返回 `<wt>/.git`,本机当次实测即此型)里该路径恒相等,
 * 于是整条恢复阶梯(`healFromBackup`/`healFromRemote`)对目录形态机**永久死锁**,报错文案还把
 * 合法布局说成「先修 scripts/lib/gitdir.mjs 的解析」。真自指损坏态(2026-09-23 那型:指针文件
 * 内容 `gitdir:` 指回自身、`cpSync(BACKUP, GITDIR)` 把 25MB 备份灌进指针文件)的实测特征是
 * 「路径相同 ∧ 存在 ∧ **不是目录**」—— 只有那一型才禁写。
 * 形态分派只有这一份实现(§0.6):调用方只喂当次实测的三个事实,不得再各自 `if (isDirectory)`。
 * @param {{pathsMatch?:boolean,exists?:boolean,isDirectory?:boolean}} face 当次实测三事实
 */
export function gitdirTargetVerdictFromFace({
  pathsMatch = false,
  exists = false,
  isDirectory = false,
} = {}) {
  return gitdirTargetVerdict({
    // pathsMatch 时只有「存在 ∧ 是目录」(目录形态机的合法布局,当次实测)才不是自指;
    // 「存在但不是目录」= 2026-09-23/10-16 那一型,「不存在」= 无从实测形态 —— 两型照旧拒(§0.10)。
    samePointer: Boolean(pathsMatch) && !(exists === true && isDirectory === true),
    exists,
    isDirectory,
  })
}

function gitdirTargetSafe() {
  let v
  try {
    const exists = existsSync(GITDIR)
    v = gitdirTargetVerdictFromFace({
      pathsMatch: samePath(GITDIR, POINTER),
      exists,
      isDirectory: exists ? statSync(GITDIR).isDirectory() : false,
    })
  } catch (e) {
    const why = gitdirTargetVerdict({ unreadable: true }).why
    log(`⛔ 拒绝恢复:${why}(${GITDIR}): ${String((e && e.message) || e)}`)
    // §0.10:失效方向 = 经既有派发口多要一次定向说明,绝不静默让恢复面停摆(也不跳任何门)
    notifyGuardRed(
      'gitdir 恢复被拒(形态读不出,未判定)',
      `${why}\n路径: ${GITDIR}\n本轮异常: ${String((e && e.message) || e)}\n「未判定」≠「判过」:既不猜它是目录也不猜它是指针,恢复面不动作`,
      { dedupKey: 'gitdir-restore-refuse;unreadable' },
    )
    return false
  }
  if (!v.ok) {
    log(`⛔ 拒绝恢复:${v.why}(${GITDIR})`)
    notifyGuardRed(
      'gitdir 恢复被拒(修复面要一次人工定向说明)',
      `${v.why}\n路径: ${GITDIR}\n工作区 .git: ${POINTER}\n当次实测: pathsMatch=${samePath(GITDIR, POINTER)}, exists=${existsSync(GITDIR)}\n「拒」= 不动作、不是跳门;确认要恢复的先按 §5b 归档现场再人工处理`,
      { dedupKey: `gitdir-restore-refuse;${String(v.why).slice(0, 12)}` },
    )
  }
  return v.ok
}

/** 兜底 1:从本地备份恢复实体(快,Gitee 不可达时用) */
function healFromBackup() {
  if (!existsSync(join(BACKUP, 'HEAD'))) return false
  if (!gitdirTargetSafe()) return false
  log('修复: 从本地备份恢复 gitdir <- ' + BACKUP)
  mkdirSync(GITDIR, { recursive: true })
  cpSync(BACKUP, GITDIR, { recursive: true, force: true })
  if (!pointerOk()) healPointer()
  // 备份可能陈旧:补齐远端对象(refs + objects 增量)
  git(['fetch', 'origin', 'main'], true)
  log('恢复后 fetch 增量完成')
  return gitUsable()
}

/** 兜底 2:从远端整仓重建(慢,42 秒实测,保证最新) */
function healFromRemote() {
  log(
    '修复: 从远端重建 gitdir <- origin (GitHub;Gitee 发布目标已于 2026-11-03 下线,不再作为兜底远端)',
  )
  if (!gitdirTargetSafe()) return false
  if (existsSync(GITDIR)) {
    if (!archiveGitdir('remote-' + Date.now())) return false
    try {
      rmSync(GITDIR, { recursive: true, force: true })
    } catch (e) {
      log('清理损坏 gitdir 失败: ' + String(e.message || e))
    }
  }
  git(['init', '--separate-git-dir=' + GITDIR, WORKTREE], true)
  if (!pointerOk()) healPointer()
  const remote = git(['remote', 'get-url', 'origin'], true)
  if (!remote) git(['remote', 'add', 'origin', GITHUB_SSH_URL], true)
  git(['fetch', 'origin', 'main'], true)
  const head = git(['rev-parse', 'FETCH_HEAD'], true)
  if (head) git(['reset', '--mixed', head], true)
  // —— 还原完整远端与仓库配置(2026-09-12 15:30 补齐)——
  // 旧版只设 origin=https,会丢掉部署私钥 sshCommand,
  // 导致「自愈成功后 origin 变成 https」违反 AGENTS.md §5b「严禁改回 https」。
  // 2026-10-23:gitee/gitcode 镜像远端写回已删除(弃用仓,不得由自愈复活)。
  restoreRemoteConfig()
  git(['config', 'core.hooksPath', '.husky'], true)
  git(['config', 'gc.auto', '0'], true)
  git(['config', 'gc.autodetach', 'false'], true)
  git(['config', 'maintenance.auto', 'false'], true)
  return gitUsable()
}

// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5009(门 103 C1 收口)〉首意: 把 origin(GitHub SSH)+ 部署私钥 sshCommand 写回仓库配置。
function restoreRemoteConfig() {
  git(['remote', 'set-url', 'origin', GITHUB_SSH_URL], true)
  if (!git(['remote', 'get-url', 'origin'], true))
    git(['remote', 'add', 'origin', GITHUB_SSH_URL], true)
  git(['config', 'core.sshCommand', SSH_COMMAND], true)
}

function status() {
  syncGitMeta()
  // 一次取材,三处共用(refsOk / refsReason / 计数),不得在同一轮里对同一把尺子问两遍拿两个答案
  const rv = refsVerdict()
  const health = {
    pointerOk: pointerOk(),
    gitdirOk: gitdirOk(),
    gitUsable: gitUsable(),
    // 与 gitUsable 分开的第二把尺子:裸档(config.core.bare=true)下 rev-parse 照样成功,
    // 而工作树里每条 git 命令都失败 —— 只看 gitUsable 会把"仓库不可用"报成"一切正常"。
    worktreeUsable: worktreeUsable(),
    gitBin: GIT_BIN,
    gitVersion: GIT_VERSION,
    head: git(['rev-parse', '--short', 'HEAD'], true),
    branch: git(['rev-parse', '--abbrev-ref', 'HEAD'], true),
    dirty: (git(['status', '--porcelain'], true) || '').split('\n').filter(Boolean).length,
    backupOk: existsSync(join(BACKUP, 'HEAD')),
    refsOk: rv.ok,
    // refs 这一维的"为什么"必须与 ok 同时报出:`missing: []` 在旧实现里既可能是"全部在位",
    // 也可能是"清单为空、根本没判"——只报 ok 就等于把后者写成前者(2026-10-05 实测的正是后者)。
    refsReason: rv.reason,
    refsManifestCount: rv.manifestCount,
    refsNestedVisible: rv.visibleNestedCount,
    refsMissing: missingRefs(),
    // 通知层状态如实进 --status:"已配置/无收件人/上次投递失败"必须能被人工核验,
    // 否则"接线了"只是纸面结论(只读三个小文件,零副作用,--check 口径不变)
    notify: notifySummary(),
    // core.bare 翻车现场审计的最近一份件名(null = 还没有件;含义与"没翻过"不同 ——
    // 该维自 BARE_AUDIT_SINCE 起才在位,逐条原因跑 --bare-audit-report 看)
    bareAudit: latestBareFlipAuditFile().file,
  }
  return health
}

/** 异常行描述(含 HEAD / refs 提示),main 与 daemon 共用 */
function anomalyLine(h) {
  const hint =
    h.pointerOk && h.gitdirOk && !h.gitUsable
      ? ` | HEAD=${JSON.stringify(headContent().slice(0, 60))}`
      : ''
  // refs 不健康的三种成因必须分开点名:"缺 N 个"(有清单、对不上)与"根本没清单"(未 bootstrap)
  // 处置动作完全不同 —— 后者靠学习补齐,前者靠离线重建,写成一句话会让人去查一个不存在的洞。
  const refsHint =
    h.refsOk === false
      ? h.refsReason === 'unbootstrapped'
        ? ` | 嵌套 ref 清单未 bootstrap(盘上 ${h.refsNestedVisible || 0} 个 depth>=2 引用无人看守,本轮离线学习)`
        : h.refsReason === 'undetermined'
          ? ' | 嵌套 ref 清单取不到(未判定,不得记为通过)'
          : h.refsReason === 'face-unreadable'
            ? ' | 嵌套 ref 面取不到(未判定:for-each-ref 未产出,本轮不重建、不报缺失数)'
            : ` | 缺失嵌套 ref ${(h.refsMissing || []).length} 个`
      : ''
  // 单独点名"裸档"这一型:它让其余四项全绿,却是唯一让全队 git 命令失效的那一格
  const bareHint =
    h.gitUsable && h.worktreeUsable === false ? ' | core.bare=true(工作树不可用)' : ''
  return `⚠️ 检测到 .git 异常: pointer=${h.pointerOk} gitdir=${h.gitdirOk} git=${h.gitUsable} worktree=${h.worktreeUsable}${hint}${refsHint}${bareHint}`
}

// 〈原 7 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5079(门 103 C1 收口)〉首意: —— 计划任务必须跑在非交互会话(2026-09-22 立「任务漂移自检」,2026-09-23 换 S4U 根治) ——

function registerTask() {
  // 2026-09-23:改注 S4U 非交互任务(session 0,无桌面)取代 InteractiveToken + wscript/VBS。
  // 旧链路靠 SW_HIDE,一旦 Windows Terminal 委托回来(AGENTS.md §5b 记的 09-18 事故)或那个
  // ASCII-only 的 .vbs 被删/被写入非 ASCII 文本(会弹 WSH 错误框),这层保护就连同我们最关键的
  // .git 存续守护一起失效。S4U 是结构性的:无论任务里跑什么程序都开不出窗口。
  const ps = [
    `$action = New-ScheduledTaskAction -Execute '${process.execPath.replace(/'/g, "''")}' -Argument '"${join(WORKTREE, 'scripts', 'git-guardian.mjs').replace(/'/g, "''")}"'`,
    `$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 2) -RepetitionDuration (New-TimeSpan -Days 3650)`,
    `$settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 5)`,
    `$principal = New-ScheduledTaskPrincipal -UserId $env:USERNAME -LogonType S4U -RunLevel Limited`,
    `Register-ScheduledTask -TaskName '${TASK_NAME}' -Action $action -Trigger $trigger -Settings $settings -Principal $principal -Force | Out-Null`,
    `$p = (Get-ScheduledTask -TaskName '${TASK_NAME}').Principal`,
    `Write-Output ('LOGON=' + $p.LogonType)`,
  ].join('\n')
  let out = ''
  try {
    out = execFileSync('pwsh.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], {
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      encoding: 'utf8',
      windowsHide: true,
      timeout: 90_000,
    })
  } catch (e) {
    log(`注册任务计划失败(需管理员权限?): ${String(e.message || e).slice(0, 300)}`)
    return false
  }
  if (!/LOGON=S4U/.test(out)) {
    log(`注册后回读 LogonType 非 S4U,拒绝当成成功:${out.trim().split('\n').slice(-3).join(' | ')}`)
    return false
  }
  log(`已注册任务计划 "${TASK_NAME}"(每 2 分钟自检,LogonType=S4U → session 0,结构上无弹窗)`)
  return true
}

// 〈原 17 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5122(门 103 C1 收口)〉首意: 活任务形态判定 —— 2026-09-23 首立,2026-10-25 换主通道(判定口径不动)。
const ALLOW_SCHTASKS_EXE = process.env.IHUI_ALLOW_SCHTASKS_EXE === '1'

/** 跑一段 PowerShell,拿不到(解释器不在位/报错/超时/空输出)一律返回 null ⇒ 调用方落 unknown。 */
function runPs(script, { timeoutMs = 30_000, encoding = 'utf8' } = {}) {
  const bin = pickPowerShell()?.bin
  if (!bin) return null
  try {
    const out = execFileSync(bin, ['-NoProfile', '-NonInteractive', '-Command', script], {
      encoding,
      // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      timeout: timeoutMs,
      maxBuffer: 1 << 24,
    })
    const s = String(out || '').replace(/\0/g, '')
    return s.trim() ? s : null
  } catch {
    return null
  }
}

/** 一次 PowerShell 调用同时回答"在不在"与"形态 XML":守护每 2 分钟一轮,两次冷启动 PS
 *  会把一轮巡检拖长。取不到 ⇒ null(调用方落 unknown);cmdlet 不在位 ⇒ 也 null,
 *  **不得**借此判"任务不存在"(查法失效与产物为空必须分家)。 */
function psTaskProbe() {
  return runPs(
    [
      `if ($null -eq (Get-Command Get-ScheduledTask -ErrorAction SilentlyContinue)) {`,
      `  ''`, // cmdlet 不在位 ⇒ **不得**借此判"任务不存在"(查法失效与产物为空必须分家)
      `} else {`,
      `  $t = @(Get-ScheduledTask -TaskName '${TASK_NAME}' -ErrorAction SilentlyContinue)`,
      `  if ($t.Count -eq 0) { '__MISSING__' } else { ($t[0] | Export-ScheduledTask) -join "\`n" }`,
      `}`,
    ].join('\n'),
  )
}

function taskForm() {
  const flat = (buf) => String(buf || '').replace(/\0/g, '')
  // 主通道:PowerShell(Get-ScheduledTask 读的是同一份任务存储,只是不碰黑名单里的那个 exe)。
  const probe = psTaskProbe()
  if (probe) return probe.trim() === '__MISSING__' ? 'missing' : judgeTaskForm(probe)
  // 兜底通道:schtasks.exe(**默认关** —— 黑名单机器上 spawn 它会把守护本身杀掉);
  // 形态判据一律是 lib/schtasks-form.mjs 那一份,两通道不得各写一版。
  if (!ALLOW_SCHTASKS_EXE) return 'unknown'
  let csv
  try {
    csv = flat(
      execFileSync('schtasks.exe', ['/Query', '/FO', 'CSV', '/NH'], {
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        timeout: 30_000,
        maxBuffer: 1 << 24,
      }),
    )
  } catch {
    return 'unknown' // schtasks 本身不可用 ⇒ 不下判断
  }
  if (!csv.includes(TASK_NAME)) return 'missing'
  let xml
  try {
    xml = flat(
      execFileSync('schtasks.exe', ['/Query', '/TN', TASK_NAME, '/XML'], {
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
        timeout: 30_000,
        encoding: 'buffer',
      }),
    )
  } catch {
    return 'unknown'
  }
  if (!xml.includes('<Task')) return 'unknown'
  return judgeTaskForm(xml)
}

/** 活任务形态是否可接受(供巡检调用;unknown 一律视为可接受,不在信息不足时改动任务) */
function taskActionOk() {
  return taskFormAcceptable(taskForm())
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5223(门 103 C1 收口)〉首意: 把"探针跑出了结论"与"探针没跑起来"分成三态,退出码**不参与**前者判定:
export function readProbeVerdict({ status, stdout, stderr } = {}) {
  const text = String(stdout ?? '')
  const rc = status ?? '?'
  if (text.trim() === '') {
    const errText = String(stderr ?? '')
      .replace(/\s+/g, ' ')
      .slice(0, 240)
    return { parsed: null, why: `探针未产出 stdout(rc=${rc} stderr=${errText || '(空)'})` }
  }
  try {
    const raw = JSON.parse(text)
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return { parsed: raw, why: null }
    return { parsed: null, why: `stdout 顶层不是对象(rc=${rc})` }
  } catch (e) {
    return {
      parsed: null,
      why: `输出不是 JSON(rc=${rc}):${String(e?.message ?? e)
        .replace(/\s+/g, ' ')
        .slice(0, 120)}`,
    }
  }
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5257(门 103 C1 收口)〉首意: 开工前基线新鲜度的**只报数**账(机制规格 MECHANISM-SPEC-2 §2 的守护侧挂点)。
function reportBaselineFreshness() {
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-baseline-freshness.mjs')
  if (!existsSync(script)) return
  const stampFile = join(dirname(LOG), 'baseline-freshness-stamp')
  const THROTTLE_MS = 30 * 60 * 1000
  let lastRun = 0
  try {
    lastRun = Number(readFileSync(stampFile, 'utf8').trim()) || 0
  } catch {
    lastRun = 0
  }
  const full = Date.now() - lastRun > THROTTLE_MS
  const args = ['--json', '--no-fetch']
  if (!full) args.push('--skip-drift-analysis')
  let parsed = null
  let why = null
  {
    let status = null
    let stdout = ''
    let stderr = ''
    try {
      stdout = String(
        execFileSync(process.execPath, [script, ...args], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
          timeout: 240000, // 守门 80:热路径派生一律带上限
          stdio: ['ignore', 'pipe', 'pipe'],
        }) ?? '',
      )
      status = 0
    } catch (e) {
      // 非零退出**不是**"探针坏了":判红就 exit 1。把 stdout/stderr/status 全部取回来交给
      // readProbeVerdict 分三态,不得在此直接判定为未判定(成因见该函数头注与 §5e)。
      status = typeof e?.status === 'number' ? e.status : null
      stdout = String(e?.stdout ?? '')
      stderr = String(e?.stderr ?? '')
    }
    const v = readProbeVerdict({ status, stdout, stderr })
    parsed = v.parsed
    why = v.why
  }
  if (!parsed) {
    // 判据自己跑不动 ≠ 基线过期;也 ≠ 可以静默。留一行,免得"账没了"和"账绿了"长得一样。
    // 原因必须上账:stderr 曾被 stdio 第三项 'ignore' 整条丢掉,这条"未判定"连续两天无人能答为什么。
    log(`⚠️ 基线新鲜度账不可用:未判定 —— ${why ?? '原因未取到'},不影响自愈与退出码`)
    return
  }
  if (full) {
    try {
      mkdirSync(dirname(stampFile), { recursive: true })
      writeFileSync(stampFile, String(Date.now()))
    } catch {
      /* 节流戳写失败只意味着下次多跑一遍全账,不影响判定 */
    }
  }
  const a = parsed.axes || {}
  const d = a.drift || {}
  const up = a.upstream || {}
  const mn = a.main || {}
  // 只在"有东西可看"时写行:全绿且零漂移的日子保持安静(健康时不写行是本日志的既有约定)。
  const parts = [
    `①${up.status ?? '?'}${typeof up.behind === 'number' ? `(落后 ${up.behind})` : ''}`,
    `②${mn.status ?? '?'}${typeof mn.behind === 'number' ? `(落后 ${mn.behind}/独有 ${mn.own})` : ''}`,
    `③漂移面 ${d.total ?? '?'} 个路径(源码类 ${d.sourceClass ?? '?'})`,
  ]
  if (full)
    parts.push(
      `旧基线 ${d.stale ?? '?'} 个${
        d.oldest
          ? `(最旧 ${d.oldest.commit}${typeof d.oldest.span === 'number' ? ` 落后 ${d.oldest.span} 次` : ''})`
          : ''
      }`,
    )
  const noteworthy =
    (d.total ?? 0) > 0 ||
    up.status === 'red' ||
    mn.status === 'red' ||
    (d.stale ?? 0) > 0 ||
    up.status === 'undetermined' ||
    mn.status === 'undetermined'
  if (noteworthy)
    log(`ℹ️ 基线新鲜度(只报数,不进提交链)${full ? '全账' : '便宜账'}:${parts.join(';')}`)
}

// 〈原 13 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5352(门 103 C1 收口)〉首意: 提交窗口期静默(2026-10-22 立,机主要求"提交稳定在 1 分钟内")。
// 2026-11-17 修(旧实现结构性从未生效):① 落点按 `<gitDir>/ihui-git-write.lock` 拼,而锁 11-14 已迁到仓内;② 把锁**目录**当文件读 ⇒ 恒 EISDIR ⇒ 恒 false。现落点走 lib 单源,持有者取锁内 meta.json 的 pid。
function inCommitWindow() {
  try {
    const lockDir = resolveWriteLockDir(process.cwd())
    if (!existsSync(lockDir)) return false
    let pid = 0
    try {
      pid = Number(JSON.parse(readFileSync(join(lockDir, 'meta.json'), 'utf8')).pid) || 0
    } catch {
      return true // 锁在、元信息读不到 ⇒ 按"正在提交"静默(失效方向=多静默一轮巡检)
    }
    if (!pid) return true
    try {
      process.kill(pid, 0)
      return true
    } catch {
      return false // 持有者已死 ⇒ 陈旧锁,不是提交窗口
    }
  } catch {
    return false // 失效方向是"多跑一轮巡检",不是"漏检一轮"
  }
}

const REF_MOVE_WATCH_INTERVAL_MS = Number(
  process.env.IHUI_REF_MOVE_WATCH_INTERVAL_MS || 5 * 60 * 1000,
)

const CROSS_END_DRIFT_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_DRIFT_INTERVAL_MS || 60 * 60 * 1000,
)

/**
 * 跨端三条腿(漂移尺 / 声明链自愈 / 造页闭环)的「这一轮没判」必须有**存续性门槛 + 到人**。
 *
 * 立因(2026-10-26 实测):`gen-miniapp-mirror.mjs` 里一枚未定义标识符把造页闭环打成
 * ReferenceError,daemon 每 30 分钟撞一次、连撞 8 小时,账面只有日志里同一行 ⚠️ —— 没有人被
 * 叫过,也没有任何一层把"这条腿瞎了"量出来(§5e-3 的教训同型:能看见的才谈得上修)。
 * 单轮取不到输入多半是并发争用 ⇒ 不寄信;连满门槛(默认 3 小时 ≈ 造页 6 轮 / 漂移尺 3 轮)
 * 才按结构性故障到人。取到**任何**确定结论(含倒退)⇒ 起点清零,不背着旧账到人。
 * 判机器状态 ⇒ 不进提交链(§12e)。
 */
const CROSS_END_UNDET_HORIZON_MS = Number(
  process.env.IHUI_CROSS_END_UNDET_HORIZON_MS || 3 * 60 * 60 * 1000,
)
const CROSS_END_LEGS = new Set([
  'drift',
  'mirror-heal',
  'shell-land',
  // 2026-10-27 补:本文件新装的两条腿此前不在册 ⇒ noteCrossEndUndetermined 走「未知腿」分支
  // 当场返回 { mailed:false },瞎了也无人喊(§12f「判据失效的表现永远是安静」)。
  'portal-converge',
  'rn-token-pair',
  // 2026-10-28 立:web→RN 对账腿(尺子 check-web-rn-parity.mjs)。此前不在册 ⇒ 未知腿分支
  // 当场返回 { mailed:false },这条腿瞎了也无人喊(§12f「判据失效的表现永远是安静」)。
  'web-rn-parity',
  // 2026-10-29 立:跨端驾驶舱(编排器 parity-auto.mjs)。不在册 ⇒ 它整轮跑不起来时一声不出,
  // 而"没人跑完整趟"与"跑完整趟且全绿"是两件必须分开的事(§5e-3:能看见的才谈得上修)。
  'parity-cockpit',
  // 2026-11-05 立:手写镜像页 → 壳承载的自动升级腿(sweepHandMirrorUpgrades)。与上面几枚同型失效:
  // 不在册 ⇒ noteCrossEndUndetermined / settleCrossEndLeg 双双走「未知腿」分支当场 return,
  // 连起点件都不写 ⇒ 这一格瞎了(末行不是结论 JSON / 子进程被超时掐死)永远读成"本轮没判,下轮重试",
  // 存续门槛与到人对它结构上都不存在(§12f「判据失效的表现永远是安静」)。
  'hand-upgrade',
  // 2026-11-06 立:跨端样式欠债台账(auditCrossEndDebtLedger → cross-end-ui-parity-debt.mjs)。
  // 不在册 ⇒ noteCrossEndUndetermined / settleCrossEndLeg 双双走「未知腿」分支当场 return
  // { mailed:false },连起点件都不写 ⇒ 这一格瞎了永远读成"本轮没判"(§12f 同型失效,不再重犯)。
  'debt-ledger',
])
const crossEndUndetFile = (leg) =>
  join(WORKTREE, '.ihui-agent', 'state', `cross-end-${leg}-undetermined-first.json`)

export function noteCrossEndUndetermined(leg, detail, opts = {}) {
  const {
    logger = log,
    notify = notifyGuardRed,
    horizonMs = CROSS_END_UNDET_HORIZON_MS,
    // 只为成对夹具开(测试不得碰真 .ihui-agent/state 的起点件):生产调用一律走默认值
    file = crossEndUndetFile(leg),
  } = opts
  if (!CROSS_END_LEGS.has(leg)) return { mailed: false, why: `未知腿 ${leg}(不代人决定谁该喊)` }
  return notifyEnvUndetermined(
    `跨端对齐·${leg} 这轮取不到结论`,
    detail,
    notify,
    logger,
    file,
    horizonMs,
    `cross-end-${leg}-undet`,
  )
}

export function settleCrossEndLeg(leg, opts = {}) {
  const { logger = log, file = crossEndUndetFile(leg) } = opts
  if (!CROSS_END_LEGS.has(leg)) return false
  // 常态(没有连击在册)⇒ 一声不出:各腿每 30~60 分钟各取一次结论,
  // 每轮都写一行"已清零"会把日志淹成噪声,而这格真正要被看见的是"清掉了一次在册的瞎"
  if (!existsSync(file)) return false
  clearUndeterminedStreak(file)
  logger(`ℹ️ 跨端对齐·${leg} 取到确定结论 ⇒ 撤掉在册的未判定连击起点(${file})`)
  return true
}

/**
 * 派发回写同一枚节流戳(2026-10-27 立):节流戳原先只有 attemptAt(派发前写),于是
 * 「子进程被超时掐死」与「本轮判过、无需动手」在盘面上是同一枚文件、同一句无声 ——
 * 实测 16:11/16:42 两轮造页闭环被掐死,日志只留下一句「未取到 JSON」,而两条新腿连这句都没有。
 * 本函数只在**子进程返回之后**补 finishedAt/rc ⇒ 裸 attemptAt 从此专表示"派发了但没回来"。
 * 写失败不改变判定(它是读数,不是判据),也不回落另一个面。
 */
function stampCrossEndDispatch(tickFile, attemptAtMs, r, stdout, extra = {}) {
  try {
    writeFileSync(
      tickFile,
      JSON.stringify({
        attemptAt: new Date(attemptAtMs).toISOString(),
        finishedAt: new Date().toISOString(),
        rc: typeof r?.status === 'number' ? r.status : null,
        tail: String(stdout ?? '').slice(-220),
        // 2026-10-28:web→RN 腿要把本轮计数快照当下一轮的棘轮基线,写盘格式仍是这一份
        ...extra,
      }),
      'utf8',
    )
    return true
  } catch {
    return false
  }
}

/**
 * 判据面不可变护栏 · 增量巡检腿(2026-10-30 接线,票面「两枚零派发的护栏该接线还是退役」)。
 *
 * 立因:尺子 `scripts/check-immutable-guard.mjs` 判据齐全(自检 26 例 + 镜像 16 例)、受保护面
 * 清单在仓(`scripts/data/immutable-guard.json` 6 条)、`scripts/lesson-draft.mjs` 与
 * `scripts/check-lesson-draft.mjs` 还把「写回 AGENTS.md 必须带 `immutable-exempt:`」当成自己的
 * 前置口径 —— 而全仓**零派发点**(现读 `git grep check-immutable-guard` 只命中自身/lib/镜像测试)
 * = §0.9「造好没装车 = 没有」,那条声明因此是一张空头支票。
 *
 * 为什么不挂提交链(§12e,恒红门禁令):守门执行器对注册条目**无条件追加 `--staged`**
 * (`lib/guardian-executor.mjs` 现读 `if (passStaged) cmdArgs.push('--staged')`),而本尺子的
 * `--staged` 档结构上拿不到提交信息 ⇒ 触及受保护面即 exit 2 ⇒ 一旦注册就是天天堵门。
 * 挂成阻断档的前置 = 挂点换 commit-msg 且执行器支持按门给面参数(两样都不在本仓现读能力内),
 * 所以这一格先按**旁路检测 + 到人**装车,不冒充阻断闸。
 *
 * 三态(§0.3):`bootstrapped`/`no-new-head` 只写一行(没判 ≠ 判过,更不等于零违规);
 * `breach` 到人(去重身份 = 稳定类别 `undeclared`,不把 sha/明细清单塞进身份,§5e-3);
 * `undetermined` 只写 ⚠️ 不喊人。尺子自己带游标(判"游标之后每枚恰好一次"),本腿只派发与读结论。
 * 判机器状态 ⇒ 绝不进提交链;不改本守护退出码(与 auditCrossEndParityDrift 同型)。
 * 5 分钟节流:无新提交时尺子零 git 派生(游标==HEAD 即返),不会刷爆共享仓。
 */
/**
 * 提交面「内容整片退回更早版本」巡检(2026-11-01 立,洞 A 收口)。
 *
 * 为什么由守护派而不是提交链:尺子判的是**已入库的历史**,提交者结构上无法满足"把过去改掉" ——
 * 挂进提交链就是 §12e 那条恒红门禁令的现场。而这一格此前无人复查:门 30c/84 只判暂存面与索引面,
 * 门 100/168 只判合并,收编器只在"它自己要收编"那一刻判工作树。本会话实测的两起损失
 * (`9fdbc207ba2ea5536812f8b965d7a9218bb28785` 摘掉告警身份去重、`b41b9fdce8c87fa3afb0c04ee88999d6591ac1da`
 * 摘掉部署预期窗口)走的都是"绕过钩子直接提"这条唯一落点,当场一道门都没响。
 *
 * 档位:第一版**只写守护日志 + 落台账**(`--mark` 由尺子自己写 `.ihui-agent/state/landed-revert-audit.jsonl`),
 * 不推邮件 —— §5e-1 的准入问的是"红了收信人能做什么",而首轮窗口里的存量枚数还没量过;先量一版
 * 真实命中数,再决定要不要升到人通道(升档前置 = 存量归零,同 §12e)。
 * 结论取不到 ⇒ 只记"本轮没判",绝不记绿(§0.3)。
 */
export const LANDED_REVERT_AUDIT_INTERVAL_MS = 30 * 60 * 1000

export function auditLandedReverts(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = LANDED_REVERT_AUDIT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'landed-revert-audit-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-landed-reverts.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 提交面回退巡检:尺子不在位(scripts/check-landed-reverts.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 提交面回退巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json', '--mark'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 5 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio(丢了 stdout 就等于恒读不到)
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判出回退,exit 2 = 未判定(枚举不到候选),两种都**不是**"尺子坏了"
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? r.stdout ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (!parsed || typeof parsed.state !== 'string') {
    logger(
      `⚠️ 提交面回退巡检:尺子结论不可用 —— 派生 rc=${r.status ?? '?'};stdout 前 120:${stdout.slice(0, 120) || '(空)'} ⇒ 本轮**没判**,不等于"历史是干净的"(§0.3)`,
    )
    return { ran: true, state: 'undetermined', why: '结论不可用' }
  }
  if (parsed.state === 'unjudged') {
    logger(`ℹ️ 提交面回退巡检:未判定 —— ${String(parsed.reason ?? '(无原因)').slice(0, 140)}`)
    return { ran: true, state: 'unjudged' }
  }
  const hits = parsed.findings ?? []
  if (parsed.state === 'ok') {
    logger(
      `✅ 提交面回退巡检:审 ${parsed.audited ?? 0} 枚(跳过合并 ${parsed.skippedMerges ?? 0})命中 0 处,游标基准 ${String(parsed.base ?? '(无)').slice(0, 12)}`,
    )
    return { ran: true, state: 'ok', audited: parsed.audited ?? 0 }
  }
  logger(
    `⚠️ 提交面回退巡检:审 ${parsed.audited ?? 0} 枚,命中 ${hits.length} 处"整片退回更早版本" —— 逐枚复核(该回补的回补):`,
  )
  for (const h of hits.slice(0, 20))
    logger(
      `   ⚠ ${h.commit} 「${String(h.subject ?? '').slice(0, 60)}」 ${h.path} ⇒ ` +
        // 判语必须跟着臂次走:部分回退那型 via 恒空,写"与祖先  逐字同形"是把另一臂的话套在本臂上
        // (2026-11-01 首轮生产日志就出现这种张冠李戴的行,人读了会去查根本不该查的等值关系)
        (h.kind === 'partial'
          ? `部分回退嫌疑:删 ${h.removed} 行=${((h.removed / (h.headLines || 1)) * 100).toFixed(1)}% 全文、仅补 ${h.added} 行`
          : `与祖先 ${(h.via ?? []).join('/').slice(0, 80)} 逐字同形`),
    )
  if (hits.length > 20)
    logger(`   …另有 ${hits.length - 20} 处,见台账 .ihui-agent/state/landed-revert-audit.jsonl`)
  return { ran: true, state: 'flagged', hits: hits.length }
}

export const MERGE_DROP_AUDIT_INTERVAL_MS = 30 * 60 * 1000

/**
 * 合并提交「把我方改动丢掉」巡检(2026-12-12 立,由本会话三次实测事故 + 一次反向发现驱动)。
 *
 * 与上面 auditLandedReverts 的分工是**按提交形态切**,不是重叠:
 *   · `check-landed-reverts` 判**普通提交**整片退回更早版本,并按设计**跳过合并提交**
 *     (取一侧是合并的正常结果,纳入会把每一次合并都念成回退);
 *   · 本腿只判**合并提交**把某路径回退成基线/对方原样 —— 这一格此前零观测。
 * 立此腿当日实证:`35e4abf6275` 一次丢弃 11 条路径(8 个 RN 弹层组件、SettingsScreen、
 * dialog-geometry.test.ts、分类菜单单源门 `check-category-menu-single.mjs`);并发会话自己的
 * 提交标题也写着「重落被三次 sync merge 吞掉的弹层收编与死件删除」,两边互相印证。
 *
 * 档位:与 auditLandedReverts 同档 —— **只写守护日志**、不推邮件(§5e-1 准入:先量真实命中数,
 * 升人通道的前置 = 存量归零)。判机器状态 ⇒ 绝不进提交链。结论取不到只记「本轮没判」(§0.3)。
 */
export function auditMergeDrop(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = MERGE_DROP_AUDIT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'merge-drop-audit-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-merge-drop.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 合并丢弃巡检:尺子不在位(scripts/check-merge-drop.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 合并丢弃巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json', '--limit', '20'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 5 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判出丢弃,exit 2 = 未判定,两种都**不是**"尺子坏了"
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? r.stdout ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (!parsed || typeof parsed.verdict !== 'string') {
    logger(
      `⚠️ 合并丢弃巡检:尺子结论不可用 —— 派生 rc=${r.status ?? '?'};stdout 前 120:${stdout.slice(0, 120) || '(空)'} ⇒ 本轮**没判**,不等于"合并没丢东西"(§0.3)`,
    )
    return { ran: true, state: 'undetermined', why: '结论不可用' }
  }
  if (parsed.verdict === 'unjudged') {
    logger(`ℹ️ 合并丢弃巡检:未判定 —— ${String(parsed.reason ?? '(无原因)').slice(0, 140)}`)
    return { ran: true, state: 'unjudged' }
  }
  if (parsed.verdict === 'ok') {
    logger(
      `✅ 合并丢弃巡检:审 ${parsed.merges ?? 0} 个合并提交,0 条路径被丢弃(${parsed.warns?.length ?? 0} 条双方都改,交人工)`,
    )
    return { ran: true, state: 'ok', merges: parsed.merges ?? 0 }
  }
  const reds = parsed.reds ?? []
  logger(
    `⚠️ 合并丢弃巡检:审 ${parsed.merges ?? 0} 个合并提交,${reds.length} 条路径被合并丢弃 —— 逐条复核(git show <第一父>:<路径> 取回重落):`,
  )
  for (const h of reds.slice(0, 20))
    logger(
      `   ⚠ ${String(h.sha ?? '').slice(0, 11)} ${h.path} (我方 ${String(h.mine ?? '').slice(0, 8)} → 结果回到基线 ${String(h.result ?? '').slice(0, 8)})`,
    )
  if (reds.length > 20)
    logger(`   …另有 ${reds.length - 20} 条,用 node scripts/check-merge-drop.mjs --json 看全量`)
  return { ran: true, state: 'flagged', reds: reds.length }
}

export const IMMUTABLE_GUARD_AUDIT_INTERVAL_MS = 5 * 60 * 1000

export function auditImmutableGuardNewCommits(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = IMMUTABLE_GUARD_AUDIT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'immutable-guard-audit-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-immutable-guard.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 判据面护栏巡检:尺子不在位(scripts/check-immutable-guard.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 判据面护栏巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(
              process.execPath,
              [script, '--audit-new', '--record', '--json'],
              {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
                timeout: 3 * 60 * 1000, // 守门 80:热路径派生一律带上限
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
              },
            )
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判出静默改判据面、exit 2 = 未判定;两种都**不是**"尺子坏了",结论整份在 stdout。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (
    !parsed ||
    !['clean', 'breach', 'undetermined', 'bootstrapped', 'no-new-head', 'empty-range'].includes(
      parsed.state,
    )
  ) {
    logger(
      `⚠️ 判据面护栏巡检:尺子结论不可用 —— 派生 rc=${r.status ?? '?'};` +
        `stderr 前 120:${stderr.slice(0, 120) || '(空)'} ⇒ 本轮**没判**,不等于"判据面没人动"(§0.3)`,
    )
    return { ran: true, state: 'undetermined', why: '结论不可用' }
  }
  const unsigned = parsed.unsigned ?? []
  const tail = `判 ${parsed.audited ?? 0} 枚(合并跳过 ${parsed.skippedMerges ?? 0})/ 红 ${(parsed.breaches ?? []).length} / 未判定 ${(parsed.undetermined ?? []).length} / 无签名 ${unsigned.length} / 待判 ${parsed.pending ?? 0} / 游标 ${String(parsed.cursorBefore || '(无)').slice(0, 12)}→${String(parsed.cursorAfter || '').slice(0, 12)}`
  if (parsed.state === 'breach') {
    const first = (parsed.breaches ?? [])[0] ?? {}
    const paths = (first.hits ?? []).map((h) => h.path).join(', ')
    const breachCount = (parsed.breaches ?? []).length
    logger(
      `❌ 判据面护栏巡检:静默改动判据面 ${breachCount} 枚 —— ${first.sha ?? '?'}「${String(first.subject ?? '').slice(0, 60)}」命中 ${paths || '(见 --json)'} | ${tail}`,
    )
    notify(
      '判据面被静默改动(无 immutable-exempt 声明)',
      `判据面(门体 / scripts/lib / 豁免台账 / guardian-runner / AGENTS.md)被改动,而提交信息里没有 \`immutable-exempt: <理由>\`。\n最近一枚:${first.sha ?? '?'}「${String(first.subject ?? '').slice(0, 80)}」\n命中面:${paths || '(见 --json)'}\n\n下一步(可整改):复核这枚改动是不是在削判据;确属必要改动就在下一枚提交信息里补一行 \`immutable-exempt: <≥10 字理由>\`,或复核 scripts/data/immutable-guard.json 里该面是否还该受保护。\n复跑:node scripts/check-immutable-guard.mjs --audit-new --limit 1\n\n${tail}`,
      {
        severity: 'critical',
        dedupKey: 'undeclared',
      },
    )
    return { ran: true, state: 'breach', detail: parsed }
  }
  if (parsed.state === 'undetermined') {
    logger(
      `⚠️ 判据面护栏巡检:未判定 ${(parsed.undetermined ?? []).length} 枚 —— ${String((parsed.undetermined ?? [])[0]?.detail || parsed.detail || '').slice(0, 120)} | ${tail}(不记绿,§0.3)`,
    )
    return { ran: true, state: 'undetermined', detail: parsed }
  }
  if (parsed.state === 'bootstrapped') {
    logger(
      `ℹ️ 判据面护栏巡检:游标建在 ${String(parsed.cursorAfter || '').slice(0, 12)} —— **历史提交一律未判**(存量不点红,§0.2),从下一枚起判恰好一次`,
    )
    return { ran: true, state: 'bootstrapped' }
  }
  if (parsed.state === 'no-new-head') {
    logger(`ℹ️ 判据面护栏巡检:HEAD 与游标同枚 ⇒ 本轮无新输入,零判据(${tail})`)
    return { ran: true, state: 'no-new-head' }
  }
  logger(`✅ 判据面护栏巡检:游标之后 ${(parsed.breaches ?? []).length} 枚静默改动 —— ${tail}`)
  if (unsigned.length > 0) {
    // 迁移窗口内的"仅文字理由"不再静默：逐枚点名 + 指向台账（2026-11-04 签名豁免立）。
    logger(
      `⚠️ 判据面护栏巡检:无签名豁免 ${unsigned.length} 枚(迁移窗口内,已记台账 .ihui-agent/state/immutable-guard-unsigned-ledger.jsonl):`,
    )
    for (const u of unsigned.slice(0, 10))
      logger(
        `   ⚠ ${u.sha ?? '?'}「${String(u.subject ?? '').slice(0, 60)}」${u.signatureCode || 'sig-missing'} 命中 ${(u.hits ?? []).map((h) => h.path).join(', ') || '(见 --json)'} 窗口至 ${u.windowUntil ?? '(未设置)'}`,
      )
  }
  return { ran: true, state: 'clean', detail: parsed }
}

/** 下载栏运行期真值健康对账的节流窗口(30 分钟:站点侧 ISR 600s + CDN 600s,再密就是自己造重复告警) */
export const DOWNLOADS_HEALTH_INTERVAL_MS = 30 * 60 * 1000

/**
 * 下载栏八端 + 整站新鲜度巡检(2026-11-03 立)—— `check-downloads-live-health.mjs` 唯一的调度器。
 *
 * 立因(同日只读审计现读):下载栏的降级契约是「取不到就不覆盖底稿」,八端里 cli / extension /
 * 微信小程序码 / mobile 四条腿**没有任何一道哨兵在读**;`/downloads.json` 的形状与新鲜度也无人核对,
 * `generatedAt` 全仓零消费者 —— 站点整体停止刷新时没有一个人会知道。判据本体住在那把尺子里
 * (含两轮确认,防一次网络抖动喊人),本层只做派发 + 三态归桶 + 台账。
 *
 * 三态不并桶:red ⇒ 一封(身份只取「类别 + 计数档」,不含时刻/sha,§5e-3);unjudged ⇒ 只写日志
 * **不记绿**;ok ⇒ 静默。上一轮读数写进 `downloads-live-health-last.json` 供尺子做两轮确认 ——
 * 只有判出结论的一轮才写(拿不到结论就把台账留在原地,免得把"没判成"洗成"这轮没问题")。
 */
export function sweepDownloadsLiveHealth(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DOWNLOADS_HEALTH_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'downloads-live-health-tick.ts'),
    stateFile = join(dirname(LOG), 'downloads-live-health-last.json'),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
    writeFile = (p, s) => writeFileSync(p, s, 'utf8'),
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-downloads-live-health.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 下载栏健康巡检:尺子不在位(scripts/check-downloads-live-health.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子不在位' }
  }
  if (existsSync(tickFile)) {
    try {
      if (now - statSync(tickFile).mtimeMs < intervalMs) return { ran: false, why: '未到节流窗口' }
    } catch {
      /* 量不到 mtime ⇒ 当作没跑过,宁可多跑一轮 */
    }
  }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFile(tickFile, new Date(now).toISOString())
  } catch (e) {
    logger(`⚠️ 下载栏健康巡检:节流戳写不掉(${String(e?.message ?? e).slice(0, 80)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 90 * 1000, // 两臂超时 5s + 15s + 一次重试 6s,留足余量(守门 80:热路径一律带上限)
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判出红、exit 2 = 未判定;两种都不是"尺子坏了",结论整份在 stdout
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  const stdout = String(r.out ?? r.stdout ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (!parsed || !['ok', 'red', 'unjudged'].includes(parsed.state)) {
    logger(
      `⚠️ 下载栏健康巡检:尺子结论不可用 —— 派生 rc=${r.status ?? '?'};` +
        `stderr 前 120:${String(r.err ?? r.stderr ?? '').slice(0, 120) || '(空)'} ⇒ 本轮**没判**,不等于"下载栏没问题"(§0.3)`,
    )
    return { ran: true, state: 'undetermined', why: '结论不可用' }
  }
  if (parsed.state === 'unjudged') {
    logger(
      `⚠️ 下载栏健康巡检:未判定 —— ${String(parsed.reason ?? '(未给原因)').slice(0, 120)} | 臂:${(parsed.tried ?? []).join(' → ')}(不记绿,§0.3)`,
    )
    return { ran: true, state: 'undetermined', detail: parsed }
  }
  // 台账:供下一轮做两轮确认。只有判出结论的一轮才写。
  try {
    const states = {}
    for (const x of parsed.readings ?? []) states[x.platform] = x.source
    writeFile(
      stateFile,
      JSON.stringify({
        at: new Date(now).toISOString(),
        findings: (parsed.findings ?? []).map((f) => ({ id: f.id })),
        states,
      }),
      'utf8',
    )
  } catch (e) {
    logger(
      `⚠️ 下载栏健康巡检:台账写不掉(${String(e?.message ?? e).slice(0, 80)})——两轮确认会退化成单轮即报`,
    )
  }
  const hit = (parsed.findings ?? []).filter((f) => f.immediate)
  if (hit.length === 0) {
    const pend = (parsed.pending ?? []).length
    logger(
      `✅ 下载栏健康巡检:八端读数正常 —— ${parsed.readings?.length ?? 0} 端${
        pend ? `;另有 ${pend} 条待第二轮确认` : ''
      }`,
    )
    return { ran: true, state: 'ok', ends: parsed.readings?.length ?? 0, pending: pend }
  }
  const tier = hit.length <= 2 ? '2' : hit.length <= 5 ? '5' : 'many'
  logger(`❌ 下载栏健康巡检:${hit.length} 条判红(档 ${tier}) —— ${hit.map((f) => f.id).join(', ')}`)
  notify(
    '下载栏运行期真值判红(有端拿不到数或整站停止刷新)',
    [
      '站点下载栏的读数本轮判红 —— 用户看到的直接后果是**某一端没有版本号/没有安装包体积**,或**整栏停在旧值上不再刷新**。',
      ...hit.map((f) => `  ✗ [${f.id}] ${f.detail}`),
      '',
      '下一步(按读数逐条,都可当场执行):',
      '  ① 先看是哪条腿:`node scripts/check-downloads-live-health.mjs --json` 的 readings 会给每端 source/reason;',
      '  ② 某端 unavailable ⇒ 查该端发布链有没有登记新值:安卓/鸿蒙查 `app_versions` 注册表与站点腿指针',
      '     (`curl -sI -H "Host: www.aizhs.top" http://127.0.0.1:80/downloads/mobile/ihui-ai-latest.apk`),',
      '     iOS 查 `publish-mobile-ipa.mjs` 有没有翻指针,桌面查 GitHub Release `desktop-v*`,CLI 查 npm `ihui-cli` dist-tags;',
      '  ③ 整站 stale ⇒ 部署环是否在构建/切流:`D:/DevEnv/ihui-prod/deploy/win/deploy-loop.log` 尾部;',
      '  ④ sizeBytes=0 ⇒ 站点腿 `IHUI-IMAGE-CDN` 是否在听 127.0.0.1:80(体积由本机臂 HEAD 实物量出来)。',
      `臂:${(parsed.tried ?? []).join(' → ')} | 新鲜度:${JSON.stringify(parsed.agesMs ?? null)}`,
      '',
      `读数现读:${(parsed.readings ?? []).map((x) => `${x.platform}=${x.source}${x.version ? `@${x.version}` : ''}`).join(' ')}`,
    ].join('\n'),
    { severity: 'critical', dedupKey: `downloads-health;red=${tier}` },
  )
  return { ran: true, state: 'red', detail: parsed }
}

/** 根护栏清单同批对账的节流窗口(15 分钟:部署环每 60 秒判一次根护栏,停摆半小时内必须有人知道) */
export const ROOT_GUARD_MANIFEST_AUDIT_INTERVAL_MS = 15 * 60 * 1000

/**
 * 根护栏清单自洽性巡检(2026-10-31 立)—— `check-root-guard-manifest-sync.mjs` 唯一的调度器。
 *
 * 立因:root-guard 清单绑住 guardian-runner 的 sha,而部署环每轮在 fetch/对齐**之前**跑
 * `root-guard --check` ⇒ 只要有一枚提交改了 guardian-runner 没同批 --seal,prod 签出一对齐就
 * 永久 fail-closed(重封又是一枚新提交,墙不会自己倒)。2026-10-31 一天内撞两次:07:17 的
 * 10790ffb22 让 02:00 之后的提交全没上线,13:26 那轮同型复发。
 *
 * 为什么不挂提交链(§12e):它判的是「仓库当前是否自洽」这一**状态**,挂成 blocking 就把上一席
 * 落下的漂移定责给下一席,而下一席结构上补不动(补 README 点名撞门 173 的活性声明开放集合,
 * 补 AGENTS 点名撞门 207 的体积预算)⇒ 唯一能落地的档是守护 tick + 到人邮件。
 *
 * 三态不并桶:drift ⇒ 到人(可整改动作写进正文);unjudged ⇒ 只记日志不记绿(§0.3);
 * ok ⇒ 静默,零写盘零派生。去重身份 = 「面 + 类别 + 枚举态」,不含时刻/sha/计数(§5e-3)。
 *
 * 为什么必须判两面(2026-11-03 实测的盲区):尺子的默认面是本机 HEAD,而部署环构建的是**远端 tip**。
 * 本机 main 落后 origin 317 枚那段时间,巡检连判 12 轮「✅ 自洽」(03:54Z / 04:09Z 逐条在日志里),
 * 部署环同时在 12:01 / 12:03 / 12:06 三轮 verdict=fail —— 墙立了 4.7 小时,守护这一侧一次没喊。
 * 现在两面各判一次、分别进桶:head 面红 = 本机在飞的改动没同批重封;remote 面红 = 远端已入库的那枚
 * 会把部署环冻住。收信人要做的仍是同一件事(复核 + --seal + 同枚推送),只是墙的位置不同。
 */
export function auditRootGuardManifestSync(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = ROOT_GUARD_MANIFEST_AUDIT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'root-guard-manifest-audit-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-root-guard-manifest-sync.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 根护栏清单巡检:尺子不在位(scripts/check-root-guard-manifest-sync.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 根护栏清单巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : (extraArgs) => {
          try {
            const out = execFileSync(process.execPath, [script, '--json', ...(extraArgs ?? [])], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 2 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:派生必须显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判出不自洽、exit 2 = 未判定;两种都**不是**尺子坏了,结论整份在 stdout。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  // 两面各判一次,分桶不并桶(§0.3):head = 本机在飞;remote = 部署环下一轮真正会构建的那面
  const faceArgs = [
    { label: 'head', argv: [] },
    { label: 'remote', argv: ['--against-remote', 'origin'] },
  ]
  const probe = faceArgs.map((f) => {
    const r = run(f.argv)
    const stdout = String(r?.out ?? r?.stdout ?? '')
    let doc = null
    try {
      const a = stdout.indexOf('{')
      const b = stdout.lastIndexOf('}')
      if (a >= 0 && b > a) doc = JSON.parse(stdout.slice(a, b + 1))
    } catch {
      /* 落到下面「结论不可用」那一支 */
    }
    return { label: f.label, doc, raw: r, stderr: String(r?.err ?? r?.stderr ?? '') }
  })
  for (const x of probe) {
    if (x.doc && typeof x.doc.state === 'string') continue
    logger(
      `⚠️ 根护栏清单巡检:${x.label} 面尺子结论不可用 —— 派生 rc=${x.raw?.status ?? '?'};` +
        `stderr 前 120:${x.stderr.slice(0, 120) || '(空)'} ⇒ 这一面**没判**,不等于"清单自洽"(§0.3)`,
    )
  }
  const rows = probe
    .filter((x) => x.doc && typeof x.doc.state === 'string')
    .map((x) => {
      const drift = (x.doc.drift ?? []).map((y) => y.id).join(', ')
      const rev = typeof x.doc.rev === 'string' && x.doc.rev !== '' ? x.doc.rev : null
      return {
        label: x.label,
        state: x.doc.state,
        rev,
        names: drift,
        reason: x.doc.reason ?? '(未给原因)',
        tail:
          `面=${x.label} / 不自洽 ${(x.doc.drift ?? []).length} 目标 / advisory ${(x.doc.advisory ?? []).length}` +
          (rev ? ` / tip=${rev.slice(0, 12)}` : ''),
      }
    })
  for (const x of rows) {
    if (x.state === 'ok') logger(`✅ 根护栏清单巡检:清单与规则文件自洽 —— ${x.tail}`)
    if (x.state === 'unjudged')
      logger(
        `⚠️ 根护栏清单巡检:未判定 —— ${String(x.reason).slice(0, 120)} | ${x.tail}(不记绿,§0.3)`,
      )
  }
  const driftRows = rows.filter((x) => x.state === 'drift')
  if (driftRows.length > 0) {
    for (const x of driftRows) {
      logger(`❌ 根护栏清单巡检:清单与规则文件脱钩 —— ${x.names || '(未点名)'} | ${x.tail}`)
      const revArg = x.rev ?? 'HEAD'
      const reRun =
        x.label === 'remote'
          ? 'node scripts/check-root-guard-manifest-sync.mjs --json --against-remote origin'
          : 'node scripts/check-root-guard-manifest-sync.mjs --json'
      notify(
        '根护栏清单与规则文件脱钩(部署环正在 fail-closed)',
        [
          `root-guard 清单绑定的规则文件内容与清单本身不一致(本轮判的是 **${x.label}** 面,tip=${revArg})`,
          '⇒ 部署环每轮在拉取更新**前**跑 `root-guard --check` 拿非 0 ⇒ **prod 不再上线任何提交**。',
          '(2026-10-31 与 11-03 各撞两回;11-03 那次墙立了 4.7 小时,守护侧一直报"自洽"——因为本机 HEAD 落后远端 317 枚。)',
          `命中目标:${x.names || '(见 --json)'}`,
          '',
          '下一步(可当场执行):',
          `① 复核那一面的改动是否确属必要 —— node scripts/root-guard.mjs --check --against-rev ${revArg}`,
          '② 确属必要就重封并**单独成枚**提交推送 —— node scripts/root-guard.mjs --seal --reason "<复核结论>" 然后',
          '   node scripts/safe-commit.mjs -m "chore(root-guard): 重新封存清单 …" -- scripts/data/root-guard-manifest.json',
          '③ 若 prod 签出停在不自洽的那枚,把它对齐到自洽的 origin/main 后重启 IHUI-DEPLOYLOOP ——',
          '   cd D:/DevEnv/ihui-prod && git fetch origin main && git merge --ff-only FETCH_HEAD',
          `复跑:${reRun}`,
          '',
          x.tail,
        ].join('\n'),
        { severity: 'critical', dedupKey: `face=${x.label};manifest-drift` },
      )
    }
    return { ran: true, state: 'drift', detail: rows }
  }
  const unjudged = probe.filter((x) => !x.doc || x.doc.state === 'unjudged').map((x) => x.label)
  if (rows.length === 0 || unjudged.length > 0) {
    return { ran: true, state: 'undetermined', why: '至少一面未判定', detail: rows }
  }
  return { ran: true, state: 'ok', detail: rows }
}

/**
 * 跨端对齐漂移巡检(2026-10-26 立):尺子 `check-cross-end-parity-drift.mjs` 的头注自述
 * 「供 git-guardian 巡检轮派发」,而全仓此前**零派发** —— 判据齐全却无人调度,失效形态是安静
 * (§0.9「造好没装车」= 没有)。本函数是它唯一的调度器。
 *
 * 三态(§0.3):ok 只写一行读数(涨跌都要有证据链);regressed 到人(§5e-1:正文自带可执行
 * 下一步,去重身份 = 倒退维名,不把会抖动的明细清单塞进去重键);undetermined 只写 ⚠️,
 * 不喊人也不记绿。判机器状态 ⇒ 绝不进提交链(§12e);不改本守护退出码(与
 * auditSweeperLiveness 同型)。60 分钟节流:尺子要跑三道子对账器(每次数秒),而漂移是慢变量。
 */
export function auditCrossEndParityDrift(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_DRIFT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'cross-end-drift-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('drift'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-cross-end-parity-drift.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 跨端漂移巡检:尺子不在位(scripts/check-cross-end-parity-drift.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 跨端漂移巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--record', '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 5 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判出倒退、exit 2 = 未判定;两种都**不是**"尺子坏了",结论整份在 stdout。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.out ?? r.stdout ?? ''))
  // runner 两种契约都收:生产派生(`{ok,out,err,status}`)与镜像测试(`{status,stdout,stderr}`)。
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (!parsed || !['ok', 'regressed', 'undetermined'].includes(parsed.state)) {
    logger(
      `⚠️ 跨端漂移巡检:尺子结论不可用:未判定 —— ${stderr.slice(0, 120) || '未取到 JSON'}` +
        ` ⇒ 本轮没判,不等于"没有倒退"`,
    )
    noteCrossEndUndetermined(
      'drift',
      `派生 rc=${r.status ?? '?'};stderr 前 120:${stderr.slice(0, 120) || '(空)'}\n` +
        `这表示**漂移尺这一格现在是瞎的**(对齐倒退没人量得到),不是"没有倒退"。\n` +
        `出路:node scripts/check-cross-end-parity-drift.mjs(只读复跑,看它实际报什么)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, state: 'unparsed' }
  }
  const cur = parsed.cur ?? {}
  const reasons = Array.isArray(parsed.reasons) ? parsed.reasons : []
  if (parsed.state === 'undetermined') {
    logger(
      `⚠️ 跨端漂移巡检:未判定(${parsed.why ?? '子对账器取不到结论'})⇒ 本轮没判,` +
        `既不算"对齐了"也不算"倒退了"(§0.3)`,
    )
    noteCrossEndUndetermined(
      'drift',
      `尺子自己报未判定:${String(parsed.why ?? '未附原因').slice(0, 200)}\n` +
        `出路:node scripts/check-cross-end-parity-drift.mjs --json(看三态与 reasons 是否取不到输入)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, state: 'undetermined', why: parsed.why ?? null }
  }
  settleCrossEndLeg('drift', { logger, file: undetFile })
  if (parsed.state === 'regressed') {
    const dims = reasons.map((x) => x?.dim).filter(Boolean)
    const detail =
      `跨端对齐倒退 ${reasons.length} 维:` +
      reasons.map((x) => `\n· ${x?.dim}:${x?.detail}`).join('') +
      `\n\n可执行下一步:① node scripts/check-cross-end-parity-drift.mjs 看三态与 reasons;` +
      `② 账本文档落后(mirror 净增而文档未重生成)⇒ node scripts/report-rn-miniapp-gaps.mjs ` +
      `--write docs/engineering/rn-miniapp-parity-matrix.md;` +
      `③ 镜像/登记真倒退 ⇒ 按 reasons 的维定位本次改动,或 node scripts/repair-cross-end-mirror.mjs 预演补回声明链。`
    logger(`⚠️ 跨端对齐倒退:${dims.join(',') || '未命名维度'} ⇒ 已按稳定身份到人`)
    notify('跨端对齐倒退', detail, {
      severity: 'warning',
      dedupKey: `cross-end-drift;${[...new Set(dims)].sort().join('+')}`,
      logger,
    })
    return { ran: true, ok: false, state: 'regressed', dims, reasons }
  }
  logger(
    `✅ 跨端对齐漂移:无倒退(共享屏镜像 ${cur.mirrored ?? '?'}/${cur.sharedTotal ?? '?'}` +
      ` · web→RN 已登记 ${cur.aligned ?? '?'} / 未映射 ${cur.unmapped ?? '?'}` +
      ` · 门 128 判红 ${cur.coverageRed ?? '?'} · 登记表腐烂 ${cur.mapRot ?? '?'})`,
  )
  return { ran: true, ok: true, state: 'ok', cur }
}

const CROSS_END_DEBT_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_DEBT_INTERVAL_MS || 60 * 60 * 1000,
)
/**
 * 派生上限必须**大于**尺子自己内部那道对账门的超时(现读 `scripts/cross-end-ui-parity-debt.mjs`
 * 的 `GATE_TIMEOUT_MS` = 600_000 ms):掐在一轮全量对账跑完之前 ⇒ 结论恒取不到 ⇒ 这一格永远
 * "未判定",而账面看起来只是"本轮没判"(§0.3 的反面:把掐死读成没事)。
 * 接线现读:单轮 21 秒、stdout 103,452 字节、rc=1(2026-11-06)⇒ maxBuffer 4 MiB 有余量,
 * 超限走 ENOBUFS ⇒ status=null ⇒ 落未判定,不猜。
 */
const CROSS_END_DEBT_TIMEOUT_MS = Number(
  process.env.IHUI_CROSS_END_DEBT_TIMEOUT_MS || 12 * 60 * 1000,
)

/**
 * 跨端样式欠债台账巡检(2026-11-06 接线)。
 *
 * 立因:只读尺 `scripts/cross-end-ui-parity-debt.mjs`(轴一 miniapp↔RN 四维 + 轴二 web↔RN 五维;
 * 判据全部消费门 128 `check-cross-end-ui-parity.mjs --json`,自己零复算)判据齐全、镜像测试在册,
 * 而全仓**零调度点**(接线现读:`git grep -n cross-end-ui-parity-debt` 只命中门 128 的头注文案、
 * 它自己的镜像测试与它本体)= §0.9「造好没装车 = 没有」。本函数是它唯一的调度器。
 *
 * 与 `auditCrossEndParityDrift` **不是重复**(现读该尺的取材清单:coverage / web-rn-screen-parity
 * / mirror-fidelity / conversion 四条子尺,不含门 128 的同名配对组件几何轴)⇒ 两把尺输入集不相交,
 * 派生成本也不是同一份,拿"已经有人跑跨端"给这一格免检是假账。
 *
 * 三态(§0.3;退出码语义由尺子自己的 `checkVerdict()` 定义,本层只搬运、不重算):
 *   rc=0 两轴均无回潮 ⇒ ✅ 一行读数(未裁决/合计/配对数/基线时刻全部现读,不写死);
 *   rc=1 有族欠债上升 ⇒ ❌ 逐族点名写日志,**默认不到人**(理由见下,取舍就写在这里);
 *   rc=2 / 结论 JSON 取不到 / rc 不在 {0,1,2} / rc=1 却点不出名 ⇒ 未判定:既不记绿也不冒红,
 *          落 undetermined 起点件并逐条点名"哪一轴没有输入"。
 *
 * **为什么 rc=1 不发到人(§5e-1 准入之问:红了收信人能做什么?)**:这把尺的 1 是**长期态**——
 * 接线那一轮实测就是「轴一 5 族欠债上升」,而 `againstBaseline.baseline` 仍是 2026-10-22 那枚在册
 * 快照,即这 5 条既非本次改动引入、也没有"当场改一行"的出路:收信人能动的是**按族派单收口**,
 * 那是台账的活,不是收件箱的活。挂上邮件就变成 §12e 明令禁止的恒响警报(恒响的信唯一结局是逼人
 * 屏蔽整条到人通道,连真正能整改的一起淹掉)。升到人档的前置 = 现存涨项归零后再观察一轮。
 * 要提前开:显式 `IHUI_CROSS_END_DEBT_MAIL=1`(去重身份 = `cross-end-debt;debt-up`,按稳定语义、
 * 不把会抖动的族明细塞进身份,§5e-3)。
 * 反过来"这一格瞎了"(未判定连击满 `CROSS_END_UNDET_HORIZON_MS`)**仍**按既有
 * `noteCrossEndUndetermined` 机制到人 —— 那是结构性故障、出路明确(手动复跑尺子 / 查门 128 是否
 * 真跑不动),与"族涨"是两件事,不得混为一谈。
 *
 * 节流 60 分钟(与同族 drift 腿一致):尺子内部要跑门 128 的全量对账(实测 21 秒),欠债是慢变量。
 * **配额先写后跑**:节流戳在派生**之前**落盘(裸 `attemptAt` 从此专表示"派发了但没回来"),
 * 派生返回后由 `stampCrossEndDispatch` 补 finishedAt/rc —— 与本文件其余跨端腿逐字同型。
 * 判机器状态 ⇒ 绝不进提交链(§12e);不改本守护退出码(与 auditCrossEndParityDrift 同型)。
 *
 * 轴的"在册"只认尺子自述(接线现读:HEAD 面 `schema: 2` 只有轴一,`schema: 3` 的轴二仍在别席未提交
 * 的工作树里):本层不把"这版尺子压根没第二条轴"读成瞎(那是没造,不是没判 ⇒ 读数行显式写「仅轴一」),
 * 而尺子自称有第二条轴却读不出对比段 ⇒ 口径漂移 ⇒ 落未判定,两种情形不混桶。
 */
export function auditCrossEndDebtLedger(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_DEBT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'cross-end-debt-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    mailDebtUp = process.env.IHUI_CROSS_END_DEBT_MAIL === '1',
    timeoutMs = CROSS_END_DEBT_TIMEOUT_MS,
    // 这两枚只为准成对夹具而开(测试不得碰真 .ihui-agent/state 的起点件,也不得等真 3 小时;
    // script 注入只为"尺子不在位"那一格夹具):生产调用一律走默认值,语义与不带参数逐字相同。
    script = join(dirname(fileURLToPath(import.meta.url)), 'cross-end-ui-parity-debt.mjs'),
    undetFile = crossEndUndetFile('debt-ledger'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  if (!existsSync(script)) {
    logger(
      'ℹ️ 跨端欠债台账:尺子不在位(scripts/cross-end-ui-parity-debt.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 跨端欠债台账:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json', '--check'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: timeoutMs, // 守门 80:热路径派生一律带上限(取值见上方常量注释)
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:不显式接管 stdio 在本机稳定 EBUSY
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // rc=1 是"量到族涨"、rc=2 是"某一轴没输入",两种都**不是**尺子坏了;
            // 结论整份在 stdout(e.stdout)里,照常出账 —— 与尺子自己的 parseGateOutput 同一口径。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.out ?? r.stdout ?? ''))
  // runner 两种契约都收:生产派生(`{ok,out,err,status}`)与镜像测试(`{status,stdout,stderr}`)。
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  const rc = typeof r.status === 'number' ? r.status : null
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  /** 未判定的唯一出口:⚠️ 一行 + 起点件,**不**记绿也不冒红;明细逐条点名,不写"可能"。 */
  const undet = (why, state) => {
    logger(
      `⚠️ 跨端欠债台账:未判定 —— ${String(why).slice(0, 200)} ⇒ 本轮没判,` +
        `既不等于"欠债没涨"也不等于"涨了"(§0.3)`,
    )
    noteCrossEndUndetermined(
      'debt-ledger',
      `派生 rc=${rc === null ? '?' : rc};${why}\n` +
        `stderr 前 160:${stderr.slice(0, 160) || '(空)'}\n` +
        `这表示**跨端样式欠债这一格现在是瞎的**(涨跌无人量得到),不是"没有欠债"。\n` +
        `出路:① node scripts/cross-end-ui-parity-debt.mjs --json --check(只读复跑,看它实际报什么)` +
        ` ② 它唯一的输入是 node scripts/check-cross-end-ui-parity.mjs --json(门 128;` +
        `它 rc=1 是"量到分叉"而不是跑不动,别按红门去改口径)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, state }
  }
  if (!parsed) {
    return undet('未取到结论 JSON(子进程被超时掐死 / 末行不是 JSON / 门的口径改了)', 'unparsed')
  }
  const upA = Array.isArray(parsed.againstBaseline?.up) ? parsed.againstBaseline.up : null
  const upB = Array.isArray(parsed.againstBaselineWebRn?.up) ? parsed.againstBaselineWebRn.up : null
  /**
   * 轴二(web↔RN)是不是**在册**:只认尺子自己的自述(schema ≥ 3,或吐出 webRnState)。
   * 接线现读:HEAD 面那把尺是 `schema: 2`(只有轴一),`schema: 3` 的轴二仍在别席的未提交工作树里
   * ⇒ 本层绝不把"这一版尺子压根没第二条轴"当成瞎(那是没造,不是没判);而一旦尺子自称有第二条轴
   * 却读不出对比段,那才是口径漂移 ⇒ 落未判定。两种情形分别点名,不混桶。
   */
  const axis2InLedger = Number(parsed.schema ?? 0) >= 3 || typeof parsed.webRnState === 'string'
  const fmtUp = (x) =>
    `${x?.name ?? '(未命名)'} ${x?.from ?? '(新出现)'} → ${x?.to ?? '?'}(+${x?.delta ?? '?'})`
  if (rc === 2) {
    const gaps = []
    if (axis2InLedger && parsed.webRnState && parsed.webRnState !== 'judged') {
      gaps.push(`轴二 ${parsed.webRnState}:${parsed.webRnWhy ?? '(尺子未附原因)'}`)
    }
    if (!upA) gaps.push('轴一基线对比段 againstBaseline.up 不在(口径变了)')
    if (!Array.isArray(parsed.families)) gaps.push('轴一族表段 families 不在(口径变了)')
    if (axis2InLedger && !upB) {
      gaps.push('尺子自述轴二在册(schema≥3)却读不出 againstBaselineWebRn 段(口径变了)')
    }
    if (gaps.length === 0) {
      gaps.push(
        `尺子自述未判定:${
          stderr
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)[0] ?? '(stderr 空)'
        }`,
      )
    }
    return undet(gaps.join(' | '), 'undetermined')
  }
  if (rc !== 0 && rc !== 1) {
    return undet(`退出码 ${rc} 不在三态语义(0/1/2)之内 ⇒ 本层不猜结论`, 'undetermined')
  }
  if (!upA) {
    return undet(
      '轴一基线对比段 againstBaseline.up 不在 ⇒ 涨跌无人量得到,不拿"读不到"当持平',
      'unparsed',
    )
  }
  if (axis2InLedger && !upB) {
    return undet(
      '尺子自述轴二在册却读不到对比段 againstBaselineWebRn.up ⇒ 不拿缺段当持平',
      'unparsed',
    )
  }
  const upBsafe = upB ?? []
  if (rc === 1 && upA.length === 0 && upBsafe.length === 0) {
    // rc=1 却说有族涨、而两轴都点不出名 = 枚举到 0 个候选 ⇒ 判死不记绿(§0.3),不猜是谁涨了。
    return undet('rc=1(尺子判有族涨)但两轴 up 清单均为空 ⇒ 口径漂移,点不出名', 'unparsed')
  }
  settleCrossEndLeg('debt-ledger', { logger, file: undetFile })
  const axisNote = axis2InLedger
    ? '两轴'
    : `仅轴一(这把尺自述 schema=${parsed.schema ?? '?'},无第二条轴)`
  const baselineOf = (p) => p?.againstBaseline?.baseline ?? '未在册'
  if (rc === 1) {
    const named =
      `轴一 ${upA.length} 族涨:${upA.map(fmtUp).join(' · ') || '(无)'}` +
      (upBsafe.length ? ` / 轴二 ${upBsafe.length} 对涨:${upBsafe.map(fmtUp).join(' · ')}` : '')
    logger(
      `❌ 跨端样式欠债台账:${axisNote} 有族涨 —— ${named}(未裁决 ${parsed.openTotal ?? '?'}` +
        `/${parsed.total ?? '?'} 读数 · 同名配对 ${parsed.pairCount ?? '?'} · 基线 ${baselineOf(parsed)})`,
    )
    logger(
      '  ⓘ 本条刻意不到人(§5e-1:基线时刻早于本轮,这些涨项不是本次改动引入,能做的动作是按族派单' +
        '收口而非当场修;升到人档的前置 = 现存涨项归零,或显式 IHUI_CROSS_END_DEBT_MAIL=1)',
    )
    if (mailDebtUp) {
      notify(
        '跨端样式欠债台账:有族欠债上升',
        [
          `${axisNote} 有族涨`,
          named,
          '',
          `轴一 未裁决 ${parsed.openTotal ?? '?'} / 合计读数 ${parsed.total ?? '?'}` +
            ` / 同名配对 ${parsed.pairCount ?? '?'}`,
          `在册基线时刻:${baselineOf(parsed)}`,
          '',
          '下一步(可执行):',
          '① node scripts/cross-end-ui-parity-debt.mjs   # 两条轴的族表 + 与在册快照对比',
          '② node scripts/check-cross-end-ui-parity.mjs  # 门 128 逐条点名(仅小程序档/仅 RN 档/同名常量不同值)',
          '③ 收口后的验收 = 该族名单行下降 + 该族两端截图同形(尺子头注口径)',
          '',
          stderr.slice(0, 300),
        ].join('\n'),
        { severity: 'warning', dedupKey: 'cross-end-debt;debt-up', logger },
      )
    }
    return {
      ran: true,
      ok: false,
      state: 'debt-up',
      up: upA.length + upBsafe.length,
      detail: { axis1: upA, axis2: upBsafe },
    }
  }
  logger(
    `✅ 跨端样式欠债台账:${axisNote} 均无回潮(轴一 未裁决 ${parsed.openTotal ?? '?'}/${parsed.total ?? '?'}` +
      ` · 同名配对 ${parsed.pairCount ?? '?'} · 基线 ${baselineOf(parsed)}` +
      `${
        axis2InLedger
          ? ` · 轴二 ${parsed.webRnState ?? '?'}${parsed.webRn?.total === undefined ? '' : ` total ${parsed.webRn.total}`}`
          : ''
      })`,
  )
  return { ran: true, ok: true, state: 'ok', axis2InLedger }
}

const PARITY_COCKPIT_INTERVAL_MS = Number(
  process.env.IHUI_PARITY_COCKPIT_INTERVAL_MS || 60 * 60 * 1000,
)

/**
 * 跨端驾驶舱巡检(2026-10-29 立):`scripts/parity-auto.mjs` 自述是「web→RN→小程序全自动管线的
 * 唯一入口」,而全仓对它**零调用点**(git log -S 只命中造它自己那枚提交)—— 与前两格同型:
 * 判据齐全却无人调度,失效形态是安静(§0.9「造好没装车」= 没有)。而它一绿一红的口径直接决定
 * 收口判断:当天就有人据它的 fast 档「阶段 11 全绿」宣布三端已对齐收口,而同一时刻漂移哨兵报
 * regressed —— 那条链此前没有任何一层会自动跑完整一趟并留下机读结论。
 *
 * 只跑**只读档**(不带 --apply/--apply-decl/--apply-gen ⇒ 结构上写不了盘,零副作用);
 * 结论三态(§0.3):全绿 ok / 有阶段红 regressed / 有阶段未判定或未取到 JSON ⇒ undetermined,
 * 一律**只写日志与台账,不喊人**:驾驶舱是各腿结论的汇总面,每一维的红在各自那条腿里已经按
 * 稳定身份到人,再从这里寄一次就是同一故障双份(§5e-1 去重按语义身份,不按刷屏次数)。
 * 判机器状态 ⇒ 绝不进提交链(§12e);不改本守护退出码。
 */
export function sweepParityCockpit(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = PARITY_COCKPIT_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'parity-cockpit-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('parity-cockpit'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'parity-auto.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 跨端驾驶舱巡检:器物不在位(scripts/parity-auto.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  // 节流戳排在阻塞调用**之前**:写在这条腿跑完之后,一旦它挂死就永远记不上"试过了",
  // 每个 tick 重派一次(自愈配额必须先写后跑)。
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 跨端驾驶舱巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 12 * 60 * 1000, // 全量档 15 阶段实测 ~150s;最坏单阶段上限 900s
              maxBuffer: 1 << 24,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g:漏此参数稳定 EBUSY
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // 驾驶舱 exit 1 = 有红灯、exit 2 = 有阶段未判定;两种都**不是**"编排器坏了"。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (!parsed || !parsed.counts) {
    logger(
      `⚠️ 跨端驾驶舱巡检:结论不可用 ⇒ 本轮没判,不等于"管线是绿的"(§0.3)` +
        ` —— ${stderr.slice(0, 120) || '未取到 JSON'}`,
    )
    noteCrossEndUndetermined(
      'parity-cockpit',
      `派生 rc=${r.status ?? '?'};stderr 前 120:${stderr.slice(0, 120) || '(空)'}\n` +
        `这表示「整条跨端链这一轮没被跑过」,不是"跑过且没红"。\n` +
        `出路:node scripts/parity-auto.mjs --json(只读复跑,看它实际报哪几阶段)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    stampCrossEndDispatch(tickFile, now, r, stdout, { state: 'unparsed' })
    return { ran: true, ok: false, state: 'unparsed' }
  }
  const counts = parsed.counts ?? {}
  const coverage = parsed.coverage ?? {}
  const reds = Number(counts.red ?? 0)
  const others = Number(counts.undetermined ?? 0) + Number(counts.error ?? 0)
  const redIds = (parsed.results ?? []).filter((x) => x?.status === 'red').map((x) => x.id)
  const notJudged = (parsed.results ?? [])
    .filter((x) => x?.status !== 'ok' && x?.status !== 'red')
    .map((x) => `${x.id}:${x.status}`)
  // 三态在**这一处**定档,再落台账:`parsed.state` 这一维驾驶舱的机读档里根本没有(它只出
  // counts/coverage/results),照抄过去就是一个恒 null 的假字段 —— 账面看着像记了状态,其实没记。
  const state = others > 0 ? 'undetermined' : reds > 0 ? 'regressed' : 'ok'
  stampCrossEndDispatch(tickFile, now, r, stdout, {
    state,
    counts,
    coverage,
    red: redIds,
    undetermined: notJudged,
  })
  const ran = Number(coverage.ran ?? 0)
  const total = Number(coverage.total ?? 0)
  if (coverage.partial) {
    // 派发面给的旗标本该是全量档;真出现 partial 说明这一腿的旗标被改窄了 ⇒ 必须点名,
    // 否则"部分覆盖的绿"又会像 2026-10-29 那次一样被读成合格证。
    logger(
      `⚠️ 跨端驾驶舱巡检:本轮只覆盖 ${ran}/${total} 阶段(跳过 ${(coverage.skipped ?? [])
        .map((s) => s.id)
        .join(',')})⇒ 该结论不构成三端对齐合格证`,
    )
  }
  if (others > 0) {
    settleCrossEndLeg('parity-cockpit', { logger })
    logger(
      `⚠️ 跨端驾驶舱巡检:${ran}/${total} 阶段 · 未判定/坏掉 ${others} 道 ⇒ 本轮不得记绿(§0.3),` +
        ` 红 ${reds} 道已按各自腿到人`,
    )
    return { ran: true, ok: false, state: 'undetermined', reds, others }
  }
  settleCrossEndLeg('parity-cockpit', { logger })
  if (reds > 0) {
    logger(
      `⚠️ 跨端驾驶舱巡检:${ran}/${total} 阶段全判过 · 红 ${reds} 道(${redIds.join(',')})⇒ 各维由对应巡检腿按稳定身份到人,本汇总面不重复寄(§5e-1)`,
    )
    return { ran: true, ok: false, state: 'regressed', reds }
  }
  logger(`✅ 跨端驾驶舱巡检:${ran}/${total} 阶段全绿(只读档,未写任何盘)`)
  return { ran: true, ok: true, state: 'ok', reds: 0 }
}

const CROSS_END_WEB_RN_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_WEB_RN_INTERVAL_MS || 60 * 60 * 1000,
)

const I18N_CROSS_END_INTERVAL_MS = Number(
  process.env.IHUI_I18N_CROSS_END_INTERVAL_MS || 60 * 60 * 1000,
)

/**
 * 跨端同名键文案漂移巡检(2026-10-30 立):尺子 `scripts/check-i18n-cross-end-wording.mjs`
 * 是**只读对账尺** —— 它判的是"这批文案差异有没有人裁过",存量未清时挂进提交链就是恒红门(§12e,
 * 唯一结局是逼人 --no-verify 连带废掉全部守门),故刻意不进提交链也不进 CI,唯一调度器 = 本函数。
 *
 * 只写日志、不喊人:它报的是一类**常态存量**(42 枚漂移待裁定),不是一次故障。每 60 分钟为此
 * 寄一封等于把人淹掉(§5e-1:能整改的给可执行下一步 —— 这里的下一步是"往台账里写裁定",
 * 属于有人在清理时顺手做的事,不需要页人)。真出事的那一型(清单腐烂 / 裁定过期)也一并写行,
 * 由清理者按报表收口。
 */
export function auditI18nCrossEndWording(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = I18N_CROSS_END_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'i18n-cross-end-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(GUARDIAN_SCRIPTS_DIR, 'check-i18n-cross-end-wording.mjs')
  if (!existsSync(script)) {
    logger('ℹ 跨端文案漂移巡检:器物不在位(scripts/check-i18n-cross-end-wording.mjs)⇒ 本轮跳过')
    return { ran: false, why: '器物不在位' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(process.execPath, [script, '--json'], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
          timeout: 120000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'], // §12g
        })
        return { ok: true, out: String(out ?? ''), status: 0 }
      } catch (e) {
        // 尺子 exit 1 = 判出未裁,不是"坏了":结论整份在 stdout。
        return {
          ok: false,
          out: String(e?.stdout ?? ''),
          err: String(e?.stderr ?? ''),
          status: typeof e?.status === 'number' ? e.status : null,
        }
      }
    })
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? r.stdout ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用"那一支 */
  }
  if (!parsed || typeof parsed.state !== 'string') {
    logger(
      `⚠️ 跨端文案漂移巡检:结论不可用 ⇒ 本轮没判,不等于"没有未裁漂移"(§0.3)` +
        ` —— ${String(r.err ?? '').slice(0, 110) || '未取到 JSON'}`,
    )
    return { ran: true, ok: false, state: 'unparsed' }
  }
  logger(
    `ℹ️ 跨端文案漂移巡检:同名键 ${parsed.sharedKeys ?? '?'} · 漂移 ${parsed.driftTotal ?? '?'} · ` +
      `未裁 ${(parsed.unclearedKeys ?? parsed.uncleared ?? []).length} · 形态坏 ${(parsed.invalid ?? []).length} · ` +
      `过期 ${(parsed.expired ?? []).length} · 清单腐烂 ${(parsed.rot ?? []).length} state=${parsed.state}`,
  )
  return { ran: true, ok: parsed.state === 'clean', state: parsed.state }
}
/** web→RN 巡检的五个功能维 + 样式维(维名同时是到人身份,不随计数抖动) */
const WEB_RN_DIMS = [
  ['unmapped', '未映射(web 有路由、台账零判定)'],
  ['rot', '登记腐烂(指针指向不存在的屏/键)'],
  ['contradicted', '渲染推翻(台账判缺而端内实际已渲染)'],
  ['judgedGap', '判过缺口(确缺 RN 承载)'],
  ['navGap', '入口级缺口(侧栏入口无承载)'],
]

/**
 * web→RN 对账巡检(2026-10-28 立):尺子 `check-web-rn-parity.mjs` 的头注自述「已注册进
 * guardian-runner.mjs 每轮自动跑」,而实测全仓**零引用**(guardian-runner 与 git-guardian 皆无)
 * —— 与上一格同一型:判据齐全却无人调度,失效形态是安静(§0.9「造好没装车」= 没有)。
 * AGENTS §44:只读对账尺子**不进提交链**,唯一调度器 = 本函数(健康轮次 + !CHECK_ONLY)。
 *
 * 判据全部读尺子输出(**零复算**):functional 的 unmapped / rot / contradicted / judgedGap
 * 与 nav.counts.gap,样式维读 style.ok。喊人只在**净增**那一档(§12e 棘轮:存量缺口与本次
 * 提交无关,每轮恒响只会把通道喊废);上轮快照作为 baseline 住在 tickFile 里,首轮只立基线。
 * 取不到 JSON 或尺子 exit 2(取不到被审面)⇒ 未判定(§0.3),不记绿也不冒红。60 分钟节流 ——
 * 尺子要扫 886 条 web 路由 + 327 屏并派一道子进程,而漂移是慢变量。
 */
/**
 * 推送通道存续巡检(2026-10-29 立)。
 *
 * 立因(本机实测,不是推测):判据 `scripts/check-push-sync.mjs` 早就认得「diverged / failed
 * 过期 ⇒ 唯一出路是 git-sync-converge」,但它**只挂在 pre-commit 上**。本仓大量落地走
 * `object-space-land`(旁路通道不跑钩子),而守护巡检轮此前**零处**消费 push-state ⇒ 这条判据
 * 在真正会卡住的那条通道上无人调度(§0.9:造好没装车 = 没有)。撞上的现场就是本机 main 与
 * origin 自 2026-10-26 16:14 分叉、后台推送连续判 failed,两天没有任何一处喊过(健康不写行
 * ⇒ 失效表现永远是安静的,§12f)。
 *
 * 为什么不把判据抄进来:§0.6 单一真相源。check-push-sync 是"顶层即执行"的脚本(没有
 * isDirectRun 守卫,门 194 射程内),import 它等于跑它 ⇒ 所以按**进程边界**调它,连它自己的
 * 豁免档(protected-branch / remote-ref-race 的几何判据)一起继承,不在这里造第二份阈值。
 *
 * 档位:判机器状态 ⇒ 不进提交链、不进 CI(§12e)。喊人只在"判据当场判阻塞"这一确定态上喊,
 * 身份 = 腿名(notifyGuardRed 自带窗口去重,§5e-3);rc>1/取不到 ⇒ 未判定只 log,
 * 既不冒绿也不冒红(§0.3);健康不写行(§5b 惯例)。
 */
const PUSH_CHANNEL_INTERVAL_MS = Number(process.env.IHUI_PUSH_CHANNEL_INTERVAL_MS || 10 * 60 * 1000)

export function auditPushChannel(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = PUSH_CHANNEL_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'push-channel-last.json'),
    logger = log,
    notify = notifyGuardRed,
    runner = null,
    script = join(dirname(fileURLToPath(import.meta.url)), 'check-push-sync.mjs'),
  } = opts
  if (!existsSync(script)) {
    logger('ℹ️ 推送通道巡检:判据不在位(scripts/check-push-sync.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '判据不在位' }
  }
  try {
    const prev = JSON.parse(readFileSync(tickFile, 'utf8'))
    const last = Date.parse(String(prev.attemptAt ?? '').trim())
    if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  } catch {
    /* 没跑过 */
  }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 推送通道巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 2 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { status: 0, out: String(out ?? ''), err: '' }
          } catch (e) {
            return {
              status: typeof e?.status === 'number' ? e.status : null,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  // 器件把诊断写 stderr(console.error)、stdout 留空时,只取 stdout 会让告警正文变成
  // 「判据当场判阻塞 —— 」后面什么都没有(2026-11-25 05:44Z 实测那条就是这么来的),
  // 收信人拿不到可整改的读数(§5e-1 告警可整改性准入)。这里合并两路再取最后一条非空行。
  const lastLine =
    [stdout, stderr]
      .join('\n')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(-1)[0] ?? ''
  if (r.status === null || r.status === undefined || r.status > 1) {
    logger(
      `⚠️ 推送通道巡检:未判定(rc=${r.status ?? 'n/a'})—— ${lastLine.slice(0, 160) || stderr.slice(0, 160) || '无输出'}` +
        ` ⇒ 本轮没判,不等于"推送通道健康"`,
    )
    return { ran: true, ok: false, state: 'undetermined' }
  }
  if (r.status === 0) return { ran: true, ok: true, state: 'ok' }
  logger(`❌ 推送通道巡检:判据当场判阻塞 —— ${lastLine.slice(0, 200)}`)
  notify(
    'push-channel',
    `本地 main 的推送通道不健康(git-guardian 巡检实跑 scripts/check-push-sync.mjs,rc=1)。\n` +
      `现读结论(判据自己的话,本器不复述判据):\n${[stdout, stderr].join('\n').trim().slice(-600) || '(stdout 与 stderr 都是空的 —— 判据既不写结论也不写原因,这本身就是判据缺陷)'}\n` +
      `出路:node scripts/git-sync-converge.mjs --rounds 1(索引层合并,零触碰他人未提交文件)。` +
      `若它报 "merge-base 失败",说明本地 main 与远端 main **无共同祖先**(两条独立历史),` +
      `收敛器在该形态下无法自动收口 ⇒ 需机主裁定这两条历史如何合并(或明确弃用其中一条),勿强推。` +
      `本仓规约禁止手工 fetch/merge/push 循环与强推。`,
    // 身份 = 腿名(§5e-1):原先只靠 name+detail,而 detail 尾部是判据原话(stdout 末 500 字),
    // 同一故障的措辞/读数一变就是新身份 ⇒ 10 分钟一轮会绕成窗口外连发。
    { logger, severity: 'warning', dedupKey: 'push-channel' },
  )
  return { ran: true, ok: false, state: 'blocked' }
}

export function auditWebRnParity(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_WEB_RN_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'web-rn-parity-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('web-rn-parity'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-web-rn-parity.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ web→RN 对账巡检:尺子不在位(scripts/check-web-rn-parity.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '尺子不在位' }
  }
  let last = NaN
  let baseline = null
  try {
    const prev = JSON.parse(readFileSync(tickFile, 'utf8'))
    last = Date.parse(String(prev.attemptAt ?? '').trim())
    if (prev.baseline && typeof prev.baseline === 'object') baseline = prev.baseline
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ web→RN 对账巡检:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: 5 * 60 * 1000, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 2 = 未判定;结论(若已打到 stdout)整份仍在 out 里。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  // runner 两种契约都收:生产派生(`{ok,out,err,status}`)与镜像测试(`{status,stdout,stderr}`)。
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面「结论不可用」那一支 */
  }
  const fn = parsed?.functional
  const st = parsed?.style
  if (!fn || typeof fn !== 'object' || fn.undetermined === true) {
    stampCrossEndDispatch(tickFile, now, r, stdout, { baseline })
    logger(
      `⚠️ web→RN 对账巡检:尺子结论不可用:未判定 —— ${String(fn?.why ?? '') || stderr.slice(0, 120) || '未取到 JSON'}` +
        ` ⇒ 本轮没判,不等于"RN 已对齐 web"`,
    )
    noteCrossEndUndetermined(
      'web-rn-parity',
      `派生 rc=${r.status ?? '?'};stderr 前 120:${stderr.slice(0, 120) || '(空)'}\n` +
        `这表示**web→RN 对账这一格现在是瞎的**(web 新增路由 / 样式漂移没人量得到),不是"已对齐"。\n` +
        `出路:node scripts/check-web-rn-parity.mjs(只读复跑,看它实际报什么)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, state: 'undetermined' }
  }
  const cur = {
    webRoutes: Number(fn.webRoutes ?? 0),
    rnScreens: Number(fn.rnScreens ?? 0),
    aligned: Number(fn.aligned ?? 0),
    excluded: Number(fn.excluded ?? 0),
    portal: fn.portalKnown === false ? null : Number(fn.portal ?? 0),
    unmapped: Number(fn.unmapped ?? 0),
    rot: Number(fn.rot ?? 0),
    contradicted: Number(fn.contradicted ?? 0),
    judgedGap: Number(fn.judgedGap ?? 0),
    navGap: fn.nav && fn.nav.undetermined !== true ? Number(fn.nav.counts?.gap ?? 0) : null,
    styleOk: st?.ok === true,
  }
  stampCrossEndDispatch(tickFile, now, r, stdout, { baseline: cur })
  settleCrossEndLeg('web-rn-parity', { logger, file: undetFile })
  const risen = []
  if (baseline) {
    for (const [key, label] of WEB_RN_DIMS) {
      const a = Number(baseline[key])
      const b = Number(cur[key])
      if (Number.isFinite(a) && Number.isFinite(b) && b > a) risen.push({ key, label, a, b })
    }
  }
  const styleRegressed = baseline?.styleOk === true && cur.styleOk === false
  if (risen.length || styleRegressed) {
    const dims = [...risen.map((x) => x.key), ...(styleRegressed ? ['token'] : [])]
    const detail =
      `web→RN 对账净增 ${dims.length} 维:` +
      risen.map((x) => `\n· ${x.label}:${x.a} → ${x.b}`).join('') +
      (styleRegressed ? '\n· 颜色令牌:上轮通过 → 本轮不一致(RN 已脱离 tokens.css)' : '') +
      `\n\n可执行下一步:① node scripts/check-web-rn-parity.mjs 看功能维逐条与样式维结论;` +
      `② 新路由零判定 ⇒ 在 scripts/data/web-rn-screen-map.jsonl 补一行(aligned/excluded/gap),` +
      `或用 node scripts/probe-web-rn-gap.mjs 分诊;` +
      `③ 颜色不一致 ⇒ node scripts/check-cross-end-tokens.mjs 定位手抄档,` +
      `再 node scripts/plan-rn-token-pairing.mjs 配对。`
    logger(`⚠️ web→RN 对账净增:${[...new Set(dims)].join(',')} ⇒ 已按稳定身份到人`)
    notify('web→RN 对账净增', detail, {
      severity: 'warning',
      dedupKey: `web-rn-parity;${[...new Set(dims)].sort().join('+')}`,
      logger,
    })
    return { ran: true, ok: false, state: 'regressed', dims, cur, baseline }
  }
  logger(
    `✅ web→RN 对账:无净增(aligned ${cur.aligned}/${cur.webRoutes} · 未映射 ${cur.unmapped}` +
      ` · 判过缺口 ${cur.judgedGap} · 登记腐烂 ${cur.rot} · 入口级缺口 ${cur.navGap ?? '?'}` +
      ` · 令牌 ${cur.styleOk ? '同步' : '不一致(存量)'}${baseline ? '' : ' · 首轮立基线'})`,
  )
  return { ran: true, ok: true, state: 'ok', cur, baseline }
}

const CROSS_END_MIRROR_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_MIRROR_INTERVAL_MS || 30 * 60 * 1000,
)

/**
 * 跨端镜像声明链自愈(2026-10-26 立):`repair-cross-end-mirror.mjs` 治的是
 * 「登记表说共享屏 X 已被小程序页 Y 镜像,而代码侧的镜像标记/路由被一次合并削掉了」
 * ——门 128 R1 当场红,而**没有任何调度器**去把它接回去(与漂移尺同一型:造好没装车)。
 * 2026-10-25 实测成因是并发提交顺手带走 5 处标记行 + 1 条 app.config 路由。
 *
 * 为什么这一格可以自动动手:修复器只做「台账已有 ⇒ 代码缺什么补什么」,**不新增声明**;
 * 每个动作幂等;遇到工作树上有他席未入库的行一律拒落(不替人提交)。所以无人值守是安全的。
 * 三态照实登记:补了 N 条 / 一致无需补 / 有拒落(多为他席在飞)或结论不可用 ⇒ 未判定。
 * 只写日志**不喊人**(§5e-1:拒落属常态,收信人无事可做);真倒退由漂移尺按维到人。
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
const CROSS_END_SHELL_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_SHELL_INTERVAL_MS || 30 * 60 * 1000,
)

/**
 * 跨端造页闭环(2026-10-26 立):`land-cross-end-shell-pages.mjs` 治的是「RN 有这一屏、
 * 小程序没有承载页」——造页器产**壳承载页**(渲染源 = packages/app 共享屏,端内零样式零布局),
 * 而它此前只能人工敲:在共享工作树里它按 §12 正确拒落他人未提交的接缝 ⇒ 缺口永远等人工推。
 *
 * 为什么这一格可以自动动手:落地清单每条 blob = `git show HEAD:<file> ⊕ 本批行`,盘上未提交
 * 字节一字节不读;每轮上限 cap=2(造页会增大主包,一次灌满会把微信 2MB 硬上限顶穿,那是不可
 * 回退的一型);幂等靠插入函数**自拒**(同一枚插第二遍 ⇒ 整批不落,不是静默跳过)。
 *
 * 失效方向:clean(没有可产的屏)⇒ 零写零推,只留一行读数;pending/blocked/unparsed ⇒
 * ⚠️ 点名但**不喊人**(§5e-1:拒落属常态,收信人无事可做;真倒退由门 251 与人读台账判)。
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
/**
 * RN 非色档落档自愈轮(2026-10-31 立)。
 *
 * 立因:尺子 `check-web-rn-style-tiers.mjs` 量出"值在档表里却写成裸数字"的位置 —— 这些位置
 * 改档表也不会上屏(RN 侧原有 4257 处裸数字,首轮落档后现读仍在千余处)。器物
 * `land-rn-style-tiers.mjs` 做等值改写(像素零变化),但**没人持续派发**就只是手工活一次;
 * 而共享工作区里被并发覆盖是常态(实测一轮 246 个文件的改动被洗掉,工作树引用率从 85.2% 掉回 69.2%)。
 * 本腿把"补落"变成节律动作:30 分钟一轮、**只写工作树**(与 healCrossEndMirror 同族,
 * 落库交给仓内收编器 auto-commit-quiet)⇒ 不碰共享索引、不与在飞会话抢提交。
 *
 * 三态:器物不在位 ⇒ 跳过且不记为已探测;取不到结论行 ⇒ 未判定(不记绿);有改动/零改动各记一行。
 * held 是"工作树脏、归属未知不猜"的跳过面,不是失败 —— 它会自己随着他席提交而回落。
 *
 * 2026-11-05 补 `--include-font-size`(**造好没装车**那一格,§0.9):器物本有三条子腿
 * (字号 / 字号成对 / 圆角),而本腿此前恒只传 `--apply` ⇒ 只有间距腿在自动跑,字号轴结构上永远不会
 * 跟随 web。现读实测该旗的预演面:`--include-font-size` = 263 处改写 / 96 文件 / **verifyFailed=0**
 * (器物自验:写成 token 后取值逐枚与原数字相等 ⇒ 零视觉变化),并把 75 处"带 lineHeight 的成对字号"
 * 主动让给成对腿(`--include-font-size-pair` 预演实测 0 可落:75 处 pairMismatch + 293 处无行高 ⇒
 * 那两条要等成对档表补齐才能动,不是把判据削窄);`--include-radius` 预演 0 处可落(圆角已单源收口)。
 * 与 web 腿的 `--only-weight-locked --pin-inherit-weight` 同一条纪律:**只放行可证零变化的那一档**。
 */
const RN_STYLE_TIERS_INTERVAL_MS = Number(
  process.env.IHUI_RN_STYLE_TIERS_INTERVAL_MS || 30 * 60 * 1000,
)

export function sweepRnStyleTiers(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = RN_STYLE_TIERS_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'rn-style-tiers-land-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'land-rn-style-tiers.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ RN 落档自愈:器物不在位(scripts/land-rn-style-tiers.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ RN 落档自愈:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply', '--include-font-size'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b 派生进程纪律
              timeout: Number(process.env.IHUI_RN_STYLE_TIERS_TIMEOUT_MS || 20 * 60 * 1000),
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g 显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
              signal: typeof e?.signal === 'string' ? e.signal : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? '')
  const line =
    stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('结论:LAND-TIERS'))
      .pop() ?? ''
  if (!line) {
    logger(
      `⚠️ RN 落档自愈:未判定(rc=${r.status ?? 'n/a'},无结论行)—— 本轮没判,不等于"已对齐"` +
        `${r.signal ? `,孩子被 ${r.signal} 掐死` : ''}`,
    )
    return { ran: true, ok: false, state: 'undetermined' }
  }
  const num = (k) => Number(line.match(new RegExp(`${k}=(\\d+)`))?.[1] ?? 0)
  const state = line.match(/state=([a-z-]+)/)?.[1] ?? ''
  const files = num('files')
  const changes = num('changes')
  const held = num('held')
  if (state === 'rolled-back') {
    logger(
      `❌ RN 落档自愈:有文件注入校验失败已回滚(该文件可能停在无水印态)—— ${line.slice(0, 200)}`,
    )
    return { ran: true, ok: false, state, files, changes, held }
  }
  logger(
    `ℹ️ RN 落档自愈:${line.slice(0, 200)}(held=工作树脏、归属未知不猜;落库交给 auto-commit-quiet)`,
  )
  return { ran: true, ok: true, state, files, changes, held }
}

/**
 * 小程序非色档落档自愈轮(2026-10-31 立,与上面 RN 那条同族同口径)。
 *
 * 立因:落档器 `land-miniapp-style-tiers.mjs` 早已存在,但**只有 RN 那条有人调度** ——
 * 三端里 web/RN 的裸数字会随守护节律被补成命名档,小程序那一侧只能靠谁手工敲一次。
 * 后果不是"少一点优雅",而是**跨端比对必然分叉**:一端写成 `var(--spacing-3xl)`、另一端仍写 64rpx,
 * 而样式同源门(128/93/131)判的是"同一元素同一档" ⇒ 手工活一停,自动化腿反而每天新增分叉。
 * 本轮把小程序那一侧也变成节律动作:30 分钟一轮、**只写工作树**(落库交给 auto-commit-quiet),
 * 不碰共享索引、不与在飞会话抢提交。
 *
 * 失效方向与 RN 腿逐字同形:器物不在位 ⇒ 跳过且不记为已探测;取不到结论行 ⇒ 未判定(不记绿);
 * 有改动/零改动各记一行;held 是"工作树脏、归属未知不猜",不是失败。
 * 判机器状态 ⇒ 不进提交链(§12e),不改本守护退出码。
 */
const MINIAPP_STYLE_TIERS_INTERVAL_MS = Number(
  process.env.IHUI_MINIAPP_STYLE_TIERS_INTERVAL_MS || 30 * 60 * 1000,
)

export function sweepMiniappStyleTiers(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = MINIAPP_STYLE_TIERS_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'miniapp-style-tiers-land-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'land-miniapp-style-tiers.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 小程序落档自愈:器物不在位(scripts/land-miniapp-style-tiers.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 小程序落档自愈:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            // --font-safe:字号等值腿(裸 rpx / text-[length:Nrpx] → 命名档,像素零变化)。
            // 2026-11-13 补:此前只传 --apply,字号腿长期只有手工跑 —— 同源门每天新长的字号分叉无人收
            // (RN 侧 sweepRnStyleTiers 早已开 --include-font-size,小程序漏了这一腿 ⇒ 三端落档节律不齐)。
            // 该腿自带归属避让/水印/幂等三件套,等值才换、档外值一律不动,属安全子集。
            const out = execFileSync(process.execPath, [script, '--apply', '--font-safe'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b 派生进程纪律
              timeout: Number(process.env.IHUI_MINIAPP_STYLE_TIERS_TIMEOUT_MS || 20 * 60 * 1000),
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g 派生 git/node 必须显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
              signal: typeof e?.signal === 'string' ? e.signal : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? '')
  const line =
    stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('结论:LAND-MINIAPP-TIERS'))
      .pop() ?? ''
  if (!line) {
    logger(
      `⚠️ 小程序落档自愈:未判定(rc=${r.status ?? 'n/a'},无结论行)—— 本轮没判,不等于"已对齐"` +
        `${r.signal ? `,孩子被 ${r.signal} 掐死` : ''}`,
    )
    return { ran: true, ok: false, state: 'undetermined' }
  }
  const num = (k) => Number(line.match(new RegExp(`${k}=(\\d+)`))?.[1] ?? 0)
  const state = line.match(/state=([a-z-]+)/)?.[1] ?? ''
  const files = num('files')
  const changes = num('changes')
  const held = num('held')
  logger(
    `ℹ️ 小程序落档自愈:${line.slice(0, 200)}(held=工作树脏、归属未知不猜;落库交给 auto-commit-quiet)`,
  )
  return { ran: true, ok: true, state, files, changes, held }
}

/**
 * web 非色档落档自愈轮(2026-10-31 立,与上面 RN / 小程序两条同族)。
 *
 * 立因同一条:落档器 `land-web-style-tiers.mjs` 早已存在,但**没有调度器** —— 于是 web 一侧
 * 新写的 `text-sm` / `text-xl` 会一直留在默认档,而 RN/小程序那两侧被各自的腿持续补成具名档。
 * 同源门判的是"同一元素同一档",三端里只有一端停摆,就等于**每天新长一笔跨端分叉**。
 *
 * ⚠ 这条腿与另两条有一处必须显式带的差异(器物自己头注写明的实测反例):
 * 具名档是**三元组**(size / line-height / font-weight),Tailwind 默认档只给前两项 ⇒
 * "字号与行高相同"**不等于零视觉变化**:`text-xl → text-heading` 会把没有 `font-*` 伴随的
 * 元素从 400 顶到 700。所以本轮**恒带 `--only-weight-locked`**;不带这旗的 `--apply`
 * 会静默改全站字重,因此写死成常量,而不是留一个可被环境变量调掉的口子。
 *
 * ⚠ 2026-11-04 追加:光有上一旗会让这条腿**永久空转** —— 现读 web 523 处可落档类名串
 * 无一自带 `font-*`,每轮恒报 `files=0 changes=0`。故再恒带 `--pin-inherit-weight`:给无
 * 权重串补 `font-[weight:inherit]`(本仓 Tailwind 4.3.3 编译取证产物为
 * `--tw-font-weight: inherit; font-weight: inherit`)。它自身等价于"属性未设置时继承祖先",
 * 又让具名档的 400/700 回落整体失效 ⇒ 仍是可证零变化,只是把可证子集从 0 扩到全部。
 * **绝不可改用 `font-[inherit]`**:同一轮取证里它被解析成 `font-family: inherit`。
 * `--limit 20` 小批落盘,配合落点账本 `skipLanded` 逐轮续跑,避免一轮写 86 个文件。
 *
 * 失效方向与另两条同形:器物不在位 ⇒ 跳过且不记为已探测;取不到结论行 ⇒ 未判定(不记绿);
 * `failed>0` ⇒ ok:false 并点名(那批文件没落,不是"已对齐");`truncated=1` 原样带出(有上限被触到)。
 * 判机器状态 ⇒ 不进提交链(§12e),不改本守护退出码。
 */
const WEB_STYLE_TIERS_INTERVAL_MS = Number(
  process.env.IHUI_WEB_STYLE_TIERS_INTERVAL_MS || 30 * 60 * 1000,
)

export function sweepWebStyleTiers(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = WEB_STYLE_TIERS_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'web-style-tiers-land-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'land-web-style-tiers.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ web 落档自愈:器物不在位(scripts/land-web-style-tiers.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ web 落档自愈:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(
              process.execPath,
              [script, '--apply', '--only-weight-locked', '--pin-inherit-weight', '--limit', '20'],
              {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b 派生进程纪律
                timeout: Number(process.env.IHUI_WEB_STYLE_TIERS_TIMEOUT_MS || 20 * 60 * 1000),
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g 派生 git/node 必须显式接管 stdio
              },
            )
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
              signal: typeof e?.signal === 'string' ? e.signal : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  const stdout = String(r.out ?? '')
  const line =
    stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter((s) => s.startsWith('结论:LAND-WEB-TIERS'))
      .pop() ?? ''
  if (!line) {
    logger(
      `⚠️ web 落档自愈:未判定(rc=${r.status ?? 'n/a'},无结论行)—— 本轮没判,不等于"已对齐"` +
        `${r.signal ? `,孩子被 ${r.signal} 掐死` : ''}`,
    )
    return { ran: true, ok: false, state: 'undetermined' }
  }
  const num = (k) => Number(line.match(new RegExp(`${k}=(\\d+)`))?.[1] ?? 0)
  const state = line.match(/state=([a-z-]+)/)?.[1] ?? ''
  const files = num('files')
  const changes = num('changes')
  const held = num('held')
  const failed = num('failed')
  const truncated = /truncated=1/.test(line)
  if (failed > 0) {
    logger(
      `❌ web 落档自愈:有 ${failed} 个文件改写后回滚(未落地,不等于"已对齐")—— ${line.slice(0, 200)}`,
    )
    return { ran: true, ok: false, state, files, changes, held, failed, truncated }
  }
  logger(
    `ℹ️ web 落档自愈:${line.slice(0, 200)}(恒带 --only-weight-locked + --pin-inherit-weight:补 font-[weight:inherit] 后仍是可证零变化;pinned=${num('pinned')})` +
      `${truncated ? ' [truncated=1:本轮触到上限,余量下轮续]' : ''}`,
  )
  return {
    ran: true,
    ok: true,
    state,
    files,
    changes,
    pinned: num('pinned'),
    held,
    failed,
    truncated,
  }
}

export function sweepCrossEndShellPages(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_SHELL_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'cross-end-shell-pages-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('shell-land'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'land-cross-end-shell-pages.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 跨端造页闭环:器物不在位(scripts/land-cross-end-shell-pages.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '造页器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 跨端造页闭环:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply', '--json', '--cap=2'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b 派生进程纪律
              // 2026-10-26:240s → 600s。实测手动按同一参数真跑 199s(planBatch 随屏数增长),
              // 距旧上限只剩 41s 余量 ⇒ 机器一忙就超时,而超时与"缺口清零"在日志里长得一样。
              // 2026-10-28:600s 被顶穿(现读一轮 rc:null、attemptAt→finishedAt 正好 10 分钟、tail 空,
              // 16:42 起每轮如此)⇒ 上一轮那条注释的预言成真:屏数一涨就必然越界。抬到 30 分钟并留
              // env 旋钮(值守压节拍不必再改码);死因另由下面 signal 写进结论,不再与"判过"同形。
              timeout: Number(process.env.IHUI_CROSS_END_SHELL_TIMEOUT_MS || 30 * 60 * 1000),
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g 显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1=blocked、2=undetermined:整份结论仍在 stdout,非零不等于"没判"更不等于"判过"。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
              signal: typeof e?.signal === 'string' ? e.signal : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.out ?? r.stdout ?? ''))
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用" */
  }
  const summary = parsed?.summary
  if (!summary || typeof summary !== 'object' || typeof summary.state !== 'string') {
    logger(
      `⚠️ 跨端造页闭环:结论不可用:未判定 —— ${
        r.signal
          ? `孩子被 ${r.signal} 掐死(上限 ${Math.round(Number(process.env.IHUI_CROSS_END_SHELL_TIMEOUT_MS || 30 * 60 * 1000) / 60000)} 分钟)⇒ 这是没跑完,不是判定`
          : stderr.slice(0, 120) || '未取到 JSON'
      }` + ` ⇒ 本轮没判,不等于"缺口已清零"`,
    )
    noteCrossEndUndetermined(
      'shell-land',
      `派生 rc=${r.status ?? '?'} signal=${r.signal ?? '-'};stderr 前 120:${stderr.slice(0, 120) || '(空)'}\n` +
        `这表示**自动造页这一格是瞎的**(小程序缺页不会自己长回来),不是"缺口已清零"。\n` +
        `出路:node scripts/land-cross-end-shell-pages.mjs(只读预演,看它实际报什么)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, state: 'unparsed' }
  }
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
  // 造页器**自报** state=undetermined(它的 state 词典里与 clean/pending/landed/blocked 并列,
  // 每一条都实打实是"这一轮没判":HEAD 面取不到声明件、横幅注入失败、产文缺水印、批量计划读不到
  // planned 集……)。原实现只闸 `typeof summary.state !== 'string'`,于是这一型照样落进下面的
  // settleCrossEndLeg 把在册起点清掉 ⇒ 连满 CROSS_END_UNDET_HORIZON_MS 才到人的存续门槛
  // 对"最危险的那一型(根本没判)"结构上永远走不到(实测 2026-10-30 08:49 一轮
  // 「undetermined 待产 7」而 `cross-end-shell-land-undetermined-first.json` 不存在)。
  // 方向照 §0.3/§0.10:没判 ⇒ 记连击、多要一次说明,绝不折成"缺口已清零"。
  // 三态仍可分辨且本分支只多拦 undetermined 一型:clean/landed/pending/blocked 一律照旧
  // 走 settle(确定结论哪怕倒退也清账),blocked 的成对阳性对照见镜像测试 S6。
  if (summary.state === 'undetermined') {
    logger(
      `⚠️ 跨端造页闭环:造页器自报 undetermined ${
        n(summary.planned) ? `待产 ${n(summary.planned)} / ` : ''
      }—— ${String(summary.why || summary.note || '未附原因').slice(0, 120)}` +
        ` ⇒ 本轮没判,不等于"缺口已清零"`,
    )
    noteCrossEndUndetermined(
      'shell-land',
      `造页器自报 state=undetermined(派生 rc=${r.status ?? '?'} signal=${r.signal ?? '-'});` +
        `why:${String(summary.why || summary.note || '未附原因').slice(0, 160)}\n` +
        `这表示**自动造页这一格是瞎的**(小程序缺页不会自己长回来),不是"缺口已清零"。\n` +
        `出路:node scripts/land-cross-end-shell-pages.mjs(只读预演,看它实际报什么)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return {
      ran: true,
      ok: false,
      state: 'undetermined',
      planned: n(summary.planned),
      refused: n(summary.refused),
    }
  }
  settleCrossEndLeg('shell-land', { logger, file: undetFile })
  const counts =
    `待产 ${n(summary.planned)} / 本轮 ${n(summary.batch)} / blob ${n(summary.blobs)} / ` +
    `拒 ${n(summary.refused)}(cap=${n(summary.cap)}) / 账本 ${String(summary.doc ?? '?')}`
  if (summary.state === 'clean') logger(`🧭 跨端造页闭环:clean ${counts} —— 无缺口即零写零推`)
  else if (summary.state === 'landed')
    logger(`🧭 跨端造页闭环:landed ${counts} ✅ 已落 HEAD(推送由 post-commit 腿负责)`)
  else if (summary.state === 'pending')
    logger(`⚠️ 跨端造页闭环:pending ${counts} —— 有可产页却没落地,下轮重派`)
  else
    logger(
      `⚠️ 跨端造页闭环:${summary.state} ${counts} —— ` +
        String(summary.why || summary.note || '未附原因').slice(0, 120),
    )
  return {
    ran: true,
    ok: summary.state === 'clean' || summary.state === 'landed',
    state: summary.state,
    planned: n(summary.planned),
    refused: n(summary.refused),
  }
}

/* ═══════════════ 派生产物自走与推送分叉到人(2026-10-27 立,三条腿)═══════════════
 *
 * 三条都判**机器状态** ⇒ 一律不进提交链(§12e),一律自带节流,一律"取不到结论"只写日志不记绿(§0.3)。
 *
 *  A healI18nBundleLeg —— 守门 105 的 G5(小程序离线语言包自述钉)是 blocking 且每次提交都跑,
 *     而这一维此前**只有人肉 `pnpm gen:i18n`** 一条出路:输入或生成器一改并经旁路落地(不跑钩子),
 *     HEAD 上的产物钉就落后,下一枚毫不相干的提交被拦 —— 只判不修的 blocking 门就是恒红门。
 *     器物:`scripts/heal-derived-in-checkout.mjs --family i18n`(在主仓按被审面重生成,复量后才落 blob;
 *     这一族不建检出 —— 2026-10-27 实测:检出要 4-5 分钟而生成只占 12 秒,窗口正好被并发提交跨过去)。
 *  B auditPushDivergenceLeg —— 本地与 origin/main 真分叉时,全仓**零报警腿**:推送状态件只在 push-guard
 *     那一侧写,而"没人推得动"这件事没有任何一层量过(2026-10-26 实测:本地 ahead 121 / 远端 ahead 331
 *     持续移动,账面一声不响)。尺子:`scripts/lib/push-divergence-watch.mjs`,三态 ok/breach/unjudged。
 *     breach 到人(§5e-1:正文自带可照抄的下一步命令;身份 = 分档名 + 持续档,不塞会抖的计数)。
 *  C healMirrorPurgeLeg —— 守门 238(镜像宣传内容不得回潮)是绝对零容忍的 blocking 门,而回潮通道是
 *     "收编滞后工作树副本"那条既有链路(旁路落地不写工作树 ⇒ 别人的旧副本被收编回来)。
 *     门自己现在有 `--fix` 了(在飞副本闸 + 量级闸),本格只是给它一个调度器。
 */
const DERIVED_HEAL_INTERVAL_MS = Number(process.env.IHUI_DERIVED_HEAL_INTERVAL_MS || 30 * 60 * 1000)
// 离线包一族单独收紧到 10 分钟(2026-10-27):它现在是秒级(实测整轮 2m51s,生成只占 12s),
// 而词包输入由造页闭环腿每几分钟动一次 —— 30 分钟节拍意味着 HEAD 上的钉最长落后 30 分钟,
// 那段时间里 CI 的 G5(blocking)与小程序构建拿到的都是旧包。clean 时零写零推,加密度不产生新提交。
const I18N_HEAL_INTERVAL_MS = Number(process.env.IHUI_I18N_HEAL_INTERVAL_MS || 10 * 60 * 1000)
const PUSH_WATCH_INTERVAL_MS = Number(process.env.IHUI_PUSH_WATCH_INTERVAL_MS || 15 * 60 * 1000)
const MIRROR_FIX_INTERVAL_MS = Number(process.env.IHUI_MIRROR_FIX_INTERVAL_MS || 30 * 60 * 1000)
const UI_ROUTES_HEAL_INTERVAL_MS = Number(
  process.env.IHUI_UI_ROUTES_HEAL_INTERVAL_MS || DERIVED_HEAL_INTERVAL_MS,
)
/** 样式派生面一族的节流(默认与检出档同宽 30 分钟;源头没动时一轮零检出零写盘) */
const STYLE_TOKENS_HEAL_INTERVAL_MS = Number(
  process.env.IHUI_STYLE_TOKENS_HEAL_INTERVAL_MS || DERIVED_HEAL_INTERVAL_MS,
)

/** 节流台账:到点就写 attemptAt 并放行;取不到/写不进都不拦派发(宁可多跑一轮,不可静默停摆)。 */
function legThrottle(tickFile, intervalMs, now, logger) {
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return false
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 节流台账写入失败(${String(e?.message ?? e).slice(0, 80)})——下轮照旧派发`)
  }
  return true
}

/** 子命令共用电次:显式 stdio(§12g)+ windowsHide(§5b)+ 有界超时(守门 80);非零不抛,结论在 stdout */
function runLegChild(scriptFile, args, timeoutMs, cwd = WORKTREE) {
  try {
    const out = execFileSync(process.execPath, [scriptFile, ...args], {
      cwd,
      encoding: 'utf8',
      windowsHide: true,
      timeout: timeoutMs,
      maxBuffer: 1 << 26,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    return { status: 0, stdout: String(out ?? ''), stderr: '' }
  } catch (e) {
    return {
      // signal 是"被杀"的唯一凭据:超时 SIGTERM 时 e.status 为 null 且 stdout 为空,
      // 与"跑完了但没打结论行"在日志里长得一模一样 —— 前者要修上限,后者要修器物。
      signal: e?.signal ?? null,
      status: typeof e?.status === 'number' ? e.status : null,
      stdout: String(e?.stdout ?? ''),
      stderr: String(e?.stderr ?? e?.message ?? ''),
    }
  }
}

/**
 * `runLegChild` 的异步版(2026-11-07):同样的参数与同样的返回形状,但**不阻塞事件循环**。
 *
 * 为什么必须分两个版本而不是把同步版整体改掉:同步版有 15 个消费者,多数腿实测毫秒级,
 * 一次全面 async 化等于动半个调度面。真正会长时间占住循环的只有 4 条(实测):
 *   `heal-derived-in-checkout`(i18n/ui-routes/tokens,30min 上限,内部还要**推送**)、
 *   `healStaleMiniappDist`(45min)、`sweepDanglingCommitAutotag`(32min)、`healStaleDistLeg`(12min)。
 * 生产现场(2026-11-07 18:13):i18n 那条腿的子孙链 = heal → object-space-land → pre-push 网关 →
 * `check-dangling-local-imports`(整仓扫描,实测 70s+ CPU),整条链在 `execFileSync` 里跑 ⇒
 * 轮级锁心跳 372s 不响 ⇒ A11 判「事件循环被长步骤占满,停在 main:post-rn-shell」。
 * 那个判据没冤:同步父进程确实什么都做不了。所以修的是"别把父进程钉住",不是调阈值。
 */
/**
 * 长腿派生(2026-11-07 补周期心跳):spawn 只解决"不把事件循环占死",解决不了
 * "await 期间没人给轮级锁续命" —— A11-carrier-round 量的是 git-guardian.lock 的 mtime,
 * 阈值 3min、正常每 30s 一续。实测一条 `scrub-temp-fixtures --apply` 跑 11min,腿前那一次
 * beatRoundLock() 之后锁就再没动过 ⇒ 光改 spawn 仍会 drift。故心跳收进本派生器一处,
 * 覆盖**每一条**经它派生的腿,不再逐腿补点(逐腿补点必漏,§0.9 造好没装车同型)。
 */
const LEG_CHILD_HEARTBEAT_MS = 30 * 1000

function runLegChildAsync(scriptFile, args, timeoutMs, cwd = WORKTREE, opts = {}) {
  return new Promise((resolve) => {
    let out = ''
    let errOut = ''
    let timedOut = false
    let child
    try {
      child = spawn(process.execPath, [scriptFile, ...args], {
        cwd,
        windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (e) {
      resolve({ status: null, stdout: '', stderr: String(e?.message ?? e) })
      return
    }
    // 测试可注入 heartbeatMs/onHeartbeat 做行为自证;生产一律走 30s + beatRoundLock。
    const heartbeatMs = Number(opts?.heartbeatMs ?? LEG_CHILD_HEARTBEAT_MS)
    const onHeartbeat = typeof opts?.onHeartbeat === 'function' ? opts.onHeartbeat : beatRoundLock
    const timer = setTimeout(() => {
      timedOut = true
      try {
        child.kill('SIGKILL')
      } catch {
        /* 已自行退出 */
      }
    }, timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()
    const beat =
      Number.isFinite(heartbeatMs) && heartbeatMs > 0
        ? setInterval(() => {
            try {
              onHeartbeat()
            } catch {
              /* 心跳失败不得掀翻整条腿 */
            }
          }, heartbeatMs)
        : null
    if (beat && typeof beat.unref === 'function') beat.unref()
    const finish = (result) => {
      if (beat) clearInterval(beat)
      clearTimeout(timer)
      resolve(result)
    }
    child.stdout.on('data', (b) => {
      if (out.length < 1 << 26) out += b
    })
    child.stderr.on('data', (b) => {
      if (errOut.length < 1 << 26) errOut += b
    })
    child.on('error', (e) => {
      finish({ status: null, stdout: out, stderr: String(e?.message ?? e) })
    })
    child.on('close', (code) => {
      finish({
        // 同同步版:signal 是"被杀"的唯一凭据,超时与"跑完但没打结论行"必须分得开
        signal: timedOut ? 'SIGKILL(timeout)' : null,
        status: timedOut ? null : typeof code === 'number' ? code : null,
        stdout: out,
        stderr: timedOut ? `超时 ${Math.round(timeoutMs / 60000)}min 被掐` : errOut,
      })
    })
  })
}

export async function healI18nBundleLeg(opts = {}) {
  return runDerivedHealLeg('i18n', {
    ...opts,
    tickFile: opts.tickFile ?? join(dirname(LOG), 'i18n-bundle-heal-last.json'),
    intervalMs: opts.intervalMs ?? I18N_HEAL_INTERVAL_MS,
  })
}

/**
 * 四端 ui-routes 族走**同一件器物**(见 runDerivedHealLeg 头注)。
 * 2026-10-27 实测:写回档在盘上跑生成器时,web 与小程序两份因"该端输入的工作树副本 ≠ 面副本"被拒落
 * —— 拒落是对的(不许把别人的现场或滞后副本烘进派生件),但拒完没人管 ⇒ G5 把红留给下一枚不相干提交。
 */
export async function healUiRoutesLeg(opts = {}) {
  return runDerivedHealLeg('ui-routes', {
    ...opts,
    tickFile: opts.tickFile ?? join(dirname(LOG), 'ui-routes-heal-last.json'),
    intervalMs: opts.intervalMs ?? UI_ROUTES_HEAL_INTERVAL_MS,
  })
}

/**
 * 样式派生面(tokens 族)走**同一件器物**(见 runDerivedHealLeg 头注)。
 * 立因(2026-10-27 现读):样式派生腿在提交链里挂在 pre-commit 的 TOKEN_SYNC_TARGETS,前提是该文件
 * 被 staged;而本仓大量落地走对象空间(commit-tree + CAS,不跑钩子)⇒ HEAD 上留下一格欠派生,
 * 今天由人/代理手工补(近两枚提交标题即「派生产物按 HEAD 面重生成并落地(检出档)」。守护轮此前
 * 对该族**一条腿都没有**(派发自愈只有 i18n / ui-routes),这一格补上才是"样式自动同步"。
 */
export async function healStyleTokensLeg(opts = {}) {
  return runDerivedHealLeg('tokens', {
    ...opts,
    tickFile: opts.tickFile ?? join(dirname(LOG), 'style-tokens-heal-last.json'),
    intervalMs: opts.intervalMs ?? STYLE_TOKENS_HEAL_INTERVAL_MS,
  })
}

const DIST_HEAL_INTERVAL_MS = Number(process.env.IHUI_DIST_HEAL_INTERVAL_MS || 30 * 60 * 1000)

/**
 * workspace 包 dist 落后 ⇒ 自动重建腿(2026-10-27 立,器物 = scripts/heal-stale-dist.mjs)。
 *
 * 立因(现读两条):① 消费方按 `package.json` 的 exports 取的是 **dist** 而不是 src,所以
 * 「web 改一笔样式常量」即使已经把 src 与派生面同步好,只要没人跑 `pnpm --filter <pkg> build`,
 * RN/小程序读到的仍是旧值 —— 实测 `@ihui/shared` 落后 21 项全是样式常量(CAROUSEL_DOT_ACTIVE_WIDTH_PX
 * / COLORFUL_LOVER_HUE_STEP 一族)。② 守门 101/103 的 D 维对"清单没把声明入口指到 dist"的包只报数,
 * 所以这条洞**没有任何红**;喊的"修复:pnpm … build"历来靠人想起来敲(§0.9 喊了没人修 = 也没装)。
 *
 * 与样式派生腿的先后是有意义的:派生腿写 src/派生件,本腿编译 src→dist,故必须排在派生之后。
 * 不排队尾(本仓记过队尾静默停摆:前面的腿吃满整轮预算,队尾永远跑不到)。
 *
 * 只写机器态(gitignored dist),不动仓、不落 HEAD、不推 ⇒ 零协作面副作用;判机器状态 ⇒ 不进提交链(§12e)。
 * 一轮上限 6 个包(器物自证),超量按 refused 出声而不自动背书。
 */
export async function healStaleDistLeg(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DIST_HEAL_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'stale-dist-heal-last.json'),
    logger = log,
    runner = null,
    scriptFile = null,
  } = opts
  const script = scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'heal-stale-dist.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ dist 新鲜度:器物不在位(scripts/heal-stale-dist.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const r =
    typeof runner === 'function'
      ? { status: 0, stdout: String(runner() ?? ''), stderr: '' }
      : await runLegChildAsync(script, ['--apply', '--json'], 12 * 60 * 1000)
  beatRoundLock()
  let res = null
  try {
    const lastLine = String(r.stdout ?? '')
      .trim()
      .split('\n')
      .filter(Boolean)
      .pop()
    res = JSON.parse(lastLine ?? '')
  } catch {
    /* 下面统一按"未判定"报 */
  }
  if (!res || typeof res !== 'object' || typeof res.state !== 'string') {
    logger(
      `ℹ️ dist 新鲜度:结论行解析不出(status=${r.status})⇒ 本轮未判定,下轮重试 ${String(r.stderr ?? '').slice(0, 120)}`,
    )
    return { ran: true, ok: false, why: '结论解析失败', status: r.status }
  }
  logger(
    `ℹ️ dist 新鲜度:state=${res.state} 待重建=${(res.targets || []).length} 已消账=${(res.healed || []).length}${
      (res.still || []).length ? ` 仍落后=${res.still.join(',').slice(0, 160)}` : ''
    }${res.why ? ` —— ${String(res.why).slice(0, 140)}` : ''}`,
  )
  return { ran: true, ok: res.state !== 'undetermined', ...res }
}

const MINIAPP_DIST_HEAL_INTERVAL_MS = Number(
  process.env.IHUI_MINIAPP_DIST_HEAL_INTERVAL_MS || 6 * 60 * 60 * 1000,
)

/**
 * 小程序 weapp 产物陈旧 ⇒ 自动重建腿(2026-10-28 立,器物 = scripts/heal-stale-miniapp-dist.mjs)。
 *
 * 立因(现读):`apps/miniapp-taro/dist` 停在 2026-10-26 11:25,而端内源码 10-28 19:50 仍在改 ——
 * 于是 `check-miniapp-css-landing.mjs` 的 C0 结构性判据只能落「未判定」(exit 2),C1 覆盖率尺**恒瞎**。
 * 这是本仓最贵的一型失效(§0.3):「小程序样式有没有真落地」这一格既不算过也不算红,而账面看上去
 * 只是"没消息"。上一格的 healStaleDistLeg 只覆盖 workspace 包 dist(器物 heal-stale-dist.mjs),
 * **不含任何 app 的构建产物**,所以这条洞此前无人负责。
 *
 * 为什么可以无人值守:dist 被 `apps/miniapp-taro/.gitignore` 忽略且**零跟踪**(git check-ignore 命中、
 * git ls-files = 0 件,均实测)⇒ 重建只写机器态,不动仓、不落 HEAD、不推。判机器状态 ⇒ 不进提交链(§12e)。
 *
 * 节拍 6 小时而不是 30 分钟:一轮要跑一次完整 weapp 构建(Taro + tailwind + 后处理),比同族的
 * dist 编译重一个量级;产物陈旧是"天"级现象,30 分钟去敲一次只会白烧 CPU。
 * 取不到尺子判词 ⇒ 器物自报 `undetermined`,本条只记日志不喊人(重建失败属常态,不制造噪声)。
 */
export async function healStaleMiniappDist(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = MINIAPP_DIST_HEAL_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'miniapp-dist-heal-last.json'),
    logger = log,
    runner = null,
    scriptFile = null,
  } = opts
  const script =
    scriptFile ?? join(dirname(fileURLToPath(import.meta.url)), 'heal-stale-miniapp-dist.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 小程序产物新鲜度:器物不在位(scripts/heal-stale-miniapp-dist.mjs)⇒ 本轮跳过')
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  // 子进程上限必须大于器物内部三个超时之和(构建 25min + 两次尺子各 8min ⇒ 最坏 41min),
  // 否则被掐死时 stdout 是半截,结论行解析不出 → 每轮白判一次。
  const r =
    typeof runner === 'function'
      ? { status: 0, stdout: String(runner() ?? ''), stderr: '' }
      : await runLegChildAsync(script, ['--apply', '--json'], 45 * 60 * 1000)
  beatRoundLock()
  let res = null
  try {
    const lastLine = String(r.stdout ?? '')
      .trim()
      .split('\n')
      .filter(Boolean)
      .pop()
    res = JSON.parse(lastLine ?? '')
  } catch {
    /* 下面统一按"未判定"报 */
  }
  if (!res || typeof res !== 'object' || typeof res.state !== 'string') {
    logger(
      `ℹ️ 小程序产物新鲜度:结论行解析不出(status=${r.status})⇒ 本轮未判定,下轮重试 ${String(
        r.stderr ?? '',
      ).slice(0, 120)}`,
    )
    return { ran: true, ok: false, why: '结论解析失败', status: r.status }
  }
  logger(
    `ℹ️ 小程序产物新鲜度:state=${res.state}${res.c0 ? ` c0=${res.c0}` : ''}${
      res.after ? ` after=${res.after}` : ''
    }${res.buildMs !== null && res.buildMs !== undefined ? ` 构建=${Math.round(res.buildMs / 1000)}s` : ''}${
      res.why ? ` —— ${String(res.why).slice(0, 140)}` : ''
    }`,
  )
  return { ran: true, ok: res.state !== 'undetermined', ...res }
}

const HAND_UPGRADE_INTERVAL_MS = Number(process.env.IHUI_HAND_UPGRADE_INTERVAL_MS || 30 * 60 * 1000)

/**
 * 手写镜像页 → 壳承载的自动升级腿(2026-10-27 立)。
 *
 * 为什么要有:小程序端现读 97 枚页仍是端内手写(合计 ~2.9 万行重复实现),而它们声明的共享屏在
 * RN 端全部有承载壳。判定与落地已各有一件器物(判据腿 = plan-hand-mirror-conversion 的相对取差;
 * 落地腿 = upgrade-miniapp-shell-pages --land),此前却只有人肉一条派发路 —— 与「造好没装车 =
 * 没有」同型(§0.9)。这一步接上,「源头改一笔两端同动」才会随时间自走。
 *
 * 节拍 30 分钟;零可落地时零写零推(器物在无 convertible 行时一次都不写盘,连 HEAD 都不读第二遍)。
 * 判机器状态 ⇒ 不进提交链(§12e)。结论只写日志不喊人:CAP=2 且五条安全判据全过才落,失败只报数。
 */
export async function sweepHandMirrorUpgrades(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = HAND_UPGRADE_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'hand-mirror-upgrade-last.json'),
    logger = log,
    runner = null,
    // 下面三枚与同族腿(sweepCrossEndShellPages / healCrossEndMirror)逐字同形:
    // 默认值即生产口径,只为成对夹具开(测试不得碰真 .ihui-agent/state 的起点件)。
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('hand-upgrade'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'upgrade-miniapp-shell-pages.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 手写页升级:器物不在位(scripts/upgrade-miniapp-shell-pages.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const r =
    typeof runner === 'function'
      ? { status: 0, stdout: String(runner() ?? ''), stderr: '', signal: null }
      : await runLegChild(
          script,
          ['--land', '--json', '--cap=2'],
          // 2026-10-28:15 分钟被顶穿。现读一趟完整落地(写页 → 对象空间落地 → 按新 HEAD 重生成
          // 壳声明件 → 声明件再落一批)实测 17 分钟以上 —— 超时 SIGTERM 后 e.status=null 且 stdout
          // 空,与"跑完了没打结论行"同形,于是 16:31/17:06 两轮都记成「结论行解析不出」而真因是上限。
          // 抬到 30 分钟并留 env 旋钮(与 sweepCrossEndShellPages 同档)。
          Number(process.env.IHUI_HAND_UPGRADE_TIMEOUT_MS || 30 * 60 * 1000),
        )
  beatRoundLock()
  let res = null
  try {
    const lastLine = String(r.stdout ?? '')
      .trim()
      .split('\n')
      .filter(Boolean)
      .pop()
    res = JSON.parse(lastLine ?? '')
  } catch {
    /* 下面统一按"未判定"报 */
  }
  if (!res || typeof res !== 'object') {
    const why = r.signal ? `子进程被 ${r.signal} 杀掉(多为超时)` : '子进程已退出但末行不是结论 JSON'
    logger(
      `ℹ️ 手写页升级:结论行解析不出(${why},status=${r.status})⇒ 本轮未判定,下轮重试 ${String(r.stderr ?? '').slice(0, 120)}`,
    )
    // 「解析不出结论行」= 这一轮**根本没判**(子进程被超时掐死 / 末行被别的输出挤掉)。
    // 原实现这一支只 return 不记连击,于是连满 CROSS_END_UNDET_HORIZON_MS 才到人的存续门槛
    // 对它结构上不存在 —— 实测 2026-10-30 08:49 起整轮「结论行解析不出」而账面无声。
    // 方向照 §0.3/§0.10:没判 ⇒ 记连击(多要一次说明),绝不折成"本轮无需升级"。
    // 判据单源在 noteCrossEndUndetermined / settleCrossEndLeg(与造页闭环、镜像自愈两条腿同一把尺)。
    noteCrossEndUndetermined(
      'hand-upgrade',
      `派生 rc=${r.status ?? '?'} signal=${r.signal ?? '-'};末行不是结论 JSON(${why});` +
        `stderr 前 120:${String(r.stderr ?? '').slice(0, 120) || '(空)'}\n` +
        `这表示**手写页自动升级这一格是瞎的**(端内手写页不会自己收成壳承载),不是"无可落地"。\n` +
        `出路:node scripts/upgrade-miniapp-shell-pages.mjs --json(只读预演,看它实际报什么)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, why: '结论解析失败', status: r.status, signal: r.signal }
  }
  // 取到**任何**确定结论(含"零可落地"、含落地 err 这种"判到了但没落成")⇒ 撤掉在册起点:
  // 背着上一场停摆的旧账,下一轮哪怕刚瞎一秒钟也会当场够格寄信(成对阳性对照见
  // 镜像测试 S7 / hand-mirror-upgrade-dispatch D2·D4)。
  settleCrossEndLeg('hand-upgrade', { logger, file: undetFile })
  const landedN = res.landed?.ok ? res.landed.pages : 0
  logger(
    `ℹ️ 手写页升级:可落地=${res.upgradable ?? 0} 本批=${res.batch?.length ?? 0} 落地=${landedN}${res.landed?.declLanded ? ' + 声明件' : ''}${res.landed?.err ? ` | ${String(res.landed.err).split('\n')[0].slice(0, 120)}` : ''}`,
  )
  return { ran: true, ok: true, ...res }
}

const RN_HOST_SHELL_INTERVAL_MS = Number(
  process.env.IHUI_RN_HOST_SHELL_INTERVAL_MS || 30 * 60 * 1000,
)

/**
 * 共享屏 → RN 宿主薄壳的自动补壳腿(2026-10-29 立)。
 *
 * 立因:`gen-rn-host-shell.mjs`(2026-10-28 立)把「接一枚新共享屏要手抄百行样板」变成一条命令,
 * 但接线当刻全仓检索该器物只命中它自己 —— 零派发点,按 §0.9「造好没装车 = 没有」。
 * 三段造页器(共享屏→RN 壳 / RN 壳→小程序页 / 缺页→镜像页)里只有第一格无人调度,
 * 于是链条在**第一节**就断:新共享屏不出 RN 壳,而下游 gen-miniapp-mirror 的三腿判据要求
 * 「HEAD 面有 RN 屏 import 该共享屏」⇒ 上游不动,下游每轮判「三腿不齐」拒产,整条链安静停摆。
 *
 * 失效方向:无待补壳 ⇒ 零写零推,只留一行读数;needs-manual(必填腿含端上事实)只点名不喊人
 * (§5e-1:那是常态而非事故,收信人无事可做);结论行取不到 ⇒ 记未判定,绝不折成"无需补壳"(§0.3)。
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
export async function sweepRnHostShells(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = RN_HOST_SHELL_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'rn-host-shell-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'gen-rn-host-shell.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ RN 薄壳补壳:器物不在位(scripts/gen-rn-host-shell.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const r =
    typeof runner === 'function'
      ? runner()
      : await runLegChild(
          script,
          ['--all', '--write', '--cap=2'],
          Number(process.env.IHUI_RN_HOST_SHELL_TIMEOUT_MS || 10 * 60 * 1000),
        )
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''))
  // 结论行是该器物的既有文本档形态,本腿只解析不改它:
  // GEN-RN-HOST-SHELL state=preview|applied 目标=N 写出=N 跳过=N 需人工=N
  const m = /GEN-RN-HOST-SHELL state=(\w+) 目标=(\d+) 写出=(\d+) 跳过=(\d+) 需人工=(\d+)/.exec(
    String(r.stdout ?? ''),
  )
  if (!m) {
    logger(
      `⚠️ RN 薄壳补壳:结论取不到 ⇒ 本轮未判定(${
        r.signal
          ? `子进程被 ${r.signal} 掐死(上限 ${Math.round((Number(process.env.IHUI_RN_HOST_SHELL_TIMEOUT_MS) || 600000) / 60000)} 分钟)`
          : `status=${r.status ?? '?'}`
      })—— 这不等于"无需补壳"`,
    )
    return { ran: true, ok: false, state: 'undetermined', status: r.status, signal: r.signal }
  }
  const n = (v) => Number(v) || 0
  const [, state, targets, wrote, skipped, manual] = m
  logger(
    `🧭 RN 薄壳补壳:${state} 待补 ${n(targets)} / 写出 ${n(wrote)} / 跳过 ${n(skipped)} / 需人工 ${n(manual)}`,
  )
  return {
    ran: true,
    ok: true,
    state,
    targets: n(targets),
    wrote: n(wrote),
    skipped: n(skipped),
    manual: n(manual),
  }
}

const RN_SHELL_TYPES_INTERVAL_MS = Number(
  process.env.IHUI_RN_SHELL_TYPES_INTERVAL_MS || 30 * 60 * 1000,
)

/**
 * 小程序端「壳承载页编译期契约」的自动重生成腿(2026-11-05 立)。
 *
 * 立因:`gen-rn-shell-types.mjs`(2026-10-26 立)为 `@rn-shells/<X>` 与 `@ihui/rn-app/<deep>`
 * 两类只在 webpack 别名里成立的说明符派生一份 `.d.ts`,让小程序端 `tsc --noEmit` 也认得它们;
 * 级联里它占 `shell-pages` 一段(`:161`,写盘档 `--all --write`)。2026-11-05 机械对账 15 个写盘段
 * 在守护两条执行体里的真实调用点:14 段有,**只这一格零命中**(既无 sweep 腿,也没被别的派生器顺带跑;
 * `upgrade-miniapp-shell-pages.mjs:377` 那一处只在它自己落地那批页时顺带跑一次,不是节律面)。
 * 按 §0.9「造好没装车 = 没有」:新壳承载页落地后无人重算契约 ⇒ 那一屏在 tsc 眼里回到 TS2307(any),
 * 而门 251 C9 判的是"手改派生件",对"根本没人重算"这一型是盲区 —— 失效形态又是安静的。
 *
 * 取材面 = `--head`(与被审面同面,§0.4):只按 HEAD 面上的页与壳出口派生,绝不把别席在飞的
 * 半成品烘进契约件;写盘只落工作树,落库交 `sweepCrossEndLandingLeg`(该路径已进收编白名单)。
 * 这条 argv 不是本腿新造的:`upgrade-miniapp-shell-pages.mjs:377` 落地后重算用的就是它,两处同口径。
 *
 * 失效方向:契约与源一致 ⇒ 一行读数;器物不在位/结论取不到 ⇒ 未判定,绝不折成"契约已同步"(§0.3);
 * 未判定条数 >0 只点名不喊人(§5e-1:那是上游壳自身有问题,收信人要动的是壳不是本腿)。
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
export async function sweepRnShellTypes(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = RN_SHELL_TYPES_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'rn-shell-types-dispatch-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'gen-rn-shell-types.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ RN 壳契约:器物不在位(scripts/gen-rn-shell-types.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const timeoutMs = Number(process.env.IHUI_RN_SHELL_TYPES_TIMEOUT_MS || 10 * 60 * 1000)
  const r =
    typeof runner === 'function'
      ? runner()
      : await runLegChild(script, ['--head', '--write'], timeoutMs)
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''))
  // 结论行是该器物的既有文本档形态(面=… 覆盖面说明符 N 个 / declare 块 M 段 / 未判定 K 条 / 派生件…),
  // 本腿只解析不改它。
  const m =
    /面=(\w+) 覆盖面说明符 (\d+) 个 \/ declare 块 (\d+) 段 \/ 未判定 (\d+) 条 \/ 派生件(落后|与源一致)/.exec(
      String(r.stdout ?? ''),
    )
  if (!m) {
    logger(
      `⚠️ RN 壳契约:结论取不到 ⇒ 本轮未判定(${
        r.signal
          ? `子进程被 ${r.signal} 掐死(上限 ${Math.round(timeoutMs / 60000)} 分钟)`
          : `status=${r.status ?? '?'}`
      })—— 这不等于"契约已同步"`,
    )
    return { ran: true, ok: false, state: 'undetermined', status: r.status, signal: r.signal }
  }
  const n = (v) => Number(v) || 0
  const [, face, modules, blocks, undetermined, staleWord] = m
  const wrote = /已写回\s+(\S+)/.exec(String(r.stdout ?? ''))?.[1] ? 1 : 0
  logger(
    `🧩 RN 壳契约:面=${face} 说明符 ${n(modules)} / declare 块 ${n(blocks)} / 未判定 ${n(undetermined)} / ` +
      `${staleWord === '落后' ? `落后→本轮${wrote ? '已写回' : '未写回'}` : '与源一致'}`,
  )
  return {
    ran: true,
    ok: true,
    face,
    state: staleWord === '落后' ? 'stale' : 'in-sync',
    modules: n(modules),
    blocks: n(blocks),
    undetermined: n(undetermined),
    wrote,
  }
}

/**
 * 跨端自愈腿的**落库**一节(2026-11-02 立)。
 *
 * 立因:healCrossEndMirror / convergeCrossEndPortalVerdicts / autoRegisterRnTokenPairs /
 * sweepRnHostShells / sweep{Web,Rn,Miniapp}StyleTiers / sweepHandMirrorUpgrades 每 30 分钟真跑、
 * 真写工作树,注释统一写着「落库交给 auto-commit-quiet」—— 而该器全仓**零派生调用点**(git-guardian
 * 里七处命中逐条核过都是注释行,pre-commit 注册表与 CI 也无它),于是写盘件长期悬挂:实测一轮
 * `land-web-style-tiers --apply` 写下 1747 个 apps/web 档名替换后无人收,守护每轮从头再来。
 * 按 §0.9「造好没装车 = 没有」——这七条腿此前事实上都只写到了工作树。
 *
 * 凭据面:各腿写盘后向 `.ihui-agent/state/cross-end-landing.jsonl` 登记 (leg,path,blobOid),
 * 收编侧只认「账本在册 ∧ 工作树 blob 逐字节 == 登记 oid ∧ 超静默期 ∧ 非 ignored」;取不到账本
 * ⇒ `ledger=unjudged` 且**一条也不收**(§0.3)。白名单一族不因本腿放宽:f6e0ba44a9 那次收窄的
 * 现场就是无差别收编把 7 件实质回退 + 3 个半成品测试送进主干。
 *
 * 失效方向:无待收 ⇒ 一声不出(15 分钟一行"没问题"只会淹日志);结论行取不到 ⇒ 记未判定,绝不折成
 * "无待收编";提交仍只有 safe-commit 一条出口,推送仍由 post-commit `git-push-guard` 负责(本腿不带
 * push 腿)。判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
const CROSS_END_LANDING_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_LANDING_INTERVAL_MS || 15 * 60 * 1000,
)

/**
 * 收编腿的基线让路判据(2026-11-06 机主令)。
 *
 * 立因(现读):主树 `main` 落后 `origin/main` 83 枚(0 ahead / 83 behind),而收编器会把
 * **工作树字节**交给 safe-commit(`scripts/auto-commit-quiet.mjs:473-475`)——工作树里的
 * README 副本仍写着旧数(门 173 staged 面实测 `dbTables 622→621` / `testFiles 4098→4189`),
 * 一旦收编就是"在 83 枚前的旧基线上提交旧内容";post-commit 的 push-guard 又必然被非快进
 * 拒绝(`scripts/git-push-guard.mjs:220` 默认推 main),结果只堆本地旧提交。
 *
 * 判据:
 *   · `merge-base --is-ancestor <远端 sha> HEAD` 退出 0 ⇒ `descendant`(允许收编);
 *   · 退出 1 ⇒ `behind`(落后或分叉)⇒ 让路;
 *   · 取不到远端 / HEAD / 判不出 ⇒ `unknown` ⇒ **一律让路**(fail-closed,§0.3:
 *     不许把"忘了 fetch"读成"已同步")。
 *
 * 远端 sha 只许 `resolveRemoteHead`(ls-remote 当次真值);**不得** `rev-parse origin/main` ——
 * 宿主清理层删掉松散 ref 后 packed-refs 的旧值会被读回来(§5b),那一刻跟踪 ref 是"上次同步时"
 * 的答案,拿它判祖先关系会得出"已同步"的假绿。
 */
export function readMainAncestry(run = (args, allowFail) => git(args, allowFail)) {
  const headSha = String(run(['rev-parse', '--verify', 'HEAD'], true) ?? '').trim() || null
  const remote = resolveRemoteHead('main', { run: (args) => run(args, true) })
  const mainSha = remote.sha
  if (!headSha || !mainSha) {
    return {
      state: 'unknown',
      headSha,
      mainSha,
      behind: null,
      why: !mainSha ? `origin/main 取不到(${remote.reason ?? '未判定'})` : 'HEAD 取不到',
    }
  }
  let behind = null
  try {
    behind = Number(String(run(['rev-list', '--count', `HEAD..${mainSha}`])).trim())
  } catch {
    behind = null
  }
  // `merge-base --is-ancestor` 的退出码是唯一凭据:0=后代,1=不是后代(落后/分叉),其它=未判定。
  // 用抛错对象上的 .status 判,而不是 allowFail 的 null —— null 会把"退出 1"与"真错误"折成同一档。
  let state = 'unknown'
  try {
    run(['merge-base', '--is-ancestor', mainSha, 'HEAD'])
    state = 'descendant'
  } catch (e) {
    state = e && typeof e.status === 'number' && e.status === 1 ? 'behind' : 'unknown'
  }
  // 反向自证:rev-list 数出落后枚数 > 0 时,即便 merge-base 给了 0 也不放行(两条判据取严)。
  if (state === 'descendant' && Number.isFinite(behind) && behind > 0) state = 'behind'
  return {
    state,
    headSha,
    mainSha,
    behind,
    why: state === 'unknown' ? 'merge-base 判不出祖先关系' : null,
  }
}

export async function sweepCrossEndLandingLeg(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_LANDING_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'cross-end-landing-last.json'),
    pauseFile = join(dirname(LOG), 'cross-end-landing-paused.json'),
    logger = log,
    runner = null,
    ancestry = null,
    // 与其余跨端腿同一注入面(被别的 sweepXxx 用同名默认):漏了这一行就是运行期 ReferenceError,
    // 而 node --check 查不出来(模块能加载 ≠ 能调用)。
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'auto-commit-quiet.mjs')
  if (!existsSync(script)) {
    // 2026-12-13：该器已在 4072445f68「彻底移除每3分钟自动收编提交功能」中**有意退役**，
    // 不是"器物丢了"。原实现在这里每轮写一行"器物不在位"，读起来像故障、实际是设计，
    // 属于"把设计读成未判定"的那一型噪声。口径改为：退役即静默；为保留可观测性，
    // 最多每 6 小时留一行（不写节流戳、不参与任何告警计数）。
    const stamp = join(dirname(LOG), 'cross-end-landing-retired-last.json')
    let last = 0
    try { last = Number(JSON.parse(readFileSync(stamp, 'utf8')).at) || 0 } catch { }
    if (now - last > 6 * 3600 * 1000) {
      try { writeFileSync(stamp, JSON.stringify({ at: now, reason: 'auto-commit-quiet 已退役(4072445f68)' })) } catch { }
      logger('ℹ️ 跨端落库腿已退役(auto-commit-quiet 于 4072445f68 移除)⇒ 不再探测,不再记未判定')
    }
    return { ran: false, retired: true }
  }
  // 多线并行期的显式暂停闸(2026-11-08 机主令)。
  // 立因:收编器把工作树字节交给 safe-commit,多线并行时无法逐字节证明"这枚改动只属于守护腿";
  // 用改 `attemptAt` 把节流窗推到未来只是压状态文件,下一轮谁清 state 就复活,故改为**开关文件**:
  // 文件在场且 `paused !== false` ⇒ 本轮一律不派发。位置放在 ancestry/节流之前:
  // 暂停轮不得消耗 15 分钟窗口,也不得写 attemptAt(否则恢复后还要空等一轮)。
  // 读取口径:ENOENT = 没开;读不出/JSON 损坏 = **按暂停处理**(fail-closed,失效方向恒为少收编);
  // 恢复 = 删文件,不靠任何时间戳。
  let pause = null
  try {
    pause = JSON.parse(readFileSync(pauseFile, 'utf8'))
  } catch (e) {
    if (!e || e.code !== 'ENOENT') {
      pause = {
        paused: true,
        reason: `开关文件读不出(${String(e?.code ?? e?.message ?? e).slice(0, 80)})`,
      }
    }
  }
  if (pause && pause.paused !== false) {
    logger(
      `⏸️ 跨端落库:多线并行期间暂停(开关 ${pauseFile}:${String(pause.reason ?? '未给原因').slice(0, 120)})⇒ 本轮不派 auto-commit-quiet,也不写节流戳;恢复=删开关文件`,
    )
    return { ran: false, why: '多线并行暂停', paused: true }
  }
  // 基线让路闸放在节流之前:让路轮不得消耗 15 分钟窗口,否则追上 origin/main 后还要空等一轮。
  const anc = typeof ancestry === 'function' ? ancestry() : readMainAncestry()
  if (!anc || anc.state !== 'descendant') {
    const head = anc?.headSha ?? '未判定'
    const main = anc?.mainSha ?? '未判定'
    const behind = anc?.behind === null || anc?.behind === undefined ? '未判定' : String(anc.behind)
    logger(
      anc?.state === 'unknown'
        ? `⏸️ 跨端落库:本轮让路 —— origin/main 取不到或判不出(${anc?.why ?? '未判定'};HEAD=${head})⇒ 无法证明已含远端,按未同步处理(fail-closed),不派 auto-commit-quiet`
        : `⏸️ 跨端落库:本轮让路 —— HEAD=${head} 不是 origin/main=${main} 的后代(落后 ${behind} 枚)⇒ 旧基线收编会被 push-guard 非快进拒推、只堆本地提交,不派 auto-commit-quiet`,
    )
    return { ran: false, why: 'HEAD 不是 origin/main 的后代', ancestry: anc }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const timeoutMs = Number(process.env.IHUI_CROSS_END_LANDING_TIMEOUT_MS || 20 * 60 * 1000)
  const r = typeof runner === 'function' ? runner() : await runLegChild(script, [], timeoutMs)
  stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''))
  // 结论行是该器物的既有形态,本腿只解析不改它:
  // COLLECT-RESULT ledger=… collected=N whitelistCollected=N ledgerCollected=N quiet=N …
  const m = /COLLECT-RESULT (.*)/.exec(`${String(r.stdout ?? '')}\n${String(r.stderr ?? '')}`)
  if (!m) {
    logger(
      `⚠️ 跨端落库:结论取不到 ⇒ 本轮未判定(${
        r.signal
          ? `子进程被 ${r.signal} 掐死(上限 ${Math.round(timeoutMs / 60000)} 分钟)`
          : `status=${r.status ?? '?'}`
      })—— 这不等于"无待收编"`,
    )
    return { ran: true, ok: false, state: 'undetermined', status: r.status, signal: r.signal }
  }
  const line = m[1]
  const num = (k) => Number(new RegExp(`${k}=(\\d+)`).exec(line)?.[1]) || 0
  const ledger = /ledger=(\w+)/.exec(line)?.[1] ?? 'unknown'
  const landed = num('collected')
  // 2026-11-05 与收编器同日改口径:`collected` 现在只算**真入库**的枚数,被门拦下的走 blocked/blocker。
  // 必须同时改下面那条"什么时候出声"的条件 —— 否则"整批被无关红门拦死"的轮次 collected=0,
  // 会落进原来的静默分支,把唯一需要喊的那一刻变成安静(§0.9 判据失效的表现永远是安静)。
  const blocked = num('blocked')
  const blocker = /blocker=(\S+)/.exec(line)?.[1] ?? null
  // hint 只供人读(含路径/文案,会抖),身份仍用稳定的 blocker 类别去重 ⇒ 不会寄信风暴(§5e-3)。
  const blockerHint = /hint=(\S+)/.exec(line)?.[1] ?? null
  const out = {
    ran: true,
    ok: true,
    state: ledger,
    collected: landed,
    ledgerCollected: num('ledgerCollected'),
    quiet: num('quiet'),
    contested: num('contested'),
    incomplete: num('incomplete'),
    held: num('held'),
    blocked,
    blocker,
    blockerHint,
  }
  if (blocked > 0) {
    logger(
      `❌ 跨端落库:本轮挑中 ${blocked} 枚但一枚未入库,拦路者=${blocker ?? 'unidentified'}${
        blockerHint ? ` 摘要=${blockerHint}` : ''
      } ⇒ 账本申报仍在盘上,下一轮仍会重来(不是"没有待收").${line.slice(0, 200)}`,
    )
    try {
      notify(
        `跨端收编被拦:拦路者 ${blocker ?? 'unidentified'}`,
        `COLLECT-RESULT 现读:${line.slice(0, 300)}\n\n` +
          '这不是"没有待收编",是整批被一道与跨端无关的门拦死(它判的是索引/工作树全局面 ⇒ 全仓提交都被堵)。' +
          '整改下一步:按上面点名的门修它自己的红(或等它红被消除),不要给收编器加跳门旗。' +
          (blocker === 'unidentified' && blockerHint
            ? `\n\n拦路者未归类,摘要已附 —— 先看 hint 再决定归到哪一族。`
            : ''),
        { severity: 'warning', dedupKey: `cross-end-collect-blocked:${blocker ?? 'unidentified'}` },
      )
    } catch {
      /* 到人通道异常不改本轮结论(与既有各腿同形) */
    }
    return out
  }
  if (landed === 0 && out.contested === 0 && out.incomplete === 0) return out
  logger(`📦 跨端落库:${line.slice(0, 220)}`)
  return out
}

/**
 * 非色档**源头**派生腿:`packages/design-tokens` 的 TS 档表(SPACING_STEPS/TYPE_STEPS/FONT_WEIGHTS/
 * ELEVATION_CSS)→ tokens.css 的 `css-tokens:managed` 受管块。
 *
 * 立因:机主要的是「Web 改样式,RN 自动跟」。色值那一族早就是源头派生(tokens.css → 各端副本由
 * pre-commit 的 TOKEN_SYNC_TARGETS 写回),但非色档的源头这一格此前**只能人工敲**:cascade 里
 * `sync-css-tokens.mjs` 只登记了 `--check`(只读校验),`package.json` 那两个脚本位都要人动手,
 * 于是改了 TS 档表 → 受管块不新鲜 → 门 93 R9/R10/R11 红 → 三端副本集体滞后。源头不动,下游全是债。
 *
 * 器物自身幂等(等值 ⇒ 零字节写回),受管块是**派生态禁止手改**,其正确性由门 93 在提交链兜底
 * ⇒ 收编侧把该路径列为派生态白名单(不是业务代码族,与 f6e0ba44a9 防的那一型不同性质)。
 * 判机器状态 ⇒ 不进提交链(§12e);结论取不到记未判定,不记绿(§0.3)。
 */
const CSS_TOKENS_SOURCE_INTERVAL_MS = Number(
  process.env.IHUI_CSS_TOKENS_SOURCE_INTERVAL_MS || 30 * 60 * 1000,
)

export async function sweepCssTokensSourceLeg(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CSS_TOKENS_SOURCE_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'css-tokens-source-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'sync-css-tokens.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 非色档源头:器物不在位(scripts/sync-css-tokens.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const r =
    typeof runner === 'function'
      ? runner()
      : await runLegChild(
          script,
          ['--write'],
          Number(process.env.IHUI_CSS_TOKENS_SOURCE_TIMEOUT_MS || 5 * 60 * 1000),
        )
  stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''))
  const out = String(r.stdout ?? '') + String(r.stderr ?? '')
  // 该器两条既有结论文案:一致 ⇒「零字节写回」;写回 ⇒「已写回 tokens.css(插入|更新受管块…)」
  if (/零字节写回/.test(out)) return { ran: true, ok: true, state: 'clean' }
  const w = /已写回 tokens\.css\(([^)]*)\)/.exec(out)
  if (w) {
    logger(`🎨 非色档源头:tokens.css 受管块已与 TS 档表同源(${w[1].slice(0, 120)})⇒ 交落库腿收编`)
    return { ran: true, ok: true, state: 'written' }
  }
  logger(
    `⚠️ 非色档源头:结论取不到 ⇒ 本轮未判定(${
      r.signal ? `子进程被 ${r.signal} 掐死` : `status=${r.status ?? '?'}`
    })—— 这不等于"源头已同源"`,
  )
  return { ran: true, ok: false, state: 'undetermined', status: r.status, signal: r.signal }
}

/**
 * 跨端**存量漂移落档族**的共用派发体(两件器物一条形状,2026-11-03 立)。
 *
 * 立因:机主要的是"对齐且不再靠人开发"。这两件器物早就存在、也都自带写档形态
 * (`gen-ui-mirror` 登记在 parity-auto 的 ui-mirror 腿、`fix-rn-color-literals` 是守门 255 的修法出口),
 * 但实测**写档从未被放行过**:sweepParityCockpit 只传 `--json`,runner 里 255 只跑 `--check --staged`,
 * 两处 git-guardian 通篇零 `--apply` ⇒ 按 §0.9「造好没装车 = 没有」,这两格每天照常长新漂移。
 *
 * 放行前置(不是可选项):两枚器物现已接归属闸(lib/git-paths.mjs 的 `ownershipDirtyPaths` 单源,
 * porcelain 里出现该路径 ⇒ 归属未知不写)与落点账本登记。共享工作区 1700+ 他席在飞文件的当下,
 * 没有归属闸就自动写档 = 覆盖别人的未提交工作,与本仓"提交链不代摘他人暂存"同一条禁令。
 *
 * 同族纪律:30 分钟一轮 ⇒ 只写工作树并申报账本,落库交 sweepCrossEndLandingLeg(15 分钟)收;
 * clean ⇒ 一声不出;归属未过 ⇒ held 点名;结论取不到 ⇒ 未判定,绝不折成"无漂移可落"(§0.3);
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
const CROSS_END_APPLY_INTERVAL_MS = Number(
  process.env.IHUI_CROSS_END_APPLY_INTERVAL_MS || 30 * 60 * 1000,
)

async function runCrossEndApplyLeg({ scriptName, args, defaultTickFile, label, opts }) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_APPLY_INTERVAL_MS,
    tickFile = defaultTickFile,
    logger = log,
    runner = null,
    notify = notifyGuardRed,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), scriptName)
  if (!existsSync(script)) {
    logger(`ℹ️ ${label}:器物不在位(scripts/${scriptName})⇒ 本轮跳过,不记为已探测`)
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const timeoutMs = Number(process.env.IHUI_CROSS_END_APPLY_TIMEOUT_MS || 15 * 60 * 1000)
  const r = typeof runner === 'function' ? runner() : await runLegChild(script, args, timeoutMs)
  stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''))
  const blob = `${String(r.stdout ?? '')}\n${String(r.stderr ?? '')}`
  // 两枚器物的既有结论行都含 landing=(与 held=);本腿只解析不改它
  const line = /^.*landing=\d+.*$/m.exec(blob)?.[0]
  if (!line) {
    logger(
      `⚠️ ${label}:结论取不到 ⇒ 本轮未判定(${
        r.signal
          ? `子进程被 ${r.signal} 掐死(上限 ${Math.round(timeoutMs / 60000)} 分钟)`
          : `status=${r.status ?? '?'}`
      })—— 这不等于"无漂移可落"`,
    )
    stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''), { state: 'unparsed' })
    return { ran: true, ok: false, state: 'undetermined', status: r.status, signal: r.signal }
  }
  const num = (k) => Number(new RegExp(`${k}=(\\d+)`).exec(line)?.[1]) || 0
  // 2026-11-04:两种"没写成"必须分道,不得合成一个 red(§0.3):
  //   downgrade  = 派生结果逐字等于祖先旧档、被写手闸拒掉的枚数(真"该写却没写");
  //   undetermined = 本轮没判成的对数(祖先面取不到/归属未明),"没判"不等于"没有倒退"。
  // 原实现两者只留在 stdout,tick 只有 rc/tail,日志只在 landed/held>0 时出话 ⇒ 两态都静默。
  const downgrade = num('downgrade')
  const notJudged = Number(/\?未判定\s+(\d+)/.exec(blob)?.[1]) || 0
  const refusedWrite = downgrade > 0
  const missedJudge = notJudged > 0 || (typeof r.status === 'number' && r.status === 2)
  // tick 字段恒写(0 也要在,便于 grep 趋势);state 取最具体的一态。
  stampCrossEndDispatch(tickFile, now, r, String(r.stdout ?? ''), {
    state: refusedWrite ? 'refused-downgrade' : missedJudge ? 'undetermined' : 'ok',
    downgrade,
    undetermined: notJudged,
  })
  const out = {
    ran: true,
    ok: true,
    state: refusedWrite
      ? 'refused-downgrade'
      : missedJudge
        ? 'undetermined'
        : /ledger=unjudged/.test(line)
          ? 'unjudged-ledger'
          : 'ok',
    landed: num('landing'),
    held: num('held'),
    skipped: num('skipLanded'),
    downgrade,
    undetermined: notJudged,
  }
  if (refusedWrite) {
    const detail = /^.*⛔ downgrade.*$/m.exec(blob)?.[0] ?? ''
    logger(
      `❌ ${label}:祖先旧档拒写 downgrade=${downgrade} 枚(未判定 ${notJudged} 对)⇒ 本轮写出 ${num('写出')} 枚;` +
        `需先让 RN 壳对齐同一档,再派生;${line.slice(0, 220)}`,
    )
    try {
      // 枚数不进标题(2026-11-10 §5e-3 同型收口):dedupKey 已按脚本身份固定,1→2 枚的抖动不算新故障
      notify(
        `${label}:派生结果=祖先旧档,写手闸拒写`,
        `${detail || line}\n\n本轮拒写=${downgrade} 枚。这不是"已落档",是写手闸拦下了旧 blob;拒写(downgrade>0)与未判定(exit 2)两态不可混:未判定=${notJudged}。`,
        {
          severity: 'warning',
          dedupKey: `cross-end-apply-downgrade:${scriptName}`,
        },
      )
    } catch {
      /* 告警面失败不改变判据面(与本守护 notify 同格) */
    }
    return { ...out, ok: false }
  }
  if (missedJudge) {
    logger(
      `⚠️ ${label}:未判定 ${notJudged} 对(rc=${r.status ?? '?'})⇒ 本轮没判,不等于"无漂移可落"` +
        `(拒写 downgrade=${downgrade} 是另一态);${line.slice(0, 220)}`,
    )
    return { ...out, ok: false }
  }
  if (out.landed === 0 && out.held === 0) return out
  logger(`🧩 ${label}:${line.slice(0, 220)}`)
  return out
}

/** 小程序↔RN 同档位组件的「档→类」映射块落档(写侧只补绑定声明,不改判据)。 */
export async function sweepUiMirrorLeg(opts = {}) {
  return runCrossEndApplyLeg({
    scriptName: 'gen-ui-mirror.mjs',
    args: ['--apply'],
    defaultTickFile: join(dirname(LOG), 'ui-mirror-last.json'),
    label: '小程序↔RN 映射块落档',
    opts,
  })
}

/** RN 端硬编码色字面量 → token 引用落档(等价性由器物自己的 colorsAgree 前置断言兜底)。 */
export async function sweepRnColorLiteralLeg(opts = {}) {
  return runCrossEndApplyLeg({
    scriptName: 'fix-rn-color-literals.mjs',
    args: ['--apply'],
    defaultTickFile: join(dirname(LOG), 'rn-color-literals-last.json'),
    label: 'RN 色字面量落档',
    opts,
  })
}

/**
 * 小程序 RN 兼容层派生产物落档(图标全集 + RN 路由名→小程序页映射)。
 * 立因:守门 251 是**提交链上的 blocking 门**,而它头注给出的两条修法出口
 * (`gen-rn-compat.mjs --write`)此前全仓零调度点 ⇒ 门红了只能靠人当场手敲,
 * 而"上游发新图标名 / 登记表新增一条 rn↔miniapp"都不触发提交(同门 260 的 CVE 型)。
 * 前置已就位才挂这一腿:本器 2026-11-03 补齐归属闸(脏集取不到 ⇒ 两份都不写)、
 * 未知旗拒绝(不接受被静默当成默认档)、落点账本申报与 `landing=/held=/ledger=` 结论行。
 * 只写工作树,落库交末后的 sweepCrossEndLandingLeg 收。
 */
export async function sweepRnCompatLeg(opts = {}) {
  return runCrossEndApplyLeg({
    scriptName: 'gen-rn-compat.mjs',
    args: ['--write'],
    defaultTickFile: join(dirname(LOG), 'rn-compat-last.json'),
    label: '小程序 RN 兼容层派生产物落档',
    opts,
  })
}

/** 小程序词包整块缺口搬运(基准侧已有译文 ⇒ 逐字搬,取不到 ⇒ 点名不代拟;只写工作树,落库交收编腿)。 */
export async function sweepMiniappMessageKeysLeg(opts = {}) {
  return runCrossEndApplyLeg({
    scriptName: 'sync-miniapp-message-keys.mjs',
    args: ['--apply'],
    defaultTickFile: join(dirname(LOG), 'miniapp-message-keys-last.json'),
    label: '小程序词包整块缺口搬运',
    opts,
  })
}

/**
 * 派生产物自走重生成的共用派发体(两族各一条腿,底下只有一件器物、一条落 HEAD 的接缝)。
 * 器物 = scripts/heal-derived-in-checkout.mjs:按当前 HEAD 建 detached 检出 → 在检出里重跑各端生成器
 * → 逐份复量"新钉 == 面上现算输入哈希" → 只把复量过的 blob 落 HEAD(主工作树一字节不动)。
 * clean = 绝大多数轮次的常态 ⇒ 一声不出(每 30 分钟一行"没问题"只会把守护日志淹成噪声)。
 */
async function runDerivedHealLeg(family, opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DERIVED_HEAL_INTERVAL_MS,
    tickFile = join(dirname(LOG), `derived-heal-${family}-last.json`),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'heal-derived-in-checkout.mjs')
  if (!existsSync(script)) {
    logger(
      `ℹ️ 派生产物自走重生成(${family}):器物不在位(scripts/heal-derived-in-checkout.mjs)⇒ 本轮跳过,不记为已探测`,
    )
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const r =
    typeof runner === 'function'
      ? runner()
      : await runLegChildAsync(script, ['--family', family, '--json'], 30 * 60 * 1000)
  beatRoundLock()
  let summary = null
  try {
    summary = JSON.parse(
      String(r.stdout ?? '')
        .trim()
        .split('\n')
        .pop(),
    )
  } catch {
    /* 取不到结论 = 未判定,下面明写,绝不记绿 */
  }
  if (!summary || typeof summary.state !== 'string') {
    logger(
      `⚠️ 派生产物自走重生成(${family}):结论取不到(status=${r.status})⇒ 未判定,不记绿:${String(r.stderr ?? '').slice(0, 160)}`,
    )
    return { ran: true, state: 'undetermined', family, status: r.status }
  }
  if (summary.state === 'clean') return { ran: true, state: 'clean', family }
  const mark = summary.state === 'landed' ? '✅' : summary.state === 'written' ? 'ℹ️' : '⚠️'
  logger(
    `${mark} 派生产物自走重生成(${family}) state=${summary.state} files=${(summary.files ?? []).length} —— ` +
      String(summary.detail ?? '').slice(0, 300),
  )
  for (const j of summary.judged ?? []) {
    for (const n of Array.isArray(j.notes) ? j.notes : []) {
      if (n.state === 'refused' || n.state === 'undetermined') {
        logger(`   · ${n.rel} —— ${n.state}:${String(n.why ?? '').slice(0, 160)}`)
      }
    }
  }
  return { ran: true, state: summary.state, family, summary }
}

export function auditPushDivergenceLeg(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = PUSH_WATCH_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'push-divergence-last.json'),
    logger = log,
    watcher = null,
    notify = notifyGuardRed,
  } = opts
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  let verdict
  try {
    const watch = typeof watcher === 'function' ? watcher : watchPushDivergence
    verdict = watch({ now }).verdict
  } catch (e) {
    // 尺子自己抛 = 这一轮没判(§0.3),绝不因为"取不到"就报"没问题"
    logger(`⚠️ 推送分叉探测:尺子异常 ⇒ 未判定:${String(e?.message ?? e).slice(0, 160)}`)
    return { ran: true, state: 'undetermined' }
  }
  if (!verdict || !verdict.state) {
    logger('⚠️ 推送分叉探测:尺子没回结论 ⇒ 未判定,不记绿')
    return { ran: true, state: 'undetermined' }
  }
  if (verdict.state === 'ok') return { ran: true, state: 'ok', band: verdict.band }
  if (verdict.state === 'unjudged') {
    logger(`⚠️ 推送分叉探测:未判定 —— ${String(verdict.text ?? '').slice(0, 200)}`)
    return { ran: true, state: 'unjudged', missing: verdict.missing ?? [] }
  }
  const id = buildAlertIdentity(verdict, { now })
  const sent = notify(id.name, id.detail, { severity: id.severity, dedupKey: id.dedupKey, now })
  logger(
    `📣 推送分叉探测:breach(${verdict.band}) —— ${String(verdict.text ?? '').slice(0, 200)}` +
      ` ⇒ 到人=${sent?.sent ? 'yes' : `no(${String(sent?.why ?? '').slice(0, 60)})`}`,
  )
  return {
    ran: true,
    state: 'breach',
    band: verdict.band,
    mailed: !!sent?.sent,
    identity: id.dedupKey,
  }
}

export async function healMirrorPurgeLeg(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = MIRROR_FIX_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'mirror-purge-fix-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-mirror-purge-intact.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ 镜像徽章自愈:器物不在位(scripts/check-mirror-purge-intact.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '器物不在位' }
  }
  if (!legThrottle(tickFile, intervalMs, now, logger)) return { ran: false, why: '未到节流窗口' }
  const r =
    typeof runner === 'function' ? runner() : await runLegChild(script, ['--fix'], 5 * 60 * 1000)
  const line = String(r.stdout ?? '')
    .split('\n')
    .find((l) => l.includes('MIRROR-PURGE-FIX-RESULT'))
  if (!line) {
    logger(
      `⚠️ 镜像徽章自愈:结论取不到(status=${r.status})⇒ 未判定,不记绿:${String(r.stderr ?? '').slice(0, 140)}`,
    )
    return { ran: true, state: 'undetermined', status: r.status }
  }
  // fixed=0 是常态(文档本来就是干净的)⇒ 只在这种轮次留一行都不写;有改动/有拒落才值得被看见
  const m = /state=(\S+).*?fixed=(\d+).*?refused=(\d+)/.exec(line)
  if (m && m[1] === 'clean' && Number(m[2]) === 0 && Number(m[3]) === 0)
    return { ran: true, state: 'clean' }
  logger(`ℹ️ 镜像徽章自愈:${line.slice(0, 260)}`)
  return { ran: true, state: m?.[1] ?? 'unknown', line }
}

/**
 * 跨端台账门户维收敛(2026-10-27 立):把 web-rn-screen-map.jsonl 里与 WebView 门户表互斥的
 * 在册判定(gap/excluded 而门户表说承载)自动改写成 portal 行。
 * 为什么必须自动:registeredGap/registeredExcluded 是自动登记链的**跳过集** —— 假判定留在台账里,
 * 那条链就永远不重判这些路由,只能等人逐条翻代码推翻(与"最大化减少开发"正面冲突)。
 * 判据零复算:门户表解析与推翻判据取对账尺那一份(check-web-rn-screen-parity.mjs),本腿只派发并读结论行。
 * 写盘面只有工作树(与 healCrossEndMirror 同族),落库交给仓内收编器 auto-commit-quiet。
 * 失效方向:clean ⇒ 零读数;converged ⇒ 留一行;undetermined/unparsed ⇒ 点名未判定,绝不读成"已收敛"。
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码;收敛属常态不到人(§5e-1)。
 */
export function convergeCrossEndPortalVerdicts(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_SHELL_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'cross-end-portal-converge-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('portal-converge'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'auto-register-cross-end.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 门户维收敛:器物不在位(scripts/auto-register-cross-end.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '登记器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠️ 门户维收敛:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`)
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(
              process.execPath,
              [script, '--converge-portal', '--converge-render', '--only=portal', '--apply'],
              {
                cwd: WORKTREE,
                encoding: 'utf8',
                windowsHide: true, // §5b 派生进程纪律
                timeout: 10 * 60 * 1000,
                maxBuffer: 1 << 22,
                stdio: ['ignore', 'pipe', 'pipe'], // §12g 显式接管 stdio
              },
            )
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.out ?? r.stdout ?? ''))
  const stdout = String(r.out ?? r.stdout ?? '')
  const line = stdout.split('\n').find((l) => l.includes('AUTO-REGISTER-PORTAL'))
  if (!line) {
    const detail =
      `派生 rc=${r.status ?? '?'};stderr 前 120:${String(r.err ?? r.stderr ?? '').slice(0, 120) || '(空)'}\n` +
      `这表示**门户维收敛这一格是瞎的**(台账里该翻成 portal 的行没人翻),不是"台账已收敛"。\n` +
      `出路:node scripts/auto-register-cross-end.mjs --converge-portal --converge-render --only=portal --apply`
    logger(
      `⚠️ 门户维收敛:结论行取不到(rc=${r.status ?? '?'})⇒ 本轮没判,既不读成"台账已收敛"也不读成"无需收敛"`,
    )
    noteCrossEndUndetermined('portal-converge', detail, {
      logger,
      notify,
      file: undetFile,
      horizonMs: undetHorizonMs,
    })
    return { ran: true, state: 'unparsed', status: r.status ?? null }
  }
  const m = /state=(\S+)\s+candidates=(\d+)\s+applied=(\d+)/.exec(line)
  const state = m?.[1] ?? 'unknown'
  const candidates = Number(m?.[2] ?? -1)
  const applied = Number(m?.[3] ?? -1)
  if (state === 'undetermined') {
    logger(`⚠️ 门户维收敛:未判定(门户表取不到)⇒ 台账一条未改:${line.slice(0, 200)}`)
    noteCrossEndUndetermined(
      'portal-converge',
      `结论行自报未判定 ⇒ 这一格没判:\n${line.slice(0, 300)}`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, state, candidates, applied }
  }
  settleCrossEndLeg('portal-converge', { logger, file: undetFile })
  // 渲染复判(①b)与门户收敛同一条派发 ⇒ 它的出账也必须上同一块仪表板。
  // 只转述 PORTAL 那行的后果是:这条腿每轮改了判、留了几条 gap、几条量不到,日志里一个字都没有
  // —— 装了指纹采集器却不接指示灯,等于没装(§0.9/§12f:能看见的才谈得上修)。
  const renderLine = stdout.split('\n').find((l) => l.includes('AUTO-REGISTER-RENDER'))
  if (renderLine && !/state=off/.test(renderLine)) logger(`ℹ️ 渲染复判:${renderLine.slice(0, 240)}`)
  // 反向牙:整行都不出现 ⇒ 旗掉了或 child 在 PORTAL 行之后就死 ⇒ 这一维**没判**,不许读成"无事"。
  // (off 是"这条派发刻意不做收敛",不在射程;缺行才是安静失效。)
  if (!renderLine)
    logger(
      '⚠️ 渲染复判:结论行缺失 ⇒ 这一维本轮没判(旗 --converge-render 是否还在派发里?),不读成"无需改判"',
    )
  if (state === 'clean' && candidates === 0 && applied === 0)
    return { ran: true, state, candidates, applied }
  logger(`ℹ️ 门户维收敛:${line.slice(0, 260)}`)
  return { ran: true, state, candidates, applied, line }
}

/**
 * RN 色档同源配对自动入表(2026-10-27 立):跑 scripts/plan-rn-token-pairing.mjs --apply,
 * 把「亮暗两面与某个源变量各自等值」的 RN 手抄色档自动登记进守门 93 的 MAPPINGS。
 * 为什么这一格可以自动动手:**判据是等值**,登记后派生器写回的值与现值逐位同色 —— 本会话实测
 * 8 档入表后 rn-tokens.ts 零 diff。也就是说这条腿永远不改颜色,它只把"手抄字面量"变成"派生态",
 * 从此 web 改这一档 RN 自动跟随。风险面与"改颜色"的腿不同源,故不需要人先点头。
 * 判据零复算(§0.6):等值/命名推导/色阶不挂角色档/在册分歧不再冒充未判,全部住在计划器那一份实现里,
 * 本腿只派发并读它打的结论行。写盘面只有工作树(与 healCrossEndMirror / convergeCrossEndPortalVerdicts
 * 同族),落库交给仓内收编器。
 * 护栏:计划器在守门件挂着**他席不在 HEAD 的行**时整批拒落(不替别人提交)⇒ 本腿把 refused 记一行、
 * 不到人(§5e-1:拒落属常态);state=undetermined/unparsed ⇒ 显式未判定,绝不读成"已同源"。
 * 判机器状态 ⇒ 不进提交链(§12e);不改守护退出码。
 */
export function autoRegisterRnTokenPairs(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = Number(process.env.IHUI_RN_TOKEN_PAIR_INTERVAL_MS || 60 * 60 * 1000),
    tickFile = join(dirname(LOG), 'rn-token-pair-apply-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('rn-token-pair'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'plan-rn-token-pairing.mjs')
  if (!existsSync(script)) {
    logger(
      'ℹ️ RN 色档同源入表:器物不在位(scripts/plan-rn-token-pairing.mjs)⇒ 本轮跳过,不记为已探测',
    )
    return { ran: false, why: '计划器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ RN 色档同源入表:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b 派生进程纪律
              timeout: 10 * 60 * 1000,
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'], // §12g 显式接管 stdio
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = refused(他席在飞,属常态)、2 = 未判定:结论行仍在 stdout,非零不等于没判。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.out ?? r.stdout ?? ''))
  const line = String(r.out ?? r.stdout ?? '')
    .split('\n')
    .find((l) => l.includes('PLAN-RN-PAIRING-APPLY'))
  if (!line) {
    logger(
      `⚠️ RN 色档同源入表:结论行取不到(rc=${r.status ?? '?'})⇒ 本轮没判,` +
        `既不读成"已同源"也不读成"无档可配":${String(r.err ?? r.stderr ?? '').slice(0, 120)}`,
    )
    noteCrossEndUndetermined(
      'rn-token-pair',
      `派生 rc=${r.status ?? '?'};stderr 前 120:${String(r.err ?? r.stderr ?? '').slice(0, 120) || '(空)'}\n` +
        `这表示**RN 色档同源入表这一格是瞎的**(web 改档后 RN 侧该跟随的档没人登记),不是"无档可配"。\n` +
        `出路:node scripts/plan-rn-token-pairing.mjs --apply`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, state: 'unparsed', status: r.status ?? null }
  }
  const m = /state=(\S+)\s+inserted=(\d+)/.exec(line)
  const state = m?.[1] ?? 'unknown'
  const inserted = Number(m?.[2] ?? -1)
  if (state === 'undetermined') {
    logger(`⚠️ RN 色档同源入表:计划器自报未判定 ⇒ 本轮没判:${line.slice(0, 240)}`)
    noteCrossEndUndetermined(
      'rn-token-pair',
      `结论行自报未判定 ⇒ 这一格没判:\n${line.slice(0, 300)}`,
      {
        logger,
        notify,
        file: undetFile,
        horizonMs: undetHorizonMs,
      },
    )
    return { ran: true, state, inserted }
  }
  settleCrossEndLeg('rn-token-pair', { logger, file: undetFile })
  if (state === 'nochange' && inserted === 0) return { ran: true, state, inserted }
  // applied:真改了守门件 ⇒ 留读数(收编器据此落库);refused:点名但不喊人。
  logger(`ℹ️ RN 色档同源入表:${line.slice(0, 240)}`)
  return { ran: true, state, inserted, line }
}

export function healCrossEndMirror(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = CROSS_END_MIRROR_INTERVAL_MS,
    tickFile = join(dirname(LOG), 'cross-end-mirror-last.json'),
    logger = log,
    runner = null,
    notify = notifyGuardRed,
    undetFile = crossEndUndetFile('mirror-heal'),
    undetHorizonMs = CROSS_END_UNDET_HORIZON_MS,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'repair-cross-end-mirror.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ 跨端镜像自愈:器物不在位(scripts/repair-cross-end-mirror.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '修复器不在位' }
  }
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(last) && now - last < intervalMs) return { ran: false, why: '未到节流窗口' }
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(
      `⚠️ 跨端镜像自愈:节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})——下轮照旧派发`,
    )
  }
  const run =
    typeof runner === 'function'
      ? runner
      : () => {
          try {
            const out = execFileSync(process.execPath, [script, '--apply', '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b
              timeout: 5 * 60 * 1000, // 守门 80
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { ok: true, out: String(out ?? ''), status: 0 }
          } catch (e) {
            // exit 1 = 判定成立但有拒落(常见:他席在飞);结论整份仍在 stdout。
            return {
              ok: false,
              out: String(e?.stdout ?? ''),
              err: String(e?.stderr ?? ''),
              status: typeof e?.status === 'number' ? e.status : null,
            }
          }
        }
  const r = run()
  beatRoundLock()
  stampCrossEndDispatch(tickFile, now, r, String(r.out ?? r.stdout ?? ''))
  const stdout = String(r.out ?? r.stdout ?? '')
  const stderr = String(r.err ?? r.stderr ?? '')
  let parsed = null
  try {
    const a = stdout.indexOf('{')
    const b = stdout.lastIndexOf('}')
    if (a >= 0 && b > a) parsed = JSON.parse(stdout.slice(a, b + 1))
  } catch {
    /* 落到下面"结论不可用" */
  }
  const summary = parsed?.summary
  if (!summary || typeof summary !== 'object') {
    logger(
      `⚠️ 跨端镜像自愈:结论不可用:未判定 —— ${stderr.slice(0, 120) || '未取到 JSON'}` +
        ` ⇒ 本轮没判,不等于"声明链一致"`,
    )
    noteCrossEndUndetermined(
      'mirror-heal',
      `派生 rc=${r.status ?? '?'};stderr 前 120:${stderr.slice(0, 120) || '(空)'}\n` +
        `这表示**声明链自愈这一格是瞎的**(镜像标记被合并削掉后没人接回),不是"声明链一致"。\n` +
        `出路:node scripts/repair-cross-end-mirror.mjs --json(只读预演)`,
      { logger, notify, file: undetFile, horizonMs: undetHorizonMs },
    )
    return { ran: true, ok: false, state: 'unparsed' }
  }
  settleCrossEndLeg('mirror-heal', { logger, file: undetFile })
  const num = finiteNumberOrNull
  const findings = num(summary.findings) ?? 0
  const applied = num(summary.applied) ?? 0
  const refused = num(summary.refused) ?? 0
  const registryEntries = num(summary.registryEntries)
  if (refused > 0) {
    const names = (Array.isArray(parsed.refused) ? parsed.refused : [])
      .slice(0, 3)
      .map((x) => `${x?.shared ?? x?.kind ?? '?'}(${String(x?.why ?? '').slice(0, 60)})`)
      .join(' / ')
    logger(
      `⚠️ 跨端镜像自愈:补回 ${applied} 条、拒落 ${refused} 条(多为他席在飞,不替人提交)` +
        `${names ? ` ｜ ${names}` : ''} ⇒ 未修完,下轮再试`,
    )
    return { ran: true, ok: false, state: 'partial', findings, applied, refused }
  }
  if (applied > 0) {
    logger(`✅ 跨端镜像自愈:补回 ${applied} 条声明链(登记表说有、代码侧标记/路由被合并削掉)`)
    return { ran: true, ok: true, state: 'healed', findings, applied, refused, registryEntries }
  }
  logger(`✅ 跨端镜像自愈:声明链一致(登记表 ${registryEntries ?? '?'} 条,无缺口可补)`)
  return { ran: true, ok: true, state: 'clean', findings, applied, refused, registryEntries }
}

/**
 * 单实例闸(2026-10-28 立)。计划任务每 2 分钟拉一轮,而一轮巡检经常超过 2 分钟(腿多、派生腿慢),
 * 于是两轮并存 ⇒ 它们抢同一个临时检出槽位 `.worktrees/derived-heal`:一条刚 `worktree add`,
 * 另一条 `remove` 就把它删掉,留下 EPERM 与 `already exists` 交替出现 —— 实测样式派生腿(tokens)
 * 从 2026-10-28 15:49 起每轮 refused,而日志里只写「检出残留摘不掉…交人工」,真因没人看得见。
 * 失效方向:抢不到闸就静默退出(下一轮 2 分钟后还会来),绝不让锁本身停摆巡检。
 */
const GUARDIAN_PID_FILE = join(dirname(LOG), 'git-guardian.pid')

function acquireSingleInstance(pidFile = GUARDIAN_PID_FILE) {
  try {
    const prev = Number(String(readFileSync(pidFile, 'utf8')).match(/pid=(\d+)/)?.[1] ?? 0)
    if (prev && prev !== process.pid) {
      try {
        process.kill(prev, 0)
        return { ok: false, pid: prev }
      } catch {
        /* 前一进程已退出 ⇒ 接管 */
      }
    }
  } catch {
    /* 没跑过 */
  }
  try {
    mkdirSync(dirname(pidFile), { recursive: true })
    writeFileSync(pidFile, `pid=${process.pid} at=${new Date().toISOString()}`, 'utf8')
    process.on('exit', () => {
      try {
        if (Number(String(readFileSync(pidFile, 'utf8')).match(/pid=(\d+)/)?.[1]) === process.pid)
          unlinkSync(pidFile)
      } catch {
        /* 退不掉就留着,下轮按 pid 存活判定 */
      }
    })
  } catch {
    return { ok: true, degraded: 'pid 文件写不了' }
  }
  return { ok: true }
}

// ─── 自陈述版本:扫描 + 判红 + 温和自重启(2026-11-04 立)─────────────────────────

/** 绝对路径压成相对 WORKTREE 的可读路径(日志/审计行不写死盘符,换机也可读)。 */
function selfRel(p) {
  if (!p) return ''
  return (relative(WORKTREE, p) || p).replace(/\\/g, '/')
}

/**
 * 扫描守护自身的源码面:scripts 下全部 .mjs + `scripts/lib` 全量,排除 tests / data / node_modules。
 * `ok:false` = **扫不出来**(调用方必须按未判定处理,不得当成"没有新文件")。
 */
export function scanGuardianSources({
  root = SELF_SCAN_ROOT,
  skipDirs = SELF_SCAN_SKIP_DIRS,
} = {}) {
  const unreadable = []
  const files = []
  const walk = (dir, underLib) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch (e) {
      unreadable.push(`${selfRel(dir)} :: ${e?.code ?? String(e)}`)
      return
    }
    for (const d of entries) {
      if (d.isSymbolicLink()) continue // 重解析点不穿透(§26)
      const q = join(dir, d.name)
      if (d.isDirectory()) {
        if (skipDirs.has(d.name)) continue
        walk(q, underLib || d.name === 'lib')
      } else if (d.isFile() && (underLib || d.name.endsWith('.mjs'))) {
        try {
          files.push({ path: q, mtimeMs: statSync(q).mtimeMs })
        } catch (e) {
          unreadable.push(`${selfRel(q)} :: ${e?.code ?? String(e)}`)
        }
      }
    }
  }
  walk(root, false)
  let maxSourceMtime = 0
  let maxSourceFile = ''
  for (const f of files) {
    if (f.mtimeMs > maxSourceMtime) {
      maxSourceMtime = f.mtimeMs
      maxSourceFile = f.path
    }
  }
  // 一枚都扫不到 = 未判定(不是"没有新文件")
  return {
    ok: files.length > 0,
    scanned: files.length,
    files,
    maxSourceMtime,
    maxSourceFile,
    unreadable,
  }
}

/** 重启前把轮级锁让出去:否则新进程会被旧锁按 staleMs(46min)挡在门外,温重启变成温停摆。 */
function releaseRoundLockForRestart() {
  if (!activeRoundLock) return
  try {
    releaseGuardianLock(activeRoundLock)
  } catch {
    /* 让不出也照旧重启 */
  }
  activeRoundLock = null
}

/**
 * 默认温和重启:只派生 `nssm restart <服务>`,**不 taskkill、不强杀**。
 * 派生失败(找不到 nssm / spawn 报错)⇒ 返回 ok:false,调用方保持旧进程存活且本窗口内不重试。
 */
export function restartGuardianService({
  service = GUARD_SERVICE_NAME,
  exe = NSSM_EXE,
  logger = log,
} = {}) {
  if (!existsSync(exe)) return { ok: false, why: `nssm 不在位(${exe})⇒ 不自杀了断,旧进程继续存活` }
  try {
    const child = spawn(exe, ['restart', service], {
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    })
    // 异步派生错误必须挂 handler:否则 unhandled 'error' 会把旧进程直接带走
    child.on('error', (e) =>
      logger(`⚠️ 守护自重启派生失败(${String(e?.message || e)})⇒ 旧进程继续存活`),
    )
    child.unref()
    return { ok: true, pid: child.pid }
  } catch (e) {
    return { ok: false, why: String(e?.message || e) }
  }
}

/**
 * 轮末自陈述版本。三件事一件都不许省:
 *  ① 报读数(processStartAt / maxSourceMtime / newerThanProcess) —— 绿也报,否则"没喊"与"没量"分不开;
 *  ② 有文件比进程新 ⇒ 判红,走既有 notifyGuardRed(身份去重 + 邮件出口);
 *  ③ 允许重启的执行体里温和自重启一次,带熔断(每窗口 1 次、失败不重试、动作写审计行)。
 * 全部依赖可注入(scan / closure / notify / doRestart / stateFile / auditFile),测试用替身取证,绝不真重启。
 */
export function auditGuardianCodeFreshness(opts = {}) {
  const {
    now = Date.now(),
    processStartAt = SELF_START_AT_MS,
    scan = scanGuardianSources,
    stateFile = SELF_RESTART_STATE,
    auditFile = SELF_RESTART_AUDIT,
    breakerMs = SELF_RESTART_BREAKER_MS,
    logger = log,
    notify = notifyGuardRed,
    doRestart = restartGuardianService,
    beforeRestart = releaseRoundLockForRestart,
    daemon = DAEMON,
    checkOnly = CHECK_ONLY,
    closure = null,
    enabled = process.env.IHUI_GUARDIAN_SELF_FRESHNESS !== '0',
  } = opts
  // --check 是 CI 口径零副作用;env 开关可整体回滚(回滚后不量也不喊,与锁模式 off 同一条语义)。
  if (checkOnly || !enabled)
    return { ran: false, state: 'skipped', why: checkOnly ? 'check-only' : 'disabled' }
  let scanned
  try {
    scanned = scan()
  } catch (e) {
    scanned = { ok: false, why: String(e?.message || e) }
  }
  if (!scanned || scanned.ok === false) {
    logger(
      `❓ 守护自陈述版本:源码面扫不出来(${String(scanned?.why || '空结果')})⇒ 本轮未判定,不记绿也不冒红`,
    )
    return { ran: true, state: 'undetermined' }
  }
  // 判定只看**本进程真的加载过的那些文件**(闭包档,2026-11-05 立、2026-11-11 重接)。
  // 立因:扫描面是全 `scripts/`(1054 枚),绝大多数是**被 spawn 的子脚本** —— 子进程每次都用盘上
  // 最新字节,常驻进程载不加载与它们无关;本仓活跃时"比进程新"结构性恒真(24h 寄 7 封、真重启 4 次,
  // 全为无关字节的噪声)。这不是把告警调宽,是把量错的对象修窄。
  // 口径单源:闭包只认 `lib/scratch-module-closure.mjs` 的 `relativeImportClosure` 那一份
  // (§0.6 不在本器再拼第二份 import 解析;self-freshness ④ 号锁钉这条)。
  // ⚠ 传参必须是 SELF_SCAN_ROOT 本身:它已 = join(WORKTREE,'scripts'),再拼 'scripts' 会指到
  //   不存在的 scripts/scripts ⇒ 闭包恒退化成 1 枚 ⇒ 永久回落全量,"修窄"从未生效(2026-11-05 原接线实证)。
  // 已知边界:该解析只认**静态** `import … from './x'`(函数里的 dynamic import 进不了闭包)——
  // 所以被排除的枚数照实写进读数、邮件正文与审计,量窄了这件事本身不静默。
  // 闭包取不到/为空 ⇒ 退回**全量判定**(失效方向是多喊一次,绝不是因为量不到而放绿),并点名原因。
  const allNewer = (Array.isArray(scanned.files) ? scanned.files : [])
    .filter((f) => Number(f?.mtimeMs) > processStartAt)
    .sort((a, b) => b.mtimeMs - a.mtimeMs)
  let closureSet = null
  let closureWhy = ''
  const resolveClosure = () => {
    const rels = relativeImportClosure(SELF_SCAN_ROOT, 'git-guardian.mjs')
    const norm = new Set([...rels].map((r) => `scripts/${String(r).replace(/\\/g, '/')}`))
    if (!norm.has('scripts/git-guardian.mjs') || norm.size < 2)
      return { set: null, why: `闭包只有 ${norm.size} 枚(入口自身不在内)⇒ 不可信` }
    return { set: norm, why: '' }
  }
  try {
    const c = closure ?? resolveClosure()
    closureSet = c.set
    closureWhy = c.why || ''
    if (!closureSet) closureWhy = closureWhy || '注入的闭包为空'
  } catch (e) {
    closureWhy = String(e?.message ?? e).slice(0, 120)
  }
  // 成对哨兵:闭包口径只在**扫描面覆盖本进程入口**时适用 —— 连 git-guardian.mjs 都不在这枚读数里,
  // 说明它不是常驻进程的真实源码面(夹具/异常口径),按全量喊,绝不因口径对不上而放绿。
  if (closureSet) {
    const scanHasEntry = (Array.isArray(scanned.files) ? scanned.files : []).some(
      (f) => selfRel(f.path) === 'scripts/git-guardian.mjs',
    )
    if (!scanHasEntry) {
      closureSet = null
      closureWhy = '扫描面不含本进程入口 ⇒ 闭包口径不适用'
    }
  }
  const newer = closureSet ? allNewer.filter((f) => closureSet.has(selfRel(f.path))) : allNewer
  const excluded = allNewer.length - newer.length
  const scopeTxt = closureSet
    ? `闭包=${closureSet.size} 枚(判定 ${newer.length}/比进程新共 ${allNewer.length},排除 ${excluded} 枚非本进程加载)`
    : `闭包不可用(${closureWhy})⇒ 本轮按全量判 ${newer.length} 枚`
  const iso = (ms) => (Number.isFinite(ms) && ms > 0 ? new Date(ms).toISOString() : 'n/a')
  const list = newer
    .slice(0, 8)
    .map((f) => `${selfRel(f.path)}@${iso(f.mtimeMs)}`)
    .join(', ')
  const head =
    `processStartAt=${iso(processStartAt)} maxSourceMtime=${iso(scanned.maxSourceMtime)}` +
    `(${selfRel(scanned.maxSourceFile)}) scanned=${scanned.scanned ?? 0} ${scopeTxt}`
  if (newer.length === 0) {
    logger(
      allNewer.length > 0
        ? `🧾 守护自陈述版本:✅ ok ${head} ⇒ 比进程新的 ${allNewer.length} 枚都在 spawn 面,本进程不载它们`
        : `🧾 守护自陈述版本:✅ ok ${head} newerThanProcess=[]`,
    )
    return { ran: true, state: 'ok' }
  }
  logger(
    `🧾 守护自陈述版本:❌ STALE ${head} newerThanProcess=[${list}${newer.length > 8 ? `, …(共 ${newer.length})` : ''}]` +
      ' ⇒ 这些改动**没有加载**进当前进程',
  )
  const top = newer[0]
  try {
    notify(
      '守护代码比进程新(旧进程未加载)',
      `${newer.length} 个源文件 mtime 晚于进程启动时刻(processStartAt=${iso(processStartAt)}):\n` +
        `${newer
          .slice(0, 12)
          .map((f) => `  ${selfRel(f.path)} @ ${iso(f.mtimeMs)}`)
          .join('\n')}` +
        `${newer.length > 12 ? `\n  …另有 ${newer.length - 12} 个` : ''}\n` +
        `取材口径:${scopeTxt}\n` +
        '最老一枚的修复同样没生效 —— 常驻守护不重读本文件,只认重启。\n' +
        `处置:确认这些改动无在途冲突后 nssm restart ${GUARD_SERVICE_NAME}(本守护在允许的执行体里会自动试一次)。`,
      {
        severity: 'warning',
        // 身份带上口径档(closure/all),两档不混一个桶(§5e-3);不掺被排除的全量枚数(它会随手提交抖动)
        dedupKey: `guardian-code-stale:${closureSet ? 'closure' : 'all'}:${newer.length > 3 ? 'many' : newer.length}`,
      },
    )
  } catch (e) {
    logger(`⚠️ 守护自陈述版本:判红发信失败(${String(e?.message || e).slice(0, 120)})⇒ 判据结论不变`)
  }
  // 熔断先读后写:失败也占坑 —— 每窗口最多 1 次动作,绝不重试。
  let prev = null
  try {
    prev = JSON.parse(readFileSync(stateFile, 'utf8'))
  } catch {
    prev = null
  }
  const lastAt = Number(prev?.lastRestartAtMs)
  if (Number.isFinite(lastAt) && now - lastAt < breakerMs) {
    logger(
      `🛑 守护自重启熔断:${Math.round(breakerMs / 60000)} 分钟窗口内已动作过(上次 ${iso(lastAt)},触发 ${prev?.triggerFile || '?'})` +
        ' ⇒ 本轮只判红不重启(失败不重试)',
    )
    return { ran: true, state: 'stale', restarted: false, breaker: true }
  }
  if (!daemon) {
    logger('ℹ️ 守护自重启:非 daemon 执行体(一次性轮次重启没有意义)⇒ 本轮只判红')
    return { ran: true, state: 'stale', restarted: false, why: 'not-daemon' }
  }
  const record = {
    at: iso(now),
    action: 'restart-self',
    service: GUARD_SERVICE_NAME,
    triggerFile: selfRel(top.path),
    triggerMtime: iso(top.mtimeMs),
    processStartAt: iso(processStartAt),
    maxSourceMtime: iso(scanned.maxSourceMtime),
    closureMode: closureSet ? 'closure' : 'all',
    excludedSpawn: closureSet ? excluded : null,
    newerThanProcess: newer.map((f) => `${selfRel(f.path)}@${iso(f.mtimeMs)}`),
  }
  // 审计行**先落盘再动作**:重启会把本进程带走,动作前的留痕不能只靠内存/日志缓冲。
  try {
    mkdirSync(dirname(auditFile), { recursive: true })
    appendFileSync(auditFile, JSON.stringify(record) + '\n')
  } catch (e) {
    logger(
      `⚠️ 守护自重启审计行写入失败(${String(e?.message || e).slice(0, 100)})⇒ 仍继续(日志行是第二道留痕)`,
    )
  }
  try {
    mkdirSync(dirname(stateFile), { recursive: true })
    writeFileSync(
      stateFile,
      JSON.stringify(
        {
          lastRestartAtMs: now,
          lastRestartAt: iso(now),
          triggerFile: record.triggerFile,
          triggerMtime: record.triggerMtime,
          processStartAt: record.processStartAt,
        },
        null,
        1,
      ),
      'utf8',
    )
  } catch (e) {
    logger(
      `⚠️ 守护自重启熔断台账写入失败(${String(e?.message || e).slice(0, 100)})⇒ 仍继续,本窗口内不再动作`,
    )
  }
  logger(
    `♻️ 守护自重启:代码比进程新 ⇒ 温和重启 ${GUARD_SERVICE_NAME}(触发 ${record.triggerFile}@${record.triggerMtime})`,
  )
  try {
    beforeRestart()
  } catch {
    /* 让锁失败不阻断重启 */
  }
  let r
  try {
    r = doRestart({
      service: GUARD_SERVICE_NAME,
      trigger: { path: record.triggerFile, mtimeMs: top.mtimeMs },
    })
  } catch (e) {
    r = { ok: false, why: String(e?.message || e) }
  }
  if (!r || r.ok !== true) {
    logger(`⚠️ 守护自重启未能拉起(${String(r?.why || '未知')})⇒ 旧进程继续存活;本窗口内不再重试`)
    return { ran: true, state: 'stale', restarted: false, why: String(r?.why || 'restart-failed') }
  }
  return { ran: true, state: 'stale', restarted: true, pid: r.pid ?? null }
}

async function main() {
  // --status 是只读入口(2026-11-03):必须先于轮级锁返回。常驻守护(--daemon)长期持有生产锁,
  // 旧路径让 --status 去抢锁,抢不到就把"上一轮巡检仍在跑…"写进 stdout ⇒ 机器消费者 JSON.parse 失败;
  // 且这条日志会被 append 进生产 git-guardian.log —— 只读查询不得产生任何写盘或输出污染。
  if (STATUS_ONLY) {
    console.log(JSON.stringify(status(), null, 1))
    return 0
  }
  // 手工/只读入口不参与单实例闸:它们要么不写盘,要么是人在等结果
  const manual = process.argv.includes('--check') || process.argv.includes('--notify-test')
  // 暂停标记(P0-1 封口票 2026-11-09):--status 已在上方返回(只读不受影响),--check/--notify-test
  // 是人工只读入口 —— 三者都不拦;副作用轮次 ⇒ 标记存在即停(与 daemon tick 同一判据同一函数,§12g)。
  if (!manual) {
    const pause = guardianPauseState(WORKTREE)
    if (pause.paused) {
      log(`🛑 守护暂停标记存在 ⇒ 本轮零副作用(${pause.why})`)
      console.error(`[git-guardian] paused by marker: ${pause.why}`)
      return 0
    }
  }
  // 2026-11-02:一次性轮次也走轮级原子锁。旧的 acquireSingleInstance 是 pid 文件 read→write,
  // 两个进程都能先读到"没锁"再各自写进去;新锁用 O_CREAT|O_EXCL,只有一个能赢。
  // --check 保持零副作用;--notify-test 保持 manual —— 它是人工核验入口,不能被别的轮次
  // 的持锁挡成假阴性,也不能被当轮去重窗口压住。
  const inst = manual
    ? { ok: true }
    : acquireGuardianLock({ role: 'git-guardian:round', staleMs: roundStaleMs() })
  if (!inst.ok) {
    if (
      legThrottle(join(dirname(LOG), 'guardian-overlap-last.json'), 30 * 60 * 1000, Date.now(), log)
    )
      log(
        `ℹ️ 上一轮巡检仍在跑(pid=${inst.pid || 0},${inst.kind || 'held'})⇒ 本轮静默退出:两轮并存会抢同一临时检出槽位(.worktrees/derived-heal),互相删对方的目录;kind=stale-alive 表示持有者仍活着但心跳停了 ⇒ 本进程不偷锁、只喊人(本行 30 分钟最多一条)`,
      )
    // 不许静默跳过:stdout/stderr 给出可诊断原因(计划任务隐藏运行时这条进不了人眼,但人工/CI 能看见)。
    console.error(
      `[git-guardian] 本轮未取得轮级锁 kind=${inst.kind || 'held'} pid=${inst.pid || 0} :: ${inst.why || '无详情'}`,
    )
    return
  }
  // 2026-11-03:轮级心跳。execFileSync 阻塞事件循环,定时器在单步内不会响,
  // 所以长步骤完成点另有 beatRoundLock();这里补上"事件循环空闲时"的 30s 续约。
  bindRoundLock(manual ? null : inst)
  if (!manual) {
    startHeartbeatGuardianLock(inst, {
      intervalMs: Number(process.env.IHUI_GUARDIAN_HEARTBEAT_MS || 30_000),
      onLost: (r) => log(`⚠️ 轮级锁心跳丢失(${r.why || '未知'})⇒ 本轮不再续约,下轮重新 acquire`),
    })
  }
  // 提交窗口期静默(2026-10-22):safe-commit 持写锁期间不做巡检,把 CPU 与索引锁全让给提交链。
  if (inCommitWindow()) {
    log('提交窗口期(检测到 git 写锁且持有者存活)⇒ 本轮巡检静默,下轮再来')
    return
  }
  // 通知层人工核验入口(先于 INSTALL):只"真发一次/只问通道齐备",不参与自愈。
  // --notify-test 绕过当轮去重(force),否则"想核验的人"会被上一条同因告警的窗口挡住,
  // 得到一次假阴性;--notify-dry-run 零网络请求、不占收件人。
  const notifyTestAt = process.argv.indexOf('--notify-test')
  if (notifyTestAt >= 0) {
    const label = String(process.argv[notifyTestAt + 1] || '').trim() || 'manual'
    const r = notifyGuardRed(
      `通知链路自测(${label})`,
      '这是一条通道自测消息(非故障)。用于验证 git-guardian 唯一到人通道(邮件)是否真能落地。',
      {
        severity: 'info',
        force: true,
      },
    )
    console.log(`--notify-test: sent=${r.sent} ${r.why}`)
    return r.sent ? 0 : 1
  }
  if (process.argv.includes('--bare-audit-report')) {
    // 只读问责入口:列"每次翻车 + 各自嫌疑人",不派生 PowerShell、不写任何件
    return bareAuditReportMain(process.argv.includes('--json'))
  }
  if (process.argv.includes('--notify-dry-run')) {
    const r = dispatchGuardMail({
      title: '【git-guardian】邮件通道演练(dry-run)',
      desp: '这是一条 dry-run 演练正文,未实际发送。\n第二行用于验证多行中文经文件通道原样送达。',
      severity: 'warning',
      dryRun: true,
    })
    console.log(`邮件通道(dry-run): ok=${r.ok} ${r.why}`)
    return r.ok ? 0 : 1
  }
  if (INSTALL) {
    // 必须注册 wscript 包装而非 node.exe 本身:计划任务以 InteractiveToken 直接执行控制台程序
    // (node.exe)时 Windows 会显示控制台 → 用户桌面每 2 分钟闪一扇黑窗(2026-09-20 实测踩坑)。
    // 与本仓库既有任务(DevProcessCleanup / KillGitSelector)保持同一隐藏启动约定。
    const vbs = join(WORKTREE, 'scripts', 'git-guardian-hidden.vbs')
    if (!existsSync(vbs)) {
      log(`注册失败:找不到隐藏启动包装 ${vbs}(勿改成直接执行 node.exe)`)
      return 1
    }
    // 注册前预检:让包装器真跑一次并看退出码。cscript/wscript 按 ANSI 代码页解码 .vbs,
    // 中文注释会被错切成伪引号导致**编译期**语法错(2026-09-20 实测踩过),而 wscript 下
    // 该错误会弹 "Windows Script Host" 对话框且 schtasks 仍报成功 —— 只能靠这一步拦下。
    let pre
    try {
      pre = execFileSync('cscript.exe', ['//nologo', vbs], {
        // 2026-10-04:不吃的子进程必须给 stdio,否则本机报 spawnSync EBUSY
        // （`pre` 要被下面的 /error/i 预检吃，stdout 丢不得 ⇒ 只把 stdin 断开）
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        windowsHide: true,
        timeout: 60_000,
      })
    } catch (e) {
      log(
        `注册失败:git-guardian-hidden.vbs 预检未通过,勿注册坏包装器\n${e.stdout || ''}${e.stderr || e.message}`,
      )
      return 1
    }
    if (pre && /error/i.test(pre)) {
      log(`注册失败:git-guardian-hidden.vbs 预检报错\n${pre}`)
      return 1
    }
    const tr = `wscript.exe "${vbs}"`
    try {
      execFileSync(
        'schtasks',
        ['/create', '/tn', TASK_NAME, '/tr', tr, '/sc', 'minute', '/mo', '2', '/f'],
        {
          stdio: 'inherit',
          windowsHide: true,
        },
      )
      log(`已注册任务计划 "${TASK_NAME}"(每 2 分钟自检,经 git-guardian-hidden.vbs 静默启动)`)
      // 注册器只能造出 InteractiveToken(schtasks 的 /NP 会索要密码),故紧接着升 S4U,
      // 否则"新机器/重装后"又回到无人登录即停跑的状态。
      ensureS4u()
    } catch (e) {
      log('注册任务计划失败(需管理员权限): ' + String(e.message || e))
      process.exit(1)
    }
    return 0
    return registerTask() ? 0 : 1
  }

  const before = status()

  // 任务漂移自检(2026-09-22 立):活任务曾被改回直跑 node.exe → Interactive 会话每 2 分钟
  // 闪一扇可见黑窗。安装器是对的,但任务层没人兜底;常规巡检顺手核对,漂移即静默重注册。
  // --check(CI 口径)不产生副作用;预检派生的子巡检跳过,防递归。
  if (!CHECK_ONLY && !taskActionOk()) {
    log(
      `⚠️ 计划任务形态漂移(实测形态=${taskForm()}:InteractiveToken 直跑 node.exe 会闪黑窗),自动重注册`,
    )
    registerTask()
  }

  let coreOk = coreHealthy(before)
  // RP-75 ①(2026-11-11 立):旧形态用**自愈前**快照判巡检门 `coreOk && before.refsOk` ⇒
  // refs 面(2.7 万条)不健康的轮次整段巡检被跳过,只余「自愈成功 + 自陈述版本」两行日志,
  // 4 枚 *-dispatch-last.json 恒缺、A8 恒判 rotting。现改为:不健康且非 --check ⇒ 先自愈,
  // 重取 status() 后按**自愈后**快照判门(单点改动就在这段判定;巡检块内不引用 before,换快照安全)。
  let roundView = before
  if (!CHECK_ONLY && !(coreOk && before.refsOk)) {
    if (!coreOk) log(anomalyLine(before))
    // 分级自愈:指针 -> 环境 -> HEAD 语法 -> refs -> 备份 -> 远端
    remediate(before)
    roundView = status()
    coreOk = coreHealthy(roundView)
    if (!(coreOk && roundView.refsOk)) {
      log('❌ 自愈失败,需人工介入')
      if (!CHECK_ONLY) auditGuardianCodeFreshness()
      return 1
    }
    log(`✅ 自愈成功(HEAD=${roundView.head})`)
  }
  if (coreOk && roundView.refsOk) {
    // RP-75 ②:真实轮起点先读游标定断点(--check 零副作用,不落此路)
    if (!CHECK_ONLY) initRoundShardResume()
    // 段界检查点(粗粒度,只为"死在哪一段"留证;不写日志行,避免把节流静默面填满)
    markRoundStage('main:block-enter')
    // `.git` 与嵌套 ref 都健康 ≠ 工作区健康:宿主会成批删除工作区里的已跟踪文件
    // (实测同日三轮 137→27→1)。计划任务跑的是本单轮路径(startDaemon 未启用),
    // 健康轮次的早退之前是唯一能挂工作区自愈的位置 —— 不在此处就永远不执行。
    // --check 保持零副作用(CI 口径);真巡检才动手,且只在真恢复/发现他人删除时写日志。
    if (!roundSegmentsDone.has('main:post-heal')) {
      if (!CHECK_ONLY) healWorktreeTracked()
    }
    markRoundStage('main:post-heal')
    if (roundShardYield('main:post-heal')) return 0
    // 「完成即删」兜底清扫(2026-10-22 调度加固):原挂在 5386,但它后面的公网探测/隧道健康/
    // 服务自愈等长任务会让整轮在前段结束 —— 实测清扫心跳停在 09:02、已勾行滞留到 10:40 无人清。
    // 本层自带 30 分钟节流,提前到工作区自愈之后不会放大写入频率;判据仍 import 门 229(单一实现)。
    if (!CHECK_ONLY) sweepStaleClosedRows()
    // 第 80 项(2026-11-25):lost-commit 自动快照 tag 体量闸 —— 产出方(check-commit-loss-guard.mjs
    // 的 autoBackupDanglingCommits)无留存期、无上限,实测栈到 26,043 枚把 size-pack 顶到 2.73GiB,
    // pre-push 的 pack 门对存量判 blocking ⇒ 所有分支推送永久红(violation: AGENTS §0.2)。
    // 本层 24 小时节流(tag 增长是低频事件);器物自带 bundle 备份,任一卷失败整批不删。
    if (!CHECK_ONLY) pruneLostCommitTags()
    // 第 81 项(2026-11-25):对象库体积护栏 —— 重建/force-push 之后最容易残留「指向旧历史的 ref」
    // (dependabot 远端副本、desktop-v* 发布 tag、archive/checkpoint 快照 tag 各钉住 1.2~1.6GB),
    // 再加 fetch 中断留下的 .keep 会让 repack 永久跳过旧包。器物超 400MB 才动手、只清「tip 早于
    // 基线最老提交」的旧历史 tag(先 bundle 逐卷 verify),并行活跃线与主线内容一律不碰;6 小时节流。
    if (!CHECK_ONLY) pruneRepoBloat()
    // 第 77 项:监控三源入库只挂一次性 main() 会与 daemon 抢轮级锁(和 ref-move/gitee 同一条教训),
    // 所以 main 与 daemon tick 双挂点都是必须的;节流戳在派发器自己身上(30 分钟)。
    // 第 79 项:user_feedback 单源入口先落账(monitor-signal-intake 的三源里这一源由它单独供给),
    // 与监控入库同族:只挂 main 会与 daemon 抢轮级锁,双挂点是必须的。
    if (!CHECK_ONLY) dispatchUserFeedbackIntake()
    // 第 93 项(2026-11-21):节流戳必须两面都写,而且**写在哪一格必须看得见**。
    // 此前 main 面调 `dispatchMonitorSignalIntake()` 不带 tickFile,戳路径只藏在该函数默认值里 ⇒
    // 结构锁(scripts/tests/git-guardian-daemon-audit-fanout.test.mjs T8)在 main 段读不到这枚戳名,
    // 键连"两条腿是否共用同一 tick 文件"这一条都判不出。现把戳名在 main 侧也显式点名。
    const MAIN_MONITOR_INTAKE_TICK = join(
      dirname(LOG),
      'monitor-signal-intake-dispatch-last.json',
    )
    if (!CHECK_ONLY) dispatchMonitorSignalIntake({ tickFile: MAIN_MONITOR_INTAKE_TICK })
    // 第 78 项:IP 归属可信度尺自述"调度面 = 本守护巡检轮",同族同因,双挂点。
    sweepIpAttributionTrust().catch((e) => log(`⚠️ IP 归属巡检轮失败:${e?.message || e}`))
    // 第 81 项:dev 库口令轮换窗口(尺子恒 exit 0、零 spawn,只报 would-run)同族双挂点。
    sweepDevDbRotationWindow().catch((e) => log(`⚠️ dev 库轮换窗口巡检失败:${e?.message || e}`))
    // dev api 活体体检(2026-11-18 立):本机实测 api 跑满约 3 小时后 /api/auth/me 从毫秒级退化成
    // 20s 超时而 /health 仍 200 —— 只看端口/健康面测不出。后果放大到前端:refresh 走瞬时失败 ⇒
    // 冷启动停在"已登录无 token"混合态 ⇒ 模型选择器退回硬编码兜底。器物自带 5 分钟节流 +
    // 三道重启护栏(连续超阈 / 自证本仓 dev api / 24h 配额),本层只派发不判据(§0.6)。
    if (!CHECK_ONLY) sweepApiLiveness()
    // tmp 体积只读哨兵(2026-11-20 立,5 分钟节流,器物 scripts/check-tmp-bloat.mjs)。
    // tmp 是 gitignored 盘面,提交链扫不到,只能由常驻 tick 周期腿枚举;未判定(rc=2)不记绿。
    if (!CHECK_ONLY) auditTmpBloat()
    // tmp 长期累积清扫(2026-11-25,机主令"彻底根治 不允许再出现膨胀了"):上一条腿只喊不处置,
    // 几百个一次性目录能从 8 月堆到 11 月。本腿 6 小时一次按判据把到期条目移出仓到
    // <仓库根>/../DevEnv/ihui-scratch-archive(带 MANIFEST,可原样搬回),台账命中的不动。
    if (!CHECK_ONLY) pruneTmpScratch()
    // 防膨胀器物存活守门(2026-11-25):机制被 5b96a6e3 整份退回且逃过 pre-push 哨兵 ⇒ 12 小时一次
    // 按终态符号存在性核"东西还在不在"(判面 origin/main),缺一即点名。
    if (!CHECK_ONLY) auditBloatGuardsAlive()
    // ref 位移丢提交守夜人(2026-11-18):计划任务实测会被删,关键判据不能只挂它(§5b)。
    if (!CHECK_ONLY) sweepRefMoveLoss()
    // 违禁桶兜底清扫(2026-10-25,等条件/待拍板两道机主禁令的执行器物化):union 收敛器与
    // 复翻席不走提交链 ⇒ F11/F12 基线棘轮拦不到"主动写回";本层派发 strip-banned-buckets
    // 自动摘 HEAD 面违禁未勾行并留痕,循环回潮 5 分钟级自动收敛(判据 import 单源,零复算)。
    if (!CHECK_ONLY) sweepBannedBuckets()
    // Gitee 发版资产国内侧自动补齐(2026-11-21):runner 传 87MB 必超时 ⇒ 本机 30 分钟级补 Latest 缺口。
    if (!CHECK_ONLY) sweepGiteeAssetBackfill()
    // HEAD 面回捞件兜底清扫(2026-10-30,机主令"彻底根治 不允许再发生"):带回它的是普通 git merge
    // 与旁路落地这两条不跑提交链的通道(实测枚 7864cde002 父1=40/父2=338/结果=342),而 scrub 的维一/
    // 维三以「HEAD 面无此行」为前提,结构上打不到这一型 ⇒ 由本腿 5 分钟级自动摘回并留痕;
    // 与守门 268(check-head-recall-stock,差值棘轮)同批 —— 只拦不清会留假读数窗口,只清不拦下轮照带。
    if (!CHECK_ONLY) sweepHeadRecallRows()
    // 经验提炼(2026-10-31 立):器物 scripts/lesson-draft.mjs 早已造好却零调度器 ⇒ 只能人工敲,
    // "每次改动/事故后提炼教训"结构上永不发生。本腿 5 分钟节流产出候选稿到 gitignored 目录;
    // 写回 AGENTS.md / memory 仍留人工(那边是 rule-doc + 体积门,自动写即绕护栏)。
    if (!CHECK_ONLY) await sweepLessonDraft()
    // 经验归档(2026-11-01 立):提炼出的候选稿必须有人收,否则"经验自动提炼"只是往临时目录堆文件。
    if (!CHECK_ONLY) await sweepLessonApply()
    // 暴露凭据主动轮换(2026-10-30 立):空转那一档器物自己短路(不连库、不打上游),
    // 所以本腿每 30 分钟派得起;有未结清靶时才真动(§5e-1 换成功静默、失败/未判定才到人)。
    if (!CHECK_ONLY) sweepExposedCredentialRotation()
    if (!CHECK_ONLY) await sweepLocalDevDbRotation()
    // 永久保活腿(2026-11-01 立):号池巡检只活在 api 的 BullMQ worker 里,而本机 api 是 tsx
    // dev 进程(sc 里没有 api 服务)⇒ 进程一停,登记成永久保活的那枚 Trae 号没人续票。
    // 机主已不能靠验证码重登,"没人续"对它是终结不是降级。挂在本族同格(健康轮次早退之前
    // + !CHECK_ONLY),6 小时节流;判机器状态 ⇒ 绝不进提交链(§12e)。
    if (!CHECK_ONLY) sweepKeepAliveForever()
    // 号池隔离性体检(2026-11-01 立):永久保活档交付时登记的三处「号与号互相牵连」盲区,
    // 扩成六维机读结论(D1 设备簇 / D2 共用 rt / D3 同 uid 双行 / D4 rt 终点证据 / D5 出口亲和 /
    // D6 死副本),周期量、倒退才到人邮箱。判机器状态 ⇒ 绝不进提交链(§12e)。
    if (!CHECK_ONLY) sweepPoolIsolation()
    markRoundStage('main:post-sweeps')
    if (roundShardYield('main:post-sweeps')) return 0
    // 悬空 commit 自动保活(2026-10-30 立):守门 30a 的「30 天窗」维是 blocking,而此前**没有任何
    // 自动腿**在悬空出现的当下给它打 lost-commit/<name> tag —— 手工打 10 枚修绿、几十分钟后再冒 2 枚,
    // 于是这台机器周期性重新制造「人人 --no-verify」那一型(§12e)。判据零复算:吃 30a 自己的
    // --list-unbacked 机读清单;只加不减、超窗只报数、取不到落未判定、空转零写零推(§29 GC 归人工)。
    // 挂在这一族同格(健康轮次早退之前 + !CHECK_ONLY)与本文件既有的清扫器一致 —— 挂在后面的长任务
    // 串里等于永不执行(该教训在上一层注释里已写过两次)。
    if (!roundSegmentsDone.has('main:post-heals')) {
      if (!CHECK_ONLY) await sweepDanglingCommitAutotag()
      // 盘根封口同理:重启会清掉 junction,而第三方重建真目录只需要一次启动。
      if (!CHECK_ONLY) healRootSeal()
      // §26 家目录改道同理:改道树被清掉后工具会立刻在 C 盘重建实体目录,而门 96 是 blocking
      // ⇒ 不自动补回就等于逼每一次提交绕过全部守门。
      if (!CHECK_ONLY) healHomeJunctions()
    }
    markRoundStage('main:post-heals')
    if (roundShardYield('main:post-heals')) return 0
    // 合并吞并对账:别人机器上造好推来的合并跑不到提交链那道门(commit-tree 旁路不跑钩子),
    // 由本层按增量台账判到一次(只判不修)。
    // 2026-11-07 收口(A8 四条恒 rotting 的真因):本机实际执行体是计划任务单轮(vbs 起
    // `node git-guardian.mjs`,无 --daemon),而下面这四条此前把 legThrottle 只挂在 tick 面 ⇒
    // ① 节流戳一枚不写,A8/check-sweeper-liveness 恒判"腿死了";② 单轮每 2 分钟把带 240s 派生
    // 的重活重跑一遍(实测 13:03「合并吞并对账未判定(派生超时/被杀 ETIMEDOUT SIGTERM)」即此)。
    // 修法 = 两承载面共用同一 tick 文件(与其余各层同一挂点语义),双执行体并存也只有先到者真跑;
    // 间隔一律与 tick 面逐字一致,不另存一份(SILENCE 判据按登记表 nominalIntervalMs 现算)。
    const MERGE_LOSS_TICK = join(dirname(LOG), 'merge-addition-loss-dispatch-last.json')
    const RECOVERY_SOURCE_TICK = join(dirname(LOG), 'recovery-source-dispatch-last.json')
    const RUN_LOG_ROTATE_TICK = join(dirname(LOG), 'run-log-rotate-dispatch-last.json')
    const BASELINE_FRESHNESS_TICK = join(dirname(LOG), 'baseline-freshness-dispatch-last.json')
    if (!CHECK_ONLY && legThrottle(MERGE_LOSS_TICK, 30 * 60 * 1000, Date.now(), log))
      beatRoundLock()
    auditMergeAdditionLoss()
    // 主机时区漂移问责:必须与上面同格(健康轮次早退之前 + !CHECK_ONLY)—— 挂进 CHECK_ONLY 路径
    // 等于永不执行,本文件已踩过两次(工作区自愈层、根封口层)。
    beatRoundLock()
    if (!CHECK_ONLY) auditHostTimezone()
    // git filter 残留巡检(2026-10-31 立):任一作用域存在 filter 键 ⇒ Qoder CN 把工作树快照标成
    // "不可信"、会话里看不到真实 git status。同一挂点语义 —— 健康轮次早退之前 + !CHECK_ONLY 零副作用。
    beatRoundLock()
    if (!CHECK_ONLY) auditGitFilterResidue()
    // 盘根卫生巡检(G 盘清理收口 2026-09-30):同一挂点语义 —— 健康轮次早退之前 + !CHECK_ONLY。
    beatRoundLock()
    if (!CHECK_ONLY) auditDiskRootHygiene()
    // 开工前基线新鲜度:只报数的一层(③轴绝不进提交链,故这里既不判红也不喊人)。
    if (!CHECK_ONLY && legThrottle(BASELINE_FRESHNESS_TICK, 60 * 60 * 1000, Date.now(), log))
      beatRoundLock()
    reportBaselineFreshness()
    // §5b 的"唯一空白层":恢复源刷新原本挂在计划任务上,而那个任务已实测消失 ⇒ 并入 tick。
    if (!CHECK_ONLY && legThrottle(RECOVERY_SOURCE_TICK, 30 * 60 * 1000, Date.now(), log))
      beatRoundLock()
    refreshRecoverySource()
    // 运行日志保留期回收(遵循统一工程规范):同一挂点语义 —— 挂进 CHECK_ONLY 分支等于永不执行。
    if (!CHECK_ONLY && legThrottle(RUN_LOG_ROTATE_TICK, 30 * 60 * 1000, Date.now(), log))
      beatRoundLock()
    rotateRunLogs()
    // 会话全文落盘(第 4 格·观测腿)过期回收:同一挂点语义 —— 挂进 CHECK_ONLY 分支等于永不执行。
    // 判据(天数 + 条数双闸,最新一份豁免)全在 lib/session-transcript.mjs。
    beatRoundLock()
    if (!CHECK_ONLY) gcSessionTranscripts()
    // 受管 .env 的"键值被悄悄清空"巡检 + 到人(G-223 第三格):判机器状态,所以绝不进提交链;
    // 挂点与 heal*/refreshRecoverySource 同一分支 —— 挂进 CHECK_ONLY 早退路径等于永不执行。
    beatRoundLock()
    if (!CHECK_ONLY) auditEnvDrift()
    // 家宽公网出口 IPv4 ↔ EdgeOne 源站期望巡检(2026-10-21 立):同一挂点语义 —— 判机器状态、
    // 绝不进提交链(§12e);EdgeOne 直填的源站地址一变即全公网 5xx,这一格是本仓唯一的眼睛。
    beatRoundLock()
    if (!CHECK_ONLY) auditEgressIpDrift()
    // 生产签出外来工作巡检(2026-10-21 立):生产 checkout(独立签出,nssm 现读实跑路径)里的
    // 工作区 blob 不在任何提交链/CI 取材面上,一次 checkout/reset 就静默蒸发。同一挂点语义 ——
    // 判机器状态绝不进提交链(§12e);挂进 CHECK_ONLY 早退分支等于永不执行。
    beatRoundLock()
    if (!CHECK_ONLY) auditProdForeignWork()
    // 收敛器收尾对齐停摆喊人(票 O74):收敛器一次性进程只写状态,派发点在此(与
    // heal*/watchWatchdog 同一真正会执行的分支;挂进 CHECK_ONLY 早退分支等于永不执行)。
    beatRoundLock()
    if (!CHECK_ONLY) checkConvergeAlignStall()
    // 元运维巡检(尺子 = scripts/check-ops-patrol.mjs):判"没发生"的那一族。它按设计不能进提交链
    // (判机器状态 ⇒ 恒红 ⇒ 每台每次 --no-verify),而本行就是它唯一的调度器。
    if (!CHECK_ONLY) await auditOpsPatrol()
    // lint-staged stdio 三针盯针:与上一行同挂点语义(判机器状态 ⇒ 不进提交链,§12e),45 分钟节流。
    beatRoundLock()
    if (!CHECK_ONLY) auditLintStagedPins()
    // 反馈闭环断点(2026-10-28 立,尺子 = scripts/feedback-loop-status.mjs):闭环器件此前零自动
    // 调用者,链断了没人喊。30 分钟节流;超 48 小时处置窗口仍卡同一段才喊,窗口内只写日志。
    // 判机器状态 ⇒ 不进提交链(§12e);挂进 CHECK_ONLY 早退分支等于永不执行。
    beatRoundLock()
    if (!CHECK_ONLY) auditFeedbackLoopClosure()
    // 检查点:这里是 2026-11-06 那轮的**最后推进点**(22:29:39Z 之后 2h24m 零日志)。
    // 单列一格,下一轮再静默死就能直接判"死在反馈闭环之后、巡检心跳之前"。
    markRoundStage('main:post-feedback-loop')
    if (roundShardYield('main:post-feedback-loop')) return 0
    // 巡检**自己**也要有人看(2026-10-17 立):上面那行派发它,而它一旦停摆,账面没有任何一格会红
    // —— 它判的是"别的任务没在跑", "它自己没在跑"没有任何判据。挂点与上面各层同格(健康轮次
    // 早退之前 + !CHECK_ONLY),读它每轮落的 ops-patrol-last.json,超 3 期未更新即就地起跳一轮。
    if (!CHECK_ONLY) watchPatrolHeartbeat()
    // 不响应服务的自愈(三层方案第三层,台账 G-978121):nssm 包装的服务 SCM 看不死,
    // 这一层是"进程在但端口不应答 / 子进程起不来"唯一的动作器。节流与发信见函数头注。
    if (!CHECK_ONLY) healUnresponsiveServices()
    // daemon 档存活兜底(2026-10-29 立):跑在**计划任务/手工单轮**这一侧 —— 只有执行体外的
    // 腿才拉得动服务自己(daemon 里调 = 自杀,函数内有挡板)。daemon 的 exit 0 不触发 SCM
    // 恢复动作,此前停了无人管;它无监听面故不探端口,判据全走 SCM 现值。
    if (!CHECK_ONLY) ensureGuardDaemonAlive()
    // 公网路径与换流窗口的常驻探测(票 G-301):两条序列互不顶账,节流 30 分钟,
    // 判"未判定"只写日志不喊人;它不改本守护退出码 —— 探测失败不等于 .git 失败。
    if (!CHECK_ONLY) auditPublicPathProbe()
    if (!CHECK_ONLY) auditTunnelLegHealth()
    // 短信通道健康(2026-10-27 立,尺子 = scripts/check-sms-channel-health.mjs):判机器状态 ⇒
    // 不进提交链(§12e)。立因 = 当天阿里云欠费停机一整天、用户拿不到登录验证码,而全仓零门喊过。
    if (!CHECK_ONLY) auditSmsChannelHealth()
    // 自开发发起腿健康(2026-11-01 立,尺子 = scripts/check-autonomy-leg-health.mjs):
    // 立因 = auto-evolve 这条腿在本机断了 6 天(48 轮仅 1 成功),期间零判据在跑 —— 失败被记成
    // "票失败"并封票,真因(执行体路径钉死别机盘符)一行也没被点名。判机器状态 ⇒ 不进提交链(§12e)。
    if (!CHECK_ONLY) sweepAutonomyLegHealth()
    markRoundStage('main:post-self-audit')
    if (roundShardYield('main:post-self-audit')) return 0
    // git status 余量(2026-11-04 立,尺子 = scripts/check-git-probe-headroom.mjs):
    // 立因 = Qoder 以 5000ms 硬超时探测 git 状态,本机被采集面顶到 5.1~6.5s ⇒ 12 次 timeout,
    // 之后清理失败令整个工作区 git 读恒返 durationMs=0(用户读作"git 状态总是获取不到")。
    // 判机器状态 ⇒ 不进提交链(§12e);报警线 3500ms 与病害读数都标在尺子头注。
    if (!CHECK_ONLY) sweepGitProbeHeadroom()
    // 服务清单快照 ↔ 注册表现读(2026-11-03 立,尺子 = scripts/check-service-inventory.mjs):
    // 立因 = 该闸门此前零自动派发点,快照烂在另一台机读数(host=lichunchuan/G:)无人发现。
    // 判机器状态 ⇒ 不进提交链(§12e);只有 drift 才发信,unjudged/取数失败只写日志。
    if (!CHECK_ONLY) auditServiceInventory()
    // drizzle 迁移链「文件 ↔ journal」双向对账(2026-11-04 立,尺子 = scripts/check-drizzle-journal-sync.mjs):
    // 立因 = 现读 journal 364 条而 .sql 366 枚,两孤儿不进 migrate() ⇒ 按链建库缺表无人知。
    // 判据面在盘面 + 存量未归零 ⇒ 刻意不进提交链(§12e),本轮 warn-only 不发信;本行与 tick 链同挂。
    if (!CHECK_ONLY) auditDrizzleJournalSync()
    // Qoder 会话回灌计划任务存续(2026-10-31 立,尺子 = scripts/check-qoder-session-sync-task.mjs):
    // 立因 = 回灌腿以交互用户身份跑(DPAPI 只能由登录用户解),它的失效形态全是安静 —— 任务被删/
    // 禁用/改成 S4U/停摆都不会让池里那枚号立刻变红。判机器状态 ⇒ 不进提交链(§12e),本行是唯一调度器。
    if (!CHECK_ONLY) auditQoderSessionSyncTask()
    // WorkBuddy 回灌腿同族(令牌密钥只在主进程 inspector ⇒ 服务身份同样取不到),共用同一把尺子。
    if (!CHECK_ONLY) auditWorkbuddySessionSyncTask()
    // 资产路径可达性 + 证书到期(2026-10-28 立,尺子 = scripts/check-asset-path-health.mjs):立因 =
    // 生产 .env 四条支付宝证书路径写在已不存在的 F: 盘上,SDK 静默读不到证书,全仓零门喊过。6h 节流。
    if (!CHECK_ONLY) auditAssetPathHealth()
    // 源站回源鉴权存续(2026-10-30 立):守卫已实录拦下外部探测,但"被降档"这件事此前无人看。
    // 判机器状态 ⇒ 不进提交链(§12e);只挂单轮路径与上一行同格(计划任务档每 2 分钟冷启,6h 节流)。
    if (!CHECK_ONLY) auditOriginGuardLiveness()
    // AASA 公网健康(2026-10-29 立):这台尺子造出来时只接了手工入口 `pnpm check:aasa-health`,
    // 没人按时跑它 —— 而它守的是"AASA 两腿公网可达且与单源同构",属机主面之外唯一能自动守的半格。
    if (!CHECK_ONLY) auditAasaPublicHealth()
    // 生产依赖漏洞巡检(2026-10-29 立,尺子 = scripts/check-prod-dep-advisories.mjs,6h 节流):
    // 立因 = 守门 260 只在提交链/全量档判,而**上游发新 CVE 不会触发提交** —— 没有这个派发点,
    // 新 CVE 要等下一个人恰好提交且恰好跑全量档才会被发现,等于没守。
    // red 发信(critical)/ 临期发提醒(warning)/ 未判定只写日志不喊人(§0.3,网络抖动不是缺陷)。
    if (!CHECK_ONLY) auditProdDepAdvisories()
    // App 内更新卡「latest 行」对账(2026-10-30 接线,Y-14;尺子 = check-app-version-latest.mjs,6h 节流):
    // 立因 = 尺子造好当天五处权威点零命中,而它守的是「线上 app_versions 有没有 android 的 latest 行」——
    // 那一格红了用户侧是"更新卡没有可点的按钮",监控侧却是一条 200,提交链上结构上无人能看见。
    // 判公网与线上数据 ⇒ 不进提交链(§12e),唯一调度器就是这里;红项正文直接给登记器物那一步(OWNER-ONLY)。
    if (!CHECK_ONLY) auditAppVersionLatest()
    if (!CHECK_ONLY) sweepDesktopDiscoveryBudget()
    if (!CHECK_ONLY) sweepIosIpaRelay()
    if (!CHECK_ONLY) sweepAndroidApkRelay()
    if (!CHECK_ONLY) sweepGithubActionsQueueRelief()
    // 逐字回潮巡检(2026-10-29 立,尺子 = scripts/check-verbatim-resurrection.mjs,6h 节流):立因 =
    // 同日的嫁接枚 1fe3a2b42d 把 9 枚已声明删除的路径带回主线,而 168 要 ≥2 个父、旁路落地不跑钩子、
    // 238 只管文档面 —— 这型在提交链上结构上无人能看见,只能由常驻班次在"一切面"上判。
    if (!CHECK_ONLY) auditVerbatimResurrection()
    // 「完成即删」兜底清扫已提前到 healWorktreeTracked 之后(2026-10-22 调度加固,见该处注释):
    // 挂在这一长串探测之后实测整轮到不了,清扫心跳会长期停摆。
    // 超龄认领牌代摘(与上一层同节律):提交链上的门绝不代摘任何人的认领,所以死牌只能由这一层清。
    // 正在干活的席位会续租 ⇒ 天然落在射程外;裸标记由器物自己按 CL4 同批依据代摘。
    if (!CHECK_ONLY) sweepStaleClaimMarks()
    // 经验提炼(与上方清扫族同格:同 tick、同"读不到记未判定"口径):候选稿只落盘不写回,
    // 未判定档 1 小时冷却 —— 挂进 CHECK_ONLY 早退分支等于永不执行(本文件已踩过两次)。
    if (!CHECK_ONLY) await sweepLessonDraft()
    // 经验归档(2026-11-01 立):提炼出的候选稿必须有人收,否则"经验自动提炼"只是往临时目录堆文件。
    if (!CHECK_ONLY) await sweepLessonApply()
    // 清扫背离巡检(2026-10-23 立,机主令"要"):上面两把清扫器的节流台账都在动、摘除留痕
    // 却静默 > 2h 且 HEAD 面还有本轮真会动手的可清存量 ⇒ 器物在仓、派发点在、就是干不成活
    // (10-22 护栏③整批让路 / 10-23 摘除不写留痕,两度实证)。只读探针,不改退出码、不喊人
    // (§12e);挂在两族 tick 刚刷新的这一轮之后,同轮即可验证健康。自带 30 分钟节流。
    if (!CHECK_ONLY) auditSweeperLiveness()
    // index 烂尾哨兵(2026-10-24 立,尺子 = scripts/check-index-unmerged-age.mjs):stash pop
    // 冲突/merge 中断逃逸会让 index 挂 unmerged 条目数小时(实测 12h)。同一挂点语义 ——
    // 判机器状态绝不进提交链(§12e);挂进 CHECK_ONLY 早退分支等于永不执行。15 分钟节流。
    if (!CHECK_ONLY) auditIndexUnmerged()
    if (!CHECK_ONLY) auditTunnelMetrics()
    // 部署停摆:判据写 45 分钟阈值,而凭据巡检那支班每 6 小时才量一趟(现读 09:37/15:37)⇒ 阈值与
    // 节律差两个数量级等于没有判据。本格按 15 分钟量,身份 = tip + 最近一次成功部署时刻。
    if (!CHECK_ONLY) auditDeployStall()
    // 不能进提交链,而"手动问责"等于只有人在跑 —— 本行是它唯一的调度器。挂进 CHECK_ONLY 分支等于永不执行。
    if (!CHECK_ONLY) auditOrphanDeletionRefs()
    // 迁移账本「中间缺口」:drizzle 只按 when>max 应用,晚到的旧 when 会被永久跳过且 migrate exit 0
    // (实测 chat_collab 生产缺建表、部署只报档位)。尺子 = check-db-migration-gaps.mjs;30min 节流。
    if (!CHECK_ONLY) auditMigrationGaps()
    // 资源目录同步停更哨兵(尺子 = check-registry-sync-health.mjs;判定住 lib/registry-sync-audit)。
    // 30min 节流;psql/DSN 取不到 = 未判定不喊人(§12e:与提交内容无关的恒响只会废掉通道)。
    if (!CHECK_ONLY) auditRegistrySyncHealth()
    // TEMP 夹具清扫器同理:判据/保护面/镜像测试全在,唯独没人调度 ⇒ 本项目命名的残留过完账龄就永久留着。
    // 节流 24h、失败只写 ⚠️ 不改本守护退出码(它是动作层不是判据),挂点语义与上面各层同格。
    if (!CHECK_ONLY) await scrubTempFixtures()
    // 陈旧 linked worktree 自动回收(2026-10-30,机主"彻底根治/杜绝"):判据/安全闸在
    // scripts/agent-worktree.mjs --reap(六条全过才移除),本格只负责 24h 节流地派生它。
    if (!CHECK_ONLY) reapWorktrees()
    // 回收站到期清理(2026-11-05 立,goal-b49 W7 未竟 1):端内 adapter 与到期判据早已齐了,
    // 但没有调度器 ⇒ 「回收站到期自动回收」结构上永远不发生(§0.9 造好没装车 = 没有)。
    // 本格 24h 节流地派生端内入口,只读它那一行结论行;仅「自动退休」那一档寄信(§5e-1),
    // 其余各档只落日志(判机器状态的面不占人通道,§12e)。刻意不挂 guardian-runner。
    if (!CHECK_ONLY) sweepTrashExpiry({ notify: notifyGuardRed })
    // G-24 事故归档回收器调度接线(2026-10-26,席位 goal-20261026-b14r3):以 dry-run 调
    // scripts/archive-gc.mjs 并把「保留/待删/未判定」读数写进本守护日志通道(留痕);
    // 开关面 scripts/data/archive-gc-arm.json 默认关,真 --apply 由机主核过读数后按下。同一挂点语义。
    if (!CHECK_ONLY) archiveGcDryRun()
    // G-50 DevEnv 搬迁静默窗口探测(2026-10-28):票面「探测器找静默窗口自动执行」的调度格。
    // 与上一层同挂点语义(健康轮次 + !CHECK_ONLY);默认只 probe,真搬由
    // scripts/data/devenv-migrate-arm.json 显式开档(入库默认关)。30 分钟节流。
    if (!CHECK_ONLY) devenvMigratePatrol({ logger: log })
    // 活 TEMP 落点回潮哨兵(尺子 = check-temp-landing.mjs)。那份尺子的文件头早就写着"唯一调度器
    // = 本文件的 auditTempLanding()",而那个函数**从来不存在** —— 判据齐全却无人在调度,
    // 失效形态是安静。与 scrubTempFixtures 同格(健康轮次早退之前 + !CHECK_ONLY),节流 24h。
    if (!CHECK_ONLY) auditTempLanding()
    // 看门人也要有人看:凭据/停摆巡检靠 schtasks 每 6 小时自跑,任务被删/被停/node 路径
    // 看门人也要有人看:凭据/停摆巡检靠 schtasks 每 6 小时自跑,任务被删/被停/node 路径
    // 失效时它**自己不会喊**(故障形态是"安静",正是今天两天冻结的同类)。本守护每 2 分钟
    // 一趟且自身分层自愈,由它盯心跳最省。--check 仍零副作用。
    if (!CHECK_ONLY) watchWatchdog()
    // AI 自进化调度层(第 0 期 / 第 1 期 / 第 3 期②③,2026-10-26 接线):四层器物此前零派发点,
    // 属 §0.9「造好没装车 = 没有」。全部自带节流,判机器状态/产出台账 ⇒ 不进提交链(§12e)。
    // 顺序:先感知(分诊/腐烂/依赖)→ 再派发,同轮登记的票下一轮即可被自进化取到。
    // 检查点:派发簇在链尾。A8 长期 dark 的 7 枚腿全在这一簇里 ⇒ 本格到位即"轮次确实走到了链尾"。
    markRoundStage('main:pre-dispatch')
    if (roundShardYield('main:pre-dispatch')) return 0
    // 2026-11-07(二次补):本段到 pre-round-close 之间是 42 条腿,原先**一条心跳点都没有** ——
    // 段界只有 pre-dispatch / post-rn-shell / pre-round-close 三个,任何一条腿跨过 180s 阈值,
    // A11 就只能读到「停在 main:post-rn-shell,308s 未续」,把"这一大段腿在正常跑"判成"事件循环死了"。
    // 判据阈值一个字未改:每条腿前补一次 `beatRoundLock()`(无 activeRoundLock 时自 no-op,
    // 写一次锁文件 mtime ≈ 0.1ms),于是"心跳停了"此后只在**单条腿 > 180s** 时出现 —— 那才是它本来的含义。
    beatRoundLock()
    if (!CHECK_ONLY) dispatchGateRot()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchRelayCapacity()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchAutoTriage()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchDeployOutcomeIntake()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchDeployFeedback()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchE2eAutofill()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchDepAdvisoryRadar()
    beatRoundLock()
    if (!CHECK_ONLY) dispatchAutoEvolve()
    beatRoundLock()
    if (!CHECK_ONLY) auditImmutableGuardNewCommits()
    beatRoundLock()
    if (!CHECK_ONLY) auditLandedReverts()
    // 合并提交丢弃我方改动(2026-12-12 接线):与上一腿按提交形态分工,它判普通提交、本腿判合并
    beatRoundLock()
    if (!CHECK_ONLY) auditMergeDrop()
    // 根护栏清单自洽性(2026-10-31 立;与 daemon tick 同一挂点语义,共用
    // .ihui-agent/state/root-guard-manifest-audit-last.json 节流戳 ⇒ 双执行体并存只先到那个真跑)
    beatRoundLock()
    if (!CHECK_ONLY) auditRootGuardManifestSync()
    beatRoundLock()
    if (!CHECK_ONLY) sweepDownloadsLiveHealth()
    beatRoundLock()
    if (!CHECK_ONLY) auditCrossEndParityDrift()
    // 跨端样式欠债台账(2026-11-06 接线):只读尺 scripts/cross-end-ui-parity-debt.mjs 此前全仓
    // 零调度点 = §0.9「造好没装车 = 没有」。与上面 drift 腿同一挂点语义、各自节流戳 ⇒
    // 双执行体并存只有先到那个真跑;判机器状态 ⇒ 绝不进提交链(§12e)。
    beatRoundLock()
    if (!CHECK_ONLY) auditCrossEndDebtLedger()
    // 格式对账尺巡检轮(2026-11-04 立):十面漂移此前零派发,只挂 main() 会在 daemon 独占
    // 轮级锁后永久不跑(与上面同一判据)⇒ 两处执行体同挂,共用一枚节流戳,先到者真跑。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepFormatParity()
    beatRoundLock()
    if (!CHECK_ONLY) auditWebRnParity()
    beatRoundLock()
    if (!CHECK_ONLY) auditPushChannel()
    beatRoundLock()
    if (!CHECK_ONLY) healCrossEndMirror()
    beatRoundLock()
    if (!CHECK_ONLY) convergeCrossEndPortalVerdicts()
    beatRoundLock()
    if (!CHECK_ONLY) autoRegisterRnTokenPairs()
    // 链条按依赖序派:先补 RN 薄壳,再落小程序页 —— 下游三腿判据要问的就是"RN 腿在不在"。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepRnHostShells()
    beatRoundLock()
    if (!CHECK_ONLY) sweepCrossEndShellPages()
    // 契约件按 HEAD 面重算 ⇒ 必须排在造页腿之后(本轮刚落地的页,下一轮就有契约)。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepRnShellTypes()
    markRoundStage('main:post-rn-shell')
    if (roundShardYield('main:post-rn-shell')) return 0
    // 三端非色档落档自愈:源头(web)先补,再 RN,再小程序 —— 只写工作树,落库交给 auto-commit-quiet。
    beatRoundLock()
    if (!CHECK_ONLY) sweepWebStyleTiers()
    // RN 非色档落档自愈:只补工作树(与上面几腿同族),落库交给 auto-commit-quiet。
    beatRoundLock()
    if (!CHECK_ONLY) sweepRnStyleTiers()
    // 小程序那一侧同一条腿:三端里只要有一端停在"没人调度",同源门就每天新长一笔分叉。
    beatRoundLock()
    if (!CHECK_ONLY) sweepMiniappStyleTiers()
    beatRoundLock()
    if (!CHECK_ONLY) await sweepHandMirrorUpgrades()
    // 源头先补(TS 档表→tokens.css 受管块),再把本轮七条腿的写盘产出按落点账本收编入库 ——
    // 这两行是整条跨端链的**最后一节**;此前它们不存在,所以七条腿写得动盘却永远落不了库。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepCssTokensSourceLeg()
    // 两件"早就存在、但写档从未被放行"的存量落档器(小程序↔RN 映射块 / RN 硬编码色),
    // 归属闸与落点账本都已就位 ⇒ 这里才是它们第一次真正上链。落库腿排在最后收。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepUiMirrorLeg()
    beatRoundLock()
    if (!CHECK_ONLY) await sweepRnColorLiteralLeg()
    // 门 251 的修法出口此前全仓零调度点 ⇒ 挂在这里:图标全集/路由映射一漂,提交链那道 blocking 就等人手敲。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepRnCompatLeg()
    // 跨端驾驶舱连日复发的那道红(mirror-pack-namespace-missing)此前只有尺、没有器物 ⇒ 每次等人手抄五语言 JSON。
    // 本腿把它变成机械动作:基准侧已有的译文逐字搬,取不到则点名不代拟;排在建包腿(healI18nBundleLeg)之前,
    // 搬完的词下一轮就进小程序离线包。
    beatRoundLock()
    if (!CHECK_ONLY) await sweepMiniappMessageKeysLeg()
    beatRoundLock()
    if (!CHECK_ONLY) await sweepCrossEndLandingLeg()
    // 汇总面排在各腿之后:驾驶舱会把整条链再跑一趟,先让各腿把该补的补完,这一趟读到的才是本轮终态。
    beatRoundLock()
    if (!CHECK_ONLY) sweepParityCockpit()
    // 只读对账尺:不进提交链,靠这一腿被自动跑起来(§0.9 造好没装车 = 没有)。
    beatRoundLock()
    if (!CHECK_ONLY) auditI18nCrossEndWording()
    beatRoundLock()
    if (!CHECK_ONLY) await healI18nBundleLeg()
    beatRoundLock()
    if (!CHECK_ONLY) auditPushDivergenceLeg()
    beatRoundLock()
    if (!CHECK_ONLY) await healMirrorPurgeLeg()
    beatRoundLock()
    if (!CHECK_ONLY) await healStyleTokensLeg()
    beatRoundLock()
    if (!CHECK_ONLY) await healStaleDistLeg()
    beatRoundLock()
    if (!CHECK_ONLY) await healStaleMiniappDist()
    beatRoundLock()
    if (!CHECK_ONLY) await healUiRoutesLeg()
    // 幂等确保自身是 S4U(已是则内部秒退,不重建任务、不产生抖动)
    markRoundStage('main:pre-round-close')
    if (roundShardYield('main:pre-round-close')) return 0
    if (!CHECK_ONLY) ensureS4u()
    // 轮末自陈述版本(2026-11-04 立):让「代码比进程新」自己喊出来。--check 已由函数内部跳过。
    if (!CHECK_ONLY) auditGuardianCodeFreshness()
    // 完成格:与上面的收口检查点分开写 —— 两者之间只隔 ensureS4u + 自陈述版本,
    // 停在 pre-round-close 就说明"走到了轮末但收尾那两步挂了",停在 round-done 才是真跑完一整轮。
    markRoundStage('main:round-done')
    if (CHECK_ONLY)
      console.log('✅ .git 健康(pointer + gitdir + git 可用 + 工作树可用 + 嵌套 ref 完整)')
    return 0
  }

  // RP-75 ①(2026-11-11):非 --check 的不健康轮已在上面处置完毕(先自愈、重取 status() 再判门:
  // 自愈成功 ⇒ 按自愈后快照继续整段巡检;失败 ⇒ 记「自愈失败」+ 自陈述版本后 return 1)。
  // 走到这里只剩一种可能:--check 且面异常(自愈段未进入)。
  if (!coreOk) log(anomalyLine(before))
  if (CHECK_ONLY) {
    console.log(
      coreOk
        ? before.refsReason === 'unbootstrapped'
          ? `❌ 嵌套 ref 清单未 bootstrap(未修复,--check 模式):盘上 ${before.refsNestedVisible || 0} 个 depth>=2 引用无人看守 —— 跑 node scripts/git-refs-heal.mjs 离线补齐`
          : before.refsReason === 'undetermined'
            ? '❌ 嵌套 ref 清单取不到(未判定,--check 模式不得记为通过)'
            : before.refsReason === 'face-unreadable'
              ? '❌ 嵌套 ref 面取不到(for-each-ref 未产出 ⇒ 未判定;本轮不报"缺失 N 个",也不按清单重建)'
              : `❌ 嵌套 ref 异常(未修复,--check 模式):${(before.refsMissing || []).length} 个缺失`
        : '❌ .git 异常(未修复,--check 模式)',
    )
    return 1
  }

  return 1 // 不可达:非 check 的不健康路径已在自愈段返回(保留兜底出口,失效方向与旧面一致)
}

/** 常驻守护模式:需自备托管(nssm/服务/计划任务);本机实际用的是 `--install` 注册的计划任务(每 2 分钟),此模式未启用 */
function startDaemon(bootGuard = null) {
  const intervalMs = Number(process.env.GIT_GUARDIAN_INTERVAL_MS || 10000)
  // 启动闸。调用点与函数入口各拿一次不是重复:任何未来新增调用点都不能绕过这一行。
  // 拿不到 ⇒ 不启动任何轮次,30s 后重试;绝不带着"可能双跑"的假设开跑。daemon 此前
  // 从不调用 acquireSingleInstance,正是双跑的根。
  let boot =
    bootGuard ?? acquireGuardianLock({ role: 'git-guardian:daemon', staleMs: roundStaleMs() })
  if (!boot.ok) {
    if (
      legThrottle(join(dirname(LOG), 'guardian-overlap-last.json'), 30 * 60 * 1000, Date.now(), log)
    )
      log(
        `🛑 守护启动被拒(${boot.kind}${boot.pid ? ` pid=${boot.pid}` : ''})⇒ 本轮不启动,30s 后重试${boot.why ? ` ｜ ${boot.why}` : ''}`,
      )
    setTimeout(() => startDaemon(), 30_000)
    return
  }
  // daemon 从启动起一直持有轮级锁:30s 定时续约,长步骤完成点另有 beatRoundLock()。
  bindRoundLock(boot)
  // 第 82 项(2026-11-21):daemon 也必须写存活 pid 文件。此前只有一次性 main() 的
  // acquireSingleInstance 会写(退出即删),而 daemon 常驻则一次都不写 ⇒ 独立哨兵
  // check-guardian-leg-health 读不到 pid 就报 `state=down / daemon pid=∅ alive=false`,
  // 哪怕进程好好在跑(现读实测:pid 42092 在跑、三腿 tick 18min 新鲜,哨兵仍报 down)。
  // 失效方向只能是"多给一条判活旁证",不能是"把活着的判死"。
  try {
    mkdirSync(dirname(GUARDIAN_PID_FILE), { recursive: true })
    writeFileSync(
      GUARDIAN_PID_FILE,
      `pid=${process.pid} at=${new Date().toISOString()} role=daemon`,
      'utf8',
    )
    process.on('exit', () => {
      try {
        if (
          Number(String(readFileSync(GUARDIAN_PID_FILE, 'utf8')).match(/pid=(\d+)/)?.[1]) ===
          process.pid
        )
          unlinkSync(GUARDIAN_PID_FILE)
      } catch {
        /* 退不掉就留着:哨兵按 pid 存活 + tick 双证判活 */
      }
    })
  } catch (e) {
    log(`⚠️ daemon pid 文件写不了(${String(e?.message ?? e).slice(0, 90)})⇒ 哨兵将退回按 tick 判活`)
  }
  startHeartbeatGuardianLock(boot, {
    intervalMs: Number(process.env.IHUI_GUARDIAN_HEARTBEAT_MS || 30_000),
    onLost: (r) => log(`⚠️ daemon 轮级锁心跳丢失(${r.why || '未知'})⇒ 下轮 tick 重新 acquire`),
  })
  syncGitMeta()
  const bin = GIT_BIN
  log(`守护模式启动(间隔 ${intervalMs}ms) — 监控 ${POINTER} + ${GITDIR}`)
  log(`git=${bin || '(未找到!)'} ${GIT_VERSION || ''} safe.directory=* (每次调用显式传入)`)
  log(`嵌套 ref 存续守护: 清单 ${REFS_MANIFEST}(缺失即离线重建 + packed-refs 固化)`)
  // 2026-11-07 起是 async:元运维巡检腿改成 spawn + Promise(见 auditOpsPatrol 的长注),
  // 不 await 就等于把那腿的结论与判红全部丢进虚空。await 之后 tick 的异常传播路径
  // 由 uncaughtException 变为 unhandledRejection —— 两条都已被入口处的 crashExit 收口,语义不变。
  const tick = async () => {
    // 锁覆盖整轮 tick:daemon 从启动起一直持有轮级锁,所有副作用都在锁内。
    // 每轮先续心跳;续不上(文件被挪走 / 易主)⇒ 先 release 清掉本进程 held 表里的旧条目,
    // 否则 acquire 会把"文件已不在"误判成可重入;重新取得失败则本轮不执行任何副作用。
    const hb = heartbeatGuardianLock(boot)
    if (!hb.ok) {
      releaseGuardianLock(boot)
      const re = acquireGuardianLock({ role: 'git-guardian:daemon', staleMs: roundStaleMs() })
      if (!re.ok) {
        if (
          legThrottle(
            join(dirname(LOG), 'guardian-overlap-last.json'),
            30 * 60 * 1000,
            Date.now(),
            log,
          )
        )
          log(`🛑 轮级锁已失去(${hb.why})⇒ 本轮不执行任何副作用;下轮重试`)
        setTimeout(tick, intervalMs)
        return
      }
      boot = re
      bindRoundLock(boot)
      startHeartbeatGuardianLock(boot, {
        intervalMs: Number(process.env.IHUI_GUARDIAN_HEARTBEAT_MS || 30_000),
        onLost: (r) => log(`⚠️ daemon 轮级锁心跳丢失(${r.why || '未知'})⇒ 下轮 tick 重新 acquire`),
      })
    }
    // 暂停标记优先于一切副作用(P0-1 封口票)。daemon 的 setTimeout 链不重读本文件(见 :272 长注),
    // 但这一查每轮都读磁盘 ⇒ 删标记即恢复,无需重启服务。日志 30 分钟最多一条(与 overlap 闸同款节流)。
    {
      const pause = guardianPauseState(WORKTREE)
      if (pause.paused) {
        if (
          legThrottle(
            join(dirname(LOG), 'guardian-pause-last.json'),
            30 * 60 * 1000,
            Date.now(),
            log,
          )
        )
          log(
            `🛑 守护暂停标记存在 ⇒ 本轮零副作用(${pause.why}) — 删除 ${GUARDIAN_PAUSE_FILE} 即恢复,无需重启服务`,
          )
        setTimeout(tick, intervalMs)
        return
      }
    }
    // 提交窗口期静默(2026-10-22,与 main() 同一判据 inCommitWindow):
    // daemon 常驻时同样要在提交链跑的时候让路,否则它每轮派生的 git 派生会与提交抢锁。
    if (inCommitWindow()) {
      log('daemon:提交窗口期 ⇒ 本轮巡检静默')
      setTimeout(tick, intervalMs)
      return
    }
    // 2026-11-07(与 main 腿簇入口同点位):心跳点必须**两侧都在**。
    // A9 载体齐平按"区"比调用集合,只给一次性 `main()` 加直呼点、常驻 tick 不跟,
    // `beatRoundLock` 就落进「只在 main 里」那一格(dark=1)——那是用漏改把两个承载体分叉,
    // 不是判据误报。语义上 daemon 的心跳本由 startHeartbeatGuardianLock 的 30s interval 负责,
    // 这里多一次是无害的"本轮活着"锚点;`beatRoundLock()` 在无 activeRoundLock 时自 no-op。
    beatRoundLock()
    try {
      const h = status()
      const coreOk = coreHealthy(h)
      if (!coreOk) {
        log(anomalyLine(h))
        remediate(h)
        const a = status()
        log(coreHealthy(a) && a.refsOk ? `✅ 自愈成功(HEAD=${a.head})` : '❌ 自愈失败,需人工介入')
      } else if (!h.refsOk) {
        // 核心健康但嵌套 ref 被宿主清理(实测高频) → 离线重建, 不打扰人
        log(
          h.refsReason === 'face-unreadable'
            ? '⚠️ 嵌套 ref 面取不到(for-each-ref 未产出)⇒ 本轮判「未判定」,不按清单重建(把读不到当被删了治会撒数千枚松散 ref)'
            : `⚠️ 检测到嵌套 ref 缺失 ${(h.refsMissing || []).length} 个: ${(h.refsMissing || []).join(', ')}`,
        )
        healRefs()
      } else {
        // 核心与 ref 都健康时,才轮到工作区存续性(宿主成批删工作区文件,实测高频)
        healWorktreeTracked()
        // 以及盘根封口(重启清掉 junction 后的 2 分钟内自动补回)
        healRootSeal()
        // 以及 §26 家目录改道(改道树被清后 2 分钟内自动补回;占用项 30 分钟冷却)
        healHomeJunctions()
        // 以及受管 .env 的"键值被悄悄清空"巡检(G-223 第三格;与 main() 单轮路径同一挂点语义,
        // notifyGuardRed 内部还有一层 CHECK_ONLY/去重保护,双执行体并存不会翻倍发信)
        auditEnvDrift()
        // 以及 EdgeOne 源站直填地址(家宽动态出口)漂移巡检(2026-10-21 立;与 main() 单轮路径
        // 同一挂点语义,notify 内部的 CHECK_ONLY/去重保护保证双执行体并存不翻倍发信)
        auditEgressIpDrift()
        // 以及生产签出外来工作巡检(2026-10-21 立;与 main() 单轮路径同一挂点语义,notify 内部的
        // CHECK_ONLY/去重保护保证双执行体并存不翻倍发信)
        auditProdForeignWork()
        // 收敛器收尾对齐停摆喊人(票 O74;与 main() 单轮路径同一挂点语义,notify 内部
        // 还有一层 CHECK_ONLY/去重保护,双执行体并存也不会翻倍发信)
        checkConvergeAlignStall()
        // 元运维巡检:与 main() 单轮路径同一挂点语义,共用 .ihui-agent/state/ops-patrol-tick.ts 节流戳
        // ⇒ 双执行体并存时只有先到那一个真跑,不会翻倍发信。
        await auditOpsPatrol()
        // P5 公网路径探测(票 G-301):此前只挂 main() 单轮路径,而本机常驻载体是 `--daemon`
        // ⇒ tick 戳停在 2026-11-01T18:54Z,元运维巡检连续 400+ 分钟判「P5·公网路径探测过旧」。
        // 与 main() 同一挂点语义,共用 .ihui-agent/state/public-path-probe-tick.ts 节流戳(30min)
        // ⇒ 双执行体并存时只有先到那一个真跑,不会翻倍探测、也不会翻倍发信。
        auditPublicPathProbe()
        // 隧道腿/短信通道/发起腿原先只挂 main() 单轮链:计划任务档禁用后 daemon 是唯一执行体 ⇒ 必须同挂此处;节流戳与 main() 共用,双执行体并存也只有先到那个真跑。
        auditTunnelLegHealth()
        auditSmsChannelHealth()
        sweepAutonomyLegHealth()
        // git status 余量:与 main() 单轮同一挂点语义、共用节流戳 ⇒ 双执行体并存只有先到那个
        // 真派生,不翻倍发信;计划任务档禁用后 daemon 是唯一执行体 ⇒ 必须同挂此处。
        sweepGitProbeHeadroom()
        // 服务清单快照 ↔ 注册表现读:与 main() 单轮路径同一挂点语义,共用节流戳
        // ⇒ 双执行体并存时只有先到那个真派生,不会翻倍发信。
        auditServiceInventory()
        // 迁移链「文件 ↔ journal」对账:同上一条的双挂点纪律(计划任务档禁用后 daemon 是唯一执行体),
        // 共用节流戳 ⇒ 不翻倍派生;warn-only,不发信。
        auditDrizzleJournalSync()
        // 根护栏清单自洽性:**必须挂 tick** —— startDaemon 是 setTimeout 链且不重读本文件,
        // 只挂 main() 一次性路径的话常驻守护永不判(与上面 feedback-loop 同一条教训)。
        auditRootGuardManifestSync()
        // 游标类巡检**必须同挂 tick**(2026-11-03 实测):`\IHUI-AI git-guardian` 计划任务档于
        // 11-03 00:28 被禁用后 main() 单轮链整条停摆 —— 现读 `immutable-guard-audit.json` 游标
        // 停在 2026-11-02T16:08Z、积压 596 枚未判,而"看守者本身还活着吗"那把尺子
        // `auditSweeperLiveness` 也住在同一条停摆链里(它本该是第一个喊出来的)。
        // 两枚都自带节流戳 ⇒ 与计划任务档并存时只有先到那一个真跑,不翻倍发信。
        // 【剩余射程,交后手·2026-11-03 现读】同一把尺子量到 main-only 的周期腿还有 61 面
        // (audit*/sweep*/heal*/report*,其中 57 面自带节流戳),`.ihui-agent/state/` 有 111 份
        // 节流戳冻结在 11-02T16:10Z 之前。刻意**不做**大爆炸迁移,两条理由都得记下:
        //   ① 轮级锁语义决定了"重开计划任务档"救不了它们——daemon 常驻持有 `git-guardian:daemon`
        //      整把锁,任务档那轮实测 `本轮未取得轮级锁 kind=held ⇒ 静默退出`(rc=0)。任务档留着
        //      的价值只有一个:daemon 死了它还能顶上(今天它被禁用的那 27h 就是这么静默的)。
        //   ② 61 面里多数派生子进程且带分钟级超时,全塞进 10s tick 会把一轮撑爆、还会把告警
        //      一次性放出来(§5e-1 可整改性)。正确的下一步是按"该面的读数谁在消费"分批搬,
        //      每搬一批都要像这两枚一样同批改 `scripts/tests/git-guardian-daemon-audit-fanout.test.mjs`
        //      的清单并带变异自证,而不是把人家的架构收口一次推平。
        auditImmutableGuardNewCommits()
        auditSweeperLiveness()
        // A 档 12 面同挂 tick(2026-11-03 晚,机主令"毫无遗漏"):计划任务档被禁用后 daemon 是
        // 唯一执行体,而实测**重开任务档也救不了它们** —— daemon 常驻持有 `git-guardian:daemon`
        // 整把轮级锁,任务那一轮现读 `上一轮巡检仍在跑(pid=…)⇒ 本轮静默退出`。于是这 12 面
        // 自 11-02T16:05Z 起零派发(节流戳冻结现读:deploy-stall-tick / index-unmerged-tick /
        // host-timezone / disk-root-hygiene / git-filter-residue 等全部停在 15:56Z 前后)。
        // 逐面核过才搬:全部自带节流戳、健康时只读一份 json、派生子进程 ≤120s,双执行体并存时
        // 只先到那一个真跑(与上面各枚同一挂点语义),发信一律走 notify 的身份去重(§5e-3)。
        watchPatrolHeartbeat()
        watchWatchdog()
        auditIndexUnmerged()
        auditDeployStall()
        auditPushDivergenceLeg()
        auditGitFilterResidue()
        auditHostTimezone()
        auditDiskRootHygiene()
        auditTempLanding()
        auditOrphanDeletionRefs()
        auditMigrationGaps()
        auditRegistrySyncHealth()
        // 第二批 11 面(同日续,2026-11-03 深夜):与上面同一判据(只挂 main() 的周期腿在 daemon
        // 独占轮级锁后就是永久不跑),这一批按"贵在最省"的次序挑 —— 全部 6h/30min/5min 自带节流、
        // 健康档只读一份 json 或一次 git 问话、子进程上限 ≤120s,且都不写工作树。
        // `sweepLessonDraft`/`healMirrorPurgeLeg`/`sweepHandMirrorUpgrades` 三枚会走具名落地通道,
        // 但各自带节流戳与"无活可派即零写零推"的收口(现读日志行「自进化派发:…零落地零推送」同型),
        // 因此并存不翻倍。B 档(≥5 分钟长腿 / 真换口令 / 重启服务)仍刻意留在此处之外,理由见上一批注释。
        auditAasaPublicHealth()
        auditAppVersionLatest()
        auditAssetPathHealth()
        auditOriginGuardLiveness()
        auditProdDepAdvisories()
        sweepDesktopDiscoveryBudget()
        auditQoderSessionSyncTask()
        auditWorkbuddySessionSyncTask()
        await sweepLessonDraft()
        await healMirrorPurgeLeg()
        await sweepHandMirrorUpgrades()
        // 格式对账尺(2026-11-04 立):只读一把尺 + 自带 30 分钟节流戳,不写工作树
        await sweepFormatParity()
        sweepDownloadsLiveHealth()
        auditLintStagedPins()
        // 反馈闭环六段巡检(2026-10-28 立;与 main() 单轮路径同一挂点语义,共用
        // .ihui-agent/state/feedback-loop-closure-tick.ts 节流戳 ⇒ 双执行体并存只有先到那一个真跑,
        // 不会翻倍发信)。为什么必须挂在 tick 而不是只挂 main():startDaemon 是内存常驻的
        // setTimeout 链,不重读本文件;只挂 main() 一次性路径的话,常驻守护**永远跑不到**这一格,
        // 闭环就退回"器件在、没人看"。挂上后本改动需重启守护进程才生效(常驻不重读)。
        auditFeedbackLoopClosure()
        // 同一挂点语义:与 main() 单轮路径共用 .ihui-agent/state/service-heal-tick.iso 节流戳
        // ⇒ 双执行体并存时只有先到那一个真跑,不会把同一台服务重启两遍。
        healUnresponsiveServices()
        // 会话全文落盘(第 4 格·观测腿)过期回收:幂等(同一批文件判据恒定,删过的下一轮 no-op),
        // 无需节流戳;与 main() 单轮路径同一挂点语义,判据在 lib/session-transcript.mjs。
        gcSessionTranscripts()
        // TEMP 夹具清扫:与 main() 单轮路径共用 .ihui-agent/state/temp-scrub-tick.iso 节流戳
        // ⇒ 双执行体并存时只有先到那一个真删,不会把同一批夹具删两遍(第二遍也只是"无候选",
        // 但日志会多一行噪声,更重要的是节流语义必须与其余各层一致)。
        await scrubTempFixtures()
        // 陈旧 worktree 自动回收:与 main() 单轮路径共用 .ihui-agent/state/worktree-reap-tick.iso
        // ⇒ 双执行体并存时只有先到那一个真派生,不会把同一批检出回收两遍。
        reapWorktrees()
        // 回收站到期清理:与 main() 单轮路径共用 .ihui-agent/state/trash-expiry-sweep-tick.json
        // 节流戳 ⇒ 双执行体并存时只有先到那一个真派生,不会把同一批到期件删两遍。
        sweepTrashExpiry({ notify: notifyGuardRed })
        // G-24 归档回收 dry-run 接线臂:与 main() 单轮路径同一挂点语义,共用
        // .ihui-agent/state/archive-gc-arm-tick.iso 节流戳 ⇒ 双执行体并存只有一边真派生。
        archiveGcDryRun()
        // G-50 DevEnv 搬迁探测:与 main() 单轮路径同一挂点语义,共用
        // .ihui-agent/state/devenv-migrate-arm-tick.iso 节流戳 ⇒ 双执行体只有一边真探。
        devenvMigratePatrol({ logger: log })
        // 隧道指标原先只挂 main() 单轮链(且挂在链尾):计划任务档禁用后 daemon 是唯一执行体 ⇒ 必须同挂此处,节流戳与 main() 共用,双执行体并存也只有先到那个真跑。
        auditTunnelMetrics()
        // AI 自进化调度层(第 0 期 / 第 1 期 / 第 3 期②③,2026-10-26 接线;2026-10-26 补装 daemon 腿):
        // 这四个派发现在只挂在 main() 那条**单轮**路径上,而本机实际载体是 nssm 服务跑 `--daemon`
        // ⇒ main() 从不执行,四层器物等于装了个没有车跑的车站(§0.9「造好没装车 = 没有」再犯一次)。
        // 节流戳与 main() 共用(同一 tick 文件),双执行体并存也只会有一边真跑;顺序先感知后派发,
        // 同轮登记的票下一轮即被自进化取到。仿 main() 同格:健康轮次内 + 提交窗口外(函数开头已让路)。
        dispatchGateRot()
        dispatchRelayCapacity()
        dispatchAutoTriage()
        dispatchDepAdvisoryRadar()
        dispatchAutoEvolve()
        // ---- 承载面补齐(2026-11-04;A9 `guardian-carrier-parity` 量出这批只挂在一次性 main 里)----
        // 常驻 daemon 从启动起一直持轮级锁(见本函数开头注释)⇒ main() 每趟起来都让路,
        // 只挂 main() 的腿等于"装了个没有车跑的车站"(§0.9;本文件里同一成因已被逐条修过多次,
        // 这一批是把剩下的整族收口,不再一格一格撞见)。
        // 下面每一条都自带节流戳(与 main() 共用同一 tick 文件)⇒ 双执行体并存只有先到那个真跑,
        // 未到期时一次调用只是读一个小 JSON 后早退。验收尺 = A9 的 darkCount 递减、A8 dark=3 转 ok。
        // 刻意不搬的 3 条(dispatchGuardMail / ensureGuardDaemonAlive / ensureS4u)仍无 tick 面挂点:
        // ensureGuardDaemonAlive 是"重启 daemon"本身,挂进 daemon 里属自指,必须留在一次性面;
        // ensureS4u 是任务档自身配置;dispatchGuardMail 尚无节流戳,每 10s 真跑一次不可接受。
        // (原列 7 条中的 auditMergeAdditionLoss / refreshRecoverySource / rotateRunLogs /
        // reportBaselineFreshness 已于下方"第二批"用调用点 legThrottle 补戳后搬进 tick,不再算不搬。)
        auditCrossEndParityDrift()
        // 跨端样式欠债台账(2026-11-06 接线):与 main() 同一挂点语义、共用同一枚节流戳 ⇒
        // 常驻 daemon 载体下这条腿才会真的每 60 分钟跑一趟(只挂 main() = 装了没车跑的车站)。
        auditCrossEndDebtLedger()
        auditI18nCrossEndWording()
        auditLandedReverts()
        auditPushChannel()
        auditVerbatimResurrection()
        auditWebRnParity()
        autoRegisterRnTokenPairs()
        convergeCrossEndPortalVerdicts()
        dispatchDeployFeedback()
        dispatchDeployOutcomeIntake()
        dispatchE2eAutofill()
        healCrossEndMirror()
        await healI18nBundleLeg()
        await healStaleDistLeg()
        await healStaleMiniappDist()
        await healStyleTokensLeg()
        await healUiRoutesLeg()
        sweepBannedBuckets()
        await sweepCrossEndLandingLeg()
        sweepCrossEndShellPages()
        await sweepCssTokensSourceLeg()
        await sweepDanglingCommitAutotag()
        sweepExposedCredentialRotation()
        sweepHeadRecallRows()
        sweepIosIpaRelay()
        sweepAndroidApkRelay()
        sweepGithubActionsQueueRelief()
        sweepKeepAliveForever()
        await sweepLessonApply()
        await sweepLocalDevDbRotation()
        // RP-74 第一批补搬(2026-11-05 现读差集时漏收的一枚):与同族 sweepRnCompatLeg /
        // sweepRnColorLiteralLeg 同一条 runCrossEndApplyLeg 样板,自带节流戳(与 main() 共用
        // miniapp-message-keys-last.json)⇒ 双执行体并存只先到者真跑,搬入零行为变更;
        // 读数有人消费:写盘由 sweepCrossEndLandingLeg 收编、词包由 healI18nBundleLeg 进离线包,
        // dispatch-parity 第三族此前已把它点名为"仅 main 面"。
        await sweepMiniappMessageKeysLeg()
        sweepMiniappStyleTiers()
        sweepParityCockpit()
        sweepPoolIsolation()
        await sweepRnColorLiteralLeg()
        await sweepRnCompatLeg()
        await sweepRnHostShells()
        await sweepRnShellTypes()
        sweepRnStyleTiers()
        sweepStaleClaimMarks()
        sweepStaleClosedRows()
        // 第 76 项(2026-11-21,A9-carrier-parity 现读 drift 点名):这两条自愈腿此前只挂在一次性
        // main() 里,而 daemon 从启动起一直持有轮级锁 ⇒ main() 每趟静默让路,两条腿**结构上跑不到**。
        // 二者各自带节流戳,搬入常驻面零行为变更:
        //   · sweepRefMoveLoss:5 分钟(ref-move-watch-last.json),派发器本身不自算判据;
        //   · sweepGiteeAssetBackfill:30 分钟(gitee-backfill-tick.json),器物缺位只报一行不下结论。
        // 与 main() 并存时双执行体只先到者真跑 —— 节流戳是两条腿自己的,不是本层另造一份。
        sweepRefMoveLoss()
        sweepGiteeAssetBackfill()
        // 第 77 项:同一族"契约写了派发、全仓零调度"的补跳 —— 器物 scripts/monitor-signal-intake.mjs
        // 自带 30 分钟节流戳(monitor-signal-intake-dispatch-last.json),与 main 双挂点只先到者真跑。
        dispatchUserFeedbackIntake()
        // 第 93 项:与 main 面共用同一枚戳(路径字面量两面都点名,结构锁才量得出"共用")。
        dispatchMonitorSignalIntake({
          tickFile: join(dirname(LOG), 'monitor-signal-intake-dispatch-last.json'),
        })
        // 第 78 项:同一族(头注写了巡检轮、代码面零引用)的第二枚,同样两处挂点。
        sweepIpAttributionTrust().catch((e) => log(`⚠️ IP 归属巡检轮失败:${e?.message || e}`))
        // 第 81 项:dev 库轮换窗口,同一枚尺子同一套双挂点(6 小时节流)。
        sweepDevDbRotationWindow().catch((e) => log(`⚠️ dev 库轮换窗口巡检失败:${e?.message || e}`))
        // 2026-11-18 立:dev api 活体体检(5 分钟节流,器物 scripts/check-api-liveness.mjs)。
        // 只认器物自己打的 API-LIVENESS 结论行;未判定(rc=2)不记绿,器物的重启护栏全在器物内。
        sweepApiLiveness()
        // tmp 体积只读哨兵(2026-11-20 立,5 分钟节流,器物 scripts/check-tmp-bloat.mjs)。
        // 只认器物自己打的 TMP-BLOAT 结论行;未判定(rc=2)不记绿,本腿只读不清理。
        auditTmpBloat()
        // 2026-11-25 补常驻面:A9(carrier-parity)点名这 3 条只在一次性 main() 里,而 daemon
        // 自启动起持轮级锁 ⇒ main 每趟让路,它们结构上跑不到。实证:IHUI-GIT-GUARD 恢复 Running 后,
        // 三条 tick 分别停在 05:13 / 05:35 / 03:00 再未推进,而同族双挂点的 auditTmpBloat 3 分钟前刚更新。
        // 三者内部各带节流(pruneRepoBloat 6h / pruneTmpScratch 6h / auditBloatGuardsAlive 12h),
        // tick 戳落 .ihui-agent/state/<腿>-*-last.json,与 A8 的腿在位尺读同一族 ⇒ 挂上即被量。
        pruneRepoBloat()
        pruneTmpScratch()
        auditBloatGuardsAlive()
        // 2026-11-25 补最后一条:A9 归零前点名的 `~pruneLostCommitTags` 也是「只在 main() 里」那一型
        // (实测全仓仅 L15770 一处调用点,daemon tick 里没有)⇒ 常驻服务下同样结构上跑不到,
        // 于是「history-guard 拦新建 + 这条腿清存量」的后半段在常驻面缺失,保险 tag 只增不减。
        // 内部节流 24h,tick 戳 .ihui-agent/state/lost-commit-prune-last.json。
        pruneLostCommitTags()
        await sweepUiMirrorLeg()
        sweepWebStyleTiers()
        // ---- 第二批:原先整条链无节流的 4 条,用调用点 legThrottle 补上后才敢上常驻面 ----
        // 节流戳一律落 `.ihui-agent/state/<腿>-dispatch-last.json`,与 A8(check-autonomy-leg-health
        // 的腿在位尺)读的是同一族文件 ⇒ 这四条从"挂上"那一刻起就是**被量着**的,不是挂了就算数。
        // 间隔取的是"这条腿自己那一步有多重":auditMergeAdditionLoss/refreshRecoverySource 各带
        // 240s 超时的派生、rotateRunLogs 会动在写的日志面 ⇒ 30 分钟;reportBaselineFreshness 只读 ⇒ 1 小时。
        if (
          legThrottle(
            join(dirname(LOG), 'merge-addition-loss-dispatch-last.json'),
            30 * 60 * 1000,
            Date.now(),
            log,
          )
        )
          auditMergeAdditionLoss()
        if (
          legThrottle(
            join(dirname(LOG), 'recovery-source-dispatch-last.json'),
            30 * 60 * 1000,
            Date.now(),
            log,
          )
        )
          refreshRecoverySource()
        if (
          legThrottle(
            join(dirname(LOG), 'run-log-rotate-dispatch-last.json'),
            30 * 60 * 1000,
            Date.now(),
            log,
          )
        )
          rotateRunLogs()
        if (
          legThrottle(
            join(dirname(LOG), 'baseline-freshness-dispatch-last.json'),
            60 * 60 * 1000,
            Date.now(),
            log,
          )
        )
          reportBaselineFreshness()
      }
    } catch (e) {
      log('巡检异常(忽略): ' + String(e.message || e))
    } finally {
      // 轮末自陈述版本(2026-11-04 立):**必须挂 tick** —— startDaemon 是内存常驻的
      // setTimeout 链,不重读本文件;只挂 main() 一次性路径的话,「代码比进程新」这件事
      // 常驻守护永远看不见,今天这场"12 小时修复零加载"就会继续无名地发生。
      try {
        auditGuardianCodeFreshness()
      } catch (e) {
        log('自陈述版本异常(忽略): ' + String(e.message || e))
      }
    }
    setTimeout(tick, intervalMs)
  }
  tick()
}

// 〈原 19 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-25.md#guardian-l5738(门 103 C1 收口)〉首意:
const TEMP_SCRUB_TICK = join(WORKTREE, '.ihui-agent', 'state', 'temp-scrub-tick.iso')
const TEMP_SCRUB_INTERVAL_MS = Number(
  process.env.IHUI_TEMP_SCRUB_INTERVAL_MS || 24 * 60 * 60 * 1000,
)
const TEMP_SCRUB_MIN_AGE_DAYS = Number(process.env.IHUI_TEMP_SCRUB_MIN_AGE_DAYS || 7)
/**
 * 清扫器要遍历 7 个根的并集。2026-10-30 实测:整轮 783 秒(其中 `D:\caches\Temp` 里 3.2 万枚
 * qoder 面包屑冷缓存逐枚读内容就占 5 分钟),而旧上限写死 300 秒 ⇒ 每轮必被掐死,
 * `.ihui-agent/state/git-guardian.log` 连续三次 `ETIMEDOUT`,清扫器事实上从未成功删过一条。
 * 上限改为 20 分钟(仍由环境变量可调),并且**失败不再占满 24h 冷却窗**(见下)。
 */
const TEMP_SCRUB_TIMEOUT_MS = Number(process.env.IHUI_TEMP_SCRUB_TIMEOUT_MS || 1_200_000)
/** 没跑成 ⇒ 只冷却 1 小时就重试;旧实现"失败也写 24h 戳"让一次超时瞎一整天。 */
const TEMP_SCRUB_RETRY_MS = Number(process.env.IHUI_TEMP_SCRUB_RETRY_MS || 60 * 60 * 1000)

/**
 * 节流判定与清扫报告解析:单源在 `lib/git-guardian-temp-sweepers.mjs`。
 * 2026-10-25 拆文件时搬出,主文件此后仍留着一份逐字副本(2026-12-15 实测两份 sha 相同)——
 * 一处改、另一处不改就是两个读数;本轮收口:主文件只 import + 原路径再导出。
 * 语义(原文照搬):节流判定取不到戳 ⇒ 视为**该跑了**(与 `orphanAuditDue` 同一条失效方向);
 * 报告解析优先读汇总行,没有汇总行(旧输出/崩在半路)才走明细正则。
 */
export { parseScrubReport, tempScrubDue }

export async function scrubTempFixtures(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = TEMP_SCRUB_INTERVAL_MS,
    minAgeDays = TEMP_SCRUB_MIN_AGE_DAYS,
    tickFile = TEMP_SCRUB_TICK,
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'scrub-temp-fixtures.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ TEMP 夹具清扫:清扫器不在位(scripts/scrub-temp-fixtures.mjs)⇒ 本轮跳过,不记为已清扫')
    return { ran: false, why: '清扫器不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (!tempScrubDue(now, lastTick, intervalMs)) return { ran: false, why: '未到节流窗口' }
  // 戳只在**有结论**之后写(见下)。旧实现"先写戳再执行"⇒ 一次失败/超时把 24h 冷却窗白占掉,
  // 而失败本身又是常态(冷缓存 + 300s 上限)⇒ 这一格事实上永不推进。
  const stamp = makeTickStamper(tickFile)
  // 失败档:把戳写成"看起来已过去 interval - retry" ⇒ 距下次到期只剩 retry(默认 1h)。
  // retry 不小于 interval(参数配坏)时退化成正常节流,不得把冷却窗写成负数。
  const stampRetry = makeRetryStamper(stamp, now, intervalMs, TEMP_SCRUB_RETRY_MS)
  const call =
    typeof runner === 'function'
      ? await runner()
      : await runLegChildAsync(
          script,
          ['--apply', '--older-than', String(minAgeDays)],
          TEMP_SCRUB_TIMEOUT_MS,
        )
  beatRoundLock()
  const p = parseScrubReport(`${call.stdout}\n${call.stderr}`)
  if (call.status === 2 || (p.candidates === null && p.deleted === null)) {
    logger(
      `⚠️ TEMP 夹具清扫未跑成(rc=${call.status}):${String(call.stderr || call.stdout)
        .replace(/\s+/g, ' ')
        .slice(0, 160)}` + ' —— 未跑成不等于没有残留,1 小时后重试(不改本守护退出码)',
    )
    stampRetry()
    return { ran: true, ok: false, why: '未跑成', status: call.status }
  }
  if (p.failed) {
    stampRetry() // 一条都没删掉 ⇒ 与"未跑成"同档:残留仍在,尽快再试
    logger(
      `⚠️ TEMP 夹具清扫:删了 ${p.deleted ?? 0} 条但有 ${p.failed} 条失败(多为在句柄中的夹具,属正常)` +
        ` · root=${p.root} · 候选 ${p.candidates}` +
        (p.deleted ? '' : ' —— 一条都没删掉,残留仍在,下轮重试') +
        (p.unreadableRoots ? ` · 取不到的根 ${p.unreadableRoots}` : ''),
    )
    return { ran: true, ok: true, partial: true, ...p }
  }
  stamp(now) // 真有结论(读数取到)才推进 24h 节流窗
  if (p.deleted) {
    logger(
      `✅ TEMP 夹具清扫:释放 ${p.deleted} 条(账龄闸 ${minAgeDays} 天,root=${p.root},候选 ${p.candidates})`,
    )
  }
  return { ran: true, ok: true, ...p }
}

/**
 * 活 TEMP 落点回潮哨兵的**唯一调度器**(尺子本体 = `scripts/check-temp-landing.mjs`)。
 *
 * 为什么必须补这一格(2026-10-17):那份尺子的文件头早就写下"派生出面的唯一调度器 =
 * 本文件健康轮次 `!CHECK_ONLY` 巡检格(auditTempLanding())",而这个函数**从来不存在** ——
 * 判据、声明表、镜像测试全在,脚本却没有任何人调度 ⇒ 典型"造好没装车"。它的失效形态与
 * 元运维巡检同一类:安静(不是报错,是根本不跑)。
 *
 * 为什么不能进提交链:它读的是**本机注册表 + 本机进程环境**(TEMP/TMP 指向哪),提交者
 * 结构上满足不了 ⇒ 挂 blocking 就是每台每次被逼 `--no-verify`,连带废掉全部守门(§12e/§12f)。
 * 它的文件头也是这么定级的(warn/告警档)。
 *
 * 三态纪律:尺子 exit 3 / JSON 取不到 / 字段缺失 ⇒ 写日志点名、**不发信**(发一封"我什么都
 * 没量到"是把噪音冒充成告警);只有真 drift 或近窗内仍在往旧落点写 >0 才喊人。
 * 节流 24h:落点配置一天也不会变两次,每 2 分钟读一遍注册表纯属白烧。
 */
const TEMP_LANDING_INTERVAL_MS = Number(
  process.env.IHUI_TEMP_LANDING_INTERVAL_MS || 24 * 60 * 60 * 1000,
)
const TEMP_LANDING_TIMEOUT_MS = 60_000
const TEMP_LANDING_TICK = join(WORKTREE, '.ihui-agent', 'state', 'temp-landing-tick.ts')

export function auditTempLanding(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = TEMP_LANDING_INTERVAL_MS,
    tickFile = TEMP_LANDING_TICK,
    logger = log,
    runner = null,
  } = opts
  const script = join(dirname(fileURLToPath(import.meta.url)), 'check-temp-landing.mjs')
  if (!existsSync(script)) {
    logger('ℹ️ TEMP 落点哨兵:尺子脚本不在位(scripts/check-temp-landing.mjs)⇒ 本轮跳过')
    return { ran: false, why: '尺子脚本不在位' }
  }
  let lastTick = NaN
  try {
    lastTick = Date.parse(String(readFileSync(tickFile, 'utf8')).trim())
  } catch {
    /* 没跑过 */
  }
  if (Number.isFinite(lastTick) && now - lastTick < intervalMs)
    return { ran: false, why: '未到节流窗口' }
  const call =
    typeof runner === 'function'
      ? runner()
      : (() => {
          try {
            const out = execFileSync(process.execPath, [script, '--json'], {
              cwd: WORKTREE,
              encoding: 'utf8',
              windowsHide: true, // §5b:漏此参数在计划任务/守护下必弹控制台窗
              timeout: TEMP_LANDING_TIMEOUT_MS, // 守门 80:热路径派生一律带上限
              maxBuffer: 1 << 22,
              stdio: ['ignore', 'pipe', 'pipe'],
            })
            return { status: 0, stdout: String(out || ''), stderr: '' }
          } catch (e) {
            return {
              status: typeof e.status === 'number' ? e.status : 2,
              stdout: String(e.stdout || ''),
              stderr: String(e.stderr || e?.message || ''),
            }
          }
        })()
  let parsed
  try {
    parsed = JSON.parse(String(call.stdout || '').trim())
  } catch (e) {
    logger(
      `⚠️ TEMP 落点哨兵未判定(rc=${call.status},JSON 取不到):` +
        `${String(call.stderr || call.stdout || e?.message)
          .replace(/\s+/g, ' ')
          .slice(0, 160)}` +
        ' —— 未判定不等于合规,下轮重试(不改本守护退出码)',
    )
    return { ran: true, ok: false, why: '未判定' }
  }
  // 判定有效才推进节流戳:取不到读数时不能把 24h 窗口白占掉(否则一次失败就瞎一整天)。
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, new Date(now).toISOString(), 'utf8')
  } catch {
    /* 戳写失败只意味着下轮多跑一遍,不影响判定 */
  }
  const c = parsed.counts || {}
  const drift = Number(c.drift ?? 0)
  const undetermined = Number(c.undetermined ?? 0)
  // 生产者那份 counts 里这一维叫 `writing`(check-temp-landing.mjs 的 probeCounts 四态)。
  // 原先读的是 `recentWrites`/`probeHits` —— 两个**从未被发射过**的键名 ⇒ 恒 0,
  // 于是"注册表看着对、进程照旧在写"这条证据支结构上永不触发(与今天修掉的 firstAt/stat 同一型)。
  const recentWrites = Number(c.writing ?? 0)
  if (drift > 0) {
    const names = (parsed.tiers || [])
      .filter((t) => t.judged && t.state === 'drift')
      .map((t) => t.label || t.name)
      .join(' / ')
    logger(
      `🚨 TEMP 落点回潮:${drift} 层与声明表(config/temp-landing.json)不一致 —— ${names}` +
        ' · 清理归既有清扫器(scrubTempFixtures,24h 档),本格只判不动手',
    )
  } else if (recentWrites > 0) {
    logger(
      `🚨 TEMP 落点回潮证据:近窗内有 ${recentWrites} 个条目仍写在非批准落点(注册表看着对,进程照旧在写)` +
        ' —— 清理归既有清扫器',
    )
  } else if (undetermined > 0) {
    logger(`ℹ️ TEMP 落点哨兵:${undetermined} 层未判定(注册表取不到)⇒ 不记通过,下轮重试`)
  }
  return { ran: true, ok: drift === 0 && recentWrites === 0, drift, undetermined, recentWrites }
}

// 〈原 8 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5942(门 103 C1 收口)〉首意: ─── AI 自进化调度层派发点(2026-10-26 接线:第 0 期 + 第 1 期 + 第 3 期②③) ───────────
const AUTO_EVOLVE_INTERVAL_MS = Number(process.env.IHUI_AUTO_EVOLVE_INTERVAL_MS || 60 * 60 * 1000)
const AUTO_TRIAGE_INTERVAL_MS = Number(process.env.IHUI_AUTO_TRIAGE_INTERVAL_MS || 30 * 60 * 1000)
const DEP_RADAR_INTERVAL_MS = Number(process.env.IHUI_DEP_RADAR_INTERVAL_MS || 24 * 60 * 60 * 1000)
const GATE_ROT_INTERVAL_MS = Number(process.env.IHUI_GATE_ROT_INTERVAL_MS || 6 * 60 * 60 * 1000)
/** 号池容量哨兵节拍(默认 5 分钟:容量归零是要立刻知道的事,而哨兵只读、零落地) */
const RELAY_CAPACITY_INTERVAL_MS = Number(
  process.env.IHUI_RELAY_CAPACITY_INTERVAL_MS || 5 * 60 * 1000,
)
const GUARDIAN_SCRIPTS_DIR = dirname(fileURLToPath(import.meta.url))

function dispatchDue(tickFile, now, intervalMs) {
  let last = NaN
  try {
    last = Date.parse(String(JSON.parse(readFileSync(tickFile, 'utf8')).attemptAt ?? '').trim())
  } catch {
    /* 没跑过 */
  }
  return !(Number.isFinite(last) && now - last < intervalMs)
}

function stampDispatchTick(tickFile, now, logger) {
  try {
    mkdirSync(dirname(tickFile), { recursive: true })
    writeFileSync(tickFile, JSON.stringify({ attemptAt: new Date(now).toISOString() }), 'utf8')
  } catch (e) {
    logger(`⚠ 派发节流台账写入失败(${String(e?.message ?? e).slice(0, 90)})—— 下轮照旧派发`)
  }
}

// 〈原 6 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l5977(门 103 C1 收口)〉首意: 自进化派发(第 0 期装车):取票面/白名单/预算/成本/单实例锁全部复用器物判据,
export function dispatchAutoEvolve(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = AUTO_EVOLVE_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'auto-evolve-dispatch-last.json'),
    ledgerFile = AE_LEDGER,
    lockFile = AE_LOCK_FILE,
    costLedgerFile = AE_COST_LEDGER,
    logger = log,
    readFile = (p) => readFileSync(p, 'utf8'),
    exists = existsSync,
    probe = null,
    launcher = null,
    gatesLoader = null,
  } = opts
  const script = join(GUARDIAN_SCRIPTS_DIR, 'auto-evolve.mjs')
  if (!exists(script)) {
    logger('ℹ 自进化派发:器物不在位(scripts/auto-evolve.mjs)⇒ 本轮跳过,不记为已探测')
    return { ran: false, why: '自进化器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)

  let gates
  try {
    gates = (gatesLoader ?? (() => loadAutoEvolveGates((p) => readFile(p))))()
  } catch (e) {
    logger(
      `❓ 自进化派发:闸门配置未判定(${String(e?.message ?? e).slice(0, 160)})⇒ 本轮不派发(§0.3)`,
    )
    return { ran: true, ok: false, why: '闸门配置未判定' }
  }
  if (!gates.enabled) {
    logger('⏸ 自进化派发:auto-evolve-gates.json enabled=false ⇒ 不派发(观察期)')
    return { ran: true, ok: true, why: '未启用' }
  }

  // ① 今日预算:只认器物自己的派发台账(同一判据,不另算)
  let todayDispatched = 0
  try {
    const dayKey = autoEvolveTodayKey(new Date(now))
    for (const line of readFile(ledgerFile).split(/\r?\n/)) {
      if (!line.trim()) continue
      let e
      try {
        e = JSON.parse(line)
      } catch {
        continue
      }
      // 2026-12-06:与 auto-evolve 的 isDispatchedToday 同口径 —— budgetCharged:false 的班次
      // 是施工级故障(上游限流/凭据过期/并发上限/发起腿断),不占当日票额;旧行无此字段照旧占额。
      if (
        e?.action === 'dispatched' &&
        e?.budgetCharged !== false &&
        String(e.ts ?? '').startsWith(dayKey)
      )
        todayDispatched += 1
    }
  } catch {
    /* 台账不存在 = 今日 0 轮(器物首跑同口径) */
  }
  if (todayDispatched >= gates.dailyDispatchBudget) {
    logger(
      `⏸ 自进化派发:今日已派 ${todayDispatched}/${gates.dailyDispatchBudget} 轮达上限 ⇒ 不 spawn` +
        '(否则 runOnce 每小时寄一封「预算耗尽」逃生邮件)',
    )
    return { ran: true, ok: true, why: '预算耗尽' }
  }

  // ② 成本熔断:判据 import 自 cost-breaker 同一份(单源,不在此处另写阈值)
  try {
    const caps = loadCostCaps(readFile(join(WORKTREE, 'scripts', 'data', 'cost-caps.json')))
    const events = exists(costLedgerFile) ? parseCostLedger(readFile(costLedgerFile)) : []
    const cost = evaluateCostBudget({ caps, events, kind: 'session', now })
    if (!cost.allowed) {
      logger(`⏸ 自进化派发:成本熔断(${cost.breaches.join(';')})⇒ 本轮不 spawn`)
      return { ran: true, ok: true, why: '成本熔断' }
    }
  } catch (e) {
    logger(
      `❓ 自进化派发:成本熔断判不了(${String(e?.message ?? e).slice(0, 160)})⇒ 本轮不派发(§0.3)`,
    )
    return { ran: true, ok: false, why: '成本熔断未判定' }
  }

  // ③ 单实例闸:器物锁在且持有者活着 ⇒ 让路(不让第二个会话抢同一张票)
  try {
    const { pid } = JSON.parse(readFile(lockFile))
    if (isAutoEvolvePidAlive(pid)) {
      logger(`⏭ 自进化派发:上一轮仍在跑(pid=${pid})⇒ 本轮让路`)
      return { ran: true, ok: true, why: '上一轮在跑' }
    }
  } catch {
    /* 无锁/锁坏 = 无有效持有者,继续 */
  }

  // ④ 取票面:plan-tasks 唯一入口 + 器物自己的白名单判据
  let rows = []
  let candidates = []
  try {
    const p = probe
      ? probe()
      : spawnSync(process.execPath, [AE_PLAN_TASKS, ...AE_DISPATCH_ARGS], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 120_000,
          maxBuffer: 1 << 24,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
    if (p?.error) throw new Error(p.error?.message ?? String(p.error))
    rows = parseAutoEvolveTicketRows(p?.stdout)
    if (rows.length === 0 && Number(p?.status) !== 0) {
      throw new Error(
        `派单面未判定(status=${p?.status ?? '?'}):${String(p?.stderr ?? p?.stdout ?? '').slice(-160)}`,
      )
    }
    candidates = rows.filter((r) => matchAutoEvolveWhitelist(r.text, gates.ticketWhitelist))
  } catch (e) {
    logger(`❓ 自进化派发:派单面未判定(${String(e?.message ?? e).slice(0, 160)})⇒ 本轮不派发`)
    return { ran: true, ok: false, why: '派单面未判定' }
  }
  if (candidates.length === 0) {
    logger(`✅ 自进化派发:派单面 ${rows.length} 行、白名单命中 0 ⇒ 无活可派(零落地零推送)`)
    return { ran: true, ok: true, why: '无票可派', rows: rows.length }
  }

  // ⑤ 异步 spawn(§12g:显式 stdio + windowsHide;detached 让子进程活过本轮 tick)
  let child
  let logFd = null
  try {
    child = launcher
      ? launcher({ script, args: [script, '--once', '--no-triage'] })
      : (() => {
          const logFile = join(WORKTREE, '.ihui-agent', 'state', 'auto-evolve-run.log')
          mkdirSync(dirname(logFile), { recursive: true })
          logFd = openSync(logFile, 'a')
          return spawn(process.execPath, [script, '--once', '--no-triage'], {
            cwd: WORKTREE,
            detached: true,
            windowsHide: true,
            stdio: ['ignore', logFd, logFd],
          })
        })()
    if (typeof child?.unref === 'function') child.unref()
  } catch (e) {
    logger(`⚠ 自进化派发:spawn 失败(${String(e?.message ?? e).slice(0, 160)})`)
    return { ran: true, ok: false, why: 'spawn 失败' }
  } finally {
    if (logFd !== null) {
      try {
        closeSync(logFd)
      } catch {
        /* 已关 */
      }
    }
  }
  logger(
    `🚀 自进化派发:白名单命中 ${candidates.length} 枚(派单面 ${rows.length} 行,今日已派 ${todayDispatched}/${gates.dailyDispatchBudget})` +
      ' ⇒ 已异步起一轮(日志 .ihui-agent/state/auto-evolve-run.log)',
  )
  return { ran: true, ok: true, spawned: true, candidates: candidates.length }
}

/**
 * 感知层分诊轮(第 1 期装车):分诊与自进化拆成两个派发点,理由 = 自进化的 spawn 会被
 * 「预算耗尽 / 成本熔断」前置闸按住,而分诊恰恰要在那种时候照常感知(它只写自己的台账 +
 * 受每日登记配额约束,不花会话额度)。
 */
export function dispatchAutoTriage(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = AUTO_TRIAGE_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'auto-triage-dispatch-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(GUARDIAN_SCRIPTS_DIR, 'auto-triage.mjs')
  if (!existsSync(script)) {
    logger('ℹ 感知层分诊:器物不在位(scripts/auto-triage.mjs)⇒ 本轮跳过')
    return { ran: false, why: '分诊器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(process.execPath, [script, '--once'], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 10 * 60 * 1000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        return {
          ok: false,
          out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
          err: String(e?.message ?? e),
        }
      }
    })
  const r = run()
  beatRoundLock()
  const text = String(r.out ?? '')
  const registered = (text.match(/已登记[:：]/g) ?? []).length
  const undetermined = (text.match(/未判定/g) ?? []).length
  const keep = text
    .split(/\r?\n/)
    .filter((l) => /登记|未判定|配额|可派单|观察|无发现|❌|⏸/.test(l))
    .slice(-2)
    .join(' / ')
  logger(
    `${r.ok ? '✅' : '⚠️'} 感知层分诊轮:登记 ${registered} 枚 / 未判定 ${undetermined} 处` +
      `${keep ? ` ｜ ${keep.slice(0, 220)}` : ''}${r.ok ? '' : ` ｜ ${String(r.err ?? '').slice(0, 120)}`}`,
  )
  return { ran: true, ok: r.ok, registered, undetermined }
}

// ── 自进化闭环装车腿(goal-b21/W2) ──────────────────────────────────────────
// 以下四件器件已在 HEAD 且单测全绿,但此前零生产引用(§0.9「造好没装车=没有」)。
// 本批把它们接进派发轮:默认开启、可经 IHUI_GUARDIAN_DISABLE_<NAME>=1 关闭、
// 失败不阻断主轮、节流各自独立。每函数均接受 exists/runner 注入以便测试钉行为。

export function dispatchDeployOutcomeIntake(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = Number(process.env.IHUI_DEPLOY_OUTCOME_INTERVAL_MS || 20 * 60 * 1000),
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'deploy-outcome-intake-dispatch-last.json'),
    logger = log,
    exists = existsSync,
    runner = null,
  } = opts
  if (process.env.IHUI_GUARDIAN_DISABLE_DEPLOY_OUTCOME === '1') {
    logger('⏸ 部署结果入库派发:IHUI_GUARDIAN_DISABLE_DEPLOY_OUTCOME=1 ⇒ 跳过')
    return { ran: false, why: '被 env 关闭' }
  }
  const script = join(GUARDIAN_SCRIPTS_DIR, 'deploy-outcome-intake.mjs')
  if (!exists(script)) {
    logger('ℹ 部署结果入库派发:器物不在位(scripts/deploy-outcome-intake.mjs)⇒ 本轮跳过')
    return { ran: false, why: '器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(process.execPath, [script], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 10 * 60 * 1000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        return {
          ok: false,
          out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
          err: String(e?.message ?? e),
        }
      }
    })
  const r = run()
  beatRoundLock()
  logger(
    `${r.ok ? '✅' : '⚠️'} 部署结果入库派发:${r.ok ? '完成' : '异常'}｜${String(r.out ?? '')
      .split(/\r?\n/)
      .filter(Boolean)
      .slice(-1)
      .join('')
      .slice(0, 200)}${r.ok ? '' : ` ｜ ${String(r.err ?? '').slice(0, 120)}`}`,
  )
  return { ran: true, ok: r.ok }
}

export function dispatchDeployFeedback(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = Number(process.env.IHUI_DEPLOY_FEEDBACK_INTERVAL_MS || 20 * 60 * 1000),
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'deploy-feedback-dispatch-last.json'),
    logger = log,
    exists = existsSync,
    runner = null,
  } = opts
  if (process.env.IHUI_GUARDIAN_DISABLE_DEPLOY_FEEDBACK === '1') {
    logger('⏸ 部署反馈派发:IHUI_GUARDIAN_DISABLE_DEPLOY_FEEDBACK=1 ⇒ 跳过')
    return { ran: false, why: '被 env 关闭' }
  }
  const script = join(GUARDIAN_SCRIPTS_DIR, 'deploy-feedback.mjs')
  if (!exists(script)) {
    logger('ℹ 部署反馈派发:器物不在位(scripts/deploy-feedback.mjs)⇒ 本轮跳过')
    return { ran: false, why: '器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        // 2026-11-01 接「全自动自修复」:原调用只给 `--once`(扫描档,注脚自写"--once 仅扫描"),
        // 建单一律 dry-run、永不落地 ⇒ feedback-loop-status 永远卡在 ticketed 段(实测 3 条 >48h)。
        // 改为 `--once --apply` 让派发器真正登记工单(自带 --max-per-run=3 + 24h 同身份去重,
        // 每轮至多落 3 张真票,不刷屏也不重复建单)。这是 feedback-loop 卡点的唯一出环动作。
        const out = execFileSync(process.execPath, [script, '--once', '--apply'], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 10 * 60 * 1000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        return {
          ok: false,
          out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
          err: String(e?.message ?? e),
        }
      }
    })
  const r = run()
  beatRoundLock()
  logger(
    `${r.ok ? '✅' : '⚠️'} 部署反馈派发:${r.ok ? '完成(--once 仅扫描)' : '异常'}｜${String(
      r.out ?? '',
    )
      .split(/\r?\n/)
      .filter(Boolean)
      .slice(-1)
      .join('')
      .slice(0, 200)}${r.ok ? '' : ` ｜ ${String(r.err ?? '').slice(0, 120)}`}`,
  )
  return { ran: true, ok: r.ok }
}

export function dispatchE2eAutofill(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = Number(process.env.IHUI_E2E_AUTOFILL_INTERVAL_MS || 30 * 60 * 1000),
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'e2e-autofill-dispatch-last.json'),
    logger = log,
    exists = existsSync,
    runner = null,
  } = opts
  if (process.env.IHUI_GUARDIAN_DISABLE_E2E_AUTOFILL === '1') {
    logger('⏸ E2E 自动补测派发:IHUI_GUARDIAN_DISABLE_E2E_AUTOFILL=1 ⇒ 跳过')
    return { ran: false, why: '被 env 关闭' }
  }
  const script = join(GUARDIAN_SCRIPTS_DIR, 'e2e-autofill.mjs')
  if (!exists(script)) {
    logger('ℹ E2E 自动补测派发:器物不在位(scripts/e2e-autofill.mjs)⇒ 本轮跳过')
    return { ran: false, why: '器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(process.execPath, [script, '--check'], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 10 * 60 * 1000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        return {
          ok: false,
          out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
          err: String(e?.message ?? e),
        }
      }
    })
  const r = run()
  beatRoundLock()
  logger(
    `${r.ok ? '✅' : '⚠️'} E2E 自动补测派发(--check 只读):${r.ok ? '完成' : '异常'}｜${String(
      r.out ?? '',
    )
      .split(/\r?\n/)
      .filter(Boolean)
      .slice(-1)
      .join('')
      .slice(0, 200)}${r.ok ? '' : ` ｜ ${String(r.err ?? '').slice(0, 120)}`}`,
  )
  return { ran: true, ok: r.ok }
}

/** 依赖安全通告派发(第 3 期③装车):每日一轮,`--register` 走 live-doc-edit 唯一登记入口。 */
export function dispatchDepAdvisoryRadar(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = DEP_RADAR_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'dep-radar-dispatch-last.json'),
    logger = log,
    runner = null,
  } = opts
  const script = join(GUARDIAN_SCRIPTS_DIR, 'dep-advisory-radar.mjs')
  if (!existsSync(script)) {
    logger('ℹ 依赖安全通告:器物不在位(scripts/dep-advisory-radar.mjs)⇒ 本轮跳过')
    return { ran: false, why: '依赖通告器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(
          process.execPath,
          [script, '--json', '--register', '--max-tickets', '3'],
          {
            cwd: WORKTREE,
            encoding: 'utf8',
            windowsHide: true,
            timeout: 10 * 60 * 1000,
            maxBuffer: 1 << 22,
            stdio: ['ignore', 'pipe', 'pipe'],
          },
        )
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        return {
          ok: false,
          out: `${e?.stdout ?? ''}${e?.stderr ?? ''}`,
          err: String(e?.message ?? e),
        }
      }
    })
  const r = run()
  beatRoundLock()
  const text = String(r.out ?? '').trim()
  const line = text
    .split(/\r?\n/)
    .reverse()
    .find((l) => l.trim().startsWith('{'))
  let parsed = null
  try {
    parsed = line ? JSON.parse(line) : null
  } catch {
    parsed = null
  }
  if (!parsed) {
    logger(
      `${r.ok ? '⚠️' : '❓'} 依赖安全通告轮:结论不可解析 ⇒ 本轮未判定(不改结论、不冒充已检查)` +
        `${r.err ? ` ｜ ${r.err.slice(0, 120)}` : ''}`,
    )
    return { ran: true, ok: false, why: '结论不可解析' }
  }
  if (parsed.overall === 'undetermined') {
    logger(
      `❓ 依赖安全通告轮:未判定 —— ${String(parsed.why ?? '(尺子未给原因)').slice(0, 200)}(不改结论,下轮再试)`,
    )
    return { ran: true, ok: false, why: '尺子未取到' }
  }
  const reg = Array.isArray(parsed.registered) ? parsed.registered.length : 0
  logger(
    `✅ 依赖安全通告轮:通告 ${parsed.advisories ?? '?'} 条 / 可修候选 ${parsed.candidates ?? '?'} 枚 / 本轮票 ` +
      `${(parsed.tickets ?? []).length} 枚(受日配额截断 ${parsed.suppressed ?? 0})/ 已登记 ${reg} 枚`,
  )
  return { ran: true, ok: true, tickets: (parsed.tickets ?? []).length, registered: reg }
}

/**
 * 守门判据腐烂轮(第 3 期②装车):读 `check-gate-rot --json --ratchet` 的机读结论,
 * **只把相对基线新增的腐烂**当失败喊人(存量只报数,§12e 同族);未判定不冒绿。
 * 本器不进提交链(判机器状态),邮件身份 = 类别 + 新增计数(§5e-1,明细不进指纹)。
 */
export function dispatchGateRot(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = GATE_ROT_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'gate-rot-dispatch-last.json'),
    logger = log,
    runner = null,
    notifier = notifyGuardRed,
  } = opts
  const script = join(GUARDIAN_SCRIPTS_DIR, 'check-gate-rot.mjs')
  if (!existsSync(script)) {
    logger('ℹ 判据腐烂自检:器物不在位(scripts/check-gate-rot.mjs)⇒ 本轮跳过')
    return { ran: false, why: '判据腐烂器物缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(process.execPath, [script, '--json', '--ratchet'], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 5 * 60 * 1000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        // exit 1 = 有新增腐烂(JSON 照常输出),不是「跑不起来」;照常解析 stdout
        return { ok: true, out: `${e?.stdout ?? ''}`, err: String(e?.message ?? e) }
      }
    })
  const r = run()
  beatRoundLock()
  let parsed = null
  try {
    parsed = JSON.parse(
      String(r.out ?? '')
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .pop(),
    )
  } catch {
    parsed = null
  }
  if (!parsed || typeof parsed.overall !== 'string') {
    logger('❓ 判据腐烂自检:结论不可解析 ⇒ 本轮未判定(不记绿、不冒红)')
    return { ran: true, ok: false, why: '结论不可解析' }
  }
  if (parsed.overall === 'undetermined') {
    const why = (parsed.undetermined ?? [])
      .map((u) => u?.why)
      .filter(Boolean)
      .join(' / ')
    logger(
      `❓ 判据腐烂自检:未判定(${String(why || '(尺子未给原因)').slice(0, 200)})⇒ 本轮没判,不等于清单干净`,
    )
    return { ran: true, ok: false, why: '未判定' }
  }
  const rot = Array.isArray(parsed.rot) ? parsed.rot : []
  const newRot = Array.isArray(parsed.newRot) ? parsed.newRot : []
  const known = rot.length - newRot.length
  if (newRot.length === 0) {
    logger(`✅ 判据腐烂自检:无新增腐烂(存量 ${known} 条只报数,差值为 0)`)
    return { ran: true, ok: true, known }
  }
  const names = newRot.map((x) => x?.resolved ?? x?.ref ?? '?').slice(0, 5)
  logger(
    `⚠️ 判据腐烂自检:新增腐烂 ${newRot.length} 条 ⇒ ${names.join(', ')}` +
      `${newRot.length > names.length ? ` …(共 ${newRot.length})` : ''}(存量 ${known} 条只报数)`,
  )
  try {
    notifier(
      '守门判据腐烂(新增)',
      `相对基线新增 ${newRot.length} 条判据指向不存在的路径:\n${names.join('\n')}\n\n` +
        `修法:node scripts/check-gate-rot.mjs --suggest。存量 ${known} 条不喊(差值档只拦新增)。`,
      { severity: 'warning', dedupKey: `gate-rot:new:${newRot.length}` },
    )
  } catch {
    /* 通知层失败只影响喊人,不改本轮判定 */
  }
  return { ran: true, ok: false, why: '新增腐烂', known, fresh: newRot.length }
}

// 〈原 12 行注释已逐字归档 .ihui-agent/archive/scripts-comment-archive-2026-10-26.md#guardian-l6337(门 103 C1 收口)〉首意: 号池容量哨兵轮(2026-10-26 装车,差值档同格 check-gate-rot):读
export function dispatchRelayCapacity(opts = {}) {
  const {
    now = Date.now(),
    intervalMs = RELAY_CAPACITY_INTERVAL_MS,
    tickFile = join(WORKTREE, '.ihui-agent', 'state', 'relay-capacity-dispatch-last.json'),
    logger = log,
    runner = null,
    notifier = notifyGuardRed,
  } = opts
  const script = join(GUARDIAN_SCRIPTS_DIR, 'check-relay-capacity-zero.mjs')
  if (!existsSync(script)) {
    logger('ℹ 号池容量哨兵:器物不在位(scripts/check-relay-capacity-zero.mjs)⇒ 本轮跳过')
    return { ran: false, why: '容量哨兵缺席' }
  }
  if (!dispatchDue(tickFile, now, intervalMs)) return { ran: false, why: '未到节流窗口' }
  stampDispatchTick(tickFile, now, logger)
  const run =
    runner ??
    (() => {
      try {
        const out = execFileSync(process.execPath, [script, '--json', '--ratchet'], {
          cwd: WORKTREE,
          encoding: 'utf8',
          windowsHide: true,
          timeout: 5 * 60 * 1000,
          maxBuffer: 1 << 22,
          stdio: ['ignore', 'pipe', 'pipe'],
        })
        return { ok: true, out: String(out ?? '') }
      } catch (e) {
        // exit 1 = breach(JSON 照常输出);exit 2 = 未判定,同样解析 stdout
        return { ok: true, out: `${e?.stdout ?? ''}`, err: String(e?.message ?? e) }
      }
    })
  const r = run()
  beatRoundLock()
  let parsed = null
  try {
    parsed = JSON.parse(
      String(r.out ?? '')
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .pop(),
    )
  } catch {
    parsed = null
  }
  if (!parsed || !['ok', 'breach', 'unjudged'].includes(parsed.state)) {
    logger('❓ 号池容量哨兵:结论不可解析 ⇒ 本轮未判定(不记绿、不冒红)')
    return { ran: true, ok: false, why: '结论不可解析' }
  }
  if (parsed.state === 'unjudged') {
    logger(
      `❓ 号池容量哨兵:未判定(${String(parsed.reason ?? '(尺子未给原因)').slice(0, 160)})⇒ 本轮没判,不等于容量正常`,
    )
    return { ran: true, ok: false, why: '未判定' }
  }
  const breaches = Array.isArray(parsed.breaches) ? parsed.breaches : []
  if (breaches.length === 0) {
    logger(`✅ 号池容量哨兵:未见归零(${String(parsed.reason ?? '').slice(0, 120)})`)
    return { ran: true, ok: true, breaches: 0 }
  }
  const newBreaches = Array.isArray(parsed.newBreaches) ? parsed.newBreaches : breaches // 版本漂移⇒按全量喊(失效方向=多喊一次,§0.10)
  if (newBreaches.length === 0) {
    logger(
      `✅ 号池容量哨兵:无新增归零(存量 ${breaches.length} 处只报数,差值为 0;显式认账:node scripts/check-relay-capacity-zero.mjs --write-baseline)`,
    )
    return { ran: true, ok: true, breaches: breaches.length, known: breaches.length }
  }
  const known = breaches.length - newBreaches.length
  const names = newBreaches
    .slice(0, 5)
    .map((b) => `${b?.kind ?? '?'}:${b?.providerCode ?? '?'}`)
    .join(', ')
  logger(
    `⚠️ 号池容量哨兵:新增归零 ${newBreaches.length} 处 ⇒ ${names}` +
      `${newBreaches.length > 5 ? ` …(共 ${newBreaches.length})` : ''}(存量 ${known > 0 ? known : 0} 处只报数)`,
  )
  try {
    notifier(
      '号池容量归零(新增,静默回落中)',
      `相对上轮新增 ${newBreaches.length} 处 provider 有 enabled 号但可调度为 0:\n${newBreaches
        .map((b) => String(b?.detail ?? `${b?.kind}:${b?.providerCode}`))
        .join('\n')}\n\n` +
        '修法:后台「中转-号池」看该 provider 的号是冷却(temp_unschedulable,等或手工解除)还是被停用(is_enabled=false);' +
        '若确属停用则容量归零是预期态,可跑 node scripts/check-relay-capacity-zero.mjs --write-baseline 显式认账(此后存量不再喊)。',
      { severity: 'warning', dedupKey: `relay-capacity-zero:new:${newBreaches.length}` },
    )
  } catch {
    /* 通知层失败只影响喊人,不改本轮判定 */
  }
  return { ran: true, ok: false, why: '新增容量归零', known, fresh: newBreaches.length }
}

// §22d isDirectRun:本模块需要"双形态"——CLI 直接跑守护 / 镜像测试 import 纯判据。
// 不守卫的话 `node --test` 一 import 就会把整轮巡检(含真发信)跑起来,这正是 §22d 立的禁忌。
const isDirectRun =
  Boolean(process.argv[1]) && import.meta.url === pathToFileURL(process.argv[1]).href

if (isDirectRun) {
  /**
   * 崩溃可见性(2026-11-07 立,RP-75 ①)。立因(实测):执行体是 `git-guardian-hidden.vbs`
   * 起的**隐藏窗口**,`console.error` 写进的那块 stderr 没有任何人看见。2026-11-06T22:29:39Z
   * 之后整轮静默 2h24m、`.ihui-agent/state/` 里零异常痕迹,而调度器那 72 趟全部以
   * "多实例被拒"收场 —— 于是一个已经死掉的轮次,在 A8 上只能显示成"10 条腿黑了"。
   * 三条纪律:
   *  ① 先落**游标**(死在哪个检查点)再落**现场**(kind/message/stack),两者合起来才是可定位的;
   *  ② 记日志用同一份 `log()` ⇒ 落进 `git-guardian.log`,与正常轮次同一时间线,不必去翻第二处;
   *  ③ 仍然 `process.exit(1)` 且仍然 `releaseGuardianLock()` —— 本层只加可见性,
   *     绝不改变"异常必须终止本轮"的语义(吞异常继续跑等于把故障洗成静默)。
   */
  const crashExit = (kind) => (e) => {
    const cursor = (() => {
      try {
        return JSON.parse(readFileSync(ROUND_CURSOR, 'utf8')).stage ?? null
      } catch {
        return null
      }
    })()
    const stack = String((e && e.stack) || e || '')
    try {
      log(
        `❌ 守护轮次异常终止(${kind}):stage=${cursor ?? '(未知)'} elapsedMs=${
          Date.now() - ROUND_STARTED_MS
        } | ${stack.split('\n').slice(0, 3).join(' ⏎ ')}`,
      )
    } catch {
      /* 日志层自身失败时不再重试,下面还有 CRASH_LAST 与 console */
    }
    try {
      mkdirSync(dirname(CRASH_LAST), { recursive: true })
      writeFileSync(
        CRASH_LAST,
        `${JSON.stringify(
          {
            kind,
            at: new Date().toISOString(),
            stage: cursor,
            elapsedMs: Date.now() - ROUND_STARTED_MS,
            pid: process.pid,
            mode: DAEMON ? 'daemon' : 'round',
            message: String((e && e.message) || e || ''),
            stack,
          },
          null,
          1,
        )}\n`,
        'utf8',
      )
    } catch {
      /* 现场件写不下去时,日志行已是最后一道线索 */
    }
    try {
      releaseGuardianLock()
    } catch {
      /* 锁释放失败会由 staleMs 自然过期,不掩盖原始异常 */
    }
    console.error(e)
    process.exit(1)
  }
  // 两个入口都要接:`uncaughtException` 收同步抛出,`unhandledRejection` 收被 await 漏掉的 Promise。
  // 此前两者都没有 handler ⇒ Node 只往 stderr 打一行,在隐藏窗口里等于没发生。
  process.on('uncaughtException', crashExit('uncaughtException'))
  process.on('unhandledRejection', crashExit('unhandledRejection'))
  if (DAEMON) {
    // 启动前先拿锁:服务一启动就与计划任务轮次错开;失败由 startDaemon 的重试循环兜住。
    startDaemon(acquireGuardianLock({ role: 'git-guardian:daemon', staleMs: roundStaleMs() }))
  } else {
    main()
      .then((code) => {
        releaseGuardianLock() // 退出路径显式释放;lib 的 process.on('exit') 是第二道保险
        process.exit(typeof code === 'number' ? code : 0)
      })
      .catch(crashExit('main-rejected'))
  }
}

// §22c 镜像测试出口:通知层"是否应当发信"的全部判据(指纹/去重窗口/退避/状态归一/argv 契约)
// 必须能在零副作用、零网络、零真收件人的前提下取证。
export const __test__ = {
  // 提交窗口静默判据(2026-11-17):落点与持有者判法必须能被钉住 —— "恒 false"这类静默失效
  // 结构上不会被任何日志发现,只能靠镜像测试。
  inCommitWindow,
  // 暂停标记判据(P0-1 封口票):镜像测试 import 这一份本体断言三态(无标记/好标记/坏标记)。
  guardianPauseState,
  // 旧单实例闸(pid 文件 read→write)保留:main() 已改用轮级原子锁,但既有 S1–S4 镜像测试
  // 仍按名 import 这一份取证;不登记进本台账会让那组锁结构上打不到这一格。
  acquireSingleInstance,
  // 造页闭环的调度腿(§22c:镜像测试 import 这一份本体,不在测试里复算派发判据)
  sweepCrossEndShellPages,
  sweepRnStyleTiers,
  sweepMiniappStyleTiers,
  sweepWebStyleTiers,
  gitdirTargetVerdict,
  // daemon 存活兜底的纯判据(2026-10-29 立):镜像只吃这一份,不复制 STATE 码表
  judgeGuardDaemonAlive,
  ensureGuardDaemonAlive,
  // 源站守卫存续派发腿(2026-10-30 立):接线锁要钉"挂上了、且尺子取不到结论时不记绿"
  auditOriginGuardLiveness,
  // 恢复面的"当次实测形态分派"唯一出口(gitdir-pointer 票本席收的格,镜像只 import 这一份)
  gitdirTargetVerdictFromFace,
  // `.git` 指针形态的修复面(2026-10-27 票面第③格补的口):判据、现读形态、两形态分流、
  // 执行单元与"内容是否一致"那把尺子全部导出,镜像只 import 这一份,不复制判据(§22c)。
  GITFILE_MAX_BYTES,
  pointerFormVerdict,
  inspectGitdirPointer,
  gitdirRepairPlan,
  // 远端配置归一(2026-12-12):整份 gitdir 恢复会把备份仓库的 origin 一起带回来。
  // 纯判据与执行器都导出,镜像测试直接喂故障现场那份 config 读数(§22c 不复算判据)。
  remoteConfigPlan,
  healRemoteConfig,
  pointerContentOk,
  writeGitdirPointer,
  judgeRefsHealth,
  alertFingerprint,
  stableAlertFingerprint,
  // 跨端漂移巡检的派发腿(镜像测试 cross-end-parity-drift-dispatch 的 T6 装车锁按名 import)。
  // 此前函数已 export 而未登记进本台账 ⇒ 那道锁自本票立日起结构上打不到这一格(恒红,§0.2)。
  auditCrossEndParityDrift,
  // 跨端样式欠债台账的派发腿(2026-11-06 接线;镜像测试 cross-end-debt-dispatch 按名 import 本体,
  // 不在测试里复制判据 §22c;不登记进本台账 ⇒ 装车锁结构上打不到这一格)。
  auditCrossEndDebtLedger,
  // 跨端镜像声明链自愈的派发腿(镜像测试 cross-end-mirror-heal-dispatch 的 T6 装车锁按名 import)。
  // 同上一格同型失效:函数虽 `export function`,但 T6 判的是「符号在 __test__ 台账里」——
  // 不登记 ⇒ 测试拿不到生产判据本体,§22c「镜像 import 源脚本、不复制判据」结构上作废,
  // 那道装车锁只剩读源码字符串一半的效力(2026-11-05 结清 HEAD 面既存红 T6)。
  healCrossEndMirror,
  // 判据面不可变护栏的派发腿(2026-10-30 接线;镜像测试按名 import,不复制判据 §22c)。
  auditImmutableGuardNewCommits,
  auditRootGuardManifestSync,
  sweepDownloadsLiveHealth,
  // 跨端驾驶舱派发腿(镜像测试 git-guardian-parity-cockpit 按名 import,不复制判据 §22c)。
  sweepParityCockpit,
  // 跨端文案漂移巡检腿(只读尺子的唯一调度器;镜像测试按名 import)。
  auditI18nCrossEndWording,
  auditDispatchSites,
  auditPublicPathProbe,
  auditTunnelLegHealth,
  auditSweeperLiveness,
  auditIndexUnmerged,
  auditLintStagedPins,
  // 服务清单快照派发腿(2026-11-03 接线;镜像测试按名 import,不复制判据 §22c)。
  auditServiceInventory,
  // drizzle 迁移链双向对账派发腿(2026-11-04 goal-b49 接线;判据全住尺子脚本,本腿只调度,§22c)。
  auditDrizzleJournalSync,
  // App 更新卡 latest 行对账派发腿(2026-10-30 接线,Y-14;镜像测试按名 import,不复制判据 §22c)。
  // 2026-11-03 拆成两层:auditAppVersionLatest = 共用节流 + 逐端循环,auditAppVersionPlatform = 单端执行。
  auditAppVersionLatest,
  auditAppVersionPlatform,
  APP_VER_PLATFORMS,
  appVersionStateFiles,
  sweepDesktopDiscoveryBudget,
  sweepIosIpaRelay,
  sweepAndroidApkRelay,
  sweepGithubActionsQueueRelief,
  // git filter 残留巡检(2026-10-31 立):解析判据与派发腿本体导出,镜像测试只 import 这一份(§22c)。
  auditGitFilterResidue,
  parseGitFilterKeys,
  sweepStaleClosedRows,
  sweepApiLiveness,
  auditTmpBloat,
  sweepBannedBuckets,
  sweepHeadRecallRows,
  sweepStaleClaimMarks,
  // 经验提炼派发腿(2026-10-31 接线;镜像测试 lesson-draft-dispatch 按名 import,不复制判据 §22c;
  // 不登记进本台账 ⇒ 接线锁结构上打不到这一格)。
  sweepLessonDraft,
  // 格式对账尺巡检腿(2026-11-04 接线;镜像测试 git-guardian-format-parity-sweep 按名 import,
  // 不复制判据 §22c;不登记进本台账 ⇒ 接线锁结构上打不到这一格)。
  sweepFormatParity,
  // 暴露凭据主动轮换派发腿(2026-10-30 接线;镜像测试 rotate-exposed-upstream-credentials
  // 按名 import 判据,不复制 §22c;不登记进本台账 ⇒ 接线锁打不到这一格)。
  sweepExposedCredentialRotation,
  sweepLocalDevDbRotation,
  // 永久保活派发腿(2026-11-01 接线;镜像测试 keepalive-forever-dispatch 按名 import 判据,
  // 不复制 §22c;不登记进本台账 ⇒ 接线锁结构上打不到这一格)。
  sweepKeepAliveForever,
  sweepPoolIsolation,
  // 悬空 commit 自动保活派发腿(2026-10-30 立;镜像测试 dangling-commit-autotag-dispatch 按名 import,
  // 不复制判据 §22c;此条不登记进本台账 ⇒ 接线锁结构上打不到这一格)。
  sweepDanglingCommitAutotag,
  // 派生件自愈腿 / 推送分叉审计 / 镜像清理(2026-11-07 登记):四条镜像测试(stale-dist /
  // miniapp-dist / derived-and-push / cross-end-landing)的装车锁按名 import 本体。函数虽早已
  // `export`,但没登记进本台账 ⇒ 那几道锁结构上打不到这一格,读到的是跳过的绿
  // (§0.2「造好没装车」的同型:台账没登 = 锁是哑的)。分两批读:头两条由 derived-and-push 的
  // L10 点名,后五条由三条派生锁点名,曾因只登一半让 L10 恒红(判据没放松,是台账漏登)。
  auditPushDivergenceLeg,
  healMirrorPurgeLeg,
  healStaleDistLeg,
  healStaleMiniappDist,
  healI18nBundleLeg,
  healUiRoutesLeg,
  healStyleTokensLeg,
  // AI 自进化调度层派发点(2026-10-26 导出):镜像测试据此逐条钉「节流 / 无票不 spawn /
  // 预算耗尽不 spawn / 锁在让路 / 结论不可解析落未判定」—— 不导出的话只能读源码字符串,
  // 钉不住行为,而这一族的失效形态全是安静(多 spawn 一次 = 多派一个会话)。
  dispatchAutoEvolve,
  dispatchAutoTriage,
  dispatchDeployOutcomeIntake,
  dispatchDeployFeedback,
  dispatchE2eAutofill,
  dispatchDepAdvisoryRadar,
  dispatchGateRot,
  dispatchRelayCapacity,
  auditQoderSessionSyncTask,
  auditWorkbuddySessionSyncTask,
  auditClientSyncTask,
  auditTunnelMetrics,
  bumpProbeStreak,
  parseNotifyState,
  shouldAlert,
  withAlertMark,
  maskEmail,
  resolveAlertTo,
  buildGuardMailArgv,
  redactChildOutput,
  judgeDryRunChannel,
  // 出口处置标记的判据(2026-11-02):压住 ≠ 寄出,镜像测试直接喂 stdout 样本。
  judgeDispatchStdout,
  notifyGuardRed,
  // 合并吞并对账的派生结论分档(2026-10-17 立):"取不到输入"必须与"对账层坏了"分家,
  // 而分家之后"该不该喊人"落在持续性起点件上 —— 这三格都是判据,不导出的话镜像测试只能
  // import 整模块起巡检(§22d 禁止)。
  classifyMergeLossOutcome,
  parseMergeLossCount,
  noteMergeLossUndetermined,
  clearMergeLossUndetermined,
  // 到人节奏的通用尺子(2026-10-17 立):计数折档 + 持续档 + 未判定起点台账。
  // 不导出的话镜像测试只能读源码字符串,钉不住"同一件事不再每 4 小时刷屏"这条行为。
  alertCountTier,
  alertHeldTier,
  noteUndeterminedStreak,
  clearUndeterminedStreak,
  auditDeployStall,
  // 计划任务形态自检(2026-10-25 导出):通道换到 PowerShell 后,须有一条端到面读数钉住
  // "拿不到数据 ⇒ unknown、绝不改动任务",否则这条 2 分钟一 tick 的路径只能靠肉眼守。
  taskForm,
  taskActionOk,
  auditMigrationGaps,
  migrationGapsDue,
  shouldAlertAlignStall,
  checkConvergeAlignStall,
  // 对齐停摆的自动修复(2026-10-04):与 checkConvergeAlignStall 配套导出,镜像测试据此
  // 断言"先自愈后喊人"这条顺序 —— 这三格不导出的话,那格测试就只能靠 import 整模块起巡检,
  // 而 §22d 明令禁止(import 即跑巡检含真发信)。
  decideAlignHeal,
  healConvergeAlignStall,
  readAlignHealAttempts,
  writeAlignHealAttempts,
  alignStallThresholds,
  // 全量告警格的自动修复分档台账(2026-10-04)。导出是为了让镜像测试**逐格钉住**:
  // 新增告警格若没在此登记,"它默认只喊人且无人察觉"这件事就没人发现 ——
  // 而"漏登记"是这类台账唯一会漂的方向(没人会去改一个已经正确的登记)。
  AUTO_HEAL_LEDGER,
  auditEnvDrift,
  envDriftDetail,
  auditEgressIpDrift,
  egressAlertDetail,
  homeHealDue,
  readProbeVerdict,
  orphanAuditDue,
  auditOrphanDeletionRefs,
  tempScrubDue,
  parseScrubReport,
  scrubTempFixtures,
  // G-24 归档回收接线臂(2026-10-26):实现单源在 lib,这里原路径再导出供镜像测试 import(§22c)。
  archiveGcDryRun,
  archiveGcArmDue,
  loadArchiveGcArmConfig,
  parseArchiveGcSummary,
  // 裸档自愈(2026-09-28 立):测试在临时仓库上取证,不碰活仓库
  readBareFlag,
  writeBareFalse,
  healWorktreeBare,
  configFingerprint,
  coreHealthy,
  // core.bare 翻车现场取证(2026-09-29 立):判据一律以**纯函数 + 构造面**取证,
  // 不得依赖此刻真仓的进程状态/真仓的 gitdir(守门 103 T12 那一课)。
  parseProcessSnapshot,
  parseProcessCreationDate,
  selectBareFlipCandidates,
  bareAuditSelfCheck,
  bareAuditSide,
  decideBareFlipRetention,
  bareAuditFileName,
  redactCmdlineForPrint,
  formatBareFlipAuditReport,
  captureBareFlipAudit,
  BARE_AUDIT_CMD_RULES,
  BARE_AUDIT_FILE_RE,
  BARE_AUDIT_DIR,
  BARE_AUDIT_KEEP,
  BARE_AUDIT_REPORT_TIME_ONLY_CAP,
  BARE_AUDIT_WINDOW_MS,
  BARE_AUDIT_SINCE,
  NOTIFY_DEFAULT_WINDOW_MS,
  NOTIFY_DEFAULT_FAIL_COOLDOWN_MS,
  // 长腿派生器(2026-11-07 登记):A11「长腿期间轮级锁要续命」的镜像测试按名 import 本体,
  // 注入 onHeartbeat/heartbeatMs 做行为自证。只定义不登记 ⇒ 读到 undefined ⇒ 锁是哑的(§0.9)。
  runLegChildAsync,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
