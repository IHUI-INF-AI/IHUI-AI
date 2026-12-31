// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * MiniMax Code(mcode)会话回灌落库(2026-10-31 立)—— 客户端为主、池只读回灌策略的写入端。
 *
 * 立因:mcode 桌面端会轮换 accessToken/refreshToken(auth.json 的 generation 递增),而号池里
 * 那枚 minimax 票是人工导入时的快照 ⇒ token 一过期就永久 down。`minimax-adapter` 又刻意
 * **不实现** refreshToken(刷新端点无公开文档,不猜)⇒ 池自身没有任何自愈通道,本腿是唯一出路。
 *
 * 与 `relay-import-*.ts`(整条覆盖 + 重置健康状态)不同:本脚本只动凭证列并
 * `credVersion + 1`(签到侧按版本防降级),并存**证据**上恢复健康态(见 `revivePatchOf`):
 * 只有当客户端递来「与池内不同且尚未过期」的票时,才把 down/degraded/被摘除的行放回 unknown
 * 让巡检重新定级 —— 同票 / 过期票一律不碰健康字段(否则每 10 分钟一次的回灌会把 down 洗成
 * unknown,§0.3 取不到 ≠ 失效)。
 *
 * 身份识别(2026-10-31 立,2026-11-06 实测更正):`mapMinimaxImport` 的 uid 是
 * `auto:sha256(recordKey:token)`,**随 token 旋转而变**,照 uid 找行在票一换之后找不到。
 * 但 `recordKey` 也不是账号身份 —— 实测:本机 `auth.json` 只有一个会话槽
 * (`com.minimax.mcode.oauth.prod.cn\u0000<后缀>`),号池三枚 minimax 行的 `secrets.recordKey`
 * **逐字节全等于这一个槽名**(其中两枚连 `loginEpoch` 都相同 ⇒ 同一次登录的两份副本)。
 * 所以按 recordKey 认行只能认到「本机这个槽此刻装着谁的票」,一台机结构上不可能同时保活
 * 多枚 mcode 号。由此两条硬规矩:
 *   ① 无人值守的回灌(cron)继续按 recordKey 认运营池那一行 —— 它就是这个槽的镜像,正确;
 *   ② 人工切号/切回时必须由编排器把 `--uid=<池行uid>` 随载荷带上点名目标行;点名未命中
 *      一律拒写(见下面的 `none` 分支),因为自动入池重算出来的 uid 与点名的不是同一个,
 *      悄悄建行 = 操作者以为写进 A 行、实际多出孤儿行。
 * uid 列本身不改写(它是签到/台账的引用键)。
 *
 * 归属收窄(2026-11-01 收口,与 trae/qoder/workbuddy 同型):候选查询**不再带
 * `owner_user_id IS NULL`**——本机客户端号若已被某用户个人池持有,回灌必须看得见它,
 * 否则会走自动入池再建一条运营池行(同一上游号两行并存,与 qoder 事故同型)。两级命中出的
 * 候选集交 `chooseSyncTargetRow` 定归属(运营池唯一行优先 / 个人池唯一行 / 多行 ambiguous 拒写);
 * 写库一律按主键 `eq(id)`。判据单源在 `relay-session-sync-target.ts`,本文件不复算。
 *
 * 编排上游 = `scripts/sync-minimax-client-session.mjs`(提取本机 auth.json → stdin)。
 * 退出码:0 全部处理完(含 skip/自动入池)/ 1 有行写入失败 / 2 参数·输入·环境未判定。
 * 任何输出面不得含凭据明文(只报 uid / 区域 / 到期 / 计数)。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { readStdin } from './relay-stdin.js'
import { asTrimmedString as cstr } from '@ihui/shared/utils/trim-string'
import { dirname, resolve as resolvePath } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url))
const API_DIR = resolvePath(SCRIPT_DIR, '..')

// .env 必须早于服务模块导入(它们在建连/加密时读环境)
import { config } from 'dotenv'
config({ path: resolvePath(API_DIR, '.env') })

