// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 账号池调度服务(2026-10-22 立):token 临期刷新 + 健康巡检 + 熔断自愈 + 空闲保活。
 *
 * 由 relay-account-pool-worker(BullMQ,每 5 分钟)驱动,单轮四件事:
 * 0. keepaliveIdle:距上次使用超过窗口(默认 7 天)的号主动续一次票 —— 上游会清理
 *    闲置的 refresh 会话(实测 invalid_grant/12153),被动等临期等于等着整池猝死。
 *    遵循统一工程规范
 *    不依赖任何人开着 GUI;② client-first 平台让位本机客户端(见 shouldDeferRefresh),
 *    不会把本机手里的票顶废。env RELAY_ACCOUNT_KEEPALIVE_DAYS 调窗口,0/off/false 整档关。
 * 0b. 永久保活档(2026-10-31 立;2026-11-10 C 档改造):登记 `extraMetadata.keepAliveForever`
 *    的号窗口默认 24h。原形态「只看客户端心跳、心跳一停即授权接管」被实测证伪 —— 回灌腿与
 *    接管腿同 Worker 无先后保证,心跳陈旧 ≠ 客户端停了。现接管前必须由调用方当场再探一次
 *    客户端(三态,经 sweepAccountPool 的 clientRunningProbe 传入):在跑/未判定 ⇒ 让位;
 *    只有「明确没在跑 且 心跳已过 TTL」才接管。默认方向 = 多让(顶掉机主客户端不可逆)。
 *    被失败计数摘除后由 `reviveKeepAliveForeverAccounts` 退避 6h 自动解摘 —— 对「掉线就再也
 *    登不回来」的号,摘除不能是终点。详见 KEEPALIVE_FOREVER_KEY 一组常量处的立因注。
 * 1. refreshExpiring:access token 距过期 < 15 分钟且有 refreshToken → 调适配器刷新回写
 *    (遵循统一工程规范)
 * 2. sweepUnknown:healthStatus=unknown 的账号 → 适配器 checkHealth 定级 healthy/down
 * 3. recoverDown:down 且有 refreshToken 且刷新失败次数未超限 → 再试一次刷新,成功则回 unknown
 *    等下轮复检(遵循统一工程规范)
 *
 * 刷新连续失败 REFRESH_FAILURE_LIMIT 次 → tempUnschedulable=true(自动摘除,admin 可见原因)。
 * 与 relay-channel-router 的进程级熔断互补:这里是「账号凭证生命周期」,那里是「渠道调用质量」。
 */
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  and,
  eq,
  gt,
  gte,
  isNotNull,
  isNull,
  lt,
  lte,
  or,
  inArray,
  sql,
  type SQL,
} from 'drizzle-orm'
import { db, dbRead } from '../db/index.js'
import { aiRelayAccountPool, type AiRelayAccountPool } from '@ihui/database'
import {
  decryptAccountCredentials,
  markPoolSyncDirty,
  type AccountCredentials,
} from './relay-account-pool-service.js'
import { tryAcquireSharedLock } from './relay-account-shared-state.js'
import { encryptField } from '../utils/crypto.js'
import { logger } from '../utils/logger.js'
import {
  getRelayAdapter,
  isRefreshableProviderCode,
  type AdapterAccountContext,
} from './relay-upstream-adapters.js'
import { purgeAccountUsage } from './relay-account-usage.js'
import { pickProxyForAccount } from './relay-proxy-pool.js'
import { reconcileCheckinSync, fetchPoolAccounts } from './relay-account-pool-reconcile.js'
import { dedupeCrossPoolDuplicates } from './relay-account-pool-dedupe.js'
import {
  commitRotation,
  markApplied,
  pendingRotationEntries,
  rotationGate,
} from './relay-token-rotation-journal.js'
import {
  CHECKIN_RECONCILE_MAX_PER_ROUND,
  checkinPlatformFor,
  checkinReconcileIntervalMs,
  pushPoolState,
  reconcileCheckinEnabledState,
  retryPendingCheckinSyncs,
} from './relay-account-pool-checkin-sync.js'
import { ACCOUNT_SCHEDULABLE_HEALTH_STATES } from './relay-pool-stats-service.js'
import {
  buildPushPayload,
  pullClientSession,
  pushClientSession,
  shouldAdoptClientRt,
  shouldPushAfterRefresh,
} from './relay-client-session-mirror.js'
import { createHash } from 'node:crypto'
import {
  TERMINAL_VERDICT_KEY,
  terminalVerdictOf,
  terminalVerdictSnapshotOf,
  shouldReviveTerminal,
  type RevivalEvidenceRow,
} from './relay-credential-revival.js'
import { RELAY_PROVIDERS } from './relay-account-format.js'
import {
  poolAccountCredentialCoreFingerprint,
  recordPoolAccountTombstone,
} from './relay-account-pool-tombstones.js'

/** 临期刷新窗口:距过期 15 分钟内触发(上游 token 寿命 ~14 天,窗口足够宽) */
const REFRESH_AHEAD_MS = 15 * 60 * 1000
/**
 * 临期窗口的覆盖面出口(2026-11-10):`RELAY_ACCOUNT_REFRESH_AHEAD_MS`。
 *
 * 立因:窗口必须 ≥ 巡检节拍,否则「到期」必然落在两次巡检之间的空档 ⇒ 那枚号有一段时间
 * 不可用。api 常驻每 5 分钟一轮,用默认 15 分钟就够;而 api 不在时唯一的承载体是
 * scripts/relay-account-keepalive.mjs(1 小时节拍),它派发时把这条调到 90 分钟
 * (节拍 + 余量)。判据仍只有这一份,承载腿不另算。
 * 未设/非法 ⇒ 默认(失效方向是「照默认保活」,不是静默关掉窗口)。
 */
export function refreshAheadMs(env: NodeJS.ProcessEnv = process.env): number {
  const raw = (env.RELAY_ACCOUNT_REFRESH_AHEAD_MS ?? '').trim()
  if (!raw) return REFRESH_AHEAD_MS
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : REFRESH_AHEAD_MS
}
/** 连续刷新失败摘除阈值 */
export const REFRESH_FAILURE_LIMIT = 3
/**
 * refresh token 绝对寿命提前预警:池内最早 refresh_expires_at 距今 < 7 天即告急。
 * WorkBuddy 的 refresh 绝对寿命 60 天(refreshExpiresIn≈5183999),refresh 窗口虽滑动,
 * 但绝对寿命到期后整批号再也换不出新票 —— 这是「再过几天全挂」的唯一提前信号。
 */
export const REFRESH_EXPIRY_WARN_MS = 7 * 24 * 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

/**
 * 平台续期归属(2026-10-24 立):'server' = 池负责续期;'client-first' = 客户端负责续期,
 * 池只在 access token **已过期**后兜底刷新。
 *
 * 立因:Trae 的 ExchangeToken 每次都轮换 refreshToken,而本机 Trae 客户端与号池共用
 * 同一枚 rt —— 池先刷,客户端手里的票当场作废(2026-10-24 实测:池 02:20 续期,
 * 02:26 客户端 `[updateUserInfo] {}` 登录态被清)。客户端在跑时它会自己续期,另有
 * scripts/sync-trae-client-session.mjs 每 10 分钟把客户端新票回灌进池;池内票一旦真的
 * 过期,说明客户端已不在续期,此时兜底刷新不会再顶掉谁。
 * RELAY_TRAE_CLIENT_FIRST_REFRESH=0/false/off 可整体退回 server 策略。
 * qoder 曾同一型(2026-10-28 纳入 client-first),2027-01-01 移出:本机 Qoder 客户端已不在位,
 * 继续客户端优先让位会让池只在票过期后兜底刷、失败 3 次即摘除 ⇒ 改由号池刷新器自己续期
 * (refreshExpiring / keepalive / recoverDown),本机客户端降级为可选回灌源。
 */
export type RelayRenewalPolicy = 'server' | 'client-first'

/**
 * 客户端在续期的平台及其退回 server 的开关名(单一真相源)。
 *
 * qoder 不在本表(2027-01-01 移出):本机 Qoder 客户端已不在位,续期权改由号池刷新器
 * 自己承担 —— `renewalPolicyOf('qoder')` 回 'server',`shouldDeferRefresh` 不再让位,
 * refreshExpiring / recoverDown / keepalive 都由池给 qoder 号续期;本机客户端回到时
 * 仍可经 qoder-session-sync 回灌新票(可选回灌源,不再是续期主责)。
 *
 * minimax(2026-11-06 纳入):适配器已按 mcode 3.1.10 字符串取证实现 refreshToken,而
 * `oauth-core` 的请求面证明上游 rt 是**轮换型**(客户端每次刷都换 rt),且客户端只在
 * `invalid_grant + HTTP 400` 这一档销毁本地会话 —— 号池抢刷 = 直接把机主的 mcode 顶下线,
 * 所以「实现了 refreshToken」必须先配上这一档才能装(两半同批,缺一边都是半件武器)。
 * 回灌腿 = worker 的 `minimax-session-sync`。未登记档 ⇒ renewalPolicyOf 回 'server' ⇒ 抢刷。
 */
const CLIENT_FIRST_FLAGS: Record<string, string> = {
  trae: 'RELAY_TRAE_CLIENT_FIRST_REFRESH',
  // qoder 2027-01-01 移出:号池刷新器自己续期(见上方立因),不再读 RELAY_QODER_CLIENT_FIRST_REFRESH
  minimax: 'RELAY_MINIMAX_CLIENT_FIRST_REFRESH',
  // 千问办公:auth-v2.dat 与本机客户端共用同一枚轮换 refresh_token,池抢刷会顶掉客户端
  qwenwork: 'RELAY_QWENWORK_CLIENT_FIRST_REFRESH',
  // WorkBuddy:字段信封会话文件与本机客户端共用同一枚轮换 refresh_token,
  // 本机登录的账号由客户端续期、池侧按 uid 让位,其余账号照旧由池续期。
  workbuddy: 'RELAY_WORKBUDDY_CLIENT_FIRST_REFRESH',
}

export function renewalPolicyOf(
  providerCode: string,
  env: NodeJS.ProcessEnv = process.env,
): RelayRenewalPolicy {
  const flagName = CLIENT_FIRST_FLAGS[providerCode]
  if (!flagName) return 'server'
  const flag = (env[flagName] ?? '').trim().toLowerCase()
  if (['0', 'false', 'off'].includes(flag)) return 'server'
  return 'client-first'
}

/**
 * 「本机客户端手里也握着同一枚轮换型 refresh_token」的平台(单一真相源 = CLIENT_FIRST_FLAGS 的键集)。
 *
 * 用途(2026-11-10):永久保活档的让位方向必须按这条问,而不是按 `renewalPolicyOf`。
 * 两者答的不是同一个问题:开关答「谁负责续期」,这里答「让位会不会造成不可逆损伤」——
 * 只有客户端真握着票时,池抢刷才会把机主顶下线;开关拨回 server 并不等于客户端手上没票
 * (测试 ⑧ 钉住这一点)。反过来,没有客户端握票的平台(workbuddy 等)让位 = 永不续期,
 * 那才是真正不可逆的损伤(现读:三枚 workbuddy forever 号空转六天)。
 */
export function hasLocalRenewingClient(providerCode: string): boolean {
  return Object.prototype.hasOwnProperty.call(CLIENT_FIRST_FLAGS, providerCode)
}

/**
 * 请求链路(401 自愈)能不能直接换票(2026-12-07 根治轮换自毁)。
 *
 * client-first 平台的 refreshToken 与客户端共用,客户端自己会续;请求链路再换一次
 * = 两只消费者拿同一枚一次性票,后换的必被上游吊销。这类平台只能由巡检腿在
 * 「客户端明确没在跑」时接管,请求链路遇 401 一律让位,宁可本次请求失败也不刷死号。
 */
export function allowRequestPathRefreshOf(
  providerCode: string,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return renewalPolicyOf(providerCode, env) !== 'client-first'
}

/**
 * 永久保活档(2026-10-31 立)—— 给「掉线就再也登不回来」的号一条不会死的续期路。
 *
 * 立因:机主的本机 Trae 号已无法用验证码重登,唯一出路是号池 + 一键切号。而两档既有策略
 * 都会把它杀死:
 *  - client-first 在票未过期时**永不刷**(见 shouldDeferRefresh 原语义),但本档头注自己
 *    写着「上游会清理闲置的 refresh 会话,被动等临期等于等着整池猝死」—— 客户端多日不开
 *    就是这种「安静地等到 rt 被上游回收」;
 *  - 连续 3 次刷新失败 ⇒ `tempUnschedulable=true`,而四档候选 where 全部要求未摘除
 *    ⇒ 摘除 = 从此无人再碰 = 永久丢号(对能验证码重登的号只是降级,对这枚号是终结)。
 *
 * 登记面 = `extraMetadata.keepAliveForever = true`(jsonb,零迁移;键名单源 = 本文件)。
 */

/** 永久保活登记键(判据/管理端点/回灌腿共用这一个名字,§0.6) */
export const KEEPALIVE_FOREVER_KEY = 'keepAliveForever'
/**
 * 客户端活跃心跳键:回灌腿(scripts/sync-trae-client-session.mjs → relay-trae-session-sync.ts)
 * 每轮在**探测到客户端进程在跑**时写入。scheduler 不探进程(那是机器侧事实,不该住服务层),
 * 只读这条心跳 —— 2026-11-10 C 档起它是接管判据的**第二道缓冲**(第一道 = 调用方传入的
 * clientRunning 三态):探测明确「没在跑」时,心跳仍新鲜 ⇒ 继续让位;心跳陈旧 ⇒ 才接管。
 */
export const CLIENT_ACTIVE_AT_KEY = 'clientActiveAt'
/**
 * 心跳有效期(毫秒):回灌腿本身每 10 分钟一轮,给 3 倍余量。
 * 2026-11-10 语义收窄(C 档):心跳只是「第二道让位缓冲」——接管方向现在必须先过
 * `clientRunning`(调用方当场探测的三态)这一闸;心跳陈旧只在**探测明确说没在跑**时
 * 才与接管共同成立。失效方向由此翻成「多让」:量不到 = 按在跑处理 = 让位。
 */
export const CLIENT_ACTIVE_TTL_MS = 30 * 60 * 1000
/** 永久保活号的空闲窗口(小时):远窄于普通号的 7 天,保证 rt 会话在 upstream 眼里始终不闲置 */
export const KEEPALIVE_FOREVER_DEFAULT_HOURS = 24
/** 被自动摘除后的解摘退避(小时):既不让号永久死亡,也不让坏票每 5 分钟死撞上游鉴权点(封号前兆) */
export const KEEPALIVE_FOREVER_REVIVE_BACKOFF_HOURS = 6
/**
 * 永久保活让位硬上限(小时,2026-12-23 立)。
 * 立因:让位逻辑一碰到「客户端在跑/未判定」就无限让位 —— 本机 Trae 客户端只登录了 1 枚号,
 * 其余 16 枚 forever 号 12-13 被上游判死前 9 天没有一次续期(一直在让位)。任何 forever 号
 * 超过这个上限没有成功续期,就无视让位理由强制续一次并告警。
 */
export const KEEPALIVE_FOREVER_DEFER_CAP_HOURS = 36
/** 让位硬上限(小时):未设/非法 ⇒ 默认 36;`0`/`off`/`false` ⇒ null(显式关闭兜底) */
export function keepaliveForeverDeferCapHours(
  env: NodeJS.ProcessEnv = process.env,
): number | null {
  const raw = (env.RELAY_ACCOUNT_KEEPALIVE_DEFER_CAP_HOURS ?? '').trim().toLowerCase()
  if (raw === '') return KEEPALIVE_FOREVER_DEFER_CAP_HOURS
  if (['0', 'off', 'false', 'disabled', 'disable'].includes(raw)) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : KEEPALIVE_FOREVER_DEFER_CAP_HOURS
}
/**
 * 永不命中的空闲边界(epoch):普通保活档被显式关闭时用它占住 `or()` 的左半边,
 * 让这一轮只剩永久保活分支有效 —— 而不是把整档 if 掉、连带把机主点名要保的号也关掉。
 */
const NEVER_IDLE_CUTOFF = new Date(0)

/** 「这枚号登记了永久保活」的唯一 JS 侧判据。取不到 metadata 一律 false(不猜)。 */
export function keepAliveForeverOf(row: { extraMetadata?: unknown }): boolean {
  const meta = row.extraMetadata
  if (!meta || typeof meta !== 'object') return false
  return (meta as Record<string, unknown>)[KEEPALIVE_FOREVER_KEY] === true
}

/**
 * 客户端心跳时刻;缺失/非字符串/解不出 ⇒ null(= 视为静默,由池接管)。
 * 只认字符串:写入口(touchClientHeartbeat)恒落 ISO,数字/对象这类形态就是畸形输入,
 * 按「没有心跳」处理才与写读两侧同口径(接管方向 = 宁可多刷一次,不冒顶号风险的反面)。
 */
export function clientActiveAtOf(row: { extraMetadata?: unknown }): Date | null {
  const meta = row.extraMetadata
  if (!meta || typeof meta !== 'object') return null
  const raw = (meta as Record<string, unknown>)[CLIENT_ACTIVE_AT_KEY]
  if (typeof raw !== 'string') return null
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d
}

/** SQL 侧的同一把判据(jsonb 文本投影;与 keepAliveForeverOf 同键名,不各写一份)。 */
export function keepAliveForeverCondition() {
  return sql`(coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) ->> ${KEEPALIVE_FOREVER_KEY}) = 'true'`
}

/**
 * keepalive.rtDeadAt 对应的凭据版本键(2026-12-23 立)。
 * 判死标记只在「它指向的就是当前 credVersion」时有效:credVersion 前进 = 新凭据已进池
 * (重登 / 回灌 / 导入 / 换票成功),旧判死结论自动失效,不需要任何一方手工清键。
 */
export const RT_DEAD_CRED_VERSION_KEY = 'rtDeadCredVersion'
const RT_DEAD_CRED_VERSION_KEY_SQL = sql.raw(`'${RT_DEAD_CRED_VERSION_KEY}'`)

/** 死号待清理台账键(全部落在 extraMetadata.keepalive 下,不新增 schema) */
export const AUTO_PURGE_AFTER_KEY = 'autoPurgeAfter'
export const AUTO_PURGE_SCHEDULED_AT_KEY = 'autoPurgeScheduledAt'
export const AUTO_PURGE_CRED_VERSION_KEY = 'autoPurgeCredVersion'
const AUTO_PURGE_AFTER_KEY_SQL = sql.raw(`'${AUTO_PURGE_AFTER_KEY}'`)
const AUTO_PURGE_SCHEDULED_AT_KEY_SQL = sql.raw(`'${AUTO_PURGE_SCHEDULED_AT_KEY}'`)
const AUTO_PURGE_CRED_VERSION_KEY_SQL = sql.raw(`'${AUTO_PURGE_CRED_VERSION_KEY}'`)

/**
 * 终端死号自动清理的宽限期(2027-01-01 立):
 * 「刷新令牌确认吊销 + 访问令牌也失效」⇒ 立即自动停用并进入待清理;满 24h 仍无新凭据
 * 进池(credVersion 未前进)⇒ 自动从号池物理删除,并推送签到侧 pool_deleted。
 * 24h 是留给同账号重新插件授权/回灌新票的窗口;新票一到清台账,不再删。
 */
export const TERMINAL_AUTO_PURGE_AFTER_HOURS = 24

/**
 * 允许自动清理的平台集合(单一真相源 = 平台词表 RELAY_PROVIDERS)。
 * 2027-01-01 扩展:之前只放 WorkBuddy(当时唯一有生产权威保护、不会被本地镜像推回的平台);
 * 现已配跨环境删除墓碑(relay-account-pool-tombstones),生产删行会带凭据核心指纹同步清理
 * 本地旧镜像,其它 AI 平台同样纳入。MiniMax broker 托管行在判据里单独排除(生产单写)。
 * 能否真正判死仍由 terminalDeadForAutoPurge 的终端证据闸门决定(fail-closed)。
 */
const TERMINAL_AUTO_PURGE_PROVIDERS: ReadonlySet<string> = new Set<string>(RELAY_PROVIDERS)

export function terminalAutoPurgeAfterHours(env: NodeJS.ProcessEnv = process.env): number {
  const raw = (env.RELAY_TERMINAL_AUTO_PURGE_HOURS ?? '').trim()
  if (!raw) return TERMINAL_AUTO_PURGE_AFTER_HOURS
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : TERMINAL_AUTO_PURGE_AFTER_HOURS
}

export interface KeepAliveRtDeadMark {
  at: string
  credVersion: number | null
  error: string
}

/** 读 keepalive.rtDeadAt 台账(单源);缺失/坏形态 ⇒ null(不猜) */
export function keepAliveRtDeadMarkOf(row: { extraMetadata?: unknown }): KeepAliveRtDeadMark | null {
  const meta = row.extraMetadata
  if (!meta || typeof meta !== 'object') return null
  const keepalive = (meta as Record<string, unknown>).keepalive
  if (!keepalive || typeof keepalive !== 'object') return null
  const k = keepalive as Record<string, unknown>
  const at = typeof k.rtDeadAt === 'string' && k.rtDeadAt.trim() !== '' ? k.rtDeadAt : null
  if (!at) return null
  const rawVer = k[RT_DEAD_CRED_VERSION_KEY]
  const credVersion =
    typeof rawVer === 'number' && Number.isFinite(rawVer) ? rawVer : null
  const error = typeof k.rtError === 'string' ? k.rtError : ''
  return { at, credVersion, error }
}

/**
 * 「当前这份凭据的 refresh token 已被上游判死」(2026-12-23 立,所有「别再拿死票撞上游」闸门的
 * 唯一判据):
 *  - 有 rtDeadAt 标记;
 *  - 标记指向当前 credVersion(或历史行没记版本 ⇒ 保守视为仍指向当前版本);
 *  - credVersion 已前进(新凭据进池)⇒ 失效,放行重试。
 */
