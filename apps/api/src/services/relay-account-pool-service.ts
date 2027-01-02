// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三方 AI IDE 平台账号池服务(2026-10-22 立,对齐码道网关 CodeArtsGateway)。
 *
 * 职责:
 * 1. 批量导入:直接吃「账号导出 JSON」格式({ accounts: [{ name, token, refreshToken,
 *    deviceId, machineId, enabled, cookies[] }] },cookies 为 Chrome 导出格式,
 *    expires_utc 为 WebKit epoch 微秒)。逐条解析 JWT 取 uid/exp,encryptField 加密落库,
 *    (providerCode, uid) 去重(已存在则覆盖凭证 = 重新导入续命)。
 * 2. 凭证解密:供平台适配器取账号的明文 token/refreshToken/cookies。
 * 3. 状态维护:刷新成功/失败计数、健康状态、熔断摘除(tempUnschedulable)。
 *
 * 注意:本服务不发起任何上游请求(上游协议全部住在 relay-upstream-adapters/*);
 * 导入时**不校验账号有效性**(不碰上游),只做本地解析 —— 过期号允许入库(带 refreshToken
 * 的可被调度器续期;没有的直接标 down + 摘除),是否可用交给健康检查/转发链路判定。
 */
import { errorMessage } from '@ihui/shared/utils/error-messages'
import { asTrimmedString as cstr } from '@ihui/shared/utils/trim-string'
import { createHash } from 'node:crypto'
import { TERMINAL_VERDICT_KEY, UNSCHEDULABLE_SOURCE_KEY } from './relay-credential-revival.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { and, eq, inArray, isNotNull, isNull, like, or, sql } from 'drizzle-orm'
import {
  aiModelConfig,
  aiModelConfigModels,
  aiRelayAccountPool,
  type AiRelayAccountPool,
} from '@ihui/database'
import { db, dbRead } from '../db/index.js'
import { encryptField, decryptField } from '../utils/crypto.js'
import { logger } from '../utils/logger.js'
import { classifyPoolModels, poolModelClassKey } from './model-catalog-classify-client.js'
import { isPoolFreeModelAlias, splitPoolModelId, type PoolScope } from './pool-model-identity.js'
import {
  parsePointsMultiplierOverride,
  resolvePointsMultiplierWithOverride,
} from './points-multiplier.js'
import {
  loadPointsMultiplierOverrides,
  loadTokenCostPer1kMap,
  lookupPointsMultiplierForProvider,
  lookupTokenCostPer1k,
} from './points-multiplier-resolver.js'
import { getActivePointsPromotions } from './points-promotion-resolver.js'
import {
  applyPromotionToMultiplier,
  selectActivePointsPromotion,
} from './points-promotion.js'
import {
  credentialShapeIssue,
  detectPhoneMask,
  durableFullPhoneOf,
  earliestCookieExpiry,
  extractTenantId,
  extractTokenExpiry,
  extractUid,
  foreignPassthroughMetadata,
  isFullPhone,
  isRelayProviderCode,
  normalizeCredentialValue,
  normalizeForeignAccountShape,
  parseFlexibleExpiry,
  parseJwtClaims,
  phoneMatchesMask,
  recognizeImportShape,
  resolveOverwriteRefresh,
  resolveRelayAccountName,
  resolveRelayCredentialSlots,
  type RelayAccountNameDecision,
  type RelayAccountNameFallback,
  type RelayAccountNameSource,
  type RelayProviderCode,
} from './relay-account-format.js'
import {
  buildPoolSyncAccount,
  checkinPlatformFor,
  clearCheckinSyncPending,
  extractCosy,
  isCheckinEligiblePoolRow,
  isMinimaxOAuthToken,
  markCheckinSyncPending,
  pemFromSecrets,
  pushPoolSync,
  type PoolSyncAccount,
  zcodePlanJwtFromSecrets,
} from './relay-account-pool-checkin-sync.js'
import { encryptAccountProxyUrl, resolveAccountProxyUrl } from './relay-proxy-pool.js'
import {
  isModelDown,
  normalizePoolUpstreamModelId,
  syncPoolModelHealthFromSharedState,
} from './relay-pool-model-health.js'
import type { PoolProviderCatalogPersistence } from './relay-pool-provider-catalog-store.js'

// =============================================================================
// 类型
// =============================================================================

/** 导入 JSON 里的单账号形状(与账号导出工具/浏览器插件格式对齐,字段宽松) */
export interface ImportAccountInput {
  name?: string
  /** 显式上游 uid(签到助手反向同步时以 identity_key 为权威;缺省则从 token 解析) */
  uid?: string
  token?: string
  refreshToken?: string
  deviceId?: string
  machineId?: string
  /** 设备证明材料(Trae 桌面渠道续票必需;密钥对进 secretsEnc,两个都给才生效) */
  deviceKeyPem?: string
  devicePubPem?: string
  enabled?: boolean
  cookies?: unknown[]
  /** 账号级出口代理(可选) */
  proxyUrl?: string
  /** 平台特有附加字段(原样进 extraMetadata) */
  [k: string]: unknown
}

type ImportItemStatus = 'imported' | 'updated' | 'skipped' | 'failed'

interface ImportItemResult {
  index: number
  name: string
  uid: string | null
  status: ImportItemStatus
  reason: string | null
  /** 统一名来源(O66:手机号优先;判据单源 resolveRelayAccountName) */
  nameSource: RelayAccountNameSource
  /** 手机号为何没被采信;null = 用了手机号 */
  nameFallback: RelayAccountNameFallback
  /**
   * 退化的人话归因。**绝不含手机号/候选原值**(PII:手机号只进 `name` 列本身,
   * 不进日志、不进错误 message、不进这里的说明)。
   */
  nameFallbackReason: string | null
}

export interface ImportBatchResult {
  providerCode: RelayProviderCode
  total: number
  imported: number
  updated: number
  skipped: number
  failed: number
  items: ImportItemResult[]
  /**
   * O64 签到同步统计(导入/覆盖 → 签到副本;号池 = 凭证权威)。
   * pushed = 签到侧已建/已更新条数;skipped = 平台无签到引擎条数;pending = 推送失败
   * 落待推条数(由 retryPendingCheckinSyncs / 对账收敛器清偿)。失败不阻塞导入。
   */
  checkinSync?: { pushed: number; skipped: number; pending: number; error: string | null }
  /**
   * O72 设备指纹重复报告(2026-10-28 立;只报告、不改写、不加迁移/唯一索引 ——
   * 唯一索引会把存量池硬失败,升格需机主签字)。同一池内 (providerCode, deviceId)
   * 相同的多行 = 从同一真实客户端导出的 N 个账号,这是上游可直接完成跨账号关联的
   * 暴露面;此前导入面对它零信号。本字段点名这些行,由运营者自行区分/重导。
   */
  deviceCollisions?: Array<{ deviceId: string; uids: string[] }>
  /**
   * deviceCollisions 的判定范围三态(§0.3 取不到不冒绿):
   * - checked   = 本批落库行 + 池内既有行(同 providerCode/归属)一并核对过;
   * - unjudged  = 池内既有行查询失败 ⇒ deviceCollisions 只覆盖本批内部,池面未判定;
   * - none      = 本批没有任何带 deviceId 的落库行(无从碰撞,一次池内查询都不发起)。
   */
  deviceCollisionScope?: 'checked' | 'unjudged' | 'none'
}

/** 批量导入的行为开关(覆盖语义;缺省 = 存量语义,调用方零改动) */
interface ImportAccountsOptions {
  /**
   * 覆盖既有行时,本批未提供 refreshToken ⇒ 保留库内既有密文而不是写 NULL。
   * 专供"网页一键重登"(重登只换得到 access);缺省 false。
   */
  preserveMissingRefresh?: boolean
}

// =============================================================================
// CodeArts 导入映射(2026-10-22 立)
// =============================================================================

/** CodeArts OAuth 客户端标识(桌面端 product.json 的 urlProtocol) */
const CODEARTS_DEFAULT_CLIENT_ID = 'codearts-agent'

interface CodeartsImportMapping {
  token: string
  refreshToken: string | null
  uid: string
  name: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
}

/**
 * Trae 设备材料 → secrets(2026-10-25 立):新版 ExchangeToken 用设备私钥签名
 * 换票,桌面客户端签发的票只认这条路。只收"两个 PEM 都在"的完整材料,
 * 缺一半视同没有(adapter 会退回旧通道)。token/refreshToken/uid 走原路径,
 * 不参与映射(避免与 opaque token 平台的分支语义混淆)。
 */
function mapTraeImport(acc: ImportAccountInput): { secrets: Record<string, unknown> } | null {
  const secrets: Record<string, unknown> = {}
  const keyPem = cstr(acc['deviceKeyPem'])
  const pubPem = cstr(acc['devicePubPem'])
  if (keyPem && pubPem) {
    secrets.deviceKeyPem = keyPem
    secrets.devicePubPem = pubPem
  }
  // 模板三键同批收进来(2026-10-29 补):只认"两个 PEM 都在"会让"本批只带新模板"这条
  // 整列不写 —— 新模板于是被静默丢弃(没有报错、号池里仍是旧模板)。三键与设备材料
  // 互不相斥:给了就带,不给由后面的合并步骤从既有列保留。
  for (const k of ['sessionTemplate', 'sealedPaths', 'edition'] as const) {
    const v = acc[k]
    if (v === null || v === undefined) continue
    if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) continue
    secrets[k] = v
  }
  return Object.keys(secrets).length > 0 ? { secrets } : null
}

/** DPoP 私钥既可能是 JWK 对象也可能是 JSON 字符串,统一解析为对象 */
function parseJwkValue(v: unknown): Record<string, unknown> | null {
  if (v && typeof v === 'object' && !Array.isArray(v)) return v as Record<string, unknown>
  if (typeof v === 'string' && v.trim()) {
    try {
      const parsed = JSON.parse(v)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
        return parsed as Record<string, unknown>
    } catch {
      /* 非法 JWK 字符串 → 视为无 */
    }
  }
  return null
}

/**
 * CodeArts 导入映射:两种导出格式都认,凭证拆进 token/refresh/secrets/expiresAt/uid。
 * - 桌面端导出:{accessKey, secretKey, securitytoken, refresh_token, expires_at, domainId,
 *   account:{id,label}, loginContext:{pkcePair:{codeVerifier}, dpopKeyPair:{privateKeyJwk}}}
 * - Seventy73 落盘:{user_id, user_name, domain_id, cloud_dragon_token(=security_token),
 *   access_key_id, secret_access_key, expiration, refresh_token, code_verifier, client_id, dpop_private_key}
 */
function mapCodeartsImport(acc: ImportAccountInput): CodeartsImportMapping | null {
  const a = acc as Record<string, unknown>
  // 凭据落点单源在 relay-account-format 的槽位表:STS 票 / AK / SK 三槽,票槽可选。
  // 永久访问密钥形态(2026-11-10):AK+SK 两槽非空即完整,票槽缺省 ⇒ token 落空串,
  // 与库里已切永久密钥的行(tokenEnc=encryptField(''))同形,导出-重导闭环走得通。
  const { hits } = resolveRelayCredentialSlots(a, 'codearts')
  const sts = hits[0]
  const ak = hits[1]
  const sk = hits[2]
  if (!ak || !sk) return null
  const token = sts?.value ?? ''
  const accessKeyId = ak.value
  const secretAccessKey = sk.value

  const account = a['account'] as Record<string, unknown> | undefined
  const loginContext = a['loginContext'] as Record<string, unknown> | undefined
  const pkcePair = loginContext?.['pkcePair'] as Record<string, unknown> | undefined
  const dpopKeyPair = loginContext?.['dpopKeyPair'] as Record<string, unknown> | undefined

  const uid =
    cstr(account?.['id']) ||
    cstr(a['user_id']) ||
    `auto:${createHash('sha256').update(accessKeyId).digest('hex').slice(0, 32)}`
  const userName = cstr(a['user_name'])
  const label = cstr(account?.['label'])
  const refreshToken = cstr(a['refresh_token']) || null
  const codeVerifier = cstr(pkcePair?.['codeVerifier']) || cstr(a['code_verifier'])
  const dpopPrivateKeyJwk =
    parseJwkValue(dpopKeyPair?.['privateKeyJwk']) ?? parseJwkValue(a['dpop_private_key'])
  const expRaw = cstr(a['expires_at']) || cstr(a['expiration'])
  const expDate = expRaw ? new Date(expRaw) : null

  return {
    token,
    refreshToken,
    uid,
    name: label || userName || null,
    expiresAt: expDate && !Number.isNaN(expDate.getTime()) ? expDate : null,
    secrets: {
      accessKeyId,
      secretAccessKey,
      dpopPrivateKeyJwk,
      codeVerifier,
      clientId: cstr(a['client_id']) || CODEARTS_DEFAULT_CLIENT_ID,
      domainId: cstr(a['domainId']) || cstr(a['domain_id']),
      userName: userName || label,
    },
  }
}

/**
 * 本机 CodeArts 会话回灌用的凭据拆包出口(单源复用 mapCodeartsImport)。
 * 会话回灌必须把 STS 票、刷新票、AK/SK、DPoP 私钥、PKCE 一起写回,缺一不可续期;
 * 调用方不得在本文件之外重写一套字段映射。
 */
export function resolveCodeartsClientSessionCredential(account: ImportAccountInput): {
  token: string
  refreshToken: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
} | null {
  if (account === null || typeof account !== 'object' || Array.isArray(account)) return null
  const normalized = normalizeForeignAccountShape(account) as ImportAccountInput
  const mapped = mapCodeartsImport(normalized)
  if (!mapped) return null
  const token = normalizeCredentialValue(mapped.token) ?? ''
  if (!token) return null
  return {
    token,
    refreshToken: normalizeCredentialValue(mapped.refreshToken),
    expiresAt: mapped.expiresAt,
    secrets: mapped.secrets,
  }
}

// =============================================================================
// Qoder 导入映射(2026-10-23 立)
// =============================================================================

/**
 * Qoder 导入映射:token 是 27 字符 opaque 单段串(非 JWT,真机实证
 * 2026-10-12/10-23)⇒
 * - uid 真源 = 显式 uid(桌面端 checkin_capture.rs 的 session.user.id),
 *   也认 user.{id,userId,uid,user_id};全缺才退化为 extractUid 哈希;
 * - expiresAt 是 ISO 8601 字符串(auth.v1.dat 原文),也收 epoch 秒;
 * - Cosy 设备头族(machineToken/machineCode/machineType/version,客户端
 *   resources/umid/runtime-info.exe 产出)随 extraMetadata 落库,adapter
 *   刷新/健康检查时带上(缺失时 adapter 兜底默认,不阻塞)。
 */
interface QoderImportMapping {
  token: string
  refreshToken: string | null
  uid: string
  expiresAt: Date | null
  refreshExpiresAt: Date | null
  name: string | null
  cosy: Record<string, string> | null
  /** 会话模板(整份会话剔凭证):缺它时「登录本机」以客户端当前文件兜底 ⇒ 带旧号资料 */
  secrets?: Record<string, unknown>
}

function mapQoderImport(acc: ImportAccountInput): QoderImportMapping | null {
  const a = acc as Record<string, unknown>
  const { hits } = resolveRelayCredentialSlots(a, 'qoder')
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const user =
    a['user'] !== null && typeof a['user'] === 'object' && !Array.isArray(a['user'])
      ? (a['user'] as Record<string, unknown>)
      : null
  const uid =
    cstr(a['uid']) ||
    (user
      ? cstr(user['id']) || cstr(user['userId']) || cstr(user['uid']) || cstr(user['user_id'])
      : '') ||
    extractUid(token)
  const cosy: Record<string, string> = {}
  // 2026-10-23 修:cosy 落库键改蛇形(对齐 checkin_qoder.COSY_HEADER_KEYS 的
  // device_map["cosy"] 契约;此前存驼峰导致 adapter 取不到 → Cosy 头族缺失)
  const cosyKeyMap: ReadonlyArray<readonly [string, string]> = [
    ['machineToken', 'machine_token'],
    ['machineCode', 'machine_code'],
    ['machineType', 'machine_type'],
    ['version', 'version'],
  ]
  for (const [srcKey, storeKey] of cosyKeyMap) {
    const v = cstr(a[srcKey])
    if (v) cosy[storeKey] = v
  }
  return {
    token,
    refreshToken: cstr(a['refreshToken']) || null,
    uid,
    expiresAt: parseFlexibleExpiry(a['expiresAt']) ?? extractTokenExpiry(token),
    refreshExpiresAt: parseFlexibleExpiry(a['refreshTokenExpiresAt']),
    // 平台映射名:手机号一律由统一名单源 resolveRelayAccountName 裁定(键位含 phone 与
    // user.phone),这里**不再判一遍**(§0.6 单一真相源:两处判手机号必然漂移)。
    // 本字段只在拿不到手机号时作 platform-name 兜底,昵称仍压过载荷自带名。
    name: cstr(a['nickname']) || cstr(a['name']) || null,
    cosy: Object.keys(cosy).length > 0 ? cosy : null,
    // 会话模板:提取器 buildSessionTemplate 已剔凭证;此前这里不返回 ⇒ 模板在导入面被
    // 静默丢弃,池票永远 tpl=NULL,「登录本机」只能以客户端当前文件兜底 ⇒ 带旧号资料。
    // 空对象视同没有(否则会把既有模板覆盖成空)。
    ...(() => {
      const tpl = objField(a as Record<string, unknown>, 'sessionTemplate')
      return tpl && Object.keys(tpl).length > 0 ? { secrets: { sessionTemplate: tpl } } : {}
    })(),
  }
}

/**
 * 千问办公(2026-12-30 接入):本机 auth-v2.dat 解出的登录态是 opaque token +
 * refreshToken(轮换式),接口端点随登录态保存在 endpoints.apiOrigin。token/refreshToken
 * 落加密凭据列,endpoints 落 secretsEnc 供适配器刷新/健康检查使用。
 */
interface QwenworkImportMapping {
  token: string
  refreshToken: string | null
  uid: string
  expiresAt: Date | null
  refreshExpiresAt: Date | null
  name: string | null
  secrets?: Record<string, unknown>
}

function mapQwenworkImport(acc: ImportAccountInput): QwenworkImportMapping | null {
  const a = acc as Record<string, unknown>
  const { hits } = resolveRelayCredentialSlots(a, 'qwenwork')
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const user = objField(a, 'user')
  const uid =
    cstr(a['uid']) ||
    (user ? cstr(user['id']) || cstr(user['userId']) || cstr(user['uid']) : '') ||
    extractUid(token)
  const endpoints = objField(a, 'endpoints')
  const secrets: Record<string, unknown> = {}
  if (endpoints) secrets.endpoints = endpoints
  return {
    token,
    refreshToken: cstr(a['refreshToken']) || null,
    uid,
    expiresAt: parseFlexibleExpiry(a['expiresAt']) ?? extractTokenExpiry(token),
    refreshExpiresAt: parseFlexibleExpiry(a['refreshTokenExpiresAt']),
    name: cstr(a['nickname']) || cstr(a['name']) || null,
    ...(Object.keys(secrets).length > 0 ? { secrets } : {}),
  }
}

// =============================================================================
// 2026-10-27 扩容八平台导入映射(提取器 raw 直通 → 在此单一映射,§0.6)
// =============================================================================

/**
 * 映射必选平台的导入失败点名(§0.3:取不到就报原因,不静默)。
 *
 * 判据单源在 relay-account-format 的 RELAY_IMPORT_SHAPE_REASON —— 这里不再抄一份
 * 文案(Web 路由闸门 / CLI 预检 / 服务端逐条报错共用同一句人话,抄一份就分叉一次)。
 */

/** uid 退化哈希(对齐 codearts 的 auto: 前缀形态) */
function autoUid(seed: string): string {
  return `auto:${createHash('sha256').update(seed).digest('hex').slice(0, 32)}`
}

/**
 * 稳定键材料的唯一消毒口径(2026-11-06 Y-24 立):剥 NUL + 去首尾空白。
 * 与落库侧 `stripNulDeep` 同判据(键与值不得两套消毒,§0.6);`recordKey` 实测内嵌
 * leveldb 键分隔符 NUL,不消毒则"同一条记录两次导出算出两枚键"。
 */
function stableKeyMaterial(v: unknown): string {
  return cstr(v)
    .replace(/\u0000/g, '')
    .trim()
}

/**
 * 从票里取"账号级稳定标识"(2026-11-06 Y-24 立):只认声明名,**绝不把 token 本体当材料**。
 * 取不到 ⇒ 返回 ''(交回调用方,由它显式决定退化形态;本函数不冒充稳定)。
 */
function stableClaimUid(claims: Record<string, unknown> | null, names: readonly string[]): string {
  if (!claims) return ''
  for (const n of names) {
    const v = claims[n]
    const s =
      typeof v === 'string'
        ? stableKeyMaterial(v)
        : typeof v === 'number' && Number.isFinite(v)
          ? String(v)
          : ''
    if (s) return s.slice(0, 128)
  }
  return ''
}

/**
 * 递归剥除字符串里的 NUL 字节(PG text/jsonb 拒收 \u0000;leveldb 键名等本机
 * 取证材料常内嵌键分隔符,透传进 extra_metadata 前统一消毒,只去非法字节不改语义)。
 */
function stripNulDeep<T>(v: T, depth = 0): T {
  if (depth > 8) return v
  if (typeof v === 'string') return v.replace(/\u0000/g, '') as unknown as T
  if (Array.isArray(v)) return v.map((x) => stripNulDeep(x, depth + 1)) as unknown as T
  if (v !== null && typeof v === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
      out[k] = stripNulDeep(val, depth + 1)
    }
    return out as unknown as T
  }
  return v
}

function objField(a: Record<string, unknown>, key: string): Record<string, unknown> | null {
  const v = a[key]
  return v !== null && typeof v === 'object' && !Array.isArray(v)
    ? (v as Record<string, unknown>)
    : null
}

/** Codex:auth.json 的 tokens 对象直通(access_token/refresh_token/account_id) */
function mapCodexImport(acc: ImportAccountInput): {
  token: string
  refreshToken: string | null
  uid: string
  name: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
} | null {
  const a = acc as Record<string, unknown>
  const tokens = objField(a, 'tokens')
  const { hits } = resolveRelayCredentialSlots(a, 'codex')
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const accountId = cstr(tokens?.['account_id'])
  return {
    token,
    refreshToken: cstr(tokens?.['refresh_token']) || null,
    uid: accountId || autoUid(token),
    name: accountId ? `codex:${accountId.slice(0, 8)}` : null,
    // auth.json 无到期字段(90 天滑动+客户端自动刷新),不猜时刻 ⇒ null
    expiresAt: null,
    secrets: {
      authMode: cstr(a['authMode']) || null,
      accountId: accountId || null,
      idTokenPresent: Boolean(tokens?.['id_token']),
      lastRefresh: cstr(a['lastRefresh']) || null,
      fingerprint: cstr(a['fingerprint']) || null,
    },
  }
}

