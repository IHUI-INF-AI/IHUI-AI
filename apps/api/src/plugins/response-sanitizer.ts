// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createHash, createHmac, randomBytes } from 'node:crypto'
import type {
  DoneFuncWithErrOrRes,
  FastifyInstance,
  FastifyPluginAsync,
  FastifyReply,
  FastifyRequest,
} from 'fastify'
import fp from 'fastify-plugin'
import { encryptJSON } from '../utils/crypto.js'

declare module 'fastify' {
  interface FastifyRequest {
    /** 数据主体访问自身数据时（如 GDPR 导出）设置为 true，跳过响应脱敏 */
    skipResponseSanitization?: boolean
  }
}

/**
 * 敏感字段脱敏规则（响应脱敏与日志脱敏共用）。
 * - 字段名匹配大小写不敏感，子串包含即命中（如 passwordHash / refreshToken 均命中）。
 * - 默认覆盖：password / phone / idCard / bankCard / email / token / secret / apiKey
 *
 * P0-5m(2026-07-30):增加 SAFE_KEYS 白名单,保护 LLM usage 计量字段(prompt_tokens /
 * completion_tokens / total_tokens)不被 "token" 子串规则误伤。这些字段是 OpenAI
 * 兼容协议必需的计费数据,脱敏会导致 /v1/chat/completions 响应 usage 为空。
 */
export const DEFAULT_SENSITIVE_KEYS = [
  'password',
  'phone',
  'idcard',
  'bankcard',
  'email',
  'token',
  'secret',
  'apikey', // 2026-07-24 安全加固:补 apiKey/api_key 脱敏,防 LLM provider key 泄露
  // 2026-11-01 安全强化:补齐注释里承诺过、但**从未生效**的键。
  //
  // 成因值得记一笔:上面那行注释写着"补 apiKey/api_key 脱敏",而判据是**子串包含**
  // (`lower.includes(k)`)。`'api_key'.includes('apikey')` === false —— 下划线把两个词
  // 断开了,所以 `api_key` 从来没被这条规则命中过。注释承诺与代码行为在同一个常量上
  // 分叉,而没有任何测试会红:它只是"少遮了一个名字"。
  //
  // 同一族还缺 authorization / cookie / dsn / private_key / credential —— 响应面原先
  // **只有字段名这一维**(日志面另有按形状兜的 SECRET_RULES),漏一个名字就整值出仓。
  'api_key',
  'authorization',
  'private_key',
  'cookie',
  'dsn',
  'credential',
] as const

/**
 * 白名单:即便命中敏感规则也不脱敏(调用方必需的字段)。
 * P0-5m(2026-07-30):prompt_tokens 等含 "token" 子串会被误伤,导致 usage 返回 ***
 * 2026-10-26:`GET /api/csrf-token` 的 `csrfToken` 同样被 "token" 子串打码成 `***`,
 *   而配套 cookie 是 HttpOnly —— 前端只能从响应体取,端点因此事实上不可用。
 *   CSRF token 本就是**要交给客户端的凭据**(双提交校验的一半),不属于敏感数据。
 */