const { eq, sql } = await import('drizzle-orm')
const { aiRelayAccountPool } = await import('@ihui/database')
const { encryptField, decryptField } = await import('../src/utils/crypto.js')
const { db } = await import('../src/db/index.js')
// 判据单源(§0.6):回灌决策沿用 Trae/Qoder 那条(与平台无关),经 __test__ 出口取用
const traeSync = await import('./relay-trae-session-sync.js')
const decideSync = traeSync.__test__.decideSync
const parseIso = traeSync.__test__.parseIso
// rt 终点键名单源与 Trae/Qoder 腿共用(§0.6):消费端不得各写一份字面量
const clientRefreshExpiryRaw = traeSync.__test__.clientRefreshExpiryRaw
// 心跳写回腿也与 Trae/Qoder 同一条(本腿不写第二份 jsonb 合并 SQL)
const touchClientHeartbeat = traeSync.touchClientHeartbeat
// 目标行选择单源(2026-11-01 第四条腿收口):运营池优先 / 个人池唯一行 / 多行拒写。
// 候选查询去掉 owner 过滤,本机号落个人池时不再走自动入池造重复行(与 qoder 事故同型)。
const { chooseSyncTargetRow } = await import('../src/services/relay-session-sync-target.js')

import type { SyncReason } from '../src/services/relay-session-sync-decision.js'
import type { ImportAccountInput } from '../src/services/relay-account-pool-service.js'
import { parseArgs } from './relay-session-sync-args.js'

/** mcode auth.json 单条记录(提取器 raw 直通)+ 编排器补的 ISO 到期 */
interface MinimaxSyncCandidate {
  /** 池内 uid(载荷显式给出时才用;提取器不给) */
  uid?: string | null
  recordKey?: string | null
  region?: string | null
  accessToken?: string | null
  /** accessToken 的别名(手写载荷兼容),两者取其一 */
  token?: string | null
  refreshToken?: string | null
  expiresAt?: string | null
  expiresAtMs?: number | null
  refreshExpiresAt?: string | null
  clientId?: string | null
  scopes?: string[] | null
  audience?: string | null
  tokenType?: string | null
  loginEpoch?: string | null
  sourcePath?: string | null
}

interface MinimaxSyncPayload {
  providerCode: string
  accounts: MinimaxSyncCandidate[]
  /** 客户端心跳时刻(编排器探测在跑/未知时带;不带 = 没证据,不写心跳) */
  clientActiveAt?: string | null
  /**
   * 本机 mcode 登录态 auth-state.json 的 status(非凭据;取数端读到才带)。
   * 非可续态(非 authenticated/refreshing)⇒ 死票守卫:凭证列一律 skip(见 runSync),
   * 防止退出登录后残留的死票每 10 分钟镜回池、覆盖池里已轮换出的新 rt。
   * 不带(旧取数端/人工载荷)⇒ 放行,行为与既有完全一致。
   */
  clientAuthStatus?: string | null
  meta?: Record<string, unknown>
}

/**
 * 可续期登录态名单 —— 与 `scripts/lib/minimax-auth-extract.mjs` 的 `RENEWING_STATUSES`
 * 同一份镜像(tsx 不 import mjs,两处改一处必须同步;名单只有两个取值,漂移风险由测试锁)。
 */
const RENEWING_CLIENT_AUTH = new Set(['authenticated', 'refreshing'])

/**
 * 死票守卫判据(纯函数,测试直打):载荷缺省/空白 ⇒ false(放行,旧行为原样);
 * 可续态 ⇒ false(放行);已知死态(anonymous/logging_out/expired/error…)⇒ true
 * ⇒ runSync 对全部账号只记 skip、不写凭证列、不拨心跳。
 */
function clientAuthDeadOf(status: string | null | undefined): boolean {
  const s = typeof status === 'string' ? status.trim() : ''
  return s !== '' && !RENEWING_CLIENT_AUTH.has(s)
}

/**
 * 是否由生产侧 `minimax_token_broker` 单写续期。
 *
 * 立因(2026-12-31 实测):生产 broker 已按真实约 30 分钟寿命提前换票,但本机
 * mcode auth.json 停在旧票(expiresAtMs 是上游展示的 12 小时假寿命)且 mtime 更旧;
 * 本机用户态守护每 10 分钟把旧票当「client-newer」镜回池,再经 pool-sync 覆盖生产,
 * 把 broker 刚换出的新票与 refresh_token 冲掉。broker 落票时在号池行打
 * `minimaxBrokerManaged` 标记,回灌腿见到该标记一律跳过,不再参与轮换竞争。
 */