/** OpenCode:auth.json 每 provider 一条(type:"api" 用 key,"oauth" 用 access/refresh) */
function mapOpencodeImport(acc: ImportAccountInput): {
  token: string
  refreshToken: string | null
  uid: string
  name: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
} | null {
  const a = acc as Record<string, unknown>
  const auth = objField(a, 'auth')
  const { hits } = resolveRelayCredentialSlots(a, 'opencode')
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const providerID = cstr(a['providerID'])
  return {
    token,
    refreshToken: cstr(auth?.['refresh']) || null,
    uid: cstr(auth?.['accountId']) || autoUid(`${providerID}:${token}`),
    name: providerID ? `opencode:${providerID}` : null,
    expiresAt: parseFlexibleExpiry(auth?.['expires']),
    secrets: {
      providerID: providerID || null,
      authType: cstr(auth?.['type']) || null,
      enterpriseUrl: cstr(auth?.['enterpriseUrl']) || null,
      fingerprint: cstr(a['fingerprint']) || null,
    },
  }
}

/**
 * MiniMax 导入映射(2026-10-27 扩容;2026-11-06 Y-24 收稳定身份键)。
 *
 * 键源缺陷(主会话现读实证,dev 库 25 行 / 23 枚去重键):`minimax:cn` 一名占 3 行 3 枚 uid,
 * 而这 3 行的 `extra_metadata.recordKey` sha256 前 8 位同为 `95f3a1fe`,且等于本机
 * `~/.minimax/auth/prod/cn/mcode-public/auth.json` **当下**那条记录键(整键 sha 同为 `95f3a1fe`)
 * ⇒ 同一账号、同一记录键、三枚不同 uid,唯一变量就是票 ⇒ 旧口径把 token 混进 seed,
 * 换一次票就换一枚键,「同 provider+uid 覆盖」永远命中不到旧行,每重导出一次多留一行孤儿。
 * 现收口:键 = `minimax:record:<recordKey>` 的哈希,token 只进凭据列。
 * `recordKey` 是 mcode 客户端 `auth.json.records` 的映射键(账号级),`scripts/tests/local-login.test.mjs`
 * ⑤ 族用例已钉"按 recordKey 打补丁、其它记录不得被动" ⇒ 记录键与账号一一对应、不随票旋转。
 * 退化档:载荷没有 recordKey 时仍按 token 哈希(不硬造伪稳定键;该平台需补采集列已在册)。
 */
function mapMinimaxImport(acc: ImportAccountInput): {
  token: string
  refreshToken: string | null
  uid: string
  name: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
} | null {
  const a = acc as Record<string, unknown>
  const { hits } = resolveRelayCredentialSlots(a, 'minimax')
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const expMs = typeof a['expiresAtMs'] === 'number' ? (a['expiresAtMs'] as number) : null
  const region = cstr(a['region']) || null
  return {
    token,
    refreshToken: cstr(a['refreshToken']) || null,
    // Y-24:键源 = 账号级 recordKey,token 不进键(缺材料才回落 token 哈希)
    uid: (() => {
      const rk = stableKeyMaterial(a['recordKey'])
      return rk ? autoUid(`minimax:record:${rk}`) : autoUid(`minimax:${token}`)
    })(),
    name: `minimax${region ? `:${region}` : ''}`,
    expiresAt: expMs !== null && Number.isFinite(expMs) ? new Date(expMs) : null,
    secrets: {
      clientId: cstr(a['clientId']) || null,
      audience: cstr(a['audience']) || null,
      scopes: Array.isArray(a['scopes']) ? a['scopes'] : null,
      tokenType: cstr(a['tokenType']) || null,
      loginEpoch: cstr(a['loginEpoch']) || null,
      region,
      recordKey: cstr(a['recordKey']) || null,
      sourcePath: cstr(a['sourcePath']) || null,
      fingerprint: cstr(a['fingerprint']) || null,
    },
  }
}

/**
 * ZCode 账号级稳定 uid 取值阶梯(2026-11-12 收 Y-24 剩的一格,Q-4/Y-38①)。
 *
 * 立因:所选票本身可能不是 JWT(api key 档)。旧口径此时**直接落 token 哈希**
 * ⇒ 同一个人"zcode:cn(customer_id 档)"与"zcode:global(api key 档)"各占一行,
 * 保活台账/签到身份键跟着裂成两枚(生产实证 2026-11-11)。而 zcodejwttoken 与
 * oauth:bigmodel:user_info 和所选票取自**同一份 credentials.json、同一账号**,
 * 它们是账号级材料,不是"另一枚号"。
 *
 * 阶梯:① 所选票 claims(customer_id → user_id);② `zcodejwttoken` claims 同序;
 * ③ `oauth:bigmodel:user_info` 的 id → user_id → customer_id(值可为 JSON 串或已解析对象,
 * 两种形态都是本机现读实见;坏 JSON ⇒ 该档判不出,跳过继续走阶梯,绝不半途冒充判定);
 * ④ 三类材料皆缺才回落 autoUid(token)(保持旧行为,不猜号)。
 * ②③ 与所选票同属一份 credentials.json 的同一账号(反向对照:材料全缺的两枚 api key
 * 仍得两枚不同键 ⇒ 阶梯不会把不同账号误合,见 relay-pool-uid-keysource-rotation ②)。
 */
function zcodeStableUid(a: Record<string, unknown>, token: string): string {
  const fromSelected = stableClaimUid(parseJwtClaims(token), ['customer_id', 'user_id'])
  if (fromSelected) return fromSelected
  const fromPlanJwt = stableClaimUid(parseJwtClaims(cstr(a['zcodejwttoken'])), [
    'customer_id',
    'user_id',
  ])
  if (fromPlanJwt) return fromPlanJwt
  const userInfoRaw = a['oauth:bigmodel:user_info']
  // 材料两种真实形态:JSON 串(提取器直通)与已解析对象(其它导入通道)⇒ 都吃,判不出就跳过
  let userInfo: Record<string, unknown> | null = null
  if (userInfoRaw && typeof userInfoRaw === 'object' && !Array.isArray(userInfoRaw)) {
    userInfo = userInfoRaw as Record<string, unknown>
  } else if (typeof userInfoRaw === 'string' && userInfoRaw.trim()) {
    try {
      const parsed = JSON.parse(userInfoRaw) as unknown
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        userInfo = parsed as Record<string, unknown>
      }
    } catch {
      /* 非 JSON ⇒ 这一档判不出,继续回落,不猜 */
    }
  }
  if (userInfo) {
    const fromInfo = stableClaimUid(userInfo, ['id', 'user_id', 'customer_id'])
    if (fromInfo) return fromInfo
  }
  return autoUid(token)
}

/**
 * ZCode:credentials.json 扁平图直通,token 主选 oauth:bigmodel:access_token。
 *
 * 2026-11-06 Y-24 收稳定身份键:本机实提那枚票解出的 JWT 声明里带
 * `customer_id / user_id / username`(账号级),而 `oauth:bigmodel:user_info.id` 与
 * `customer_id` **同指纹**(同为 `c20d04f8`,两份互独立材料互相印证)⇒ 该 id 不是票派生量,
 * 换票不改。故 uid 走 `zcodeStableUid` 四档阶梯(2026-11-12 起:api key 档不再落 token 哈希)。
 */
function mapZcodeImport(acc: ImportAccountInput): {
  token: string
  refreshToken: string | null
  uid: string
  name: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
} | null {
  const a = acc as Record<string, unknown>
  const RESERVED = new Set(['region', 'regions', 'sourceRoot', 'sourcePath', 'fingerprint'])
  const { hits } = resolveRelayCredentialSlots(a, 'zcode')
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const rawMap: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(a)) {
    if (!RESERVED.has(k)) rawMap[k] = v
  }
  const region = cstr(a['region']) || null
  return {
    token,
    refreshToken: null,
    // Y-24 + 2026-11-12 四档阶梯:api key 档(选中票非 JWT)也取账号级材料,不再落 token 哈希
    uid: zcodeStableUid(a, token),
    name: `zcode${region ? `:${region}` : ''}`,
    expiresAt: null,
    secrets: {
      credentialMap: rawMap,
      region,
      regions: Array.isArray(a['regions']) ? a['regions'] : null,
      sourcePath: cstr(a['sourcePath']) || null,
    },
  }
}

/** Loomy/豆包共用:会话条目 {source,key,host,value} → token=value */
function mapSessionEntryImport(
  providerCode: 'loomy' | 'doubao',
  providerLabel: string,
  acc: ImportAccountInput,
): {
  token: string
  refreshToken: string | null
  uid: string
  name: string | null
  expiresAt: Date | null
  secrets: Record<string, unknown>
} | null {
  const a = acc as Record<string, unknown>
  const { hits } = resolveRelayCredentialSlots(a, providerCode)
  const token = hits[0]?.value ?? ''
  if (!token) return null
  const key = cstr(a['key'])
  const source = cstr(a['source']) || providerCode
  /**
   * Y-24 收口(2026-11-06):这一支原本是 `autoUid(source:key:token)` —— 对豆包而言 token 就是
   * `sessionid` 一类的**会话票**,重登即轮换 ⇒ 换一次票换一枚键,「同 provider+uid 覆盖」命中不到
   * 旧行,每重导出一次多留一行孤儿(dev 库那 12 行的原始成因正是它)。
   * 改取账号级稳定标识:字节系 `uid_tt` / `uid_tt_ss` 承载用户 id(本机实提的会话族 12 票里就有,
   * 且席 A 一手量到"uid_tt 族值指纹登录期内不变")。载荷里没有这两枚 ⇒ 保持旧口径,
   * **不硬造伪稳定键**(退化档有锁,见 tests T9 ⑤)。
   */
  const cookieList = Array.isArray(a['cookies'])
    ? (a['cookies'] as Array<Record<string, unknown>>)
    : []
  const accountUid = (() => {
    for (const n of ['uid_tt', 'uid_tt_ss']) {
      const hit = cookieList.find((c) => stableKeyMaterial(c['name']) === n)
      const v = hit ? stableKeyMaterial(hit['value']) : ''
      if (v) return v
    }
    return ''
  })()
  // 豆包 uid_tt 会随客户端会话轮换(2026-12-28/2027-01-01 实测),跨环境导出再导入
  // 若还按当前 cookies 的 uid_tt 重算会把同一账号判成新 uid,导出校验直接失败 ⇒
  // 本地新会话永远同步不到生产、还会被生产旧行反向覆盖。导出载荷显式带出原行 uid
  // (独立字段 relayPoolUid,避免与生产者自带的会话级 uid 混淆,保留 uid_tt 消毒口径),
  // 导入时优先沿用这个稳定身份(auto:32hex 形状闸门,其它值一律仍走 cookies 推导)。
  const explicitUid = providerCode === 'doubao' ? cstr(a['relayPoolUid']).trim() : ''
  const stableExplicitUid = /^auto:[0-9a-f]{32}$/i.test(explicitUid) ? explicitUid : ''
  return {
    token,
    refreshToken: null,
    uid: stableExplicitUid || (accountUid ? autoUid(`${source}:uid:${accountUid}`) : autoUid(`${source}:${key}:${token}`)),
    name: key ? `${providerLabel}:${key}` : providerLabel,
    expiresAt: null,
    secrets: {
      entrySource: cstr(a['source']) || null,
      entryKey: key || null,
      host: cstr(a['host']) || null,
    },
  }
}

const mapLoomyImport = (acc: ImportAccountInput) => mapSessionEntryImport('loomy', 'loomy', acc)
const mapDoubaoImport = (acc: ImportAccountInput) => mapSessionEntryImport('doubao', 'doubao', acc)

/** GrokBot:凭证全为密封串 ⇒ 映射恒 null,导入在分派处按点名原因失败(不猜不解封) */
function mapGrokbotImport(_acc: ImportAccountInput): null {
  return null
}

/**
 * 平台导入映射的唯一分派(2026-11-06 抽出)。
 *
 * 内容 = 原 `importAccounts` 内联三元链的**逐字搬迁**(各映射函数语义一字未改),抽出只为
 * 让"落库口径的 uid"有一个可复用的入口:预检面(relay-account-import CLI / Web 预检)此前
 * 自己按 `extractUid(token)` 算 uid,而落库按本函数的 `mapped.uid` 算 ⇒ 同一份输入两个键,
 * 预检报的 uid 永远指不到将要被覆盖的那一行。收口 = 调用侧复用本函数 + `uidFromImportPayload`
 * (见 `resolveImportAccountUid`),**不动四个 `auto:` 生成点**、不改任何身份键的取值。
 */
function mapImportedAccount(providerCode: RelayProviderCode, acc: ImportAccountInput) {
  return providerCode === 'codearts'
    ? mapCodeartsImport(acc)
    : providerCode === 'qoder'
      ? mapQoderImport(acc)
      : providerCode === 'qwenwork'
        ? mapQwenworkImport(acc)
      : providerCode === 'codex'
        ? mapCodexImport(acc)
        : providerCode === 'opencode'
          ? mapOpencodeImport(acc)
          : providerCode === 'minimax'
            ? mapMinimaxImport(acc)
            : providerCode === 'zcode'
              ? mapZcodeImport(acc)
              : providerCode === 'loomy'
                ? mapLoomyImport(acc)
                : providerCode === 'doubao'
                  ? mapDoubaoImport(acc)
                  : providerCode === 'grokbot'
                    ? mapGrokbotImport(acc)
                    : null
}

/**
 * 落库口径 uid 的唯一推导(与 `importAccounts` 循环内那一行同源,§0.6 不许有第二份)。
 * 优先级:平台映射 uid > 载荷显式 uid(归一化后)> `extractUid(token)` 兜底。
 */
function uidFromImportPayload(
  mapped: { uid: string } | null,
  fallbackAccountUid: unknown,
  token: string,
): string {
  return normalizeCredentialValue(mapped ? mapped.uid : fallbackAccountUid) ?? extractUid(token)
}

/**
 * 「这条载荷真导入后会落在哪个 uid 上」的只读出口(2026-11-06 立,预检↔落库键源收口)。
 *
 * 与 `importAccounts` 的取值路径逐步对齐:同一次 `normalizeForeignAccountShape` → 同一个
 * 形状闸门 → 同一个映射分派(`mapImportedAccount`)→ 同一句 uid 推导(`uidFromImportPayload`)。
 * 因此本函数返回的 uid **就是**入库行的 `(provider_code, uid)` 去重键,预检报出的键可以直接
 * 用于查/删/重导入命中同一行。
 *
 * 返回 null 的三种情形(与落库侧的"这条根本不会写行"一一对应,§0.3 不猜):
 * - 形状闸门不通过(平台认不出 / 无明文凭据);
 * - 归一化后 token 为空;
 * - 入参不是对象形状。
 * 本函数零 IO、零写库:只算键,不碰数据。
 */
export function resolveImportAccountUid(
  providerCode: RelayProviderCode,
  account: ImportAccountInput,
): string | null {
  if (account === null || typeof account !== 'object' || Array.isArray(account)) return null
  const acc = normalizeForeignAccountShape(account) as ImportAccountInput
  if (!recognizeImportShape(providerCode, acc).importable) return null
  const mapped = mapImportedAccount(providerCode, acc)
  const token = normalizeCredentialValue(mapped ? mapped.token : acc.token) ?? ''
  // CodeArts 永久密钥形态(2026-11-10):票槽缺位 ⇒ token 为空,uid 取 account.id/user_id,
  // 不依赖 token ⇒ 空票也推得出落库口径键(闸门已过 = AK+SK 两槽非空命中)
  if (!token && !(providerCode === 'codearts' && mapped)) return null
  return uidFromImportPayload(mapped, acc.uid, token)
}

/** 预检逐行 uid 探针(零 IO;`duplicateOf` 口径与 importAccounts 的 seenInBatch 一致) */
export interface ImportUidProbe {
  index: number
  /** 落库口径 uid;null = 这条根本不会写行(形状闸门不过 / 归一化后无明文 token) */
  uid: string | null
  /** 批内已有同 uid 首条时点名其下标(= 落库时会以「批次内重复 uid(以首条为准)」跳过) */
  duplicateOf: number | null
}

/**
 * 一批载荷的落库口径 uid 探针(2026-11-06 立;预检面的唯一出口)。
 * 逐行只算键、不查库、不写库 ⇒ 预检可以零副作用地报出"真导入后落在哪一行"。
 */
export function resolveImportAccountUidProbe(
  providerCode: RelayProviderCode,
  accounts: readonly ImportAccountInput[],
): ImportUidProbe[] {
  const firstIndexByUid = new Map<string, number>()
  const probes: ImportUidProbe[] = []
  for (let index = 0; index < accounts.length; index++) {
    const account = accounts[index]
    const uid =
      account !== null && typeof account === 'object' && !Array.isArray(account)
        ? resolveImportAccountUid(providerCode, account)
        : null
    let duplicateOf: number | null = null
    if (uid === null) {
      // 取不到键 = 未判定,不冒充"不重复"
    } else if (firstIndexByUid.has(uid)) {
      duplicateOf = firstIndexByUid.get(uid) ?? null
    } else {
      firstIndexByUid.set(uid, index)
    }
    probes.push({ index, uid, duplicateOf })
  }
  return probes
}

// =============================================================================
// 设备指纹碰撞报告(O72@2026-10-28;判据纯函数,测试经 __test__ 直用生产实现)
// =============================================================================

interface DeviceRowRef {
  uid: string
  deviceId: string | null
}

/**
 * 按 (deviceId) 分组点名碰撞:同一 deviceId 下出现 ≥2 个不同 uid 即碰撞。
 * - deviceId 为空/纯空白 ⇒ 不参与(无设备材料的行不构成同设备证据);
 * - uid 天然按行去重((providerCode, uid) 是本表去重键,批内+池面两路行集合并后
 *   同一 uid 出现多次只算一枚);
 * - 输出按 deviceId、uids 双升序,报告形态确定可测。
 */
function computeDeviceCollisions(
  rows: ReadonlyArray<DeviceRowRef>,
): Array<{ deviceId: string; uids: string[] }> {
  const byDevice = new Map<string, Set<string>>()
  for (const r of rows) {
    const d = typeof r.deviceId === 'string' ? r.deviceId.trim() : ''
    if (!d) continue
    let set = byDevice.get(d)
    if (!set) {
      set = new Set<string>()
      byDevice.set(d, set)
    }
    set.add(r.uid)
  }
  const out: Array<{ deviceId: string; uids: string[] }> = []
  for (const [deviceId, uidSet] of byDevice) {
    if (uidSet.size > 1) out.push({ deviceId, uids: [...uidSet].sort() })
  }
  return out.sort((a, b) => (a.deviceId < b.deviceId ? -1 : a.deviceId > b.deviceId ? 1 : 0))
}

/**
 * 落库后该号具备的三类续期材料(布尔,由 importAccounts 按各自单一真相源算好后传入)。
 * - hasRefreshToken:本批 refreshToken,或覆盖时保留的库内旧票(hasUsableRefresh);
 * - hasCookies:本批 cookies 非空(WorkBuddy 等靠 cookie 换登录态);
 * - hasSecrets:本批或既有的 secrets 图非空(设备 PEM / 永久 AK/SK / 会话模板 / 平台扩展凭据)。
 */
interface ImportCredentialRenewalShape {
  hasRefreshToken: boolean
  hasCookies: boolean
  hasSecrets: boolean
}

/**
 * 「明显无法续期的裸残票」判据(凭据形态准入闸门,2026-11-15 立)。
 *
 * 只看凭据形态:三类续期材料**全无**才判 true。有 refreshToken / 有 cookies / 有 secrets
 * 任一即放行 —— 登录态类凭据靠 rt 或 cookie 续期,永久/设备类凭据落在 secrets,本应至少
 * 具备其一;三者全空 = 裸 token 残票,放进永久保活档只会每 6h 空撞上游鉴权、连败 3 次
 * 被摘除、每 24h 报一封「号池保活摘除」(生产实证:workbuddy 两枚既无 refresh_token_enc
 * 也无 cookies_enc 的裸 token)。
 *
 * 刻意不接上游错误码、不接 providerCode:错误码判据由另一路集中实现(避免单一真相源分裂),
 * 平台差异已由调用点的形态归一化吸收(有映射的平台恒带 secrets 图 ⇒ 自然放行,判据天然窄)。
 * 返回 true = 拒绝登记 keepAliveForever(号仍照常入库,只不进保活档)。
 */
function isNonRenewableResidualTicket(shape: ImportCredentialRenewalShape): boolean {
  return !shape.hasRefreshToken && !shape.hasCookies && !shape.hasSecrets
}

/**
 * 跨环境同步导入时，判断本次带进来的凭据是否确实比库内更新。
 * 只有「换了另一张票，且到期时间明确更晚」才允许清掉库内巡检/拒收运行台账；
 * 同票重导、旧票回灌（到期更早/相等或无法比较）一律保留，避免死票被同步复活。
 */
export function importCredentialIsNewer(shape: {
  incomingToken: string | null | undefined
  existingToken: string | null | undefined
  incomingExpiresAt: Date | null | undefined
  existingExpiresAt: Date | null | undefined
}): boolean {
  const incoming = String(shape.incomingToken ?? '').trim()
  const existing = String(shape.existingToken ?? '').trim()
  if (!incoming || !existing || incoming === existing) return false
  const incomingAt = shape.incomingExpiresAt
  const existingAt = shape.existingExpiresAt
  if (!(incomingAt instanceof Date) || Number.isNaN(incomingAt.getTime())) return false
  if (!(existingAt instanceof Date) || Number.isNaN(existingAt.getTime())) return false
  return incomingAt.getTime() > existingAt.getTime()
}

export const __test__ = {
  computeDeviceCollisions,
  mapQoderImport,
  isNonRenewableResidualTicket,
  importCredentialIsNewer,
}