export function rtDeadAtCurrentCredential(row: {
  extraMetadata?: unknown
  credVersion?: number | null
}): boolean {
  const mark = keepAliveRtDeadMarkOf(row)
  if (!mark) return false
  const cur =
    typeof row.credVersion === 'number' && Number.isFinite(row.credVersion) ? row.credVersion : null
  if (mark.credVersion !== null && cur !== null && cur > mark.credVersion) return false
  return true
}

/** 换票成功时清掉 RT/访问票判死台账一组键(保留 keepalive 其它键,jsonb 原子叠加不整对象覆盖) */
function keepaliveRtDeadClearPatch() {
  return sql`jsonb_build_object('keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) - 'rtDeadAt' - 'rtError' - 'rtFailureCount' - 'accessTokenAliveUntil' - 'accessTokenRejectedAt' - 'accessTokenRejectedCredVersion' - 'accessTokenRejectedTokenHash' - ${RT_DEAD_CRED_VERSION_KEY_SQL} - ${AUTO_PURGE_AFTER_KEY_SQL} - ${AUTO_PURGE_SCHEDULED_AT_KEY_SQL} - ${AUTO_PURGE_CRED_VERSION_KEY_SQL})`
}

function accessTokenMarkerHash(token: string | null | undefined): string | null {
  const t = String(token ?? '').trim()
  if (!t) return null
  return createHash('sha256').update(t).digest('hex').slice(0, 16)
}

function accessTokenRejectedCredVersionOf(row: {
  extraMetadata?: unknown
  credVersion?: number | null
}): { at: string; credVersion: number | null; tokenHash: string | null } | null {
  const meta = row.extraMetadata
  if (!meta || typeof meta !== 'object') return null
  const keepalive = (meta as Record<string, unknown>).keepalive
  if (!keepalive || typeof keepalive !== 'object') return null
  const k = keepalive as Record<string, unknown>
  const at = typeof k.accessTokenRejectedAt === 'string' ? k.accessTokenRejectedAt : null
  if (!at) return null
  const raw = k.accessTokenRejectedCredVersion
  const hash = typeof k.accessTokenRejectedTokenHash === 'string' ? k.accessTokenRejectedTokenHash : null
  return {
    at,
    credVersion: typeof raw === 'number' && Number.isFinite(raw) ? raw : null,
    tokenHash: hash,
  }
}

/**
 * 访问票已被上游明确拒收(且换票也失败)的当前凭据判据:
 * 优先按「被拒收访问票的哈希」比对(同票跨环境同步导入会 bump credVersion 但不换票,
 * 按版本号会把有效拒收标记误判过期,导致死票又被 JWT exp 复活);无哈希时保留版本号兜底。
 */
export function accessTokenRejectedAtCurrentCredential(
  row: {
    extraMetadata?: unknown
    credVersion?: number | null
  },
  currentAccessToken?: string | null,
): boolean {
  const mark = accessTokenRejectedCredVersionOf(row)
  if (!mark) return false
  const curHash = accessTokenMarkerHash(currentAccessToken)
  if (mark.tokenHash && curHash) return mark.tokenHash === curHash
  const cur =
    typeof row.credVersion === 'number' && Number.isFinite(row.credVersion) ? row.credVersion : null
  if (mark.credVersion !== null && cur !== null && cur > mark.credVersion) return false
  return true
}