function isBrokerManaged(extraMetadata: unknown): boolean {
  let meta: unknown = extraMetadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      return false
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false
  return (meta as Record<string, unknown>).minimaxBrokerManaged === true
}

/** 池面单行切片(secrets 已解密;解不出 ⇒ null 并计入 undecryptable) */
interface PoolRowSlice {
  id: string
  uid: string
  tokenPlain: string | null
  tokenExpiresAt: Date | null
  refreshExpiresAt: Date | null
  secrets: Record<string, unknown> | null
  healthStatus: string
  refreshFailureCount: number
  tempUnschedulable: boolean
  /** 归属:null=运营池,非 null=某用户个人池。chooseSyncTargetRow 定归属用(2026-11-01 加) */
  ownerUserId: string | null
  /** 是否由生产侧 minimax_token_broker 单写续期(客户端槽位旧票不得覆盖) */
  brokerManaged: boolean
}

/** 健康态恢复补丁(只上行不下行) */
interface HealthRevival {
  healthStatus: 'unknown'
  refreshFailureCount: number
  lastErrorMessage: null
  tempUnschedulable: false
}

interface RowOutcome {
  uid: string
  /**
   * 单行处置原因。除 SyncReason / 'auto-import' 之外,允许 `client-auth-*` 形态:
   * 死票守卫(2026-11-12,计划 §3)按 `client-auth-${clientAuthStatus}` 上报
   * (如 `client-auth-expired` / `client-auth-logged-out`),summary.json 消费侧
   * 按前缀分流统计,不丢这条诊断信息。前缀闭合在本文件内,不外溢。
   */
  decision: SyncReason | 'auto-import' | 'broker-managed' | `client-auth-${string}`
  applied: boolean
  error?: string
}

interface MinimaxSyncSummary {
  ok: boolean
  dryRun: boolean
  providerCode: 'minimax'
  total: number
  applied: number
  skipped: number
  missing: number
  failed: number
  /** 本机新登录账号自动入池数(池内无行 → 走 importAccounts 建行;dry-run 只报不写) */
  imported: number
  /** 凭证轮换后健康态被放回 unknown 的行数(仅 down/degraded/被摘除行) */
  revived: number
  /** 池内 minimax 行里 secrets 解不出的行数(身份识别对它们失效,如实报数) */
  undecryptable: number
  /** 本轮写下的客户端心跳行数(client-first 让位判据的产地;0 = 载荷没带心跳) */
  heartbeat?: number
  rows: RowOutcome[]
}

/** 凭据取值:accessToken 优先,token 为手写别名 */
function tokenOf(acc: MinimaxSyncCandidate): string {
  return cstr(acc.accessToken) || cstr(acc.token)
}

/** 到期时刻:显式 ISO 优先,其次 mcode 的 expiresAtMs(上游给的真值) */
function expiryOf(acc: MinimaxSyncCandidate): Date | null {
  const iso = parseIso(acc.expiresAt)
  if (iso) return iso
  const ms =
    typeof acc.expiresAtMs === 'number' && Number.isFinite(acc.expiresAtMs) ? acc.expiresAtMs : null
  return ms === null ? null : new Date(ms)
}

/** 导入期落进 secretsEnc 的 recordKey(轮换前后不变,本机 2026-10-31 实证) */
function recordKeyOfSecrets(secrets: Record<string, unknown> | null): string | null {
  const key = cstr(secrets?.['recordKey'])
  return key === '' ? null : key
}

/** 记录键的人读短名:leveldb 键分隔符后的账号哈希尾 8 位(非凭据,可进日志) */
function recordKeyLabel(recordKey: string | null | undefined): string {
  const key = cstr(recordKey)
  if (!key) return '(无 recordKey)'
  const tail = key.split('\u0000').pop() ?? key
  return `rk:…${tail.slice(-8)}`
}

/**
 * 池面身份匹配(纯函数):uid 精确命中优先,其次按 secrets.recordKey 命中。
 * 命中 null ⇒ 池内没有这枚号(由调用方走 importAccounts 自动入池)。
 */