/**
 * 导入时决定 access token 到期时刻(单一判据,导入与单测共用)。
 *
 * 旧口径三者取最早,但刷新路径写库按上游 expires_in 计算,通常比 JWT exp(秒级截断)
 * 晚 1~2 秒 ⇒ 导出再导入时会把到期列截回 JWT exp,跨环境对账每轮都判"凭证不同"空拉
 * (WorkBuddy 两枚实测每 2 分钟重复拉取)。现口径:
 *   · 显式到期早于/等于 JWT exp(含上游 401 后已收敛到失败时刻的快照)⇒ 采信显式值;
 *   · 显式到期仅晚于 JWT exp 5 秒以内(时钟余量)⇒ 保留显式值,往返不再漂移;
 *   · 显式到期明显晚于 JWT exp(过期快照冒充长效)⇒ 丢弃显式值,只认映射值与 JWT exp 中更早的。
 */
export function resolveImportedTokenExpiresAt(input: {
  mappedExpiry: Date | null
  jwtExpiry: Date | null
  explicitExpiry: Date | null
}): Date | null {
  const valid = (d: Date | null): d is Date => d instanceof Date && !Number.isNaN(d.getTime())
  const mapped = valid(input.mappedExpiry) ? input.mappedExpiry : null
  const jwt = valid(input.jwtExpiry) ? input.jwtExpiry : null
  const explicit = valid(input.explicitExpiry) ? input.explicitExpiry : null
  const EXPLICIT_EXPIRY_CLOCK_SLACK_MS = 5_000
  let candidates: Date[]
  if (
    explicit &&
    (!jwt ||
      explicit.getTime() <= jwt.getTime() ||
      explicit.getTime() - jwt.getTime() <= EXPLICIT_EXPIRY_CLOCK_SLACK_MS)
  ) {
    candidates = [mapped, explicit].filter(valid)
  } else {
    candidates = [mapped, jwt].filter(valid)
  }
  return candidates.length > 0
    ? new Date(Math.min(...candidates.map((d) => d.getTime())))
    : null
}

// =============================================================================
// 批量导入
// =============================================================================

/**
 * 批量导入账号(幂等:同一归属内 (providerCode, uid) 再导入 = 覆盖凭证 + 重置健康状态)。
 * ownerUserId 缺省/null = 运营池(存量行为零变化);非 null = 该平台用户的个人号池。
 * 逐条独立 try/catch,一条坏不影响整批。
 *
 * options.preserveMissingRefresh(2026-10-27 立):覆盖时若本批没带 refreshToken,保留
 * 库内既有密文而不是写 NULL —— 给"网页一键重登"用(重登只换得到 access,老语义会
 * 把能自续的号抹成待重登死号)。缺省 false = 存量导入语义不变。
 */
export async function importAccounts(
  providerCode: RelayProviderCode,
  accounts: ImportAccountInput[],
  ownerUserId: string | null = null,
  options: ImportAccountsOptions = {},
): Promise<ImportBatchResult> {
  const result: ImportBatchResult = {
    providerCode,
    total: accounts.length,
    imported: 0,
    updated: 0,
    skipped: 0,
    failed: 0,
    items: [],
  }
  const seenInBatch = new Set<string>()
  // O64:签到推送载荷收集(明文凭证仅本进程内传递,循环结束后一次性推送)
  const checkinPush: PoolSyncAccount[] = []
  let checkinUnsupportedCount = 0
  // O72:本批落库行的设备材料收集(uid 是 (providerCode,uid) 去重键,可直接当行标识)
  const writtenDeviceRows: Array<{ uid: string; deviceId: string | null }> = []

  /**
   * 结果项装配的唯一出口:命名归因三键恒与该行的 naming 判定同源带出,
   * 免得七处 push 各抄一遍、抄漏一处就把"退化了"报成"没退化"。
   */
  const pushItem = (
    naming: RelayAccountNameDecision,
    item: Omit<ImportItemResult, 'nameSource' | 'nameFallback' | 'nameFallbackReason'>,
  ): void => {
    result.items.push({
      ...item,
      nameSource: naming.source,
      nameFallback: naming.fallback,
      nameFallbackReason: naming.fallbackReason,
    })
  }

  for (let i = 0; i < accounts.length; i++) {
    // 外来格式自适应(判据单源 relay-account-format,与 validateAccountExport 同一函数):
    // workbuddy-switch 等第三方导出(access_token/expires_at 等)在这里归一成规范形状;
    // 我方原生形状(token 在场)原样通过。
    const acc = normalizeForeignAccountShape(accounts[i] ?? {}) as ImportAccountInput
    // 统一名 = 官方绑定手机号(O66)。判定单源 resolveRelayAccountName(与 CLI 预检
    // validateAccountExport 同一函数,改前两侧是两份各写各的链)。这里先按「载荷 + 无票内
    // 候选」定一次名(形状闸门/凭据闸门失败时也要报得出名字与退化归因),取到 token 之后再
    // 带票内手机号候选与平台映射名复算一次。
    let naming = resolveRelayAccountName({ providerCode, payload: acc, index: i })
    let displayName = naming.name
    try {
      // 形状闸门(单源判据 relay-account-format.recognizeImportShape):只有本仓认得的
      // 平台形状才放行;认不出就整条拒掉并点名缺哪个键 —— 绝不静默丢弃,也绝不把
      // 认不出的东西塞成"无效账号"进库(Web 路由闸门 / CLI 预检共用同一判据)。
      const shape = recognizeImportShape(providerCode, acc)
      if (!shape.importable) {
        result.failed++
        pushItem(naming, {
          index: i,
          name: displayName,
          uid: null,
          status: 'failed',
          reason: shape.reason ?? `${providerCode} 导入缺少 token`,
        })
        continue
      }
      // 非 JWT 平台映射分支:CodeArts(2026-10-22)STS 凭据包 / Qoder(2026-10-23)
      // opaque token 会话 / 2026-10-27 扩容八平台(codex/opencode/minimax/zcode/
      // loomy/doubao/grokbot)。各格式的 uid/expiresAt 都在映射层显式解析,
      // 不透传则退化为哈希 uid + 无过期时刻。
      // 2026-11-06 分派链抽出到 mapImportedAccount(逐字搬迁,语义不变):预检面经
      // resolveImportAccountUid 复用同一枚,杜绝"预检 uid ≠ 入库 uid"两套键源。
      const mapped = mapImportedAccount(providerCode, acc)
      // Trae 设备材料独立成档:只写 secretsEnc,不接管 token/refreshToken/uid 的取值路径
      const traeSecrets = providerCode === 'trae' ? mapTraeImport(acc) : null
      // 入口归一化:从 JSON 整段复制的粘贴值会带包裹引号,上游按前缀校验 ⇒ 一个多余字符
      // 就令号池自刷新与每日签到同时失败(dev 实测 `"drt-…` 那枚,详见 normalizeCredentialValue 头注)
      const token = normalizeCredentialValue(mapped ? mapped.token : acc.token) ?? ''
      // ── 统一名复算(手机号优先,O66)──
      // 三份输入齐了才能定名:载荷(phone 键位表 + 载荷名)、平台映射名(mapped.name)、
      // 票内手机号候选(JWT preferred_username:WorkBuddy 的官方绑定手机号全号住在这里,
      // 不在载荷字段上)。形态判据一律交还单源 resolveRelayAccountName,本处不再各判一遍
      // (§0.6;改前这里只有 qoder 走 phone、workbuddy 走票内声明,其余 9 个平台从未看过 phone)。
      const prefClaim = token ? parseJwtClaims(token)?.['preferred_username'] : undefined
      naming = resolveRelayAccountName({
        providerCode,
        payload: acc,
        index: i,
        platformName: mapped?.name ?? null,
        extraPhoneCandidates: [typeof prefClaim === 'string' ? prefClaim : null],
      })
      displayName = naming.name
      // 2026-11-17:上游只给掩码时(豆包四端实测),用签到表/号池里的已知全号做前3后2
      // 唯一归位;命中则用全号重算统一名(命名仍只走 resolveRelayAccountName 单源)。
      if (detectPhoneMask(displayName)) {
        const knownFullPhone = await resolveUniqueFullPhoneForMask(displayName)
        if (knownFullPhone) {
          naming = resolveRelayAccountName({
            providerCode,
            payload: acc,
            index: i,
            platformName: mapped?.name ?? null,
            extraPhoneCandidates: [
              typeof prefClaim === 'string' ? prefClaim : null,
              knownFullPhone,
            ],
          })
          displayName = naming.name
        }
      }
      // CodeArts 永久密钥形态(2026-11-10):闸门已过(AK+SK 非空)而票为空 = 合法空 token 行,
      // 落 tokenEnc=encryptField('') 与库里现状同形;其余平台空凭据仍照常拒收。
      const permanentCodearts = providerCode === 'codearts' && mapped !== null && token === ''
      if (!token && !permanentCodearts) {
        result.failed++
        pushItem(naming, {
          index: i,
          name: displayName,
          uid: null,
          status: 'failed',
          reason: `${providerCode} 的凭据归一后为空(剥掉包裹引号/空白后没有内容)`,
        })
        continue
      }
      const refreshToken = normalizeCredentialValue(mapped ? mapped.refreshToken : acc.refreshToken)
      // uid 取值单源 uidFromImportPayload(2026-11-06 抽出;预检面 resolveImportAccountUid
      // 走同一句 ⇒ "预检报的键"与"入库落地的键"从此是同一枚)
      const uid = uidFromImportPayload(mapped, acc.uid, token)
      const shapeIssue = credentialShapeIssue(providerCode, { refreshToken })
      if (shapeIssue) {
        result.failed++
        pushItem(naming, {
          index: i,
          name: displayName,
          uid,
          status: 'failed',
          reason: shapeIssue,
        })
        continue
      }
      if (seenInBatch.has(uid)) {
        result.skipped++
        pushItem(naming, {
          index: i,
          name: displayName,
          uid,
          status: 'skipped',
          reason: '批次内重复 uid(以首条为准)',
        })
        continue
      }
      seenInBatch.add(uid)

      // 到期时刻:平台映射 / JWT exp / 显式 expiresAt 三者取最早(保守,绝不虚报有效期)。
      // 显式 expiresAt 常来自跨环境同步快照的 core.tokenExpiresAt(上游 401 拒收后已收敛到失败时刻),
      // 若无条件让 JWT exp 胜出,快照来回导入会把已收敛的到期列复活回未来时刻 ⇒ 账永不收敛、2 分钟互推。
      // 但刷新路径按上游 expires_in 落库的到期值会比 JWT exp(秒级截断)晚 1~2 秒,
      // 往返导入时必须原样保留这段时钟余量,否则每轮都会把它截成 JWT exp 判成新凭证(WorkBuddy 实测空拉)。
      const tokenExpiresAt = resolveImportedTokenExpiresAt({
        mappedExpiry: mapped ? mapped.expiresAt : null,
        jwtExpiry: extractTokenExpiry(token),
        explicitExpiry: (() => {
          // 兼容旧导出器(尚未把 expiresAt 带进顶层):跨环境同步快照的
          // __sync.core.tokenExpiresAt 就是原库到期列,优先级同显式 expiresAt。
          const explicit = parseFlexibleExpiry(acc.expiresAt)
          if (explicit) return explicit
          const sync = (acc as Record<string, unknown>)['__sync']
          const core =
            sync && typeof sync === 'object'
              ? (sync as Record<string, unknown>)['core']
              : null
          return parseFlexibleExpiry(
            core && typeof core === 'object'
              ? (core as Record<string, unknown>)['tokenExpiresAt']
              : null,
          )
        })(),
      })
      const now = new Date()
      const expired = tokenExpiresAt !== null && tokenExpiresAt <= now

      // 既有行先查出来:覆盖语义(保不保留旧 refreshToken)与"过期是否摘除"都依赖它
      const existing = await db
        .select({
          id: aiRelayAccountPool.id,
          name: aiRelayAccountPool.name,
          hasRefreshToken: sql<boolean>`${aiRelayAccountPool.refreshTokenEnc} is not null`,
          secretsEnc: aiRelayAccountPool.secretsEnc,
          refreshExpiresAt: aiRelayAccountPool.refreshExpiresAt,
          extraMetadata: aiRelayAccountPool.extraMetadata,
          tokenEnc: aiRelayAccountPool.tokenEnc,
          tokenExpiresAt: aiRelayAccountPool.tokenExpiresAt,
        })
        .from(aiRelayAccountPool)
        .where(
          and(
            ownerUserId === null
              ? isNull(aiRelayAccountPool.ownerUserId)
              : eq(aiRelayAccountPool.ownerUserId, ownerUserId),
            eq(aiRelayAccountPool.providerCode, providerCode),
            eq(aiRelayAccountPool.uid, uid),
          ),
        )
        .limit(1)
      // 跨池重复闸门(2026-11-14 立):同一上游账号只允许存在一条续期链。
      // 轮换式 refreshToken(trae/codearts 等)被两条行各自续期时会互相消费 —— 后刷的一行必然
      // 401 并被摘除,随后每 24h 报一次「号池保活摘除」。事故实证:2026-11-12 22:19 一次不带
      // --owner 的批量导入,为 6 个已在个人池的账号各造了一份运营池副本(1 枚 trae 因此假死、
      // 5 枚 qoder 双份计额度)。此处只拦不建:凭证绝不跨归属覆盖(运维拍脑袋的一次重导
      // 就可能把活行的轮换票写成别处的旧票)。
      if (existing.length === 0) {
        const [crossPool] = await db
          .select({
            id: aiRelayAccountPool.id,
            sharedToOps: aiRelayAccountPool.sharedToOps,
            healthStatus: aiRelayAccountPool.healthStatus,
          })
          .from(aiRelayAccountPool)
          .where(
            and(
              eq(aiRelayAccountPool.providerCode, providerCode),
              eq(aiRelayAccountPool.uid, uid),
              ownerUserId === null
                ? isNotNull(aiRelayAccountPool.ownerUserId)
                : isNull(aiRelayAccountPool.ownerUserId),
            ),
          )
          .limit(1)
        if (crossPool) {
          // 落运营池的真实意图 = 让该号对所有人可用;同一账号已有个人池行时,正确动作是把
          // 那一行标成共享(共享标记本身参与运营池选路,见 relay-account-forwarder),不再建副本。
          if (ownerUserId === null && !crossPool.sharedToOps) {
            const changed = { sharedToOps: true }
            await db
              .update(aiRelayAccountPool)
              .set({ ...changed, updatedAt: new Date() })
              .where(eq(aiRelayAccountPool.id, crossPool.id))
          }
          result.skipped++
          pushItem(naming, {
            index: i,
            name: displayName,
            uid,
            status: 'skipped',
            reason:
              ownerUserId === null
                ? `该账号已在个人池存在(${crossPool.id.slice(0, 8)},${crossPool.healthStatus}),已置为共享到运营池;同一上游账号只保留一条续期链,再建副本会让轮换式 refreshToken 互相消费。要更新凭证请带 --owner 落到原归属`
                : `该账号已在运营池存在(${crossPool.id.slice(0, 8)},${crossPool.healthStatus});同一上游账号只保留一条续期链,再建副本会让轮换式 refreshToken 互相消费`,
          })
          continue
        }
      }
      // 全号持久读位(2026-12-31 根治):既有行里的全号(metadata.phone 或历史全号名)
      // 重导/同步时绝不能被本次的脱敏号/#序号覆盖 —— 脱敏号与既有全号前后位吻合时,
      // 直接用既有全号重算统一名,让「客户端只下发 189******62」的同步继续保留
      // 18966279062,并把全号继续写入 metadata.phone。
      const existingFullPhone = existing[0]
        ? durableFullPhoneOf({
            name: existing[0].name,
            extraMetadata: existing[0].extraMetadata,
          })
        : null
      const incomingNameMask = detectPhoneMask(displayName)
      if (
        existingFullPhone &&
        !isFullPhone(displayName) &&
        (incomingNameMask === null || phoneMatchesMask(existingFullPhone, incomingNameMask))
      ) {
        naming = resolveRelayAccountName({
          providerCode,
          payload: acc,
          index: i,
          platformName: mapped?.name ?? null,
          extraPhoneCandidates: [
            typeof prefClaim === 'string' ? prefClaim : null,
            existingFullPhone,
          ],
        })
        displayName = naming.name
      }
      // 既有 secrets 解出(模板三键保留判据用;坏密文/密钥轮换 ⇒ 当作无既有 secrets,本次提供的照写)
      let existingSecrets: Record<string, unknown> | null = null
      if (existing[0]?.secretsEnc) {
        try {
          const parsed = JSON.parse(decryptField(existing[0].secretsEnc))
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            existingSecrets = parsed as Record<string, unknown>
          }
        } catch {
          /* 非法 secrets → 视为空 */
        }
      }
      // 一键重登只换 access:本批未带 refreshToken 时按开关保留旧票(判据单源在 format)
      const overwriteRefresh = resolveOverwriteRefresh({
        providerCode,
        incomingRefreshToken: refreshToken,
        existingHasRefreshToken: existing[0]?.hasRefreshToken === true,
        preserveMissingRefresh: options.preserveMissingRefresh === true,
      })

      // 过期且无续期凭证 → 入库但摘除(诚实标记,不冒充可用)。
      // 留住旧票的覆盖不算"无续期凭证",否则重登反而把能自续的号摘掉。
      const hasUsableRefresh = refreshToken !== null || overwriteRefresh.preserve
      const down = expired && !hasUsableRefresh
      const healthStatus = down ? 'down' : 'unknown'

      const cookies = Array.isArray(acc.cookies) ? acc.cookies : []
      // 账号级代理:明文只用于签到侧推送载荷,落库一律 encryptField 加密
      const proxyUrlPlain =
        typeof acc.proxyUrl === 'string' && acc.proxyUrl.trim() ? acc.proxyUrl.trim() : null
      const extra: Record<string, unknown> = {}
      const tenantId = providerCode === 'trae' ? extractTenantId(token) : null
      if (tenantId) extra.tenantId = tenantId
      if (providerCode === 'qoder') {
        // Qoder:Cosy 设备头族(导入时随账号带上,adapter 刷新/健康检查用)与
        // refreshToken 到期时刻(调度器判断"能否自救刷新"的参考)
        const q = mapped as QoderImportMapping | null
        if (q?.cosy) extra.cosy = q.cosy
        if (q?.refreshExpiresAt) extra.refreshTokenExpiresAt = q.refreshExpiresAt.toISOString()
      }
      if (cookies.length > 0) extra.cookieCount = cookies.length
      const cookieEarliest = earliestCookieExpiry(cookies)
      if (cookieEarliest !== null)
        extra.cookieEarliestExpiry = new Date(cookieEarliest).toISOString()
      if (expired) extra.importedExpired = true
      // 未知字段原样透传(兑现 RELAY_ACCOUNT_IMPORT_FORMAT.md §2 承诺;此前服务端
      // 并没有真做透传 ⇒ 外来格式的 payment_type/checkin_streak 等平台侧键会整枚丢失)。
      // canonical/别名集之外的键一律进 extraMetadata,单源判据见 foreignPassthroughMetadata。
      // NUL 消毒(2026-10-27 实弹:MiniMax recordKey 内嵌 leveldb 键分隔符 \u0000,
      // PG text/jsonb 拒收 NUL ⇒ 透传值里所有字符串统一剥除,不改语义只去非法字节)。
      Object.assign(extra, stripNulDeep(foreignPassthroughMetadata(acc)))
      // 导入即过期且无续期凭证 ⇒ 本次落库同时自动摘除:必须写明来源=auto,
      // 否则 isManuallyUnschedulable 会把无来源低失败行误判成人工止血,新票回写后永不解摘。
      if (down) {
        const prevMeta = existing[0]?.extraMetadata
        const prevSource =
          prevMeta && typeof prevMeta === 'object' && !Array.isArray(prevMeta)
            ? (prevMeta as Record<string, unknown>)[UNSCHEDULABLE_SOURCE_KEY]
            : null
        extra[UNSCHEDULABLE_SOURCE_KEY] = prevSource === 'manual' ? 'manual' : 'auto'
      }
      // MiniMax Open API Key(sk-api-/sk-cp-)不能走签到引擎(只认 mcode OAuth mmoat_);
      // 显式打上资格标记,推送/对账/重推三腿统一按此跳过,避免 401 判死后永久冷却。
      // 放在透传之后赋值,防止外来载荷伪造/覆盖资格标记。
      if (providerCode === 'minimax' && !isMinimaxOAuthToken(token)) {
        extra.checkinUnsupported = true
      }
      // 掩码待补全标记(2026-10-28 立):Trae 会话协议只下发脱敏号(前3后2),导入后
      // 统一名可能仍是掩码形态 ⇒ 落 extraMetadata.phoneMask 供管理面识别"待补全"、
      // complete-phone 归位校验与 match-phone 批量匹配。补全成功后该键被折成
      // {original, completedAt, via};以全号重导入则整键消失(待补全态自然解除)。
      const nameMask = detectPhoneMask(displayName)
      if (nameMask) extra.phoneMask = { ...nameMask, detectedAt: new Date().toISOString() }
      // 全号独立持久字段(2026-12-31):统一名将来可能被运营改成 #1/备注名,或同步只带
      // 脱敏号 —— 全号只要落过 extraMetadata.phone 就永不随 name 改写而丢,重登要号时
      // 一律从这里读,不再出现「只显示 189******62 却说没存全号」。
      if (isFullPhone(displayName)) extra.phone = displayName
      else if (existingFullPhone) extra.phone = existingFullPhone

      // 平台映射(目前仅 qoder)优先;其余平台认账号对象上的 refreshTokenExpiresAt
      // (Trae 提取器已写入,2026-10-24:此前只有 qoder 分支会落这一列 ⇒ trae 恒 NULL)
      const incomingRefreshExpiresAt =
        mapped && 'refreshExpiresAt' in mapped
          ? mapped.refreshExpiresAt
          : parseFlexibleExpiry(acc['refreshTokenExpiresAt'])

      // 本次导入的 secrets 图(口径与 gate 一致:mapped.secrets 优先,trae 设备材料独立成档)
      const incomingSecrets: Record<string, unknown> | null =
        mapped && 'secrets' in mapped
          ? (mapped.secrets as Record<string, unknown>)
          : traeSecrets
            ? traeSecrets.secrets
            : null
      // 永久保活默认登记(2026-11-10 机主口径「所有的都要永久保活」):导入即进
      // keepAliveForever 档,新号不会因为没人手点而躺在普通档等退避摘除;
      // 载荷显式给 false 仍尊重(不做单向下压)。
      // 凭据形态准入闸门(2026-11-15 立):仅在「载荷未显式表态」的默认登记窗口内,对
      // 「明显无法续期的裸残票」(无 refreshToken / 无 cookies / 无 secrets,而登录态类
      // 凭据本应至少具备其一)不登记永久保活 —— 这类号进保活档后每 6h 空撞上游鉴权、
      // 连败 3 次被摘除、每 24h 报一封「号池保活摘除」。判据只看凭据形态(不碰上游
      // 错误码,那一路判据另有其主);显式设置 keepAliveForever 的号、合法凭据、覆盖时
      // 保留旧票/既有 secrets 的号一律不拦,行为逐字节不变。
      if (extra['keepAliveForever'] === undefined) {
        const residual = isNonRenewableResidualTicket({
          // hasUsableRefresh 已含「覆盖时保留的库内旧票」,与「过期是否摘除」同源
          hasRefreshToken: hasUsableRefresh,
          hasCookies: cookies.length > 0,
          // 本批 secrets 图优先;覆盖时既有 secrets 列被保留(不写该列)也算「有」
          hasSecrets:
            (incomingSecrets !== null && Object.keys(incomingSecrets).length > 0) ||
            (existingSecrets !== null && Object.keys(existingSecrets).length > 0),
        })
        if (!residual) extra['keepAliveForever'] = true
      }
      // 模板三键保留(2026-10-28,HEAD mergeSecrets 对这三键语义的最小恢复):secretsEnc 同时装
      // 凭据图与会话模板三键(sessionTemplate/sealedPaths/edition —— worker cron 每 10 分钟经
      // relay-workbuddy-session-sync 回灌,「登录本机」relay-local-login 唯一消费面)。导入载荷
      // 通常只带凭证 ⇒ 整列覆盖会把三键抹掉。判据:以既有为底,仅当本批 secrets 图显式提供
      // 非空值才覆盖这三键;本批不带任何 secrets ⇒ 该列不动(等价 HEAD 的 undefined 语义)。
      let secretsEncOut: string | null | undefined
      if (incomingSecrets) {
        // 以既有为底(2026-10-29 修):原写法是"只以本批为底 + 回填三键",于是本批带模板时
        // 会把既有的设备材料二键整对抹掉 —— 换票链当场失去签名材料。既有为底 + 本批非空才
        // 覆盖,既保住"本批带什么就写什么",也保住"本批没带的材料不被清空"。
        const merged: Record<string, unknown> = { ...existingSecrets }
        for (const [k, v] of Object.entries(incomingSecrets)) {
          if (v === null || v === undefined) continue
          if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0) continue
          merged[k] = v
        }
        secretsEncOut = encryptField(JSON.stringify(merged))
      } else if (existingSecrets) {
        secretsEncOut = undefined
      } else {
        secretsEncOut = null
      }

      // 已经是生产 MiniMax 令牌代理托管的行，任何重导/跨环境同步都不得抹掉托管标记。
      if (providerCode === 'minimax' && existing[0]?.extraMetadata) {
        const prevExtra = existing[0].extraMetadata as Record<string, unknown>
        if (prevExtra['minimaxBrokerManaged'] === true) extra['minimaxBrokerManaged'] = true
      }

      const values = {
        ownerUserId,
        providerCode,
        uid,
        name: displayName.slice(0, 128),
        tokenEnc: encryptField(token),
        refreshTokenEnc: refreshToken ? encryptField(refreshToken) : null,
        cookiesEnc: cookies.length > 0 ? encryptField(JSON.stringify(cookies)) : null,
        secretsEnc: secretsEncOut,
        deviceId:
          typeof acc.deviceId === 'string' && acc.deviceId ? acc.deviceId.slice(0, 128) : null,
        machineId:
          typeof acc.machineId === 'string' && acc.machineId ? acc.machineId.slice(0, 128) : null,
        tokenExpiresAt,
        refreshExpiresAt: incomingRefreshExpiresAt,
        isEnabled: acc.enabled === false ? false : true,
        tempUnschedulable: down,
        healthStatus,
        lastErrorMessage: down ? '导入时 access token 已过期且无 refreshToken' : null,
        refreshFailureCount: 0,
        consecutiveFailures: 0,
        proxyUrl: encryptAccountProxyUrl(proxyUrlPlain),
        extraMetadata: extra,
        updatedAt: new Date(),
      }

      // O64:凭证写入即 cred_version 变化 —— insert 显式 1;覆盖走 SQL 原子自增
      // (+1 = 签到侧 pool_cred_version 防降级的 CAS 基准,杜绝并发覆盖版本撞车)。
      // returning 取新版本号,供签到推送载荷携带。
      const cosyPayload = extractCosy(extra)
      let writtenId: string
      let writtenCredVersion: number
      if (existing.length > 0 && existing[0]) {
        // preserve ⇒ 省略 refreshTokenEnc(该列保持原值)。refreshExpiresAt 与 name 同理:
        // 只有「本批确实带来新信息」才写 —— 网页重登只换得到 access,载荷带不到 refresh
        // 到期时刻,名字也只能回退成 uid;整列覆盖会把这些元数据抹成 NULL / uid
        // (2026-10-27 真机实证:2027-04-07 被写成 NULL、展示名退成 uid)。
        const {
          refreshTokenEnc: _keptRefreshTokenEnc,
          refreshExpiresAt: incomingExpiryColumn,
          name: incomingNameColumn,
          ...valuesWithoutRefresh
        } = values
        void _keptRefreshTokenEnc
        // 只有「本批确实带来权威名」才覆盖 name 列:全号手机(O66 统一名)或载荷自带名。
        // 掩码手机号不算权威名:它会把库里已有全号/人工备注抹成 189******62;退化成平台
        // 映射名/#序号 的批次同样不写(2026-10-27 真机实证展示名退成 uid)。
        const nameIsAuthoritative =
          (naming.source === 'phone' && isFullPhone(displayName)) ||
          naming.source === 'payload-name'
        const overwriteValues = overwriteRefresh.preserve
          ? {
              ...valuesWithoutRefresh,
              ...(incomingExpiryColumn === null ? {} : { refreshExpiresAt: incomingExpiryColumn }),
              ...(nameIsAuthoritative && displayName !== uid ? { name: incomingNameColumn } : {}),
            }
          : {
              ...values,
              // 本批未带刷新到期时间 = 没带来这条信息,绝不把库里已有的值抹成 NULL
              // (2026-12-28 实测:本地/生产互拉时一端缺该字段,覆盖一次就把 2027-01-27 抹没)。
              ...(incomingExpiryColumn === null
                ? { refreshExpiresAt: existing[0].refreshExpiresAt ?? null }
                : {}),
            }
        // 跨环境同步/重导只该覆盖凭据与导入期元数据,绝不能把巡检/转发写入的运行时台账
        // (keepalive 拒收标记/RT 判死台账、terminalVerdict 判死留痕)整对象抹掉 ——
        // 2026-12-28 实测:一次同步导入把 3 个已判 down 的 WorkBuddy 拒收标记清掉,
        // 下一轮巡检按 JWT exp 把它们复活成 degraded 并把到期列写回 2027。
        // 但新登录换到更晚到期的新票时，旧票的拒收/判死台账必须随新凭据一起清掉，
        // 否则新票在另一端仍被旧标记压成死号（2026-12-29 7993 重登实证）。
        let existingTokenPlain: string | null = null
        if (existing[0]?.tokenEnc) {
          try {
            existingTokenPlain = decryptField(existing[0].tokenEnc)
          } catch {
            /* 旧密文解不开 ⇒ 无法确认是新票，保守保留运行台账 */
          }
        }
        const freshCredential = importCredentialIsNewer({
          incomingToken: token,
          existingToken: existingTokenPlain,
          incomingExpiresAt: tokenExpiresAt,
          existingExpiresAt: existing[0]?.tokenExpiresAt ?? null,
        })
        const existingExtra =
          existing[0]?.extraMetadata &&
          typeof existing[0].extraMetadata === 'object' &&
          !Array.isArray(existing[0].extraMetadata)
            ? (existing[0].extraMetadata as Record<string, unknown>)
            : {}
        const hasRuntimeLedger =
          (existingExtra['keepalive'] !== undefined && existingExtra['keepalive'] !== null) ||
          (existingExtra[TERMINAL_VERDICT_KEY] !== undefined &&
            existingExtra[TERMINAL_VERDICT_KEY] !== null)
        const mergedExtraMetadata =
          freshCredential || !hasRuntimeLedger
            ? extra
            : sql`(${JSON.stringify(extra)}::jsonb) || jsonb_strip_nulls(jsonb_build_object(
          'keepalive', ${aiRelayAccountPool.extraMetadata}->'keepalive',
          ${sql.raw(`'${TERMINAL_VERDICT_KEY}'`)}, ${aiRelayAccountPool.extraMetadata}->${sql.raw(`'${TERMINAL_VERDICT_KEY}'`)}
        ))`
        const [written] = await db
          .update(aiRelayAccountPool)
          .set({
            ...overwriteValues,
            extraMetadata: mergedExtraMetadata,
            credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
          })
          .where(eq(aiRelayAccountPool.id, existing[0].id))
          .returning({
            id: aiRelayAccountPool.id,
            credVersion: aiRelayAccountPool.credVersion,
          })
        if (!written) throw new Error('覆盖凭证后未取到回写行(id/credVersion)')
        writtenId = written.id
        writtenCredVersion = written.credVersion
        result.updated++
        pushItem(naming, {
          index: i,
          name: displayName,
          uid,
          status: 'updated',
          reason: down
            ? '已覆盖凭证;token 过期且无 refreshToken,已摘除'
            : overwriteRefresh.note
              ? `已覆盖凭证并重置健康状态(${overwriteRefresh.note})`
              : '已覆盖凭证并重置健康状态',
        })
      } else {
        let written: { id: string; credVersion: number } | undefined
        try {
          ;[written] = await db
            .insert(aiRelayAccountPool)
            // 2026-11-23 机主令:新导入不再自动共享(库列默认值仍是 true,这里显式钉死,
            // 只作用于 INSERT —— 覆盖/刷新路径不碰该列,才不会把用户主动打开的共享开关改回去)。
            // 需要开放时由号池页「共享」开关显式打开(唯一出口 setAccountShared)。
            .values({ ...values, sharedToOps: false, credVersion: 1 })
            .returning({
              id: aiRelayAccountPool.id,
              credVersion: aiRelayAccountPool.credVersion,
            })
        } catch (e) {
          // 数据库级不变量兜底(2026-11-14 迁移 ai_relay_account_pool_provider_uid_uniq):
          // 同一上游账号全表唯一。正常路径由上面的跨池闸门提前拦下;走到这里只有一种可能 ——
          // 并发写入在「查无此行」与「插入」之间插队。语义必须与闸门一致:只拦不建。
          // 绝不能改成"冲突就改既有行":那等于把本批凭证(可能是旧票)写到别人那一行,
          // 轮换式 refreshToken 会被当场消费掉,把活号刷死。
          if ((e as { code?: string })?.code === '23505') {
            result.skipped++
            pushItem(naming, {
              index: i,
              name: displayName,
              uid,
              status: 'skipped',
              reason:
                '同一上游账号已存在(数据库唯一索引拦下并发重复导入);只拦不建,未覆盖任何既有凭证',
            })
            continue
          }
          throw e
        }
        if (!written) throw new Error('插入后未取到回写行(id/credVersion)')
        writtenId = written.id
        writtenCredVersion = written.credVersion
        result.imported++
        pushItem(naming, {
          index: i,
          name: displayName,
          uid,
          status: 'imported',
          reason: down ? 'token 已过期且无 refreshToken,入库即摘除' : null,
        })
      }
      writtenDeviceRows.push({ uid, deviceId: values.deviceId })
      if (!isCheckinEligiblePoolRow(providerCode, extra)) {
        checkinUnsupportedCount++
      } else {
        checkinPush.push(
          buildPoolSyncAccount({
            id: writtenId,
            ownerUserId,
            uid,
            name: displayName.slice(0, 128),
            token,
            refreshToken,
            credVersion: writtenCredVersion,
            enabled: values.isEnabled,
            proxyUrl: proxyUrlPlain,
            deviceId: values.deviceId,
            machineId: values.machineId,
            cosy: cosyPayload,
            tokenExpiresAt,
            // 华为云码道永久 AK/SK:token 槽为空,AK/SK 必须随载荷过桥供签到签名。
            // 本批带的 secrets 优先,未带则回退既有行底(以既有为底 + 本批覆盖)。
            secrets: { ...(existingSecrets ?? {}), ...(incomingSecrets ?? {}) },
            providerCode,
            extraMetadata: extra,
            // ZCode plan 票不过桥 ⇒ 签到引擎永远领不到(plan 端点只认 zcodejwttoken);
            // 本批带的凭证图优先,覆盖导入时本批不带则回退既有行合并底
            planToken:
              zcodePlanJwtFromSecrets(incomingSecrets) ?? zcodePlanJwtFromSecrets(existingSecrets),
          }),
        )
      }
    } catch (e) {
      result.failed++
      pushItem(naming, {
        index: i,
        name: displayName,
        uid: null,
        status: 'failed',
        reason: e instanceof Error ? e.message.slice(0, 200) : '未知错误',
      })
    }
  }
  // O64:导入/覆盖即推送签到侧(号池 = 凭证权威 → 签到副本)。推送失败绝不阻塞导入:
  // 整批失败全落 pending;部分失败按 poolAccountId 精确落;由重推器/对账收敛器清偿。
  /**
   * 落「已同步」徽章 = `ai_relay_account_pool.extra_metadata->'checkinSync'`。
   *
   * 这是 admin 号池页「签到同步徽章」的唯一数据源(routes/admin/relay-account-pool.ts:416
   * 的 `checkinSync: sql(...-> 'checkinSync')`)。此前**只有失败分支**写
   * markCheckinSyncPending ⇒ 推送成功的行上根本没有 checkinSync 键;而对账收敛器
   * (relay-account-pool-reconcile.ts)只在"签到侧缺行 / pool_cred_version 落后"时才补推
   * 并 clearCheckinSyncPending,两侧一致时它不动 ⇒ 没有任何一处会写成功态 ⇒ 徽章恒空。
   * 所以成功也必须落一次 {pending:false, lastSyncedAt, attempts:0}。
   *
   * 2026-11-01 实测实证:本机 qoder 号 uid `01a191f4-8dc3-75db-831b-4ef5c2dedd4a` 走自动
   * 入池进本函数,签到侧 `checkin_accounts.id=15` 已存在且 pool_cred_version 与号池
   * cred_version 一致,但号池行 extra_metadata 只有
   * `{cosy,version,machineCode,machineType,machineToken,refreshTokenExpiresAt}` —— 没有
   * checkinSync,admin 页显示不出同步态。
   *
   * fail-open:徽章只是可观测性,单次 UPDATE 失败只告警,绝不让导入结果变成失败。
   */
  const markCheckinSynced = async (ids: string[]): Promise<void> => {
    if (ids.length === 0) return
    try {
      await clearCheckinSyncPending(ids)
    } catch (e) {
      logger.warn('[account-pool] 导入后写 checkinSync 同步态失败(徽章缺失,不影响导入)', {
        count: ids.length,
        error: errorMessage(e),
      })
    }
  }
  const checkinPlatform = checkinPlatformFor(providerCode)
  if (checkinPush.length === 0) {
    result.checkinSync = {
      pushed: 0,
      skipped: checkinUnsupportedCount,
      pending: 0,
      error: null,
    }
  } else if (!checkinPlatform) {
    // 平台无签到引擎(如 cursor):如实计 skipped,不推送、不落 pending、也不写徽章
    result.checkinSync = {
      pushed: 0,
      skipped: checkinPush.length + checkinUnsupportedCount,
      pending: 0,
      error: null,
    }
  } else {
    const push = await pushPoolSync(checkinPlatform, checkinPush)
    if (push.ok) {
      result.checkinSync = {
        pushed: push.pushed,
        skipped: push.skipped + checkinUnsupportedCount,
        pending: 0,
        error: push.error,
      }
      // 全批算已同步:skipped 的是上游按幂等跳过(pool_cred_version 未变),签到侧已有同版本。
      await markCheckinSynced(checkinPush.map((a) => a.poolAccountId))
    } else {
      const failedIdSet = new Set(push.failedIds)
      const pendingIds =
        push.failedIds.length > 0
          ? checkinPush.filter((a) => failedIdSet.has(a.poolAccountId)).map((a) => a.poolAccountId)
          : checkinPush.map((a) => a.poolAccountId)
      // 非本条目责任的失败仍算已同步:failedIds 为空(整批 HTTP 失败)时全批 pending,一条不 clear。
      const syncedIds =
        push.failedIds.length > 0
          ? checkinPush.filter((a) => !failedIdSet.has(a.poolAccountId)).map((a) => a.poolAccountId)
          : []
      await markCheckinSynced(syncedIds)
      await markCheckinSyncPending(pendingIds, 'cred', null, push.error ?? '未知错误')
      result.checkinSync = {
        pushed: push.pushed,
        skipped: push.skipped,
        pending: pendingIds.length,
        error: push.error,
      }
    }
  }
  // O72 设备指纹碰撞报告(只报告不改写;报告失败绝不阻塞导入本身):
  // 本批落库行 + 同池(providerCode/归属一致)既有行一并核对 (deviceId) 分组,
  // 点名"从同一真实客户端导出 N 号 ⇒ N 行共用一枚 device_id"的跨账号关联暴露面。
  const batchDeviceIds = [
    ...new Set(
      writtenDeviceRows
        .map((r) => (typeof r.deviceId === 'string' ? r.deviceId.trim() : ''))
        .filter((d) => d !== ''),
    ),
  ]
  if (batchDeviceIds.length === 0) {
    result.deviceCollisionScope = 'none'
    result.deviceCollisions = []
  } else {
    const merged: Array<{ uid: string; deviceId: string | null }> = [...writtenDeviceRows]
    try {
      const poolRows = await dbRead
        .select({ uid: aiRelayAccountPool.uid, deviceId: aiRelayAccountPool.deviceId })
        .from(aiRelayAccountPool)
        .where(
          and(
            ownerUserId === null
              ? isNull(aiRelayAccountPool.ownerUserId)
              : eq(aiRelayAccountPool.ownerUserId, ownerUserId),
            eq(aiRelayAccountPool.providerCode, providerCode),
            inArray(aiRelayAccountPool.deviceId, batchDeviceIds),
          ),
        )
      for (const row of poolRows) {
        if (typeof row.uid === 'string' && row.uid) {
          merged.push({ uid: row.uid, deviceId: row.deviceId ?? null })
        }
      }
      result.deviceCollisionScope = 'checked'
    } catch {
      // 池面查询失败 ⇒ 只报了本批内部,池面维度如实落 unjudged(§0.3 不记绿)
      result.deviceCollisionScope = 'unjudged'
    }
    result.deviceCollisions = computeDeviceCollisions(merged)
  }
  // 号池确实有变动才打点(空跑/全跳过不触发同步)。
  if (result.imported > 0 || result.updated > 0) markPoolSyncDirty()
  return result
}