const SAFE_KEYS: ReadonlySet<string> = new Set([
  'prompt_tokens',
  'completion_tokens',
  'total_tokens',
  'csrftoken',
  // 2026-10-27:号池管理页列表投影直接吃这三个字段 —— 前两个是**时间戳**、最后一个是
  // **布尔**,都不含凭据本体。此前被 "token" 子串误伤成 "***",前端 `new Date('***')`
  // 抛 RangeError: Invalid time value ⇒ 整页崩溃(admin 真机复现,非单测可覆盖)。
  'tokenexpiresat',
  'refreshexpiresat',
  'hasrefreshtoken',
  // 2026-11-26:设备自助接入/配对兑换的响应体就是**要交给客户端的设备令牌**。
  // 此前被 "token" 子串误伤成 "***",桌面端拿不到可用的 device_token,整条
  // G5 自助接入链路在生产上不可用(与 pair-exchange 同因)。
  'device_token',
  // 2026-11-30:通知偏好里的 `emailEnabled` / `email_enabled` 是布尔开关,不是邮箱地址。
  // 被 "email" 子串规则整值打成 "***" 后,客户端只能按默认值兜底,邮件开关永远无法如实回显。
  // 2026-12-03:注册表治理字段,token 子串误伤会让审批 DELETE 与模型配置失真。
  'prechecktoken',
  'maxtokens',
  'emailenabled',
  'email_enabled',
  // 2026-12-04:API Key 列表/详情要回显的余额与累计用量。`tokenBalance` / `tokenUsedTotal`
  // 含 'token' 子串被整值打成 '***',而前端 `Intl.NumberFormat().format('***')` 得 NaN
  // ⇒ 卡片上显示成「Token 余额: NaN / 已用 Token: NaN」。这两个是**本人自己的计量数字**,
  // 不是凭据本体(secret 根本不在 select 里),按 SAFE_KEYS 既有语义放行。
  'tokenbalance',
  'tokenusedtotal',
  // 2026-12-05:成本预检的 token 计量字段(estimatedTokensIn/Out)是预检数字,
  // 不是凭据;此前被 'token' 子串误伤成 '***',前端只能读到字符串。按 SAFE_KEYS
  // 既有语义放行,凭据本体(secret/token 值)仍照常脱敏。
  'estimatedtokensin',
  'estimatedtokensout',
  'estimatedtokensoutlow',
  'estimatedtokensouthigh',
  'estimatedtokenslow',
  'estimatedtokenshigh',
  // 2026-12-05:既有 usageDetail 的 camelCase 计量键(promptTokens/completionTokens/
  // totalTokens/reasoningTokens/cacheReadTokens/cacheWriteTokens)同属计费数据,
  // 不是凭据;此前只白名单了 snake_case,历史回放读面被整值打成 '***'。
  'prompttokens',
  'completiontokens',
  'totaltokens',
  'reasoningtokens',
  'cachereadtokens',
  'cachewritetokens',
  // 2026-12-05:首字耗时是性能计量,不是凭据;不白名单会在回放里变成 0。
  'firsttokenms',
  // 2026-12-16:用量统计页的真机验收抓到 `/api/v1/ai/usage/{quota,stats}` 把
  // `used_tokens` / `total_input_tokens` / `total_output_tokens` 与 breakdown 里的
  // `input_tokens` / `output_tokens` 整值打成 "***"(含 'token' 子串)。这些是**本人自己的
  // token 计量数字**,凭据本体不在此端点的选列里;前端 formatTokens 收到字符串后只能原样
  // 渲染成 "***",表现为「已用 *** / 输入 *** / 输出 ***」。按 SAFE_KEYS 既有语义放行。
  // 注意:裸 `tokens` / `token` / `access_token` 等仍走敏感规则,不受此处影响。
  'used_tokens',
  'usedtokens',
  'total_input_tokens',
  'totalinputtokens',
  'total_output_tokens',
  'totaloutputtokens',
  'input_tokens',
  'inputtokens',
  'output_tokens',
  'outputtokens',
])

const MASK = '***'

/**
 * 协议面路径前缀:整体跳过脱敏。
 *
 * 为什么按路径豁免而不是逐字段白名单:isSensitiveKey 是**子串**匹配,而 OAuth/OIDC 的
 * RFC 字段名天生带 token/secret(规范定的名,我们改不了)。2026-09-21 生产实跑抓到:
 *  - `POST /oauth/token` → HTTP 200 但 `access_token:"***"`,客户端拿到一把假令牌,
 *    整条 OAuth 2.1 通道对外不可用(单测没挂本管线,所以一直全绿);
 *  - `/oauth/introspect` → `token_use:"***"`;
 *  - discovery 文档 → `token_endpoint_auth_methods_supported:"***"`(数组值一律打码),
 *    客户端据此选客户端鉴权方式,损坏即解析失败。
 * 这些响应体本身就是**要交付给客户端的凭据或公开元数据**,不含任何第三方用户数据。
 */
const PROTOCOL_NO_MASK_PREFIXES: readonly string[] = ['/oauth/', '/.well-known/']