function matchPoolRow(
  rows: ReadonlyArray<PoolRowSlice>,
  candidate: { uid?: string | null; recordKey?: string | null },
): PoolRowSlice | null {
  const uid = cstr(candidate.uid)
  if (uid) {
    const hit = rows.find((r) => r.uid === uid)
    if (hit) return hit
  }
  const recordKey = cstr(candidate.recordKey)
  if (!recordKey) return null
  return rows.find((r) => recordKeyOfSecrets(r.secrets) === recordKey) ?? null
}

/**
 * 候选收窄(归属感知,判据单源 §0.6):载荷点了 uid ⇒ 只按 uid 收窄(人工切号/切回);
 * 没点 ⇒ 按 recordKey 收窄(无人值守节拍,recordKey 认的是「本机会话槽」而不是账号)。
 * 再交 chooseSyncTargetRow 定归属:运营池唯一行优先 / 个人池唯一行 / 多行 ambiguous 拒写;
 * 零行 none ⇒ 点名时拒写(namedMissRejection),未点名才走自动入池。
 * 候选查询已去掉 owner 过滤,故个人池行进得了候选集(否则本机号落个人池时仍走自动入池
 * 造重复行,与 qoder 事故同型)。
 */
function pickTargetRow(
  poolRows: ReadonlyArray<PoolRowSlice>,
  candidate: { uid?: string | null; recordKey?: string | null },
): ReturnType<typeof chooseSyncTargetRow<PoolRowSlice>> {
  const uid = cstr(candidate.uid)
  const recordKey = cstr(candidate.recordKey)
  // 点名优先且**独占**:操作者点了 uid,就只按 uid 收窄 —— 否则「uid OR recordKey」会把
  // 同槽的其余行一起带进候选集,再被运营池优先规则顶回运营池那一行(2026-11-06 用例当场
  // 判红:点名个人池行却选中运营池行)。点名的语义是「我知道这个槽此刻是谁」,不是「再猜一次」。
  const candidates = uid
    ? poolRows.filter((r) => r.uid === uid)
    : recordKey
      ? poolRows.filter((r) => recordKeyOfSecrets(r.secrets) === recordKey)
      : []
  return chooseSyncTargetRow(candidates)
}

/**
 * 点名未命中的处置(纯函数,测试锁)。
 * 载荷里操作者点了 uid(编排器 `--uid=`,人工切号/切回用)而池内零命中 ⇒ 返回一条拒写条目;
 * 未点名、或候选不是 none ⇒ 返回 null(交调用方走原有自动入池)。
 * 为什么必须拒:`importAccounts` 重算的 uid 是 `auto:sha256(recordKey:token)`,与点名的那个
 * 不是同一个 —— 落进去就是「操作者以为写进了 A 行,实际多出一行孤儿票」。
 */
function namedMissRejection(
  uidIn: string | null | undefined,
  decision: { kind: string },
): RowOutcome | null {
  const uid = cstr(uidIn)
  if (!uid || decision.kind !== 'none') return null
  return {
    uid,
    decision: 'apply',
    applied: false,
    error: '点名 --uid 在池内未命中 ⇒ 拒写(不新建行、不改他行)',
  }
}

/**
 * 回灌候选 → 自动入池条目(纯函数,不连库可测)。只在「池内无此号」时消费;
 * 键位与手动导入(Web/CLI)同一形状:token←accessToken、到期←expiresAtMs、其余进 secretsEnc。
 * 刻意不给 uid/name —— uid 判据与统一名都交服务端单源(mapMinimaxImport / resolveRelayAccountName)。
 */
function buildMinimaxAutoImportInput(acc: MinimaxSyncCandidate): ImportAccountInput | null {
  const token = tokenOf(acc)
  if (!token) return null
  const input: Record<string, unknown> = { accessToken: token }
  const refreshToken = cstr(acc.refreshToken)
  if (refreshToken) input.refreshToken = refreshToken
  if (typeof acc.expiresAtMs === 'number' && Number.isFinite(acc.expiresAtMs)) {
    input.expiresAtMs = acc.expiresAtMs
  }
  const scopes = Array.isArray(acc.scopes)
    ? acc.scopes.filter((s): s is string => typeof s === 'string' && s !== '')
    : []
  if (scopes.length > 0) input.scopes = scopes
  for (const key of [
    'region',
    'recordKey',
    'clientId',
    'audience',
    'tokenType',
    'loginEpoch',
    'sourcePath',
  ] as const) {
    const v = cstr(acc[key])
    if (v) input[key] = v
  }
  return input as ImportAccountInput
}