/**
 * 号池变更脏标记(2026-11-11 立,跨环境自动同步的"变更触发"端)。
 *
 * 立因:号池有 18 条写入口(Web 加号 / 管理员导入 / Trae·Qoder·MiniMax 会话自动回灌 /
 * 签到侧凭证回写 / 巡检换票…),逐个挂"推生产"既漏又重。改成「变更打点 + 定时收敛」:
 * 本函数只写一个几字节的标记文件,仓根 `scripts/relay-account-pool-sync.mjs` 的
 * Windows 计划任务(每 2 分钟 `--if-dirty`)发现标记就立刻做一轮两端对账 ——
 * 于是任何入口写完号池,最迟 2 分钟内自动出现在另一端。
 *
 * 边界(为什么这么"轻"):
 * - 写失败**绝不阻断导入**(catch 静默):同步是增强能力,不能反过来伤害主链路;
 * - 标记删不掉最多多跑一轮同步,引擎按凭证指纹去重 ⇒ 幂等,不会制造脏写;
 * - 生产机的 API 也会写(它同样在导号),但生产侧不装同步任务 ⇒ 标记只占几字节,零副作用;
 * - 路径可用 `IHUI_POOL_SYNC_DIRTY_FILE` 覆盖(NSSM 服务的 homedir 可能不是用户目录)。
 */
export function markPoolSyncDirty(): void {
  const file =
    process.env['IHUI_POOL_SYNC_DIRTY_FILE'] || join(homedir(), '.wb-switch', 'pool-sync-dirty')
  try {
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, new Date().toISOString(), 'utf8')
  } catch {
    /* 打点失败不阻断导入:下一轮全量同步仍会把两端收敛 */
  }
}

// =============================================================================
// 手机号补全(2026-10-28 立:号池统一名 = 官方绑定手机号全号)
// =============================================================================
//
// 立因:Trae 会话协议只下发脱敏号(前3后2,如 180******69),掩码名曾直接当池内
// 统一名,补全只能靠手写 SQL —— 产品层没有功能。本节把补全做成正式能力:
// - completeAccountPhone:单账号人工补全(掩码吻合校验防归位错号);
// - matchPhoneCandidates:批量候选号自动匹配(前3后2 唯一命中才改名,歧义挂起待人工);
// - 改名一律经 applyPhoneCompletion:落名 + phoneMask 归档 + cred_version 前进 +
//   签到副本传播(改名不 bump 版本会被签到侧防降级 CAS 吞掉,传播永远失效)。

/** 补全结果码(调用方按码映射 HTTP:not_found=404,invalid_phone/mask_mismatch=400,already_full=409) */
export type CompletePhoneCode =
  'ok' | 'not_found' | 'invalid_phone' | 'mask_mismatch' | 'already_full'

/** 补全后签到传播结果(pending=true ⇒ 已落待推,由重推器/对账收敛器清偿) */
interface CheckinSyncOutcome {
  pushed: number
  pending: boolean
  error: string | null
}

export interface CompletePhoneResult {
  code: CompletePhoneCode
  message: string | null
  id: string | null
  oldName: string | null
  name: string | null
  changed: boolean
  checkinSync: CheckinSyncOutcome
}

const NO_SYNC: CheckinSyncOutcome = { pushed: 0, pending: false, error: null }

function failPhone(code: Exclude<CompletePhoneCode, 'ok'>, message: string): CompletePhoneResult {
  return {
    code,
    message,
    id: null,
    oldName: null,
    name: null,
    changed: false,
    checkinSync: NO_SYNC,
  }
}

/**
 * 落名 + 归档 + 传播(单账号)。extraMetadata 走 jsonb || 合并,checkinSync 等
 * 其它键原样保留;phoneMask 折成 {original, completedAt, via} 留补全痕迹。
 */
