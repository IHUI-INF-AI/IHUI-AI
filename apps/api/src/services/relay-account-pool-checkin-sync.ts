// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * O64 号池↔签到助手同步:推送侧(2026-10-23 立)。
 *
 * 职责(号池 = 凭证权威源,签到侧 = 消费副本):
 * 1. 平台映射单一真相源(D5):providerCode → 签到 platform;cursor 等无签到引擎的
 *    平台映射为 null,整批跳过(不假装同步成功)。
 * 2. 凭证推送:importAccounts 导入/覆盖后,把凭证 + cred_version 版本号推给
 *    ai-service POST /internal/checkin/pool-sync(内网 X-Internal-Secret 鉴权)。
 * 3. 状态推送:toggle → enabled/disabled;delete → pool_deleted(停用保历史)。
 * 4. 断链待推:推送失败绝不阻塞号池主流程,落 extraMetadata.checkinSync.pending,
 *    由 retryPendingCheckinSyncs / 对账收敛器(O64 提交 5)重试清偿。
 *
 * 凭证版本 CAS:导入覆盖凭证时 cred_version 原子 +1(update 内 sql 自增 + returning),
 * 推送载荷携带新版本;签到侧 pool_cred_version 防降级 ⇒「旧推送永不覆盖新回写」。
 * ai-service 签到刷新回写(提交 4)同样走 CAS,双写漂移从此闭环。
 *
 * 设计:docs/engineering/account-pool-checkin-sync-design.md
 * 接收侧契约:apps/ai-service/app/routers/internal_checkin_pool.py —— 其平台白名单文字与
 * 本文件 PROVIDER_TO_CHECKIN 值域一致,新增签到平台需两侧同步。
 */
import { eq, inArray, sql } from 'drizzle-orm'
import { aiRelayAccountPool } from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { config } from '../config/index.js'
import { buildInternalCallHeaders } from '../utils/internal-call-headers.js'
import { decryptField } from '../utils/crypto.js'
import { logger } from '../utils/logger.js'
import {
  isRelayProviderCode,
  resolveRelayAccountName,
  type RelayProviderCode,
} from './relay-account-format.js'
import { resolveAccountProxyUrl } from './relay-proxy-pool.js'

// =============================================================================
// 平台映射(D5 单一真相源:号池侧只此一张表,Python 侧零映射逻辑)
// =============================================================================

/** 签到平台(与 ai-service internal_checkin_pool._POOL_PLATFORMS 白名单文字一致) */
export type CheckinPlatform =
  | 'trae'
  | 'workbuddy'
  | 'qoder'
  | 'minimax'
  | 'doubao'
  | 'zcode'
  | 'raccoon'
  | 'loomy'
  | 'qwenwork'
  | 'codearts'

const PROVIDER_TO_CHECKIN: Record<RelayProviderCode, CheckinPlatform | null> = {
  trae: 'trae',
  workbuddy: 'workbuddy',
  qoder: 'qoder',
  // 2027-01-01 接入华为云码道每日签到(checkin_codearts.py 引擎):客户端运营活动
  // 接口 GET /v1/ops/delivery?channel=IDE + POST /v1/ops/claim,每日签到 50 积分
  // (活动至 2027-02-28);永久 AK/SK 形态 token 为空,AK/SK 经 codeartsSecrets 过桥。
  codearts: 'codearts',
  // 2026-10-27 扩容八平台:minimax 在 ai-service internal_checkin_pool 白名单内(真引擎);
  // 其余七平台无签到引擎 ⇒ null(映射即拦截,导入不被要求签到动作)
  minimax: 'minimax',
  codex: null,
  opencode: null,
  // 2026-11-12 接入 ZCode 波谷额度签到(checkin_zcode.py 引擎;契约取证=客户端 3.17.2
  // 计划服务 billing/preview(只读)+ billing/claim(写),票=zcodejwttoken,Bearer+
  // X-Device-Mid/X-ZCode-App-Version 头族;官方每日 19:00(UTC+8)开放领 3 亿
  // GLM-5.3-Flash tokens ⇒ 调度侧 19:05 窗口 + 20:30/22:00 补跑):
  zcode: 'zcode',
  // 2026-12-31 接入 Loomy 每日积分到账登记(checkin_loomy.py 引擎):
  // Loomy 每日 2000 积分在有效登录态下随自然日刷新到账,不再要求手动点领取;
  // 引擎只读 GET points/records 登记 dailyBalance>0 / 当日已用每日积分 ⇒ 已签到。
  loomy: 'loomy',
  // 2026-11-11 接入豆包签到(checkin_doubao.py 引擎,v3/detail+landing/checkin,
  // cookie 头会话;频控期 710010702 → BusinessError 冷却,不熔断):
  doubao: 'doubao',
  grokbot: null,
  // 2026-12-07:商汤小浣熊(raccoon)签到引擎 checkin_raccoon.py 早已存在，
  // internal_checkin_pool._POOL_PLATFORMS 也收录；此前映射 null 导致号池 3 个
  // healthy 号从未进入签到面。映射即同步，不改引擎。
  raccoon: 'raccoon',
  // 2026-11-14:Cursor 无签到引擎 ⇒ null(映射即拦截;补齐 Record 防漏项)
  cursor: null,
  // 2027-01-01 接入千问办公任务中心自动做任务领积分(checkin_qwenwork.py 引擎):
  // 官方无独立每日签到,积分来自任务中心每日最多 3 个任务;引擎读规则进度幂等,
  // 真实调用模型完成任务并自动发放积分。此前误判「无签到引擎」映射 null。
  qwenwork: 'qwenwork',
}

/** providerCode → 签到平台;未知平台或无签到引擎 → null(调用方整批跳过) */
export function checkinPlatformFor(providerCode: string): CheckinPlatform | null {
  if (!isRelayProviderCode(providerCode)) return null
  return PROVIDER_TO_CHECKIN[providerCode]
}

/**
 * MiniMax 签到引擎只认 MiniMax Code OAuth 票(mmoat_)。
 * sk-api-/sk-cp- 是开放平台 API Secret Key,只适合模型转发,打签到端点必 401;
 * 把它塞进签到池会被判 SessionDead 并永久冷却,必须从签到面排除。
 */
export function isMinimaxOAuthToken(token: string): boolean {
  return token.trim().startsWith('mmoat_')
}

/** 读 extraMetadata(对象或 JSON 字符串)里的 checkinUnsupported 标记 */
function hasCheckinUnsupportedFlag(extraMetadata: unknown): boolean {
  let meta = extraMetadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      return false
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return false
  return (meta as Record<string, unknown>).checkinUnsupported === true
}

/**
 * 号池行是否应参与签到同步(唯一资格判据)。
 * 无签到引擎、或明示凭证形态不支持签到(如 MiniMax API Key)→ false。
 * 调用方推送/对账/重推前统一走这一判断,避免只挡一条通道、其它通道又把坏凭据推回去。
 */
export function isCheckinEligiblePoolRow(providerCode: string, extraMetadata?: unknown): boolean {
  if (!checkinPlatformFor(providerCode)) return false
  return !hasCheckinUnsupportedFlag(extraMetadata)
}

// =============================================================================
// 推送载荷
// =============================================================================

