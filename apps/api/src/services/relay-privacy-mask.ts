// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 隐私脱敏占位符(2026-12-20 立,对标 Magpie 的 privacy masking)。
 *
 * 目标:开启后,出站到上游模型的 prompt 里凡是命中规则的敏感信息(私钥 / API Key /
 * 邮箱 / 身份证 / 银行卡 / 手机号)一律替换成 `{{KIND_n}}` 占位符;上游响应回来时
 * 再把占位符还原成原文。原始值只存在本次请求内存里,不落库、不写日志。
 *
 * 单一真相源(2026-12-20 收口):凭据族(私钥 / Bearer / sk- / AWS / GitHub / AIza /
 * JWT / 通用 k=v 赋值等)的正则**不再本文件自持**,一律从共享层唯一规则源
 * `@ihui/shared/utils/redact` 的 `SECRET_RULES` / `EMAIL_RE` 派生(与日志脱敏
 * `log-sanitizer.ts`、凭据文本脱敏 `utils/redact-credential-text.ts` 吃同一份);
 * 本文件只保留共享层没有的三档平台规则:身份证号 / 银行卡号 / 手机号。
 *
 * 开关:环境变量 `RELAY_PRIVACY_MASK` = `1|true|on|yes`(默认关)。
 * fail-closed:调用方在开启时若脱敏抛错必须拒绝请求,不得静默放行原文。
 */
import { createHash } from 'node:crypto'
import { EMAIL_RE, SECRET_RULES } from '@ihui/shared/utils/redact'
import {
  isLocalPrivacyModelConfigured,
  minePrivacyWithLocalModel,
  type PrivacyLocalEntity,
} from './relay-privacy-local-model.js'
import {
  BUILTIN_PRIVACY_MODEL_WEIGHTS,
  isBuiltinPrivacyModelEnabled,
  minePrivacyWithBuiltinModel,
} from './relay-privacy-builtin-model.js'

export type PrivacyMaskKind =
  | 'private_key'
  | 'api_key'
  | 'email'
  | 'id_card'
  | 'bank_card'
  | 'phone'
  | 'person'
  | 'address'
  | 'password'
  | 'other'

export interface PrivacyMaskRule {
  kind: PrivacyMaskKind
  /** 占位符里的类型标签,如 email → {{EMAIL_1}} */
  tag: string
  pattern: RegExp
  label: string
}