/**
 * 健康态恢复判据(纯函数)。**只上行不下行**:
 * - 客户端没给到期 / 票已过期 ⇒ null(过期票不是"账号活着"的证据,交巡检判);
 * - 池内已是 healthy ⇒ null(不回退健康态,也不替 admin 解摘);
 * - down / degraded / 有刷新失败计数 / 被临时摘除 ⇒ 放回 unknown + 清零失败面
 *   (与巡检"刷新成功"分支同形;minimax 无刷新能力,不这么做这行永远回不来)。
 */
function revivePatchOf(
  pool: { healthStatus: string; refreshFailureCount: number; tempUnschedulable: boolean },
  clientExpiresAt: Date | null,
  now: Date,
): HealthRevival | null {
  if (!clientExpiresAt) return null
  if (clientExpiresAt.getTime() <= now.getTime()) return null
  if (pool.healthStatus === 'healthy') return null
  const broken =
    pool.healthStatus === 'down' ||
    pool.healthStatus === 'degraded' ||
    pool.refreshFailureCount > 0 ||
    pool.tempUnschedulable
  if (!broken) return null
  return {
    healthStatus: 'unknown',
    refreshFailureCount: 0,
    lastErrorMessage: null,
    tempUnschedulable: false,
  }
}

/**
 * secrets 合并补丁(纯函数):以既有为底,只覆盖本次确实提供的键(region/clientId/…)。
 * 无变化 ⇒ null(不产生无意义写);既有坏档 ⇒ 以本次重建。
 */
function buildSecretsPatch(
  existing: Record<string, unknown> | null,
  acc: MinimaxSyncCandidate,
): Record<string, unknown> | null {
  const base: Record<string, unknown> = existing ? { ...existing } : {}
  const next: Record<string, unknown> = { ...base }
  for (const key of [
    'region',
    'recordKey',
    'clientId',
    'audience',
    'tokenType',
    'loginEpoch',
    'sourcePath',
  ] as const) {
    const v = cstr(acc[key])
    if (v) next[key] = v
  }
  const scopes = Array.isArray(acc.scopes)
    ? acc.scopes.filter((s): s is string => typeof s === 'string' && s !== '')
    : []
  if (scopes.length > 0) next.scopes = scopes
  return JSON.stringify(next) === JSON.stringify(base) ? null : next
}

/** 读全部 minimax 行(运营池 + 个人池,**不带 owner 过滤**):
 *  候选面必须与归属无关 —— 本机客户端号若已被某用户个人池持有,回灌必须看得见它
 *  (否则会走自动入池再建一条运营池行,同一上游号两行并存,与 qoder 事故同型)。
 *  归属由 chooseSyncTargetRow 在 pickTargetRow 里定。 */
async function loadPoolRows(): Promise<{ rows: PoolRowSlice[]; undecryptable: number }> {
  const raw = await db
    .select({
      id: aiRelayAccountPool.id,
      uid: aiRelayAccountPool.uid,
      tokenEnc: aiRelayAccountPool.tokenEnc,
      tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
      refreshExpiresAt: aiRelayAccountPool.refreshExpiresAt,
      secretsEnc: aiRelayAccountPool.secretsEnc,
      healthStatus: aiRelayAccountPool.healthStatus,
      refreshFailureCount: aiRelayAccountPool.refreshFailureCount,
      tempUnschedulable: aiRelayAccountPool.tempUnschedulable,
      ownerUserId: aiRelayAccountPool.ownerUserId,
      extraMetadata: aiRelayAccountPool.extraMetadata,
    })
    .from(aiRelayAccountPool)
    .where(eq(aiRelayAccountPool.providerCode, 'minimax'))
  let undecryptable = 0
  const rows = raw.map((r) => {
    let secrets: Record<string, unknown> | null = null
    if (r.secretsEnc) {
      try {
        const parsed: unknown = JSON.parse(decryptField(r.secretsEnc))
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          secrets = parsed as Record<string, unknown>
        } else {
          undecryptable++
        }
      } catch {
        undecryptable++
      }
    }
    let tokenPlain: string | null = null
    try {
      tokenPlain = r.tokenEnc ? decryptField(r.tokenEnc) : null
    } catch {
      tokenPlain = null // 坏密文 ⇒ 当作"票不同",让客户端票覆盖它
    }
    return { ...r, tokenPlain, secrets, brokerManaged: isBrokerManaged(r.extraMetadata) }
  })
  return { rows, undecryptable }
}