/** 号池单账号 → 签到侧投影(字段对齐 ai-service PoolAccountIn;凭证仅内网传输) */
export interface PoolSyncAccount {
  poolAccountId: string
  /** 池归属:null = 运营池(签到侧落 system:relay-pool);非 null = 该平台用户的个人池 */
  ownerUserId: string | null
  uid: string
  name: string
  token: string
  refreshToken: string | null
  credVersion: number
  enabled: boolean
  proxyUrl: string | null
  deviceId: string | null
  machineId: string | null
  /** Qoder Cosy 设备头族(蛇形键,导入时随 extraMetadata.cosy 落库) */
  cosy: Record<string, string> | null
  /**
   * Trae 设备证明密钥对(2026-10-26 补链):桌面渠道票只能由签发它的设备身份续,
   * 密钥对不过桥 ⇒ 生产池里的 Trae 号永远刷不动(10101)。缺省 = 不带(旧行为)。
   */
  deviceKeyPem?: string | null
  devicePubPem?: string | null
  /** token 到期时刻(ISO);null = 不过期/未知 */
  expiresAt: string | null
  /**
   * ZCode plan 通道票(2026-11-12 随第七平台签到引擎接入):preview/claim/balance
   * 实弹只认 zcodejwttoken,oauth access 打过去 401 ⇒ 票不过桥 = 引擎永远领不到。
   * 缺省 = 不带(其它平台行为零变化)。
   */
  planToken?: string | null
  /**
   * 华为云码道签名凭据(2027-01-01 随每日签到引擎接入):客户端运营活动接口走
   * SDK-HMAC-SHA256 签名,永久密钥形态 token 槽为空 ⇒ AK/SK 必须单独过桥;
   * 缺省 = 不带(其它平台零变化)。
   */
  codeartsSecrets?: { accessKeyId: string; secretAccessKey: string; domainId?: string } | null
}

interface PoolSyncAccountSource {
  id: string
  ownerUserId: string | null
  uid: string
  name: string
  token: string
  refreshToken: string | null
  credVersion: number
  enabled: boolean
  proxyUrl: string | null
  deviceId: string | null
  machineId: string | null
  cosy: Record<string, string> | null
  /** Trae 设备证明密钥对(见 PoolSyncAccount 同名注释) */
  deviceKeyPem?: string | null
  devicePubPem?: string | null
  tokenExpiresAt: Date | null
  /** ZCode plan 票(见 PoolSyncAccount.planToken 注释) */
  planToken?: string | null
  /** 解密后的账号 secrets(仅 codearts 从中投影 AK/SK;缺省不带) */
  secrets?: Record<string, unknown> | null
  /** 号池 extraMetadata(命名规则用:手机号优先,无手机号用用户名) */
  extraMetadata?: unknown
  /** 平台代码(命名规则复用导入侧单源判据;缺省不改名) */
  providerCode?: string
}

/**
 * 从 secrets 投影里取设备密钥对(非字符串/空 → null)。
 * 形状权威 = relay-account-pool-service 的 AccountCredentials.secrets(同一份密文),
 * 这里只做两把 PEM 的读取,不另立第二种落库形态。
 */
export function pemFromSecrets(
  secrets: Record<string, unknown> | null | undefined,
  key: 'deviceKeyPem' | 'devicePubPem',
): string | null {
  const v = secrets?.[key]
  return typeof v === 'string' && v.trim() ? v : null
}

/** 解密 secretsEnc → 投影对象;密文坏/形状不符 → null(不抛,按"不带密钥"处理) */
export function parseSecretsEnc(
  secretsEnc: string | null | undefined,
): Record<string, unknown> | null {
  if (!secretsEnc) return null
  try {
    const parsed = JSON.parse(decryptField(secretsEnc)) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  } catch {
    return null
  }
}

/**
 * 华为云码道 AK/SK 投影(2027-01-01):secrets 形状权威 = codearts-adapter
 * readSecrets(accessKeyId / secretAccessKey / domainId)。AK/SK 任一为空 ⇒ null,
 * 引擎侧如实报缺凭据,不拿半套密钥假装可签。
 */
export function codeartsSecretsFromSecrets(
  secrets: Record<string, unknown> | null | undefined,
): { accessKeyId: string; secretAccessKey: string; domainId?: string } | null {
  if (!secrets) return null
  const ak = secrets['accessKeyId']
  const sk = secrets['secretAccessKey']
  if (typeof ak !== 'string' || !ak.trim() || typeof sk !== 'string' || !sk.trim()) return null
  const domain = secrets['domainId']
  return {
    accessKeyId: ak.trim(),
    secretAccessKey: sk.trim(),
    ...(typeof domain === 'string' && domain.trim() ? { domainId: domain.trim() } : {}),
  }
}

/**
 * ZCode plan 票(zcodejwttoken)读取(2026-11-12,随第七平台签到引擎接入)。
 *
 * 形状权威 = relay-account-pool-service 落库的 secrets.credentialMap(ZCode 客户端
 * credentials.json 扁平图直通;zcode-adapter 的 planJwt 读同一键 ⇒ 本函数与它逐字
 * 同源,零第二份判据)。取到非空字符串才返回,否则 null(按"不带 plan 票"处理,
 * 引擎侧 401 如实报,不拿错票假装续命)。
 */
export function zcodePlanJwtFromSecrets(
  secrets: Record<string, unknown> | null | undefined,
): string | null {
  if (!secrets) return null
  const direct = secrets['zcodejwttoken']
  if (typeof direct === 'string' && direct.trim()) return direct.trim()
  const cm = secrets['credentialMap']
  if (cm && typeof cm === 'object' && !Array.isArray(cm)) {
    const v = (cm as Record<string, unknown>)['zcodejwttoken']
    if (typeof v === 'string' && v.trim()) return v.trim()
  }
  return null
}

/**
 * 号池账号展示名规则(2026-11-16):手机号优先,没有手机号才用用户名。
 * 手机号/用户名的键位与形态判定全部复用导入侧单源 `resolveRelayAccountName`
 * (不在这里另抄一份手机号判据)。extraMetadata 里的候选键:
 * - 手机号:login_phone / phone / mobile
 * - 用户名:doubao_screen_name / display_name / nickname / screen_name
 * 两者都没有 ⇒ 保留原 name(不拿 uid 等内部标识冒充用户名)。
 */
function preferredPoolAccountName(
  name: string,
  extraMetadata: unknown,
  providerCode?: string,
): string {
  const fallback = (name ?? '').trim().slice(0, 128)
  if (!providerCode || !isRelayProviderCode(providerCode)) return fallback
  let meta = extraMetadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      return fallback
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return fallback
  const m = meta as Record<string, unknown>
  const pick = (...keys: string[]): string => {
    for (const k of keys) {
      const v = m[k]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
    return ''
  }
  const phone = pick('login_phone', 'phone', 'mobile')
  const username = pick('doubao_screen_name', 'display_name', 'nickname', 'screen_name')
  if (!phone && !username) return fallback
  const payload: Record<string, unknown> = {}
  if (phone) payload.phone = phone
  if (username) payload.name = username
  return resolveRelayAccountName({ providerCode, payload, platformName: fallback, index: 0 }).name
}

/** 构造推送载荷(expiresAt 统一序列化为 ISO;无效日期按 null 处理,不抛) */
export function buildPoolSyncAccount(src: PoolSyncAccountSource): PoolSyncAccount {
  const exp =
    src.tokenExpiresAt && !Number.isNaN(src.tokenExpiresAt.getTime())
      ? src.tokenExpiresAt.toISOString()
      : null
  // 票位取用(planToken 优先,仅 zcode 装配线会填):plan 通道实弹只认
  // zcodejwttoken,oauth access 打过去 401 ⇒ 号池把真票交给签到引擎,
  // 转发/保活仍用 oauth 槽(本投影不动池内存储,只改推送载荷)。
  const token = src.planToken ? src.planToken : src.token
  const codeartsSecrets =
    src.providerCode === 'codearts' ? codeartsSecretsFromSecrets(src.secrets) : null
  return {
    poolAccountId: src.id,
    ownerUserId: src.ownerUserId,
    uid: src.uid,
    name: preferredPoolAccountName(src.name, src.extraMetadata, src.providerCode),
    token,
    refreshToken: src.refreshToken,
    credVersion: src.credVersion,
    enabled: src.enabled,
    proxyUrl: src.proxyUrl,
    deviceId: src.deviceId,
    machineId: src.machineId,
    cosy: src.cosy,
    ...(src.deviceKeyPem ? { deviceKeyPem: src.deviceKeyPem } : {}),
    ...(src.devicePubPem ? { devicePubPem: src.devicePubPem } : {}),
    ...(src.planToken ? { planToken: src.planToken } : {}),
    ...(codeartsSecrets ? { codeartsSecrets } : {}),
    expiresAt: exp,
  }
}

/** 从 extraMetadata 取 Qoder Cosy 头族(蛇形键 dict;形状不符/空 → null) */
export function extractCosy(extraMetadata: unknown): Record<string, string> | null {
  let meta = extraMetadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      return null
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return null
  const cosy = (meta as Record<string, unknown>).cosy
  if (!cosy || typeof cosy !== 'object' || Array.isArray(cosy)) return null
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(cosy as Record<string, unknown>)) {
    if (typeof v === 'string' && v) out[k] = v
  }
  return Object.keys(out).length > 0 ? out : null
}