/**
 * 公开只读计量数据:响应体里的 `tokens` 是模型用量字段，不是凭据。
 * 2026-11-28 生产实测:权威榜的 OpenRouter 列、真实用量第一卡片全被
 * `token` 子串规则打成 `***`，页面看起来像数据缺失。该端点只返回公开榜单，
 * 不含任何用户凭据，按路径整体豁免。
 */
const PUBLIC_DATA_NO_MASK_PREFIXES: readonly string[] = [
  '/api/ai-world/authoritative-leaderboard',
]

/** 命中豁免前缀则不脱敏;query 串不参与前缀判定。 */
export function isNoMaskPath(url: string): boolean {
  const path = url.split('?', 1)[0] ?? url
  return [...PROTOCOL_NO_MASK_PREFIXES, ...PUBLIC_DATA_NO_MASK_PREFIXES].some(
    (p) => path === p.slice(0, -1) || path.startsWith(p),
  )
}

export interface SanitizerOptions {
  /** 额外的敏感字段名（与默认列表合并，全部小写）。 */
  extraKeys?: readonly string[]
  /** Bug-125 扩展: 字段级规则, 命中时优先使用规则策略(覆盖默认 maskValue). */
  rules?: FieldMaskRule[]
  /** Bug-125 扩展: HMAC/AES 密钥, 未提供时随机生成(进程级). */
  secretKey?: Buffer
}

/** 构建敏感字段名集合（小写）。 */
export function buildSensitiveKeySet(extra?: readonly string[]): Set<string> {
  return new Set([...DEFAULT_SENSITIVE_KEYS, ...(extra ?? [])].map((k) => k.toLowerCase()))
}

/**
 * 判断字段名是否命中敏感规则（包含匹配，大小写不敏感）。
 *
 * P0-5m(2026-07-30):白名单优先,SAFE_KEYS 中的字段名即便命中敏感规则也不脱敏。
 */
export function isSensitiveKey(key: string, keys: Set<string>): boolean {
  const lower = key.toLowerCase()
  // 白名单优先(LLM usage 计量字段)
  if (SAFE_KEYS.has(lower)) return false
  for (const k of keys) {
    if (lower.includes(k)) return true
  }
  return false
}

/**
 * 按字段类型做差异化脱敏：
 * - phone：保留前 3 后 4
 * - email：保留首字符 + 域名
 * - 其余敏感字段：统一替换为 ***
 *
 * 注意: 此函数为旧版简单脱敏, 保留向后兼容 (log-sanitizer 依赖).
 * 新增字段请使用 MaskStrategy + DataMaskingPipeline.
 */
export function maskValue(key: string, value: unknown): unknown {
  if (typeof value !== 'string') return MASK
  const lower = key.toLowerCase()
  if (lower.includes('phone')) {
    return value.length <= 7 ? MASK : `${value.slice(0, 3)}****${value.slice(-4)}`
  }
  if (lower.includes('email')) {
    const at = value.indexOf('@')
    if (at < 1) return MASK
    return `${value[0]}***${value.slice(at)}`
  }
  if (lower.includes('idcard')) {
    return maskIdCard(value)
  }
  return MASK
}

// ============================================================
// Bug-125 扩展: 多策略脱敏 (HASH / HMAC / AES / ID_CARD 等)
// 参考: git show 3ee96cf0:server/app/utils/data_masking_pipeline.py
// ============================================================

/** 脱敏策略. */
export enum MaskStrategy {
  /** 全掩码: [REDACTED] */
  FULL = 'full',
  /** 部分掩码: 保留前 N 后 M */
  PARTIAL = 'partial',
  /** SHA256 哈希(截断 16 位) */
  HASH = 'hash',
  /** HMAC-SHA256(截断 16 位) */
  HMAC = 'hmac',
  /** AES-256-GCM 加密(生产级,可逆) */
  AES = 'aes',
  /** 邮箱: a***@e.com */
  EMAIL = 'email',
  /** 手机: 138****8000 */
  PHONE = 'phone',
  /** 身份证: 110101********1234 */
  ID_CARD = 'id_card',
  /** 仅保留前 N */
  KEEP_PREFIX = 'keep_prefix',
  /** 自定义函数 */
  CUSTOM = 'custom',
}