/** 转发链路 401 自愈失败落账:把「这张访问票已被上游拒收」钉在当前 credVersion 与票哈希上 */
export function accessTokenRejectedPatch(
  row: { credVersion?: number | null },
  at: Date,
  currentAccessToken?: string | null,
) {
  const credVersion =
    typeof row.credVersion === 'number' && Number.isFinite(row.credVersion) ? row.credVersion : null
  const tokenHash = accessTokenMarkerHash(currentAccessToken)
  return sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object('keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) || jsonb_build_object('accessTokenRejectedAt', ${at.toISOString()}::text, 'accessTokenRejectedCredVersion', ${credVersion}::int, 'accessTokenRejectedTokenHash', ${tokenHash}::text))`
}

/** 换票成功统一 extraMetadata 补丁:摘掉旧判死留痕 + 清掉 RT 判死台账(两处成功写库共用) */
export function refreshSuccessExtraMetadataPatch() {
  return sql`${terminalVerdictRemovalPatch()} || ${keepaliveRtDeadClearPatch()}`
}

/** 终端死号自动清理的判据行面(纯判据导出给单测,零 DB 依赖) */
export interface TerminalAutoPurgeEvidenceRow {
  providerCode?: unknown
  cookiesEnc?: unknown
  healthStatus?: unknown
  tokenExpiresAt?: unknown
  credVersion?: unknown
  extraMetadata?: unknown
}

export interface KeepAliveAutoPurgeMark {
  after: string
  scheduledAt: string
  credVersion: number
}

function finiteCredVersionOf(row: { credVersion?: unknown }): number | null {
  return typeof row.credVersion === 'number' && Number.isFinite(row.credVersion)
    ? row.credVersion
    : null
}

function dateValueOf(v: unknown): Date | null {
  if (v instanceof Date) return Number.isFinite(v.getTime()) ? v : null
  if (typeof v === 'string' && v.trim() !== '') {
    const d = new Date(v)
    return Number.isFinite(d.getTime()) ? d : null
  }
  return null
}

/** keepalive.accessTokenAliveUntil(访问票仍有效至)读值;坏形态 ⇒ null(不猜) */
function keepaliveAccessTokenAliveUntilOf(row: { extraMetadata?: unknown }): Date | null {
  const meta = row.extraMetadata
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return null
  const keepalive = (meta as Record<string, unknown>).keepalive
  if (!keepalive || typeof keepalive !== 'object' || Array.isArray(keepalive)) return null
  return dateValueOf((keepalive as Record<string, unknown>).accessTokenAliveUntil)
}

/** terminalVerdict 判死留痕是否仍指向当前凭据代次(credVersion 前进 = 新票已进池 ⇒ 失效) */
function terminalVerdictAtCurrentCredential(row: {
  extraMetadata?: unknown
  credVersion?: unknown
}): boolean {
  const snap = terminalVerdictOf(row as RevivalEvidenceRow)
  if (!snap) return false
  const cur = finiteCredVersionOf(row)
  return cur !== null && cur <= snap.credVersion
}

/**
 * 「终端死号」唯一判据(2027-01-01 立,纯函数):
 *  - 只认 RELAY_PROVIDERS 里的 AI 平台(<code>cookiesEnc</code> 非空时一律排除,保留 cookie 备用通道);
 *  - MiniMax 生产令牌代理(broker)托管行排除(单写权威,不得本地判死删除);
 *  - 刷新令牌确认吊销:keepalive.rtDeadAt 当前代次,或 terminalVerdict 当前代次;
 *  - 访问令牌也失效:healthStatus=down,且 token_expires_at 不晚于 now、
 *    keepalive.accessTokenAliveUntil 也不晚于 now(任一仍在未来 ⇒ 访问票还能用,不判死)。
 * 判不了/缺证据一律 false(fail-closed:宁可下一轮再看,绝不误删可恢复号)。
 */
export function terminalDeadForAutoPurge(
  row: TerminalAutoPurgeEvidenceRow,
  now: Date = new Date(),
): boolean {
  const provider = typeof row.providerCode === 'string' ? row.providerCode : ''
  if (!TERMINAL_AUTO_PURGE_PROVIDERS.has(provider)) return false
  const meta = row.extraMetadata
  if (
    provider === 'minimax' &&
    meta &&
    typeof meta === 'object' &&
    !Array.isArray(meta) &&
    (meta as Record<string, unknown>).minimaxBrokerManaged === true
  ) {
    return false
  }
  if (
    row.cookiesEnc !== null &&
    row.cookiesEnc !== undefined &&
    String(row.cookiesEnc).trim() !== ''
  ) {
    return false
  }
  if (row.healthStatus !== 'down') return false
  const credVersion = finiteCredVersionOf(row)
  const rtDead = rtDeadAtCurrentCredential({
    extraMetadata: row.extraMetadata,
    credVersion,
  })
  const verdictDead = terminalVerdictAtCurrentCredential({
    extraMetadata: row.extraMetadata,
    credVersion,
  })
  if (!rtDead && !verdictDead) return false
  const aliveMarker = keepaliveAccessTokenAliveUntilOf(row)
  if (aliveMarker !== null && aliveMarker.getTime() > now.getTime()) return false
  const tokenExp = dateValueOf(row.tokenExpiresAt)
  if (tokenExp !== null && tokenExp.getTime() > now.getTime()) return false
  return true
}

/** 读 keepalive.autoPurge* 待清理台账;缺键/坏形态 ⇒ null(不猜) */
export function keepAliveAutoPurgeMarkOf(row: {
  extraMetadata?: unknown
}): KeepAliveAutoPurgeMark | null {
  const meta = row.extraMetadata
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return null
  const keepalive = (meta as Record<string, unknown>).keepalive
  if (!keepalive || typeof keepalive !== 'object' || Array.isArray(keepalive)) return null
  const k = keepalive as Record<string, unknown>
  const after = typeof k[AUTO_PURGE_AFTER_KEY] === 'string' ? k[AUTO_PURGE_AFTER_KEY].trim() : ''
  if (!after || !Number.isFinite(Date.parse(after))) return null
  const rawVer = k[AUTO_PURGE_CRED_VERSION_KEY]
  const credVersion = typeof rawVer === 'number' && Number.isFinite(rawVer) ? rawVer : null
  if (credVersion === null) return null
  const scheduledRaw =
    typeof k[AUTO_PURGE_SCHEDULED_AT_KEY] === 'string'
      ? k[AUTO_PURGE_SCHEDULED_AT_KEY].trim()
      : ''
  const scheduledAt =
    scheduledRaw && Number.isFinite(Date.parse(scheduledRaw)) ? scheduledRaw : after
  return { after, scheduledAt, credVersion }
}

/** 待清理台账是否仍对应当前凭据代次(版本前进 = 新票已回池 ⇒ 旧台账作废) */
export function keepAliveAutoPurgeMarkCurrent(
  row: { extraMetadata?: unknown; credVersion?: unknown },
  mark: KeepAliveAutoPurgeMark | null,
): boolean {
  if (!mark) return false
  const cur = finiteCredVersionOf(row)
  return cur !== null && cur === mark.credVersion
}

/** 是否已到自动删除时刻(台账存在 ∧ 当前代次 ∧ 宽限期已满) */
export function terminalAutoPurgeDue(
  row: { extraMetadata?: unknown; credVersion?: unknown },
  now: Date = new Date(),
): boolean {
  const mark = keepAliveAutoPurgeMarkOf(row)
  if (!mark || !keepAliveAutoPurgeMarkCurrent(row, mark)) return false
  const due = Date.parse(mark.after)
  return Number.isFinite(due) && due <= now.getTime()
}

/** 一枚「续期已被上游判死」的永久保活号(事实来源 = refresh 失败分支写的 keepalive.rtDeadAt)。 */
export interface KeepAliveRtDeadAccount {
  providerCode: string
  uid: string
  name: string
  rtDeadAt: string
  rtError: string
}

/**
 * 读出「永久保活号里 refresh token 已被上游判死」的那一撮(2026-12-23 立)。
 *
 * 立因:5 个 Trae 号 12-13 被上游整批回 20101(refresh token is invalid)判死,手机号收不到
 * 短信无法重登;调度层在 accessTokenAlive 分支刻意不摘号、不发信(只留 keepalive.rtDeadAt
 * 台账)⇒ 号死了没人知道。本函数只做读,喊人由承载侧(worker)经既有告警邮件唯一出口完成;
 * 判据只认调度层自己写的 rtDeadAt,不另立第二份「谁死了」的口径。
 */
export async function listKeepAliveRtDeadAccounts(): Promise<KeepAliveRtDeadAccount[]> {
  const rows = await dbRead
    .select({
      providerCode: aiRelayAccountPool.providerCode,
      uid: aiRelayAccountPool.uid,
      name: aiRelayAccountPool.name,
      credVersion: aiRelayAccountPool.credVersion,
      extraMetadata: aiRelayAccountPool.extraMetadata,
    })
    .from(aiRelayAccountPool)
    .where(keepAliveForeverCondition())
  const out: KeepAliveRtDeadAccount[] = []
  for (const r of rows) {
    // 判死标记只认「当前凭据版本仍死」:新凭据进池 / 换票成功已清标记的旧行不再进告警名单
    // (2026-12-23:救活的 2257 号曾带着 12-13 的旧 rtDeadAt 被当成死号喊人)。
    const mark = keepAliveRtDeadMarkOf(r)
    if (!mark) continue
    if (!rtDeadAtCurrentCredential(r)) continue
    out.push({
      providerCode: r.providerCode,
      uid: r.uid,
      name: r.name ?? '',
      rtDeadAt: mark.at,
      rtError: mark.error,
    })
  }
  return out
}

/**
 * 永久保活号的空闲窗口(小时):`RELAY_ACCOUNT_KEEPALIVE_FOREVER_HOURS`
 * 未设/非法 ⇒ 默认 24;`0`/`off`/`false` ⇒ null(该号退回普通 7 天窗口,是显式关闭而非静默)。
 */
export function keepaliveForeverIdleHours(env: NodeJS.ProcessEnv = process.env): number | null {
  const raw = (env.RELAY_ACCOUNT_KEEPALIVE_FOREVER_HOURS ?? '').trim().toLowerCase()
  if (raw === '') return KEEPALIVE_FOREVER_DEFAULT_HOURS
  if (['0', 'off', 'false', 'disabled', 'disable'].includes(raw)) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : KEEPALIVE_FOREVER_DEFAULT_HOURS
}

/**
 * 永久保活号的「本轮让位还是接管」唯一判据(2026-11-10 C 档,纯函数,调用方喂三态)。
 *
 * 立因(上一席现读 + 机主定案):原语义只看心跳 TTL,心跳一陈旧就授权接管 —— 而回灌腿
 * (worker 每 10 分钟)与接管轮(同一 Worker concurrency:1)**没有先后保证**,
 * 接管轮完全可能跑在心跳回灌之前,把机主正在用的 Qoder 顶下线,且这条号掉线后要
 * 手机验证码才登得回来(不可逆)。修法 = 接管前必须由调用方当场再探一次客户端:
 *  - `clientRunning === true`  ⇒ 让位(即使心跳陈旧);
 *  - `clientRunning === null/undefined`(探测未判定/未提供)⇒ **按在跑处理 ⇒ 让位**;
 *    这一枚的默认方向必须是「多让」:多刷一次 = 机主不可逆掉线,多让一次 = rt 晚续
 *    最多一个 TTL(§0.3 反向应用:量不到绝不冒「判过没在跑」);
 *    例外(2026-11-10):`renewalPolicyOf(provider) === 'server'` 的平台没有客户端在续期,
 *    未判定不得冻结续期 —— 见函数体内该格立因;
 *  - `clientRunning === false` ⇒ 才落到心跳维:心跳仍新鲜 ⇒ 让位(客户端刚停,票面
 *    可能还在它手里),心跳陈旧/没有 ⇒ 接管(此时两条证据同向指「客户端已不在续期」)。
 *
 * scheduler 本体不 spawn 进程探测 —— 副作用留在调用方(worker / --once 承载腿 / --explain),
 * 判据留在这里唯一一份(§0.6)。
 */
/** 调用方当场探测到的客户端状态:在跑/没在跑/未判定 + (可选)本机客户端当前登录的账号 uid */
export type ClientRunningState = {
  running: boolean | null
  activeUid?: string | null
}

/** 兼容旧调用面(只回 boolean|null)与新调用面(带回 activeUid 的对象)的唯一归一化出口 */
export function normalizeClientRunning(
  raw: boolean | null | undefined | ClientRunningState,
): ClientRunningState {
  if (raw === true || raw === false) return { running: raw, activeUid: null }
  if (raw && typeof raw === 'object') {
    const running = raw.running === true ? true : raw.running === false ? false : null
    const activeUid =
      typeof raw.activeUid === 'string' && raw.activeUid.trim() !== '' ? raw.activeUid.trim() : null
    return { running, activeUid }
  }
  return { running: null, activeUid: null }
}

function dateOrNullOf(v: Date | string | null | undefined): Date | null {
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v
  if (typeof v === 'string' && v.trim() !== '') {
    const d = new Date(v)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

export type KeepAliveForeverVerdict = {
  defer: boolean
  reason:
    | 'client-running-or-unjudged'
    | 'heartbeat-fresh'
    | 'client-stopped-and-heartbeat-stale'
    | 'client-holds-other-account'
    | 'defer-cap-exceeded'
}

type KeepAliveVerdictRow = {
  providerCode?: string
  uid?: string | null
  extraMetadata?: unknown
  lastRefreshAt?: Date | string | null
  createdAt?: Date | string | null
}

export function keepAliveForeverVerdictOf(
  row: KeepAliveVerdictRow,
  now: Date,
  clientRunning: boolean | null | undefined | ClientRunningState,
  env: NodeJS.ProcessEnv = process.env,
): KeepAliveForeverVerdict {
  const state = normalizeClientRunning(clientRunning)
  /** 单源判据:客户端是否真握着同一枚「轮换型」refresh_token(= 池抢刷会顶号)。 */
  const renewingClient = hasLocalRenewingClient(row.providerCode ?? '')
  let verdict: KeepAliveForeverVerdict
  // 按账号让位(2026-12-23 根治):本机客户端只替它**当前登录的那一枚 uid** 续期,
  // 池内同平台其他号它根本没握票 —— 过去按平台一刀切让位,16 枚号被 1 枚客户端连坐 9 天未续期。
  // 只有探测没给出 activeUid 时才退回按平台让位(方向仍是多让)。
  const activeUid = state.activeUid ?? null
  const rowUid = typeof row.uid === 'string' && row.uid.trim() !== '' ? row.uid.trim() : null
  if (renewingClient && activeUid && rowUid && activeUid !== rowUid) {
    verdict = { defer: false, reason: 'client-holds-other-account' }
  } else if (state.running === true && renewingClient) {
    verdict = { defer: true, reason: 'client-running-or-unjudged' }
  } else if (state.running !== false && renewingClient) {
    // 未判定时的默认方向必须是「多让」—— 但它只在「本机客户端手里也握着同一枚轮换型 rt」的
    // 平台上成立(判据单源 = hasLocalRenewingClient,不是 renewalPolicyOf 的开关值):
    // 让位会造成的不可逆损伤只有一种 —— 池抢刷把机主客户端顶下线;反过来,没有客户端握票的
    // 平台(workbuddy / codearts / zcode / opencode…)让位 = **永不续期**。
    // 2026-11-10 现读反例:workbuddy 三枚 forever 号 lastRefreshAt 停在 11-03/11-04,
    // 而探针表只有 trae/qoder/minimax ⇒ 恒 null ⇒ 恒让位 ⇒ token 12-03~12-09 到期后
    // 「安静地整批死亡」,与永久保活档的立因正相反。
    verdict = { defer: true, reason: 'client-running-or-unjudged' }
  } else {
    // 非轮换型平台(workbuddy/codearts/zcode…):客户端刷新不废池票(非共享轮换型 rt),
    // 故客户端在跑**不再让位** ⇒ 池离线续期,彻底消除对客户端进程的单点依赖。
    // 根治立因(2026-11-14):workbuddy forever 号原被上面「clientRunning===true 无条件让位」
    // 命中,续期全押在「客户端每 10 分钟回灌」那条脆弱腿上 —— 客户端一停/回灌一断即断源
    // (实测 11-13 两枚 workbuddy 401、会话回灌连续 breach)。改后客户端在不在都由池续期。
    const activeAt = clientActiveAtOf(row)
    verdict =
      activeAt !== null && now.getTime() - activeAt.getTime() < CLIENT_ACTIVE_TTL_MS
        ? { defer: true, reason: 'heartbeat-fresh' }
        : { defer: false, reason: 'client-stopped-and-heartbeat-stale' }
  }
  // 让位硬上限(2026-12-23):只要判定为让位,再看距上次成功续期多久 —— 超过上限就无视
  // 让位理由强制接管一次(客户端换了号/回灌断了/探测永远未判定,都不能把号无限期晾到死)。
  if (!verdict.defer) return verdict
  const capHours = keepaliveForeverDeferCapHours(env)
  if (capHours === null) return verdict
  const anchor = dateOrNullOf(row.lastRefreshAt) ?? dateOrNullOf(row.createdAt)
  if (anchor && now.getTime() - anchor.getTime() > capHours * 3600_000) {
    return { defer: false, reason: 'defer-cap-exceeded' }
  }
  return verdict
}

/**
 * client-first 且票尚未过期 ⇒ 本轮不许刷(刷了就是和客户端抢轮换);票已过期 ⇒ 兜底放行。
 * qoder(2027-01-01 起)不在 client-first 表内(renewalPolicyOf='server'),本函数直接放行:
 * 号池刷新器 refreshExpiring / recoverDown / keepalive 自己给 qoder 号续期,不再让位客户端。
 */
export function shouldDeferRefresh(
  row: {
    providerCode: string
    uid?: string | null
    tokenExpiresAt: Date | null
    extraMetadata?: unknown
    lastRefreshAt?: Date | string | null
    createdAt?: Date | string | null
  },
  now: Date,
  env: NodeJS.ProcessEnv = process.env,
  clientRunning?: boolean | null | ClientRunningState,
): boolean {
  if (keepAliveForeverOf(row)) {
    // 永久保活号不看 client-first 开关,看「调用方当场探到的客户端三态 + 心跳」(C 档,
    // 判据单源 = keepAliveForeverVerdictOf;缺省不传 = 未判定 = 让位,绝不因量不到而接管)。
    return keepAliveForeverVerdictOf(row, now, clientRunning, env).defer
  }
  if (renewalPolicyOf(row.providerCode, env) !== 'client-first') return false
  // 2026-12-08 对齐 main 判据(keepalive ⑨):普通 client-first 号**只按票面**让位,
  // 「客户端在跑」这一态不参与 —— 票已过期时必须兜底放行,否则客户端一停就再无续期;
  // 顶号风险由永久保活档(C 档)承担,不把兜底刷新一起让掉。
  return row.tokenExpiresAt !== null && row.tokenExpiresAt.getTime() > now.getTime()
}
/** 单轮最多处理的账号数(防刷新风暴打爆上游) */
const BATCH_LIMIT = 50
/** 单轮刷新/健康检查的并发上限(手写 worker pool,不引依赖) */
const SWEEP_CONCURRENCY = 5
/** 台账清理节流:两次 delete 至少间隔 24h(sweep 每 5 分钟一轮,不加节流会每分钟删) */
const USAGE_PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000
let lastUsagePurgeAt = 0
/** 巡检分布式锁:锁名 + 租约 TTL(10 分钟 ≥ 单轮最坏耗时;进程崩溃锁自愈,不阻塞下轮) */
export const SWEEP_LOCK_NAME = 'relay-account-pool-sweep'
const SWEEP_LOCK_TTL_MS = 10 * 60 * 1000

/**
 * 号池换票主控开关(2026-12-29 收紧为显式开启,单一真相源)。
 * WorkBuddy 等平台 refreshToken 是一次性轮换票:非生产进程与生产主控同时换票,
 * 后换的吃 401 并被上游吊销整族。仅显式 1/on/true/yes/enabled 允许换票;
 * 未设/0/false/off/no/disabled 一律从机只读;单测进程放行。
 */
export function accountPoolRefreshEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  const raw = (env.RELAY_ACCOUNT_POOL_SWEEP_ENABLED ?? '').trim().toLowerCase()
  if (['1', 'true', 'on', 'yes', 'enabled'].includes(raw)) return true
  if (['0', 'false', 'off', 'no', 'disabled'].includes(raw)) return false
  return env.VITEST === 'true' || env.NODE_ENV === 'test'
}
/**
 * 健康复检间隔:不仅 unknown 要复检,已在 healthy/degraded 的号也必须定期重验。
 * 2026-12-30 根治:此前阶段 2 只查 healthStatus='unknown',已标 healthy 的号永不复查,
 * 导致会话过期/401 的号在库里长期假绿(豆包 e7766e86、WorkBuddy b689ea8a 等)。现在
 * 所有可调度状态(healthy/unknown/degraded)且距上次健康检查超过 30 分钟(或从未检查)
 * 的启用未摘除号都进入复检;未判定仍按 30 分钟退避,不写 down。
 */
const HEALTH_RECHECK_MS = 30 * 60 * 1000

/**
 * 业务受限账号的降级观察期(2026-12-30 补:认证探针通过不等于能干活)。
 * 账号连续真实调用失败≥3 被转 degraded 后,30 分钟健康复检虽然探针成功,也不能立刻
 * 洗回 healthy —— 否则「探活通过→升回healthy→调度再撞墙→降温」每半小时循环一次。
 * 这里保留 degraded 2 小时,期间有健康候选时选号不会优先选它;到期后复检放行一次
 * 真实探测机会,若仍失败会重新进入降级。只写 extraMetadata,零迁移。
 */
export const DEGRADED_HEALTH_HOLD_MS = 2 * 60 * 60 * 1000
const DEGRADED_HOLD_UNTIL_KEY = 'degradedHoldUntil'

export function degradedHealthHoldDecision(
  row: { healthStatus?: string | null; consecutiveFailures?: number | null; extraMetadata?: unknown },
  nowMs: number,
  holdMs: number = DEGRADED_HEALTH_HOLD_MS,
): { hold: boolean; degradedHoldUntil?: string; clearHold?: boolean } {
  const meta =
    row.extraMetadata && typeof row.extraMetadata === 'object' && !Array.isArray(row.extraMetadata)
      ? (row.extraMetadata as Record<string, unknown>)
      : {}
  const rawHold = meta[DEGRADED_HOLD_UNTIL_KEY]
  const parsedHold = typeof rawHold === 'string' ? Date.parse(rawHold) : Number.NaN
  const hasHold = Number.isFinite(parsedHold)
  const recentlyFailed = (row.consecutiveFailures ?? 0) >= 3
  if (row.healthStatus !== 'degraded' || !recentlyFailed) {
    return { hold: false, ...(hasHold ? { clearHold: true } : {}) }
  }
  if (hasHold && parsedHold > nowMs) return { hold: true }
  if (hasHold) return { hold: false, clearHold: true }
  return { hold: true, degradedHoldUntil: new Date(nowMs + holdMs).toISOString() }
}

// ── 空闲保活(2026-10-26 立,遵循统一工程规范)──────────────
/** 默认窗口:距上次使用 ≥ 7 天即主动续票(上游清理闲置 refresh 会话前的安全边际) */
export const KEEPALIVE_DEFAULT_DAYS = 7
/** 单轮空闲保活上限(临期档之后执行,共用分布式锁;防刷新风暴打爆上游) */
export const KEEPALIVE_MAX_PER_SWEEP = 20

/**
 * 空闲保活窗口(天):`RELAY_ACCOUNT_KEEPALIVE_DAYS`
 * - 未设 → 默认 7 天;`0`/`off`/`false`/`disabled` → 整档关闭(返回 null);
 * - 非法值回落默认(失效方向是「照默认保活」,不是「静默关掉保活」)。
 */
export function keepaliveIdleDays(env: NodeJS.ProcessEnv = process.env): number | null {
  const raw = (env.RELAY_ACCOUNT_KEEPALIVE_DAYS ?? '').trim().toLowerCase()
  if (raw === '') return KEEPALIVE_DEFAULT_DAYS
  if (['0', 'off', 'false', 'disabled', 'disable'].includes(raw)) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : KEEPALIVE_DEFAULT_DAYS
}

/**
 * 空闲时钟(单源):上次被转发使用 与 上次成功刷新 取较新者;两者都没发生过则取入库时刻。
 *
 * 为什么必须并入 lastRefreshAt:若只看 lastUsedAt,一次保活刷新不会让账号退出空闲集
 * ⇒ 每 5 分钟一轮的 sweep 会把同一批闲置号反复续票,自己造出刷新风暴。刷新会写
 * lastRefreshAt → 时钟被拨回,天然获得一个完整窗口的静默期。
 */
export function accountIdleClock() {
  return sql`greatest(coalesce(${aiRelayAccountPool.lastUsedAt}, ${aiRelayAccountPool.createdAt}), coalesce(${aiRelayAccountPool.lastRefreshAt}, ${aiRelayAccountPool.createdAt}))`
}

/**
 * 永久保活号的刷新时钟(2026-11-21 立,机主「RT 应该自动续期,怎么还能依赖客户端」)。
 *
 * 只用「上次成功刷新」,**刻意不含 lastUsedAt**。原实现与 accountIdleClock 共用同一枚
 * `greatest(lastUsedAt, lastRefreshAt)` ⇒ 号被转发用得越勤,空闲时钟越新 ⇒ 24h 空闲永远不成立
 * ⇒ **保活永远不触发**。于是主力号从最后一次刷新起就再没人管,rt 一路闲置到上游回收,
 * 等 access 临期才去刷 —— 那时票已经死了。
 *
 * 实测(2026-11-21 现读):codearts 三枚 lastRefreshAt 停在 11-12(8 天)、trae 两枚停在 11-17
 * (3.5 天),最后全部在 token 到期那几分钟被判死;而 11-20 17:42 能刷成功的那批,恰恰是
 * 当时闲了 24h 以上的号。「保活只保闲号」与「永久保活」的立义正好相反。
 *
 * 取刷新时刻后语义回到本义:距上次成功刷新满窗口就续一次,与号忙不忙无关。
 * 普通档(7 天空闲窗)仍用 accountIdleClock —— 那一档的用意就是「闲置才管」,不该跟着改。
 */
export function accountRefreshClock() {
  return sql`coalesce(${aiRelayAccountPool.lastRefreshAt}, ${aiRelayAccountPool.createdAt})`
}

/**
 * 空闲保活的 where(导出供镜像测试锁形状):启用 + 未摘除 + 未判死 + 能自救续票,
 * 且**普通档**空闲时钟早于窗口;永久保活档改用「刷新时钟」(accountRefreshClock,不含 lastUsedAt,
 * 见其头注)早于 forever 窗口 —— 「闲置才管」只适用于普通号,永久保活号忙时也必须续。
 * 不要求 tokenExpiresAt —— 临期档管「将过期」,这一档专管「闲置/该续期」;
 * 两档都汇进 refreshOne 的同一把失败计数,不各写一份摘除口径。
 *
 * 为什么窗口边界要显式绑 ISO 串 + `::timestamptz`(2026-10-28 生产实测):
 * `lt(column, Date)` 由列类型的 mapToDriverValue 把 Date 转成驱动能吃的形式,可这里左边是
 * 裸 `sql` 片段(`accountIdleClock()`),没有列可推断 ⇒ drizzle 把 Date 原样丢给 postgres.js,
 * 后者只收款 string/Buffer/ArrayBuffer,直接抛 `ERR_INVALID_ARG_TYPE: Received an instance
 * of Date`。症状不是「查错行」而是**整个 sweep 在步骤 1.5 抛死**:job 每 5 分钟失败一次,
 * 后面的 unknown 定级 / down 恢复 / 签到对账全部不再执行 —— 保活档自己把巡检打死。
 * 绑定形态改成字符串 + 显式转换后,值仍是同一个时刻,驱动也不再挑类型。
 *
 * 第二把 cutoff(2026-10-31 永久保活档):登记了 `keepAliveForever` 的号用远窄于普通号的
 * 空闲窗口(默认 24h)续票 —— 它不能等 7 天,因为机主已经没有「掉线后重新验证码登录」这条
 * 退路。给 `foreverCutoff` 为空/undefined 时形状与历史完全一致(普通号窗口不变、也不看 jsonb)。
 */
export function keepaliveIdleWhere(cutoff: Date, foreverCutoff?: Date) {
  const guards = [
    eq(aiRelayAccountPool.isEnabled, true),
    eq(aiRelayAccountPool.tempUnschedulable, false),
    inArray(aiRelayAccountPool.healthStatus, [...ACCOUNT_SCHEDULABLE_HEALTH_STATES]),
    recredentialableCondition(),
  ]
  const standardIdle = lt(accountIdleClock(), sql`${cutoff.toISOString()}::timestamptz`)
  if (!foreverCutoff) return and(...guards, standardIdle)
  return and(
    ...guards,
    or(
      standardIdle,
      and(
        keepAliveForeverCondition(),
        // 永久保活动档用「刷新时钟」而不是「空闲时钟」:号天天被转发也照续(§ 见 accountRefreshClock 头注)。
        lt(accountRefreshClock(), sql`${foreverCutoff.toISOString()}::timestamptz`),
      ),
    ),
  )
}

/**
 * 余额守护摘除的永久保活号续期候选面(2026-12-28 立)。
 *
 * 立因:qoder-pool-balance.ts 由 pool-local-agent 的 qoder-balance-guard 腿每 30 分钟跑一次
 * (2027-01-01 迁入守护进程,原计划任务已退役),把低余额号写 `temp_unschedulable=true`
 * + `extraMetadata.qoderBalanceGuard.reason='low-balance'` 以挡住调度流量。
 * 但 keepaliveIdleWhere/expiringRefreshWhere 都要求 `temp_unschedulable=false`,
 * 导致这些永久保活号被挡在续期门外 → refreshToken 不再轮换 → 2027-01-06~15 陆续到期。
 * 余额守护只该控制「能不能接流量」,不该控制「要不要续期」。
 *
 * 这里只给余额守护自己打的标记开口(必须同时满足 keepAliveForever=true 且
 * qoderBalanceGuard.reason='low-balance'):人工 temp 拆除仍不得被自动通道撤旗,
 * refreshOne 成功回写也因 isManuallyUnschedulable 不会清掉 temp,调度继续屏蔽。
 */
export function balanceGuardKeepaliveWhere(cutoff: Date) {
  return and(
    eq(aiRelayAccountPool.isEnabled, true),
    eq(aiRelayAccountPool.tempUnschedulable, true),
    inArray(aiRelayAccountPool.healthStatus, [...ACCOUNT_SCHEDULABLE_HEALTH_STATES]),
    recredentialableCondition(),
    keepAliveForeverCondition(),
    sql`jsonb_typeof(${aiRelayAccountPool.extraMetadata}->'qoderBalanceGuard') = 'object' and ${aiRelayAccountPool.extraMetadata}->'qoderBalanceGuard'->>'reason' = 'low-balance'`,
    lt(accountRefreshClock(), sql`${cutoff.toISOString()}::timestamptz`),
  )
}

/**
 * 永久保活解摘区(2026-10-31 立;2026-11-15 叠加判死闸门)。
 *
 * 下方判死码清单与 revive 闸门是 §0.6 单一真相源(config/relay-irreversible-verdicts.json):
 * 上游已明确判死的号不再进解摘动作(否则每 6h 拿死票再撞一次上游鉴权、失败累计到 3 再摘,
 * 无限循环)。revive 动作只叠加排除,keepAliveReviveWhere 的既有 where 语义一字不动。
 *
 * 为什么需要这一档:`refreshOne` 连续失败 3 次会置 `tempUnschedulable=true`,而四档候选
 * 全部要求未摘除 ⇒ 摘除对普通号是「停止打上游、等 admin 看一眼」,对「登不回来」的号是
 * **永久死亡**。这里把摘除改回它名字本来的含义(临时):退避窗之后自动解摘、再给一次机会。
 * 摘除本身保留 —— 去掉它就变成坏票每 5 分钟死撞鉴权点,那正是本仓反复点名的封号前兆型。
 */
// ── 上游「不可逆判死码」单一真相源(2026-11-15 立;与 scripts 侧同读 config JSON) ──────
// §0.6:判据全仓只许一份。清单下沉在 config/relay-irreversible-verdicts.json(语言无关
// 数据),mjs 侧(scripts/relay-account-keepalive.mjs)与本 ts 侧都从它编译 RegExp ——
// 谁都不许再抄一份正则字面量。命中即「上游已明确判死」,不是「本轮抖动」。
// 5xx / 网络超时 / 裸 401 / 403 / 429 一律不算判死(反向牙:别一刀切静默所有失败)。

type IrreversibleVerdict = {
  readonly id: string
  readonly provider: string
  readonly pattern: RegExp
}

// src/services 与 dist/services 到仓库根同为 4 层(与 i18n-outbound.ts 同一把相对尺),
// tsc 编译前后同一个相对位 ⇒ 不依赖构建产物、不改 tsconfig、不新增 workspace 包。
const VERDICTS_JSON_URL = new URL(
  '../../../../config/relay-irreversible-verdicts.json',
  import.meta.url,
)

function loadIrreversibleVerdicts(): readonly IrreversibleVerdict[] {
  const raw = JSON.parse(readFileSync(fileURLToPath(VERDICTS_JSON_URL), 'utf8')) as Array<{
    id: string
    provider: string
    pattern: string
    flags?: string
  }>
  return Object.freeze(
    raw.map((v) =>
      Object.freeze({
        id: v.id,
        provider: v.provider,
        pattern: new RegExp(v.pattern, v.flags ?? ''),
      }),
    ),
  )
}

/**
 * 判死码清单(冻结;与 mjs 侧 IRREVERSIBLE_VERDICTS 同形:3 条、每项 pattern 为 RegExp)。
 *
 * 2026-11-15 移除 doubao-712012001(清单 4 → 3):doubao-adapter.ts:220-225 有代码级硬
 * 反例 —— `712012001 登录校验不合法` 可能只是 ttwid 票被错套成 sessionid 键名,同一枚票
 * 改键名后 status_code=0 判活通过,根本不是账号死亡;且 doubao 的
 * isRefreshableProviderCode 恒 false(空壳),移除后不会退回「拿死票空撞刷新」的循环。
 * 清单是纯数据(config JSON),理由只写在两侧消费端注释与提交信息里,不进 JSON。
 */
export const IRREVERSIBLE_VERDICTS = loadIrreversibleVerdicts()

/**
 * 留痕键名的 SQL 字面量(单源 = TERMINAL_VERDICT_KEY,sql.raw 内联)。
 * 绝不写成 sql`... - '${TERMINAL_VERDICT_KEY}'`:那样 ${} 会被 drizzle 当成绑定参数
 * 占位符却又嵌在 SQL 字符串引号里,生成 `- '$1'` 这种既非法又删不掉键的表达式。
 */
const TERMINAL_VERDICT_KEY_SQL = sql.raw(`'${TERMINAL_VERDICT_KEY}'`)

/**
 * 原子删留痕键:coalesce(extra_metadata,'{}'::jsonb) - 'terminalVerdict'。
 * 解摘成功与换票成功两处共用;jsonb - text 只摘这一个键,并发下不会整对象覆盖丢掉
 * keepalive / checkinSync / sessionTemplate 等别的键(§0.6)。
 */
function terminalVerdictRemovalPatch() {
  return sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) - ${TERMINAL_VERDICT_KEY_SQL}`
}

/** 命中的判死码 id;未命中(可逆失败/无错误信息)返回 null。兼容 snake/camel 两种字段名。 */
export function irreversibleVerdictOf(
  row: { lastErrorMessage?: unknown; last_error_message?: unknown } | null | undefined,
): string | null {
  const msg = String(row?.lastErrorMessage ?? row?.last_error_message ?? '')
  if (!msg) return null
  for (const v of IRREVERSIBLE_VERDICTS) {
    if (v.pattern.test(msg)) return v.id
  }
  return null
}

export function isTerminalFailure(
  row: { lastErrorMessage?: unknown; last_error_message?: unknown } | null | undefined,
): boolean {
  return irreversibleVerdictOf(row) !== null
}

/**
 * 解摘闸门(JS 层叠加排除,2026-11-15 立 / 同日补「新票已进池」半格):从
 * keepAliveReviveWhere 取回的候选里剔除判死行 —— **不删闸门,只补新证据这半格**。
 *
 * 判据单源 = relay-credential-revival.shouldReviveTerminal:行有判死留痕 ∧ 当前
 * credVersion > 留痕里的版本(refreshOne 成功换票 / 六条会话回灌腿 / importAccounts
 * 覆盖导入 / 镜像 pull 采纳客户端 rt 四者都令 credVersion + 1)⇒ 新票已到池,放行解摘;
 * 版本没变 / 倒退 / 无留痕 / 留痕坏 ⇒ 继续静默(否则退回「每 6h 拿死票空撞上游」的循环)。
 *
 * 只叠加、不重写任何既有 where 语义(含 recredentialableCondition);可逆行照常放行。
 * 泛型交叉 RevivalEvidenceRow 以容纳 credVersion / extraMetadata 两列 —— 取不到这两列时
 * shouldReviveTerminal 恒 false,等于没修,故 reviveKeepAliveForeverAccounts 的 select 必带。
 */
export function revivableCandidatesOf<
  T extends {
    lastErrorMessage?: unknown
    last_error_message?: unknown
    cookiesEnc?: unknown
  } & RevivalEvidenceRow,
>(rows: readonly T[]): T[] {
  return rows.filter((r) => {
    // 当前凭据的 RT 已被上游判死(rtDeadAt 台账在当下版本仍成立)⇒ 不管有没有 cookie 都别再解摘:
    // 每 0.5h 解摘 → 401 → 再摘 = 反复拿死票撞上游鉴权点(封号前兆),2026-12-23 实测 5 个号
    // 整天被这条 cookie 短退避拉扯。credVersion 前进(新凭据)或换票成功清标后自动放行。
    if (rtDeadAtCurrentCredential(r as { extraMetadata?: unknown; credVersion?: number | null })) {
      return false
    }
    if (!isTerminalFailure(r)) return true
    // 2026-12-07 永久保活 v2:cookie 换票型平台(Trae)的独立证据链还在时,
    // 不因 RT 判死就把它永久钉死;按退避窗口放回候选,让 cookie 通道再试一次。
    if (r.cookiesEnc !== null && r.cookiesEnc !== undefined) return true
    return shouldReviveTerminal(r)
  })
}

/**
 * 摘除来源标记(2026-11-13 F-647,2026-11-16 与判死闸门同版共存):`extraMetadata.unschedulableSource`。
 *
 * 立因:`tempUnschedulable` 一列同时承载巡检自动摘除与管理员人工止血,而巡检的成功
 * 回写无脑写 `tempUnschedulable=false` ⇒ 人工摘除的号会在 5 分钟内被下一轮换票顺手
 * 撤销,止血失效。来源标记落进既有 jsonb 列(不新增 schema):管理面人工摘除写
 * `'manual'`,巡检自动摘除写 `'auto'`。历史行没有标记,按「未达自动摘除失败阈值」
 * 反推为人工 —— 自动摘除必然累计到 REFRESH_FAILURE_LIMIT。
 */
export const UNSCHEDULABLE_SOURCE_KEY = 'unschedulableSource'
export type UnschedulableSource = 'manual' | 'auto'

/** 读来源标记:只认两个合法字面量;缺失/坏形态 ⇒ null(不宽松转换)。 */
export function unschedulableSourceOf(row: {
  extraMetadata?: unknown
}): UnschedulableSource | null {
  const meta = row.extraMetadata
  if (meta === null || typeof meta !== 'object' || Array.isArray(meta)) return null
  const raw = (meta as Record<string, unknown>)[UNSCHEDULABLE_SOURCE_KEY]
  return raw === 'manual' || raw === 'auto' ? raw : null
}

/**
 * 这枚号的摘除是不是人工做的(唯一判据)。
 * 人工摘除只能由人解除;换票成功、永久保活解摘等自动通道一律不得撤旗。
 */
export function isManuallyUnschedulable(row: {
  tempUnschedulable?: boolean | null
  refreshFailureCount?: number | null
  extraMetadata?: unknown
}): boolean {
  if (row.tempUnschedulable !== true) return false
  const source = unschedulableSourceOf(row)
  if (source === 'manual') return true
  if (source === 'auto') return false
  return (row.refreshFailureCount ?? 0) < REFRESH_FAILURE_LIMIT
}

/**
 * 「自动摘除」的 SQL 判据:只有巡检自己摘的号才允许被自动解摘/恢复。
 * 缺标记的历史行只有在失败计数达到自动摘除阈值时才当作自动摘除。
 */
function autoUnschedulableCondition() {
  return and(
    eq(aiRelayAccountPool.tempUnschedulable, true),
    or(
      sql`${aiRelayAccountPool.extraMetadata}->>'unschedulableSource' = 'auto'`,
      and(
        sql`${aiRelayAccountPool.extraMetadata}->>'unschedulableSource' is null`,
        gte(aiRelayAccountPool.refreshFailureCount, REFRESH_FAILURE_LIMIT),
      ),
    ),
  )
}

export function keepAliveReviveWhere(before: Date, opts?: { cookieOnly?: boolean }) {
  return and(
    keepAliveForeverCondition(),
    // F-647:解摘只吃「自动摘除」;人工止血的号由人解除,自动通道不得撤旗。
    autoUnschedulableCondition(),
    // 2026-11-12 补「解摘的前提是解摘后真能续上」:
    // 无 refreshToken 且无 cookie 的号,解摘后既进不了临期刷新(expiringRefreshWhere)、
    // 也进不了 down 恢复(downRecoveryWhere)——两档候选都要求 recredentialableCondition。
    // 于是解摘纯属空转:每 6h 写一次库、把 lastErrorMessage 冲成「自动解摘」、白造一次
    // 跨环境同步,而号依旧 down。判据复用既有单源(§0.6),不另写第二份。
    // 反例现场:workbuddy 三枚(14f939c3-889b / auto:1421991245… / auto:cb69a7be695d…)
    // 均 refresh_token_enc IS NULL ∧ cookies_enc IS NULL,上游 401 后永久刷不动。
    recredentialableCondition(),
    // 2026-12-07 永久保活 v2:cookie 换票型平台单独一档,不走 6h 长退避 ——
    // cookie 还在就说明还有独立续命通道,30 分钟就可以再试一次。
    ...(opts?.cookieOnly ? [isNotNull(aiRelayAccountPool.cookiesEnc)] : []),
    lt(aiRelayAccountPool.updatedAt, sql`${before.toISOString()}::timestamptz`),
  )
}

/**
 * 解摘「永久保活却被自动摘除」的号(2026-10-31 立)。返回解摘枚数;0 = 本轮无事发生。
 *
 * 只做数据面动作(解摘 + 失败计数归零 + 留痕;健康态刻意不动,见下方注),
 * 不发信 —— 到人通知由承载腿(scripts/relay-account-keepalive.mjs)按汇总结论走
 * 唯一出口 notify-deploy-failure.ts(§5e / 守门 81:服务层不自拼 SMTP)。
 */
export async function reviveKeepAliveForeverAccounts(
  now: Date = new Date(),
  backoffHours: number = KEEPALIVE_FOREVER_REVIVE_BACKOFF_HOURS,
  opts?: { cookieOnly?: boolean },
): Promise<
  Array<{ id: string; uid: string; providerCode: string; lastErrorMessage: string | null }>
> {
  const before = new Date(now.getTime() - backoffHours * 60 * 60 * 1000)
  const stale = await dbRead
    .select({
      id: aiRelayAccountPool.id,
      uid: aiRelayAccountPool.uid,
      providerCode: aiRelayAccountPool.providerCode,
      lastErrorMessage: aiRelayAccountPool.lastErrorMessage,
      // 解摘闸门要读这两列判「判死后新票是否已进池」(§0.6 单源):不带则
      // shouldReviveTerminal 恒 false,等于没修。
      credVersion: aiRelayAccountPool.credVersion,
      extraMetadata: aiRelayAccountPool.extraMetadata,
      // cookie 换票型平台的独立证据链:有它就不把 RT 判死钉成永久终态。
      cookiesEnc: aiRelayAccountPool.cookiesEnc,
    })
    .from(aiRelayAccountPool)
    .where(keepAliveReviveWhere(before, opts))
    .limit(KEEPALIVE_MAX_PER_SWEEP)
  // 叠加排除(2026-11-15 立 / 补新证据半格,§0.6 判死码单源):无新证据的判死行不再进
  // 解摘动作 —— 它们保持 tempUnschedulable=true ∧ refreshFailureCount>=LIMIT,四档候选
  // 全部看不到 ⇒ 根治「每 6h 拿死票再撞一次鉴权」的无限循环。而「判死留痕 ∧ credVersion
  // 已前进」的行 = 客户端重登后新票已进池,闸门放行解摘并原子清留痕(见 .set 的 extraMetadata)。
  // 排除落在 where 取回候选之后的 JS 层:正则判据只有 config JSON 一份,SQL 里再抄
  // 一遍 !~* 正则就是第二份真相源(§0.6 禁);既有 where 语义一字不动(只叠加、不重写)。
  const candidates = revivableCandidatesOf(stale)
  // F-654:只把「写库成功」的行返回给调用方记「已解摘 N 个」。此前把查到的候选行
  // 全量返回且吞掉写失败,DB 抖动时日志谎报成功、账号实际仍被摘且每轮重复失败无告警。
  const revived: typeof stale = []
  let failed = 0
  for (const row of candidates) {
    try {
      await db
        .update(aiRelayAccountPool)
        .set({
          tempUnschedulable: false,
          refreshFailureCount: 0,
          // 刻意**不写** healthStatus:解摘的语义是「解除调度封锁」,不是「判它健康」。
          // 保留 down 反而更正确 —— downRecoveryWhere 不看健康白名单,会立刻按再凭证通道重试,
          // 刷成功时由 refreshOne 把 down 收回 unknown(既有口径),失败则继续累计并再摘。
          // 2026-11-01 实测:凭空写 unknown 会把这条既有不变量洗掉,还与既有测试
          // 「按 healthStatus 键存在性识别健康写入」的选取器撞形,把定级读数顶成解摘留痕。
          lastErrorMessage: `永久保活自动解摘(摘除满 ${backoffHours}h,重新纳入续期):前因 ${(row.lastErrorMessage ?? '未知').slice(0, 200)}`,
          updatedAt: now,
          // 解摘成功即原子摘掉判死留痕键(jsonb - text,不整对象覆盖):留痕不摘会让下一轮
          // 解摘继续拿旧版本比,形成假阳性(§0.6 单源表达式 = terminalVerdictRemovalPatch)。
          extraMetadata: terminalVerdictRemovalPatch(),
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      revived.push(row)
    } catch (e) {
      failed += 1
      logger.warn('[relay-account-pool] 永久保活自动解摘写库失败(不计入已解摘)', {
        providerCode: row.providerCode,
        uid: row.uid,
        error: e instanceof Error ? e.message.slice(0, 200) : String(e),
      })
    }
  }
  if (failed > 0) {
    logger.warn('[relay-account-pool] 永久保活自动解摘部分失败', {
      failed,
      total: candidates.length,
    })
  }
  return revived
}

/**
 * access token 仍可用的宽限期(2026-12-07 永久保活 v2)。
 *
 * 上游拒收 refresh token 只证明「续期票死了」,不证明「手里的访问票死了」。
 * 只要 JWT exp 还在未来且超过这段宽限,这枚号现在仍能正常服务 —— 此时把
 * tokenExpiresAt 收敛成失败时刻并 down/temp 摘除,就是把活号误杀。
 */
export const ACCESS_TOKEN_ALIVE_GRACE_MS = 10 * 60 * 1000

/**
 * 从访问票自身读真实到期时刻(JWT exp)。
 *
 * 号池的 token_expires_at 列会被 authRejected 收敛成失败时刻(弱证据),
 * 而 JWT exp 是票面自带的事实;有 JWT 时以票面为准。非 JWT / 解析失败 ⇒ null,
 * 由调用方回落到 token_expires_at,绝不猜一个假未来。
 */
export function accessTokenExpiryOf(token: string | null | undefined): Date | null {
  if (typeof token !== 'string') return null
  const parts = token.split('.')
  if (parts.length !== 3) return null
  const payloadPart = parts[1]
  if (!payloadPart) return null
  try {
    const payload = JSON.parse(
      Buffer.from(payloadPart.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'),
    ) as { exp?: unknown }
    const exp = Number(payload?.exp)
    if (!Number.isFinite(exp) || exp <= 0) return null
    const at = new Date(exp * 1000)
    return Number.isNaN(at.getTime()) ? null : at
  } catch {
    return null
  }
}

/**
 * 「RT 死了、访问票还活着」的号恢复可调度(2026-12-07 永久保活 v2)。
 *
 * 这是 access-token-first 的第二半:refreshOne 的失败分支只保证「下一次失败不误杀」,
 * 但已经被旧逻辑摘掉的号不会自己回来(revive 要等 6h 且要 credVersion 前进)。
 * 本函数在每轮巡检早期扫一遍「永久保活 + 自动摘除 + 健康 down」的号,从加密凭据里
 * 解出访问票 JWT exp:只要 exp 还超过宽限期,就把它放回调度池(degraded)并把到期列
 * 恢复成票面真实 exp。不制造新票、不 bump credVersion —— 这不是「新凭据进池」,
 * 只是承认旧访问票还能用;真正的换票仍由 refresh/reauth 腿负责。
 *
 * 只吃自动摘除(autoUnschedulableCondition),人工止血的号一颗字节都不动。
 */
/**
 * 「访问票恢复可调度」是否被已有拒收硬证据挡住(2026-12-23 立,纯函数)。
 * token_expires_at 已被上游 401 收敛到当下或更早 ⇒ 这张访问票已被判死,JWT 自报 exp 不能推翻它,
 * 不许再把它放回调度池(否则恢复→401→摘除→解摘 无限拉扯)。
 */
export function restoreAccessTokenAliveBlockedByRejection(
  row: { tokenExpiresAt?: Date | null },
  now: Date,
): boolean {
  const at = row.tokenExpiresAt instanceof Date ? row.tokenExpiresAt : null
  return at !== null && at.getTime() <= now.getTime()
}

export async function restoreAccessTokenAliveAccounts(
  now: Date = new Date(),
): Promise<Array<{ id: string; uid: string; providerCode: string; aliveUntil: string }>> {
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        keepAliveForeverCondition(),
        eq(aiRelayAccountPool.isEnabled, true),
        autoUnschedulableCondition(),
        inArray(aiRelayAccountPool.healthStatus, ['down', 'degraded']),
      ),
    )
    .limit(KEEPALIVE_MAX_PER_SWEEP)
  const restored: Array<{ id: string; uid: string; providerCode: string; aliveUntil: string }> = []
  for (const row of rows) {
    // 死号不再放回调度池(2026-12-23):判据单源 = restoreAccessTokenAliveBlockedByRejection。
    // 此前只认 JWT exp,把上游已吊销的号反复「恢复可调度 → 业务 401 → 记账判死 → 解摘」拉扯
    // (5 个 Trae 号 12-22 全天如此)。
    if (restoreAccessTokenAliveBlockedByRejection(row, now)) continue
    // RT 判死标记在当下版本仍成立 ⇒ 不再恢复可调度(否则恢复→401→摘除→解摘无限循环)。
    if (rtDeadAtCurrentCredential(row)) continue
    let token = ''
    try {
      token = decryptAccountCredentials(row).token ?? ''
    } catch {
      continue
    }
    const aliveUntil = accessTokenExpiryOf(token)
    if (!aliveUntil || aliveUntil.getTime() <= now.getTime() + ACCESS_TOKEN_ALIVE_GRACE_MS) {
      continue
    }
    try {
      // CAS 到 credVersion:若期间别的路径已换票/重登,本次恢复结论作废,绝不覆盖新票。
      const applied = await db
        .update(aiRelayAccountPool)
        .set({
          tempUnschedulable: false,
          healthStatus: 'degraded',
          tokenExpiresAt: aliveUntil,
          refreshFailureCount: 0,
          lastErrorMessage: `存量 access token 仍有效至 ${aliveUntil.toISOString()};refresh token 已失效,等待静默重授权`,
          updatedAt: now,
          // 旧判死留痕必须摘掉:它记的是「RT 终局」,但本行现在按访问票继续服务;
          // 留着会让 revivableCandidatesOf 继续把它当判死行排除在救援之外。
          // RT 死亡事实另存 keepalive.rtDeadAt,不丢证据。
          extraMetadata: sql`${terminalVerdictRemovalPatch()} || jsonb_build_object(
            'keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) || jsonb_build_object(
              'rtDeadAt', ${now.toISOString()}::text,
              'rtDeadCredVersion', ${row.credVersion}::int,
              'accessTokenAliveUntil', ${aliveUntil.toISOString()}::text,
              'accessTokenRestoredAt', ${now.toISOString()}::text
            )
          )`,
        })
        .where(
          and(
            eq(aiRelayAccountPool.id, row.id),
            eq(aiRelayAccountPool.credVersion, row.credVersion),
          ),
        )
        .returning({ id: aiRelayAccountPool.id })
      if (applied.length === 0) continue
      restored.push({
        id: row.id,
        uid: row.uid,
        providerCode: row.providerCode,
        aliveUntil: aliveUntil.toISOString(),
      })
    } catch (e) {
      logger.warn('[relay-account-pool] 访问票恢复可调度写库失败', {
        accountId: row.id,
        providerCode: row.providerCode,
        error: e instanceof Error ? e.message.slice(0, 200) : String(e),
      })
    }
  }
  return restored
}

/**
 * 健康结果 → 持久化状态(唯一口径:巡检 / 管理面 / 导入 CLI 共用)。
 * indeterminate 保留 unknown,严禁写 down —— 「取不到」不等于「凭据失效」。
 */
export function healthStatusOf(outcome: {
  ok: boolean
  indeterminate?: boolean
}): 'healthy' | 'down' | 'unknown' {
  if (outcome.ok) return 'healthy'
  return outcome.indeterminate === true ? 'unknown' : 'down'
}

export interface AccountPoolSweepResult {
  refreshed: number
  refreshFailed: number
  refreshSkipped: number
  /**
   * 空闲保活命中的候选账号数(2026-10-26 立,遵循统一工程规范)。
   * 成功/失败另计进 refreshed/refreshFailed;本键只答「这一轮有多少号被闲置窗口捞出续票」。
   */
  keepalive: number
  healthChecked: number
  /** 检查或落库失败数(含 CAS 落空):与 healthChecked 互斥,两者之和 = 本轮实际尝试数 */
  healthFailed: number
  healthRecovered: number
  // O64 checkinReconcile/checkinRetry 两键不得进产出面(2026-10-24 定案 099b843,由
  // apps/api/tests/relay-account-pool-sweep-result.test.ts 三例钉住):①两条分支必须同键集,
  // 跳过分支无对账可发;②产出面只允许标量,对象键消费面不解码。要加回来的合法顺序 =
  // 消费面(worker)先写真读取 → 产出面同批加键 → 白名单同批登记,三者缺一即红。
  // 调用接线保留(价值在真跑),明细走调度日志。
  /** true = 分布式锁被其他实例持有,本轮整体跳过(多实例不重复 sweep) */
  skipped: boolean
  /**
   * 池内已登记 refresh_expires_at 的最早到期时刻(ISO 8601);null = 没有任何可判定行。
   * 该列只在适配器真实回传 refreshExpiresIn 时写入,**null 不代表「永不失效」**,
   * 只代表「未知/尚未回填」,不得据此判绿。
   */
  refreshExpiresAt: string | null
  /**
   * refresh 绝对寿命提前预警:最早到期 < 7 天(REFRESH_EXPIRY_WARN_MS)时的明确 warn 级结论;
   * null = 未命中。这是号池「再过几天整批无法续票」的提前可见信号。
   */
  refreshExpiryWarn: string | null
  /**
   * 永久保活让位计数(2026-11-10 C 档):本轮有多少枚 keepAliveForever 号因「客户端在跑/
   * 未判定」或「心跳仍新鲜」而让位未刷。让位不得静默(§0.10)——总数进本读数面,
   * 逐枚原因进调度日志(两分支同键集 + 全标量契约由 relay-account-pool-sweep-result.test.ts 钉)。
   */
  foreverDeferred: number
  /**
   * 号池 qoder 刷新腿本轮读数(2027-01-01 立):qoder 移出 client-first 后由号池刷新器
   * 自己续期;worker 把它们写进 `.ihui-agent/state/relay-account-pool-qoder-refresh.json`
   * 供 `check-qoder-session-sync-task.mjs` 的 `leg_state` 判「最近一次成功时间/结果」。
   * 与 refreshed/refreshFailed 同源口径(同一 refreshOneOutcome 返回值),只按平台分账。
   */
  qoderRefreshed: number
  qoderRefreshFailed: number
  /**
   * 号池 workbuddy 刷新腿本轮读数(2027-01-02 立):与 qoder 同一个读数口径(号池刷新器
   * 续期,本机客户端为可选回灌源、一键写回硬禁用);worker 写进
   * `.ihui-agent/state/relay-account-pool-workbuddy-refresh.json` 供 workbuddy 哨兵的
   * `leg_state` 判「最近一次成功时间/结果」。
   */
  workbuddyRefreshed: number
  workbuddyRefreshFailed: number
}

/**
 * 号池 qoder 刷新腿状态件(2027-01-01 立,qoder 移出 client-first 的配套)。
 * worker 每轮 sweep 后把它写到 `.ihui-agent/state/relay-account-pool-qoder-refresh.json`,
 * `scripts/check-qoder-session-sync-task.mjs` 的 `leg_state` 据它判「最近一次成功时间/结果」。
 *
 * 纯推演规则(本函数是唯一一份,worker 只负责读写文件):
 *  - `at` 每轮 sweep 都刷新(含无候选的 idle 轮与锁被占的跳过轮)⇒ 判腿是否停摆;
 *  - `refreshed`/`failed` 只记本轮 qoder 号的刷新成功/失败枚数(来自 sweep 产出面分平台计数);
 *  - `lastResult`/`lastSuccessAt`/`lastFailureAt`/`consecutiveFailedSweeps` 只在本轮确有
 *    qoder 刷新尝试(refreshed+failed>0)时推进:idle 轮不覆盖上次结果、也不清零连续失败
 *    (失败轮之后的 idle 不能把故障洗成「无结论」);
 *  - `failed>0` 记一次连续失败;连续两轮失败由哨兵判 breach,单轮失败判 unjudged(防瞬时误报)。
 */
export type RefreshLegStateBase = {
  version: 1
  providerCode: 'qoder' | 'workbuddy'
  at: string
  refreshed: number
  failed: number
  lastResult: 'ok' | 'failed' | null
  lastSuccessAt: string | null
  lastFailureAt: string | null
  consecutiveFailedSweeps: number
}
export type QoderRefreshLegState = RefreshLegStateBase & { providerCode: 'qoder' }
export type WorkbuddyRefreshLegState = RefreshLegStateBase & { providerCode: 'workbuddy' }
const isoTimeOrNull = (v: unknown): string | null =>
  typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null

/** 两平台共用同一份推演判据(只按平台名与计数入参分账,不另写第二套)。 */
function nextProviderRefreshLegState(
  prev: unknown,
  refreshedRaw: unknown,
  failedRaw: unknown,
  providerCode: 'qoder' | 'workbuddy',
  nowMs: number,
): RefreshLegStateBase {
  const at = new Date(nowMs).toISOString()
  const p =
    prev && typeof prev === 'object' && !Array.isArray(prev)
      ? (prev as Record<string, unknown>)
      : {}
  const rRaw = Number(refreshedRaw)
  const fRaw = Number(failedRaw)
  const refreshed = Number.isFinite(rRaw) && rRaw > 0 ? Math.floor(rRaw) : 0
  const failed = Number.isFinite(fRaw) && fRaw > 0 ? Math.floor(fRaw) : 0
  let lastResult: RefreshLegStateBase['lastResult'] =
    p.lastResult === 'ok' || p.lastResult === 'failed' ? p.lastResult : null
  let lastSuccessAt = isoTimeOrNull(p.lastSuccessAt)
  let lastFailureAt = isoTimeOrNull(p.lastFailureAt)
  let consecutiveFailedSweeps =
    Number.isFinite(Number(p.consecutiveFailedSweeps)) && Number(p.consecutiveFailedSweeps) > 0
      ? Math.floor(Number(p.consecutiveFailedSweeps))
      : 0
  if (refreshed > 0 || failed > 0) {
    if (failed > 0) {
      lastResult = 'failed'
      lastFailureAt = at
      if (refreshed > 0) lastSuccessAt = at
      consecutiveFailedSweeps += 1
    } else {
      lastResult = 'ok'
      lastSuccessAt = at
      consecutiveFailedSweeps = 0
    }
  }
  return {
    version: 1,
    providerCode,
    at,
    refreshed,
    failed,
    lastResult,
    lastSuccessAt,
    lastFailureAt,
    consecutiveFailedSweeps,
  }
}

export function nextQoderRefreshLegState(
  prev: unknown,
  result: { qoderRefreshed?: unknown; qoderRefreshFailed?: unknown },
  nowMs: number,
): QoderRefreshLegState {
  return nextProviderRefreshLegState(
    prev,
    result?.qoderRefreshed,
    result?.qoderRefreshFailed,
    'qoder',
    nowMs,
  ) as QoderRefreshLegState
}

export function nextWorkbuddyRefreshLegState(
  prev: unknown,
  result: { workbuddyRefreshed?: unknown; workbuddyRefreshFailed?: unknown },
  nowMs: number,
): WorkbuddyRefreshLegState {
  return nextProviderRefreshLegState(
    prev,
    result?.workbuddyRefreshed,
    result?.workbuddyRefreshFailed,
    'workbuddy',
    nowMs,
  ) as WorkbuddyRefreshLegState
}

function ctxOf(row: AiRelayAccountPool, credentials: AccountCredentials): AdapterAccountContext {
  return { row, credentials }
}

/**
 * 由上游回传的 refreshExpiresIn(相对秒)算出 refresh_token 绝对到期时刻。
 * 缺失/非数/非正 ⇒ null(**调用方必须跳过写入**,不得落 Invalid Date 或 null 冒充「未知」)。
 */
export function refreshExpiresAtOf(refreshExpiresIn: number | undefined, now: Date): Date | null {
  if (
    typeof refreshExpiresIn !== 'number' ||
    !Number.isFinite(refreshExpiresIn) ||
    refreshExpiresIn <= 0
  ) {
    return null
  }
  const at = new Date(now.getTime() + refreshExpiresIn * 1000)
  return Number.isNaN(at.getTime()) ? null : at
}

/**
 * refresh 绝对寿命提前预警文案:最早到期距今 < 7 天(或已过期)返回明确 warn 结论,否则 null。
 * 阈值为 0 时同样告警(已耗尽),文案区分「已过期」与「剩 N 天」。
 */
export function refreshExpiryWarningOf(earliest: Date | null, now: Date): string | null {
  if (earliest === null || Number.isNaN(earliest.getTime())) return null
  const remaining = earliest.getTime() - now.getTime()
  if (remaining >= REFRESH_EXPIRY_WARN_MS) return null
  if (remaining <= 0) {
    return `refreshToken 绝对寿命已耗尽(最早到期 ${earliest.toISOString()}):这批号已换不出新票,整池将逐步全挂`
  }
  const days = Math.floor(remaining / DAY_MS)
  return `refreshToken 绝对寿命告急:最早到期 ${earliest.toISOString()}(剩余 ${days} 天 < 7 天阈值):到期后无法再续票,整池将逐步全挂,请提前重新登录/导入`
}

/**
 * 读池内最早的 refresh_expires_at(只统计启用且已登记该列的行)。
 * 读失败不影响巡检:记 warn 并返回 null(宁可漏报一轮,不让巡检崩)。
 */
async function readEarliestRefreshExpiry(): Promise<Date | null> {
  try {
    const rows = await dbRead
      .select({ earliest: sql<unknown>`min(${aiRelayAccountPool.refreshExpiresAt})` })
      .from(aiRelayAccountPool)
      .where(
        and(eq(aiRelayAccountPool.isEnabled, true), isNotNull(aiRelayAccountPool.refreshExpiresAt)),
      )
    const raw = rows[0]?.earliest
    if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw
    if (typeof raw === 'string') {
      const parsed = new Date(raw)
      return Number.isNaN(parsed.getTime()) ? null : parsed
    }
    return null
  } catch (e) {
    logger.warn('[relay-account-pool] refresh 绝对寿命巡检读取失败(不影响本轮)', {
      error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
    })
    return null
  }
}

/** 简单 worker pool:最多 limit 个 worker 并行消费 items(保持结果不确定但计数一致)。 */
async function runWithConcurrency<T>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++
      const item = items[idx]
      if (item !== undefined) await worker(item)
    }
  })
  await Promise.all(runners)
}

/** 台账过期清理(24h 节流;失败由 purgeAccountUsage 内部吞掉)。 */
async function maybePurgeUsageLedger(): Promise<void> {
  const now = Date.now()
  if (lastUsagePurgeAt > 0 && now - lastUsagePurgeAt < USAGE_PURGE_INTERVAL_MS) return
  lastUsagePurgeAt = now
  const deleted = await purgeAccountUsage()
  if (deleted > 0) {
    logger.info('[relay-account-pool] 过期用量台账已清理', { deleted })
  }
}

/** 单测用:重置 24h 清理节流(模块级状态,避免跨用例互相影响)。 */
export const __test__ = {
  resetUsagePurgeThrottle(): void {
    lastUsagePurgeAt = 0
  },
  resetCheckinReconcileThrottle(): void {
    lastCheckinStateReconcileAt = 0
  },
}

// ── 低频签到对账腿(2026-11-09 立) ─────────────────────────────────────────
/**
 * 上次对账时刻(模块级节流,照 maybePurgeUsageLedger 的范式;多实例由 sweep 分布式锁串行化)。
 * 缺陷背景:推送侧是变更驱动的,号池侧「从没变过」⇒ 初始态不一致会永久留存。本腿按
 * 身份键周期性复核 enabled,不一致才补推,单轮上限 CHECKIN_RECONCILE_MAX_PER_ROUND。
 */
let lastCheckinStateReconcileAt = 0

/**
 * 是否该跑对账腿:间隔由 `RELAY_CHECKIN_STATE_RECONCILE_MINUTES` 控制(缺省 360 分钟,
 * `0`/`off` ⇒ 关闭)。判据留在这里,执行在 checkin-sync 的 reconcileCheckinEnabledState。
 * 任何失败只 warn,绝不向上抛、绝不阻塞主 sweep。
 */
async function maybeReconcileCheckinEnabledState(now: Date): Promise<void> {
  const intervalMs = checkinReconcileIntervalMs()
  if (intervalMs === null) return
  if (lastCheckinStateReconcileAt > 0 && now.getTime() - lastCheckinStateReconcileAt < intervalMs)
    return
  lastCheckinStateReconcileAt = now.getTime()
  try {
    const side = await fetchPoolAccounts()
    if (!side.ok) {
      logger.warn('[relay-account-pool] 签到 enabled 对账腿跳过:签到侧全量拉取失败', {
        error: side.error,
      })
      return
    }
    // 号池侧候选:workbuddy 行全量(provider_code 命中 checkinPlatformFor 的范围内;
    // 单轮上限在 plan 内截断)。停用行也要比对 —— 反向不一致同样要补推。
    const rows = await dbRead
      .select({
        id: aiRelayAccountPool.id,
        ownerUserId: aiRelayAccountPool.ownerUserId,
        providerCode: aiRelayAccountPool.providerCode,
        uid: aiRelayAccountPool.uid,
        name: aiRelayAccountPool.name,
        isEnabled: aiRelayAccountPool.isEnabled,
        credVersion: aiRelayAccountPool.credVersion,
        extraMetadata: aiRelayAccountPool.extraMetadata,
      })
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.providerCode, 'workbuddy'))
      .limit(CHECKIN_RECONCILE_MAX_PER_ROUND)
    const result = await reconcileCheckinEnabledState({
      poolRows: rows.map((r) => ({ ...r, uid: r.uid ?? '', name: r.name ?? '' })),
      checkinRows: side.accounts,
    })
    logger.info(
      '[relay-account-pool] 签到 enabled 对账腿完成',
      result as unknown as Record<string, unknown>,
    )
  } catch (e) {
    logger.warn('[relay-account-pool] 签到 enabled 对账腿异常(不影响巡检)', {
      error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
    })
  }
}

/**
 * "这枚账号还能不能自己再取到凭据"的谓词 = 有 refreshToken **或** 有 cookie。
 *
 * 立因(2026-10-23 现读):Trae 的 web 号只有登录 cookie、没有 refreshToken
 * (它的 `refreshToken` 走 cookie→GetUserToken 换票,rt 只是兜底通道),而两档候选都写死了
 * `refreshTokenEnc IS NOT NULL` ⇒ 这类号既进不了临期刷新、也进不了 down 恢复队列,
 * 一旦掉进 healthStatus=down 就永久停在那儿,除非有人手工点一次余额。
 * 归属判据应当是"适配器能不能重新拿到凭据",不是"某一枚列恰好非空"。
 */
export function recredentialableCondition() {
  return or(isNotNull(aiRelayAccountPool.refreshTokenEnc), isNotNull(aiRelayAccountPool.cookiesEnc))
}

/**
 * JS 侧镜像:`recredentialableCondition()` 的行级同口径判据(2026-11-12 立)。
 *
 * 为什么要有两份:SQL 谓词用于**候选面筛选**(还没取到行),行级判据用于**已取到一行后
 * 判它能不能续**。二者是同一口径的两个面,不是第二份真相源 —— 与
 * `keepAliveForeverOf` / `keepAliveForeverCondition` 同一模式,由测试锁「读同一组列」。
 *
 * 判据刻意只认这两列:`workbuddy` 适配器 `refreshToken()` 要 `credentials.refreshToken`,
 * `trae` 的 web 号走 cookie→换票;两者皆空 ⇒ 任何平台都刷不动,解摘/重试只会空转。
 */
export function hasRenewableCredentialOf(row: {
  refreshTokenEnc?: unknown
  cookiesEnc?: unknown
}): boolean {
  // `?: unknown` ⇒ 字段可能缺失(undefined),而 drizzle 查询又可能返回 null;
  // 宽松 `!= null` 被eqeqeq:always 拦,显式两判等价且类型安全。
  return (
    (row.refreshTokenEnc !== null && row.refreshTokenEnc !== undefined) ||
    (row.cookiesEnc !== null && row.cookiesEnc !== undefined)
  )
}

/**
 * 「这枚号现在能不能被调度选中」的唯一判据(2026-10-23 立)。
 *
 * 立因:巡检把上游明确拒收判成 `healthStatus='down'` 并收敛到期列,而选号 WHERE 只看了
 * `isEnabled ∧ ¬tempUnschedulable` ⇒ 巡检判死的号照样被选中,一次拒收要等转发再失败几次
 * 才靠会话死/额度冷却摘除。两个面各写一份「可用」的口径,必然漂移(§0.6)。
 *
 * 所以这条条件是调度侧(relay-account-forwarder.selectAccountCandidates)与巡检侧
 * (`healthStatusOf` 的产物)之间唯一的接缝:巡检写 down ⇒ 调度当场不再选它。
 * `unknown` 仍可选(新导入/未判定要给一次实测机会),`healthy`/`degraded` 照旧可选。
 */
export function accountHealthyCondition() {
  return and(
    eq(aiRelayAccountPool.isEnabled, true),
    eq(aiRelayAccountPool.tempUnschedulable, false),
    // 健康态白名单单源 = stats 层的 ACCOUNT_SCHEDULABLE_HEALTH_STATES(JS 侧判据同源),
    // 不再本处另写字面量 'down' —— 两处各写一份就必然有一天不一致。
    inArray(aiRelayAccountPool.healthStatus, [...ACCOUNT_SCHEDULABLE_HEALTH_STATES]),
  )
}

/**
 * `accountHealthyCondition` 是巡检侧的候选面:**不看票面** —— 票过期恰恰是要刷新它的
 * 理由,带上 tokenExpiresAt 就永远修不好那些号。
 */

/** 「这枚号现在能不能被调度选中」的唯一判据(含票面维);选号与读数共用这一把。 */
export function accountSchedulableCondition(now: Date = new Date()) {
  return and(
    accountHealthyCondition(),
    // 票已过期 ⇒ 现在调不通,不参与选号,也不计入大屏分子。
    // 无票面(cookie 型/不限期)放行:那类号的失效只能靠上游当场拒收判 down。
    or(isNull(aiRelayAccountPool.tokenExpiresAt), gt(aiRelayAccountPool.tokenExpiresAt, now)),
  )
}

/**
 * 上游**当场明确拒收**凭据 ⇒ 同一次写里:到期列收敛到当下 + 健康降级 down。
 *
 * 单点实现,供巡检之外的「上游主动探测」档(管理面按需查余额等)复用 ——
 * 到期列是弱证据,任何一处拿到"上游明确拒收"都必须立刻把它收敛掉,
 * 否则换票写进去的新未来时刻会继续冒充「票仍可用」。5xx/网络/形状不符
 * 不是明确拒收,不得调用本函数(那些走 indeterminate,保留原状)。
 */
export async function markAccountAuthRejected(
  accountId: string,
  reason: string | null,
  now: Date = new Date(),
): Promise<void> {
  await db
    .update(aiRelayAccountPool)
    .set({
      tokenExpiresAt: now,
      healthStatus: 'down',
      healthCheckedAt: now,
      lastErrorMessage: (reason ?? '上游拒收凭据').slice(0, 500),
      updatedAt: now,
    })
    .where(eq(aiRelayAccountPool.id, accountId))
    .catch(() => {})
}

/**
 * 步骤 1「临期刷新」的 where(导出供镜像测试锁形状,查询与断言读同一个对象)
 *
 * 2026-10-29 补一格:候选集过去只看 isEnabled ∧ 能再取凭据 ∧ 将到期,而 authRejected
 * 那条路会把 `tokenExpiresAt` 收敛成"当下"(`markAccountAuthRejected`)⇒ 一枚已被巡检判死、
 * 已被 tempUnschedulable 摘除的号**永远**满足将到期条件,每 5 分钟再打一次上游换票点。
 * 现读凭据:池内 trae/18643389808 的失败计数已涨到 327(阈值 3)。死号天天打鉴权点正是
 * 本仓反复点名的封号前兆型,且"能不能被调度选中"早已有一把单源谓词(见
 * `accountSchedulableCondition` 头注),这里接上它而不是再抄一份条件。
 */
export function expiringRefreshWhere(deadline: Date) {
  return and(
    // 候选面用「健康可用」而不是「可调度」:票过期正是要刷它的理由(2026-10-31 拆层)。
    accountHealthyCondition(),
    recredentialableCondition(),
    lte(aiRelayAccountPool.tokenExpiresAt, deadline),
  )
}

/**
 * 步骤 3「down/degraded 恢复」的 where(不设到期界限:健康已判死,属按需重试)
 *
 * 本档候选面**刻意不看 tempUnschedulable**(反向牙见 relay-account-pool-scheduler.test.ts);
 * 被摘号不会因此天天撞上游 —— 循环里 `refreshFailureCount >= REFRESH_FAILURE_LIMIT` 先 continue
 * 拦住。2026-11-05 复核:池内两枚被摘 trae 号(计数 404/353)的 updated_at 停在 10-29/10-30,
 * 即止血自 10-29 那次接缝修复起一直有效,那两组计数是历史累积而非现在进行。
 */
export function downRecoveryWhere() {
  return and(
    eq(aiRelayAccountPool.isEnabled, true),
    inArray(aiRelayAccountPool.healthStatus, ['down', 'degraded']),
    recredentialableCondition(),
    // F-647:人工摘除的号不自动拉回恢复轮;无标记的历史行仍按原口径进恢复
    // (行级 isManuallyUnschedulable 会兜住它们的撤旗,见 refreshOne 成功回写)。
    sql`${aiRelayAccountPool.extraMetadata}->>'unschedulableSource' is distinct from 'manual'`,
  )
}

/** 本轮巡检出口选取台账:proxied=走代理(账号级或池),direct=直连(无可用代理) */
export interface EgressProxyTally {
  proxied: number
  direct: number
}

/**
 * 与转发链路同一口径取出口:账号级 proxyUrl 优先,否则池内按最久未用轮换。
 * 取不到代理时 pickProxyForAccount 返回 null,调用方回退直连。
 */
async function resolveEgressProxy(
  row: AiRelayAccountPool,
  tally?: EgressProxyTally,
): Promise<string | null> {
  const proxyUrl = await pickProxyForAccount({ id: row.id, proxyUrl: row.proxyUrl })
  if (tally) {
    if (proxyUrl) tally.proxied++
    else tally.direct++
  }
  return proxyUrl
}

/**
 * 单账号换票互斥锁(SDB-32,2026-11-11):巡检 refreshOne、本机重登 loginTraeLocal、
 * 管理端 401 自愈、转发链路 refreshRowInPlace 四路刷新共用同一把账号级锁。
 *
 * 立因:refresh token 是轮换制,两路并发拿同一枚旧票去换 = 后者重放,上游会吊销整条
 * grant。此前只有转发链路有进程内 Map 合并,跨进程/跨路径完全没有互斥。
 * 非阻塞 try-acquire(与 sweep 锁同族):拿不到 = 别人正在换,本次不重复换、不排队。
 */
export const ACCOUNT_REFRESH_LOCK_TTL_MS = 2 * 60 * 1000

/** 单账号换票锁名(四路刷新必须用同一个拼法,不允许各自再拼一份)。 */
export function accountRefreshLockName(accountId: string): string {
  return `relay-account-refresh:${accountId}`
}

/**
 * 重读账号当前值(SDB-32「已被他人刷新」的返回口径):读失败/行不存在 ⇒ null,不抛。
 * 用于 CAS 未命中与换票锁被占用两种情形 —— 此时库里那行才是权威值。
 * 走主库(不用读副本):这条路径就是「刚有人写过、必须看到最新版本」,副本延迟会让
 * 调用方拿着旧票再打一次上游。
 */
export async function readAccountForRefresh(accountId: string): Promise<AiRelayAccountPool | null> {
  try {
    const [row] = await db
      .select()
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.id, accountId))
      .limit(1)
    return (row as AiRelayAccountPool | undefined) ?? null
  } catch {
    return null
  }
}

/** 判断「拿锁前的快照是否已被别的写者换掉」的纯函数(判据单源,测试直接 import)。 */
export function refreshSnapshotSuperseded(
  snapshot: Pick<AiRelayAccountPool, 'credVersion' | 'tokenEnc' | 'refreshTokenEnc'>,
  current: Pick<AiRelayAccountPool, 'credVersion' | 'tokenEnc' | 'refreshTokenEnc'>,
): boolean {
  if (current.credVersion !== snapshot.credVersion) return true
  return (
    current.tokenEnc !== snapshot.tokenEnc || current.refreshTokenEnc !== snapshot.refreshTokenEnc
  )
}

/**
 * 刷新单账号;成功回写凭证,失败累计摘除。返回 true = 刷新成功。
 * 导出给管理面「按需查余额」共用同一把出口(回写/解摘/失败累计的口径只有一份)。
 * tally 只用于本轮巡检的观测(代理/直连计数),不影响产出。
 *
 * 互斥(SDB-32):换票+回写整段在账号级锁内,与其它三路刷新串行。
 */
/** refreshOne 的三态结果:成功 / 跳过(未判定,不记失败) / 真失败(已累计失败或已摘除) */
export type RefreshOneOutcome = 'refreshed' | 'skipped' | 'failed'

/**
 * 刷新单账号(三态版,巡检计数用):跳过(让位/锁占用/设备令牌暂不可用/死票/闸门)
 * 绝不算 refreshFailed —— 只有真正打上游失败并落账的错误才返回 failed。
 */
export async function refreshOneOutcome(
  row: AiRelayAccountPool,
  tally?: EgressProxyTally,
): Promise<RefreshOneOutcome> {
  if (!accountPoolRefreshEnabled()) {
    logger.info('[relay-account-pool] 从机不执行换票(refresh 开关未显式开启)', {
      accountId: row.id,
      providerCode: row.providerCode,
    })
    return 'skipped'
  }
  if (!getRelayAdapter(row.providerCode)?.refreshToken) return 'skipped'
  const lock = await tryAcquireSharedLock(
    accountRefreshLockName(row.id),
    ACCOUNT_REFRESH_LOCK_TTL_MS,
    { failClosed: true },
  )
  if (!lock) {
    logger.info('[relay-account-pool] 换票锁被其他路径持有,本次不重复换票', {
      accountId: row.id,
      providerCode: row.providerCode,
    })
    // 「已被他人刷新」:版本已前进 ⇒ 对方确实换成了(成功才涨版本);否则只是对方在途,
    // 本轮既不算刷新成功也不记失败 —— 失效方向是少刷,不误伤。
    const current = await readAccountForRefresh(row.id)
    return current !== null && current.credVersion !== row.credVersion ? 'refreshed' : 'skipped'
  }
  try {
    return await refreshOneLocked(row, tally)
  } finally {
    await lock.release().catch(() => {})
  }
}

/**
 * 刷新单账号(布尔版,管理面/自愈等调用点兼容):返回 true = 本轮换票成功。
 * 内部复用 refreshOneOutcome,三态判据只有一份。
 */
export async function refreshOne(
  row: AiRelayAccountPool,
  tally?: EgressProxyTally,
): Promise<boolean> {
  return (await refreshOneOutcome(row, tally)) === 'refreshed'
}

async function refreshOneLocked(
  snapshot: AiRelayAccountPool,
  tally?: EgressProxyTally,
): Promise<RefreshOneOutcome> {
  // 刷新前回读最新快照(2026-12-08 对齐 main CAS 口径):锁只保证同一时刻一个刷新者,
  // 队列里的快照可能是排队前取的。回读只为「采纳库内更新的版本与票面」,不作为放弃理由 ——
  // 回读不到行(只读副本延迟/单测桩)时沿用调用方快照继续,失效方向是少刷,不是不刷。
  let row = snapshot
  try {
    const fresh = await db
      .select()
      .from(aiRelayAccountPool)
      .where(eq(aiRelayAccountPool.id, snapshot.id))
      .limit(1)
    const candidate = fresh[0]
    if (!candidate) {
      logger.warn('[relay-account-pool] 刷新前回读不到账号行,沿用调用方快照继续', {
        accountId: snapshot.id,
        providerCode: snapshot.providerCode,
      })
    } else if (refreshSnapshotSuperseded(snapshot, candidate)) {
      // 已被别的路径(401 自愈/本机重登/管理面/客户端回灌)换过票 ⇒ 以库内最新票面为准,
      // 后面的 CAS 与写入都用它的 credVersion。旧快照只说明「排队前取的」,不能据此跳过。
      logger.info('[relay-account-pool] 刷新前发现凭据已被别的路径换过,采纳库内最新版本', {
        accountId: candidate.id,
        providerCode: candidate.providerCode,
        snapshotCredVersion: snapshot.credVersion,
        currentCredVersion: candidate.credVersion,
      })
      row = candidate
    }
  } catch (e) {
    // 回读失败 = 只读面不可用;沿用调用方快照继续(上面已声明失效方向)。
    logger.warn('[relay-account-pool] 刷新前回读失败,沿用调用方快照继续', {
      accountId: snapshot.id,
      reason: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
    })
  }
  const adapter = getRelayAdapter(row.providerCode)
  if (!adapter?.refreshToken) return 'skipped'
  // 当前凭据的 RT 已被上游判死且没有更新凭据进池(credVersion 未前进)⇒ 跳过换票:
  // 拿已被吊销的 refresh token 再打上游 = 白撞鉴权点 + 拖慢整轮巡检。新凭据(重登/回灌/导入/
  // 换票成功)都令 credVersion + 1,判死标记随之自动失效(rtDeadAtCurrentCredential 单源)。
  if (rtDeadAtCurrentCredential(row)) {
    logger.info('[relay-account-pool] 续期票已被上游判死且无更新凭据,跳过本轮换票', {
      accountId: row.id,
      providerCode: row.providerCode,
      uidTail: row.uid.slice(-8),
      credVersion: row.credVersion,
    })
    return 'skipped'
  }
  // 单写者铁律(2026-12-08):MiniMax 的 refreshToken 是一次性轮换票,唯一轮换者是签到侧
  // broker。号池若也参与,两消费者各换一次 ⇒ 上游按重放吊销整族(本轮掉号实证)。
  // 需要临时让号池接管时置 RELAY_MINIMAX_POOL_REFRESH=1,并先停 broker。
  if (row.providerCode.toLowerCase() === 'minimax' && process.env.RELAY_MINIMAX_POOL_REFRESH !== '1') {
    logger.info('[relay-account-pool] 换票让位:MiniMax 由签到侧 broker 单写,号池不参与', {
      accountId: row.id,
      providerCode: row.providerCode,
    })
    return 'skipped'
  }
  // 存量凭据可能用旧密钥加密(AES-256-GCM 认证失败)。解密失败既不是上游拒收、也不是
  // 能给号续期的信号:若让它抛到 sweep 顶层,一条坏凭据就让整轮巡检(含其它所有号的
  // 保活/恢复/对账)全停,且 --once 拿不到结论行 ⇒ 守护报"永久保活腿未判定"。
  // 这里就地隔离:记可观测日志后跳过本号,不落入下游 failures+1(避免把本已摘除的号
  // 反复记失败/误判),也不吞掉健康号的正常路径。
  let credentials: ReturnType<typeof decryptAccountCredentials>
  try {
    credentials = decryptAccountCredentials(row)
  } catch (e) {
    logger.warn('[relay-account-pool] 凭据解密失败,跳过本号(不中断巡检、不计刷新失败)', {
      accountId: row.id,
      providerCode: row.providerCode,
      uidTail: row.uid.slice(-8),
      reason: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
    })
    return 'skipped'
  }
  // 轮换日志键(2026-12-08 WAL):同一枚号的全部换票入口(Python broker / 本函数 /
  // 未来任何自愈腿)共用一把文件锁 + 一份先落盘的 intent/result,确保「先落盘后写库」,
  // 进程崩在中间也能在下一轮把已换出的新票补写回库 —— 绝不让已轮换掉的新票只活在内存里。
  const journalKey = `pool-refresh-${row.id}`
  let journalPrevToken = credentials.refreshToken ?? null
  // 镜像仲裁 · 刷前 pull(2026-11-11 根治"双消费者轮换竞态"①):
  // 采自本机客户端的 OAuth 票(minimax/qoder/workbuddy)；与本机客户端共用轮换 refreshToken
  // 的平台统一由镜像在刷前采纳客户端最新 rt、刷后把新票写回客户端，避免双消费者重放。
  // 客户端副本若在池上次刷新之后自己轮换过 rt,池里这份就是上游已见过的旧票 ——
  // 拿它刷新 = rt 重放,会被反滥用判定吊销整条 grant(minimax 死票实证)。
  // 失败/超时返回 null 不阻塞;纯镜像外的平台零开销。
  const secretsDecoded = (credentials.secrets ?? null) as Record<string, unknown> | null
  try {
    const pulled = await pullClientSession({
      providerCode: row.providerCode,
      uid: row.uid,
      secrets: (credentials.secrets ?? null) as Record<string, unknown> | null,
    })
    if (pulled?.refreshToken) {
      if (
        shouldAdoptClientRt({
          clientRt: pulled.refreshToken,
          poolRt: credentials.refreshToken ?? '',
          clientMtimeIso: pulled.mtimeIso,
          poolLastRefreshAt: row.lastRefreshAt,
        })
      ) {
        logger.info('[relay-account-pool] 镜像采纳:客户端副本 rt 比池新,以客户端为准刷新', {
          providerCode: row.providerCode,
          uidTail: row.uid.slice(-8),
          clientGeneration: pulled.generation ?? '-',
        })
        credentials.refreshToken = pulled.refreshToken
        if (pulled.token && !credentials.token) credentials.token = pulled.token
      }
    }
  } catch {
    /* pull 自身已兜日志;这里兜底绝不阻塞刷新主流程 */
  }
  try {
    const proxyUrl = await resolveEgressProxy(row, tally)
    // 闸门指纹以**真正要打上游的那枚票**为准(镜像 pull 之后可能已采纳客户端新票)。
    journalPrevToken = credentials.refreshToken ?? null
    // 闸门(2026-12-08 WAL):先落盘 intent,再打上游。另一个消费端正在换这枚号(未 applied 的
    // intent)或上一轮换出的 result 还没写库 ⇒ 本次绝不再打上游,避免旧票重放把整族刷死。
    const gate = rotationGate({
      key: journalKey,
      providerCode: row.providerCode,
      accountId: row.id,
      refreshToken: journalPrevToken,
      snapshotCredVersion: row.credVersion,
    })
    if (!gate.ok) {
      const reason = gate.reason
      logger.info('[relay-account-pool] 换票闸门:该号已有未完成轮换,本次不打上游', {
        accountId: row.id,
        providerCode: row.providerCode,
        gate: reason,
      })
      return 'skipped'
    }
    const result = await adapter.refreshToken(ctxOf(row, credentials), { proxyUrl })
    if (!result) {
      markApplied(journalKey)
      return 'skipped'
    }
    // 响应先落盘(含新 rt 的指纹与时间戳),再写库:中途崩溃时 recoverPendingRotations()
    // 会把这笔补写回去,新票不会因为进程死掉而只存在过一瞬间。
    commitRotation(
      journalKey,
      {
        accountId: row.id,
        providerCode: row.providerCode,
        snapshotCredVersion: row.credVersion,
        token: result.token,
        refreshToken: result.refreshToken ?? null,
        expiresAt: result.expiresAt ? result.expiresAt.toISOString() : null,
        refreshExpiresIn:
          typeof result.refreshExpiresIn === 'number' ? result.refreshExpiresIn : null,
        secrets: (result.secrets ?? null) as Record<string, unknown> | null,
      },
      gate.prev,
    )
    const now = new Date()
    const refreshExpiresAt = refreshExpiresAtOf(result.refreshExpiresIn, now)
    if (refreshExpiresAt === null) {
      // 缺字段是多数平台的常态(只有 WorkBuddy 回传 refreshExpiresIn),跳过写入;
      // 给了值却不可用才是异常,必须留痕,绝不落 Invalid Date/null 静默通过。
      if (typeof result.refreshExpiresIn === 'number') {
        logger.warn(
          '[relay-account-pool] 上游 refreshExpiresIn 非法,跳过 refresh_expires_at 写入',
          {
            providerCode: row.providerCode,
            accountId: row.id,
            refreshExpiresIn: result.refreshExpiresIn,
          },
        )
      } else {
        logger.info('[relay-account-pool] 上游未给 refreshExpiresIn,跳过 refresh_expires_at 写入', {
          providerCode: row.providerCode,
          accountId: row.id,
        })
      }
    }
    const applied = await db
      .update(aiRelayAccountPool)
      .set({
        tokenEnc: encryptField(result.token),
        // 只写本次真实返回的 refreshToken(SDB-32,2026-11-08):上游未轮换时回写快照
        // 旧票,会和并发路径刚写入的新票互相覆盖。
        ...(result.refreshToken !== undefined && result.refreshToken !== null
          ? { refreshTokenEnc: encryptField(result.refreshToken) }
          : {}),
        // 平台扩展凭据整包回写(CodeArts 刷新轮转整套 STS 凭据;无 secrets 的平台保持原值)
        ...(result.secrets && Object.keys(result.secrets).length > 0
          ? { secretsEnc: encryptField(JSON.stringify(result.secrets)) }
          : {}),
        // cookie 换票型平台(Trae GetUserToken)上游若轮换了 Set-Cookie,必须把新 cookie
        // 一并写回;否则下一轮仍拿旧 cookie 换票,RT 死后就再无独立续命通道。
        ...(result.cookies && result.cookies.length > 0
          ? { cookiesEnc: encryptField(JSON.stringify(result.cookies)) }
          : {}),
        tokenExpiresAt: result.expiresAt,
        // refresh 绝对寿命只在拿到真实秒数时前进;缺失/非法保持旧值(不猜、不清零)
        ...(refreshExpiresAt !== null ? { refreshExpiresAt } : {}),
        // 换票成功 = 凭据版本原子前进(号池↔签到同步只按版本差补推)
        credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
        lastRefreshAt: now,
        refreshFailureCount: 0,
        // 刷新成功即解除「凭证失效」型摘除(F-647:只清自动摘除;人工摘除的号保持摘除态,
        // 由人在管理面解除 —— 否则 5 分钟内下一轮换票就把止血撤了)。
        // 换票成功是「凭据已恢复」的实测证据:health_status 与转发熔断计数必须一起归零,
        // 否则号会卡在 degraded / consecutiveFailures>=3,票是好的但永远选不中(假死)。
        ...(isManuallyUnschedulable(row) ? {} : { tempUnschedulable: false }),
        healthStatus: 'healthy',
        healthCheckedAt: now,
        consecutiveFailures: 0,
        lastErrorMessage: null,
        updatedAt: now,
        // 换票成功 = 凭据代次前进 ⇒ 旧判死留痕(对应旧版本)必须原子摘掉,避免下一轮
        // shouldReviveTerminal 拿新版本比旧留痕恒真、形成假阳性(同解摘 #3 的表达式);
        // 同时清掉旧 RT 判死台账(否则救活的号仍被当死号告警、被闸门挡住)。
        extraMetadata: refreshSuccessExtraMetadataPatch(),
      })
      // 写入侧 CAS(SDB-32):以快照 credVersion 为条件;别的路径(本机重登 / 管理面自愈 /
      // 转发链路)已抢先换票时整笔作废,旧票绝不覆盖新票。
      .where(
        and(eq(aiRelayAccountPool.id, row.id), eq(aiRelayAccountPool.credVersion, row.credVersion)),
      )
      .returning({ id: aiRelayAccountPool.id })
    if (applied.length === 0) {
      // CAS 未命中 = 快照之后已有别的路径换票成功。本次结果整笔作废:不写库(旧票绝不
      // 覆盖新票),也不 push —— 否则会把客户端手里的新票顶回旧票。这不是错误。
      logger.info('[relay-account-pool] 换票回写 CAS 未命中,按「已被他人刷新」处理', {
        accountId: row.id,
        providerCode: row.providerCode,
        snapshotCredVersion: row.credVersion,
      })
      // 结果已被别的路径的更新取代:这份 result 永不写库,日志标 applied 免得下轮恢复腿
      // 拿过期票回写。
      markApplied(journalKey)
      return 'refreshed'
    }
    // 镜像仲裁 · 刷后 push(2026-11-11 根治"双消费者轮换竞态"②):
    // 池刚换出的新 rt 立刻写回本机客户端副本,客户端下次用票就是新票 —— 客户端不再
    // 持有已被轮换掉的旧 rt,两端始终是同一个消费者序列,上游视角无重放。
    // fire-and-forget,绝不阻塞/绝不影响刷新主流程;失败只留痕。
    if (shouldPushAfterRefresh(row.providerCode, result.token)) {
      void pushClientSession(
        buildPushPayload({
          row: {
            providerCode: row.providerCode,
            uid: row.uid,
            name: row.name,
            secretsEncDecoded: secretsDecoded,
          },
          token: result.token,
          refreshToken: result.refreshToken ?? credentials.refreshToken,
          expiresAt: result.expiresAt,
          refreshExpiresAt: refreshExpiresAt,
          secrets: secretsDecoded,
        }),
      ).catch(() => {
        /* push 自身已兜日志 */
      })
    }
    // 换票成功即打脏标记(2026-11-12):跨端同步的"变更触发"原先只接了导入腿,巡检换票
    // 不置脏 ⇒ 池刷出的新四元组(token/rt/到期/enabled)最迟 2 分钟内到不了另一端;
    // rt 轮换型平台上旧 rt 已被本次刷新作废,不同步 = 对端下次续期必然 invalid_grant
    // 直到被摘除。写法同导入腿:失败静默,不阻断刷新主流程。
    markPoolSyncDirty()
    markApplied(journalKey)
    return 'refreshed'
  } catch (e) {
    // 失败也置脏(2026-11-12):刷新失败最常见的真因是「两端凭据已不同步」——尤其 rt
    // 轮换型平台被对端抢先刷过,失败本身就是最强的对账信号。立即打标 ⇒ 2 分钟节拍
    // 拉回对端新票 ⇒ 下轮重试用对的票,把「连败 N 次误摘除」掐在第一次;非同步型失败
    // (上游真坏)的代价只是一次空转预检。
    markPoolSyncDirty()
    const failures = row.refreshFailureCount + 1
    // 失败原因必须自己带出来:原先 catch 把异常整个吞掉,只有撞上限那一次才写一句
    // "连续 N 次刷新失败"—— 于是面板与台账上都看不出到底是 cookie 死了、票被顶掉还是代码错,
    // 机主只能盲猜(2026-10-23 实测就是这么绕了一圈)。
    const reason = e instanceof Error ? e.message : String(e)
    // 上游**明确拒收**凭据时才收敛到期列(结构化判定,不匹配错误文案);
    // 网络/5xx 等未判定失败绝不改写到期时刻。与失败计数、健康降级同一次写。
    const authRejected = adapter.isAuthError?.(e) === true
    // 上游明确拒收 = 旧票确定已死、这次没有换出任何新票 ⇒ 清掉 intent,别让它挡后续轮换。
    // 网络/5xx 等未判定失败保留 intent(gate 会判 inflight 到超时),避免「可能已受理」被重放。
    if (authRejected) markApplied(journalKey)
    const failedAt = new Date()
    // 2026-12-07 永久保活 v2:先看「访问票本身还活不活」,再决定 RT 失败要不要摘号。
    // JWT exp 是票面事实,优先于会被 authRejected 改写成失败时刻的 token_expires_at;
    // 非 JWT 才回落到列值。只有「还剩超过宽限期」才算活,避免拿一张 10 分钟后到期的
    // 票把号从摘除态放回调度池后又马上 401。
    const accessAliveUntil =
      authRejected && !accessTokenRejectedAtCurrentCredential(row, credentials.token)
        ? (accessTokenExpiryOf(credentials.token) ??
          (row.tokenExpiresAt instanceof Date && row.tokenExpiresAt.getTime() > failedAt.getTime()
            ? row.tokenExpiresAt
            : null))
        : null
    const accessTokenAlive =
      accessAliveUntil !== null &&
      accessAliveUntil.getTime() > failedAt.getTime() + ACCESS_TOKEN_ALIVE_GRACE_MS
    const accessAliveUntilIso = accessAliveUntil?.toISOString() ?? ''
    // RT 死了但访问票仍活:不摘号、不写判死、不把到期列收敛成失败时刻;
    // 这枚号继续以 degraded 服务到票面 exp,期间由救援通道换新票。
    const shouldRemove = failures >= REFRESH_FAILURE_LIMIT && !accessTokenAlive
    const note = accessTokenAlive
      ? `refresh token 已失效,但 access token 仍有效至 ${accessAliveUntilIso}:${reason}`
      : `token 刷新失败(第 ${failures}/${REFRESH_FAILURE_LIMIT} 次):${reason}${
          shouldRemove ? ' ⇒ 连续超限,已自动摘除' : ''
        }`
    // 跃迁留痕(2026-11-03 立):只有 false→true 这一下才算「新摘除」。
    // 摘除后该号对四档候选全部不可见,若不留台账+喊一次,就会像 checkin:24 那样
    // 连续 108 次 expired 也无人知道(§0.3:没判不写成判过,静默不写成健康)。
    const enteringRemove = shouldRemove && row.tempUnschedulable !== true
    // 判死留痕(2026-11-15 补,§0.6 单源):本次失败原因命中判死码 ∧ 该行尚无留痕 ⇒
    // 把「判死那一刻的 credVersion」记进 extraMetadata.terminalVerdict,作为日后解摘闸门
    // 判断「新票是否已进池」的唯一基线。row.credVersion 取不到(快照返回 null)⇒ fail-closed,
    // 不写假证据;已有留痕不重复写(不覆盖原版本/时刻)。
    const verdictId = irreversibleVerdictOf({ lastErrorMessage: note })
    const snap =
      !accessTokenAlive && verdictId !== null && terminalVerdictOf(row) === null
        ? terminalVerdictSnapshotOf(row, verdictId)
        : null
    // 失败落账的 extra_metadata 叠加层:既有 enteringRemove 的 keepalive 留痕(F-647 来源
    // 标记同层)+ 判死留痕,都走 coalesce(...) || jsonb_build_object(...) 原子叠加,绝不整
    // 对象覆盖(并发会丢别的键)。
    const extraLayers: SQL[] = []
    if (enteringRemove) {
      extraLayers.push(
        sql`jsonb_build_object(
          'unschedulableSource', 'auto',
          'keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) || jsonb_build_object(
            'lastFailureAt', ${failedAt.toISOString()}::text,
            'failureCount', ${failures}::int,
            'lastError', ${reason.slice(0, 200)}::text
          )
        )`,
      )
    }
    if (accessTokenAlive) {
      // RT 死而访问票活:把这段事实留进台账(不写 terminalVerdict,不摘号),
      // 让面板能看出「这号不是健康,只是靠存量访问票撑到 exp,需要救援」。
      extraLayers.push(
        sql`jsonb_build_object(
          'keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) || jsonb_build_object(
            'rtDeadAt', ${failedAt.toISOString()}::text,
            'rtDeadCredVersion', ${row.credVersion}::int,
            'rtError', ${reason.slice(0, 200)}::text,
            'accessTokenAliveUntil', ${accessAliveUntilIso}::text,
            'rtFailureCount', ${failures}::int
          )
        )`,
      )
    }
    if (snap) {
      extraLayers.push(
        sql`jsonb_build_object(${TERMINAL_VERDICT_KEY_SQL}, jsonb_build_object(
          'id', ${snap.id}::text,
          'credVersion', ${snap.credVersion}::int,
          'at', ${snap.at}::text
        ))`,
      )
    }
    const extraMetadataPatch: SQL | undefined =
      extraLayers.length > 0
        ? extraLayers.reduce(
            (acc, layer) => sql`${acc} || ${layer}`,
            sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb)`,
          )
        : undefined
    const failedApplied = await db
      .update(aiRelayAccountPool)
      .set({
        // 访问票仍活时不累计失败:否则下一轮会用同一个已死的 RT 再撞满阈值,
        // 把「票还活着」的号重新推回摘除态。失败事实已写进 keepalive 台账。
        refreshFailureCount: accessTokenAlive ? 0 : failures,
        tempUnschedulable: accessTokenAlive ? false : shouldRemove ? true : row.tempUnschedulable,
        healthStatus: accessTokenAlive ? 'degraded' : shouldRemove ? 'down' : row.healthStatus,
        lastErrorMessage: note.slice(0, 500),
        updatedAt: failedAt,
        // 访问票还活着 ⇒ 到期列回到票面真实 exp,绝不写成失败时刻。
        ...(accessTokenAlive && accessAliveUntil
          ? { tokenExpiresAt: accessAliveUntil, lastRefreshAt: failedAt }
          : {}),
        ...(authRejected && !accessTokenAlive ? { tokenExpiresAt: failedAt } : {}),
        ...(extraMetadataPatch ? { extraMetadata: extraMetadataPatch } : {}),
      })
      // 失败计数同样走 CAS(SDB-32):快照之后已被别的路径换票成功的号,旧快照的
      // 失败计数/摘除态不得把新票与健康度一起盖回旧值。
      .where(
        and(eq(aiRelayAccountPool.id, row.id), eq(aiRelayAccountPool.credVersion, row.credVersion)),
      )
      .returning({ id: aiRelayAccountPool.id })
    if (failedApplied.length === 0) {
      // CAS 未命中:别的路径已换票成功,本次失败结论随旧快照作废(不写计数、不摘除、
      // 不投摘除告警) —— 告警只有在落库真的发生时才发,避免幽灵摘除。
      logger.info('[relay-account-pool] 失败落账 CAS 未命中(已被他人刷新),本次不写失败态', {
        accountId: row.id,
        providerCode: row.providerCode,
        snapshotCredVersion: row.credVersion,
      })
      return 'skipped'
    }
    if (enteringRemove) {
      /*
       * 2026-12-01 最终收口:保活摘除是调度器的自动处置结果,不是故障。
       * 无论账号有没有 refreshToken,都会因 cookie 缺失/上游临时拒绝而进入这里;
       * 把"进程内自动摘除"当告警发信,只会制造 24h 一次的重复噪音(13:50 / 01:30
       * 那几封都是这种号)。从此只留日志与 extraMetadata 台账,永不发信。
       * 真故障(刷新失败导致服务不可用)由端点/服务/上游健康哨兵另行判定。
       */
      logger.info('[relay-account-pool] 保活摘除属自动处置,只留台账不寄信', {
        accountId: row.id,
        providerCode: row.providerCode,
        failures,
        reason: reason.slice(0, 200),
        hasRenewableCredential: hasRenewableCredentialOf(row),
      })
    }
    return 'failed'
  }
}