// =============================================================================
// HTTP 推送(内网点对点;失败一律降级为返回值,不抛)
// =============================================================================

/** 单次推送超时(签到同步是旁路,绝不让号池主流程陪绑) */
const PUSH_TIMEOUT_MS = 15_000

interface PoolSyncPushResult {
  ok: boolean
  pushed: number
  skipped: number
  failed: number
  /** 失败条目的 poolAccountId(调用方按 id 落 pending) */
  failedIds: string[]
  error: string | null
}

/** 推送账号凭证到签到侧(POST /internal/checkin/pool-sync);ok=false 时调用方落 pending */
export async function pushPoolSync(
  platform: CheckinPlatform,
  accounts: PoolSyncAccount[],
  fetchImpl: typeof fetch = fetch,
): Promise<PoolSyncPushResult> {
  const base = { pushed: 0, skipped: 0, failed: 0, failedIds: [] as string[] }
  if (accounts.length === 0) return { ok: true, ...base, error: null }
  const secret = config.AI_CALLBACK_SECRET
  if (!secret) {
    return { ok: false, ...base, error: 'AI_CALLBACK_SECRET 未配置,跳过签到同步(不阻塞号池)' }
  }
  const authHeaders = await buildInternalCallHeaders({
    scope: 'checkin-pool',
    legacySecret: secret,
    extra: { 'Content-Type': 'application/json' },
  })
  if (!authHeaders) {
    return { ok: false, ...base, error: 'JWT_SECRET 未配置,无法签发内部票据(拒绝无票同步)' }
  }
  try {
    const resp = await fetchImpl(
      `${config.AI_SERVICE_URL.replace(/\/+$/, '')}/internal/checkin/pool-sync`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ platform, accounts }),
        signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
      },
    )
    if (!resp.ok) {
      const text = (await resp.text().catch(() => '')).slice(0, 200)
      return { ok: false, ...base, error: `pool-sync HTTP ${resp.status}: ${text}` }
    }
    const body = (await resp.json()) as {
      results?: Array<{ poolAccountId?: string; status?: string; reason?: string }>
    }
    const results = Array.isArray(body.results) ? body.results : []
    if (results.length !== accounts.length) {
      return {
        ok: false,
        ...base,
        error: `pool-sync 响应条数不符(期望 ${accounts.length},实收 ${results.length})`,
      }
    }
    let pushed = 0
    let skipped = 0
    const nameById = new Map(accounts.map((a) => [a.poolAccountId, a.name]))
    const failures: Array<{ id: string; reason: string }> = []
    for (const r of results) {
      if (r?.status === 'synced') pushed++
      else if (r?.status === 'skipped') skipped++
      else if (r?.poolAccountId)
        failures.push({ id: r.poolAccountId, reason: r.reason ?? '未知原因' })
    }
    const failedIds = failures.map((f) => f.id)
    const failed = failedIds.length
    // 逐条原因必须带回台账:此前只拼「N 条同步失败」,导致 494 次连败也看不出是
    // 同名唯一约束还是 429/过期(2026-11-03 实测 minimax:cn 就卡在这里)。
    const detail = failures
      .map((f) => {
        const label = nameById.get(f.id) ?? f.id
        return `${label}(${f.id.slice(0, 8)}): ${f.reason}`
      })
      .join('; ')
    // 新凭据同步成功后,当天因 401/403 鉴权失败的签到自动补签一次(全签到平台通用)。
    // 只在凭证版本真正前进后的首次同步触发:补签会写入晚于 pool_synced_at 的新记录,
    // 后续重推不会再次命中,避免反复打平台。失败只记日志,不影响同步结果。
    if (pushed > 0) {
      const syncedIds = new Set(
        results
          .filter((r) => r?.status === 'synced' && typeof r.poolAccountId === 'string')
          .map((r) => r.poolAccountId as string),
      )
      for (const account of accounts) {
        if (!syncedIds.has(account.poolAccountId)) continue
        try {
          const recheck = await tryAutoRecheckAfterCredentialSync(platform, account, fetchImpl)
          if (recheck.triggered) {
            logger.info('[checkin-sync] 新凭据同步后自动补签', {
              platform,
              poolAccountId: account.poolAccountId,
              credVersion: account.credVersion,
              ok: recheck.ok,
              error: recheck.error,
            })
          }
        } catch (e) {
          logger.warn('[checkin-sync] 自动补签异常(不阻塞同步)', {
            platform,
            poolAccountId: account.poolAccountId,
            error: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
          })
        }
      }
    }
    return {
      ok: failed === 0,
      pushed,
      skipped,
      failed,
      failedIds,
      error: failed > 0 ? `${failed} 条签到同步失败: ${detail}`.slice(0, 200) : null,
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 200) : '未知错误'
    return { ok: false, ...base, error: `pool-sync 网络错误: ${msg}` }
  }
}

/** 号池账号在签到侧的三态(与 ai-service PoolStateItem.state 一致) */
export type PoolAccountState = 'enabled' | 'disabled' | 'pool_deleted'

/**
 * 跨服务寻址键:poolAccountId 是唯一跨 owner 稳定的标识。
 * 用户个人池里不同 owner 可能持有同一上游 uid,只按 (platform, uid) 会串号。
 */
interface PoolAccountRef {
  poolAccountId: string
  ownerUserId: string | null
  uid: string
}

/** pool-state 推送结果;peerMissing = 对端确定没有该账号(无需同步,不是可重试失败) */
interface PushPoolStateResult {
  ok: boolean
  error: string | null
  peerMissing?: boolean
}

/** 推送单账号状态到签到侧(POST /internal/checkin/pool-state) */
export async function pushPoolState(
  platform: CheckinPlatform,
  target: PoolAccountRef,
  state: PoolAccountState,
  fetchImpl: typeof fetch = fetch,
): Promise<PushPoolStateResult> {
  const secret = config.AI_CALLBACK_SECRET
  if (!secret) return { ok: false, error: 'AI_CALLBACK_SECRET 未配置,跳过签到状态同步' }
  const authHeaders = await buildInternalCallHeaders({
    scope: 'checkin-pool',
    legacySecret: secret,
    extra: { 'Content-Type': 'application/json' },
  })
  if (!authHeaders) {
    return { ok: false, error: 'JWT_SECRET 未配置,无法签发内部票据(拒绝无票状态同步)' }
  }
  try {
    const resp = await fetchImpl(
      `${config.AI_SERVICE_URL.replace(/\/+$/, '')}/internal/checkin/pool-state`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          platform,
          items: [
            {
              poolAccountId: target.poolAccountId,
              ownerUserId: target.ownerUserId,
              uid: target.uid,
              state,
            },
          ],
        }),
        signal: AbortSignal.timeout(PUSH_TIMEOUT_MS),
      },
    )
    if (!resp.ok) {
      const text = (await resp.text().catch(() => '')).slice(0, 200)
      return { ok: false, error: `pool-state HTTP ${resp.status}: ${text}` }
    }
    const body = (await resp.json()) as {
      results?: Array<{ found?: boolean; accountId?: string | null; reason?: string }>
    }
    const first = body.results?.[0]
    if (!first) {
      // 空响应是契约违背(不是「对端无此账号」),保持可重试语义
      return { ok: false, error: 'pool-state 空响应' }
    }
    if (first.found !== true) {
      // 对端契约(checkin_store.apply_pool_state):账号不存在 ⇒ {found:false, accountId:null},
      // 不带 reason;只有端点兜底 except 分支才带 reason。据此区分「对端无此账号 ⇒ 无需同步」
      // 与真实失败 —— found:false 一律判可重试会让从未同步过的号永久重推(SDB-45)。
      const reason = typeof first.reason === 'string' ? first.reason.trim() : ''
      if (!reason) {
        return {
          ok: false,
          error: 'pool-state 未命中签到账号: 对端无此账号(无需同步)',
          peerMissing: true,
        }
      }
      return { ok: false, error: `pool-state 未命中签到账号: ${reason.slice(0, 200)}` }
    }
    return { ok: true, error: null }
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 200) : '未知错误'
    return { ok: false, error: `pool-state 网络错误: ${msg}` }
  }
}