/** 字段脱敏规则. */
interface FieldMaskRule {
  /** 字段名(大小写不敏感, 子串匹配) */
  field: string
  /** 脱敏策略 */
  strategy: MaskStrategy
  /** PARTIAL/KEEP_PREFIX 保留前缀长度 */
  keepPrefix: number
  /** PARTIAL 保留后缀长度 */
  keepSuffix: number
  /** CUSTOM 策略的自定义函数 */
  customFn?: (value: unknown) => unknown
  /** 是否启用 */
  enabled: boolean
}

/** 脱敏审计记录. */
interface MaskAudit {
  ts: number
  field: string
  strategy: string
  /** 原值 hash(前 12 位), 便于审计追踪 */
  originalHash: string
  /** 脱敏后值(截断 50 字符) */
  replaced: string
}

/** 创建规则的便捷工厂. */
export function createMaskRule(
  field: string,
  strategy: MaskStrategy = MaskStrategy.FULL,
  opts: Partial<Omit<FieldMaskRule, 'field' | 'strategy'>> = {},
): FieldMaskRule {
  return {
    field,
    strategy,
    keepPrefix: opts.keepPrefix ?? 0,
    keepSuffix: opts.keepSuffix ?? 0,
    customFn: opts.customFn,
    enabled: opts.enabled ?? true,
  }
}

/** 部分掩码: 保留前 prefix + 后 suffix. */
function maskPartial(s: string, prefix: number, suffix: number): string {
  if (s.length <= prefix + suffix) return MASK
  if (suffix > 0) {
    return s.slice(0, prefix) + '*'.repeat(s.length - prefix - suffix) + s.slice(-suffix)
  }
  return s.slice(0, prefix) + '*'.repeat(s.length - prefix)
}

/** 邮箱掩码: a***@e.com. */
function maskEmail(s: string): string {
  const at = s.indexOf('@')
  if (at < 1) return maskPartial(s, 1, 0)
  return `${s[0]}***${s.slice(at)}`
}

/** 手机掩码: 138****8000. */
function maskPhone(s: string): string {
  const digits = s.replace(/\D/g, '')
  // F-462:7-10 位时 3 前缀 + 4 尾缀会重叠成"近乎明文",一律全掩码;标准 11 位及以上才用部分掩码
  if (digits.length >= 11) return `${digits.slice(0, 3)}****${digits.slice(-4)}`
  return MASK
}

/** 身份证掩码: 110101********1234. */
function maskIdCard(s: string): string {
  // F-460:长度 8~10 时 repeat(负数) 抛 RangeError(整包响应脱敏 fail-open)或 repeat(0) 全量泄漏;
  // 只有 ≥11 位(15/18 位证件号)才足以承载 6 前缀 + 4 尾缀的部分掩码
  if (s.length >= 11) return s.slice(0, 6) + '*'.repeat(s.length - 10) + s.slice(-4)
  return MASK
}

/** AES-256-GCM 加密(P0-6 安全加固:委托 crypto.ts 的 encryptJSON,IV 12 字节 + AuthTag)。
 * 返回 'AES:' + JSON({ iv, ciphertext, tag }),可用 aesDecrypt 还原。 */
function aesEncrypt(s: string): string {
  return 'AES:' + JSON.stringify(encryptJSON(s))
}

/** AES-256-GCM 解密(与 aesEncrypt 配对,用于需要还原脱敏数据的场景)。 */

/**
 * 按规则应用脱敏策略.
 * @param rule 字段规则
 * @param value 原值
 * @param secretKey HMAC/AES 用的密钥
 */