/**
 * 巡检入口(多实例安全):先抢分布式锁(SET NX PX),锁被其他实例持有 ⇒ 本轮跳过。
 * 锁在 finally 释放;进程崩溃未释放时靠租约 TTL(10 分钟)自愈。
 *
 * `clientRunningProbe`(2026-11-10 C 档;2026-12-23 扩为可带 activeUid):调用方在**本轮开始时**
 * 当场探测到的「各平台客户端此刻在不在跑」(provider ⇒ true/false/null,或 { running, activeUid })。
 * scheduler 自己不 spawn 进程(判据留在本层、副作用留在调用方);不传/取不到 ⇒ null ⇒ 永久保活号按
 * 「在跑」让位 —— 失效方向是「多让」,不是「多刷」。activeUid = 本机客户端当前登录的账号 uid,
 * 用来把让位从「按平台」收窄到「按账号」(只让客户端真握着票的那一枚,其余号照常续期)。
 */
export type ClientRunningProbe = (
  providerCode: string,
) =>
  | boolean
  | null
  | undefined
  | ClientRunningState
  | Promise<boolean | null | undefined | ClientRunningState>

/**
 * 换票恢复腿(2026-12-08 WAL):把「已换出、已落盘、未写库」的结果补写回库。
 *
 * 崩溃窗口:commitRotation 落盘成功后、UPDATE 之前进程死/连接断 —— 新票只存在于日志里。
 * 没有这一腿,下一轮会拿已作废的旧 rt 再打上游(重放 ⇒ 整族吊销),号就是这么死的。
 * 写法与正常路径同一套 CAS:只在 snapshotCredVersion 仍相等时写;否则说明已被别的
 * 路径换过,本笔作废但照样销账,绝不让过期结果回灌。
 */