async function applyPhoneCompletion(
  row: AiRelayAccountPool,
  phone: string,
  via: 'manual' | 'match' | 'owner_override',
): Promise<CompletePhoneResult> {
  const oldName = row.name ?? ''
  const maskShape = detectPhoneMask(oldName)
  const newName = phone.slice(0, 128)
  const [written] = await db
    .update(aiRelayAccountPool)
    .set({
      name: newName,
      credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
      extraMetadata: sql`coalesce(${aiRelayAccountPool.extraMetadata}, '{}'::jsonb) || jsonb_build_object(
        'phone', ${phone}::text,
        'phoneMask', jsonb_build_object(
          'original', ${maskShape ? maskShape.mask : null}::text,
          'completedAt', ${new Date().toISOString()}::text,
          'via', ${via}::text
        )
      )`,
      updatedAt: new Date(),
    })
    .where(eq(aiRelayAccountPool.id, row.id))
    .returning()
  if (!written) {
    return { ...failPhone('not_found', '账号不存在或已被删除'), oldName, name: newName }
  }
  // SDB-46:UPDATE ... RETURNING 整行 = 主库同一一致性面;签到载荷一律以回写行为准,
  // 绝不再用 dbRead 快照的凭证 —— 否则「副本旧凭证 + 主库新版本」会击穿对端
  // incoming_ver <= existing_ver 防降级,把旧票写成更高版本。
  const synced = { ...row, ...written }
  // 签到传播(旁路,失败不阻塞改名):凭证未动,载荷 = 主库回写值解密重建 + 新名 + 新版本。
  const checkinSync: CheckinSyncOutcome = { pushed: 0, pending: false, error: null }
  const platform = checkinPlatformFor(synced.providerCode)
  if (platform && isCheckinEligiblePoolRow(synced.providerCode, synced.extraMetadata)) {
    try {
      const credentials = decryptAccountCredentials(synced)
      const acc = buildPoolSyncAccount({
        id: synced.id,
        ownerUserId: synced.ownerUserId,
        uid: synced.uid ?? '',
        name: newName,
        token: credentials.token,
        refreshToken: credentials.refreshToken,
        credVersion: written.credVersion,
        enabled: synced.isEnabled,
        proxyUrl: resolveAccountProxyUrl(synced.proxyUrl),
        deviceId: synced.deviceId,
        machineId: synced.machineId,
        cosy: extractCosy(synced.extraMetadata),
        deviceKeyPem: pemFromSecrets(credentials.secrets, 'deviceKeyPem'),
        devicePubPem: pemFromSecrets(credentials.secrets, 'devicePubPem'),
        planToken: zcodePlanJwtFromSecrets(credentials.secrets),
        secrets: credentials.secrets,
        providerCode: synced.providerCode,
        extraMetadata: synced.extraMetadata,
        tokenExpiresAt: synced.tokenExpiresAt,
      })
      const push = await pushPoolSync(platform, [acc])
      if (push.ok && push.failed === 0) {
        checkinSync.pushed = push.pushed
        // 与 importAccounts 同口径:成功也落 checkinSync 徽章(pending:false + lastSyncedAt),
        // 否则 admin 号池页的签到同步态只会在走完一次 pending 流程后才可见。
        await clearCheckinSyncPending([synced.id])
      } else {
        checkinSync.error = push.error
        try {
          await markCheckinSyncPending(
            [synced.id],
            'cred',
            null,
            push.error ?? '补全后签到推送失败',
          )
          checkinSync.pending = true
        } catch {
          /* pending 落库失败只意味着少一条待推痕迹,对账收敛器兜底 */
        }
      }
    } catch (e) {
      checkinSync.error = e instanceof Error ? e.message.slice(0, 200) : '签到同步异常'
    }
  }
  return {
    code: 'ok',
    message: null,
    id: row.id,
    oldName,
    name: newName,
    changed: true,
    checkinSync,
  }
}

/**
 * 单账号人工补全手机号。
 * 校验链:全号形态 → 行存在 → 掩码归位吻合(现名是掩码时)→ 现名已是全号则拒绝换号。
 * 现名是昵称/占位(非掩码非全号)允许直接落成全号 —— 统一命名规约本就要求全号。
 * opts.force=true 只放开掩码吻合闸门(机主换绑场景:掩码是旧绑定号,新全号对不上);
 * already_full/幂等分支不受 force 影响(现名已是全号仍须重导入,防误覆盖活号)。
 * force 调用应配 via='owner_override',归档的 phoneMask.via 留运维痕迹。
 */
export async function completeAccountPhone(
  accountId: string,
  phone: string,
  via: 'manual' | 'match' | 'owner_override' = 'manual',
  opts?: { force?: boolean },
): Promise<CompletePhoneResult> {
  const p = phone.trim()
  if (!isFullPhone(p)) {
    return failPhone(
      'invalid_phone',
      '手机号必须是 11 位大陆全号(1[3-9] 开头),掩码形态请走 match-phone',
    )
  }
  const [row] = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(eq(aiRelayAccountPool.id, accountId))
    .limit(1)
  if (!row) return failPhone('not_found', '账号不存在')
  const oldName = row.name ?? ''
  const maskShape = detectPhoneMask(oldName)
  if (!opts?.force && maskShape && !phoneMatchesMask(p, maskShape)) {
    return failPhone(
      'mask_mismatch',
      `与池内掩码 ${maskShape.mask} 前3后2不吻合,拒绝归位(防止张冠李戴);确属机主换绑可带 force=true 强制`,
    )
  }
  if (!maskShape && isFullPhone(oldName)) {
    if (oldName === p) {
      return {
        code: 'ok',
        message: '现名已是同一全号,无需补全',
        id: row.id,
        oldName,
        name: p,
        changed: false,
        checkinSync: NO_SYNC,
      }
    }
    return failPhone(
      'already_full',
      `现名 ${oldName} 已是全号且与新号不一致;确属换绑请重新导入该账号`,
    )
  }
  return applyPhoneCompletion(row, p, via)
}

// =============================================================================
// 共享到运营池标记(2026-11-07 立,李总指令)
// 2026-11-12 曾改口:新建行默认 shared=true(库列默认值同步改 true);
// 2026-11-23 机主令收回:只保留显式打开的号共享 —— 导入路径 INSERT 显式写 false
// (库列默认值未再动,避免迁移链抖动);存量已在当日按机主名单收口(仅 workbuddy 一枚保留)。
// 本函数仍是改该标记的唯一正当出口(含 cred bump + 签到同步)。
// =============================================================================

interface SetSharedResult {
  code: 'ok' | 'not_found'
  message: string | null
  id: string | null
  sharedToOps: boolean | null
  changed: boolean
  checkinSync: CheckinSyncOutcome
}

/**
 * 设置账号的"共享到运营池"标记(全局开放模型)。
 *
 * - shared=true:该号在保留个人池归属(本人可用)的同时,对所有用户/匿名开放(转发选路纳入);
 * - shared=false:仅个人池可见可用,绝不服务他人请求。
 *
 * 仅改路由标记,凭证不变;仍按 applyPhoneCompletion 同口径 bump cred_version 并推一次签到
 * 同步(使边缘视图对该账号保持最新,且改动可被对账收敛器感知),失败不阻塞主流程。
 */
export async function setAccountShared(
  accountId: string,
  shared: boolean,
  actorUserId?: string | null,
): Promise<SetSharedResult> {
  const target = shared === true
  // F-161 属主边界:有操作者时只允许「本人行 or 全局行(owner 为空)」;
  // 未传操作者的内部/CLI 调用按最小权限收敛为仅全局行。个人行越权 ⇒ 落空 404。
  const ownerScope = actorUserId
    ? or(eq(aiRelayAccountPool.ownerUserId, actorUserId), isNull(aiRelayAccountPool.ownerUserId))
    : isNull(aiRelayAccountPool.ownerUserId)
  const [row] = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(and(eq(aiRelayAccountPool.id, accountId), ownerScope))
    .limit(1)
  if (!row) {
    return {
      code: 'not_found',
      message: '账号不存在或已被删除',
      id: null,
      sharedToOps: null,
      changed: false,
      checkinSync: NO_SYNC,
    }
  }
  if (row.sharedToOps === target) {
    return {
      code: 'ok',
      message: null,
      id: row.id,
      sharedToOps: target,
      changed: false,
      checkinSync: NO_SYNC,
    }
  }
  const [written] = await db
    .update(aiRelayAccountPool)
    .set({
      sharedToOps: target,
      credVersion: sql`${aiRelayAccountPool.credVersion} + 1`,
      updatedAt: new Date(),
    })
    .where(and(eq(aiRelayAccountPool.id, row.id), ownerScope))
    .returning()
  if (!written) {
    return {
      code: 'not_found',
      message: '账号不存在或已被删除',
      id: null,
      sharedToOps: null,
      changed: false,
      checkinSync: NO_SYNC,
    }
  }
  // SDB-46:凭证与版本号必须同源。RETURNING 整行(主库)才是本次写入后的真值,
  // 用 dbRead 副本快照的凭证去配主库新版本会推「旧凭证 + 更高版本」,
  // 击穿签到侧防降级 CAS,把旧票写回且后续正确推送被吞。
  const synced = { ...row, ...written }
  // 签到传播(旁路,失败不阻塞):凭证未动,载荷 = 主库回写值解密重建 + 新版本。
  const checkinSync: CheckinSyncOutcome = { pushed: 0, pending: false, error: null }
  const platform = checkinPlatformFor(synced.providerCode)
  if (platform && isCheckinEligiblePoolRow(synced.providerCode, synced.extraMetadata)) {
    try {
      const credentials = decryptAccountCredentials(synced)
      const acc = buildPoolSyncAccount({
        id: synced.id,
        ownerUserId: synced.ownerUserId,
        uid: synced.uid ?? '',
        name: synced.name ?? '',
        token: credentials.token,
        refreshToken: credentials.refreshToken,
        credVersion: written.credVersion,
        enabled: synced.isEnabled,
        proxyUrl: resolveAccountProxyUrl(synced.proxyUrl),
        deviceId: synced.deviceId,
        machineId: synced.machineId,
        cosy: extractCosy(synced.extraMetadata),
        deviceKeyPem: pemFromSecrets(credentials.secrets, 'deviceKeyPem'),
        devicePubPem: pemFromSecrets(credentials.secrets, 'devicePubPem'),
        planToken: zcodePlanJwtFromSecrets(credentials.secrets),
        secrets: credentials.secrets,
        providerCode: synced.providerCode,
        extraMetadata: synced.extraMetadata,
        tokenExpiresAt: synced.tokenExpiresAt,
      })
      const push = await pushPoolSync(platform, [acc])
      if (push.ok && push.failed === 0) {
        checkinSync.pushed = push.pushed
        await clearCheckinSyncPending([synced.id])
      } else {
        checkinSync.error = push.error
        try {
          await markCheckinSyncPending(
            [synced.id],
            'cred',
            null,
            push.error ?? '共享标记变更后签到推送失败',
          )
          checkinSync.pending = true
        } catch {
          /* pending 落库失败只意味着少一条待推痕迹,对账收敛器兜底 */
        }
      }
    } catch (e) {
      checkinSync.error = e instanceof Error ? e.message.slice(0, 200) : '签到同步异常'
    }
  }
  return {
    code: 'ok',
    message: null,
    id: row.id,
    sharedToOps: written.sharedToOps,
    changed: true,
    checkinSync,
  }
}

/** 批量候选匹配报告(零凭据;只报 id/名/候选号,歧义项交人工裁决) */
interface MatchPhoneReport {
  scannedMasked: number
  matched: Array<{ id: string; oldName: string; name: string; checkinSync: CheckinSyncOutcome }>
  ambiguous: Array<{ id: string; name: string; candidates: string[] }>
  unmatched: Array<{ id: string; name: string }>
  rejected: Array<{ phone: string; reason: string }>
}

/**
 * 掩码 → 已知全号唯一归位(2026-11-17)。
 *
 * 背景:豆包上游账号信息接口只回掩码(`+86 157******40`,web/desktop/android/ios
 * 四端实测同形),全号无法从豆包上游直取;但同一手机号在签到表/号池里常以全号存在
 * (例:15754320340 已存在于 trae/qoder/zcode 的签到账号名)。导入时按「前3后2」在两表
 * 里做**双向唯一**命中:唯一才返回全号,多命中/零命中返回 null(绝不猜号)。
 * 只读、无上游请求,失败一律降级为 null(保留掩码,后续可走 match-phone 人工归位)。
 */
async function resolveUniqueFullPhoneForMask(mask: string): Promise<string | null> {
  const shape = detectPhoneMask(mask)
  if (!shape) return null
  const hits = new Set<string>()
  const collect = (name: unknown) => {
    if (typeof name !== 'string') return
    for (const m of name.matchAll(/1[3-9]\d{9}/g)) {
      if (phoneMatchesMask(m[0], shape)) hits.add(m[0])
    }
  }
  try {
    const [checkinRows, poolRows] = await Promise.all([
      dbRead.execute(sql`
        SELECT name FROM checkin_accounts
        WHERE name LIKE ${`${shape.prefix}%`} AND name LIKE ${`%${shape.suffix}`}
        LIMIT 200
      `),
      dbRead.execute(sql`
        SELECT name FROM ai_relay_account_pool
        WHERE name LIKE ${`${shape.prefix}%`} AND name LIKE ${`%${shape.suffix}`}
        LIMIT 200
      `),
    ])
    for (const row of checkinRows as Array<Record<string, unknown>>) collect(row['name'])
    for (const row of poolRows as Array<Record<string, unknown>>) collect(row['name'])
  } catch {
    return null
  }
  return hits.size === 1 ? ([...hits][0] as string) : null
}

/**
 * 批量候选全号 → 池内掩码名账号自动归位。
 * 判据:一个掩码行只有唯一候选、且该候选也只命中这一行 ⇒ 自动改名;
 * 任一方向出现多对多 ⇒ ambiguous 挂起待人工(绝不猜号归位)。
 */
export async function matchPhoneCandidates(phones: string[]): Promise<MatchPhoneReport> {
  const clean: string[] = []
  const rejected: MatchPhoneReport['rejected'] = []
  const seen = new Set<string>()
  for (const raw of phones) {
    const p = typeof raw === 'string' ? raw.trim() : ''
    if (!isFullPhone(p)) {
      rejected.push({ phone: p.slice(0, 32), reason: '非 11 位大陆全号形态' })
      continue
    }
    if (seen.has(p)) continue
    seen.add(p)
    clean.push(p)
  }
  const report: MatchPhoneReport = {
    scannedMasked: 0,
    matched: [],
    ambiguous: [],
    unmatched: [],
    rejected,
  }
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(like(aiRelayAccountPool.name, '%*%'))
  const masked = rows.flatMap((row) => {
    const shape = detectPhoneMask(row.name ?? '')
    return shape ? [{ row, shape }] : []
  })
  report.scannedMasked = masked.length
  // 候选 → 命中行数(双向唯一才放行)
  const hitCount = new Map<string, number>()
  for (const m of masked) {
    for (const p of clean) {
      if (phoneMatchesMask(p, m.shape)) hitCount.set(p, (hitCount.get(p) ?? 0) + 1)
    }
  }
  for (const m of masked) {
    const candidates = clean.filter((p) => phoneMatchesMask(p, m.shape))
    if (candidates.length === 0) {
      report.unmatched.push({ id: m.row.id, name: m.row.name ?? '' })
      continue
    }
    if (candidates.length > 1 || (hitCount.get(candidates[0]!) ?? 0) > 1) {
      report.ambiguous.push({ id: m.row.id, name: m.row.name ?? '', candidates })
      continue
    }
    const result = await applyPhoneCompletion(m.row, candidates[0]!, 'match')
    if (result.code === 'ok' && result.changed) {
      report.matched.push({
        id: m.row.id,
        oldName: result.oldName ?? '',
        name: candidates[0]!,
        checkinSync: result.checkinSync,
      })
    } else {
      report.unmatched.push({ id: m.row.id, name: m.row.name ?? '' })
    }
  }
  return report
}

// =============================================================================
// 凭证解密(供适配器使用)
// =============================================================================

export interface AccountCredentials {
  token: string
  refreshToken: string | null
  cookies: Array<Record<string, unknown>>
  /** 平台扩展敏感凭证(secretsEnc 解密解析;非法/空 → {},如 CodeArts 的 AK/SK/DPoP 私钥/PKCE) */
  secrets: Record<string, unknown>
}

/** 解密账号凭证;cookies 解不出/非法 JSON → 空数组(不抛,由适配器决定降级) */
export function decryptAccountCredentials(row: AiRelayAccountPool): AccountCredentials {
  const cookies: Array<Record<string, unknown>> = []
  if (row.cookiesEnc) {
    try {
      const parsed = JSON.parse(decryptField(row.cookiesEnc))
      if (Array.isArray(parsed)) {
        for (const c of parsed)
          if (c && typeof c === 'object') cookies.push(c as Record<string, unknown>)
      }
    } catch {
      /* 非法 cookies → 视为无 cookies */
    }
  }
  let secrets: Record<string, unknown> = {}
  if (row.secretsEnc) {
    try {
      const parsed = JSON.parse(decryptField(row.secretsEnc))
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        secrets = parsed as Record<string, unknown>
      }
    } catch {
      /* 非法 secrets → 视为空,由适配器决定降级 */
    }
  }
  return {
    token: decryptField(row.tokenEnc),
    refreshToken: row.refreshTokenEnc ? decryptField(row.refreshTokenEnc) : null,
    cookies,
    secrets,
  }
}

// =============================================================================
// 导出侧独立分析映射(2026-11-10 立,scripts/relay-account-export.ts 的纯逻辑内核)
//
// 库列 → 各平台原生导入载荷:键位全部取自 mapXxxImport 的取值键与
// RELAY_IMPORT_CREDENTIAL_SLOTS(单源,不发明第二份键位)。载荷过 Web 导入端点
// (POST /admin/relay/accounts/import,强制落登录管理员个人池)重导后,必须逐字
// 复现原行的 (uid, name) —— buildExportPayload + validateExportRoundTrip 就是
// 导出脚本写文件前的硬校验判据(零 DB,可单测)。
// =============================================================================

/**
 * Web 路由结构闸门的镜像判据(尺子在 routes/admin/relay-account-pool.ts L122-138,
 * 该处常量未导出;此处镜像只为"导出即可导入"预检,不改语义)。
 * 只报键名/尺寸,绝不报值。
 */
const EXPORT_ROUTE_KEY_NAME_RE = /^[A-Za-z0-9_:.@\-[\]]{1,128}$/
const EXPORT_ROUTE_MAX_KEYS = 64
const EXPORT_ROUTE_MAX_STRING = 8192
const EXPORT_ROUTE_FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

function exportRouteStructureIssue(payload: Record<string, unknown>): string | null {
  const keys = Object.keys(payload)
  if (keys.length === 0) return '载荷是空对象'
  if (keys.length > EXPORT_ROUTE_MAX_KEYS)
    return `字段数超上限(${keys.length} > ${EXPORT_ROUTE_MAX_KEYS})`
  for (const key of keys) {
    if (EXPORT_ROUTE_FORBIDDEN_KEYS.has(key) || !EXPORT_ROUTE_KEY_NAME_RE.test(key))
      return `字段名过不了路由白名单: ${key.slice(0, 40)}`
  }
  const oversize = (v: unknown, depth: number): string | null => {
    if (typeof v === 'string') return v.length > EXPORT_ROUTE_MAX_STRING ? 'string超长' : null
    if (depth > 6) return null
    if (Array.isArray(v)) {
      for (const item of v) {
        const r = oversize(item, depth + 1)
        if (r) return r
      }
      return null
    }
    if (v !== null && typeof v === 'object') {
      for (const [k, item] of Object.entries(v as Record<string, unknown>)) {
        const r = oversize(item, depth + 1)
        if (r) return `${k}.${r}`
      }
    }
    return null
  }
  for (const key of keys) {
    const r = oversize(payload[key], 1)
    if (r) return `字段 ${key} ${r}(>${EXPORT_ROUTE_MAX_STRING})`
  }
  return null
}

/**
 * 名称保真:库里统一名要么是手机号(全号/掩码),要么是当时的载荷名/平台映射名。
 * 载荷按 PHONE/NAME 键位回填:手机号形态放顶层 `phone`(12 平台 PHONE_KEYS 都认),
 * 其余放顶层 `name`(各平台 NAME_KEYS 均含 name,payload-name 压过平台映射名)⇒ 重导同名。
 */
function applyExportNameFidelity(base: Record<string, unknown>, row: AiRelayAccountPool): void {
  const name = row.name ?? ''
  // 全号优先从持久字段取(metadata.phone):名字被改成 #1/备注名后,导出仍要带全号,
  // 否则跨环境同步回导时名字退化成 #1 且手机号丢失(2026-12-31 根治)。
  const durablePhone = durableFullPhoneOf({ name, extraMetadata: row.extraMetadata })
  if (durablePhone) base['phone'] = durablePhone
  else if (detectPhoneMask(name) !== null) base['phone'] = name
  else if (name) base['name'] = name
}

/** 非凭据透传:keepAliveForever=false(=true 时缺省由导入侧默认登记自然复现)、email 族 */
function applyExportExtraFidelity(base: Record<string, unknown>, row: AiRelayAccountPool): void {
  const extra = (row.extraMetadata ?? {}) as Record<string, unknown>
  if (extra['keepAliveForever'] === false) base['keepAliveForever'] = false
  for (const k of ['email', 'emailSource']) {
    const v = cstr(extra[k])
    if (v) base[k] = v
  }
}

/**
 * 单行 → 导入载荷。返回载荷对象;返回字符串 = 该行不可导出(拒出原因,不含凭据值)。
 * 公共保真键(uid/name/deviceId/enabled/keepAlive)最后落:zcode 摊平的
 * 原始键不得覆盖确定性回填。
 */