async function runSync(payloadText: string, dryRun: boolean): Promise<MinimaxSyncSummary> {
  let payload: MinimaxSyncPayload
  try {
    payload = JSON.parse(payloadText) as MinimaxSyncPayload
  } catch {
    throw new Error('stdin 不是合法 JSON(未判定)')
  }
  if (!payload || typeof payload !== 'object' || payload.providerCode !== 'minimax') {
    throw new Error("providerCode 必须是 'minimax'(未判定)")
  }
  if (!Array.isArray(payload.accounts)) {
    throw new Error('accounts 必须是数组(未判定)')
  }

  const summary: MinimaxSyncSummary = {
    ok: true,
    dryRun,
    providerCode: 'minimax',
    total: payload.accounts.length,
    applied: 0,
    skipped: 0,
    missing: 0,
    failed: 0,
    imported: 0,
    revived: 0,
    undecryptable: 0,
    rows: [],
  }

  let pool: { rows: PoolRowSlice[]; undecryptable: number } | null = null
  // 死票守卫(载荷缺省 ⇒ 不拦,旧行为原样;判据单源 = clientAuthDeadOf)
  const clientAuthStatus =
    typeof payload.clientAuthStatus === 'string' ? payload.clientAuthStatus.trim() : ''
  const authDead = clientAuthDeadOf(clientAuthStatus)
  // 心跳只拨给「本轮真认到的那一行」(一台机一个会话槽 ⇒ 每份载荷至多一行);
  // 整族都拨会把其余号的 client-first 让位判据洗成常亮(2026-11-05 同型缺陷已踩过一次)
  const heartbeatRowIds: string[] = []
  const ensurePool = async (): Promise<PoolRowSlice[]> => {
    if (!pool) {
      pool = await loadPoolRows()
      summary.undecryptable = pool.undecryptable
    }
    return pool.rows
  }

  for (const raw of payload.accounts as unknown[]) {
    const acc = (raw ?? {}) as MinimaxSyncCandidate
    const token = tokenOf(acc)
    const uidIn = cstr(acc.uid)
    const recordKey = cstr(acc.recordKey)
    const label = uidIn || recordKeyLabel(recordKey)
    try {
      // 死票守卫(2026-11-12,计划 §3):登录态非可续 ⇒ 客户端手里已没票,载荷凭证是
      // 退出前的残影 —— 全部 skip(仅日志),heartbeatRowIds 不进人 ⇒ 心跳自然停摆,
      // 30 分钟后永久保活档接管续票。缺省(clientAuthStatus 不带)⇒ 放行,行为不变。
      if (authDead) {
        summary.skipped++
        summary.rows.push({
          uid: label,
          decision: `client-auth-${clientAuthStatus}`,
          applied: false,
        })
        continue
      }
      if (!token) {
        summary.failed++
        summary.rows.push({
          uid: label,
          decision: 'apply',
          applied: false,
          error: '缺 accessToken',
        })
        continue
      }
      // 过期残票不再自动入池:客户端 auth 文件仍标 authenticated 但 access 已过期时,
      // 每轮回灌都会把同一枚死票重新建回来(2026-12-31 实测 minimax:cn 删后复活)。
      // 过期票应交由客户端自己刷新或人工重登;这里只记 skipped,不写库。
      const credentialExpiry = expiryOf(acc)
      if (credentialExpiry && credentialExpiry.getTime() <= Date.now()) {
        summary.skipped++
        summary.rows.push({
          uid: label,
          decision: 'client-auth-expired',
          applied: false,
          error: `access token 已于 ${credentialExpiry.toISOString()} 过期,不自动入池`,
        })
        continue
      }
      // 候选收窄(归属感知单源):按 uid/recordKey 命中候选集,再交 chooseSyncTargetRow 定归属。
      // none ⇒ 池内无此号走自动入池;ambiguous ⇒ 同号多行拒写点名;row ⇒ 写该行。
      const decision = pickTargetRow(await ensurePool(), {
        uid: uidIn,
        recordKey: cstr(acc.recordKey),
      })
      if (decision.kind === 'none') {
        // 点名未命中 ⇒ 当场拒,绝不落到自动入池(自动入池重算出来的 uid 与点名的不是同一个,
        // 悄悄新建一行 = 操作者以为写进了 A 行、实际多出一行孤儿票)。判据是纯函数,测试锁。
        const rejected = namedMissRejection(uidIn, decision)
        if (rejected) {
          // 记 failed 而不是 missing:missing 的语义是「池内无此号 ⇒ 自动入池」(正常结局);
          // 点了名却没这行是操作者意图落空,必须顶到退出码 1(`ok = failed>0`),不能绿着退。
          summary.failed++
          summary.rows.push(rejected)
          continue
        }
        // 池内无此号 ⇒ 自动入池:与手动导入同一落库出口(运营池行、credVersion+1、
        // 唯一索引只圈运营池 ⇒ 结构上碰不到个人池行)。并发撞索引按 failed 点名,绝不冒绿。
        const autoInput = buildMinimaxAutoImportInput(acc)
        if (!autoInput) {
          summary.missing++
          summary.rows.push({
            uid: label,
            decision: 'auto-import',
            applied: false,
            error: '本机会话构不成导入条目(不猜)',
          })
          continue
        }
        if (dryRun) {
          summary.imported++
          summary.rows.push({
            uid: label,
            decision: 'auto-import',
            applied: false,
            error: 'dry-run 未写',
          })
          continue
        }
        const { importAccounts } = await import('../src/services/relay-account-pool-service.js')
        // 刻意落运营池(2026-11-06 注明,不是漏网):minimax 一族是槽位形态的共享 key 池
        // (name 形如 `minimax:region`,不是本人手机号),没有「跟着某个用户走」的语义 ⇒ 不接
        // relay-session-autoimport-owner。本机会话自动入池的归属单源只管 trae/qoder 两条本人号腿。
        const res = await importAccounts('minimax', [autoInput], null)
        const item = res.items[0]
        if (item && (item.status === 'imported' || item.status === 'updated')) {
          summary.imported++
          summary.rows.push({
            uid: item.uid ?? label,
            decision: 'auto-import',
            applied: true,
          })
        } else {
          summary.failed++
          summary.rows.push({
            uid: item?.uid ?? label,
            decision: 'auto-import',
            applied: false,
            error: (item?.reason ?? '导入未回报条目').slice(0, 200),
          })
        }
        continue
      }
      if (decision.kind === 'ambiguous') {
        // 同号多行(运营池 + 个人池并存)⇒ 拒写点名:挑一行写就是写穿他人副本。
        summary.failed++
        summary.rows.push({
          uid: label,
          decision: 'apply',
          applied: false,
          error: `归属未判定(同号 ${decision.count} 行,需人工归并后再回灌)`,
        })
        continue
      }
      const row = decision.row
      if (row.brokerManaged) {
        // 生产 broker 单写该行:本机旧 auth 槽位不参与续期/覆盖,也不拨客户端心跳。
        summary.skipped++
        summary.rows.push({ uid: row.uid, decision: 'broker-managed', applied: false })
        continue
      }
      heartbeatRowIds.push(row.id)

      const final = decideSync({
        poolToken: row.tokenPlain,
        poolTokenExpiresAt: row.tokenExpiresAt,
        poolRefreshExpiresAt: row.refreshExpiresAt,
        clientToken: token,
        clientRefreshToken: cstr(acc.refreshToken) || null,
        clientExpiresAt: expiryOf(acc),
        clientRefreshExpiresAt: parseIso(clientRefreshExpiryRaw(acc)),
      })
      if (!final.apply) {
        // 票没轮换 ⇒ 不写任何列:minimax 的会话没有设备材料可补种,健康态也不许被"同票"
        // 反复刷新(§0.3:同票是没有新证据,不等于账号恢复)。
        summary.skipped++
        summary.rows.push({ uid: row.uid, decision: final.reason, applied: false })
        continue
      }
      if (dryRun) {
        summary.applied++
        summary.rows.push({
          uid: row.uid,
          decision: final.reason,
          applied: false,
          error: 'dry-run 未写',
        })
        continue
      }

      const now = new Date()
      const secretsPatch = buildSecretsPatch(row.secrets, acc)
      const revival = revivePatchOf(row, expiryOf(acc), now)
      await db
        .update(aiRelayAccountPool)
        .set({
          tokenEnc: encryptField(final.next.token),
          ...(final.next.refreshToken !== null
            ? { refreshTokenEnc: encryptField(final.next.refreshToken) }
            : {}),
          tokenExpiresAt: final.next.tokenExpiresAt,
          refreshExpiresAt: final.next.refreshExpiresAt,
          lastRefreshAt: now,
          ...(secretsPatch ? { secretsEnc: encryptField(JSON.stringify(secretsPatch)) } : {}),
          // 签到侧按 cred_version 防降级:不涨版本,新票永远推不过去
          credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
          ...(revival ?? {}),
          updatedAt: now,
        })
        .where(eq(aiRelayAccountPool.id, row.id))
      summary.applied++
      if (revival) summary.revived++
      summary.rows.push({ uid: row.uid, decision: final.reason, applied: true })
    } catch (e) {
      summary.failed++
      summary.rows.push({
        uid: label,
        decision: 'apply',
        applied: false,
        error: errorMessage(e).slice(0, 200),
      })
    }
  }
  // 心跳写回与票面写回解耦:认到了行但载荷没带时刻 ⇒ 一条都不拨(不拿"没证据"当"客户端在跑")
  summary.heartbeat = await touchClientHeartbeat(heartbeatRowIds, payload.clientActiveAt, dryRun)
  if (summary.failed > 0) summary.ok = false
  return summary
}