export function applyMaskStrategy(rule: FieldMaskRule, value: unknown, secretKey: Buffer): string {
  const s = String(value)
  switch (rule.strategy) {
    case MaskStrategy.FULL:
      return '[REDACTED]'
    case MaskStrategy.PARTIAL:
      return maskPartial(s, rule.keepPrefix, rule.keepSuffix)
    case MaskStrategy.KEEP_PREFIX:
      return s.length > rule.keepPrefix ? `${s.slice(0, rule.keepPrefix)}***` : '***'
    case MaskStrategy.HASH:
      return createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16)
    case MaskStrategy.HMAC:
      return createHmac('sha256', secretKey).update(s, 'utf8').digest('hex').slice(0, 16)
    case MaskStrategy.AES:
      return aesEncrypt(s)
    case MaskStrategy.EMAIL:
      return maskEmail(s)
    case MaskStrategy.PHONE:
      return maskPhone(s)
    case MaskStrategy.ID_CARD:
      return maskIdCard(s)
    case MaskStrategy.CUSTOM: {
      if (rule.customFn) {
        try {
          return String(rule.customFn(value))
        } catch {
          return '[ERROR]'
        }
      }
      return '[REDACTED]'
    }
    default:
      return '[REDACTED]'
  }
}

/**
 * 递归扫描对象/数组，对命中敏感字段名的值做脱敏。返回新对象（不改原对象）。
 *
 * 向后兼容: 第三个参数可选, 传入 rules + secretKey 时启用 Bug-125 多策略.
 *
 * 2027-01-02 性能修复：原实现无条件深拷贝每个对象/数组，导致 rewritePayload 里
 * `if (masked === data) return payload` 永远不成立——所有 JSON 响应都被重复
 * JSON.parse + 深拷贝 + JSON.stringify，白白消耗事件循环与堆内存。现在按需写时复制：
 * 未命中任何敏感字段时原样返回同一引用，命中路径才复制被修改的层级。
 */
export function sanitizeData(
  data: unknown,
  keys: Set<string>,
  opts?: { rules?: FieldMaskRule[]; secretKey?: Buffer },
): unknown {
  // P1 修复(2026-08-06):Error 的 message/stack 不是敏感字段,但 stack 是
  // 非枚举属性,原逻辑用 Object.entries 遍历会把它丢弃(Error 被转成只含
  // message 的普通对象),导致日志排障时堆栈丢失。这里显式保留 name/message/
  // stack/cause,仅对自身可枚举属性继续递归脱敏。
  if (data instanceof Error) {
    const out: Record<string, unknown> = { name: data.name, message: data.message }
    if (data.stack) out.stack = data.stack
    if (data.cause !== undefined) out.cause = sanitizeData(data.cause, keys, opts)
    return out
  }
  if (Array.isArray(data)) {
    let out: unknown[] | null = null
    for (let i = 0; i < data.length; i += 1) {
      const item = data[i]
      const next = sanitizeData(item, keys, opts)
      if (next !== item) {
        if (out === null) out = data.slice()
        out[i] = next
      }
    }
    return out ?? data
  }
  if (data && typeof data === 'object') {
    const rules = opts?.rules
    const secretKey = opts?.secretKey
    let out: Record<string, unknown> | null = null
    for (const [k, v] of Object.entries(data as Record<string, unknown>)) {
      // Bug-125: 优先匹配字段规则
      const rule = rules ? findRule(k, rules) : undefined
      let next: unknown
      let changed = false
      if (rule && rule.enabled) {
        next = applyMaskStrategy(rule, v, secretKey ?? DEFAULT_SECRET_KEY)
        changed = true
      } else if (
        isSensitiveKey(k, keys) &&
        // 2026-12-05:聊天消息的顶层 `tokens` 是数字用量(如 1583)或 null(用户消息
        // 尚无计量),不是凭据。仅放行这两种形状;字符串形态的 tokens(设备令牌/
        // OAuth 令牌)继续打码,避免为了一个计数把真正的令牌泄漏出去。
        !(
          k.toLowerCase() === 'tokens' &&
          (v === null || (typeof v === 'number' && Number.isFinite(v)))
        )
      ) {
        next = maskValue(k, v)
        changed = true
      } else {
        next = sanitizeData(v, keys, opts)
        changed = next !== v
      }
      if (changed) {
        if (out === null) out = { ...(data as Record<string, unknown>) }
        out[k] = next
      }
    }
    return out ?? data
  }
  return data
}

