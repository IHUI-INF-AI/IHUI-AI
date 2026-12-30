// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 账号池导入格式的纯解析与校验(零 IO / 零 DB)。
 *
 * 单一真相源:服务端导入(relay-account-pool-service)与 CLI 预检
 * (apps/api/scripts/relay-account-import-validate.ts)共用本文件的 JWT/Cookie 解析,
 * 不允许各自再抄一份 WebKit epoch 换算或 uid 提取。
 *
 * 边界:
 * - JWT **只解码不验签**,导入预检不是鉴权判定;
 * - 校验器只做本地结构/时效检查,不探测上游(账号是否可用交给健康检查);
 * - 报告绝不回显 token 明文,只给 uid / 到期时刻 / 指纹。
 */
import { asTrimmedString as cstr } from '@ihui/shared/utils/trim-string'
import { isRecord } from '@ihui/shared/utils/record-guard'

import { createHash } from 'node:crypto'
import { RELAY_PROVIDERS, type RelayProviderCode } from '@ihui/types'

/** 支持反代的第三方 AI IDE 平台词表已收口到 @ihui/types(本文件保留原导出名兼容调用方)。 */
export { RELAY_PROVIDERS, type RelayProviderCode }

export function isRelayProviderCode(v: string): v is RelayProviderCode {
  return (RELAY_PROVIDERS as readonly string[]).includes(v)
}

/** 导入接口单批上限(admin 路由与预检共用同一值,改这里路由同改) */
export const IMPORT_MAX_ACCOUNTS = 500
/** 临期阈值:导入预检把 24h 内到期单独点名 */
const IMPORT_EXPIRING_SOON_MS = 24 * 60 * 60 * 1000
/** WebKit epoch(1601-01-01)与 Unix epoch(1970-01-01)的毫秒差 */
const WEBKIT_EPOCH_OFFSET_MS = 11_644_473_600_000

// =============================================================================
// 手机号统一名判据(2026-10-28 立:号池统一命名规约 = 官方绑定手机号全号)
// =============================================================================

/** 大陆手机号全号形态(11 位,1[3-9] 开头) */
const CN_PHONE_RE = /^1[3-9]\d{9}$/
/**
 * 掩码手机号形态:前 3 位明文 + 2~8 个星 + 后 2~4 位明文。
 * Trae 会话实发 `180******69`(3+6*+2),通用形态 `138****5678`(3+4*+4)也认。
 */
const PHONE_MASK_RE = /^(\d{3})\*{2,8}(\d{2,4})$/

interface PhoneMaskShape {
  /** 掩码原文(如 180******69) */
  mask: string
  /** 明文前缀(前 3 位) */
  prefix: string
  /** 明文后缀(后 2~4 位) */
  suffix: string
}

/** 是不是全号形态手机号 */
export function isFullPhone(v: string): boolean {
  return CN_PHONE_RE.test(v)
}

/** 识别掩码手机号;不是掩码形态 → null */
export function detectPhoneMask(v: string): PhoneMaskShape | null {
  const m = PHONE_MASK_RE.exec(v)
  if (!m) return null
  return { mask: v, prefix: m[1]!, suffix: m[2]! }
}

/** 全号是否归位到掩码(前缀 + 后缀都吻合) */
export function phoneMatchesMask(phone: string, maskShape: PhoneMaskShape): boolean {
  return phone.startsWith(maskShape.prefix) && phone.endsWith(maskShape.suffix)
}

/**
 * 从号池行里取「可长期带回全号」的手机号(2026-12-31 立,根治「重登要手机号时只剩
 * 脱敏号、历史全号查不回来」的事故)。
 *
 * 读位优先级:extraMetadata.phone(独立持久字段,不随 name 改名/重导入丢失) →
 * name 本身是 11 位全号(历史行没有 metadata.phone 时的兼容读位)。两处都取不到才 null,
 * 绝不再把脱敏号或 #序号当成可回带的全号。
 */
export function durableFullPhoneOf(input: {
  name?: unknown
  extraMetadata?: unknown
}): string | null {
  const meta =
    input.extraMetadata &&
    typeof input.extraMetadata === 'object' &&
    !Array.isArray(input.extraMetadata)
      ? (input.extraMetadata as Record<string, unknown>)
      : {}
  const stored = cstr(meta['phone'])
  if (stored && isFullPhone(stored)) return stored
  const name = cstr(input.name)
  if (name && isFullPhone(name)) return name
  return null
}

// =============================================================================
// 号池统一名判定(手机号优先,O66 单源)
// =============================================================================

/** 统一名最终采信的来源(可归因:预检报告、入库结果、CLI 共用这一套枚举) */
export type RelayAccountNameSource = 'phone' | 'payload-name' | 'platform-name' | 'sequence'

/**
 * 手机号为何没被采信(§0.3「没判」不得写成「判过」的同族纪律:退化必须点名,不许静默)。
 * - `phone-absent`    = 载荷与票面都没给出任何手机号候选
 * - `phone-not-shape` = 给了手机号候选,但既非 11 位大陆全号、也非掩码形态
 * - `null`            = 采信了手机号(无退化)
 */
export type RelayAccountNameFallback = 'phone-absent' | 'phone-not-shape' | null

/**
 * 手机号取位键(**全仓唯一一份**,支持 `a.b` 嵌套)。
 *
 * 机主 2026-10-28 令「名称应该都统一为手机号 所有平台都是」⇒ 12 平台一律先认顶层
 * `phone`;平台特有的**嵌套**手机号位只在有实证时才登记:
 * - qoder:`user.phone`(桌面端捕获的内联 `user{id,name,phone,email,…}` 会话导出,
 *   见 docs/RELAY_ACCOUNT_IMPORT_FORMAT.md §3.1);
 * - codearts:`account.phone`(桌面端导出 `account{id,label}` 同层预留)。
 * 没有实证的一律**不加** —— 猜出来的键位会把"取不到手机号"读成"取到了别人的值"。
 */
export const RELAY_ACCOUNT_PHONE_KEYS: Record<RelayProviderCode, readonly string[]> = {
  trae: ['phone'],
  workbuddy: ['phone'],
  codearts: ['phone', 'account.phone'],
  qoder: ['phone', 'user.phone'],
  codex: ['phone'],
  opencode: ['phone'],
  minimax: ['phone'],
  zcode: ['phone'],
  loomy: ['phone'],
  doubao: ['phone'],
  lingma: ['phone'],
  grokbot: ['phone'],
  raccoon: ['phone'],
  // Cursor(2026-11-14 收录):本机 state.vscdb 提取器只解 JWT 的 email/name,无手机号维度
  cursor: ['phone'],
  qwenwork: ['phone', 'user.phone'],
}

/**
 * 手机号取不到时的名字候选键位(**全仓唯一一份**,数组顺序即优先级,支持 `a.b` 嵌套)。
 *
 * 这张表把此前**两份**逐平台 if-else(预检 `validateAccountExport` 一份、入库
 * `importAccounts` 一份,两者对 12 平台里的 9 个根本没探 phone)折成一处口径。
 * 顺序 = 改前逐平台读数的并集(trae/workbuddy 取 name、qoder 取 nickname→name、
 * codearts 取 name→account.label→user_name、lingma 补 user_name、余者取 name),
 * 即:除"phone 提前 + 补齐缺失的平台"外不改任何既有优先关系。
 */