// =============================================================================
// 断链待推(extraMetadata.checkinSync pending;jsonb 合并,其它键原样保留)
// =============================================================================

type CheckinSyncPendingKind = 'cred' | 'state'

/** 待推行(重推器/对账器按 id 直接取,免回查) */
interface CheckinSyncPendingRow {
  id: string
  providerCode: string
  ownerUserId: string | null
  uid: string
  name: string
  tokenEnc: string
  refreshTokenEnc: string | null
  /** 设备证明密钥对的密文列(补链 2026-10-26;与 tokenEnc 同级,仅推送时解密) */
  secretsEnc: string | null
  /** 账号级出口代理的**密文**列(推送前 decryptField 还原,见 resolveAccountProxyUrl) */
  proxyUrl: string | null
  deviceId: string | null
  machineId: string | null
  isEnabled: boolean
  credVersion: number
  tokenExpiresAt: Date | null
  extraMetadata: unknown
}

/** extraMetadata.checkinSync 解析(纯函数;坏形状一律按"无待推"处理) */
interface CheckinSyncMeta {
  pending: boolean
  pendingKind: CheckinSyncPendingKind | null
  pendingAt: string | null
  attempts: number
  state: PoolAccountState | null
}

export function parseCheckinSyncMeta(extraMetadata: unknown): CheckinSyncMeta {
  const none: CheckinSyncMeta = {
    pending: false,
    pendingKind: null,
    pendingAt: null,
    attempts: 0,
    state: null,
  }
  let meta = extraMetadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      return none
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return none
  const cs = (meta as Record<string, unknown>).checkinSync
  if (!cs || typeof cs !== 'object' || Array.isArray(cs)) return none
  const c = cs as Record<string, unknown>
  const kind =
    c.pendingKind === 'cred' || c.pendingKind === 'state'
      ? (c.pendingKind as CheckinSyncPendingKind)
      : null
  const state =
    c.state === 'enabled' || c.state === 'disabled' || c.state === 'pool_deleted'
      ? (c.state as PoolAccountState)
      : null
  const attempts =
    typeof c.attempts === 'number' && Number.isFinite(c.attempts) && c.attempts >= 0
      ? Math.floor(c.attempts)
      : 0
  return {
    pending: c.pending === true,
    pendingKind: kind,
    pendingAt: typeof c.pendingAt === 'string' ? c.pendingAt : null,
    attempts,
    state,
  }
}

/** 升级告警阈值(2026-11-03 立):attempts >= 20 或首次 pending 超 6h,先到先触发 */
export const CHECKIN_SYNC_ESCALATE_ATTEMPTS = 20
const CHECKIN_SYNC_ESCALATE_AFTER_MS = 6 * 60 * 60 * 1000

/** extraMetadata.checkinSync 里只与升级相关的两个时刻(坏形状一律按 null) */
interface CheckinSyncEscalationMeta {
  firstPendingAt: string | null
  escalatedAt: string | null
}

export function parseCheckinSyncEscalation(extraMetadata: unknown): CheckinSyncEscalationMeta {
  const none: CheckinSyncEscalationMeta = { firstPendingAt: null, escalatedAt: null }
  let meta = extraMetadata
  if (typeof meta === 'string') {
    try {
      meta = JSON.parse(meta)
    } catch {
      return none
    }
  }
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return none
  const cs = (meta as Record<string, unknown>).checkinSync
  if (!cs || typeof cs !== 'object' || Array.isArray(cs)) return none
  const c = cs as Record<string, unknown>
  return {
    firstPendingAt: typeof c.firstPendingAt === 'string' ? c.firstPendingAt : null,
    escalatedAt: typeof c.escalatedAt === 'string' ? c.escalatedAt : null,
  }
}

/** 是否需要升级(纯函数):已升级过的不再重复;跨阈值/超时窗才升级 */
export function shouldEscalateCheckinSyncFailure(
  meta: CheckinSyncEscalationMeta,
  attempts: number,
  now: Date,
): boolean {
  if (meta.escalatedAt) return false
  if (attempts >= CHECKIN_SYNC_ESCALATE_ATTEMPTS) return true
  if (!meta.firstPendingAt) return false
  const first = Date.parse(meta.firstPendingAt)
  return Number.isFinite(first) && now.getTime() - first >= CHECKIN_SYNC_ESCALATE_AFTER_MS
}

interface CheckinSyncEscalationTarget {
  id: string
  providerCode: string
  name: string
  extraMetadata: unknown
}

/**
 * 单账号升级一次:先写 escalatedAt 去重(并发/多轮重复触发也只发一封),
 * 再经既有告警出口 pushAlert 投递;投递失败只记日志,绝不回滚台账、不中断重推。
 */
/**
 * 2027-01-02:extra_metadata 只接受 JSON 对象。历史脏行可能是数组/标量(例如错误用
 * `jsonb || text` 写退休标记会把对象变成数组),此时 jsonb `||` 会不断往数组追加
 * 元素而不是合并键;所有写入前先判 jsonb_typeof='object',非对象一律当空对象再合并,
 * 从根上杜绝数组无限膨胀。表达式直接写在 SQL 模板里(不抽嵌套 sql 片段),便于单测锁回归。
 */
export async function escalateCheckinSyncFailureOnce(
  row: CheckinSyncEscalationTarget,
  attempts: number,
  lastError: string,
  now: Date = new Date(),
): Promise<boolean> {
  if (
    !shouldEscalateCheckinSyncFailure(parseCheckinSyncEscalation(row.extraMetadata), attempts, now)
  )
    return false
  const marker = now.toISOString()
  await db
    .update(aiRelayAccountPool)
    .set({
      extraMetadata: sql`(CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}) = 'object' THEN ${aiRelayAccountPool.extraMetadata} ELSE '{}'::jsonb END) || jsonb_build_object(
        'checkinSync', (CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}->'checkinSync') = 'object' THEN ${aiRelayAccountPool.extraMetadata}->'checkinSync' ELSE '{}'::jsonb END)
          || jsonb_build_object('escalatedAt', ${marker}::text)
      )`,
      updatedAt: now,
    })
    .where(inArray(aiRelayAccountPool.id, [row.id]))
  try {
    const { pushAlertWithResult } = await import('./alert-notification-service.js')
    await pushAlertWithResult({
      title: `号池签到同步连续失败: ${row.providerCode}/${row.name}`,
      message: [
        `账号: ${row.name}`,
        `poolAccountId: ${row.id}`,
        `provider: ${row.providerCode}`,
        `累计失败: ${attempts} 次`,
        `最近原因: ${lastError.slice(0, 200)}`,
        '',
        '该号已连续多轮无法写入签到侧,请核对同名冲突/凭证版本/内网服务状态。',
      ].join('\n'),
      severity: 'warning',
      source: 'relay-account-pool-checkin-sync',
      metadata: { poolAccountId: row.id, providerCode: row.providerCode, attempts },
    })
  } catch (e) {
    logger.warn('[checkin-sync] 升级告警投递失败(台账已留痕)', {
      accountId: row.id,
      err: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
    })
  }
  return true
}