export async function recoverPendingRotations(): Promise<number> {
  let recovered = 0
  for (const { key, result } of pendingRotationEntries()) {
    try {
      const now = new Date()
      const refreshExpiresAt = refreshExpiresAtOf(result.refreshExpiresIn ?? undefined, now)
      const applied = await db
        .update(aiRelayAccountPool)
        .set({
          tokenEnc: encryptField(result.token),
          ...(result.refreshToken
            ? { refreshTokenEnc: encryptField(result.refreshToken) }
            : {}),
          ...(result.secrets && Object.keys(result.secrets).length > 0
            ? { secretsEnc: encryptField(JSON.stringify(result.secrets)) }
            : {}),
          ...(result.expiresAt ? { tokenExpiresAt: new Date(result.expiresAt) } : {}),
          ...(refreshExpiresAt !== null ? { refreshExpiresAt } : {}),
          credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
          lastRefreshAt: now,
          refreshFailureCount: 0,
          healthStatus: 'healthy',
          healthCheckedAt: now,
          consecutiveFailures: 0,
          lastErrorMessage: null,
          updatedAt: now,
          extraMetadata: refreshSuccessExtraMetadataPatch(),
        })
        .where(
          and(
            eq(aiRelayAccountPool.id, result.accountId),
            eq(aiRelayAccountPool.credVersion, result.snapshotCredVersion),
          ),
        )
        .returning({ id: aiRelayAccountPool.id })
      if (applied.length > 0) {
        recovered += 1
        markPoolSyncDirty()
        logger.info('[relay-account-pool] 换票恢复腿:补写未入账的新票', {
          accountId: result.accountId,
          providerCode: result.providerCode,
        })
      } else {
        logger.info('[relay-account-pool] 换票恢复腿:结果已被更新版本取代,作废销账', {
          accountId: result.accountId,
          providerCode: result.providerCode,
        })
      }
      markApplied(key)
    } catch (e) {
      // 写库失败(连接断/DB 重启)⇒ 保留 result 相位,下一轮再补写。绝不丢票。
      logger.warn('[relay-account-pool] 换票恢复腿写入失败,保留日志等下一轮', {
        accountId: result.accountId,
        providerCode: result.providerCode,
        reason: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
      })
    }
  }
  return recovered
}