export const RELAY_ACCOUNT_NAME_KEYS: Record<RelayProviderCode, readonly string[]> = {
  trae: ['name'],
  workbuddy: ['name'],
  codearts: ['name', 'account.label', 'user_name'],
  qoder: ['nickname', 'name'],
  codex: ['name'],
  // opencode 是 Google 账号登录(无手机号维度),账号名取登录邮箱
  opencode: ['email', 'user.email', 'name'],
  minimax: ['name'],
  zcode: ['name'],
  loomy: ['name'],
  doubao: ['name'],
  lingma: ['name', 'user_name'],
  grokbot: ['name'],
  raccoon: ['name'],
  // Cursor:JWT claims 的 email 优先,其次 name;提取器两者都没有时以 `cursor:<sub 尾8>` 兜底
  cursor: ['email', 'name'],
  qwenwork: ['name', 'user.name', 'user.nickname', 'user.username', 'user.email'],
}

/** 统一名入库列宽上限(与 `ai_relay_account_pool.name` 及 applyPhoneCompletion 同值) */
const RELAY_ACCOUNT_NAME_MAX = 128

/** 按 `a.b.c` 键路径取字符串(只穿对象层;数组/标量中途即算取不到)。取不到 → `''` */
function readAccountKeyPath(row: Record<string, unknown>, path: string): string {
  let cur: unknown = row
  for (const seg of path.split('.')) {
    if (cur === null || typeof cur !== 'object' || Array.isArray(cur)) return ''
    cur = (cur as Record<string, unknown>)[seg]
  }
  return cstr(cur)
}

interface RelayAccountNameInput {
  providerCode: RelayProviderCode
  /** 归一化后的账号载荷(`normalizeForeignAccountShape` 的输出) */
  payload: Record<string, unknown>
  /** 0-based 行序号,`#序号` 兜底用(预检与入库同一形态) */
  index?: number
  /** 平台映射器算出的名字(codex `codex:<id8>`、minimax `minimax:<region>` 等),可空 */
  platformName?: string | null
  /**
   * 调用方补强的手机号候选。WorkBuddy 的官方绑定手机号住在 Keycloak 票的
   * `preferred_username` 声明里、不在载荷字段上 ⇒ 由服务端解出后传进来。
   * **形态判定不许在调用方复算**(§0.6),这里只喂原始字符串。
   */
  extraPhoneCandidates?: readonly (string | null | undefined)[]
}

export interface RelayAccountNameDecision {
  /** 最终统一名(可能就是手机号;这是设计,见 PII 纪律) */
  name: string
  source: RelayAccountNameSource
  fallback: RelayAccountNameFallback
  /** 退化的人话说明;**绝不含号码/候选原值**(PII 纪律:日志、错误 message、对外面不落地) */
  fallbackReason: string | null
}

/** 退化说明(按码给固定句式,只报码与退化去向,不报候选原值) */
function nameFallbackText(code: Exclude<RelayAccountNameFallback, null>, target: string): string {
  const why =
    code === 'phone-absent'
      ? '载荷与票面都没有手机号候选'
      : '手机号候选既非 11 位大陆全号也非掩码形态(原值不回显)'
  return `统一名未取到手机号(${code}:${why}),已退化为${target}`
}

/**
 * 号池统一名 = 官方绑定手机号(手机号优先),取不到才按
 * 载荷自带名 → 平台映射名 → `#序号` 退化。
 *
 * 预检(`validateAccountExport`)与入库(`importAccounts`)**共用本函数** ⇒ 两侧口径
 * 不可能再分叉(改前是分叉的:预检只给 qoder/trae/workbuddy 补了 phone,入库只有
 * qoder 走 phone、workbuddy 走票内声明,其余 9 个平台连 `phone` 这个键都没看过)。
 *
 * 手机号形态两档都采信:全号最佳;掩码形态(上游只下发脱敏号)照采,入库后由
 * `extraMetadata.phoneMask` + complete-phone / match-phone 补全成对账链。
 * 既非全号也非掩码的候选**一律不入名**(这是"非法 phone 不落原文"那一格)。
 *
 * PII:返回的 `name` 可能就是手机号本身(号池统一名的定义如此,与既有 qoder/workbuddy
 * 行为同形);但 `fallbackReason` 永不含号码原值,调用方不得把候选原值写进日志/错误面。
 */
export function resolveRelayAccountName(input: RelayAccountNameInput): RelayAccountNameDecision {
  const seq = `#${(input.index ?? 0) + 1}`
  const phoneKeys = RELAY_ACCOUNT_PHONE_KEYS[input.providerCode] ?? ['phone']
  const phoneCandidates = [
    ...phoneKeys.map((k) => readAccountKeyPath(input.payload, k)),
    ...(input.extraPhoneCandidates ?? []).map((v) => cstr(v)),
  ].filter((v) => v !== '')

  // 全号优先于掩码:同一行同时给了两档时,统一名必须是能签到对账的那个
  const full = phoneCandidates.find((v) => isFullPhone(v))
  if (full) {
    return {
      name: full.slice(0, RELAY_ACCOUNT_NAME_MAX),
      source: 'phone',
      fallback: null,
      fallbackReason: null,
    }
  }
  const masked = phoneCandidates.find((v) => detectPhoneMask(v) !== null)
  if (masked) {
    return {
      name: masked.slice(0, RELAY_ACCOUNT_NAME_MAX),
      source: 'phone',
      fallback: null,
      fallbackReason: null,
    }
  }

  const code: Exclude<RelayAccountNameFallback, null> =
    phoneCandidates.length === 0 ? 'phone-absent' : 'phone-not-shape'
  const nameKeys = RELAY_ACCOUNT_NAME_KEYS[input.providerCode] ?? ['name']
  const payloadName = nameKeys
    .map((k) => readAccountKeyPath(input.payload, k))
    .find((v) => v !== '')
  if (payloadName) {
    return {
      name: payloadName.slice(0, RELAY_ACCOUNT_NAME_MAX),
      source: 'payload-name',
      fallback: code,
      fallbackReason: nameFallbackText(code, '载荷自带名'),
    }
  }
  const platformName = cstr(input.platformName)
  if (platformName) {
    return {
      name: platformName.slice(0, RELAY_ACCOUNT_NAME_MAX),
      source: 'platform-name',
      fallback: code,
      fallbackReason: nameFallbackText(code, '平台映射名'),
    }
  }
  return {
    name: seq,
    source: 'sequence',
    fallback: code,
    fallbackReason: nameFallbackText(code, '#序号'),
  }
}

// =============================================================================
// JWT / Cookie 纯解析
// =============================================================================

/**
 * 时刻量纲判据(2026-10-26 立):秒/毫秒混传的过期时刻按「量纲」归一为毫秒。
 *
 * 立因:`parseFlexibleExpiry` 对裸数字一律 ×1000 当 epoch **秒**。第三方账号工具
 * (workbuddy-switch 等)导出的 `expires_at` 是 epoch **毫秒**(Keycloak 惯例,如
 * 1795356026000)→ 放大成 5138 年的"永不过期"时刻随 CAS 版本推给签到副本,所有
 * 临期/摘除/保活判据对它集体失明。
 *
 * 阈值取 1e11:秒制要越过该线得等到公元 5138 年 — 真实世界无此数据;而 ms 制在
 * 1973 年后就恒大于 1e11。故 ≥1e11 判毫秒、否则判秒,两侧现网输入均不受影响。
 * 返回 null = 不是合法时刻(调用方继续回落 JWT exp / ISO 解析)。
 */