/** 落 pending(attempts 在 SQL 内原子 +1;state=null 时显式写 JSON null 清旧值) */
export async function markCheckinSyncPending(
  ids: string[],
  kind: CheckinSyncPendingKind,
  state: PoolAccountState | null,
  error: string,
): Promise<void> {
  if (ids.length === 0) return
  // 失败当场落日志(2026-11-03 立):此前只有 lastError 字段与 20 次/6h 升级告警,
  // 在「重推轮本身没跑」或「未达升级阈值」的窗口里,失败只躺在 jsonb 里没人看见。
  // 这里只打 id/kind/原因(不碰 token),让 grep 日志能直接回答「哪几个号、为什么」。
  logger.warn('[checkin-sync] 落待推(本次同步失败,等待重推)', {
    count: ids.length,
    ids: ids.slice(0, 20),
    kind,
    error: error.slice(0, 200),
  })
  const nowIso = new Date().toISOString()
  await db
    .update(aiRelayAccountPool)
    .set({
      extraMetadata: sql`(CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}) = 'object' THEN ${aiRelayAccountPool.extraMetadata} ELSE '{}'::jsonb END) || jsonb_build_object(
        'checkinSync', jsonb_build_object(
          'pending', true,
          'pendingKind', ${kind}::text,
          'pendingAt', ${nowIso}::text,
          'lastError', ${error.slice(0, 200)}::text,
          'attempts', coalesce(((CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}->'checkinSync') = 'object' THEN ${aiRelayAccountPool.extraMetadata}->'checkinSync' ELSE '{}'::jsonb END)->>'attempts')::int, 0) + 1,
          'firstPendingAt', coalesce((CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}->'checkinSync') = 'object' THEN ${aiRelayAccountPool.extraMetadata}->'checkinSync' ELSE '{}'::jsonb END)->>'firstPendingAt', ${nowIso}::text),
          'escalatedAt', (CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}->'checkinSync') = 'object' THEN ${aiRelayAccountPool.extraMetadata}->'checkinSync' ELSE '{}'::jsonb END)->>'escalatedAt',
          'state', ${state}::text
        )
      )`,
      updatedAt: new Date(),
    })
    .where(inArray(aiRelayAccountPool.id, ids))
}

/** 清 pending(同步成功;保留 lastSyncedAt 供 UI 展示,attempts 归零) */
export async function clearCheckinSyncPending(ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await db
    .update(aiRelayAccountPool)
    .set({
      extraMetadata: sql`(CASE WHEN jsonb_typeof(${aiRelayAccountPool.extraMetadata}) = 'object' THEN ${aiRelayAccountPool.extraMetadata} ELSE '{}'::jsonb END) || jsonb_build_object(
        'checkinSync', jsonb_build_object(
          'pending', false,
          'pendingKind', null,
          'pendingAt', null,
          'lastError', null,
          'attempts', 0,
          'firstPendingAt', null,
          'escalatedAt', null,
          'state', null,
          'lastSyncedAt', ${new Date().toISOString()}::text
        )
      )`,
      updatedAt: new Date(),
    })
    .where(inArray(aiRelayAccountPool.id, ids))
}

/** 列待推行(老的先;pendingAt 为空排最后) */
export async function listCheckinSyncPending(limit: number): Promise<CheckinSyncPendingRow[]> {
  return dbRead
    .select({
      id: aiRelayAccountPool.id,
      providerCode: aiRelayAccountPool.providerCode,
      ownerUserId: aiRelayAccountPool.ownerUserId,
      uid: aiRelayAccountPool.uid,
      name: aiRelayAccountPool.name,
      tokenEnc: aiRelayAccountPool.tokenEnc,
      refreshTokenEnc: aiRelayAccountPool.refreshTokenEnc,
      secretsEnc: aiRelayAccountPool.secretsEnc,
      proxyUrl: aiRelayAccountPool.proxyUrl,
      deviceId: aiRelayAccountPool.deviceId,
      machineId: aiRelayAccountPool.machineId,
      isEnabled: aiRelayAccountPool.isEnabled,
      credVersion: aiRelayAccountPool.credVersion,
      tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
      extraMetadata: aiRelayAccountPool.extraMetadata,
    })
    .from(aiRelayAccountPool)
    .where(sql`${aiRelayAccountPool.extraMetadata}->'checkinSync'->>'pending' = 'true'`)
    .orderBy(sql`(${aiRelayAccountPool.extraMetadata}->'checkinSync'->>'pendingAt') asc nulls last`)
    .limit(limit)
}

interface RetryPendingResult {
  retried: number
  cleared: number
  stillPending: number
  /** 平台无签到引擎(cursor 等):pending 无意义,直接清并计数 */
  droppedNoEngine: number
}

/**
 * 重推待推行(提交 4 对账收敛器之外的即时补偿;sweep worker 挂腿调用)。
 * cred 类解密重建载荷;state 类按 meta.state 原样重推;无签到引擎直接清。
 */