/** 单账号同步签到侧启停态;失败只留痕不阻断清理(对账器/重推腿兜底) */
async function pushCheckinPoolStateForCleanup(
  row: Pick<AiRelayAccountPool, 'id' | 'providerCode' | 'ownerUserId' | 'uid'>,
  state: 'disabled' | 'pool_deleted',
): Promise<void> {
  const platform = checkinPlatformFor(row.providerCode)
  if (!platform) return
  try {
    const res = await pushPoolState(
      platform,
      { poolAccountId: row.id, ownerUserId: row.ownerUserId, uid: row.uid },
      state,
    )
    if (!res.ok && !res.peerMissing) {
      logger.warn('[relay-account-pool] 死号清理同步签到侧状态失败,待对账兜底', {
        accountId: row.id,
        providerCode: row.providerCode,
        state,
        error: res.error,
      })
    }
  } catch (e) {
    logger.warn('[relay-account-pool] 死号清理同步签到侧状态异常,待对账兜底', {
      accountId: row.id,
      providerCode: row.providerCode,
      state,
      error: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
    })
  }
}

/**
 * 终端死号自动清理腿(2027-01-01 立,李总定规):
 * ① 刷新令牌确认吊销 + 访问令牌也失效 ⇒ 自动停用(isEnabled=false)并写入待清理台账
 *    (keepalive.autoPurgeAfter = now + 24h、autoPurgeCredVersion = 当前 credVersion),
 *    同步签到侧 disabled;
 * ② 满 24h 仍无新凭据进池(credVersion 未前进)⇒ CAS 物理删除该行,并推送签到侧
 *    pool_deleted(停用保历史);多实例由巡检分布式锁串行,删除带 credVersion + isEnabled
 *    条件,不会误删刚回灌的新票;
 * ③ 宽限期内新票进池(换票成功/重登/回灌会清台账或推进 credVersion)⇒ 旧台账自动失效,
 *    另行清键,不删号。
 * 只扫 RELAY_PROVIDERS 平台(其它应用商店等平台码不纳入口径);删除前在同一事务里写
 * 跨环境删除墓碑(只存 uid 摘要 + 凭据核心指纹,不落明文),本地同步据此清理旧镜像且不会
 * 把死号再推回来。MiniMax broker 托管行由判据单独排除(生产单写)。
 */