export function buildExportPayload(
  row: AiRelayAccountPool,
  creds: AccountCredentials,
): Record<string, unknown> | string {
  const p = row.providerCode as RelayProviderCode
  const s = creds.secrets
  const base: Record<string, unknown> = {}

  switch (p) {
    case 'trae':
    case 'workbuddy': {
      base['token'] = creds.token
      if (creds.refreshToken) base['refreshToken'] = creds.refreshToken
      if (creds.cookies.length > 0) base['cookies'] = creds.cookies
      // 到期时刻必须随导出行带出:刷新路径写入的是上游 expires_in 换算值(比 JWT exp
      // 略晚 1~2 秒),不带出时重导只能从 JWT exp 反算,导致同一枚票每轮对账都被
      // 判成"凭证不同"(WorkBuddy 实测每 2 分钟空拉 2 条)。
      if (row.tokenExpiresAt) base['expiresAt'] = row.tokenExpiresAt.toISOString()
      // trae 设备材料/模板键(mapTraeImport 存进 secretsEnc 的键位独立分析回填)
      for (const k of [
        'deviceKeyPem',
        'devicePubPem',
        'sessionTemplate',
        'sealedPaths',
        'edition',
      ]) {
        const v = s[k]
        if (v !== null && v !== undefined) base[k] = v
      }
      break
    }
    case 'qoder': {
      base['token'] = creds.token
      if (creds.refreshToken) base['refreshToken'] = creds.refreshToken
      if (creds.cookies.length > 0) base['cookies'] = creds.cookies
      if (row.tokenExpiresAt) base['expiresAt'] = row.tokenExpiresAt.toISOString()
      const rtExp = cstr(
        (row.extraMetadata as Record<string, unknown> | null)?.['refreshTokenExpiresAt'],
      )
      if (rtExp) base['refreshTokenExpiresAt'] = rtExp
      // Cosy 设备头族:extraMetadata.cosy 蛇形 → 载荷驼峰(mapQoderImport cosyKeyMap 独立分析)
      const cosy = (row.extraMetadata as Record<string, unknown> | null)?.['cosy']
      if (cosy && typeof cosy === 'object' && !Array.isArray(cosy)) {
        const c = cosy as Record<string, unknown>
        for (const [storeKey, payloadKey] of [
          ['machine_token', 'machineToken'],
          ['machine_code', 'machineCode'],
          ['machine_type', 'machineType'],
          ['version', 'version'],
        ] as const) {
          const v = cstr(c[storeKey])
          if (v) base[payloadKey] = v
        }
      }
      const tpl = s['sessionTemplate']
      if (tpl && typeof tpl === 'object') base['sessionTemplate'] = tpl
      break
    }
    case 'qwenwork': {
      base['token'] = creds.token
      if (creds.refreshToken) base['refreshToken'] = creds.refreshToken
      if (row.tokenExpiresAt) base['expiresAt'] = row.tokenExpiresAt.toISOString()
      const endpoints = s['endpoints']
      if (endpoints && typeof endpoints === 'object' && !Array.isArray(endpoints)) {
        base['endpoints'] = endpoints
      }
      break
    }
    case 'cursor': {
      // Cursor 走通用 token 槽(RELAY_IMPORT_CREDENTIAL_SLOTS.cursor=[{top:['token']}]);
      // refreshToken/expiresAt 在导入侧按通用凭据列落库,导出必须回带才能跨环境续期。
      base['token'] = creds.token
      if (creds.refreshToken) base['refreshToken'] = creds.refreshToken
      if (row.tokenExpiresAt) base['expiresAt'] = row.tokenExpiresAt.toISOString()
      break
    }
    case 'minimax': {
      base['accessToken'] = creds.token
      if (creds.refreshToken) base['refreshToken'] = creds.refreshToken
      // uid 键源 = 账号级 recordKey(Y-24),必须回带;其余 mapMinimaxImport 的 secrets 键位独立分析
      for (const k of [
        'recordKey',
        'clientId',
        'audience',
        'tokenType',
        'loginEpoch',
        'region',
        'sourcePath',
        'fingerprint',
      ] as const) {
        const v = cstr(s[k])
        if (v) base[k] = v
      }
      if (Array.isArray(s['scopes'])) base['scopes'] = s['scopes']
      if (row.tokenExpiresAt) base['expiresAtMs'] = row.tokenExpiresAt.getTime()
      break
    }
    case 'codearts': {
      // STS 三件套或永久 AK/SK 二件套(2026-11-10 修复后两种形状都认)
      if (creds.token) base['securitytoken'] = creds.token
      const ak = cstr(s['accessKeyId'])
      const sk = cstr(s['secretAccessKey'])
      if (ak) base['accessKey'] = ak
      if (sk) base['secretKey'] = sk
      if (creds.refreshToken) base['refresh_token'] = creds.refreshToken
      if (row.tokenExpiresAt) base['expires_at'] = row.tokenExpiresAt.toISOString()
      // uid 键源 = account.id > user_id > auto:hash(accessKeyId);非 auto 键回填 account.id
      if (!row.uid.startsWith('auto:')) base['account'] = { id: row.uid }
      const userName = cstr(s['userName'])
      if (userName) base['user_name'] = userName
      const domainId = cstr(s['domainId'])
      if (domainId) base['domain_id'] = domainId
      const clientId = cstr(s['clientId'])
      if (clientId) base['client_id'] = clientId
      const cv = cstr(s['codeVerifier'])
      if (cv) base['code_verifier'] = cv
      const jwk = s['dpopPrivateKeyJwk']
      if (jwk && typeof jwk === 'object') base['dpop_private_key'] = jwk
      break
    }
    case 'loomy':
    case 'doubao': {
      // 会话族形状 {source,key,host,value,cookies}(mapSessionEntryImport 认的键位)
      base['value'] = creds.token
      const es = cstr(s['entrySource'])
      if (es) base['source'] = es
      const ek = cstr(s['entryKey'])
      if (ek) base['key'] = ek
      const host = cstr(s['host'])
      if (host) base['host'] = host
      // cookies 是 uid 的稳定键源(uid_tt 族,Y-24),必须整族回带
      if (creds.cookies.length > 0) base['cookies'] = creds.cookies
      // 豆包 uid_tt 会轮换:原生导出带上原行 uid(独立字段,不被会话级 uid 干扰),
      // 保证导出→重导后仍落回同一行(否则 uid 被重算成新值,validateExportRoundTrip
      // 拒导、跨环境同步反向覆盖新会话)。
      if (row.providerCode === 'doubao') base['relayPoolUid'] = row.uid
      break
    }
    case 'zcode': {
      // credentials.json 扁平图直通:secrets.credentialMap = 原载荷(含凭据键本体)。
      // 键名过不了 Web 路由白名单的原生键(leveldb URL 编码键 project-key-location:v1:%5B…)
      // 一律弃置:同一凭据槽在 RELAY_IMPORT_CREDENTIAL_SLOTS 里本就登记了合法拼写
      // (oauth:bigmodel:access_token / zcodejwttoken / 前缀键三者同槽互斥拼写),
      // 库里 tokenEnc 即该值 ⇒ 凭据恒定以合法拼写回填,uid/name 判据不放宽。
      const cm = s['credentialMap']
      if (cm && typeof cm === 'object' && !Array.isArray(cm)) {
        for (const [k, v] of Object.entries(cm as Record<string, unknown>)) {
          if (EXPORT_ROUTE_FORBIDDEN_KEYS.has(k) || !EXPORT_ROUTE_KEY_NAME_RE.test(k)) continue
          base[k] = v
        }
      }
      if (creds.token) base['oauth:bigmodel:access_token'] = creds.token
      const region = cstr(s['region'])
      if (region) base['region'] = region
      if (Array.isArray(s['regions'])) base['regions'] = s['regions']
      const sp = cstr(s['sourcePath'])
      if (sp) base['sourcePath'] = sp
      break
    }
    case 'opencode': {
      const providerID = cstr(s['providerID'])
      if (providerID) base['providerID'] = providerID
      const auth: Record<string, unknown> = { key: creds.token }
      const at = cstr(s['authType'])
      if (at) auth['type'] = at
      if (creds.refreshToken) auth['refresh'] = creds.refreshToken
      // uid 键源 = auth.accountId > auto:hash(providerID:token);非 auto 键回填 accountId
      if (!row.uid.startsWith('auto:')) auth['accountId'] = row.uid
      const eu = cstr(s['enterpriseUrl'])
      if (eu) auth['enterpriseUrl'] = eu
      if (row.tokenExpiresAt) auth['expires'] = Math.floor(row.tokenExpiresAt.getTime() / 1000)
      base['auth'] = auth
      break
    }
    case 'codex': {
      const tokens: Record<string, unknown> = { access_token: creds.token }
      if (creds.refreshToken) tokens['refresh_token'] = creds.refreshToken
      if (!row.uid.startsWith('auto:')) tokens['account_id'] = row.uid
      base['tokens'] = tokens
      for (const k of ['authMode', 'lastRefresh', 'fingerprint'] as const) {
        const v = cstr(s[k])
        if (v) base[k] = v
      }
      break
    }
    case 'raccoon': {
      // auth.json 形状 {access_token, refresh_token};导入侧只认顶层 token
      // (RELAY_IMPORT_CREDENTIAL_SLOTS.raccoon = [{top:['token']}])。uid 由 JWT 的 sub 复现,
      // 统一名由 applyExportNameFidelity 回填 name/phone ⇒ 不需要额外键。
      // 2026-11-11 补:此前 default 直接拒出,导致小浣熊号永远无法参与跨环境同步。
      base['token'] = creds.token
      if (creds.refreshToken) base['refreshToken'] = creds.refreshToken
      // 到期时刻必须回带:auth.json 无 refresh_token 的裸票,重导侧只能靠这个键复现到期状态
      if (row.tokenExpiresAt) base['expiresAt'] = row.tokenExpiresAt.toISOString()
      // 账号级 meta.officeIdentity 是 auth.json 的形状键:首导存 secrets.meta,重导未被
      // 平台映射收编时按外来键透传进 extraMetadata ⇒ 两处都认,保证二次导出仍复现。
      const raccoonMeta = s['meta']
      const officeIdentity =
        raccoonMeta && typeof raccoonMeta === 'object' && !Array.isArray(raccoonMeta)
          ? cstr((raccoonMeta as Record<string, unknown>)['officeIdentity'])
          : ''
      const extraOfficeIdentity = cstr(
        (row.extraMetadata as Record<string, unknown> | null)?.['officeIdentity'],
      )
      if (officeIdentity || extraOfficeIdentity)
        base['officeIdentity'] = officeIdentity || extraOfficeIdentity
      break
    }
    case 'grokbot': {
      return 'grokbot 本机凭证为 sandSealedFile 密封串,无明文凭据可导出(解封方案未取证)'
    }
    default: {
      return `平台 ${p} 无导出映射`
    }
  }

  base['uid'] = row.uid
  applyExportNameFidelity(base, row)
  if (row.deviceId) base['deviceId'] = row.deviceId
  if (row.machineId) base['machineId'] = row.machineId
  if (row.isEnabled === false) base['enabled'] = false
  applyExportExtraFidelity(base, row)
  return base
}

/**
 * 导出硬校验(写文件前逐行):路由结构镜像闸门 + uid 复现 + 统一名复现。
 * 返回 null = 可导;字符串 = 拒出原因(点名判据,绝不回显凭据值)。
 */
export function validateExportRoundTrip(
  row: AiRelayAccountPool,
  payload: Record<string, unknown>,
): string | null {
  const p = row.providerCode as RelayProviderCode
  const routeIssue = exportRouteStructureIssue(payload)
  if (routeIssue) return `Web 路由结构闸门拒收: ${routeIssue}`
  const uid = resolveImportAccountUid(p, payload as ImportAccountInput)
  if (uid !== row.uid) return `uid 不可复现: 重导将落 ${uid ?? '(闸门拒收/无键)'} ≠ 原行 ${row.uid}`
  const name = resolveRelayAccountName({
    providerCode: p,
    payload: normalizeForeignAccountShape(payload),
    index: 0,
  }).name
  if (name !== row.name) return `统一名不可复现: 重导将落「${name}」≠ 原行「${row.name}」`
  return null
}

// 2026-11-10 回补:后台重构误删了本区(listUserPoolModels 与模型选择器缓存),account-pool.ts 仍依赖 ⇒ 按 HEAD 原样回挂。
/**
 * 号池目录价格换算:`ai_model_config_models` 存「分/千 token」,目录对外是
 * 「元/百万 token」。1 元 = 100 分,1 百万 = 1000 千 ⇒ 乘以 10。
 * 非法/负值返回 undefined,由调用方省略字段,不用 0 冒充免费。
 */
function poolPricePerMillion(per1k: number | null): number | undefined {
  // 0/负值不是「免费」而是「未登记」:平台计费对缺价 fail-closed,目录也不能用 0 误导。
  if (typeof per1k !== 'number' || !Number.isFinite(per1k) || per1k <= 0) return undefined
  return per1k * 10
}

/** 平台登记行可透传给目录的元数据(只含非空值)。 */
interface PoolPresetMeta {
  contextLength?: number
  inputPricePerMillion?: number
  outputPricePerMillion?: number
}

interface PoolPresetMetaRow {
  providerCode: string
  modelId: string
  contextLength: number | null
  inputPricePer1k: number | null
  outputPricePer1k: number | null
}

/** 单行登记元数据;非正上下文/非法价格一律省略,不拿 0 冒充免费。 */
function poolPresetMeta(row: PoolPresetMetaRow): PoolPresetMeta {
  const contextLength =
    typeof row.contextLength === 'number' && row.contextLength > 0 ? row.contextLength : undefined
  const inputPricePerMillion = poolPricePerMillion(row.inputPricePer1k)
  const outputPricePerMillion = poolPricePerMillion(row.outputPricePer1k)
  return {
    ...(contextLength !== undefined ? { contextLength } : {}),
    ...(inputPricePerMillion !== undefined ? { inputPricePerMillion } : {}),
    ...(outputPricePerMillion !== undefined ? { outputPricePerMillion } : {}),
  }
}

/**
 * 上游补缺行按「裸模型名」回查登记元数据。
 *
 * 同一裸名在不同平台可能对应不同价格/窗口;出现不一致时置 null(不猜),
 * 只有全平台一致才把价格/窗口透给上游行,避免把 A 平台的价格贴到 B 平台。
 */
export function buildPoolPresetBareMeta(
  rows: readonly PoolPresetMetaRow[],
): Map<string, PoolPresetMeta | null> {
  const result = new Map<string, PoolPresetMeta | null>()
  for (const row of rows) {
    if (!row.modelId) continue
    const meta = poolPresetMeta(row)
    if (Object.keys(meta).length === 0) continue
    const bare = normalizePoolUpstreamModelId(row.providerCode, row.modelId)
    if (!result.has(bare)) {
      result.set(bare, meta)
      continue
    }
    const previous = result.get(bare)
    if (previous === null || JSON.stringify(previous) !== JSON.stringify(meta)) {
      result.set(bare, null)
    }
  }
  return result
}

/**
 * 模型选择器「我的号池」分组的一条模型。
 *
 * id 的定义是硬约束:它会被原样当作 /v1/chat/completions 的 model 发回,
 * 因此必须能被转发器反查(全局登记行 model_id 逐字节相等,或 `<平台>/<上游模型名>` 形态)。
 * 前者的路线是 ai_model_config 命中,后者靠 resolvePoolProviders 的前缀兜底 —— 两条都在
 * relay-account-forwarder 里落判据,这里只负责给出合法 id(不另立规则)。
 */
export interface UserPoolModelItem {
  id: string
  name: string
  /** 平台 code(trae / workbuddy / …),前端据此分组与打标 */
  provider: string
  /** 该平台下当前可调度的账号数(选号面同源判据,不是行数) */
  accountCount: number
  /**
   * 归属档(2026-12-03 立):personal=本人号池,ops=运营池(含他人共享)。
   * 仅在 splitScopes=true 时逐档返回;缺省(旧调用面)不拆档,语义与改动前一致。
   */
  poolScope?: PoolScope
  /** 裸上游名(已剥 `<平台>/` 与区段),选择器按它把同名模型聚成一行 */
  bareModel?: string
  /** preset = 全局登记行(有展示名/定价);upstream = 上游模型清单现拉 */
  source: 'preset' | 'upstream'
  /**
   * 实时验证结论(2026-11-18 立,用户定档「所有模型必须实时验证」):
   * 只有本轮上游模型清单现拉成功(ok=true)且该模型在册才返回,故恒为 true;
   * 取不到清单的平台整块不返回(fail-closed),不再有「未验证」这一档。
   */
  verified: true
  /** 该结论的核对时刻(epoch ms) */
  verifiedAt: number
  /**
   * 积分消耗倍数(5 档 tier:0 免费 / 1 经济 / 3 标准 / 10 高级 / 30 旗舰)。
   *
   * 2026-11-23 根治「号池模型全显示免费」:本字段与平台目录
   * `/llm/models` 的 `points_multiplier`、真实扣分 `chargePointsForCall`
   * 共用 DB `ai_model_config_models.points_multiplier`(后台可编辑)。
   * 预置行用 DB 值,上游补缺行走覆盖表,找不到才按 model id 推断。
   * 号池不是「免费特区」,除真正 zero_cost 的模型外一律有档位。
   * 前端直接展示该值(1x / 3x / 30x),不再做展示小数映射。
   */
  pointsMultiplier?: number
  /** 上下文窗口(tokens);预置行取 ai_model_config_models.context_length,上游补缺行无登记值则缺省 */
  contextLength?: number
  /** 真实单价(元/百万 token);预置行由分/千 token 换算,上游补缺行无登记价则缺省 */
  inputPricePerMillion?: number
  outputPricePerMillion?: number
  /**
   * 用途分类与代次档位(2026-11-20 立,ai-service /internal/model-catalog/classify 下发):
   * 选择器据此把旧代号池模型收进「历史模型」折叠区,与平台目录(/llm/models)同口径。
   * 判不了(结果缺失)时留空,前端按 latest+chat 兜底 —— 宁可多显示也不误藏。
   */
  category?: string
  /** latest / standard / legacy */
  modelTier?: string
}

interface UserPoolModelCacheEntry {
  expiresAt: number
  /** 本轮是否拿到上游清单(false=取不到:超时/拒收/无适配器;true=拿到,空清单也算"明确报空") */
  ok: boolean
  /** 上游原始模型 id(不带平台前缀;拼前缀在输出时统一做) */
  upstreamIds: string[]
  /** 上游清单真正拉取到的时刻(缓存命中时不得伪装成当前时间) */
  fetchedAt: number
}

/** 全平台共享的上游清单缓存项:供选择器 fast 档复用真实探测结论 */
interface ProviderCatalogCacheEntry {
  expiresAt: number
  ok: boolean
  ids: string[]
  fetchedAt: number
}

/** 清单缓存 10 分钟:模型目录变化慢,而选择器每次开面板都会问 */
const POOL_MODEL_CACHE_TTL_MS = 10 * 60 * 1000
/** 共享上游清单缓存 30 分钟:覆盖两轮 15 分钟模型同步周期,失败时宁可隐藏也不冒充健康 */
const POOL_PROVIDER_CATALOG_CACHE_TTL_MS = 30 * 60 * 1000
/** 缓存键帽:键含 userId,不封顶就是一条按用户增长的内存泄漏 */
const POOL_MODEL_CACHE_MAX = 500
/** 单平台上游清单超时:拉清单不该把选择器拖到十几秒 */
const POOL_MODEL_UPSTREAM_TIMEOUT_MS = 8_000
/** 周期预热节拍:每 5 分钟检查一次共享目录;只刷新临近过期的平台,不重复打新鲜缓存 */
const POOL_PROVIDER_CATALOG_WARM_INTERVAL_MS = 5 * 60 * 1000
/** 提前 10 分钟续期:共享缓存 30 分钟 TTL,在到期前刷新完,fast 档读取时永不掉进过期空窗 */
const POOL_PROVIDER_CATALOG_REFRESH_BEFORE_EXPIRY_MS = 10 * 60 * 1000
let poolCatalogWarmTimer: ReturnType<typeof setInterval> | null = null
/**
 * qoder 清单超时放宽(2026-11-24):qoder 走 SDK available_models_update 帧,
 * 桥缓存过期时要跑一次真实 query(实测 7~15s)才会推送清单,8s 会把首轮误判为"取不到"。
 * 仅 qoder 特化,其余平台维持 8s;这只影响同步/选择器打开时的等待上限,不改变失败语义。
 */
const POOL_MODEL_QODER_TIMEOUT_MS = 60_000
const poolModelCache = new Map<string, UserPoolModelCacheEntry>()
const poolProviderCatalogCache = new Map<string, ProviderCatalogCacheEntry>()
const providerCatalogRefreshInflight = new Map<string, Promise<void>>()
/** 共享目录缓存跨实例同步最小间隔:fast 档每个请求都会读,不能每次打 Redis */
const POOL_PROVIDER_CATALOG_SHARED_SYNC_MIN_INTERVAL_MS = 2000
const POOL_PROVIDER_CATALOG_SHARED_WARN_INTERVAL_MS = 60_000
let providerCatalogPersistenceOverride: PoolProviderCatalogPersistence | null = null
let providerCatalogPersistenceDefault: PoolProviderCatalogPersistence | null | undefined
let providerCatalogPersistChain: Promise<void> = Promise.resolve()
let providerCatalogSyncInflight: Promise<void> | null = null
let providerCatalogLastSyncAt = 0
let providerCatalogPersistWarnAt = 0

async function resolveProviderCatalogPersistence(): Promise<PoolProviderCatalogPersistence | null> {
  if (providerCatalogPersistenceOverride) return providerCatalogPersistenceOverride
  // 单测默认不碰共享存储(需要测跨实例行为的用例显式注入替身,避免用例间串结论)。
  if (process.env.NODE_ENV === 'test') return null
  if (providerCatalogPersistenceDefault !== undefined) return providerCatalogPersistenceDefault
  try {
    const { createRedisPoolProviderCatalogPersistence } = await import(
      './relay-pool-provider-catalog-store.js'
    )
    providerCatalogPersistenceDefault = createRedisPoolProviderCatalogPersistence()
  } catch (err) {
    providerCatalogPersistenceDefault = null
    logger.warn('[relay-account-pool] 共享上游清单存储初始化失败,仅用进程内缓存', {
      error: errorMessage(err),
    })
  }
  return providerCatalogPersistenceDefault
}

function serializeProviderCatalogEntry(entry: ProviderCatalogCacheEntry): string {
  return JSON.stringify({
    v: 1,
    expiresAt: entry.expiresAt,
    ok: entry.ok,
    ids: entry.ids,
    fetchedAt: entry.fetchedAt,
  })
}

/** 解析共享快照:字段损坏/非成功结论/过期一律忽略,绝不把垃圾数据当已验证清单。 */
function parseSharedProviderCatalogEntry(
  raw: string,
  now = Date.now(),
): ProviderCatalogCacheEntry | null {
  try {
    const body = JSON.parse(raw) as Record<string, unknown>
    if (!body || body.v !== 1 || body.ok !== true) return null
    if (typeof body.expiresAt !== 'number' || !Number.isFinite(body.expiresAt)) return null
    if (typeof body.fetchedAt !== 'number' || !Number.isFinite(body.fetchedAt)) return null
    if (body.expiresAt <= now || !Array.isArray(body.ids)) return null
    const ids = body.ids.filter((id): id is string => typeof id === 'string' && id.trim() !== '')
    if (ids.length !== body.ids.length) return null
    return {
      expiresAt: body.expiresAt,
      ok: true,
      ids: [...new Set(ids)],
      fetchedAt: body.fetchedAt,
    }
  } catch {
    return null
  }
}