/** 按字段名查找规则(大小写不敏感, 子串匹配). */
function findRule(field: string, rules: FieldMaskRule[]): FieldMaskRule | undefined {
  const lower = field.toLowerCase()
  return rules.find((r) => r.enabled && lower.includes(r.field.toLowerCase()))
}

/** 默认密钥(P0-6:优先 RESPONSE_SANITIZER_KEY 环境变量,其次 CREDENTIALS_ENCRYPTION_KEY,最后随机)。
 * HMAC 策略使用此密钥;AES 策略委托 crypto.ts 的 encryptJSON(使用 CREDENTIALS_ENCRYPTION_KEY)。 */
const DEFAULT_SECRET_KEY: Buffer = (() => {
  const envKey = process.env.RESPONSE_SANITIZER_KEY
  if (envKey && envKey.length >= 32) return Buffer.from(envKey.slice(0, 32))
  const credKey = process.env.CREDENTIALS_ENCRYPTION_KEY
  if (credKey && credKey.length >= 32) return Buffer.from(credKey.slice(0, 32))
  return randomBytes(32)
})()

/**
 * 数据脱敏管道 (Bug-125).
 *
 * 在 sanitizeData 基础上提供: 规则管理 + 审计记录 + 统计.
 * 可独立使用, 也可由 responseSanitizerPlugin 内部调用.
 */
export class DataMaskingPipeline {
  private readonly secretKey: Buffer
  private readonly rules = new Map<string, FieldMaskRule>()
  private readonly audits: MaskAudit[] = []
  private readonly maxAudits = 2000
  private totalMasked = 0
  private totalSkipped = 0
  private totalFiltered = 0
  private readonly rowFilters: Array<(row: Record<string, unknown>) => boolean> = []

  constructor(opts: { secretKey?: Buffer; defaultStrategy?: MaskStrategy } = {}) {
    this.secretKey = opts.secretKey ?? randomBytes(32)
    void opts.defaultStrategy
  }

  /** 添加字段规则. */
  addRule(rule: FieldMaskRule): void {
    this.rules.set(rule.field, rule)
  }

  /** 移除字段规则. */
  removeRule(field: string): boolean {
    return this.rules.delete(field)
  }

  /** 添加行级过滤器 (返回 true 的行会被整体移除). */
  addRowFilter(fn: (row: Record<string, unknown>) => boolean): void {
    this.rowFilters.push(fn)
  }

  /** 递归脱敏单条数据. */
  mask(data: unknown, fieldName?: string): unknown {
    if (Array.isArray(data)) {
      return data.map((item) => this.mask(item))
    }
    if (data && typeof data === 'object') {
      return this.maskDict(data as Record<string, unknown>)
    }
    if (fieldName !== undefined) {
      return this.maskValue(fieldName, data)
    }
    return data
  }

  /** 脱敏行列表 (应用行级过滤). */
  maskRows(rows: Record<string, unknown>[]): Record<string, unknown>[] {
    const out: Record<string, unknown>[] = []
    for (const row of rows) {
      if (this.rowFilters.some((f) => f(row))) {
        this.totalFiltered += 1
        continue
      }
      out.push(this.maskDict(row))
    }
    return out
  }

  private maskDict(d: Record<string, unknown>): Record<string, unknown> {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(d)) {
      out[k] = this.mask(v, k)
    }
    return out
  }

  private maskValue(field: string, value: unknown): unknown {
    if (value === null || value === undefined) return value
    const rule = findRule(field, Array.from(this.rules.values()))
    if (!rule || !rule.enabled) {
      this.totalSkipped += 1
      return value
    }
    const res = applyMaskStrategy(rule, value, this.secretKey)
    this.totalMasked += 1
    this.audits.push({
      ts: Date.now() / 1000,
      field: rule.field,
      strategy: rule.strategy,
      originalHash: createHash('sha256').update(String(value), 'utf8').digest('hex').slice(0, 12),
      replaced: res.slice(0, 50),
    })
    if (this.audits.length > this.maxAudits) this.audits.shift()
    return res
  }

  /** 查询审计记录. */
  listAudits(limit = 100): MaskAudit[] {
    return this.audits.slice(-limit)
  }

  /** 统计. */
  stats(): {
    totalMasked: number
    totalSkipped: number
    totalFiltered: number
    ruleCount: number
    rowFilterCount: number
  } {
    return {
      totalMasked: this.totalMasked,
      totalSkipped: this.totalSkipped,
      totalFiltered: this.totalFiltered,
      ruleCount: this.rules.size,
      rowFilterCount: this.rowFilters.length,
    }
  }
}