export async function retryPendingCheckinSyncs(
  limit = 100,
  fetchImpl: typeof fetch = fetch,
): Promise<RetryPendingResult> {
  const rows = await listCheckinSyncPending(limit)
  const out: RetryPendingResult = { retried: 0, cleared: 0, stillPending: 0, droppedNoEngine: 0 }
  for (const row of rows) {
    const platform = checkinPlatformFor(row.providerCode)
    if (!platform || !isCheckinEligiblePoolRow(row.providerCode, row.extraMetadata)) {
      await clearCheckinSyncPending([row.id])
      out.droppedNoEngine++
      continue
    }
    const meta = parseCheckinSyncMeta(row.extraMetadata)
    // 号池已停用行的 cred 类 pending:凭证不再补推,也不占重推位(2026-10-24 立,幽灵票
    // 349 次连败的收口腿)—— 重新启用时由 reconcile 的 missing/version_behind 判据接回。
    // state 类绝不随停用清腿:它是"把停用/删除态同步给签到侧"这一动作本身的载体,
    // 清了就永远同步不上(reconcile 侧同一分支只挡"签到无引用"的格,两腿语义不串)。
    if (!row.isEnabled && meta.pendingKind !== 'state') {
      await clearCheckinSyncPending([row.id])
      out.cleared++
      continue
    }
    out.retried++
    if (meta.pendingKind === 'state') {
      const state = meta.state ?? 'enabled'
      const r = await pushPoolState(
        platform,
        { poolAccountId: row.id, ownerUserId: row.ownerUserId, uid: row.uid },
        state,
        fetchImpl,
      )
      if (r.ok) {
        await clearCheckinSyncPending([row.id])
        out.cleared++
      } else if (r.peerMissing) {
        // 对端根本没有该账号(从未同步到签到侧)⇒ 这次状态同步本身无对象可落:
        // 清 pending 即终态,不累加 attempts、不触发升级告警,避免永久重推(SDB-45)。
        await clearCheckinSyncPending([row.id])
        out.cleared++
      } else {
        const err = r.error ?? '未知错误'
        await markCheckinSyncPending([row.id], 'state', state, err)
        await escalateCheckinSyncFailureOnce(row, meta.attempts + 1, err).catch((e: unknown) => {
          logger.warn('[checkin-sync] 升级判定异常(不影响重推)', {
            accountId: row.id,
            err: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
          })
        })
        out.stillPending++
      }
      continue
    }
    // cred 类:解密重建载荷(号池 = 凭证权威,永远以号池现值重推)
    try {
      const secretsForPem = parseSecretsEnc(row.secretsEnc)
      const acc = buildPoolSyncAccount({
        id: row.id,
        ownerUserId: row.ownerUserId,
        uid: row.uid,
        name: row.name,
        token: decryptField(row.tokenEnc),
        refreshToken: row.refreshTokenEnc ? decryptField(row.refreshTokenEnc) : null,
        credVersion: row.credVersion,
        enabled: row.isEnabled,
        proxyUrl: resolveAccountProxyUrl(row.proxyUrl),
        deviceId: row.deviceId,
        machineId: row.machineId,
        cosy: extractCosy(row.extraMetadata),
        extraMetadata: row.extraMetadata,
        providerCode: row.providerCode,
        deviceKeyPem: pemFromSecrets(secretsForPem, 'deviceKeyPem'),
        devicePubPem: pemFromSecrets(secretsForPem, 'devicePubPem'),
        planToken: zcodePlanJwtFromSecrets(secretsForPem),
        secrets: secretsForPem,
        tokenExpiresAt: row.tokenExpiresAt,
      })
      const r = await pushPoolSync(platform, [acc], fetchImpl)
      if (r.ok && r.failed === 0 && r.pushed === 1) {
        await clearCheckinSyncPending([row.id])
        out.cleared++
      } else {
        const err = r.error ?? '未知错误'
        await markCheckinSyncPending([row.id], 'cred', null, err)
        await escalateCheckinSyncFailureOnce(row, meta.attempts + 1, err).catch((e: unknown) => {
          logger.warn('[checkin-sync] 升级判定异常(不影响重推)', {
            accountId: row.id,
            err: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
          })
        })
        out.stillPending++
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message.slice(0, 200) : '未知错误'
      logger.warn('[checkin-sync] 待推行解密失败,继续重标记', { accountId: row.id, err: msg })
      const err = `解密失败: ${msg}`
      await markCheckinSyncPending([row.id], 'cred', null, err)
      await escalateCheckinSyncFailureOnce(row, meta.attempts + 1, err).catch((e2: unknown) => {
        logger.warn('[checkin-sync] 升级判定异常(不影响重推)', {
          accountId: row.id,
          err: e2 instanceof Error ? e2.message.slice(0, 200) : '未知错误',
        })
      })
      out.stillPending++
    }
  }
  return out
}

// =============================================================================
// admin 点查与手动触发(号池页「签到」列数据源与行操作,设计 §11)
// =============================================================================

/** 单账号签到状态点查结果(ai-service pool-status 透传) */
export interface PoolStatusView {
  ok: boolean
  found: boolean
  accountId: number | null
  name: string | null
  enabled: boolean | null
  poolAccountId: string | null
  poolCredVersion: number | null
  poolSyncedAt: string | null
  poolDeletedAt: string | null
  pendingCred: boolean
  cooldownUntil: string | null
  lastRecord: {
    ok: boolean | null
    action: string | null
    credits: number | null
    message: string | null
    code: string | null
    httpStatus: number | null
    /** 错误分类名(Unknown/SessionDead/BusinessError...),claim 归因用 */
    classifiedErrorType: string | null
    createdAt: string | null
  } | null
  error: string | null
}

const EMPTY_STATUS: Omit<PoolStatusView, 'ok' | 'error'> = {
  found: false,
  accountId: null,
  name: null,
  enabled: null,
  poolAccountId: null,
  poolCredVersion: null,
  poolSyncedAt: null,
  poolDeletedAt: null,
  pendingCred: false,
  cooldownUntil: null,
  lastRecord: null,
}

/** 点查单账号签到状态(GET /internal/checkin/pool-status;ai-service 不可达 → ok:false) */
export async function fetchPoolStatus(
  platform: CheckinPlatform,
  target: { poolAccountId: string; uid: string; ownerUserId?: string | null },
  fetchImpl: typeof fetch = fetch,
): Promise<PoolStatusView> {
  const secret = config.AI_CALLBACK_SECRET
  if (!secret) {
    return { ok: false, ...EMPTY_STATUS, error: 'AI_CALLBACK_SECRET 未配置,无法点查签到状态' }
  }
  const authHeaders = await buildInternalCallHeaders({
    scope: 'checkin-pool',
    legacySecret: secret,
  })
  if (!authHeaders) {
    return { ok: false, ...EMPTY_STATUS, error: 'JWT_SECRET 未配置,无法签发内部票据(拒绝无票点查)' }
  }
  try {
    const resp = await fetchImpl(
      `${config.AI_SERVICE_URL.replace(/\/+$/, '')}/internal/checkin/pool-status?platform=${encodeURIComponent(platform)}&poolAccountId=${encodeURIComponent(target.poolAccountId)}&uid=${encodeURIComponent(target.uid)}${
        target.ownerUserId ? `&ownerUserId=${encodeURIComponent(target.ownerUserId)}` : ''
      }`,
      {
        method: 'GET',
        headers: authHeaders,
        signal: AbortSignal.timeout(10_000),
      },
    )
    if (!resp.ok) {
      const text = (await resp.text().catch(() => '')).slice(0, 200)
      return { ok: false, ...EMPTY_STATUS, error: `pool-status HTTP ${resp.status}: ${text}` }
    }
    const body = (await resp.json()) as Record<string, unknown>
    const last = (body.lastRecord ?? null) as Record<string, unknown> | null
    return {
      ok: true,
      found: body.found === true,
      accountId: typeof body.accountId === 'number' ? body.accountId : null,
      name: typeof body.name === 'string' ? body.name : null,
      enabled: typeof body.enabled === 'boolean' ? body.enabled : null,
      poolAccountId: typeof body.poolAccountId === 'string' ? body.poolAccountId : null,
      poolCredVersion: typeof body.poolCredVersion === 'number' ? body.poolCredVersion : null,
      poolSyncedAt: typeof body.poolSyncedAt === 'string' ? body.poolSyncedAt : null,
      poolDeletedAt: typeof body.poolDeletedAt === 'string' ? body.poolDeletedAt : null,
      pendingCred: body.pendingCred === true,
      cooldownUntil: typeof body.cooldownUntil === 'string' ? body.cooldownUntil : null,
      lastRecord: last
        ? {
            ok: last.ok === true ? true : last.ok === false ? false : null,
            action: typeof last.action === 'string' ? last.action : null,
            credits: typeof last.credits === 'number' ? last.credits : null,
            message: typeof last.message === 'string' ? last.message.slice(0, 200) : null,
            code:
              typeof last.code === 'string' || typeof last.code === 'number'
                ? String(last.code).slice(0, 32)
                : null,
            httpStatus: typeof last.httpStatus === 'number' ? last.httpStatus : null,
            classifiedErrorType:
              typeof last.classifiedErrorType === 'string' ? last.classifiedErrorType : null,
            createdAt: typeof last.createdAt === 'string' ? last.createdAt : null,
          }
        : null,
      error: null,
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 200) : '未知错误'
    return { ok: false, ...EMPTY_STATUS, error: `pool-status 网络错误: ${msg}` }
  }
}

/** 手动签到触发结果(POST /internal/checkin/pool-run;httpStatus 供 admin 路由透传 429/404) */
interface PoolRunResult {
  ok: boolean
  httpStatus: number
  record: Record<string, unknown> | null
  error: string | null
}

/** 触发账号立即签到(尊重冷却/限流:429 由调用方原样透传给 admin/用户) */
export async function postPoolRun(
  platform: CheckinPlatform,
  target: PoolAccountRef,
  fetchImpl: typeof fetch = fetch,
): Promise<PoolRunResult> {
  const secret = config.AI_CALLBACK_SECRET
  if (!secret) {
    return {
      ok: false,
      httpStatus: 503,
      record: null,
      error: 'AI_CALLBACK_SECRET 未配置,无法触发签到',
    }
  }
  const authHeaders = await buildInternalCallHeaders({
    scope: 'checkin-pool',
    legacySecret: secret,
    extra: { 'Content-Type': 'application/json' },
  })
  if (!authHeaders) {
    return {
      ok: false,
      httpStatus: 503,
      record: null,
      error: 'JWT_SECRET 未配置,无法签发内部票据(拒绝无票触发签到)',
    }
  }
  try {
    const resp = await fetchImpl(
      `${config.AI_SERVICE_URL.replace(/\/+$/, '')}/internal/checkin/pool-run`,
      {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          platform,
          poolAccountId: target.poolAccountId,
          ownerUserId: target.ownerUserId,
          uid: target.uid,
        }),
        signal: AbortSignal.timeout(30_000),
      },
    )
    const body = (await resp.json().catch(() => null)) as Record<string, unknown> | null
    if (!resp.ok) {
      const detail = typeof body?.detail === 'string' ? body.detail : ''
      return {
        ok: false,
        httpStatus: resp.status,
        record: null,
        error: `pool-run HTTP ${resp.status}${detail ? `: ${detail}` : ''}`,
      }
    }
    return { ok: true, httpStatus: 200, record: body ?? {}, error: null }
  } catch (e) {
    const msg = e instanceof Error ? e.message.slice(0, 200) : '未知错误'
    return { ok: false, httpStatus: 502, record: null, error: `pool-run 网络错误: ${msg}` }
  }
}