function cloneGlobalPattern(pattern: RegExp): RegExp {
  const flags = pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`
  return new RegExp(pattern.source, flags)
}

/**
 * 凭据族规则:从共享层 `SECRET_RULES` 派生(私钥块排最前,其余保持共享层原顺序)。
 * 共享层里带 `$1` 前缀的规则(Bearer / URL 内联凭据 / 通用 k=v 赋值)在这里整段替占位符,
 * 还原时整段换回原文,不丢原文任何字节。
 */
function credentialRulesFromShared(): PrivacyMaskRule[] {
  const pem: PrivacyMaskRule[] = []
  const others: PrivacyMaskRule[] = []
  for (const rule of SECRET_RULES) {
    const isPem = /PRIVATE KEY/.test(rule.pattern.source)
    const label = isPem ? '私钥' : /bearer/i.test(rule.pattern.source) ? 'Bearer 令牌' : 'API Key'
    const item: PrivacyMaskRule = {
      kind: isPem ? 'private_key' : 'api_key',
      tag: isPem ? 'PRIVATE_KEY' : 'API_KEY',
      label,
      pattern: cloneGlobalPattern(rule.pattern),
    }
    if (isPem) pem.push(item)
    else others.push(item)
  }
  return [...pem, ...others]
}

/**
 * 规则表(顺序即优先级:私钥 > 其他凭据 > 邮箱 > 身份证 > 银行卡 > 手机号)。
 * 后面的规则看到的已是前面替过占位符的文本,所以顺序必须保证占位符本身不会再被命中。
 */
export const PRIVACY_MASK_RULES: readonly PrivacyMaskRule[] = [
  ...credentialRulesFromShared(),
  {
    kind: 'email',
    tag: 'EMAIL',
    label: '邮箱',
    pattern: cloneGlobalPattern(EMAIL_RE),
  },
  {
    kind: 'id_card',
    tag: 'ID_CARD',
    label: '身份证号',
    pattern:
      /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![0-9A-Za-z])/g,
  },
  {
    kind: 'bank_card',
    tag: 'BANK_CARD',
    label: '银行卡号',
    pattern: /(?<!\d)(?:62\d{14,17}|4\d{15}|5[1-5]\d{14}|3[47]\d{13})(?!\d)/g,
  },
  {
    kind: 'phone',
    tag: 'PHONE',
    label: '手机号',
    pattern: /(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d{9}(?!\d)/g,
  },
]

/** 本地模型挖掘出的实体类型 → 占位符标签/动作键（动作键也进 builtinKeys，可在 RELAY_PRIVACY_MASK_ACTIONS 覆盖）。 */
const LOCAL_MODEL_ENTITY_META: Record<
  PrivacyLocalEntity['kind'],
  { kind: PrivacyMaskKind; key: string; tag: string; label: string }
> = {
  person: { kind: 'person', key: 'person', tag: 'PERSON', label: '姓名' },
  address: { kind: 'address', key: 'address', tag: 'ADDRESS', label: '地址' },
  password: { kind: 'password', key: 'password', tag: 'PASSWORD', label: '密码' },
  other: { kind: 'other', key: 'other', tag: 'SENSITIVE_ENTITY', label: '其他敏感实体' },
}

export function isPrivacyMaskEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const v = (env.RELAY_PRIVACY_MASK ?? '').trim().toLowerCase()
  return v === '1' || v === 'true' || v === 'on' || v === 'yes'
}

// ── 可配置策略（2026-12-20，对标 Magpie 自定义规则 Mask/Warn/Block + Never mask）──
// 环境变量：
// - RELAY_PRIVACY_MASK_ACTION：全局默认动作 mask（默认）| warn（不脱敏但计数告警）| block（命中即 503 拦截）
// - RELAY_PRIVACY_MASK_ACTIONS：按规则覆盖动作，如 `api_key:block,email:warn,EMPLOYEE_ID:block`
//   （键 = 内置 kind，或自定义规则的 tag 大写）
// - RELAY_PRIVACY_MASK_NEVER：永不脱敏的清单，逗号分隔；普通字符串按「命中的敏感串包含它」跳过，
//   `/正则/flags` 形态按正则跳过（如 `aizhs.top,502319984@qq.com`）
// - RELAY_PRIVACY_MASK_CUSTOM：自定义规则 JSON 数组，元素 `{ tag, label?, pattern, flags?, action? }`
//   （tag 仅大写字母/数字/下划线，不能与内置占位符标签冲突；pattern 可写正则字面量 `/.../i` 或纯正则体）
// 配置非法一律抛错（fail-closed：调用方会返回 503，绝不静默按默认放行原文）。

export type PrivacyMaskAction = 'mask' | 'warn' | 'block'

export interface CustomPrivacyMaskRule {
  /** 占位符标签（大写），如 EMPLOYEE_ID → {{EMPLOYEE_ID_1}} */
  tag: string
  label: string
  pattern: RegExp
  /** 规则自带动作；缺省时看 RELAY_PRIVACY_MASK_ACTIONS[tag]，再缺省走全局默认动作 */
  action?: PrivacyMaskAction
}

export interface PrivacyMaskPolicy {
  defaultAction: PrivacyMaskAction
  /** 键 = 内置 kind 或自定义 tag（大写） */
  actions: Record<string, PrivacyMaskAction>
  neverLiterals: string[]
  neverRegexes: RegExp[]
  customRules: CustomPrivacyMaskRule[]
}

function parsePrivacyAction(raw: string): PrivacyMaskAction | null {
  const v = raw.trim().toLowerCase()
  return v === 'mask' || v === 'warn' || v === 'block' ? v : null
}

function compileUserPattern(raw: string, flagsRaw: string | undefined): RegExp {
  let body = raw
  let flags = flagsRaw ?? ''
  if (raw.startsWith('/') && raw.lastIndexOf('/') > 0) {
    const last = raw.lastIndexOf('/')
    const f = raw.slice(last + 1)
    if (/^[dgimsuvy]*$/.test(f)) {
      body = raw.slice(1, last)
      if (!flags) flags = f
    }
  }
  if (flags.includes('y')) throw new Error('隐私脱敏正则不支持粘性标志 y')
  const clean = flags.includes('g') ? flags : `${flags}g`
  try {
    return new RegExp(body, clean)
  } catch (e) {
    throw new Error(`隐私脱敏正则非法: ${e instanceof Error ? e.message : String(e)}`)
  }
}

const BUILTIN_TAGS: ReadonlySet<string> = new Set(PRIVACY_MASK_RULES.map((r) => r.tag))

/** 读取并校验脱敏策略（每次建会话时调用，环境变量改动即时生效）。 */
export function loadPrivacyMaskPolicy(
  env: Record<string, string | undefined> = process.env,
): PrivacyMaskPolicy {
  const rawDefault = (env.RELAY_PRIVACY_MASK_ACTION ?? '').trim()
  let defaultAction: PrivacyMaskAction = 'mask'
  if (rawDefault) {
    const parsed = parsePrivacyAction(rawDefault)
    if (!parsed) throw new Error(`RELAY_PRIVACY_MASK_ACTION 非法: ${rawDefault}`)
    defaultAction = parsed
  }

  // 自定义规则
  const customRules: CustomPrivacyMaskRule[] = []
  const rawCustom = (env.RELAY_PRIVACY_MASK_CUSTOM ?? '').trim()
  if (rawCustom) {
    let parsed: unknown
    try {
      parsed = JSON.parse(rawCustom)
    } catch {
      throw new Error('RELAY_PRIVACY_MASK_CUSTOM 不是合法 JSON')
    }
    if (!Array.isArray(parsed)) throw new Error('RELAY_PRIVACY_MASK_CUSTOM 必须是数组')
    const usedTags = new Set<string>()
    for (const item of parsed) {
      if (!item || typeof item !== 'object') throw new Error('RELAY_PRIVACY_MASK_CUSTOM 元素必须是对象')
      const rec = item as Record<string, unknown>
      const tagRaw = typeof rec['tag'] === 'string' ? rec['tag'].trim().toUpperCase() : ''
      if (!/^[A-Z][A-Z0-9_]{0,31}$/.test(tagRaw)) {
        throw new Error(`自定义脱敏规则 tag 非法: ${String(rec['tag'] ?? '')}`)
      }
      if (BUILTIN_TAGS.has(tagRaw) || usedTags.has(tagRaw)) {
        throw new Error(`自定义脱敏规则 tag 重复或与内置冲突: ${tagRaw}`)
      }
      usedTags.add(tagRaw)
      const patternRaw = typeof rec['pattern'] === 'string' ? rec['pattern'] : ''
      if (!patternRaw) throw new Error(`自定义脱敏规则 ${tagRaw} 缺少 pattern`)
      const flagsRaw = typeof rec['flags'] === 'string' ? rec['flags'] : undefined
      let action: PrivacyMaskAction | undefined
      if (rec['action'] !== undefined) {
        const parsedAction = typeof rec['action'] === 'string' ? parsePrivacyAction(rec['action']) : null
        if (!parsedAction) throw new Error(`自定义脱敏规则 ${tagRaw} 的 action 非法: ${String(rec['action'])}`)
        action = parsedAction
      }
      const labelRaw = typeof rec['label'] === 'string' ? rec['label'].trim() : ''
      customRules.push({
        tag: tagRaw,
        label: labelRaw || tagRaw,
        pattern: compileUserPattern(patternRaw, flagsRaw),
        ...(action ? { action } : {}),
      })
    }
  }

  // 按规则覆盖动作
  const builtinKeys = new Set<string>([
    ...PRIVACY_MASK_RULES.map((r) => r.kind),
    ...Object.values(LOCAL_MODEL_ENTITY_META).map((m) => m.key),
  ])
  const customKeys = new Set<string>(customRules.map((r) => r.tag))
  const actions: Record<string, PrivacyMaskAction> = {}
  const rawActions = env.RELAY_PRIVACY_MASK_ACTIONS ?? ''
  for (const piece of rawActions.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean)) {
    const idx = piece.lastIndexOf(':')
    if (idx <= 0) throw new Error(`RELAY_PRIVACY_MASK_ACTIONS 条目非法: ${piece}`)
    const keyRaw = piece.slice(0, idx).trim()
    const act = parsePrivacyAction(piece.slice(idx + 1))
    if (!act) throw new Error(`RELAY_PRIVACY_MASK_ACTIONS 动作非法: ${piece}`)
    const key = builtinKeys.has(keyRaw.toLowerCase()) ? keyRaw.toLowerCase() : keyRaw.toUpperCase()
    if (!builtinKeys.has(key) && !customKeys.has(key)) {
      throw new Error(`RELAY_PRIVACY_MASK_ACTIONS 未知规则键: ${keyRaw}`)
    }
    actions[key] = act
  }

  // 永不脱敏清单
  const neverLiterals: string[] = []
  const neverRegexes: RegExp[] = []
  const rawNever = env.RELAY_PRIVACY_MASK_NEVER ?? ''
  for (const piece of rawNever.split(',').map((s) => s.trim()).filter(Boolean)) {
    if (piece.startsWith('/') && piece.lastIndexOf('/') > 0) {
      const last = piece.lastIndexOf('/')
      const body = piece.slice(1, last)
      const f = piece.slice(last + 1)
      if (/^[dgimsuv]*$/.test(f)) {
        try {
          neverRegexes.push(new RegExp(body, f))
          continue
        } catch (e) {
          throw new Error(`RELAY_PRIVACY_MASK_NEVER 正则非法: ${e instanceof Error ? e.message : String(e)}`)
        }
      }
    }
    neverLiterals.push(piece)
  }

  return { defaultAction, actions, neverLiterals, neverRegexes, customRules }
}

interface ActiveMaskRule {
  /** 计数键：内置 kind 或自定义 tag */
  key: string
  kind: PrivacyMaskKind | null
  tag: string
  label: string
  pattern: RegExp
  action: PrivacyMaskAction
}

/** 一次请求内的脱敏会话:持有「原文 ↔ 占位符」双向表(仅内存)。 */
export class PrivacyMaskSession {
  private readonly originToPlaceholder = new Map<string, string>()
  private readonly placeholderToOrigin = new Map<string, string>()
  private readonly countByKey = new Map<string, number>()
  private readonly maskedKinds = new Set<PrivacyMaskKind>()
  private readonly rules: ActiveMaskRule[]
  private readonly policy: PrivacyMaskPolicy
  private hitCount = 0
  private warnHitCount = 0
  private blockHitCount = 0
  private readonly warnLabelSet = new Set<string>()
  private readonly blockLabelSet = new Set<string>()

  constructor(policy?: PrivacyMaskPolicy) {
    this.policy = policy ?? loadPrivacyMaskPolicy()
    const builtin: ActiveMaskRule[] = PRIVACY_MASK_RULES.map((r) => ({
      key: r.kind,
      kind: r.kind,
      tag: r.tag,
      label: r.label,
      pattern: r.pattern,
      action: this.policy.actions[r.kind] ?? this.policy.defaultAction,
    }))
    const custom: ActiveMaskRule[] = this.policy.customRules.map((r) => ({
      key: r.tag,
      kind: null,
      tag: r.tag,
      label: r.label,
      pattern: r.pattern,
      action: r.action ?? this.policy.actions[r.tag] ?? this.policy.defaultAction,
    }))
    this.rules = [...builtin, ...custom]
  }

  private isNever(match: string): boolean {
    for (const lit of this.policy.neverLiterals) {
      if (match.includes(lit)) return true
    }
    for (const re of this.policy.neverRegexes) {
      re.lastIndex = 0
      if (re.test(match)) return true
    }
    return false
  }

  /** 按规则动作处理单个命中串：返回占位符或原文（warn/never），并维护本次会话统计。 */
  private maskOne(
    match: string,
    meta: { key: string; kind: PrivacyMaskKind | null; tag: string; label: string; action: PrivacyMaskAction },
  ): string {
    if (this.isNever(match)) return match
    if (meta.action === 'warn') {
      this.warnHitCount += 1
      this.warnLabelSet.add(meta.label)
      return match
    }
    if (meta.action === 'block') {
      this.blockHitCount += 1
      this.blockLabelSet.add(meta.label)
      return match
    }
    this.hitCount += 1
    const existing = this.originToPlaceholder.get(match)
    if (existing) return existing
    const n = (this.countByKey.get(meta.key) ?? 0) + 1
    this.countByKey.set(meta.key, n)
    if (meta.kind) this.maskedKinds.add(meta.kind)
    const placeholder = `{{${meta.tag}_${n}}}`
    this.originToPlaceholder.set(match, placeholder)
    this.placeholderToOrigin.set(placeholder, match)
    return placeholder
  }

  /** 把一段文本里的敏感信息替成占位符;同一原文重复出现复用同一占位符。 */
  maskText(text: string): string {
    if (!text) return text
    let out = text
    for (const rule of this.rules) {
      // 快判:规则一定命中不了就不进 replace 回调
      rule.pattern.lastIndex = 0
      out = out.replace(rule.pattern, (match) => this.maskOne(match, rule))
    }
    return out
  }

  /** 把本地模型挖出的逐字实体替成占位符（跳过已被正则替换/永不脱敏/原文不存在）。 */
  maskMinedEntities(text: string, entities: PrivacyLocalEntity[]): string {
    let out = text
    for (const entity of entities) {
      if (!entity.text || !out.includes(entity.text)) continue
      const meta = LOCAL_MODEL_ENTITY_META[entity.kind] ?? LOCAL_MODEL_ENTITY_META.other
      const action = this.policy.actions[meta.key] ?? this.policy.defaultAction
      const parts = out.split(entity.text)
      let rebuilt = parts[0]
      for (let i = 1; i < parts.length; i += 1) {
        rebuilt += this.maskOne(entity.text, { ...meta, action }) + parts[i]
      }
      out = rebuilt
    }
    return out
  }

  /**
   * 规则脱敏 + 内置上下文模型（默认开启，权重内嵌零依赖）+ 可选外部本机模型补充挖掘。
   * 外部模型抛错直接向上抛，由路由 fail-closed 返回 503；内置模型纯函数不会失败。
   */
  async maskTextAsync(text: string, env: Record<string, string | undefined> = process.env): Promise<string> {
    if (!text) return text
    // 外部模型先调用：若它不可用/输出非法直接抛出，此时会话尚未记入任何脱敏命中，
    // 不留下半截状态（fail-closed 原子性）。
    const externalEntities = isLocalPrivacyModelConfigured(env)
      ? await minePrivacyWithLocalModel(text, { env })
      : []
    const masked = this.maskText(text)
    let out = masked
    if (isBuiltinPrivacyModelEnabled(env)) {
      const builtinEntities = minePrivacyWithBuiltinModel(masked, { env })
      if (builtinEntities.length > 0) out = this.maskMinedEntities(out, builtinEntities)
    }
    if (externalEntities.length > 0) out = this.maskMinedEntities(out, externalEntities)
    return out
  }

  /** 深度遍历:字符串→maskText,数组/对象递归克隆。 */
  maskValue(value: unknown): unknown {
    if (typeof value === 'string') return this.maskText(value)
    if (Array.isArray(value)) return value.map((v) => this.maskValue(v))
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] = this.maskValue(v)
      }
      return out
    }
    return value
  }

  /**
   * 脱敏聊天消息:只动正文文本(字符串 content 或 content 数组里 type=text 的 text)
   * 与 assistant.tool_calls[].function.arguments;图片/URL 等结构原样不动(误伤 URL 会坏事)。
   */
  maskMessages<T extends Array<Record<string, unknown>>>(messages: T): T {
    const masked = messages.map((msg) => {
      const copy: Record<string, unknown> = { ...msg }
      if (typeof msg['content'] === 'string') {
        copy['content'] = this.maskText(msg['content'])
      } else if (Array.isArray(msg['content'])) {
        copy['content'] = (msg['content'] as unknown[]).map((part) => {
          if (
            part &&
            typeof part === 'object' &&
            (part as Record<string, unknown>)['type'] === 'text' &&
            typeof (part as Record<string, unknown>)['text'] === 'string'
          ) {
            const p = part as Record<string, unknown>
            return { ...p, text: this.maskText(p['text'] as string) }
          }
          return part
        })
      }
      if (Array.isArray(msg['tool_calls'])) {
        copy['tool_calls'] = (msg['tool_calls'] as unknown[]).map((tc) => {
          if (!tc || typeof tc !== 'object') return tc
          const t = tc as Record<string, unknown>
          const fn = t['function']
          if (!fn || typeof fn !== 'object') return tc
          const f = fn as Record<string, unknown>
          if (typeof f['arguments'] !== 'string') return tc
          return { ...t, function: { ...f, arguments: this.maskText(f['arguments']) } }
        })
      }
      return copy
    })
    return masked as T
  }

  /** maskMessages 的异步版本：额外执行本机模型补充挖掘（未配置时结果与同步版一致）。 */
  async maskMessagesAsync<T extends Array<Record<string, unknown>>>(
    messages: T,
    env: Record<string, string | undefined> = process.env,
  ): Promise<T> {
    const masked: Array<Record<string, unknown>> = []
    for (const msg of messages) {
      const copy: Record<string, unknown> = { ...msg }
      if (typeof msg['content'] === 'string') {
        copy['content'] = await this.maskTextAsync(msg['content'], env)
      } else if (Array.isArray(msg['content'])) {
        const parts: unknown[] = []
        for (const part of msg['content'] as unknown[]) {
          if (
            part &&
            typeof part === 'object' &&
            (part as Record<string, unknown>)['type'] === 'text' &&
            typeof (part as Record<string, unknown>)['text'] === 'string'
          ) {
            const p = part as Record<string, unknown>
            parts.push({ ...p, text: await this.maskTextAsync(p['text'] as string, env) })
          } else {
            parts.push(part)
          }
        }
        copy['content'] = parts
      }
      if (Array.isArray(msg['tool_calls'])) {
        const calls: unknown[] = []
        for (const tc of msg['tool_calls'] as unknown[]) {
          if (!tc || typeof tc !== 'object') {
            calls.push(tc)
            continue
          }
          const t = tc as Record<string, unknown>
          const fn = t['function']
          if (!fn || typeof fn !== 'object') {
            calls.push(tc)
            continue
          }
          const f = fn as Record<string, unknown>
          if (typeof f['arguments'] !== 'string') {
            calls.push(tc)
            continue
          }
          calls.push({
            ...t,
            function: { ...f, arguments: await this.maskTextAsync(f['arguments'], env) },
          })
        }
        copy['tool_calls'] = calls
      }
      masked.push(copy)
    }
    return masked as T
  }

  /** 把文本里的占位符还原成原文。 */
  unmaskText(text: string): string {
    if (!text || this.placeholderToOrigin.size === 0 || !text.includes('{{')) return text
    let out = text
    for (const [placeholder, origin] of this.placeholderToOrigin) {
      if (out.includes(placeholder)) out = out.split(placeholder).join(origin)
    }
    return out
  }

  /** 深度遍历还原:字符串→unmaskText,数组/对象递归克隆。 */
  unmaskValue(value: unknown): unknown {
    if (typeof value === 'string') return this.unmaskText(value)
    if (Array.isArray(value)) return value.map((v) => this.unmaskValue(v))
    if (value && typeof value === 'object') {
      const out: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
        out[k] = this.unmaskValue(v)
      }
      return out
    }
    return value
  }

  lookupPlaceholder(placeholder: string): string | undefined {
    return this.placeholderToOrigin.get(placeholder)
  }

  get hits(): number {
    return this.hitCount
  }

  /** warn 动作命中的次数（原文照发，只计数告警） */
  get warnHits(): number {
    return this.warnHitCount
  }

  /** block 动作命中的次数（原文未脱敏，调用方应 503 拦截） */
  get blockHits(): number {
    return this.blockHitCount
  }

  /** 是否命中 block 规则：调用方看到 true 必须拒绝请求（fail-closed） */
  get blocked(): boolean {
    return this.blockHitCount > 0
  }

  /** 命中 block 规则的规则名（只给标签，不含原文） */
  blockedLabels(): string[] {
    return [...this.blockLabelSet]
  }

  /** 命中 warn 规则的规则名 */
  warnedLabels(): string[] {
    return [...this.warnLabelSet]
  }

  get placeholderCount(): number {
    return this.placeholderToOrigin.size
  }

  get active(): boolean {
    return this.placeholderToOrigin.size > 0
  }

  kinds(): PrivacyMaskKind[] {
    return [...this.maskedKinds]
  }

  /** 占位符原文列表(仅测试/内审用)。 */
  placeholders(): string[] {
    return [...this.placeholderToOrigin.keys()]
  }
}

export function createPrivacyMaskSession(policy?: PrivacyMaskPolicy): PrivacyMaskSession {
  return new PrivacyMaskSession(policy)
}

export interface PrivacyMaskSummary {
  enabled: true
  hits: number
  distinct: number
  kinds: PrivacyMaskKind[]
  /** warn 动作命中次数（仅 >0 时出现） */
  warned?: number
  /** block 动作命中次数（仅 >0 时出现） */
  blocked?: number
}

/** 审计用摘要;没有任何命中返回 null(不往流水 metadata 里塞空字段)。 */
export function privacyMaskSummary(session: PrivacyMaskSession | null | undefined): PrivacyMaskSummary | null {
  if (!session) return null
  if (session.hits === 0 && session.warnHits === 0 && session.blockHits === 0) return null
  const summary: PrivacyMaskSummary = {
    enabled: true,
    hits: session.hits,
    distinct: session.placeholderCount,
    kinds: session.kinds(),
  }
  if (session.warnHits > 0) summary.warned = session.warnHits
  if (session.blockHits > 0) summary.blocked = session.blockHits
  return summary
}

/** 流式响应 metadata 的隐私脱敏回执键:未命中脱敏时返回空对象。 */
export function privacyMaskMeta(session: PrivacyMaskSession | null | undefined): Record<string, unknown> {
  const s = privacyMaskSummary(session)
  return s ? { privacyMasked: s } : {}
}

/** 审计里只记摘要指纹,不回写原文(原文只活在本请求内存)。 */
export function privacyMaskFingerprint(session: PrivacyMaskSession): string {
  const h = createHash('sha256')
  for (const p of session.placeholders().sort()) h.update(p).update('\n')
  return h.digest('hex').slice(0, 16)
}

// =============================================================================
// 流式还原:占位符可能被上游拆到相邻两帧里({{EM + AIL_1}}),按字段缓冲跨帧拼好
// =============================================================================

/** 单个文本字段的流式还原器:push 扔进增量文本,flush 吐出结尾被扣留的尾巴。 */
export class PlaceholderStreamUnmasker {
  private buf = ''
  constructor(private readonly lookup: (placeholder: string) => string | undefined) {}

  push(chunk: string): string {
    if (!chunk) return ''
    if (!this.buf && !chunk.includes('{')) return chunk
    this.buf += chunk
    return this.drain(false)
  }

  flush(): string {
    return this.drain(true)
  }

  private drain(final: boolean): string {
    let out = ''
    for (;;) {
      const idx = this.buf.indexOf('{{')
      if (idx === -1) {
        if (final) {
          out += this.buf
          this.buf = ''
        } else {
          // 末尾单个 '{' 可能是下一帧 '{{' 的开头 → 扣留到下一帧再判
          const hold = this.buf.endsWith('{') ? 1 : 0
          out += this.buf.slice(0, this.buf.length - hold)
          this.buf = this.buf.slice(this.buf.length - hold)
        }
        return out
      }
      out += this.buf.slice(0, idx)
      this.buf = this.buf.slice(idx)
      const end = this.buf.indexOf('}}', 2)
      if (end === -1) {
        // 不完整:还在候选占位符里(≤64 字符)→ 等下一帧;超长/收尾 → 当普通文本吐出 '{{'
        if (final || this.buf.length > 64) {
          out += this.buf.slice(0, 2)
          this.buf = this.buf.slice(2)
          continue
        }
        return out
      }
      const token = this.buf.slice(0, end + 2)
      const origin = this.lookup(token)
      out += origin !== undefined ? origin : token
      this.buf = this.buf.slice(end + 2)
    }
  }
}

export interface PrivacyStreamUnmasker {
  session: PrivacyMaskSession
  content: PlaceholderStreamUnmasker
  reasoning: PlaceholderStreamUnmasker
  toolArgs: Map<string, PlaceholderStreamUnmasker>
  /** 还原一条 SSE data 行(输入 `data: {...}\n\n` 形态,尾部换行原样保留) */
  unmaskLine: (line: string) => string
  /** 流收尾:吐出所有被扣留的尾巴,按 OpenAI delta 形状返回;空数组 = 无残留 */
  flush: () => Array<Record<string, unknown>>
}

/** 为一次流式响应建还原器(verbatim SSE 用 unmaskLine;text 直发用 content.push)。 */
export function createPrivacyStreamUnmasker(session: PrivacyMaskSession): PrivacyStreamUnmasker {
  const lookup = (ph: string) => session.lookupPlaceholder(ph)
  const content = new PlaceholderStreamUnmasker(lookup)
  const reasoning = new PlaceholderStreamUnmasker(lookup)
  const toolArgs = new Map<string, PlaceholderStreamUnmasker>()
  const toolUnmaskerOf = (key: string): PlaceholderStreamUnmasker => {
    let u = toolArgs.get(key)
    if (!u) {
      u = new PlaceholderStreamUnmasker(lookup)
      toolArgs.set(key, u)
    }
    return u
  }

  const unmaskLine = (line: string): string => {
    const stripped = line.replace(/\r?\n+$/, '')
    const trailing = line.slice(stripped.length)
    if (!stripped.startsWith('data:')) return session.unmaskText(line)
    const payload = stripped.slice(5).trim()
    if (!payload || payload === '[DONE]') return line
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      return session.unmaskText(line)
    }
    if (!parsed || typeof parsed !== 'object') return line
    const record = parsed as Record<string, unknown>
    const choices = record['choices']
    if (Array.isArray(choices)) {
      for (const ch of choices) {
        if (!ch || typeof ch !== 'object') continue
        const c = ch as Record<string, unknown>
        const delta = c['delta']
        if (!delta || typeof delta !== 'object') continue
        const d = delta as Record<string, unknown>
        if (typeof d['content'] === 'string' && d['content'].length > 0) {
          d['content'] = content.push(d['content'])
        }
        for (const rk of ['reasoning_content', 'reasoning']) {
          if (typeof d[rk] === 'string' && (d[rk] as string).length > 0) {
            d[rk] = reasoning.push(d[rk] as string)
          }
        }
        const tcs = d['tool_calls']
        if (Array.isArray(tcs)) {
          for (let j = 0; j < tcs.length; j += 1) {
            const tc = tcs[j]
            if (!tc || typeof tc !== 'object') continue
            const tcRec = tc as Record<string, unknown>
            const fn = tcRec['function']
            if (!fn || typeof fn !== 'object') continue
            const f = fn as Record<string, unknown>
            if (typeof f['arguments'] !== 'string' || f['arguments'].length === 0) continue
            const choiceIndex = typeof c['index'] === 'number' ? c['index'] : 0
            const toolIndex = typeof tcRec['index'] === 'number' ? tcRec['index'] : j
            f['arguments'] = toolUnmaskerOf(`${choiceIndex}:${toolIndex}`).push(f['arguments'])
          }
        }
      }
    }
    return `data: ${JSON.stringify(record)}${trailing}`
  }

  const flush = (): Array<Record<string, unknown>> => {
    const out: Array<Record<string, unknown>> = []
    const restContent = content.flush()
    if (restContent) out.push({ content: restContent })
    const restReasoning = reasoning.flush()
    if (restReasoning) out.push({ reasoning_content: restReasoning })
    for (const [key, u] of toolArgs) {
      const rest = u.flush()
      if (!rest) continue
      const toolIndex = Number(key.split(':')[1]) || 0
      out.push({ tool_calls: [{ index: toolIndex, function: { arguments: rest } }] })
    }
    return out
  }

  return { session, content, reasoning, toolArgs, unmaskLine, flush }
}

// =============================================================================
// Insights › Masking 审计状态与 Try it（2026-12-20）
// =============================================================================

export interface PrivacyMaskAdminStatus {
  enabled: boolean
  builtinModel: {
    enabled: boolean
    version: string
    featureKinds: string[]
    threshold: number
  }
  externalLocalModel: {
    configured: boolean
    model?: string
    urlHost?: string
    error?: string
  }
  policy: {
    defaultAction: PrivacyMaskAction
    actions: Record<string, PrivacyMaskAction>
    customRuleTags: string[]
    neverLiteralCount: number
    neverRegexCount: number
  } | null
  policyError?: string
}

/** 管理端只读状态：开关、内置模型、外部本机模型、策略（不返回 Key / Never 原文）。 */
export function privacyMaskAdminStatus(
  env: Record<string, string | undefined> = process.env,
): PrivacyMaskAdminStatus {
  let policy: PrivacyMaskPolicy | null = null
  let policyError: string | undefined
  try {
    policy = loadPrivacyMaskPolicy(env)
  } catch (e) {
    policyError = e instanceof Error ? e.message : String(e)
  }
  let external: PrivacyMaskAdminStatus['externalLocalModel'] = { configured: isLocalPrivacyModelConfigured(env) }
  if (external.configured) {
    try {
      const rawUrl = String(env.RELAY_PRIVACY_LOCAL_MODEL_URL ?? '').trim()
      const parsed = new URL(rawUrl)
      external = {
        configured: true,
        model: String(env.RELAY_PRIVACY_LOCAL_MODEL_NAME ?? '').trim() || 'privacy-filter',
        urlHost: parsed.host,
      }
    } catch (e) {
      external = {
        configured: true,
        error: e instanceof Error ? e.message : String(e),
      }
    }
  }
  return {
    enabled: isPrivacyMaskEnabled(env),
    builtinModel: {
      enabled: isBuiltinPrivacyModelEnabled(env),
      version: BUILTIN_PRIVACY_MODEL_WEIGHTS.version,
      featureKinds: Object.keys(BUILTIN_PRIVACY_MODEL_WEIGHTS.features),
      threshold: BUILTIN_PRIVACY_MODEL_WEIGHTS.threshold,
    },
    externalLocalModel: external,
    policy: policy
      ? {
          defaultAction: policy.defaultAction,
          actions: policy.actions,
          customRuleTags: policy.customRules.map((r) => r.tag),
          neverLiteralCount: policy.neverLiterals.length,
          neverRegexCount: policy.neverRegexes.length,
        }
      : null,
    ...(policyError ? { policyError } : {}),
  }
}

export interface PrivacyMaskPreviewResult {
  masked: string
  hits: number
  distinct: number
  kinds: PrivacyMaskKind[]
  warnings: number
  blocked: boolean
  blockedLabels: string[]
  warnedLabels: string[]
  roundTripOk: boolean
}

/** Insights › Masking › Try it：对一段样例文本执行与真实请求同一套脱敏（不落库）。 */
export async function previewPrivacyMask(
  text: string,
  env: Record<string, string | undefined> = process.env,
): Promise<PrivacyMaskPreviewResult> {
  const session = createPrivacyMaskSession(loadPrivacyMaskPolicy(env))
  const masked = await session.maskTextAsync(text, env)
  return {
    masked,
    hits: session.hits,
    distinct: session.placeholderCount,
    kinds: session.kinds(),
    warnings: session.warnHits,
    blocked: session.blocked,
    blockedLabels: session.blockedLabels(),
    warnedLabels: session.warnedLabels(),
    roundTripOk: session.unmaskText(masked) === text,
  }
}