/** 全局单例. */

/**
 * 响应脱敏管线：onSend 钩子，对 JSON 响应体递归脱敏敏感字段。
 * - 仅处理 application/json 且 2xx 响应
 * - SSE / 流式响应跳过（避免缓冲整流）
 * - 脱敏失败 fail-open（不影响正常响应）
 * - 数据主体访问自身数据时（如 GDPR 导出）可设置 request.skipResponseSanitization
 *   跳过脱敏，以保证数据主体合法访问其完整 PII
 */
const responseSanitizerPlugin: FastifyPluginAsync<SanitizerOptions> = async (
  server: FastifyInstance,
  opts: SanitizerOptions,
) => {
  const keys = buildSensitiveKeySet(opts.extraKeys)
  // Bug-125 扩展: 支持字段级规则 + 密钥
  const rules = opts.rules
  const secretKey = opts.secretKey ?? DEFAULT_SECRET_KEY
  const maskOpts = rules ? { rules, secretKey } : undefined

  /**
   * 计算脱敏后的响应体（纯同步：只有 JSON.parse / stringify 与对象遍历，没有任何 await）。
   * 命中豁免/解析失败时原样返回 payload，因此调用方一律 done(null, ...)。
   */
  function rewritePayload(request: FastifyRequest, reply: FastifyReply, payload: unknown): unknown {
    // 数据主体访问自身数据时跳过脱敏（GDPR 导出等场景）
    if (request.skipResponseSanitization) return payload
    // OAuth/OIDC 协议面、公开榜单计量数据整体豁免(理由见上方常量)
    if (isNoMaskPath(request.url)) return payload
    const contentType = reply.getHeader('content-type')
    if (typeof contentType !== 'string' || !contentType.includes('application/json')) {
      return payload
    }
    // SSE 不处理
    if (contentType.includes('text/event-stream')) return payload
    // 仅处理 2xx
    if (reply.statusCode < 200 || reply.statusCode >= 300) return payload
    if (typeof payload !== 'string' || payload.length === 0) return payload

    try {
      const data = JSON.parse(payload) as unknown
      const masked = sanitizeData(data, keys, maskOpts)
      // 未改动则返回原 payload（避免无谓的序列化）
      if (masked === data) return payload
      const body = JSON.stringify(masked)
      reply.header('content-length', Buffer.byteLength(body))
      return body
    } catch {
      // 脱敏失败不影响正常响应（fail-open）
      return payload
    }
  }

  // 刻意用**回调风格**而不是 async(2026-09-22):async onSend 会让 Fastify 5 的
  // `onSendHookRunner` 走 `result.then(handleResolve)`,把 writeHead 推到下一个微任务,
  // 留出"headers 已写出但 writableEnded 未置位"的交错窗口 → 生产日志里成对的
  // ERR_HTTP_HEADERS_SENT + FST_ERR_REP_ALREADY_SENT WARN。本钩子全程同步,
  // `done()` 同步调用即让整条钩子链在同一调用栈内走完。
  server.addHook(
    'onSend',
    (
      request: FastifyRequest,
      reply: FastifyReply,
      payload: unknown,
      done: DoneFuncWithErrOrRes,
    ) => {
      done(null, rewritePayload(request, reply, payload))
    },
  )
}

export default fp(responseSanitizerPlugin, {
  name: 'response-sanitizer-plugin',
  fastify: '5.x',
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