export function expireEpochToMs(v: unknown): number | null {
  const n =
    typeof v === 'number'
      ? v
      : typeof v === 'string' && /^\d+$/.test(v.trim())
        ? Number(v.trim())
        : NaN
  if (!Number.isFinite(n) || n <= 0) return null
  return n >= 1e11 ? n : n * 1000
}

/** 解 JWT payload(**不验签**,只取声明)。非三段式/非 base64url JSON → null */
export function parseJwtClaims(token: string): Record<string, unknown> | null {
  const parts = token.split('.')
  const payloadB64 = parts.length === 3 ? parts[1] : undefined
  if (!payloadB64) return null
  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    if (typeof payload !== 'object' || payload === null) return null
    return payload as Record<string, unknown>
  } catch {
    return null
  }
}

/** WebKit epoch(1601-01-01 起的微秒)→ Unix 毫秒。0/空 = 会话 cookie(返回 null) */
export function webkitEpochToUnixMs(expiresUtc: unknown): number | null {
  const v = typeof expiresUtc === 'number' ? expiresUtc : Number(expiresUtc)
  if (!Number.isFinite(v) || v <= 0) return null
  return Math.floor(v / 1000) - WEBKIT_EPOCH_OFFSET_MS
}

/** 从 cookies 数组里取最早过期时间(全部会话 cookie → null) */
export function earliestCookieExpiry(cookies: unknown[]): number | null {
  let min: number | null = null
  for (const c of cookies) {
    const ms = webkitEpochToUnixMs((c as { expires_utc?: unknown })?.expires_utc)
    if (ms !== null && (min === null || ms < min)) min = ms
  }
  return min
}

/**
 * 宽松过期时刻解析(Qoder 导入用,2026-10-23 立):ISO 8601 字符串
 * (auth.v1.dat 实证形态,如 "2026-11-21T11:38:26Z")或 epoch 秒
 * (数字/纯数字串) → Date;缺失/坏格式 → null。与 ai-service
 * checkin_qoder._parse_expiry_value 同判据(那边是 Python 侧投影)。
 */