function enqueueProviderCatalogPersist(
  providerCode: string,
  entry: ProviderCatalogCacheEntry,
): void {
  const raw = serializeProviderCatalogEntry(entry)
  providerCatalogPersistChain = providerCatalogPersistChain
    .then(async () => {
      const store = await resolveProviderCatalogPersistence()
      if (!store) return
      if (store.saveIfNewer) await store.saveIfNewer(providerCode, raw, entry.fetchedAt)
      else await store.save(providerCode, raw)
    })
    .catch((err: unknown) => {
      const now = Date.now()
      if (now - providerCatalogPersistWarnAt < POOL_PROVIDER_CATALOG_SHARED_WARN_INTERVAL_MS) return
      providerCatalogPersistWarnAt = now
      logger.warn('[relay-account-pool] 共享上游清单写入失败,本实例内存继续生效', {
        error: errorMessage(err),
      })
    })
}

/** 等待已排队的共享快照写入落完(预热收尾/测试用;Redis 故障时吞掉不抛)。 */
export async function flushPoolProviderCatalogCachePersistence(): Promise<void> {
  await providerCatalogPersistChain.catch(() => undefined)
}

/**
 * 从共享 Redis 同步各平台最近一次成功上游清单(2027-01-01 立)。
 * 新实例/待命实例转正首屏即可拿到活跃色已经验证过的清单,不再等本进程预热完成才有模型。
 * 只接受 fetchedAt 比本进程更新的有效快照;读不到静默保持进程内缓存,绝不阻断选择器。
 */
export async function syncPoolProviderCatalogCacheFromShared(
  opts: { force?: boolean } = {},
): Promise<void> {
  const now = Date.now()
  if (
    !opts.force &&
    now - providerCatalogLastSyncAt < POOL_PROVIDER_CATALOG_SHARED_SYNC_MIN_INTERVAL_MS
  ) {
    return
  }
  if (providerCatalogSyncInflight) return providerCatalogSyncInflight
  providerCatalogSyncInflight = (async () => {
    try {
      const store = await resolveProviderCatalogPersistence()
      if (!store) return
      const all = await store.loadAll()
      providerCatalogLastSyncAt = Date.now()
      if (!all) return
      for (const [providerCode, raw] of Object.entries(all)) {
        if (typeof raw !== 'string') continue
        const entry = parseSharedProviderCatalogEntry(raw)
        if (!entry) continue
        const local = poolProviderCatalogCache.get(providerCode)
        if (local && local.fetchedAt > entry.fetchedAt) continue
        poolProviderCatalogCache.set(providerCode, entry)
      }
    } catch (err) {
      providerCatalogLastSyncAt = Date.now()
      const stamp = Date.now()
      if (stamp - providerCatalogPersistWarnAt >= POOL_PROVIDER_CATALOG_SHARED_WARN_INTERVAL_MS) {
        providerCatalogPersistWarnAt = stamp
        logger.warn('[relay-account-pool] 读取共享上游清单失败,继续用本进程缓存', {
          error: errorMessage(err),
        })
      }
    } finally {
      providerCatalogSyncInflight = null
    }
  })()
  return providerCatalogSyncInflight
}

/** 记录一次真实成功的上游清单结论(仅 ok=true 才覆盖,失败不污染上一份好结论) */
function rememberProviderCatalogCache(
  providerCode: string,
  info: { ok: boolean; ids: string[] },
): void {
  if (!info.ok) return
  const now = Date.now()
  const entry: ProviderCatalogCacheEntry = {
    expiresAt: now + POOL_PROVIDER_CATALOG_CACHE_TTL_MS,
    ok: true,
    ids: [...new Set(info.ids)],
    fetchedAt: now,
  }
  poolProviderCatalogCache.set(providerCode, entry)
  enqueueProviderCatalogPersist(providerCode, entry)
}

/** 测试专用:清空号池目录缓存,避免用例间串结论 */
export function resetPoolModelCatalogCachesForTest(): void {
  poolModelCache.clear()
  poolProviderCatalogCache.clear()
  providerCatalogRefreshInflight.clear()
  providerCatalogSyncInflight = null
  providerCatalogLastSyncAt = 0
  providerCatalogPersistenceOverride = null
  providerCatalogPersistChain = Promise.resolve()
  providerCatalogPersistWarnAt = 0
}

/** 测试专用:只清进程内共享目录缓存(模拟蓝绿切到一个全新实例),保留注入的共享存储。 */
export function resetPoolProviderCatalogMemoryForTest(): void {
  poolProviderCatalogCache.clear()
  providerCatalogSyncInflight = null
  providerCatalogLastSyncAt = 0
}

/** 测试专用:注入跨实例共享目录存储替身;传 null 恢复默认。 */
export function setPoolProviderCatalogPersistenceForTest(
  store: PoolProviderCatalogPersistence | null,
): void {
  providerCatalogPersistenceOverride = store
}

/** 上游模型 id → 选择器 id:`<平台>/<上游名>`(已带同前缀则不重复拼,qoder 的登记形态即如此) */
function toPoolModelId(providerCode: string, upstreamId: string): string {
  const id = upstreamId.trim()
  if (id.startsWith(`${providerCode}/`)) return id
  return `${providerCode}/${id}`
}

/**
 * 单平台上游清单。永不抛。ok 语义(连通过滤的交集判据,逐路径核实):
 * - ok=true:成功拿到上游清单 —— 含「明确报空」(detailed.ok 且 models 为空数组:
 *   该号确实没模型,预置行应被交集隐藏);
 * - ok=false:取不到(无适配器 / 两个清单接口都没有 / 超时 / 上游拒收 / 异常)——
 *   「取不到 ≠ 没模型」,预置照出,只是这一轮没拿到。
 */
async function fetchUpstreamModelIds(
  providerCode: RelayProviderCode,
  row: AiRelayAccountPool,
): Promise<{ ok: boolean; ids: string[] }> {
  try {
    // 注册是幂等的;这里自己兜一次 —— 清单接口可能在 worker 之外(仅 API 进程)被首次调用,
    // 不依赖「worker 已启动」这个隐含前提,否则适配器表为空会静默返回零模型。
    const [{ getRelayAdapter }, { registerAllRelayAdapters }] = await Promise.all([
      import('./relay-upstream-adapters.js'),
      import('./upstream-adapters/index.js'),
    ])
    registerAllRelayAdapters()
    const adapter = getRelayAdapter(providerCode)
    if (!adapter) return { ok: false, ids: [] }
    const ctx = { row, credentials: decryptAccountCredentials(row) }
    // 生命周期调用与 chat 同出口 IP(同号同代理,避免 IP 漂移触发风控)
    const opts = { proxyUrl: row.proxyUrl ? resolveAccountProxyUrl(row.proxyUrl) : null }
    const task = async (): Promise<{ ok: boolean; ids: string[] } | null> => {
      if (adapter.listModelsDetailed) {
        const detailed = await adapter.listModelsDetailed(ctx, opts)
        // 上游明确报"取不到"(ok=false,如鉴权失败/网络异常)⇒ 直接判 ok=false,不回落 listModels。
        // 回落会把 listModels 的"失败返空"冒充成"明确报空"(ok=true,ids=[]),令同步器/discovery
        // 误以为该号真没模型 —— 与本法 :2437 的语义定义相悖。仅 detailed.ok=false 时生效;
        // detailed.ok=true 但 models 非数组/全被清洗掉的,仍回落旧接口(兼容解析漂移)。
        if (detailed.ok === false) return { ok: false, ids: [] }
        if (detailed.ok && Array.isArray(detailed.models)) {
          const ids = detailed.models
            .map((m) => m.id ?? m.name)
            .map((s) => (typeof s === 'string' ? s.trim() : ''))
            .filter((s) => s !== '')
          if (ids.length > 0) return { ok: true, ids }
          // 上游明确报空 = 拿到清单(该号确实没模型),不回落
          if (detailed.models.length === 0) return { ok: true, ids: [] }
          // 有条目但全被清洗掉:视为没拿到有效清单,继续回落旧接口
        }
      }
      if (adapter.listModels) {
        // listModels 无成败标志:能正常返回即视为拿到清单(空数组=明确报空)
        const list = await adapter.listModels(ctx, opts)
        return { ok: true, ids: list.map((s) => s.trim()).filter((s) => s !== '') }
      }
      return null
    }
    const timeoutMs =
      providerCode === 'qoder' ? POOL_MODEL_QODER_TIMEOUT_MS : POOL_MODEL_UPSTREAM_TIMEOUT_MS
    const timeout = new Promise<null>((resolve) => {
      const timer = setTimeout(() => resolve(null), timeoutMs)
      timer.unref?.()
    })
    const raced = await Promise.race([task().catch(() => null), timeout])
    if (!raced) return { ok: false, ids: [] }
    // 透传 task 的 ok(2026-11-25 根治):detailed.ok=false 时 task 返回 {ok:false},
    // 此前无条件包成 ok=true ⇒ "取不到"被冒充"明确空清单",fail-closed 的交集判据
    // 据此把该平台全部预置模型当「上游已下架」隐藏(qoder CLI 未登录时整家消失即此因)。
    return { ok: raced.ok, ids: [...new Set(raced.ids)] }
  } catch {
    return { ok: false, ids: [] }
  }
}

/**
 * 一次上游清单探测最多消耗的候选号数(2026-11-25 立)。
 * 健康号优先排序后逐个试;上限防止一枚号的坏 cookie 把选择器拖到十几秒。
 * 实测 doubao 10 枚号里有的 cookie 损坏、trae 17 枚里有的会话失效 —— 选第一枚
 * 撞上坏号就整平台 fail-closed 隐藏,尽管同平台其他号完全可用。
 */
const POOL_MODEL_PROBE_MAX_ACCOUNTS = 3

/**
 * 候选号健康度排序(好号优先):健康 > 非 down,cred_version 高优先,票面新优先。
 * 只排传入的可调度号,不改变归属;纯粹决定"先拿哪枚号去试清单"。
 */
export function sortModelProbeAccounts(rows: AiRelayAccountPool[]): AiRelayAccountPool[] {
  return [...rows].sort((a, b) => {
    const healthyDelta =
      (b.healthStatus === 'healthy' ? 1 : 0) - (a.healthStatus === 'healthy' ? 1 : 0)
    if (healthyDelta !== 0) return healthyDelta
    const credDelta = (b.credVersion ?? 0) - (a.credVersion ?? 0)
    if (credDelta !== 0) return credDelta
    const aExp = a.tokenExpiresAt instanceof Date ? a.tokenExpiresAt.getTime() : 0
    const bExp = b.tokenExpiresAt instanceof Date ? b.tokenExpiresAt.getTime() : 0
    return bExp - aExp
  })
}

/**
 * 2027-01-01:清单探测候选把正在共享冷却(通用冷却/额度冷却)的号排到非冷却号之后。
 * 清单接口本身是只读的,冷却号并非一律不可用(全冷却时仍保留探测机会),但同一平台
 * 同时存在好号与冷却号时,不能让排序靠前的冷却号占满 3 个探测名额,否则上游一拒
 * 整家平台就因拿不到清单而被 fail-closed 隐藏。纯函数,保持两组内各自原有顺序。
 */
export function prioritizeNonCoolingModelProbeAccounts<T extends { id: string }>(
  rows: T[],
  cooling: {
    account: ReadonlyMap<string, number>
    credit: ReadonlyMap<string, number>
  },
): T[] {
  const warm: T[] = []
  const cooled: T[] = []
  for (const row of rows) {
    if (cooling.account.has(row.id) || cooling.credit.has(row.id)) cooled.push(row)
    else warm.push(row)
  }
  return [...warm, ...cooled]
}

/** 健康度排序 + 非冷却优先;冷却表读不到时退回原健康度排序,绝不因辅助排序阻断清单探测。 */
async function orderModelProbeAccountsWithCooldown(
  rows: AiRelayAccountPool[],
): Promise<AiRelayAccountPool[]> {
  const sorted = sortModelProbeAccounts(rows)
  try {
    const { getAccountsCooldownState } = await import('./relay-account-shared-state.js')
    const cooling = await getAccountsCooldownState(rows.map((row) => row.id))
    return prioritizeNonCoolingModelProbeAccounts(sorted, cooling)
  } catch {
    return sorted
  }
}

/**
 * 跨候选号拉清单:健康且非冷却的号优先,逐个试到成功或明确空清单为止(2026-11-25 立)。
 *
 * 根因:清单语义与"具体哪枚号"无关,但号的凭据/会话质量参差 —— 同一平台选到坏 cookie
 * (doubao)/失效会话(trae)的号会 ok=false,而别的号能正常拿到清单。此前只取第一枚,
 * 撞上坏号 ⇒ 整平台 fail-closed 隐藏,尽管好号就在同一个号池里。改为逐个试。
 *
 * 纪律:
 * - 某枚 ok=true(含明确空清单 ids=[])即视为成功并停止 —— 不拿别的号覆盖"上游确实没模型";
 * - 全部候选都 ok=false 才返回 ok=false(「取不到 ≠ 没模型」,调用方据此整块跳过、不判下架);
 * - 永不抛(单枚失败由 fetchUpstreamModelIds 吞掉)。
 */
async function fetchUpstreamModelIdsAcrossAccounts(
  providerCode: RelayProviderCode,
  rows: AiRelayAccountPool[],
): Promise<{ ok: boolean; ids: string[] }> {
  const orderedRows = await orderModelProbeAccountsWithCooldown(rows)
  for (const row of orderedRows.slice(0, POOL_MODEL_PROBE_MAX_ACCOUNTS)) {
    const r = await fetchUpstreamModelIds(providerCode, row)
    if (r.ok) return r
  }
  return { ok: false, ids: [] }
}

/**
 * 按平台现拉上游模型清单(2026-11-18 立,供模型目录自动同步腿复用)。
 *
 * 与 listUserPoolModels 同一份判据 fetchUpstreamModelIds(§0.6 不各写一份适配器调用):
 * 内部按健康度逐个试可调度号(见 fetchUpstreamModelIdsAcrossAccounts),清单语义与哪枚号无关。
 * 平台非中继 / 无可调度号 ⇒ ok=false(调用方据此整块跳过,绝不据此判下架)。
 */
export async function fetchUpstreamModelIdsForProvider(
  providerCode: RelayProviderCode,
): Promise<{ ok: boolean; ids: string[] }> {
  const { accountSchedulableCondition } = await import('./relay-account-pool-scheduler.js')
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(and(eq(aiRelayAccountPool.providerCode, providerCode), accountSchedulableCondition()))
  if (rows.length === 0) return { ok: false, ids: [] }
  const info = await fetchUpstreamModelIdsAcrossAccounts(providerCode, rows)
  if (info.ok) rememberProviderCatalogCache(providerCode, info)
  return info
}

/** 单平台共享清单刷新单飞:避免启动预热与同步任务同时反复打同一上游 */
function refreshProviderCatalogSingleFlight(providerCode: RelayProviderCode): Promise<void> {
  const existing = providerCatalogRefreshInflight.get(providerCode)
  if (existing) return existing
  const task = fetchUpstreamModelIdsForProvider(providerCode)
    .then(() => undefined)
    .catch(() => undefined)
    .finally(() => {
      providerCatalogRefreshInflight.delete(providerCode)
    })
  providerCatalogRefreshInflight.set(providerCode, task)
  return task
}

/**
 * 启动预热:对全部「有可调度号」的中继平台拉一轮上游清单写入共享缓存。
 * 选择器 fast 档只读已验证缓存(缺失即 fail-closed 隐藏,不再把未验证预置行冒充健康),
 * 因此进程启动或蓝绿切换后必须先跑这一轮,否则首屏会暂时看不到号池行。
 * 永不抛,失败时由 15 分钟模型同步任务继续回填。
 */
export async function warmRelayPoolProviderCatalogCache(
  opts: { refreshBeforeExpiryMs?: number } = {},
): Promise<void> {
  const refreshBeforeExpiryMs = Math.max(0, opts.refreshBeforeExpiryMs ?? 0)
  // 先吸收其他实例已写入的共享快照:待命实例/重启实例不必重复打上游,也避免把旧清单覆盖上去。
  await syncPoolProviderCatalogCacheFromShared({ force: true })
  let rows: Array<{ providerCode: string | null }> = []
  try {
    const { accountSchedulableCondition } = await import('./relay-account-pool-scheduler.js')
    rows = await dbRead
      .select({ providerCode: aiRelayAccountPool.providerCode })
      .from(aiRelayAccountPool)
      .where(and(eq(aiRelayAccountPool.isEnabled, true), accountSchedulableCondition()))
  } catch (err) {
    logger.warn(`[relay-account-pool] 预热号池上游目录失败(读账号表): ${errorMessage(err)}`)
    return
  }
  const providers = [
    ...new Set(
      rows
        .map((row) => row.providerCode)
        .filter(
          (code): code is RelayProviderCode =>
            typeof code === 'string' && isRelayProviderCode(code),
        ),
    ),
  ]
  await Promise.all(
    providers.map(async (code) => {
      const cached = poolProviderCatalogCache.get(code)
      if (cached && cached.expiresAt - Date.now() > refreshBeforeExpiryMs) return
      await refreshProviderCatalogSingleFlight(code)
    }),
  )
  // 预热完成的判据包含共享快照已落 Redis:待命实例转正后其他新实例也能立即读到这一轮结果。
  await flushPoolProviderCatalogCachePersistence()
}

/**
 * 周期预热共享目录(每个 API 实例各自持有进程内缓存,活跃色与待命色都必须持续保鲜)。
 * - 只读账号表 + 上游清单,不写库;单飞防重入,失败留待下一拍/同步任务重试。
 * - 待命色转正时缓存已是近 20 分钟内的真实探测快照,不会因 30 分钟 TTL 过期而首屏缺号。
 * - 覆盖被 15 分钟同步跳过的仅发现表平台(如 qwenwork)与同步临时失败的平台。
 */
export function startRelayPoolProviderCatalogWarmScheduler(): void {
  if (poolCatalogWarmTimer) return
  poolCatalogWarmTimer = setInterval(() => {
    void warmRelayPoolProviderCatalogCache({
      refreshBeforeExpiryMs: POOL_PROVIDER_CATALOG_REFRESH_BEFORE_EXPIRY_MS,
    }).catch((err: unknown) => {
      logger.warn(`[relay-account-pool] 周期预热号池上游目录失败: ${errorMessage(err)}`)
    })
  }, POOL_PROVIDER_CATALOG_WARM_INTERVAL_MS)
  poolCatalogWarmTimer.unref?.()
}

export function stopRelayPoolProviderCatalogWarmScheduler(): void {
  if (!poolCatalogWarmTimer) return
  clearInterval(poolCatalogWarmTimer)
  poolCatalogWarmTimer = null
}

/** 上游模型富条目(带能力元数据;2026-12-07 立,补「类型层丢能力」根因) */
export interface UpstreamModelDetail {
  id: string
  name?: string
  pointsMultiplier?: number
  contextLength?: number
  maxOutputTokens?: number
  supportsVision?: boolean
  supportsToolCall?: boolean
  rawMetadata?: Record<string, unknown>
}

/**
 * 按平台拉上游模型富清单(2026-12-07 立)。
 *
 * 与 fetchUpstreamModelIdsForProvider 同一份候选号选择判据(schedulable + 健康度排序 +
 * 最多试 POOL_MODEL_PROBE_MAX_ACCOUNTS 枚),区别只在于**保留适配器 detailed 返回的
 * 能力字段**,不再只取 id。平台无 listModelsDetailed 时降级为纯 id(能力字段缺省,
 * 消费方按未知处理,不编造)。
 *
 * 永不抛;ok=false 语义同 fetchUpstreamModelIds(取不到 ≠ 没模型)。
 */
export async function fetchUpstreamModelsDetailedForProvider(
  providerCode: RelayProviderCode,
): Promise<{ ok: boolean; models: UpstreamModelDetail[] }> {
  // 2026-12-20:清单是资源面、不消耗对话配额,不再被「额度耗尽/冷却/degraded」挡住。
  // 只要账号启用就允许作为目录探测候选(健康号仍排最前),否则像 opencode/raccoon
  // 这种仅有的号一进冷却,整平台元数据就永远停在旧值。
  const rows = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(
      and(
        eq(aiRelayAccountPool.providerCode, providerCode),
        eq(aiRelayAccountPool.isEnabled, true),
      ),
    )
  if (rows.length === 0) return { ok: false, models: [] }

  const [{ getRelayAdapter }, { registerAllRelayAdapters }] = await Promise.all([
    import('./relay-upstream-adapters.js'),
    import('./upstream-adapters/index.js'),
  ])
  registerAllRelayAdapters()
  const adapter = getRelayAdapter(providerCode)
  if (!adapter) return { ok: false, models: [] }

  const timeoutMs =
    providerCode === 'qoder' ? POOL_MODEL_QODER_TIMEOUT_MS : POOL_MODEL_UPSTREAM_TIMEOUT_MS

  for (const row of (await orderModelProbeAccountsWithCooldown(rows)).slice(
    0,
    POOL_MODEL_PROBE_MAX_ACCOUNTS,
  )) {
    const ctx = { row, credentials: decryptAccountCredentials(row) }
    const opts = { proxyUrl: row.proxyUrl ? resolveAccountProxyUrl(row.proxyUrl) : null }
    const task = async (): Promise<{ ok: boolean; models: UpstreamModelDetail[] } | null> => {
      if (adapter.listModelsDetailed) {
        const detailed = await adapter.listModelsDetailed(ctx, opts)
        if (detailed.ok === false) return { ok: false, models: [] }
        if (detailed.ok && Array.isArray(detailed.models)) {
          const mapped: UpstreamModelDetail[] = detailed.models
            .map((m) => {
              const id = (m.id ?? m.name ?? '').trim()
              if (!id) return null
              const out: UpstreamModelDetail = { id }
              const displayName = (m.name ?? '').trim()
              if (displayName && displayName !== id) out.name = displayName
              if (
                typeof m.pointsMultiplier === 'number' &&
                Number.isFinite(m.pointsMultiplier) &&
                m.pointsMultiplier >= 0
              ) {
                out.pointsMultiplier = m.pointsMultiplier
              }
              if (typeof m.contextLength === 'number' && m.contextLength > 0) out.contextLength = m.contextLength
              if (typeof m.maxOutputTokens === 'number' && m.maxOutputTokens > 0) out.maxOutputTokens = m.maxOutputTokens
              if (typeof m.supportsVision === 'boolean') out.supportsVision = m.supportsVision
              if (typeof m.supportsToolCall === 'boolean') out.supportsToolCall = m.supportsToolCall
              if (m.rawMetadata && typeof m.rawMetadata === 'object') out.rawMetadata = m.rawMetadata
              return out
            })
            .filter((x): x is UpstreamModelDetail => x !== null)
          if (mapped.length > 0) return { ok: true, models: mapped }
          if (detailed.models.length === 0) return { ok: true, models: [] }
        }
      }
      if (adapter.listModels) {
        const list = await adapter.listModels(ctx, opts)
        const models = list.map((s) => s.trim()).filter((s) => s !== '').map((id) => ({ id }))
        return { ok: true, models }
      }
      return null
    }
    const timeout = new Promise<null>((resolve) => {
      const timer = setTimeout(() => resolve(null), timeoutMs)
      timer.unref?.()
    })
    try {
      const raced = await Promise.race([task().catch(() => null), timeout])
      if (raced && raced.ok) {
        rememberProviderCatalogCache(providerCode, {
          ok: true,
          ids: raced.models.map((m) => m.id),
        })
        return raced
      }
    } catch {
      // 单枚失败继续下一枚
    }
  }
  return { ok: false, models: [] }
}