/**
 * 是否在号池新凭据同步后自动补签一次(全签到平台通用)。
 *
 * 只看「新凭据同步之前留下的当天鉴权失败记录」:401/403(或 SessionDead)说明旧票据
 * 导致签到没签上;新凭据落库并同步后应立刻重试一次。补签会产生晚于 pool_synced_at
 * 的新记录,因此同一版本反复重推不会重复触发。业务失败(如已签到/风控/限流)不重试。
 */
export function shouldAutoRecheckAfterCredentialSync(
  status: PoolStatusView,
  incomingCredVersion: number,
): { retry: boolean; reason: string } {
  if (!status.ok || !status.found) return { retry: false, reason: 'account_missing' }
  if (status.enabled !== true) return { retry: false, reason: 'disabled' }
  if (status.pendingCred) return { retry: false, reason: 'pending_cred' }
  if (status.poolCredVersion === null || status.poolCredVersion < incomingCredVersion) {
    return { retry: false, reason: 'cred_version_behind' }
  }
  const last = status.lastRecord
  if (!last) return { retry: false, reason: 'no_record' }
  if (last.ok !== false) return { retry: false, reason: 'not_failed' }
  const authFailed =
    last.httpStatus === 401 || last.httpStatus === 403 || last.classifiedErrorType === 'SessionDead'
  if (!authFailed) return { retry: false, reason: 'not_auth_failure' }
  const failedAt = Date.parse(last.createdAt ?? '')
  const syncedAt = Date.parse(status.poolSyncedAt ?? '')
  if (!Number.isFinite(failedAt) || !Number.isFinite(syncedAt) || failedAt >= syncedAt) {
    return { retry: false, reason: 'failure_not_before_sync' }
  }
  return { retry: true, reason: 'auth_failed_before_new_credentials' }
}

export interface AutoRecheckResult {
  triggered: boolean
  ok: boolean
  error: string | null
}

/** 新凭据同步后点查签到侧状态,满足条件时自动补签一次(不抛异常) */
export async function tryAutoRecheckAfterCredentialSync(
  platform: CheckinPlatform,
  account: PoolSyncAccount,
  fetchImpl: typeof fetch = fetch,
): Promise<AutoRecheckResult> {
  const target: PoolAccountRef = {
    poolAccountId: account.poolAccountId,
    ownerUserId: account.ownerUserId,
    uid: account.uid,
  }
  const status = await fetchPoolStatus(platform, target, fetchImpl)
  if (!status.ok) return { triggered: false, ok: false, error: status.error }
  const decision = shouldAutoRecheckAfterCredentialSync(status, account.credVersion)
  if (!decision.retry) return { triggered: false, ok: false, error: null }
  const run = await postPoolRun(platform, target, fetchImpl)
  return { triggered: true, ok: run.ok, error: run.error }
}

// =============================================================================
// 周期对账腿(2026-11-09 立):按身份键核对 enabled / pool_cred_version
// =============================================================================
/**
 * 立因(现患):推送侧是**变更驱动** —— 只有 cred_version / is_enabled 变化才 push。
 * 若签到侧一开始就与号池不一致(例如历史遗留的 enabled=false),号池这一侧「从来没有
 * 变过」⇒ 推送器永远认为无事可做,该号被签到巡检整体跳过且无人发现(实测三周)。
 *
 * 本腿是状态维的**周期性复核**(低频,不跟每轮 sweep):按 `derive_account_identity`
 * 同一身份键(platform + identityKey;workbuddy 侧即 pool_uid / JWT sub)比对两侧,
 * 不一致就补推一次。语义选择:
 *  - enabled 不一致 ⇒ `pushPoolState`(状态端点,幂等置位,不动凭证);
 *  - cred_version 落后 ⇒ `pushPoolSync`(凭证端点,载荷自带 enabled)。
 * 对账**只读** cred_version,绝不改写它(那是凭证版本语义,不是状态版本)。
 * 推失败一律交给既有 `markCheckinSyncPending` 落 pending,由重推腿清偿,绝不新造一套。
 */

/** 单轮对账上限(照 KEEPALIVE_MAX_PER_SWEEP 范式;余量下轮继续,对账幂等) */
export const CHECKIN_RECONCILE_MAX_PER_ROUND = 20
/** 默认对账间隔(分钟):6 小时。低频是刻意的 —— 它是长尾兜底,不是实时同步 */
export const CHECKIN_RECONCILE_DEFAULT_INTERVAL_MINUTES = 360
/** 开关 + 间隔(分钟):`0`/`off`/`false` ⇒ 整腿关闭;缺省 = 6h(见下方缺省开的理由) */
const CHECKIN_RECONCILE_INTERVAL_ENV = 'RELAY_CHECKIN_STATE_RECONCILE_MINUTES'

/**
 * 对账间隔(毫秒);null = 关闭。
 * 缺省**开**(6h):本腿治的正是「静默长尾不一致」,默认关掉等于把盲区保留下来;
 * 单轮上限 20 + 只读比对,开销可忽略,故缺省开。
 */
export function checkinReconcileIntervalMs(env: NodeJS.ProcessEnv = process.env): number | null {
  const raw = (env[CHECKIN_RECONCILE_INTERVAL_ENV] ?? '').trim().toLowerCase()
  if (raw === '') return CHECKIN_RECONCILE_DEFAULT_INTERVAL_MINUTES * 60_000
  if (['0', 'off', 'false', 'disabled', 'disable'].includes(raw)) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0
    ? n * 60_000
    : CHECKIN_RECONCILE_DEFAULT_INTERVAL_MINUTES * 60_000
}

/** 号池侧对账投影(只读;凭证列不入选) */
export interface CheckinReconcilePoolRow {
  id: string
  ownerUserId: string | null
  providerCode: string
  uid: string
  name: string
  isEnabled: boolean
  credVersion: number
  /** 只为取 checkinSync.state:该行已有 state 类 pending ⇒ 让重推腿处理,本腿不重复推 */
  extraMetadata?: unknown
}

/** 签到侧对账投影(与 ai-service list_pool_accounts 同构) */
export interface CheckinReconcilePeer {
  platform: string
  identityKey: string
  enabled: boolean
  poolCredVersion: number | null
  poolAccountId: string | null
  /** 签到侧密文已解不开时,无视版本号补推一次(旧钥遗失自愈) */
  decryptable?: boolean | null
}

type CheckinReconcileAction =
  | { kind: 'state'; row: CheckinReconcilePoolRow; state: 'enabled' | 'disabled' }
  | { kind: 'cred'; row: CheckinReconcilePoolRow }

interface CheckinReconcilePlan {
  actions: CheckinReconcileAction[]
  /** 参与比对的行数(映射域内且身份键非空) */
  checked: number
  /** 两侧一致(零出站) */
  consistent: number
  /** 签到侧无同身份键账号(缺行由 push 腿负责,不在本腿补) */
  unmatched: number
  /** 映射域外(cursor 等无签到引擎) */
  outOfScope: number
  /** 已有 state 类 pending ⇒ 让重推腿处理 */
  pendingSkip: number
  /** 被单轮上限挤掉的动作数 */
  truncated: number
}