async function main(argv: string[]): Promise<number> {
  const options = parseArgs(argv)
  if (options.error) {
    process.stderr.write(`❌ ${options.error}\n`)
    return 2
  }
  let payloadText: string
  try {
    payloadText = await readStdin()
  } catch (e) {
    process.stderr.write(`❌ 读 stdin 失败(未判定): ${errorMessage(e)}\n`)
    return 2
  }
  if (payloadText.trim() === '') {
    process.stderr.write('❌ stdin 为空(未判定)\n')
    return 2
  }
  let summary: MinimaxSyncSummary
  try {
    summary = await runSync(payloadText, options.dryRun)
  } catch (e) {
    process.stderr.write(`❌ ${errorMessage(e)}\n`)
    return 2
  }
  if (options.json) {
    process.stdout.write(`${JSON.stringify(summary)}\n`)
  } else {
    process.stderr.write(
      `回灌完成: applied=${summary.applied} skipped=${summary.skipped} missing=${summary.missing} ` +
        `imported=${summary.imported} revived=${summary.revived} 心跳=${summary.heartbeat ?? 0} failed=${summary.failed}` +
        `${summary.undecryptable > 0 ? ` undecryptable=${summary.undecryptable}` : ''}` +
        `${summary.dryRun ? '(dry-run 未写)' : ''}\n`,
    )
    for (const r of summary.rows) {
      process.stderr.write(
        `  ${r.uid} ${r.decision}${r.applied ? ' ✓已写' : ''}${r.error ? ` (${r.error})` : ''}\n`,
      )
    }
  }
  return summary.ok ? 0 : 1
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (isDirectRun) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      process.stderr.write(`❌ ${errorMessage(e)}\n`)
      process.exit(2)
    })
}

export const __test__ = {
  decideSync,
  parseIso,
  parseArgs,
  tokenOf,
  expiryOf,
  recordKeyOfSecrets,
  recordKeyLabel,
  matchPoolRow,
  pickTargetRow,
  namedMissRejection,
  buildMinimaxAutoImportInput,
  revivePatchOf,
  buildSecretsPatch,
  clientAuthDeadOf,
  isBrokerManaged,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