/**
 * 选择器过滤判定(纯函数,可单测):返回模型的隐藏原因,null = 可显示。
 * - upstreamSet=null:该平台本轮没拿到上游清单(ok=false)——「取不到 ≠ 没模型」,不做交集;
 * - 'intersection':上游明确报了清单且不含此模型(登记行已下架的预置);
 * - 'down':号池模型级健康有明确死亡结论(relay-pool-model-health,被动 404 信号)。
 * 判据任何异常都退化为「不过滤」(fail-open,绝不让选择器打不开)。
 */
export function poolModelHiddenReason(
  providerCode: string,
  modelId: string,
  upstreamSet: ReadonlySet<string> | null,
): 'intersection' | 'down' | null {
  try {
    if (
      upstreamSet !== null &&
      !upstreamSet.has(normalizePoolUpstreamModelId(providerCode, modelId))
    ) {
      return 'intersection'
    }
    if (isModelDown(providerCode, modelId)) return 'down'
    return null
  } catch {
    return null
  }
}

/**
 * 当前登录用户的号池能被对话链路用到的模型清单。
 *
 * 归属面(2026-12-03 收口):
 * - includeOpsPool=true = 对话可用面:本人池 ∪ 运营池 ∪ 他人共享到运营池;
 * - includeOpsPool=false = 旧「我的号池」管理面:只列本人池。
 * 线上号池以运营池/共享池为主;统一目录与发送判定都必须列全转发器实际会选的号,
 * 否则用户看得见的清单 < 发送时能用的通道,模型选择器会漏行。
 *
 * 口径(用户 2026-11-10 定档):预置为主 + 上游刷新为辅 ——
 * 预置 = 该平台在 ai_model_config 的启用模型行(有展示名、有定价,请求天然命中反查);
 * 上游 = 适配器 listModels 现拉(补上尚未登记的模型,靠 `<平台>/<名>` 前缀反查)。
 * 同 id 预置优先(展示名/定价更可信),上游只补缺。
 * 2026-11-23:每条都按模型 id 推断 pointsMultiplier(与真实扣分同源),
 * 不再让号池模型在展示侧默认为免费。
 *
 * 只读 + 不抛:任何一段失败都退化为"少几条模型",绝不让选择器打不开。
 */
export async function listUserPoolModels(
  userId: string,
  opts: {
    refresh?: boolean
    includeOpsPool?: boolean
    splitScopes?: boolean
    fast?: boolean
    /** false=只返回日常基准倍率(统一目录随后对整组统一应用一次活动折扣,避免重复打折) */
    applyPromotion?: boolean
  } = {},
): Promise<UserPoolModelItem[]> {
  const applyPromotion = opts.applyPromotion !== false
  const { accountSchedulableCondition } = await import('./relay-account-pool-scheduler.js')
  const includeOpsPool = opts.includeOpsPool ?? opts.splitScopes ?? false
  // 归属面与转发器 selectAccountCandidates 对齐(2026-12-03 收口):
  // - includeOpsPool=true = 对话可用面:本人池 ∪ 运营池(owner_user_id IS NULL)∪ 他人共享到运营池;
  // - includeOpsPool=false = 旧「我的号池」管理面:只列本人池。
  // 线上号池绝大多数是运营池/共享池;新统一目录必须列全转发器实际会选的号,
  // 否则用户看得见的清单 < 发送时能用的通道,模型选择器会漏行。
  const ownerCond = includeOpsPool
    ? or(
        eq(aiRelayAccountPool.ownerUserId, userId),
        isNull(aiRelayAccountPool.ownerUserId),
        eq(aiRelayAccountPool.sharedToOps, true),
      )
    : eq(aiRelayAccountPool.ownerUserId, userId)
  const accounts = await dbRead
    .select()
    .from(aiRelayAccountPool)
    .where(and(ownerCond, accountSchedulableCondition()))
    .orderBy(aiRelayAccountPool.providerCode)
  if (accounts.length === 0) return []
  // 选择器过滤判据前先同步 Redis 共享 down 态:重启/蓝绿切换/另一实例写下的结论立即生效。
  await syncPoolModelHealthFromSharedState()

  // 每平台保留全部可调度号:清单语义是「这平台有哪些模型」,与具体哪枚号无关,
  // 但号的凭据/会话质量参差(2026-11-25: doubao 坏 cookie / trae 失效会话实测),
  // 拉清单时按健康度逐个试(见 fetchUpstreamModelIdsAcrossAccounts),好号自动顶上坏号。
  // count 仍记该平台可调度号总数(给选择器做 accountCount 展示)。
  const byProvider = new Map<string, { rows: AiRelayAccountPool[]; count: number }>()
  /** 每平台按归属拆开后的可调度号数(2026-12-03):选择器「我的号池 / 运营池」两档的口径 */
  const scopeCounts = new Map<string, { personal: number; ops: number }>()
  for (const row of accounts) {
    const hit = byProvider.get(row.providerCode)
    if (hit) {
      hit.count += 1
      hit.rows.push(row)
    } else byProvider.set(row.providerCode, { rows: [row], count: 1 })
    const scoped = scopeCounts.get(row.providerCode) ?? { personal: 0, ops: 0 }
    if (row.ownerUserId === userId) scoped.personal += 1
    if (row.ownerUserId === null || row.sharedToOps === true) scoped.ops += 1
    scopeCounts.set(row.providerCode, scoped)
  }
  /** 缓存键与读取处同形:拆档只影响输出行,不改变上游清单口径;
   *  运营池/共享池的探测结果必须与 `includeOpsPool` 共用同一把 `ops` 键,
   *  否则 `/api/account-pool/models` 刚暖好的缓存,`/api/chat/models` 走 `both` 键仍要
   *  对每个平台重新拉一遍上游,3.5s 预算内必超时,整份号池目录被丢成 0 行。 */
  const cacheMode = includeOpsPool ? 'ops' : 'me'

  const providers = [...byProvider.keys()]
  const [pointsOverrides, activePromotions, tokenCostPer1k] = await Promise.all([
    loadPointsMultiplierOverrides(),
    applyPromotion ? getActivePointsPromotions() : Promise.resolve([]),
    applyPromotion ? loadTokenCostPer1kMap() : Promise.resolve(new Map<string, number>()),
  ])
  // 预置:一次查全(避免 12 次往返),按平台+模型名排序保证输出稳定
  const presetRows = await dbRead
    .select({
      providerCode: aiModelConfig.providerCode,
      modelId: aiModelConfigModels.modelId,
      displayName: aiModelConfigModels.displayName,
      pointsMultiplier: aiModelConfigModels.pointsMultiplier,
      contextLength: aiModelConfigModels.contextLength,
      inputPricePer1k: aiModelConfigModels.inputPricePer1k,
      outputPricePer1k: aiModelConfigModels.outputPricePer1k,
    })
    .from(aiModelConfigModels)
    .innerJoin(aiModelConfig, eq(aiModelConfigModels.configId, aiModelConfig.id))
    .where(
      and(
        inArray(aiModelConfig.providerCode, providers),
        eq(aiModelConfig.enabled, true),
        or(isNull(aiModelConfigModels.enabled), eq(aiModelConfigModels.enabled, true)),
      ),
    )
    .orderBy(aiModelConfig.providerCode, aiModelConfigModels.modelId)

  const presetByProvider = new Map<
    string,
    Array<{
      id: string
      name: string
      pointsMultiplier: string
      contextLength?: number
      inputPricePerMillion?: number
      outputPricePerMillion?: number
    }>
  >()
  /**
   * 上游补缺行按「裸模型名」回查平台登记元数据；歧义/缺省判定统一在
   * `buildPoolPresetBareMeta` 里,本处只消费。
   */
  const presetBareMeta = buildPoolPresetBareMeta(presetRows)
  for (const row of presetRows) {
    if (!row.modelId) continue
    const list = presetByProvider.get(row.providerCode) ?? []
    const meta = poolPresetMeta(row)
    list.push({
      id: row.modelId,
      name: row.displayName || row.modelId,
      pointsMultiplier: row.pointsMultiplier,
      ...meta,
    })
    presetByProvider.set(row.providerCode, list)
  }

  const upstreamByProvider = new Map<
    string,
    { ok: boolean; ids: string[]; fetchedAt: number; cacheWrite?: boolean }
  >()
  // fast 档(2026-12-13,2027-01-01 根治):只读已经真实探测过的缓存 ——
  // 先读本人的 10 分钟缓存,再读全平台共享的 30 分钟上游清单缓存;没有任何已验证证据时
  // fail-closed 不出行,绝不伪造 ok=true/空清单冒充「已验证」,也不把空结论写回缓存
  // (旧实现会把 {ok:true, ids:[]} 写进 10 分钟缓存,导致随后发送端慢路径复核把整家号池
  // 模型全判「交集未命中」而返回 0 行)。慢路径/启动预热/15 分钟模型同步负责回填缓存。
  const fast = opts.fast === true
  if (!fast) {
    // 发送端慢路径也会复核清单:先吸收共享 Redis 里其他实例刚验证过的成功快照,
    // 既可作为本轮上游取不到的兜底证据,也避免各用户缓存重复冷探测。
    await syncPoolProviderCatalogCacheFromShared()
    await Promise.all(
      [...byProvider.entries()].map(async ([code, hit]) => {
        const cacheKey = `${userId}:${cacheMode}:${code}`
        const cached = poolModelCache.get(cacheKey)
        // 只认成功结论缓存:旧版会把 ok=false(上游临时超时/取不到)也写进 10 分钟缓存,
        // 导致上游恢复后发送端慢路径仍拿失败结论把整家平台误隐藏。失败结论绝不缓存。
        if (!opts.refresh && cached && cached.ok && cached.expiresAt > Date.now()) {
          upstreamByProvider.set(code, {
            ok: true,
            ids: cached.upstreamIds,
            fetchedAt: cached.fetchedAt ?? Date.now(),
          })
          return
        }
        const fetchedAt = Date.now()
        const relayCode = isRelayProviderCode(code)
        const info = relayCode
          ? await fetchUpstreamModelIdsAcrossAccounts(code, hit.rows)
          : { ok: false, ids: [] as string[] }
        if (info.ok && relayCode) {
          rememberProviderCatalogCache(code, info)
          upstreamByProvider.set(code, { ...info, fetchedAt, cacheWrite: true })
          return
        }
        // 本轮上游取不到(临时超时/全部账号冷却等)不等于平台没模型:若共享缓存里还有
        // 未过期的真实成功清单,沿用它兜底,不让发送端慢路径把选择器里已验证的模型误判掉。
        const shared = relayCode ? poolProviderCatalogCache.get(code) : undefined
        if (shared && shared.ok && shared.expiresAt > Date.now()) {
          upstreamByProvider.set(code, {
            ok: true,
            ids: shared.ids,
            fetchedAt: shared.fetchedAt,
            cacheWrite: false,
          })
          return
        }
        upstreamByProvider.set(code, { ok: false, ids: [], fetchedAt, cacheWrite: false })
      }),
    )
  } else {
    // 蓝绿切流/重启后本进程可能刚启动:先从共享 Redis 吸收活跃色已验证过的清单,
    // 否则本进程预热完成前会因「本轮无清单证据」把整家平台的号池模型暂时隐藏。
    await syncPoolProviderCatalogCacheFromShared()
    for (const code of byProvider.keys()) {
      if (!isRelayProviderCode(code)) continue
      // 共享缓存只记真实 ok=true 的成功清单,由周期预热/各用户慢路径持续续期,比个人
      // 10 分钟快照更新;fast 档优先读它,新模型随下一次上游成功拉取立刻可见。
      const shared = poolProviderCatalogCache.get(code)
      if (shared && shared.expiresAt > Date.now()) {
        upstreamByProvider.set(code, {
          ok: shared.ok,
          ids: shared.ids,
          fetchedAt: shared.fetchedAt,
        })
        continue
      }
      const own = poolModelCache.get(`${userId}:${cacheMode}:${code}`)
      if (!opts.refresh && own && own.ok && own.expiresAt > Date.now()) {
        upstreamByProvider.set(code, {
          ok: true,
          ids: own.upstreamIds,
          fetchedAt: own.fetchedAt ?? Date.now(),
        })
      }
    }
  }

  // 连通过滤(2026-11-11 立,用户要求后端统一过滤号池腿):
  // a. 交集 —— ok=true 的平台,预置行不在上游清单(归一比对)即隐藏;ok=false 整块隐藏;
  // b. 健康 —— 号池模型级 down(被动 404 信号)的预置与上游条目都隐藏。
  const items: UserPoolModelItem[] = []
  let hiddenByIntersection = 0
  let hiddenByDown = 0
  let hiddenByUnverified = 0
  let hiddenByMergedAlias = 0
  for (const [code, hit] of byProvider) {
    const info = upstreamByProvider.get(code)
    // 2026-11-18 立(用户定档「所有模型必须实时验证」):没有已验证上游清单证据的平台整块不出。
    // fast 档同样遵守这条:没有缓存证据就隐藏,绝不把未验证预置行冒充健康。
    if (!info || !info.ok) {
      hiddenByUnverified += presetByProvider.get(code)?.length ?? 0
      continue
    }
    const verifiedAt = info.fetchedAt
    // 能走到这里 ⇒ 本轮确实拿到了该平台的上游清单,交集判据必然可用(不再有 null 面)
    const upstreamSet = new Set(info.ids.map((u) => normalizePoolUpstreamModelId(code, u)))
    const seen = new Set<string>()
    // 去重与交集同用归一判据:裸名/前缀名/大小写差异都是同一模型,不该出两条
    const seenNorm = new Set<string>()
    for (const preset of presetByProvider.get(code) ?? []) {
      if (seen.has(preset.id)) continue
      seen.add(preset.id)
      seenNorm.add(normalizePoolUpstreamModelId(code, preset.id))
      // 2026-12-22 李总定规:限免变体只作为我方内部成本优化,不再作为独立对外模型露出。
      if (isPoolFreeModelAlias(code, preset.id)) {
        hiddenByMergedAlias += 1
        continue
      }
      const hidden = poolModelHiddenReason(code, preset.id, upstreamSet)
      if (hidden === 'intersection') {
        hiddenByIntersection += 1
        continue
      }
      if (hidden === 'down') {
        hiddenByDown += 1
        continue
      }
      items.push({
        id: preset.id,
        name: preset.name,
        provider: code,
        accountCount: hit.count,
        bareModel: splitPoolModelId(code, preset.id).bareModel,
        source: 'preset',
        verified: true,
        verifiedAt,
        pointsMultiplier: (() => {
          const base = resolvePointsMultiplierWithOverride(
            preset.id,
            lookupPointsMultiplierForProvider(pointsOverrides, code, preset.id, preset.name) ??
              parsePointsMultiplierOverride(preset.pointsMultiplier),
          )
          const promo = applyPromotion
            ? selectActivePointsPromotion(activePromotions, preset.id, preset.name)
            : null
          return applyPromotionToMultiplier(
            base,
            promo?.discountMultiplier,
            lookupTokenCostPer1k(tokenCostPer1k, preset.id, preset.name, code),
          )
        })(),
        ...(preset.contextLength ? { contextLength: preset.contextLength } : {}),
        ...(preset.inputPricePerMillion !== undefined
          ? { inputPricePerMillion: preset.inputPricePerMillion }
          : {}),
        ...(preset.outputPricePerMillion !== undefined
          ? { outputPricePerMillion: preset.outputPricePerMillion }
          : {}),
      })
    }
    for (const upstreamId of info.ids) {
      const id = toPoolModelId(code, upstreamId)
      // 裸名与带前缀名都算重复:平台登记行可能就用裸名(trae 系),上游清单再报一次不该出两条
      if (
        seen.has(id) ||
        seen.has(upstreamId) ||
        seenNorm.has(normalizePoolUpstreamModelId(code, upstreamId))
      ) {
        continue
      }
      seen.add(id)
      seenNorm.add(normalizePoolUpstreamModelId(code, upstreamId))
      // 与预置同上:上游清单里冒出的限免别名不生成第二条对外模型。
      if (isPoolFreeModelAlias(code, upstreamId)) {
        hiddenByMergedAlias += 1
        continue
      }
      // 上游条目天然在清单集合内,交集免判,只过健康
      if (poolModelHiddenReason(code, upstreamId, upstreamSet) === 'down') {
        hiddenByDown += 1
        continue
      }
      const bareMeta = presetBareMeta.get(normalizePoolUpstreamModelId(code, upstreamId))
      items.push({
        id,
        name: upstreamId,
        provider: code,
        accountCount: hit.count,
        bareModel: splitPoolModelId(code, upstreamId).bareModel,
        source: 'upstream',
        verified: true,
        verifiedAt,
        pointsMultiplier: (() => {
          const base = resolvePointsMultiplierWithOverride(
            id,
            lookupPointsMultiplierForProvider(pointsOverrides, code, id),
          )
          const promo = applyPromotion
            ? selectActivePointsPromotion(activePromotions, id, upstreamId)
            : null
          return applyPromotionToMultiplier(
            base,
            promo?.discountMultiplier,
            lookupTokenCostPer1k(tokenCostPer1k, id, upstreamId, code),
          )
        })(),
        ...(bareMeta?.contextLength !== undefined ? { contextLength: bareMeta.contextLength } : {}),
        ...(bareMeta?.inputPricePerMillion !== undefined
          ? { inputPricePerMillion: bareMeta.inputPricePerMillion }
          : {}),
        ...(bareMeta?.outputPricePerMillion !== undefined
          ? { outputPricePerMillion: bareMeta.outputPricePerMillion }
          : {}),
      })
    }
    // 回写缓存:只存上游那一半(预置每次现读,登记变更立即生效);ok 随清单一起缓存,
    // 命中时沿用。仅真实拉取过上游的慢路径才写 —— fast 档只读缓存,绝不写回伪造结论。
    const cacheKey = `${userId}:${cacheMode}:${code}`
    if (info.cacheWrite) {
      if (poolModelCache.size >= POOL_MODEL_CACHE_MAX && !poolModelCache.has(cacheKey)) {
        const oldestKey = poolModelCache.keys().next().value
        if (oldestKey !== undefined) poolModelCache.delete(oldestKey)
      }
      poolModelCache.set(cacheKey, {
        expiresAt: Date.now() + POOL_MODEL_CACHE_TTL_MS,
        ok: info.ok,
        upstreamIds: info.ids,
        fetchedAt: info.fetchedAt,
      })
    }
  }
  // 2026-11-20 立:代次口径与平台目录对齐。
  // 此前本腿只有「上游交集 + down」两维,平台上还挂着的 kimi-k2.5 / glm-4.7 会原样出现在
  // 选择器默认区,而 /llm/models 里同一个模型早被 filter_frontier 摘掉。判据来自
  // ai-service(单一真相源),本层只消费:
  //   - hidden=true(命中过时清单)⇒ 不返回,与平台目录一致;
  //   - 其余带上 category/modelTier ⇒ legacy 由前端折叠进「历史模型」;
  //   - 判不了(classified === null)⇒ 原样返回,不隐藏也不标代次(fail-open,
  //     绝不把"没判定"当成"旧代"把用户自己的号池打空)。
  const classified = await classifyPoolModels(
    items.map((item) => ({ id: item.id, provider: item.provider })),
  )
  let finalItems: UserPoolModelItem[] = items
  let hiddenByLegacy = 0
  if (classified) {
    finalItems = []
    for (const item of items) {
      const cls = classified.get(poolModelClassKey(item.provider, item.id))
      if (!cls) {
        finalItems.push(item)
        continue
      }
      if (cls.hidden) {
        hiddenByLegacy += 1
        continue
      }
      finalItems.push({ ...item, category: cls.category, modelTier: cls.modelTier })
    }
  } else {
    logger.warn('[relay-account-pool] 模型代次判定不可用:号池照常返回(不隐藏、不标代次)')
  }

  /**
   * 2026-12-03 立:按归属拆档。同一平台的同一个模型,只要个人池与运营池都有号,
   * 就各出一行(poolScope 区分、accountCount 各记各的),选择器再按模型名聚回一行。
   * 不拆档的旧调用面(splitScopes 缺省)保持一条,零行为变化。
   */
  if (opts.splitScopes) {
    finalItems = finalItems.flatMap((item) => {
      const scoped = scopeCounts.get(item.provider) ?? { personal: 0, ops: 0 }
      const copies: UserPoolModelItem[] = []
      if (scoped.personal > 0) {
        copies.push({ ...item, poolScope: 'personal', accountCount: scoped.personal })
      }
      if (scoped.ops > 0) {
        copies.push({ ...item, poolScope: 'ops', accountCount: scoped.ops })
      }
      return copies
    })
  }

  const hiddenTotal =
    hiddenByIntersection + hiddenByDown + hiddenByUnverified + hiddenByLegacy + hiddenByMergedAlias
  if (hiddenTotal > 0) {
    logger.info(
      `[relay-account-pool] 模型选择器过滤: ${finalItems.length + hiddenTotal} → ${finalItems.length}` +
        ` (隐藏 ${hiddenTotal}:交集未命中 ${hiddenByIntersection} + down ${hiddenByDown}` +
        ` + 本轮无清单证据 ${hiddenByUnverified} + 过代次 ${hiddenByLegacy}` +
        ` + 限免别名并入 ${hiddenByMergedAlias})`,
    )
  }
  return finalItems
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