/** 身份键 = platform + identityKey;跨平台同名是正常形态,绝不合并(见 derive_account_identity) */
function reconcileIdentityKey(platform: string, identityKey: string): string {
  const p = platform.trim()
  const k = identityKey.trim()
  return p && k ? `${p}\u0000${k}` : ''
}

/**
 * 对账计划(纯函数):号池行 × 签到侧全量 → 动作列表。
 * 一致行零动作;每行最多一个动作(state 优先于 cred —— state 载荷不动凭证版本)。
 */
export function planCheckinEnabledReconcile(
  poolRows: readonly CheckinReconcilePoolRow[],
  checkinRows: readonly CheckinReconcilePeer[],
  limit: number = CHECKIN_RECONCILE_MAX_PER_ROUND,
): CheckinReconcilePlan {
  const peers = new Map<string, CheckinReconcilePeer>()
  for (const c of checkinRows) {
    const key = reconcileIdentityKey(c.platform, c.identityKey)
    if (!key || peers.has(key)) continue
    peers.set(key, c)
  }
  const out: CheckinReconcilePlan = {
    actions: [],
    checked: 0,
    consistent: 0,
    unmatched: 0,
    outOfScope: 0,
    pendingSkip: 0,
    truncated: 0,
  }
  const quota = Math.max(1, limit)
  for (const row of poolRows) {
    const platform = checkinPlatformFor(row.providerCode)
    if (!platform || !isCheckinEligiblePoolRow(row.providerCode, row.extraMetadata)) {
      out.outOfScope++
      continue
    }
    const key = reconcileIdentityKey(platform, row.uid)
    if (!key) {
      out.unmatched++
      continue
    }
    out.checked++
    const peer = peers.get(key)
    if (!peer) {
      // 缺行 = 另一条腿(missing 补链)的活;本腿只管「两边都在却对不上」
      out.unmatched++
      continue
    }
    const meta = parseCheckinSyncMeta(row.extraMetadata)
    if (meta.pending && meta.pendingKind === 'state') {
      out.pendingSkip++
      continue
    }
    const desired: 'enabled' | 'disabled' = row.isEnabled ? 'enabled' : 'disabled'
    if (peer.enabled !== row.isEnabled) {
      if (out.actions.length >= quota) out.truncated++
      else out.actions.push({ kind: 'state', row, state: desired })
      continue
    }
    if (row.credVersion > (peer.poolCredVersion ?? 0) || peer.decryptable === false) {
      if (out.actions.length >= quota) out.truncated++
      else out.actions.push({ kind: 'cred', row })
      continue
    }
    out.consistent++
  }
  return out
}

/** 执行面结果(全标量,日志直接消费) */
interface CheckinReconcileResult {
  checked: number
  consistent: number
  unmatched: number
  outOfScope: number
  pendingSkip: number
  truncated: number
  statePushed: number
  stateFailed: number
  credPushed: number
  credFailed: number
}

/** 可注入的执行面(单测零网络/零 DB:三个函数全换桩) */
interface CheckinReconcileIo {
  pushState?: typeof pushPoolState
  pushSync?: typeof pushPoolSync
  markPending?: typeof markCheckinSyncPending
  loadSyncAccount?: (id: string) => Promise<PoolSyncAccount | null>
}

/** 号池现值 → 推送载荷(与重推腿同一份解密口径;不另造第二种) */
async function loadPoolSyncAccountById(id: string): Promise<PoolSyncAccount | null> {
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(eq(aiRelayAccountPool.id, id))
    .limit(1)
  const row = rows[0]
  if (!row) return null
  const secretsForPem = parseSecretsEnc(row.secretsEnc)
  return buildPoolSyncAccount({
    id: row.id,
    ownerUserId: row.ownerUserId,
    uid: row.uid ?? '',
    name: (row.name ?? '').slice(0, 128),
    token: decryptField(row.tokenEnc),
    refreshToken: row.refreshTokenEnc ? decryptField(row.refreshTokenEnc) : null,
    credVersion: row.credVersion,
    enabled: row.isEnabled,
    proxyUrl: resolveAccountProxyUrl(row.proxyUrl),
    deviceId: row.deviceId,
    machineId: row.machineId,
    cosy: extractCosy(row.extraMetadata),
    extraMetadata: row.extraMetadata,
    providerCode: row.providerCode,
    deviceKeyPem: pemFromSecrets(secretsForPem, 'deviceKeyPem'),
    devicePubPem: pemFromSecrets(secretsForPem, 'devicePubPem'),
    planToken: zcodePlanJwtFromSecrets(secretsForPem),
    secrets: secretsForPem,
    tokenExpiresAt: row.tokenExpiresAt,
  })
}

/**
 * 对账腿执行:sweep 末尾低频调用。**绝不向上抛**(任何失败都转成计数 + pending)。
 * 一致行零出站;每行最多一次补推;日志只带 id/平台,不带凭据。
 */
export async function reconcileCheckinEnabledState(opts: {
  poolRows: readonly CheckinReconcilePoolRow[]
  checkinRows: readonly CheckinReconcilePeer[]
  limit?: number
  fetchImpl?: typeof fetch
  io?: CheckinReconcileIo
}): Promise<CheckinReconcileResult> {
  const limit = opts.limit ?? CHECKIN_RECONCILE_MAX_PER_ROUND
  const fetchImpl = opts.fetchImpl ?? fetch
  const pushState = opts.io?.pushState ?? pushPoolState
  const pushSync = opts.io?.pushSync ?? pushPoolSync
  const markPending = opts.io?.markPending ?? markCheckinSyncPending
  const loadSyncAccount = opts.io?.loadSyncAccount ?? loadPoolSyncAccountById
  const plan = planCheckinEnabledReconcile(opts.poolRows, opts.checkinRows, limit)
  const out: CheckinReconcileResult = {
    checked: plan.checked,
    consistent: plan.consistent,
    unmatched: plan.unmatched,
    outOfScope: plan.outOfScope,
    pendingSkip: plan.pendingSkip,
    truncated: plan.truncated,
    statePushed: 0,
    stateFailed: 0,
    credPushed: 0,
    credFailed: 0,
  }
  const safeMark = async (
    id: string,
    kind: CheckinSyncPendingKind,
    state: PoolAccountState | null,
    error: string,
  ): Promise<void> => {
    try {
      await markPending([id], kind, state, error)
    } catch (e) {
      logger.warn('[checkin-reconcile-leg] 落 pending 失败(下轮重试)', {
        accountId: id,
        err: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
      })
    }
  }
  for (const action of plan.actions) {
    const platform = checkinPlatformFor(action.row.providerCode)
    if (!platform) continue
    if (action.kind === 'state') {
      try {
        const r = await pushState(
          platform,
          {
            poolAccountId: action.row.id,
            ownerUserId: action.row.ownerUserId,
            uid: action.row.uid,
          },
          action.state,
          fetchImpl,
        )
        if (r.ok) out.statePushed++
        else {
          out.stateFailed++
          await safeMark(action.row.id, 'state', action.state, r.error ?? '对账状态校准失败')
        }
      } catch (e) {
        out.stateFailed++
        await safeMark(
          action.row.id,
          'state',
          action.state,
          `对账状态补推异常: ${e instanceof Error ? e.message.slice(0, 200) : '未知错误'}`,
        )
      }
      continue
    }
    try {
      const account = await loadSyncAccount(action.row.id)
      if (!account) {
        out.credFailed++
        await safeMark(action.row.id, 'cred', null, '对账补推:号池行已消失或凭证不可读')
        continue
      }
      const r = await pushSync(platform, [account], fetchImpl)
      if (r.ok && r.failed === 0 && r.pushed === 1) out.credPushed++
      else {
        out.credFailed++
        await safeMark(action.row.id, 'cred', null, r.error ?? '对账凭证补推失败')
      }
    } catch (e) {
      out.credFailed++
      await safeMark(
        action.row.id,
        'cred',
        null,
        `对账凭证补推异常: ${e instanceof Error ? e.message.slice(0, 200) : '未知错误'}`,
      )
    }
  }
  return out
}