export async function enforceTerminalDeadAccountCleanup(now: Date = new Date()): Promise<{
  examined: number
  scheduled: number
  redisabled: number
  deleted: number
  cleared: number
}> {
  const stats = { examined: 0, scheduled: 0, redisabled: 0, deleted: 0, cleared: 0 }
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        inArray(aiRelayAccountPool.providerCode, [...TERMINAL_AUTO_PURGE_PROVIDERS]),
        or(
          eq(aiRelayAccountPool.healthStatus, 'down'),
          sql`${aiRelayAccountPool.extraMetadata}->'keepalive'->>${AUTO_PURGE_AFTER_KEY_SQL} is not null`,
        ),
      ),
    )
    .limit(200)
  const hours = terminalAutoPurgeAfterHours()
  const purgeAfterIso = new Date(now.getTime() + hours * 60 * 60 * 1000).toISOString()
  const nowIso = now.toISOString()

  for (const row of rows) {
    stats.examined++
    if (!TERMINAL_AUTO_PURGE_PROVIDERS.has(row.providerCode)) continue
    const credVersion = finiteCredVersionOf(row)
    const mark = keepAliveAutoPurgeMarkOf(row)
    const markCurrent = keepAliveAutoPurgeMarkCurrent(row, mark)

    // 新票已进池(credVersion 前进)或台账坏形态 ⇒ 先摘掉旧台账;若仍是终端死号下面会重排
    if (mark && !markCurrent) {
      await db
        .update(aiRelayAccountPool)
        .set({
          extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object('keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) - ${AUTO_PURGE_AFTER_KEY_SQL} - ${AUTO_PURGE_SCHEDULED_AT_KEY_SQL} - ${AUTO_PURGE_CRED_VERSION_KEY_SQL})`,
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      stats.cleared++
      logger.info('[relay-account-pool] 死号待清理台账已随新凭据作废', {
        accountId: row.id,
        providerCode: row.providerCode,
        oldCredVersion: mark.credVersion,
        currentCredVersion: credVersion,
      })
    }

    const dead = terminalDeadForAutoPurge(row, now)
    const activeMark = markCurrent ? mark : null

    if (activeMark) {
      if (!dead) {
        await db
          .update(aiRelayAccountPool)
          .set({
            extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object('keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) - ${AUTO_PURGE_AFTER_KEY_SQL} - ${AUTO_PURGE_SCHEDULED_AT_KEY_SQL} - ${AUTO_PURGE_CRED_VERSION_KEY_SQL})`,
          })
          .where(eq(aiRelayAccountPool.id, row.id))
        stats.cleared++
        logger.info('[relay-account-pool] 死号待清理台账撤销:终端条件已不成立', {
          accountId: row.id,
          providerCode: row.providerCode,
        })
        continue
      }
      if (row.isEnabled !== false) {
        const redisabled = await db
          .update(aiRelayAccountPool)
          .set({ isEnabled: false, updatedAt: now })
          .where(
            and(
              eq(aiRelayAccountPool.id, row.id),
              eq(aiRelayAccountPool.credVersion, activeMark.credVersion),
            ),
          )
          .returning({ id: aiRelayAccountPool.id })
        if (redisabled.length > 0) {
          stats.redisabled++
          await pushCheckinPoolStateForCleanup(row, 'disabled')
          logger.warn('[relay-account-pool] 终端死号被重新启用,已再次自动停用', {
            accountId: row.id,
            providerCode: row.providerCode,
            uid: row.uid,
          })
        }
        continue
      }
      const dueAt = Date.parse(activeMark.after)
      if (Number.isFinite(dueAt) && dueAt <= now.getTime()) {
        let removed: {
          id: string
          providerCode: string
          ownerUserId: string | null
          uid: string
        } | null = null
        try {
          removed = await db.transaction(async (tx) => {
            const deleted = await tx
              .delete(aiRelayAccountPool)
              .where(
                and(
                  eq(aiRelayAccountPool.id, row.id),
                  eq(aiRelayAccountPool.credVersion, activeMark.credVersion),
                  eq(aiRelayAccountPool.isEnabled, false),
                ),
              )
              .returning({
                id: aiRelayAccountPool.id,
                providerCode: aiRelayAccountPool.providerCode,
                ownerUserId: aiRelayAccountPool.ownerUserId,
                uid: aiRelayAccountPool.uid,
                tokenEnc: aiRelayAccountPool.tokenEnc,
                refreshTokenEnc: aiRelayAccountPool.refreshTokenEnc,
                cookiesEnc: aiRelayAccountPool.cookiesEnc,
                secretsEnc: aiRelayAccountPool.secretsEnc,
                tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
              })
            if (deleted.length === 0) return null
            const deletedRow = deleted[0]!
            const credFingerprint = poolAccountCredentialCoreFingerprint(deletedRow)
            if (!credFingerprint) {
              // 算不出凭据核心指纹 ⇒ 同步器无法区分「本地同一枚死票」与「本地已换新票」;
              // 抛错让整个事务回滚(号不删),下一轮再试,绝不产生无法传播的删除。
              throw new Error('删除前无法计算凭据核心指纹')
            }
            await recordPoolAccountTombstone(tx, {
              providerCode: deletedRow.providerCode,
              uid: deletedRow.uid,
              credFingerprint,
              deletedAt: now,
            })
            return {
              id: deletedRow.id,
              providerCode: deletedRow.providerCode,
              ownerUserId: deletedRow.ownerUserId,
              uid: deletedRow.uid,
            }
          })
        } catch (e) {
          logger.warn('[relay-account-pool] 终端死号到期删除失败(墓碑事务已回滚,下轮重试)', {
            accountId: row.id,
            providerCode: row.providerCode,
            reason: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
          })
          continue
        }
        if (removed) {
          stats.deleted++
          markPoolSyncDirty()
          await pushCheckinPoolStateForCleanup(removed, 'pool_deleted')
          logger.warn('[relay-account-pool] 终端死号满宽限期自动删除并写入删除墓碑', {
            accountId: removed.id,
            providerCode: removed.providerCode,
            uid: removed.uid,
            scheduledAt: activeMark.scheduledAt,
            purgeAfter: activeMark.after,
            credVersion: activeMark.credVersion,
          })
        }
      }
      continue
    }

    if (!dead || credVersion === null) continue
    const scheduled = await db
      .update(aiRelayAccountPool)
      .set({
        isEnabled: false,
        updatedAt: now,
        extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object('keepalive', coalesce(${aiRelayAccountPool.extraMetadata}->'keepalive', '{}'::jsonb) || jsonb_build_object(${AUTO_PURGE_AFTER_KEY_SQL}, ${purgeAfterIso}::text, ${AUTO_PURGE_SCHEDULED_AT_KEY_SQL}, ${nowIso}::text, ${AUTO_PURGE_CRED_VERSION_KEY_SQL}, ${credVersion}::int))`,
      })
      .where(
        and(
          eq(aiRelayAccountPool.id, row.id),
          eq(aiRelayAccountPool.credVersion, credVersion),
        ),
      )
      .returning({ id: aiRelayAccountPool.id })
    if (scheduled.length === 0) continue
    stats.scheduled++
    markPoolSyncDirty()
    await pushCheckinPoolStateForCleanup(row, 'disabled')
    logger.warn('[relay-account-pool] 终端死号自动停用并进入待清理', {
      accountId: row.id,
      providerCode: row.providerCode,
      uid: row.uid,
      credVersion,
      scheduledAt: nowIso,
      purgeAfter: purgeAfterIso,
      graceHours: hours,
    })
  }
  return stats
}

export async function sweepAccountPool(
  clientRunningProbe?: ClientRunningProbe,
  options?: { ids?: string[] },
): Promise<AccountPoolSweepResult> {
  if (!accountPoolRefreshEnabled()) {
    logger.info('[relay-account-pool] 从机跳过整轮巡检(RELAY_ACCOUNT_POOL_SWEEP_ENABLED 未显式开启)')
    return {
      refreshed: 0,
      refreshFailed: 0,
      refreshSkipped: 0,
      keepalive: 0,
      healthChecked: 0,
      healthFailed: 0,
      healthRecovered: 0,
      skipped: true,
      refreshExpiresAt: null,
      refreshExpiryWarn: null,
      foreverDeferred: 0,
      qoderRefreshed: 0,
      qoderRefreshFailed: 0,
      workbuddyRefreshed: 0,
      workbuddyRefreshFailed: 0,
    }
  }
  // 换票恢复腿放在锁外(2026-12-08):补写是 CAS 保护下的幂等动作,不需要「谁是巡检主控」;
  // 若放在锁内,主控锁被别的实例/僵尸租约占着时,已换出的新票就一直补不回去,
  // 下一轮换票会拿作废旧票重放 —— 那正是把号刷死的路径。
  try {
    await recoverPendingRotations()
  } catch (e) {
    logger.warn('[relay-account-pool] 换票恢复腿异常(锁外),本轮继续', {
      reason: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
    })
  }
  const lock = await tryAcquireSharedLock(SWEEP_LOCK_NAME, SWEEP_LOCK_TTL_MS, {
    failClosed: true,
  })
  if (!lock) {
    logger.info('[relay-account-pool] 巡检分布式锁未取得(其他实例持有或 Redis 未就绪),本轮跳过')
    return {
      refreshed: 0,
      refreshFailed: 0,
      refreshSkipped: 0,
      keepalive: 0,
      healthChecked: 0,
      healthFailed: 0,
      healthRecovered: 0,
      skipped: true,
      refreshExpiresAt: null,
      refreshExpiryWarn: null,
      foreverDeferred: 0,
      qoderRefreshed: 0,
      qoderRefreshFailed: 0,
      workbuddyRefreshed: 0,
      workbuddyRefreshFailed: 0,
    }
  }
  try {
    return await runSweepOnce(clientRunningProbe, options?.ids)
  } finally {
    await lock.release().catch(() => {})
  }
}

async function runSweepOnce(
  clientRunningProbe?: ClientRunningProbe,
  ids?: string[],
): Promise<AccountPoolSweepResult> {
  // 点名单轮(管理面 body.ids):只处理点名的行;未点名 ⇒ 整池单轮(旧行为)。
  // 点名时四档候选全部加 id 条件,全局对账/清理腿跳过 —— 局部巡检不得顺带全池动作。
  const scope = ids && ids.length > 0 ? [...new Set(ids)] : null
  const out: AccountPoolSweepResult = {
    refreshed: 0,
    refreshFailed: 0,
    refreshSkipped: 0,
    keepalive: 0,
    healthChecked: 0,
    healthFailed: 0,
    healthRecovered: 0,
    skipped: false,
    refreshExpiresAt: null,
    refreshExpiryWarn: null,
    foreverDeferred: 0,
    qoderRefreshed: 0,
    qoderRefreshFailed: 0,
    workbuddyRefreshed: 0,
    workbuddyRefreshFailed: 0,
  }
  // 号池刷新腿分账(仅观测:进 worker 写出的 leg 状态文件,不改任何候选/让位判据)。
  // 2027-01-02:workbuddy 同 qoder 口径(池独占续期、客户端降级为可选回灌源),一并分账。
  const qoderTally = { refreshed: 0, failed: 0 }
  const workbuddyTally = { refreshed: 0, failed: 0 }
  const noteRefreshLegOutcome = (providerCode: string, outcome: RefreshOneOutcome): void => {
    const tally =
      providerCode === 'qoder'
        ? qoderTally
        : providerCode === 'workbuddy'
          ? workbuddyTally
          : null
    if (!tally) return
    if (outcome === 'refreshed') tally.refreshed += 1
    else if (outcome === 'failed') tally.failed += 1
  }
  const now = new Date()
  const deadline = new Date(now.getTime() + refreshAheadMs())
  // 出口选取台账(仅日志观测;不新增 sweep 产出键,保持全标量契约)
  const egress: EgressProxyTally = { proxied: 0, direct: 0 }

  // 客户端状态逐轮逐平台缓存:接管前"当场再探测一次"由调用方完成,本层只消费其结果,
  // 同轮多枚同号不重复问(探测本身可能是同步 spawn,值也要逐字一致)。
  // 2026-12-23 起探测值可以是 { running, activeUid };布尔旧形态经 normalizeClientRunning 归一。
  const probeCache = new Map<string, ClientRunningState>()
  async function clientStateFor(providerCode: string): Promise<ClientRunningState> {
    if (!clientRunningProbe) return { running: null, activeUid: null } // 未提供 = 未判定 = 按在跑让位(方向见 verdict)
    const cached = probeCache.get(providerCode)
    if (cached) return cached
    let value: ClientRunningState = { running: null, activeUid: null }
    try {
      value = normalizeClientRunning(await clientRunningProbe(providerCode))
    } catch {
      // 探测炸 ⇒ 未判定,按在跑处理;绝不因异常冒「没在跑」授权接管
      value = { running: null, activeUid: null }
    }
    probeCache.set(providerCode, value)
    return value
  }

  /** 本轮对一枚号的让位判定:永久保活走 C 档三态判据,普通 client-first 也吃同一套三态。 */
  async function deferOfRow(row: AiRelayAccountPool): Promise<{ defer: boolean; reason: string }> {
    const state = await clientStateFor(row.providerCode)
    const running = state.running
    if (keepAliveForeverOf(row)) {
      const verdict = keepAliveForeverVerdictOf(row, now, state)
      if (verdict.reason === 'defer-cap-exceeded') {
        // 让位超过硬上限被强制接管:必须留痕告警(不新增 sweep 产出键,保持全标量契约)。
        logger.warn('[relay-account-pool] 永久保活让位超过硬上限,强制接管续期', {
          accountId: row.id,
          providerCode: row.providerCode,
          uid: row.uid,
          lastRefreshAt: row.lastRefreshAt ?? null,
          capHours: keepaliveForeverDeferCapHours(),
        })
      }
      return { defer: verdict.defer, reason: verdict.reason }
    }
    const defer = shouldDeferRefresh(row, now, process.env, state.running)
    return {
      defer,
      reason:
        running === true
          ? 'client-running'
          : defer
            ? 'client-first-token-not-expired'
            : 'token-expired-client-not-running',
    }
  }

  // ── 0c. 换票恢复腿(2026-12-08):先补写上一轮「已换出未写库」的新票,再巡检 ──
  // 必须在任何换票之前跑:否则本轮会拿已作废的旧 rt 打上游,重放即整族吊销。
  // 锁外已跑过一遍(见 sweepAccountPool);这里在持锁上下文里再收一次,覆盖「等锁期间
  // 发生的换票」。两次都是幂等 CAS,重复无害。
  if (!scope) {
    try {
      await recoverPendingRotations()
    } catch (e) {
      logger.warn('[relay-account-pool] 换票恢复腿异常,本轮继续巡检', {
        reason: e instanceof Error ? e.message.slice(0, 200) : String(e).slice(0, 200),
      })
    }
  }

  // ── 0. 台账保留期清理(24h 节流;每 5 分钟一轮 sweep 但不会每轮 delete) ──
  if (!scope) await maybePurgeUsageLedger()

  // ── 0b. 跨池重复自愈(2026-11-14) ──
  // 同一上游账号被导入两次会留下两条行(运营池一份 + 个人池一份):轮换式 refreshToken 是一次性
  // 票,两条行各自续期就互相消费 —— 先刷的吃掉票,后刷的必然 401 被摘除,并每 24h 报一封
  // 「号池保活摘除」。两套部分唯一索引只管得住同一归属内,跨归属这层结构上允许重复 ⇒ 只能业务
  // 侧收敛,且必须每轮自动做,不依赖人工发现。点名单轮不跑(局部巡检不得顺带全池动作);
  // 零重复只付一次 GROUP BY。删除行的签到侧由对账收敛器象限 2 兜底,这里不重复推送。
  if (!scope) {
    try {
      const dedupe = await dedupeCrossPoolDuplicates()
      if (dedupe.merged > 0) {
        logger.warn('[relay-account-pool] 跨池重复自愈完成(同一上游账号只保留一条续期链)', {
          merged: dedupe.merged,
          droppedRows: dedupe.droppedRows,
        })
      }
    } catch (e) {
      logger.warn('[relay-account-pool] 跨池重复自愈失败(不阻断本轮巡检)', { err: e })
    }
  }

  // ── 1. 临期刷新(并发上限 SWEEP_CONCURRENCY) ──
  const expiringWhere = expiringRefreshWhere(deadline)
  const expiring = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(scope ? and(expiringWhere, inArray(aiRelayAccountPool.id, scope)) : expiringWhere)
    .limit(BATCH_LIMIT)
  await runWithConcurrency(expiring, SWEEP_CONCURRENCY, async (row) => {
    // RT 已在当前凭据版本被判死 ⇒ 本轮不刷(不拿死票再撞上游),等新凭据进池(credVersion 前进)
    if (rtDeadAtCurrentCredential(row)) {
      out.refreshSkipped++
      return
    }
    const verdict = await deferOfRow(row)
    if (verdict.defer) {
      // client-first:票还没过期,刷新 = 和本机客户端抢轮换(会把客户端顶下线)。
      // 客户端新票由 scripts/sync-trae-client-session.mjs 每 10 分钟回灌;
      // 票一旦真过期(客户端已不在续期)这里不再拦,池兜底刷。
      // 永久保活号走 C 档三态判据(2026-11-10):让位必须留声(计数 + 逐枚日志),不许静默。
      out.refreshSkipped++
      if (keepAliveForeverOf(row)) {
        out.foreverDeferred++
        logger.info('[relay-account-pool] 永久保活号本轮让位客户端(未接管)', {
          accountId: row.id,
          providerCode: row.providerCode,
          uid: row.uid,
          reason: verdict.reason,
        })
      }
      return
    }
    // 能力判据必须走 isRefreshableProviderCode(方法存在 ≠ 真能刷新):
    // doubao/loomy 的 refreshToken 是恒 null 空壳,若按"方法存在"去刷,每轮记一次失败,
    // 3 次即把好号自动摘除。口径单源见 relay-upstream-adapters 的同名函数头注。
    if (!isRefreshableProviderCode(row.providerCode)) {
      out.refreshSkipped++
      return
    }
    const outcome = await refreshOneOutcome(row, egress)
    noteRefreshLegOutcome(row.providerCode, outcome)
    if (outcome === 'refreshed') out.refreshed++
    else if (outcome === 'skipped') out.refreshSkipped++
    else out.refreshFailed++
  })

  // ── 1.5 空闲保活(2026-10-26 立,遵循统一工程规范)──
  // 上游会清理闲置的 refresh 会话(撞过 invalid_grant 才发现),临期档只救「快过期」的,
  // 救不了「长期没人用」的。这里把「闲置」单独成档:超窗就先续一把,续票失败同走
  // refreshOne 的累计与摘除,不给第二份口径。分布式锁与临期档同轮,不会多实例抢刷。
  const keepaliveDays = keepaliveIdleDays()
  const foreverHours = keepaliveForeverIdleHours()
  // 永久保活号若已被上一轮的失败计数摘除,它此刻对四档候选全部不可见 = 静默等死。
  // 解摘排在保活轮之前:本轮解摘的号本轮就能被续,不必再等一个退避窗。
  // 2026-12-07:先做「访问票还活着」的恢复 —— RT 死 ≠ 号死,存量 access token 仍可
  // 服务到 exp 的号必须立刻回到调度池,不能被旧失败计数和 terminalVerdict 静默掉。
  const accessRestored = await restoreAccessTokenAliveAccounts(now).catch((e: unknown) => {
    logger.warn('[relay-account-pool] 访问票恢复可调度异常(不影响巡检)', {
      error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
    })
    return []
  })
  if (accessRestored.length > 0) {
    logger.warn('[relay-account-pool] 访问票仍有效,已恢复可调度', {
      count: accessRestored.length,
      accounts: accessRestored.map((r) => `${r.providerCode}/${r.uid}@${r.aliveUntil}`).join(','),
    })
  }
  const revived = await reviveKeepAliveForeverAccounts(now).catch((e: unknown) => {
    logger.warn('[relay-account-pool] 永久保活解摘异常(不影响巡检)', {
      error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
    })
    return []
  })
  if (revived.length > 0) {
    logger.warn('[relay-account-pool] 永久保活号自动解摘', {
      count: revived.length,
      accounts: revived.map((r) => `${r.providerCode}/${r.uid}`).join(','),
    })
  }
  // cookie 换票型平台(Trae)短退避:30 分钟就允许再试,不必等 6h 长窗。
  // 只在「cookies_enc 仍在」时命中;真正两条腿都死的号仍走上面的 6h 档。
  const cookieRevived = await reviveKeepAliveForeverAccounts(now, 0.5, { cookieOnly: true }).catch(
    (e: unknown) => {
      logger.warn('[relay-account-pool] cookie 通道短退避解摘异常(不影响巡检)', {
        error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
      })
      return []
    },
  )
  if (cookieRevived.length > 0) {
    logger.warn('[relay-account-pool] cookie 通道短退避解摘', {
      count: cookieRevived.length,
      accounts: cookieRevived.map((r) => `${r.providerCode}/${r.uid}`).join(','),
    })
  }
  if (keepaliveDays !== null || foreverHours !== null) {
    // 普通档被显式关闭(0/off)时永久保活档仍要跑:给普通窗口一枚永不命中的边界,
    // 让 or() 只剩 forever 分支有效 —— 「关掉普通号保活」不等于「连机主点名要保的也一起死」。
    const idleCutoff =
      keepaliveDays === null
        ? NEVER_IDLE_CUTOFF
        : new Date(now.getTime() - keepaliveDays * 24 * 60 * 60 * 1000)
    const foreverCutoff =
      foreverHours === null ? undefined : new Date(now.getTime() - foreverHours * 60 * 60 * 1000)
    const idleWhere = keepaliveIdleWhere(idleCutoff, foreverCutoff)
    const idles = await dbRead
      .select()
      .from(aiRelayAccountPool)
      .where(scope ? and(idleWhere, inArray(aiRelayAccountPool.id, scope)) : idleWhere)
      .limit(KEEPALIVE_MAX_PER_SWEEP)
    // 余额守护摘除的低余额永久保活号不满足 temp_unschedulable=false;单独捞回并入本轮候选,
    // 让它们继续 refreshToken 续期(调度仍被 temp 挡着,不会产生流量)。
    const balanceGuardedIdles = foreverCutoff
      ? await dbRead
          .select()
          .from(aiRelayAccountPool)
          .where(
            scope
              ? and(balanceGuardKeepaliveWhere(foreverCutoff), inArray(aiRelayAccountPool.id, scope))
              : balanceGuardKeepaliveWhere(foreverCutoff),
          )
          .limit(KEEPALIVE_MAX_PER_SWEEP)
      : []
    const idleSeen = new Set(idles.map((r) => r.id))
    const mergedIdles = [
      ...idles,
      ...balanceGuardedIdles.filter((r) => !idleSeen.has(r.id)),
    ].slice(0, KEEPALIVE_MAX_PER_SWEEP)
    out.keepalive = mergedIdles.length
    if (mergedIdles.length > 0) {
      logger.info('[relay-account-pool] 空闲保活轮开始', {
        candidates: mergedIdles.length,
        balanceGuarded: balanceGuardedIdles.filter((r) => !idleSeen.has(r.id)).length,
        idleDays: keepaliveDays ?? 'off',
        foreverHours: foreverHours ?? 'off',
      })
    }
    await runWithConcurrency(mergedIdles, SWEEP_CONCURRENCY, async (row) => {
      // RT 已在当前凭据版本被判死 ⇒ 本轮不刷,避免死号每 24h 再空撞一次上游鉴权点
      if (rtDeadAtCurrentCredential(row)) {
        out.refreshSkipped++
        return
      }
      const verdict = await deferOfRow(row)
      if (verdict.defer) {
        out.refreshSkipped++
        if (keepAliveForeverOf(row)) {
          out.foreverDeferred++
          logger.info('[relay-account-pool] 永久保活号空闲保活轮让位客户端(未接管)', {
            accountId: row.id,
            providerCode: row.providerCode,
            uid: row.uid,
            reason: verdict.reason,
          })
        }
        return
      }
      // 能力判据与临期档同源(2026-11-10):方法存在 ≠ 真能刷新。doubao/loomy 的空壳
      // refreshToken 恒回 null,按方法存在去刷会让这两档平台每轮保活白记一次 refreshFailed。
      if (!isRefreshableProviderCode(row.providerCode)) {
        out.refreshSkipped++
        return
      }
      const outcome = await refreshOneOutcome(row, egress)
      noteRefreshLegOutcome(row.providerCode, outcome)
      if (outcome === 'refreshed') out.refreshed++
      else if (outcome === 'skipped') out.refreshSkipped++
      else out.refreshFailed++
    })
  }

  // ── 2. 健康复检(并发上限 SWEEP_CONCURRENCY;未判定结果按退避复检) ──
  const recheckBefore = new Date(Date.now() - HEALTH_RECHECK_MS)
  const healthRecheckConds = [
    eq(aiRelayAccountPool.isEnabled, true),
    // 未摘除的,或摘除但已重新启用的
    eq(aiRelayAccountPool.tempUnschedulable, false),
    // unknown 首检/退避,healthy 与 degraded 同样定期重验,杜绝假绿
    inArray(aiRelayAccountPool.healthStatus, [...ACCOUNT_SCHEDULABLE_HEALTH_STATES]),
    // 新导入或从未检查的立即受检;其余按 30 分钟间隔复检
    or(
      isNull(aiRelayAccountPool.healthCheckedAt),
      lt(aiRelayAccountPool.healthCheckedAt, recheckBefore),
    ),
  ]
  const unknowns = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(...healthRecheckConds, ...(scope ? [inArray(aiRelayAccountPool.id, scope)] : [])),
    )
    .limit(BATCH_LIMIT)
  await runWithConcurrency(unknowns, SWEEP_CONCURRENCY, async (row) => {
    const adapter = getRelayAdapter(row.providerCode)
    if (!adapter) {
      // 静默 return 会让"平台适配器没注册上"永远看不见(2026-10-24 实测:
      // 号池三轮 sweep 都跑完、该号却一直停在 unknown,无任何日志可查)
      logger.warn('[relay-account-pool] 健康检查跳过:平台适配器未注册', {
        providerCode: row.providerCode,
        accountId: row.id,
      })
      return
    }
    try {
      const proxyUrl = await resolveEgressProxy(row, egress)
      const outcome = await adapter.checkHealth(ctxOf(row, decryptAccountCredentials(row)), {
        proxyUrl,
      })
      const now = new Date()
      // 认证探针通过 ≠ 业务能干活:连续真实失败≥3 的 degraded 号在观察期内保留降级,
      // 不因探活成功被洗回 healthy;到期后放行一次真实探测机会。
      const hold = outcome.ok
        ? degradedHealthHoldDecision(row, now.getTime())
        : { hold: false, clearHold: false }
      // 健康回写同样走 credVersion CAS(SDB-32):checkHealth 是数秒的 HTTP,期间转发层
      // 401 自愈 / 管理面自愈可能已换票并 credVersion+1;旧快照回写会把新票判 down,
      // 并把 tokenExpiresAt 收敛到当下(最长 30 分钟才可能回绿)。
      const applied = await db
        .update(aiRelayAccountPool)
        .set({
          // 未判定保留 unknown,不写 down(§0.3:取不到 ≠ 失效)
          healthStatus: hold.hold ? 'degraded' : healthStatusOf(outcome),
          healthCheckedAt: now,
          // 健康检查通过且不在业务降级观察期 = 链路已恢复,转发熔断计数同笔归零;
          // 观察期内保留失败计数,避免把刚撞墙的号洗成首选。
          ...(outcome.ok && !hold.hold ? { consecutiveFailures: 0 } : {}),
          lastErrorMessage: hold.hold
            ? row.lastErrorMessage
            : outcome.ok
              ? null
              : (outcome.error ?? '健康检查失败').slice(0, 500),
          updatedAt: now,
          ...(hold.degradedHoldUntil
            ? {
                extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object(${DEGRADED_HOLD_UNTIL_KEY}, ${hold.degradedHoldUntil}::text)`,
              }
            : hold.clearHold
              ? {
                  extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) - ${DEGRADED_HOLD_UNTIL_KEY}`,
                }
              : {}),
          // 上游明确拒收 → 到期列收敛到当下(与健康降级同一次写)。
          // 未来到期时刻从此不能再被当成「票仍可用」的证据;5xx 未判定不碰该列。
          ...(outcome.ok === false && outcome.authFailed === true ? { tokenExpiresAt: now } : {}),
        })
        .where(
          and(
            eq(aiRelayAccountPool.id, row.id),
            eq(aiRelayAccountPool.credVersion, row.credVersion),
          ),
        )
        .returning({ id: aiRelayAccountPool.id })
      if (applied.length === 0) {
        // 快照之后已有别的路径换票成功 ⇒ 本次结论随旧快照作废(不重试、不覆盖新票)
        out.healthFailed++
        logger.warn('[relay-account-pool] 健康回写 CAS 未命中:快照版本已过期,跳过回写', {
          accountId: row.id,
          providerCode: row.providerCode,
          snapshotCredVersion: row.credVersion,
        })
        return
      }
      // 只有结论真的落到库里才算"检查过":落库失败时 healthChecked 不虚增
      out.healthChecked++
    } catch (err) {
      // 单账号检查/落库异常不中断整轮,但必须进账 —— 否则"这号看过没"永远无答案
      out.healthFailed++
      logger.warn('[relay-account-pool] 健康检查/落库异常', {
        accountId: row.id,
        providerCode: row.providerCode,
        error: err instanceof Error ? err.message : String(err),
      })
    }
  })

  // ── 3. down 账号恢复尝试(可按 cookie 或 refreshToken 再取凭据,且未超失败阈值) ──
  const downWhere = downRecoveryWhere()
  const downs = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(scope ? and(downWhere, inArray(aiRelayAccountPool.id, scope)) : downWhere)
    .limit(10)
  for (const row of downs) {
    if (row.refreshFailureCount >= REFRESH_FAILURE_LIMIT) continue
    // RT 已在当前凭据版本被判死 ⇒ 不再走 down 恢复轮重试(等新凭据进池)
    if (rtDeadAtCurrentCredential(row)) continue
    const verdict = await deferOfRow(row)
    if (verdict.defer) {
      // 同上:票未过期不抢客户端的轮换权;永久保活号让位同样要留声(2026-11-10 C 档)
      if (keepAliveForeverOf(row)) {
        out.foreverDeferred++
        logger.info('[relay-account-pool] 永久保活号 down 恢复轮让位客户端(未接管)', {
          accountId: row.id,
          providerCode: row.providerCode,
          uid: row.uid,
          reason: verdict.reason,
        })
      }
      continue
    }
    if (!isRefreshableProviderCode(row.providerCode)) continue
    // 走三态版取 outcome(布尔版只是它的兼容壳):qoder 刷新腿分账需要区分 skipped/failed。
    const outcome = await refreshOneOutcome(row, egress)
    noteRefreshLegOutcome(row.providerCode, outcome)
    if (outcome === 'refreshed') out.healthRecovered++
  }

  // 3.5 终端死号自动停用/清理(只整池轮跑,点名轮不碰全池)
  if (!scope) {
    try {
      const cleanup = await enforceTerminalDeadAccountCleanup(new Date())
      if (cleanup.scheduled > 0 || cleanup.deleted > 0 || cleanup.cleared > 0) {
        logger.info('[relay-account-pool] 终端死号自动清理腿完成', cleanup)
      }
    } catch (e) {
      logger.warn('[relay-account-pool] 终端死号自动清理腿异常(不影响巡检)', {
        error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
      })
    }
  }
  // ── 4. O64 号池↔签到对账收敛(断链自愈;失败不中断 sweep,下轮继续) ──
  // 结果走日志留痕,不进返回键集(见接口处注记:两条分支同键 + 全标量契约)。
  if (!scope) {
    try {
      const reconciled = await reconcileCheckinSync()
      logger.info(
        '[relay-account-pool] O64 对账收敛完成',
        reconciled as unknown as Record<string, unknown>,
      )
    } catch (e) {
      logger.warn('[relay-account-pool] 对账收敛器异常(不影响巡检)', {
        error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
      })
    }
  }

  // ── 4.5 O64 断链待推重推:retryPendingCheckinSyncs 直接读 pending 标记重推;
  //    reconcile(步骤4)仅按"缺/版本落后"补推、读不到 extraMetadata.checkinSync.pending,
  //    覆盖不到响应丢失但已同步/state 待推/无引擎平台等 sticky-pending。两者同在分布式锁内、幂等、互不冲突。
  if (!scope) {
    try {
      const retried = await retryPendingCheckinSyncs()
      logger.info(
        '[relay-account-pool] O64 断链待推重推完成',
        retried as unknown as Record<string, unknown>,
      )
    } catch (e) {
      logger.warn('[relay-account-pool] 待推重推异常(不影响巡检)', {
        error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
      })
    }
  }

  if (egress.proxied + egress.direct > 0) {
    logger.info('[relay-account-pool] 本轮出口选取', {
      proxied: egress.proxied,
      direct: egress.direct,
    })
  }

  // ── 6. 低频签到 enabled 对账腿(2026-11-09 立;按间隔自节流,内部自吞异常) ──
  // 与每轮的 4/4.5 两条腿互补:那两条按 poolAccountId + 版本差收敛,本腿按
  // derive_account_identity 同一身份键复核 enabled,专治「号池侧从未变化」的初始态漂移。
  if (!scope) await maybeReconcileCheckinEnabledState(now)

  // ── 5. refresh 绝对寿命预警(60 天):池内最早 refresh_expires_at < 7 天即告急 ──
  // 该列只在适配器真实回传 refreshExpiresIn 时写入;null 行不参与统计(未知 ≠ 永不失效)。
  // 判据落点说明:没有只服务该域的既有 check-*.mjs(容量哨兵管的是「可用数=0」,不是寿命),
  // 故按票面要求落在巡检结果里,给明确的 warn 级结论 + refreshExpiresAt,消费面写入调度日志。
  const earliestRefreshExpiry = await readEarliestRefreshExpiry()
  out.refreshExpiresAt = earliestRefreshExpiry ? earliestRefreshExpiry.toISOString() : null
  out.refreshExpiryWarn = refreshExpiryWarningOf(earliestRefreshExpiry, new Date())
  if (out.refreshExpiryWarn) {
    logger.warn('[relay-account-pool] refresh 窗口提前预警', {
      refreshExpiresAt: out.refreshExpiresAt,
      warn: out.refreshExpiryWarn,
    })
  }

  out.qoderRefreshed = qoderTally.refreshed
  out.qoderRefreshFailed = qoderTally.failed
  out.workbuddyRefreshed = workbuddyTally.refreshed
  out.workbuddyRefreshFailed = workbuddyTally.failed
  return out
}

/**
 * 暂停分类(2026-12-08 补:判据此前只活在 paused-account-recheck-classify.test.ts 的引用里,
 * 调度器本身没有这个导出 ⇒ 测试与生产都编译不过)。
 *
 * 只收「重试也不会自愈」的三类,其余一律 null(留在 down 继续重试/重新授权):
 * - quota:额度耗尽(remaining=0 / 额度已用完 / quota exceeded / insufficient_quota);
 * - credit:余额或积分不足(402 insufficient balance / 积分余额不足);
 * - credential:仅 MiniMax 的 401 —— 公开 API 不认 OAuth 票型(缺 API secret key)。
 * 非 MiniMax 的 401 必须留在 down 走重新授权,判成 paused 等于把故障号藏起来。
 */
export type PausedKind = 'quota' | 'credit' | 'credential'

const QUOTA_HINTS: readonly RegExp[] = [
  /remaining\s*=\s*0/i,
  /额度[^。；;]{0,16}(用完|为\s*0|:\s*0|0\b)/,
  /quota\s*(exceeded|exhausted|depleted)/i,
  /insufficient_quota/i,
]

const CREDIT_HINTS: readonly RegExp[] = [
  /insufficient[_ ]balance/i,
  /余额不足/,
  /积分(余额)?不足/,
]

export function pausedKindOf(
  providerCode: string,
  // 票种(API key / OAuth)当前不参与判定:401 与 402 的语义已经在文案里分得开,
  // 保留这个入参是为了调用点签名稳定(巡检与复检两条腿都按位置传)。
  _keyType: string | null,
  message: string | null,
): PausedKind | null {
  const text = (message ?? '').trim()
  if (!text) return null

  if (QUOTA_HINTS.some((re) => re.test(text))) return 'quota'
  if (CREDIT_HINTS.some((re) => re.test(text))) return 'credit'

  // 票型档:只有 MiniMax 的 401 属于「OAuth 票型不被公开 API 接受」,可 pause 等换 API key。
  // 余额不足的 402 已在上面 credit 档拦下,不会走到这里被误判成票型。
  if (providerCode === 'minimax' && /\b401\b/.test(text)) return 'credential'

  return null
}

/**
 * 额度读数(2026-12-08 补,同上:只在测试里被引用过)。
 *
 * 优先级 remaining → packs 求和 → total-used;读不出数字一律 null,
 * **不用 0 冒充「没额度」**(0 是「额度耗尽」的有效读数,两者语义相反)。
 */
export function quotaBalanceOf(result: unknown): number | null {
  const payload = result as
    | {
        ok?: boolean
        quota?: {
          remaining?: unknown
          total?: unknown
          used?: unknown
          packs?: Array<{ remaining?: unknown } | null> | null
        } | null
      }
    | null
    | undefined
  if (!payload || payload.ok !== true || !payload.quota) return null
  const quota = payload.quota

  if (typeof quota.remaining === 'number' && Number.isFinite(quota.remaining)) {
    return quota.remaining
  }

  if (Array.isArray(quota.packs)) {
    let sum = 0
    let seen = false
    for (const pack of quota.packs) {
      if (pack && typeof pack.remaining === 'number' && Number.isFinite(pack.remaining)) {
        sum += pack.remaining
        seen = true
      }
    }
    if (seen) return sum
  }

  if (typeof quota.total === 'number' && typeof quota.used === 'number') {
    return quota.total - quota.used
  }

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