export function parseFlexibleExpiry(v: unknown): Date | null {
  if (typeof v === 'number') {
    if (!Number.isFinite(v) || v <= 0) return null
    const d = new Date(v * 1000)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const s = cstr(v)
  if (!s) return null
  if (/^\d+$/.test(s)) {
    const n = Number(s)
    if (!(n > 0)) return null
    const d = new Date(n * 1000)
    return Number.isNaN(d.getTime()) ? null : d
  }
  const d = new Date(s)
  return Number.isNaN(d.getTime()) ? null : d
}

/**
 * 解析账号 uid(去重键)。优先 JWT 声明:payload.data.id(Trae 会话惯例)→ sub → uid →
 * data.user_id;全失败:sha256(token) 前 32 位(加 'auto:' 前缀,保证可去重可追溯)。
 */
export function extractUid(token: string): string {
  const claims = parseJwtClaims(token)
  if (claims) {
    const data = claims['data'] as Record<string, unknown> | undefined
    const candidates: unknown[] = [data?.['id'], claims['sub'], claims['uid'], data?.['user_id']]
    for (const c of candidates) {
      if (typeof c === 'string' && c.length > 0 && c.length <= 128) return c
      if (typeof c === 'number') return String(c).slice(0, 128)
    }
  }
  return `auto:${createHash('sha256').update(token).digest('hex').slice(0, 32)}`
}

/** 从 JWT 取 exp(Unix 秒)→ Date;无 exp → null */
export function extractTokenExpiry(token: string): Date | null {
  const claims = parseJwtClaims(token)
  const exp = claims?.['exp']
  if (typeof exp === 'number' && Number.isFinite(exp)) return new Date(exp * 1000)
  return null
}

/** Trae 特有:payload.data.tenant_id(导入时顺手存进 extraMetadata) */
export function extractTenantId(token: string): string | null {
  const claims = parseJwtClaims(token)
  const data = claims?.['data'] as Record<string, unknown> | undefined
  const t = data?.['tenant_id']
  return typeof t === 'string' && t.length > 0 ? t : null
}

/** 把 Chrome 导出 cookies 数组拼成 Cookie 请求头(name=value; …) */
export function buildCookieHeader(cookies: Array<Record<string, unknown>>): string {
  return cookies
    .filter((c) => typeof c['name'] === 'string' && typeof c['value'] === 'string')
    .map((c) => `${c['name']}=${c['value']}`)
    .join('; ')
}

// =============================================================================
// 导入预检
// =============================================================================

type ImportIssueLevel = 'error' | 'warning'

/**
 * 凭证字符串录入归一化(2026-10-23 立,dev 库实测根因)。
 *
 * 现象:`ai_relay_account_pool` 里那枚 Qoder 号 `health_status=down`、
 * 签到侧天天 `活动查询失败 HTTP 401`,而失败原文是
 * `DeviceRefreshTokenPrefixInvalid: invalid refresh_token: must start with drt-`。
 * 现读解密后判形态:存进去的本体是 `"drt-…`/`"dt-…` —— 首字符是一个引号
 * (从 auth.v1.dat 之类的 JSON 里整段复制时把引号一起粘上了),长度比正常值多 2。
 * 上游按前缀校验,一个多余字符都不认 ⇒ 号池自己刷不动(连撞 3 次后自动摘除),
 * 签到侧拿的还是这枚坏票,而用户界面上只看得见"签到失败"。
 *
 * 所以入口必须先把包裹引号/反引号与首尾空白剥掉,而不是等上游报错再猜。
 * 只用于单段凭证串(token/refreshToken/uid);cookie 数组走 JSON 通道,不经此函数。
 */
export function normalizeCredentialValue(v: unknown): string | null {
  if (typeof v !== 'string') return null
  // 逐轮剥除两端的引号/反引号与空白,直到不再变化(容忍 `""drt-…""`、` "drt-…" ` 诸型)
  let s = v
  for (;;) {
    const next = s.trim().replace(/^[ "'`]+|[ "'`]+$/g, '')
    if (next === s) break
    s = next
  }
  return s === '' ? null : s
}

/**
 * 归一化之后的形态判据:能就地拒收的,绝不留给上游去 401。
 * 返回 null = 合形或该平台无此约束;否则给出可直接执行的修正说明。
 * 消息里不回显任何凭据字符(§9:日志与错误面只记 uid/version 这类非凭据键)。
 */
export function credentialShapeIssue(
  providerCode: RelayProviderCode,
  fields: { refreshToken: string | null },
): string | null {
  if (
    providerCode === 'qoder' &&
    fields.refreshToken !== null &&
    !fields.refreshToken.startsWith('drt-')
  ) {
    return 'Qoder refreshToken 形态不符:需取 auth.v1.dat 里 `refreshToken` 字段本体(以 drt- 开头);当前值不是该形态,留着它号池无法自刷新、签到会天天被上游拒'
  }
  return null
}

/**
 * 覆盖导入时「refreshToken 写不写」的判据(2026-10-27 立,单源)。
 *
 * 立因:网页一键重登只能换到 access token —— Trae 的 GetUserToken 与 WorkBuddy 的
 * cookie 换登录态都不发 refreshToken;而覆盖导入的默认语义是「缺字段即写 NULL」。
 * 两者相遇就是个自毁环:一次重登把原本能自续的 refreshToken 抹成 NULL,号从
 * `expired-renewable` 掉成 `expired-dead` —— 救号的动作本身把号弄死。
 *
 * 因此重登路径显式带 `preserveMissingRefresh=true`:本批未提供 refreshToken 时保留
 * 库内既有密文;提供了新值则照常覆盖(显式输入永远优先)。默认 false = 保持存量导入
 * 语义(缺字段即清空),不让普通导入静默变成"永远删不掉旧票"。
 */
interface OverwriteRefreshDecision {
  /** true ⇒ 更新时不写 refresh_token_enc 列(保留库内既有密文) */
  preserve: boolean
  /** 结果项人话(null = 无需额外说明) */
  note: string | null
}

export function resolveOverwriteRefresh(input: {
  providerCode: RelayProviderCode
  incomingRefreshToken: string | null
  existingHasRefreshToken: boolean
  preserveMissingRefresh: boolean
}): OverwriteRefreshDecision {
  // 显式新票优先:用户贴了新的 refreshToken 就没有"保留"的余地
  if (input.incomingRefreshToken) return { preserve: false, note: null }
  if (!input.preserveMissingRefresh) return { preserve: false, note: null }
  if (!input.existingHasRefreshToken) return { preserve: false, note: null }
  return {
    preserve: true,
    note: `${input.providerCode} 本次未提供 refreshToken,已保留库内原票(重登只换 access)`,
  }
}

interface ImportIssue {
  level: ImportIssueLevel
  code: string
  message: string
}

interface AccountValidation {
  index: number
  name: string
  /** 统一名来源(O66:手机号优先;见 resolveRelayAccountName) */
  nameSource: RelayAccountNameSource
  /** 手机号为何没被采信;null = 用了手机号。说明绝不含号码原值 */
  nameFallback: RelayAccountNameFallback
  nameFallbackReason: string | null
  uid: string | null
  tokenExpiresAt: string | null
  expired: boolean
  expiringSoon: boolean
  hasRefreshToken: boolean
  cookieCount: number
  cookieEarliestExpiry: string | null
  issues: ImportIssue[]
}

export interface ImportValidation {
  providerCode: RelayProviderCode
  total: number
  valid: number
  invalid: number
  duplicateUids: number
  expired: number
  expiringSoon: number
  expiredWithoutRefresh: number
  strict: boolean
  /** 文件级问题(顶层结构/数量上限) */
  issues: ImportIssue[]
  accounts: AccountValidation[]
  /** 结构无 error;strict 模式下 warning 也计入不通过 */
  ok: boolean
}

export interface ValidateOptions {
  providerCode: RelayProviderCode
  now?: Date
  strict?: boolean
}

function issue(level: ImportIssueLevel, code: string, message: string): ImportIssue {
  return { level, code, message }
}

// =============================================================================
// 外来格式自适应(2026-10-26 立)
// =============================================================================

/**
 * 我方导入契约的规范字段集(单源:归一化、未知字段透传、路由白名单校验共用)。
 * 除此之外的键 → 原样进 `extraMetadata`(兑现 RELAY_ACCOUNT_IMPORT_FORMAT.md §2
 * 「其他字段原样透传」的承诺 —— 此前服务端并没有真做透传,外来格式的
 * access_token/expires_at/uid 会在入口被整体丢弃,判成「缺少 token」)。
 */
const IMPORT_CANONICAL_KEYS = [
  'name',
  'uid',
  'token',
  'refreshToken',
  'deviceId',
  'machineId',
  'deviceKeyPem',
  'devicePubPem',
  'enabled',
  'cookies',
  'proxyUrl',
  'expiresAt',
  'refreshTokenExpiresAt',
] as const

const FOREIGN_TOKEN_ALIASES = ['access_token', 'accessToken', 'id_token', 'idToken']
const FOREIGN_REFRESH_ALIASES = ['refresh_token', 'refresh', 'rt']
const FOREIGN_UID_ALIASES = ['userId', 'user_id', 'account_id', 'accountId']
const FOREIGN_NAME_ALIASES = ['nickname', 'accountName', 'user_name', 'username', 'phone']
/** 过期时刻的字段名族;值统一走 expireEpochToMs(秒/毫秒自适应)或 ISO */
const FOREIGN_EXPIRES_ALIASES = ['expires_at', 'expired_time', 'expiry']
const FOREIGN_REFRESH_EXPIRES_ALIASES = ['refresh_expires_at', 'refresh_token_expires_at']
const FOREIGN_DEVICE_ID_ALIASES = ['device_id']
const FOREIGN_MACHINE_ID_ALIASES = ['machine_id']
/**
 * 平台扩展机密键(2026-10-27 立):CodeArts 的 STS AK/SK、DPoP 私钥、PKCE code_verifier、
 * 整包 loginContext,以及 ZCode 提取器附带的原始 enc:v1: 密文图 —— 这些只许进 secretsEnc,
 * 绝不透传进 extraMetadata(jsonb 未加密)。键名对齐 mapCodeartsImport 的取值键。
 */
const FOREIGN_PLATFORM_SECRET_KEYS = [
  'securitytoken',
  'security_token',
  'cloud_dragon_token',
  'accessKey',
  'access_key_id',
  'secretKey',
  'secret_access_key',
  'dpop_private_key',
  'code_verifier',
  'loginContext',
  'rawCredentials',
  /** WorkBuddy 写回配方键(2026-10-28):只进 secretsEnc,不透传 extraMetadata */
  'sealedPaths',
  'edition',
  'authFile',
]
/** 标记键:归一化发生过;同时列入不透传集,免得混进 extraMetadata */
const FOREIGN_MARKER = 'foreignShape'
const FOREIGN_META_NOISE = new Set([
  ...IMPORT_CANONICAL_KEYS,
  FOREIGN_MARKER,
  ...FOREIGN_PLATFORM_SECRET_KEYS,
  ...FOREIGN_TOKEN_ALIASES,
  ...FOREIGN_REFRESH_ALIASES,
  ...FOREIGN_UID_ALIASES,
  ...FOREIGN_NAME_ALIASES,
  ...FOREIGN_EXPIRES_ALIASES,
  ...FOREIGN_REFRESH_EXPIRES_ALIASES,
  ...FOREIGN_DEVICE_ID_ALIASES,
  ...FOREIGN_MACHINE_ID_ALIASES,
])

/** ISO 串(非法时刻 → null),供归一化结果继续走既有 parseFlexibleExpiry 通道 */
function isoOrNull(ms: number | null): string | null {
  if (ms === null || !Number.isFinite(ms) || ms <= 0) return null
  const d = new Date(ms)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

function parseIsoMs(v: unknown): number | null {
  if (typeof v !== 'string') return null
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? null : d.getTime()
}

/** 把一行里所有过期时刻候选(规范键存数值 + 别名字段)折成最早的有效毫秒值 */
function resolveExplicitExpiryMs(
  row: Record<string, unknown>,
  canonicalKey: string,
  aliases: string[],
): number | null {
  const values: unknown[] = [row[canonicalKey], ...aliases.map((k) => row[k])]
  let min: number | null = null
  for (const v of values) {
    if (v === undefined || v === null || v === '') continue
    const ms = typeof v === 'number' ? expireEpochToMs(v) : (expireEpochToMs(v) ?? parseIsoMs(v))
    if (ms === null) continue
    if (min === null || ms < min) min = ms
  }
  return min
}

/**
 * 把第三方账号工具的导出条目归一成我方形状;**非外来形状原样返回**。
 *
 * 判据:条目没有规范 `token`,但命中 `access_token`/`accessToken` 族别名 ⇒ 认定是
 * 外来导出(典型:workbuddy-switch 的 `workbuddy-<uid>-<id>.json`,字段为
 * access_token/refresh_token/expires_at(ms)/uid/nickname/payment_type/checkin_streak…)。
 * 只做**字段搬运与量纲归一**,不改任何语义;canonical 值优先,别名只补空缺。
 *
 * 过期时刻统一折成 ISO 串后再交还既有通道(规范键若被外来数据存成裸毫秒/秒数值,
 * 同样在此收编 —— `parseFlexibleExpiry` 把裸数字当秒,毫秒值会折成 5138 年的
 * "永不过期")。显式值仅当**早于** JWT exp 才采信:保守取早,宁可多刷一次,
 * 绝不冒充长效。归一结果带 `foreignShape: true` 标记(预检/落库两侧可观测),
 * 未知字段不删 —— 由服务端按 IMPORT_CANONICAL_KEYS 差集原样落 `extraMetadata`。
 * 输出对象仍可能含明文凭证:调用方不得打印、不得入库以外的落盘。
 */
export function normalizeForeignAccountShape(row: unknown): Record<string, unknown> {
  if (!isRecord(row)) return {}
  if (cstr(row['token'])) return row
  const token = FOREIGN_TOKEN_ALIASES.map((k) => cstr(row[k])).find(Boolean)
  if (!token) return row

  const out: Record<string, unknown> = { ...row }
  out['token'] = token
  const fillFrom = (canonical: string, aliases: string[]): void => {
    if (cstr(out[canonical])) return
    const v = aliases.map((k) => row[k]).find((x) => cstr(x) !== '')
    if (v !== undefined) out[canonical] = v
  }
  fillFrom('refreshToken', FOREIGN_REFRESH_ALIASES)
  fillFrom('uid', FOREIGN_UID_ALIASES)
  fillFrom('name', FOREIGN_NAME_ALIASES)
  fillFrom('deviceId', FOREIGN_DEVICE_ID_ALIASES)
  fillFrom('machineId', FOREIGN_MACHINE_ID_ALIASES)

  const jwtExpMs = extractTokenExpiry(token)?.getTime() ?? null
  const explicitMs = resolveExplicitExpiryMs(row, 'expiresAt', FOREIGN_EXPIRES_ALIASES)
  const finalExpMs =
    explicitMs !== null && (jwtExpMs === null || explicitMs < jwtExpMs) ? explicitMs : jwtExpMs
  if (finalExpMs !== null) out['expiresAt'] = isoOrNull(finalExpMs)

  const refreshTokenVal = cstr(out['refreshToken'])
  const jwtRtExpMs = refreshTokenVal
    ? (extractTokenExpiry(refreshTokenVal)?.getTime() ?? null)
    : null
  const rtExplicitMs = resolveExplicitExpiryMs(
    row,
    'refreshTokenExpiresAt',
    FOREIGN_REFRESH_EXPIRES_ALIASES,
  )
  const finalRtMs =
    rtExplicitMs !== null && (jwtRtExpMs === null || rtExplicitMs < jwtRtExpMs)
      ? rtExplicitMs
      : jwtRtExpMs
  if (finalRtMs !== null) out['refreshTokenExpiresAt'] = isoOrNull(finalRtMs)

  out[FOREIGN_MARKER] = true
  return out
}

/**
 * 外来条目里未被我方规范消费的键(含别名之外的全部未知键)→ 供服务端原样落
 * extraMetadata。值只收标量与短数组/对象(JSON.stringify 后 ≤1024),防爆库。
 */
export function foreignPassthroughMetadata(acc: Record<string, unknown>): Record<string, unknown> {
  const extra: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(acc)) {
    if (FOREIGN_META_NOISE.has(k)) continue
    if (v === undefined || v === null) continue
    if (typeof v === 'number' || typeof v === 'boolean') {
      extra[k] = v
      continue
    }
    if (typeof v === 'string') {
      if (v.length > 0 && v.length <= 1024) extra[k] = v
      continue
    }
    if (Array.isArray(v) || typeof v === 'object') {
      let s = ''
      try {
        s = JSON.stringify(v)
      } catch {
        s = ''
      }
      if (s && s.length <= 1024) extra[k] = v
    }
  }
  return extra
}

// =============================================================================
// 导入形状闸门(单源):平台原生提取器形状 → 凭据落点
// =============================================================================

/**
 * 单个凭据槽位的落点(槽位 = 一组等价键,任一命中即该槽位满足)。
 *
 * - top:顶层键(如 minimax 的 accessToken);
 * - nested:嵌套容器内的键(如 codex 的 tokens.access_token、opencode 的 auth.key);
 * - prefix:前缀族键(如 zcode 的 project-key-location:v1:*)。
 */
interface RelayCredentialSlot {
  top?: string[]
  nested?: { parent: string; keys: string[] }[]
  prefix?: string[]
  /**
   * 密封凭据槽位:形状**认得**(键位在),但本机没有明文凭据可取(值恒空)——
   * GrokBot 的 sandSealedFile 密封串:形状对,导不进号池(解封方案未取证前只能如实点名)。
   */
  sealed?: { parent: string; keys: string[] }
  /**
   * 可选槽位(2026-11-10 立,CodeArts 永久访问密钥):该槽缺省/空值不算形状不成立。
   * 目前只用于 CodeArts 的 STS 票槽 —— 库里已切永久 AK/SK 的号(securitytoken 为空)
   * 导出-重导闭环必须走得通:accessKey+secretKey 两槽非空命中即完整形状。
   */
  optional?: boolean
}

/**
 * 12 平台原生提取器形状 → 凭据落点(**全仓唯一一份键位表**)。
 *
 * 立因(2026-10-27):Web 拖拽导入的路由闸门曾硬性要求每个账号有顶层 `token`,
 * 而各平台原生提取器产出的形状彼此不同 —— codex 的 `tokens.access_token`、
 * opencode 的 `auth.key`、minimax 的 `accessToken`、zcode 的
 * `oauth:bigmodel:access_token`、loomy/doubao 的 `value`、codearts 的
 * `securitytoken + accessKey + secretKey` ⇒ 12 平台里 10 个平台的原生载荷
 * 连门都进不去(Web 拖拽导入全线被挡,只有 trae/workbuddy 的 `{token}` 能过);
 * 而 CLI 直调 importAccounts 不过 Zod ⇒ CLI 能导、Web 不能导,两套口径割裂。
 *
 * 修复口径:键位表只此一份,三处共用(§0.6 不许各抄一份)——
 * - Web 路由闸门(只判结构与体积,形状判据由本表承担);
 * - CLI 预检(validateAccountExport);
 * - 服务端落库映射(mapXxxImport 取凭据的唯一入口)。
 */
const RELAY_IMPORT_CREDENTIAL_SLOTS: Record<RelayProviderCode, RelayCredentialSlot[]> = {
  trae: [{ top: ['token'] }],
  workbuddy: [{ top: ['token'] }],
  // CodeArts 是复合凭据:STS 三件套(securitytoken+AK+SK)或永久 AK/SK 二件套(AK+SK)
  // 都算一条完整账号;票槽 optional ⇒ 缺省/空值时按永久密钥形状成立(2026-11-10)
  codearts: [
    { top: ['securitytoken', 'security_token', 'cloud_dragon_token'], optional: true },
    { top: ['accessKey', 'access_key_id'] },
    { top: ['secretKey', 'secret_access_key'] },
  ],
  qoder: [{ top: ['token'] }],
  codex: [{ nested: [{ parent: 'tokens', keys: ['access_token'] }] }],
  opencode: [{ nested: [{ parent: 'auth', keys: ['key', 'access'] }] }],
  minimax: [{ top: ['accessToken', 'access_token'] }],
  zcode: [
    {
      top: ['oauth:bigmodel:access_token', 'zcodejwttoken'],
      prefix: ['project-key-location:v1:'],
    },
  ],
  loomy: [{ top: ['value'] }],
  doubao: [{ top: ['token', 'value'] }],
  lingma: [{ top: ['token', 'accessToken', 'access_token'] }],
  // GrokBot:形状认得(本机凭证是 sandSealedFile 密封串),但没有明文凭据可导
  grokbot: [{ sealed: { parent: 'credential', keys: ['sandSealedFile', 'data'] } }],
  // 商汤小浣熊:提取器把 auth.json 的 access_token 折成顶层 token(2026-11-11 实证)
  raccoon: [{ top: ['token'] }],
  // Cursor:state.vscdb 解出的 accessToken 折成顶层 token(refreshToken/machineId 另存,2026-11-14)
  cursor: [{ top: ['token'] }],
  qwenwork: [{ top: ['token'] }],
}

/**
 * 「认不出」时的人话原因(单源:服务端逐条报错 / 路由整批拒绝 / CLI 预检共用)。
 * 只报平台与键名,绝不回显任何凭据字符(§9)。
 */
const RELAY_IMPORT_SHAPE_REASON: Record<RelayProviderCode, string> = {
  trae: 'Trae 导入缺少 token',
  workbuddy: 'WorkBuddy 导入缺少 token',
  codearts:
    'CodeArts 导入缺少凭据(STS 三件套 securitytoken/accessKey/secretAccessKey 或永久 AK/SK 二件套 accessKey/secretKey)',
  qoder: 'Qoder 导入缺少 token',
  codex: 'Codex 导入缺少 tokens.access_token(auth.json 形状不符或 keyring 模式)',
  opencode: 'OpenCode 导入条目缺 key/access 字段(auth.json 形状不符)',
  minimax: 'MiniMax 导入缺少 accessToken(mcode auth.json 形状不符)',
  zcode: 'ZCode 导入缺可用凭据(oauth:bigmodel:access_token / zcodejwttoken / project key 全缺)',
  loomy: 'Loomy 导入条目缺 value(会话候选形状不符)',
  doubao: '豆包导入条目缺 token/value(cookie 会话族形状不符)',
  lingma: '灵码导入 raw 凭证无 token/accessToken/access_token 字段(字段级形状未实证)',
  grokbot: 'GrokBot 本机凭证为 sandSealedFile 密封串,无明文 token 可导入(待解封方案取证)',
  raccoon: '小浣熊导入缺少 token(auth.json 形状不符或 access_token 为空)',
  cursor: 'Cursor 导入缺少 token(state.vscdb 形状不符或 accessToken 解密为空)',
  qwenwork: '千问办公导入缺少 token(auth-v2.dat 登录态缺失或 token 为空)',
}

/** 形状认不出时的预检 issue code(按平台;validateAccountExport 用) */
const RELAY_IMPORT_SHAPE_ISSUE_CODE: Record<RelayProviderCode, string> = {
  trae: 'missing-token',
  workbuddy: 'missing-token',
  codearts: 'codearts-credentials',
  qoder: 'missing-token',
  codex: 'codex-credentials',
  opencode: 'opencode-credentials',
  minimax: 'missing-token',
  zcode: 'zcode-credentials',
  loomy: 'session-entry-credentials',
  doubao: 'session-entry-credentials',
  lingma: 'missing-token',
  grokbot: 'grokbot-sealed',
  raccoon: 'missing-token',
  cursor: 'missing-token',
  qwenwork: 'missing-token',
}

/** 凭据槽位命中(只报键名;值由调用方自行加密,不得回显) */
interface RelayCredentialHit {
  /** 命中的键路径(顶层键名 / 容器.键 / 前缀族实际键名) */
  keyPath: string
  value: string
}

function resolveCredentialSlot(
  acc: Record<string, unknown>,
  slot: RelayCredentialSlot,
): RelayCredentialHit | null {
  for (const key of slot.top ?? []) {
    const value = cstr(acc[key])
    if (value) return { keyPath: key, value }
  }
  for (const nested of slot.nested ?? []) {
    const parent = acc[nested.parent]
    if (!isRecord(parent)) continue
    for (const key of nested.keys) {
      const value = cstr(parent[key])
      if (value) return { keyPath: `${nested.parent}.${key}`, value }
    }
  }
  for (const prefix of slot.prefix ?? []) {
    for (const [key, raw] of Object.entries(acc)) {
      if (!key.startsWith(prefix)) continue
      const value = cstr(raw)
      if (value) return { keyPath: key, value }
    }
  }
  const sealed = slot.sealed
  if (sealed) {
    const parent = acc[sealed.parent]
    if (isRecord(parent)) {
      const hit = sealed.keys.find((k) => {
        const raw = parent[k]
        return typeof raw === 'number' || cstr(raw) !== ''
      })
      // 形状命中但没有明文值(密封串):交由判定层区分"形状认得 / 导不进去"
      if (hit !== undefined) return { keyPath: `${sealed.parent}.${hit}`, value: '' }
    }
  }
  return null
}

/**
 * 取某平台各凭据槽位的命中情况(**取凭据的唯一入口**)。
 * 服务端 mapXxxImport 与形状闸门都走这里 ⇒ 键位知识只此一份。
 */
export function resolveRelayCredentialSlots(
  acc: Record<string, unknown>,
  providerCode: RelayProviderCode,
): { hits: Array<RelayCredentialHit | null> } {
  const slots = RELAY_IMPORT_CREDENTIAL_SLOTS[providerCode] ?? []
  return { hits: slots.map((slot) => resolveCredentialSlot(acc, slot)) }
}

/** 导入形状判定结果(只报键名与形状,绝不回显凭据字符) */
interface ImportShapeVerdict {
  /** 本仓是否认得这个平台的这套形状(认得 ≠ 一定导得进去) */
  recognized: boolean
  /** 是否能取到明文凭据(形状认得但取不到 ⇒ 导不进号池,如 GrokBot 密封串) */
  importable: boolean
  /** 命中的凭据键路径(仅键名) */
  credentialKeys: string[]
  /** 主凭据值(首个槽位;密封形状恒 null。调用方自行加密,不得回显) */
  credential: string | null
  /** 认不出 / 取不到明文时的人话原因(可直接展示给用户) */
  reason: string | null
}

/**
 * WorkBuddy 网页控制台 Cookie 识别(2026-12-30 李总定规:号池重登只走插件授权)。
 *
 * 实测(2026-12-30):网页控制台登录拿到的 `session`/`session_2`/`_pre_auth_session`
 * Cookie 只能调 `/console/accounts`、`/console/enterprises/personal/models`,调
 * `/v2/chat/completions` 恒 401;它不是号池能用的 accessToken。此前桌面一键重登与
 * 手工导入把网页 Cookie 当 token 写进号池,账号随即在真实业务请求里变 401 死号。
 * 判据只认网页控制台会话 Cookie 键名,合法的插件 accessToken(JWT / opaque / JSON /
 * `token=..; refresh_token=..` 串)一律放行,避免误伤。
 */
const WORKBUDDY_WEB_CONSOLE_COOKIE_RE = /(?:^|;\s*)(?:session|session_2|_pre_auth_session)=/i
export const WORKBUDDY_WEB_CONSOLE_COOKIE_REJECT_REASON =
  'WorkBuddy 网页控制台 Cookie 不是号池凭据(只能看后台、调不了对话接口);' +
  '请走插件授权登录:node scripts/relay-account-pool.mjs --from workbuddy --plugin-login(一次短信验证码)'
export function isWorkBuddyWebConsoleCookieCredential(value: string): boolean {
  const v = value.trim()
  if (!v || v.startsWith('{') || v.startsWith('[')) return false
  if (/^(?:token|accessToken|access_token|refreshToken|refresh_token)=/i.test(v)) return false
  if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(v)) return false
  return WORKBUDDY_WEB_CONSOLE_COOKIE_RE.test(v)
}

/**
 * 形状闸门(单源判据):这条载荷是不是"本仓认得的 <平台> 凭据形状"。
 *
 * 先过 normalizeForeignAccountShape(外来形状归一:access_token → token 等),
 * 再按 RELAY_IMPORT_CREDENTIAL_SLOTS 逐槽位找凭据:
 * - 任一槽位落空 ⇒ 形状认不出(recognized=false,reason 点名缺哪个键);
 * - 槽位命中但没有明文(GrokBot 密封串)⇒ 形状认得、导不进去(importable=false)。
 * Web 路由闸门 / CLI 预检 / 服务端落库三处共用本函数 ⇒ 口径不可能再分叉。
 */
export function recognizeImportShape(
  providerCode: RelayProviderCode,
  row: unknown,
): ImportShapeVerdict {
  const acc = normalizeForeignAccountShape(row)
  const slots = RELAY_IMPORT_CREDENTIAL_SLOTS[providerCode] ?? []
  const credentialKeys: string[] = []
  if (slots.length === 0) {
    return {
      recognized: false,
      importable: false,
      credentialKeys,
      credential: null,
      reason: RELAY_IMPORT_SHAPE_REASON[providerCode],
    }
  }
  let credential: string | null = null
  for (const [slotIndex, slot] of slots.entries()) {
    const hit = resolveCredentialSlot(acc, slot)
    if (!hit) {
      // 可选槽位(CodeArts STS 票,2026-11-10):缺省/空值 = "未提供",按永久密钥形状继续
      if (slot.optional) continue
      return {
        recognized: false,
        importable: false,
        credentialKeys,
        credential: null,
        reason: RELAY_IMPORT_SHAPE_REASON[providerCode],
      }
    }
    credentialKeys.push(hit.keyPath)
    if (!hit.value) {
      // 形状认得但没有明文凭据(GrokBot 密封串):形状对,导不进号池
      return {
        recognized: true,
        importable: false,
        credentialKeys,
        credential: null,
        reason: RELAY_IMPORT_SHAPE_REASON[providerCode],
      }
    }
    // 主凭据只取首槽值:CodeArts 永久密钥形状票槽缺位 ⇒ credential 保持 null(主票为空),
    // 绝不让 accessKey 冒充主凭据被当 token 消费
    if (credential === null && slotIndex === 0) credential = hit.value
  }
  if (providerCode === 'workbuddy' && credential && isWorkBuddyWebConsoleCookieCredential(credential)) {
    return {
      recognized: true,
      importable: false,
      credentialKeys,
      credential: null,
      reason: WORKBUDDY_WEB_CONSOLE_COOKIE_REJECT_REASON,
    }
  }
  return { recognized: true, importable: true, credentialKeys, credential, reason: null }
}

/**
 * 校验一份账号导出 JSON。接受 `{accounts:[...]}` 或裸数组。
 * 不修改入参、不读写文件、不发网络。
 */
export function validateAccountExport(raw: unknown, opts: ValidateOptions): ImportValidation {
  const now = opts.now ?? new Date()
  const strict = opts.strict === true
  const fileIssues: ImportIssue[] = []
  let rows: unknown[] = []

  if (Array.isArray(raw)) {
    rows = raw
  } else if (isRecord(raw) && Array.isArray(raw['accounts'])) {
    rows = raw['accounts']
  } else {
    fileIssues.push(issue('error', 'top-level-shape', '顶层必须是 { accounts: [...] } 或账号数组'))
  }

  if (fileIssues.length === 0 && rows.length === 0) {
    fileIssues.push(issue('error', 'empty-accounts', 'accounts 为空,没有可导入的账号'))
  }
  if (rows.length > IMPORT_MAX_ACCOUNTS) {
    fileIssues.push(
      issue(
        'error',
        'too-many-accounts',
        `单批最多 ${IMPORT_MAX_ACCOUNTS} 个账号,当前 ${rows.length} 个;请拆批导入`,
      ),
    )
  }

  const accounts: AccountValidation[] = []
  const seenUids = new Set<string>()
  let duplicateUids = 0
  let expired = 0
  let expiringSoon = 0
  let expiredWithoutRefresh = 0

  rows.forEach((row, index) => {
    const issues: ImportIssue[] = []
    if (!isRecord(row)) {
      accounts.push({
        index,
        name: `#${index + 1}`,
        nameSource: 'sequence',
        nameFallback: 'phone-absent',
        nameFallbackReason: nameFallbackText('phone-absent', '#序号'),
        uid: null,
        tokenExpiresAt: null,
        expired: false,
        expiringSoon: false,
        hasRefreshToken: false,
        cookieCount: 0,
        cookieEarliestExpiry: null,
        issues: [issue('error', 'account-shape', '账号条目必须是对象')],
      })
      return
    }

    // 外来格式自适应:第三方账号工具导出(access_token/expires_at 等)先归一成规范形状
    // 再进入校验;我方原生形状(token 在场)原样通过。判据单源,服务端 importAccounts 调
    // 同一个函数,不允许任何调用方自己抄别名表。
    const acc = normalizeForeignAccountShape(row)
    const isCodearts = opts.providerCode === 'codearts'
    // 统一名 = 官方绑定手机号(O66,2026-10-30 收口到 12 平台全覆盖):判据单源
    // resolveRelayAccountName(与入库 importAccounts 同一函数)。载荷里的 name/nickname
    // 是客户端昵称或第三方导出件里的脱敏串,不作统一名;给了 phone 就以 phone 为准,
    // 取不到手机号才退化,且退化必须带归因(nameFallback / nameFallbackReason)。
    const naming = resolveRelayAccountName({
      providerCode: opts.providerCode,
      payload: acc,
      index,
    })
    const name = naming.name

    // ── 凭证必填面(形状判据单源:recognizeImportShape)──
    // 12 平台原生形状(tokens.access_token / auth.key / accessToken / value /
    // securitytoken+AK/SK …)的判据只有一份,Web 路由闸门、CLI 预检、服务端落库共用;
    // 这里不再按平台各抄一段(抄一份就分叉一次,分叉一次就有平台导不进去)。
    const shape = recognizeImportShape(opts.providerCode, row)
    const token = shape.credential ?? ''
    if (!shape.importable) {
      issues.push(
        issue(
          'error',
          RELAY_IMPORT_SHAPE_ISSUE_CODE[opts.providerCode],
          shape.reason ?? '缺少 token',
        ),
      )
    }

    // ── 字段类型 ──
    if (
      acc['name'] !== undefined &&
      (typeof acc['name'] !== 'string' || cstr(acc['name']).length > 128)
    ) {
      issues.push(issue('error', 'name-invalid', 'name 必须是不超过 128 字符的字符串'))
    }
    if (acc['enabled'] !== undefined && typeof acc['enabled'] !== 'boolean') {
      issues.push(issue('error', 'enabled-invalid', 'enabled 必须是布尔值'))
    }
    // refreshToken 不是短指纹:WorkBuddy 实测 700 字符(Trae 更短),128 会把合法号判死
    const refreshTokenMax = 4096
    if (
      acc['refreshToken'] !== undefined &&
      (typeof acc['refreshToken'] !== 'string' || acc['refreshToken'].length > refreshTokenMax)
    ) {
      issues.push(
        issue(
          'error',
          'refreshToken-invalid',
          `refreshToken 必须是不超过 ${refreshTokenMax} 字符的字符串`,
        ),
      )
    }
    for (const [key, label] of [
      ['deviceId', 'deviceId'],
      ['machineId', 'machineId'],
    ] as const) {
      const v = acc[key]
      if (v !== undefined && (typeof v !== 'string' || v.length > 128)) {
        issues.push(issue('error', `${key}-invalid`, `${label} 必须是不超过 128 字符的字符串`))
      }
    }

    // ── 出口代理(可选) ──
    const proxyUrl = cstr(acc['proxyUrl'])
    if (proxyUrl) {
      let protocol = ''
      try {
        protocol = new URL(proxyUrl).protocol
      } catch {
        protocol = ''
      }
      if (!['http:', 'https:', 'socks5:'].includes(protocol)) {
        issues.push(
          issue(
            'warning',
            'proxy-url-invalid',
            'proxyUrl 不是 http(s)/socks5 地址,导入后该号将无法出网',
          ),
        )
      }
    }

    // ── cookies(Chrome 导出格式) ──
    const cookies = acc['cookies']
    let cookieCount = 0
    if (cookies !== undefined) {
      if (!Array.isArray(cookies)) {
        issues.push(issue('error', 'cookies-invalid', 'cookies 必须是数组'))
      } else {
        cookieCount = cookies.length
        cookies.forEach((c, ci) => {
          if (!isRecord(c)) {
            issues.push(issue('warning', 'cookie-shape', `cookies[${ci}] 不是对象,导入时会忽略`))
            return
          }
          if (typeof c['name'] !== 'string' || typeof c['value'] !== 'string') {
            issues.push(
              issue('warning', 'cookie-name-value', `cookies[${ci}] 缺 name/value,导入时会忽略`),
            )
          }
          const exp = c['expires_utc']
          if (exp !== undefined && (typeof exp !== 'number' || !Number.isFinite(exp) || exp < 0)) {
            issues.push(
              issue(
                'warning',
                'cookie-expires-utc',
                `cookies[${ci}].expires_utc 必须是 WebKit epoch 微秒(非负数)`,
              ),
            )
          }
        })
      }
    }

    // ── uid / 到期时刻 ──
    let uid: string | null = null
    let expiresAt: Date | null = null
    if (isCodearts) {
      const account = isRecord(acc['account']) ? acc['account'] : undefined
      uid =
        cstr(account?.['id']) ||
        cstr(acc['user_id']) ||
        (cstr(acc['accessKey']) || cstr(acc['access_key_id'])
          ? `auto:${createHash('sha256')
              .update(cstr(acc['accessKey']) || cstr(acc['access_key_id']))
              .digest('hex')
              .slice(0, 32)}`
          : null)
      const expRaw = cstr(acc['expires_at']) || cstr(acc['expiration'])
      const parsed = expRaw ? new Date(expRaw) : null
      expiresAt = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null
      if (expRaw && !expiresAt) {
        issues.push(issue('warning', 'expires-at-invalid', 'expires_at/expiration 不是合法日期'))
      }
    } else if (token) {
      if (opts.providerCode === 'qoder') {
        // Qoder(2026-10-23 立):token 是 27 字符 opaque 单段串(非 JWT,真机实证)
        // ⇒ uid 真源 = 显式传入的 uid(桌面端捕获的 session.user.id),expiresAt 是
        // ISO 8601 字符串(auth.v1.dat 原文);缺失才退化为哈希 uid / 无过期时刻。
        uid = cstr(acc['uid']) || extractUid(token)
        expiresAt = parseFlexibleExpiry(acc['expiresAt']) ?? extractTokenExpiry(token)
      } else {
        const claims = parseJwtClaims(token)
        if (!claims) {
          issues.push(
            issue(
              'warning',
              'token-not-jwt',
              'token 不是三段式 JWT,无法解析 uid/exp;服务端将按哈希去重',
            ),
          )
        }
        // 显式 uid / expiresAt 优先(与服务端 importAccounts 的去重口径一致;
        // 归一化已把外来 expires_at(ms) 折成 ISO 串,非法 ISO 时 parseFlexibleExpiry
        // 返回 null 自然回退 JWT exp)
        uid = cstr(acc['uid']) || extractUid(token)
        expiresAt = parseFlexibleExpiry(acc['expiresAt']) ?? extractTokenExpiry(token)
      }
    }

    if (uid) {
      if (seenUids.has(uid)) {
        duplicateUids++
        issues.push(issue('warning', 'duplicate-uid', `批内重复 uid ${uid},导入时以首条为准`))
      } else {
        seenUids.add(uid)
      }
    }

    const refreshToken = cstr(acc['refreshToken'])
    const hasRefresh = refreshToken !== ''
    let isExpired = false
    let isExpiringSoon = false
    if (expiresAt) {
      const delta = expiresAt.getTime() - now.getTime()
      isExpired = delta <= 0
      isExpiringSoon = !isExpired && delta <= IMPORT_EXPIRING_SOON_MS
      if (isExpired) {
        expired++
        issues.push(
          issue(
            'warning',
            'token-expired',
            hasRefresh
              ? 'access token 已过期,但有 refreshToken,可由调度器续期'
              : 'access token 已过期且无 refreshToken,入库即摘除(down)',
          ),
        )
        if (!hasRefresh) expiredWithoutRefresh++
      } else if (isExpiringSoon) {
        expiringSoon++
        issues.push(issue('warning', 'token-expiring-soon', 'access token 将在 24 小时内过期'))
      }
    }

    const cookieEarliest = Array.isArray(cookies) ? earliestCookieExpiry(cookies) : null
    accounts.push({
      index,
      name,
      nameSource: naming.source,
      nameFallback: naming.fallback,
      nameFallbackReason: naming.fallbackReason,
      uid,
      tokenExpiresAt: expiresAt ? expiresAt.toISOString() : null,
      expired: isExpired,
      expiringSoon: isExpiringSoon,
      hasRefreshToken: hasRefresh,
      cookieCount,
      cookieEarliestExpiry: cookieEarliest !== null ? new Date(cookieEarliest).toISOString() : null,
      issues,
    })
  })

  const invalid = accounts.filter((a) => a.issues.some((i) => i.level === 'error')).length
  const fileHasError = fileIssues.some((i) => i.level === 'error')
  const accountHasError = accounts.some((a) => a.issues.some((i) => i.level === 'error'))
  const hasWarning =
    fileIssues.some((i) => i.level === 'warning') ||
    accounts.some((a) => a.issues.some((i) => i.level === 'warning'))

  return {
    providerCode: opts.providerCode,
    total: rows.length,
    valid: rows.length - invalid,
    invalid,
    duplicateUids,
    expired,
    expiringSoon,
    expiredWithoutRefresh,
    strict,
    issues: fileIssues,
    accounts,
    ok: !fileHasError && !accountHasError && !(strict && hasWarning),
  }
}

/** 把导出文件包装成 admin 导入接口的请求体(不写盘、不回显凭证) */
export function toImportRequestBody(
  raw: unknown,
  providerCode: RelayProviderCode,
): { providerCode: RelayProviderCode; accounts: unknown[] } {
  const accounts = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw['accounts'])
      ? raw['accounts']
      : []
  return { providerCode, accounts }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