// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 路由组规则引擎（2026-12-21 立，对标 Magpie routing group rules，纯函数、零 I/O）。
 *
 * 负责三件事：
 * 1. 从一轮请求里读出「事实」（新轮/工具续轮、最后一条用户消息、图片数、估算 token、推理强度、
 *    压缩请求、子代理、工作目录、系统提示词）；
 * 2. 按顺序匹配规则条件（tokens / 带图片 / 推理 / Agent / 压缩 / 目录 / 时段 / 星期 / when 表达式），
 *    收集意图候选并构造意图判断模型的提示词、解析它回答的编号；
 * 3. pause 规则（按时段/星期/Agent/目录把某个模型本轮移出组）。
 *
 * 决策编排（何时问分类器、如何把命中规则指定的模型置顶、会话保持）在 relay-routing-group.ts，
 * 本文件不碰数据库与网络，便于单测直接钉行为。
 */
import { createHash } from 'node:crypto'
import { estimateTextTokens } from '../utils/token-estimate.js'

export const ROUTING_GROUP_STAYS = ['auto', 'session', 'turn', 'off', 'strict'] as const
export type RoutingGroupStays = (typeof ROUTING_GROUP_STAYS)[number]

export function isValidRoutingGroupStays(raw: unknown): raw is RoutingGroupStays {
  return typeof raw === 'string' && (ROUTING_GROUP_STAYS as readonly string[]).includes(raw)
}

export function normalizeRoutingGroupStays(raw: unknown): RoutingGroupStays {
  return isValidRoutingGroupStays(raw) ? raw : 'auto'
}

/** 推理强度档位（低 → 高）。 */
export const EFFORT_LEVELS = ['none', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const
export type EffortLevel = (typeof EFFORT_LEVELS)[number]

export interface RoutingGroupRule {
  /** 命中后置顶的成员模型（与 pause 二选一/可同时写，但只有 use 型规则参与意图候选） */
  use?: string
  /** 命中后本轮强制使用的推理强度（none/minimal/low/medium/high/xhigh/max） */
  useEffort?: string
  /** 暂停型规则：在该规则条件成立时，把这个成员本轮移出组 */
  pause?: string
  /** 本轮（含工具往返）token ≥ N 才命中 */
  tokens?: number
  /** 带图片 / 不带图片 */
  hasImage?: boolean
  /** 开了推理 / 关了推理 */
  reasoning?: boolean
  /** 推理强度至少达到该档 */
  minEffort?: string
  /** 来自这些 Agent（caller.agent，大小写不敏感，支持 *） */
  agents?: string[]
  /** 意图描述（最多 200 字，由意图判断模型判定） */
  intent?: string
  /** Agent 正在压缩上下文（/compact、自动压缩总结） */
  compact?: boolean
  /** 项目文件夹（命中列出的文件夹之一或其子文件夹） */
  folders?: string[]
  /** 例外文件夹：工作目录落在其中时本条规则不生效（用于 pause/use） */
  exceptFolders?: string[]
  /** 生效时段 "HH:MM-HH:MM"（本机时钟，支持跨零点） */
  time?: string
  /** 生效星期：mon / mon-fri / 工作日 / weekend 等，数组内任一命中即成立 */
  days?: string[]
  /** 高级表达式：effort is off / effort is low / not subagent / subagent / system matches <正则> / system not matches <正则> */
  when?: string[]
}

function cleanStringList(raw: unknown, maxItems = 30, maxLen = 400): string[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const v = item.trim()
    if (!v || v.length > maxLen) continue
    out.push(v)
    if (out.length >= maxItems) break
  }
  return out.length > 0 ? out : undefined
}

/**
 * 规范化规则数组：丢弃非对象与无效条目（既无 use 又无 pause 的丢弃），
 * 数值/字符串做边界裁剪；不合法配置不让它炸路由（与 Magpie 保存校验不同，这里读侧宽容、写侧由 zod 把关）。
 */
export function normalizeRoutingGroupRules(raw: unknown): RoutingGroupRule[] {
  if (!Array.isArray(raw)) return []
  const out: RoutingGroupRule[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) continue
    const r = item as Record<string, unknown>
    const rule: RoutingGroupRule = {}
    const use = typeof r.use === 'string' ? r.use.trim() : ''
    const pause = typeof r.pause === 'string' ? r.pause.trim() : ''
    if (use) rule.use = use.slice(0, 200)
    if (pause) rule.pause = pause.slice(0, 200)
    if (!rule.use && !rule.pause) continue
    const useEffort = typeof r.useEffort === 'string' ? r.useEffort.trim().toLowerCase() : ''
    if (useEffort && (EFFORT_LEVELS as readonly string[]).includes(useEffort))
      rule.useEffort = useEffort
    if (typeof r.tokens === 'number' && Number.isFinite(r.tokens) && r.tokens > 0) {
      rule.tokens = Math.max(1, Math.trunc(r.tokens))
    }
    if (typeof r.hasImage === 'boolean') rule.hasImage = r.hasImage
    if (typeof r.reasoning === 'boolean') rule.reasoning = r.reasoning
    const minEffort = typeof r.minEffort === 'string' ? r.minEffort.trim().toLowerCase() : ''
    if (
      minEffort &&
      (EFFORT_LEVELS as readonly string[]).includes(minEffort) &&
      minEffort !== 'none'
    ) {
      rule.minEffort = minEffort
    }
    if (typeof r.intent === 'string') {
      const intent = r.intent.replace(/\s+/g, ' ').trim().slice(0, 200)
      if (intent) rule.intent = intent
    }
    if (typeof r.compact === 'boolean') rule.compact = r.compact
    if (typeof r.time === 'string') {
      const time = r.time.trim()
      if (/^\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2}$/.test(time)) rule.time = time.replace(/\s+/g, '')
    }
    const agents = cleanStringList(r.agents, 30, 64)
    if (agents) rule.agents = agents
    const folders = cleanStringList(r.folders, 20, 400)
    if (folders) rule.folders = folders
    const exceptFolders = cleanStringList(r.exceptFolders, 20, 400)
    if (exceptFolders) rule.exceptFolders = exceptFolders
    const days = cleanStringList(r.days, 14, 64)
    if (days) rule.days = days.map((d) => d.toLowerCase())
    const when = cleanStringList(r.when, 10, 300)
    if (when) rule.when = when
    out.push(rule)
  }
  return out
}

// ── 请求事实 ──

export interface RoutingRequestFacts {
  /** 最后一条用户消息的纯文本（去掉 `<system-reminder>`，最多 4000 字） */
  text: string
  hasImage: boolean
  imageCount: number
  /** 本轮请求的估算 token（含历史消息） */
  tokens: number
  /** 最后一条消息是新的用户发言（文字/图片且不带工具结果）→ 新一轮开始 */
  isNewTurn: boolean
  /** 最后一条消息是工具结果/助手续写 → 同一轮里的后续请求 */
  isToolContinuation: boolean
  /** 会话第一句用户消息的哈希（子代理与主代理共用 session 但第一句不同 → 分开记） */
  firstUserHash: string
  /** 本轮用户发言内容的哈希（识别是否换了新的一轮） */
  turnKey: string
  isCompaction: boolean
  isSubagent: boolean
  agent?: string
  /** 规范化后的推理强度（none/low/medium/high/xhigh/max；未传为空串） */
  reasoningEffort: string
  isReasoning: boolean
  folders: string[]
  systemText: string
  now: Date
}

export interface AnalyzeRoutingRequestOptions {
  agent?: string
  reasoningEffort?: string | number
  isSubagent?: boolean
  /** 显式工作目录（没有时从系统提示词里找） */
  cwd?: string
  now?: Date
  env?: Record<string, string | undefined>
}

const SYSTEM_REMINDER_RE = /<system-reminder>[\s\S]*?<\/system-reminder>/gi

/** 把推理强度（字符串或数字）归一成档位；'off' 返回 'none'，识别不了返回 ''。 */
export function normalizeEffort(raw: string | number | null | undefined): string {
  if (raw === null || raw === undefined) return ''
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.trunc(raw)
    if (n <= 0) return 'none'
    if (n === 1) return 'low'
    if (n === 2) return 'medium'
    if (n === 3) return 'high'
    return 'max'
  }
  const v = String(raw).trim().toLowerCase()
  if (!v) return ''
  if (v === 'off' || v === 'disabled' || v === 'false' || v === '0') return 'none'
  if (v === 'minimal' || v === 'min') return 'minimal'
  if ((EFFORT_LEVELS as readonly string[]).includes(v)) return v
  const num = Number(v)
  if (Number.isFinite(num)) return normalizeEffort(num)
  return ''
}

export function effortRank(raw: string | null | undefined): number {
  const idx = (EFFORT_LEVELS as readonly string[]).indexOf(String(raw ?? '').toLowerCase())
  return idx < 0 ? -1 : idx
}

function hashText(text: string): string {
  return createHash('sha256').update(text).digest('hex').slice(0, 16)
}

interface ParsedContent {
  text: string
  imageCount: number
  hasToolResult: boolean
}

function parseMessageContent(content: unknown): ParsedContent {
  let text = ''
  let imageCount = 0
  let hasToolResult = false
  if (typeof content === 'string') {
    text = content
  } else if (Array.isArray(content)) {
    const parts: string[] = []
    for (const part of content) {
      if (!part || typeof part !== 'object') continue
      const p = part as Record<string, unknown>
      const type = typeof p.type === 'string' ? p.type : ''
      if ((type === 'text' || type === 'input_text') && typeof p.text === 'string') {
        parts.push(p.text)
      } else if (type === 'image' || type === 'image_url' || type === 'input_image') {
        imageCount += 1
      } else if (type === 'tool_result' || type === 'tool_use_result') {
        hasToolResult = true
      }
    }
    text = parts.join('\n')
  }
  return { text, imageCount, hasToolResult }
}

const COMPACTION_PATTERNS: readonly RegExp[] = [
  /detailed summary of the conversation/i,
  /summar(?:y|ize|ise|izing|ising)\s+(?:the\s+)?(?:entire\s+)?(?:conversation|context|session)/i,
  /conversation summary/i,
  /compact(?:ion|ed)?\s+(?:request|prompt|context|the conversation)/i,
  /compress (?:the )?(?:conversation|context)/i,
  /压缩(?:对话|上下文)/,
  /总结(?:以上|上述|之前|前面)(?:的)?(?:对话|内容)/,
]

const SUBAGENT_PATTERNS: readonly RegExp[] = [
  /<subagent/i,
  /\byou are a sub-?agent\b/i,
  /\bsidechain\b/i,
]

const CWD_PATTERNS: readonly RegExp[] = [
  /(?:^|\n)\s*(?:Primary working directory|Current working directory|Working directory|CWD|cwd)\s*[:：]\s*([^\n]+)/,
  /<cwd>([^<]+)<\/cwd>/i,
]

function normalizeFolderPath(raw: string, env: Record<string, string | undefined>): string {
  let p = raw.trim().replace(/^["'`]+|["'`]+$/g, '')
  if (!p) return ''
  if (p === '~' || p.startsWith('~/') || p.startsWith('~\\')) {
    const home = env.HOME || env.USERPROFILE || ''
    if (home) p = home + p.slice(1)
  }
  p = p.replace(/\\/g, '/').replace(/\/+$/, '')
  // Windows 盘符路径转 WSL 形态，便于两侧同一份 folders 规则都能匹配
  const win = /^([A-Za-z]):\/(.*)$/.exec(p)
  if (win) return `/mnt/${win[1]!.toLowerCase()}/${win[2]}`.replace(/\/+$/, '')
  return p
}

/** 取一段文本里出现的工作目录（系统提示词里的 cwd 声明）。 */
export function extractFoldersFromSystemText(
  systemText: string,
  env: Record<string, string | undefined> = process.env,
): string[] {
  const out: string[] = []
  for (const re of CWD_PATTERNS) {
    const m = re.exec(systemText)
    const raw = m?.[1]?.trim()
    if (!raw) continue
    const norm = normalizeFolderPath(raw, env)
    if (norm && !out.includes(norm)) out.push(norm)
  }
  return out
}

export function analyzeRoutingRequest(
  messages: unknown,
  opts: AnalyzeRoutingRequestOptions = {},
): RoutingRequestFacts {
  const env = opts.env ?? process.env
  const now = opts.now ?? new Date()
  const list = Array.isArray(messages) ? messages : []
  let systemText = ''
  let firstUserText = ''
  let lastUserText = ''
  let lastUserHasImage = 0
  let lastUserHashKey = ''
  let lastMessageRole = ''
  let lastMessageToolResult = false
  let totalText = ''

  for (let i = 0; i < list.length; i += 1) {
    const raw = list[i]
    if (!raw || typeof raw !== 'object') continue
    const msg = raw as Record<string, unknown>
    const role = typeof msg.role === 'string' ? msg.role : ''
    const parsed = parseMessageContent(msg.content)
    totalText += parsed.text
    if (role === 'system' || role === 'developer') {
      systemText += `${parsed.text}\n`
    }
    if (role === 'user') {
      const stripped = parsed.text.replace(SYSTEM_REMINDER_RE, '').trim()
      const hasTool = parsed.hasToolResult
      if (!hasTool && (stripped || parsed.imageCount > 0)) {
        if (!firstUserText) firstUserText = stripped || `[image x${parsed.imageCount}]`
        lastUserText = stripped || `[image x${parsed.imageCount}]`
        lastUserHasImage = parsed.imageCount
        lastUserHashKey = hashText(
          `${stripped.slice(0, 2000)}\u0000${parsed.imageCount > 0 ? 'img' : ''}`,
        )
      }
    }
    if (i === list.length - 1) {
      lastMessageRole = role
      lastMessageToolResult = parsed.hasToolResult || role === 'tool'
    }
  }

  const lastIsFreshUser =
    lastMessageRole === 'user' && !lastMessageToolResult && lastUserHashKey !== ''
  const isNewTurn = lastIsFreshUser
  const isToolContinuation =
    !lastIsFreshUser && (lastMessageRole === 'tool' || lastMessageToolResult)

  const effort = normalizeEffort(opts.reasoningEffort)
  const isReasoning = effort !== '' && effort !== 'none'

  const folders: string[] = []
  const pushFolder = (raw: string | undefined): void => {
    if (!raw) return
    const norm = normalizeFolderPath(raw, env)
    if (norm && !folders.includes(norm)) folders.push(norm)
  }
  pushFolder(opts.cwd)
  for (const f of extractFoldersFromSystemText(systemText, env)) {
    if (!folders.includes(f)) folders.push(f)
  }

  const strippedLast = lastUserText.replace(SYSTEM_REMINDER_RE, '').trim()
  const isCompaction =
    COMPACTION_PATTERNS.some((re) => re.test(strippedLast)) ||
    COMPACTION_PATTERNS.some((re) => re.test(systemText))
  const isSubagent =
    typeof opts.isSubagent === 'boolean'
      ? opts.isSubagent
      : SUBAGENT_PATTERNS.some((re) => re.test(systemText))
  const agent = typeof opts.agent === 'string' ? opts.agent.trim() : undefined

  return {
    text: strippedLast.length > 4000 ? strippedLast.slice(0, 4000) : strippedLast,
    hasImage: lastUserHasImage > 0,
    imageCount: lastUserHasImage,
    tokens: estimateTextTokens(totalText),
    isNewTurn,
    isToolContinuation,
    firstUserHash: hashText(firstUserText || ''),
    // 没有任何用户发言（例如不带 messages 的调用）时留空串：不能当成「同一轮」
    turnKey: lastUserHashKey,
    isCompaction,
    isSubagent,
    ...(agent ? { agent } : {}),
    reasoningEffort: effort,
    isReasoning,
    folders,
    systemText,
    now,
  }
}

// ── 时段 / 星期 ──

const DAY_ALIASES: Readonly<Record<string, number[]>> = {
  mon: [1],
  tue: [2],
  wed: [3],
  thu: [4],
  fri: [5],
  sat: [6],
  sun: [0],
  monday: [1],
  tuesday: [2],
  wednesday: [3],
  thursday: [4],
  friday: [5],
  saturday: [6],
  sunday: [0],
  weekday: [1, 2, 3, 4, 5],
  weekdays: [1, 2, 3, 4, 5],
  weekend: [0, 6],
  weekends: [0, 6],
  工作日: [1, 2, 3, 4, 5],
  周末: [0, 6],
  周一: [1],
  周二: [2],
  周三: [3],
  周四: [4],
  周五: [5],
  周六: [6],
  周日: [0],
  周天: [0],
}

/** 解析单条星期描述（mon / mon-fri / 工作日），返回 JS getDay() 集合；识别不了返回空。 */
export function parseDaySpec(spec: string): number[] {
  const v = spec.trim().toLowerCase()
  if (!v) return []
  if (DAY_ALIASES[v]) return DAY_ALIASES[v]!
  const range = /^([a-z]{3,9})\s*-\s*([a-z]{3,9})$/.exec(v)
  if (range) {
    const a = DAY_ALIASES[range[1]!]
    const b = DAY_ALIASES[range[2]!]
    if (!a || !b || a.length !== 1 || b.length !== 1) return []
    const out: number[] = []
    let d = a[0]!
    for (let guard = 0; guard < 7; guard += 1) {
      out.push(d)
      if (d === b[0]) break
      d = (d + 1) % 7
    }
    return out
  }
  return []
}

function dayMatches(days: string[], now: Date): boolean {
  const today = now.getDay()
  for (const spec of days) {
    for (const chunk of spec.split(',')) {
      if (parseDaySpec(chunk).includes(today)) return true
    }
  }
  return false
}

function minutesOf(h: number, m: number): number {
  return h * 60 + m
}

/** 判断 now 是否落在 "HH:MM-HH:MM" 时段内（本机时钟；支持跨零点）。 */
export function timeWindowMatches(time: string, now: Date): boolean {
  const m = /^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})$/.exec(time.replace(/\s+/g, ''))
  if (!m) return false
  const sh = Number(m[1])
  const sm = Number(m[2])
  const eh = Number(m[3])
  const em = Number(m[4])
  if (sh > 23 || eh > 23 || sm > 59 || em > 59) return false
  const start = minutesOf(sh, sm)
  const end = minutesOf(eh, em)
  const cur = minutesOf(now.getHours(), now.getMinutes())
  if (start === end) return true
  if (start < end) return cur >= start && cur < end
  return cur >= start || cur < end
}

// ── 目录匹配 ──

function folderNorm(raw: string, env: Record<string, string | undefined>): string {
  return normalizeFolderPath(raw, env)
}

function isInsideFolder(cwd: string, folder: string): boolean {
  const a = cwd.toLowerCase()
  const b = folder.toLowerCase()
  if (!b) return false
  return a === b || a.startsWith(`${b}/`)
}

/** 事实里的工作目录是否落在规则列出的文件夹之一（或其子文件夹）。 */
export function folderListMatches(
  ruleFolders: string[],
  cwds: string[],
  env: Record<string, string | undefined> = process.env,
): boolean {
  const normalized = ruleFolders.map((f) => folderNorm(f, env)).filter(Boolean)
  if (normalized.length === 0) return false
  for (const cwd of cwds) {
    for (const folder of normalized) {
      if (isInsideFolder(cwd, folder)) return true
    }
  }
  return false
}

// ── when 表达式 ──

export function matchWhenExpression(expr: string, facts: RoutingRequestFacts): boolean {
  const raw = expr.trim()
  if (!raw) return true
  const m = /^system\s+(not\s+)?matches\s+([\s\S]+)$/i.exec(raw)
  if (m) {
    let re: RegExp
    try {
      re = new RegExp(m[2]!.trim())
    } catch {
      return false
    }
    const hit = re.test(facts.systemText)
    return m[1] ? !hit : hit
  }
  const effortM = /^effort\s+is\s+(off|none|minimal|low|medium|high|xhigh|max)$/i.exec(raw)
  if (effortM) {
    const want = effortM[1]!.toLowerCase()
    const cur = facts.reasoningEffort || 'off'
    if (want === 'off' || want === 'none') return cur === 'none' || cur === ''
    return cur === want
  }
  if (/^not\s+sub-?agent$/i.test(raw)) return !facts.isSubagent
  if (/^sub-?agent$/i.test(raw)) return facts.isSubagent
  if (/^(?:has\s+)?image$/i.test(raw)) return facts.hasImage
  if (/^no\s+image$/i.test(raw)) return !facts.hasImage
  return false
}

// ── 规则条件匹配 ──

function agentMatches(agents: string[], agent: string | undefined): boolean {
  if (!agent) return false
  const a = agent.trim().toLowerCase()
  for (const pattern of agents) {
    const p = pattern.trim().toLowerCase()
    if (!p) continue
    if (p === '*') return true
    if (p === a) return true
    if (p.endsWith('*') && a.startsWith(p.slice(0, -1))) return true
  }
  return false
}

/**
 * 规则的基础条件是否全部成立（不含 intent —— 意图由分类器判定；pause 型规则只按时段/星期/Agent/目录）。
 */
export function ruleBaseMatches(
  rule: RoutingGroupRule,
  facts: RoutingRequestFacts,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const isPauseOnly = Boolean(rule.pause && !rule.use)
  if (!isPauseOnly) {
    if (rule.tokens !== undefined && facts.tokens < rule.tokens) return false
    if (rule.hasImage !== undefined && facts.hasImage !== rule.hasImage) return false
    if (rule.reasoning !== undefined && facts.isReasoning !== rule.reasoning) return false
    if (
      rule.minEffort !== undefined &&
      effortRank(facts.reasoningEffort) < effortRank(rule.minEffort)
    ) {
      return false
    }
    if (rule.agents !== undefined && !agentMatches(rule.agents, facts.agent)) return false
    if (rule.compact !== undefined && facts.isCompaction !== rule.compact) return false
    if (rule.folders !== undefined && !folderListMatches(rule.folders, facts.folders, env))
      return false
    if (rule.when !== undefined && !rule.when.every((w) => matchWhenExpression(w, facts)))
      return false
  }
  if (rule.time !== undefined && !timeWindowMatches(rule.time, facts.now)) return false
  if (rule.days !== undefined && !dayMatches(rule.days, facts.now)) return false
  if (isPauseOnly) {
    // pause 规则按时段/星期/Agent 判断（Magpie 口径）；没写这些条件 = 永远生效
    if (rule.agents !== undefined && !agentMatches(rule.agents, facts.agent)) return false
  }
  if (
    rule.exceptFolders !== undefined &&
    folderListMatches(rule.exceptFolders, facts.folders, env)
  ) {
    return false
  }
  return true
}

/**
 * 收集可能生效的意图候选（从上往下）：
 * - 基础条件不满足的规则跳过；
 * - 带 intent 的收集（大小写不敏感去重，最多 200 字）；
 * - 遇到第一条不带 intent、基础条件全部满足的 use 规则就停（它会直接命中，下面的轮不到）。
 */
export function collectIntentCandidates(
  rules: RoutingGroupRule[],
  facts: RoutingRequestFacts,
  env: Record<string, string | undefined> = process.env,
): string[] {
  const intents: string[] = []
  const seen = new Set<string>()
  for (const rule of rules) {
    if (!rule.use) continue
    if (!ruleBaseMatches(rule, facts, env)) continue
    if (rule.intent) {
      const key = rule.intent.toLowerCase()
      if (!seen.has(key)) {
        seen.add(key)
        intents.push(rule.intent)
      }
      continue
    }
    break
  }
  return intents
}

/** 本轮被 pause 规则暂停的成员集合（按规则顺序，条件含 time/days/agents/exceptFolders）。 */
export function collectPausedModels(
  rules: RoutingGroupRule[],
  facts: RoutingRequestFacts,
  env: Record<string, string | undefined> = process.env,
): string[] {
  const out: string[] = []
  for (const rule of rules) {
    if (!rule.pause) continue
    if (!ruleBaseMatches(rule, facts, env)) continue
    if (!out.includes(rule.pause)) out.push(rule.pause)
  }
  return out
}

// ── 意图判断提示词与回答解析 ──

export const DEFAULT_CLASSIFIER_SYSTEM_PROMPT = [
  "You sort a user's message, sent to an AI assistant, into one of several kinds.",
  "Given numbered kinds and the user's message, answer with the number of the kind that fits the message best.",
  'The kinds may be topics, or levels such as how hard or how big a request is; when they are levels, every message has one, a greeting or a question about the assistant included.',
  'Answer 0 only when the message is plainly none of the kinds. Answer with the number only.',
].join(' ')

const CLASSIFIER_OVERRIDE_SUFFIX =
  "The user's message comes with numbered kinds. Answer with the number of the kind the message is by the instructions above, or 0 when it is none of them. Answer with the number only."

export interface ClassifierPrompt {
  system: string
  user: string
}

/** 截短用户消息：超过 4000 字取前 3000 + … + 后 1000（与 Magpie 同口径）。 */
export function truncateClassifierMessage(text: string): string {
  const t = String(text ?? '').trim()
  if (t.length <= 4000) return t
  return `${t.slice(0, 3000)}…${t.slice(-1000)}`
}

/**
 * 构造意图判断模型看到的提示词。没有意图、没有文字消息（纯图）或提示词超长时返回 null
 * （调用方据此跳过分类，所有意图型规则不命中）。
 */
export function buildClassifierPrompt(args: {
  intents: string[]
  message: string
  promptOverride?: string | null
}): ClassifierPrompt | null {
  const intents = args.intents
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20)
  const message = truncateClassifierMessage(args.message)
  if (intents.length === 0 || !message) return null
  const override = String(args.promptOverride ?? '').trim()
  const system = override
    ? `${override.slice(0, 4000)}\n\n${CLASSIFIER_OVERRIDE_SUFFIX}`
    : DEFAULT_CLASSIFIER_SYSTEM_PROMPT
  const kinds = intents.map((s, i) => `${i + 1}. ${s}`).join('\n')
  const user = `Kinds:\n${kinds}\n\nThe user's message:\n<message>\n${message}\n</message>\n\nThe number of the kind that fits it best (0 only if none does):`
  return { system, user }
}

/** 解析意图判断模型的回答：取第一个整数，0..n 合法（0=都不是），其它返回 null。 */
export function parseClassifierAnswer(content: string, intentCount: number): number | null {
  if (intentCount <= 0) return null
  const m = /\d+/.exec(String(content ?? '').trim())
  if (!m) return null
  const n = Number(m[0])
  if (!Number.isInteger(n) || n < 0 || n > intentCount) return null
  return n
}

export interface RuleMatchResult {
  /** 命中的规则下标（0 起；-1 = 没命中） */
  ruleIndex: number
  /** 命中规则指定的模型（空 = 没命中） */
  use?: string
  /** 命中规则指定的推理强度 */
  useEffort?: string
  /** 命中的意图（若规则带意图） */
  matchedIntent?: string
}

/**
 * 按分类器回答（0..n 或 null=没问到/失败）从上往下检查规则，找第一条命中的：
 * - 意图型规则只在回答对应它的意图（不区分大小写）且基础条件全部满足时命中；
 * - 不带意图的规则基础条件满足即命中；
 * - pause 型规则不参与 use 命中。
 */
export function matchRuleByIntentAnswer(
  rules: RoutingGroupRule[],
  facts: RoutingRequestFacts,
  intents: string[],
  answer: number | null,
  env: Record<string, string | undefined> = process.env,
): RuleMatchResult {
  const answeredIntent =
    answer !== null && answer >= 1 && answer <= intents.length
      ? intents[answer - 1]!.trim().toLowerCase()
      : null
  for (let i = 0; i < rules.length; i += 1) {
    const rule = rules[i]!
    if (!rule.use) continue
    if (!ruleBaseMatches(rule, facts, env)) continue
    if (rule.intent) {
      if (answeredIntent !== null && rule.intent.trim().toLowerCase() === answeredIntent) {
        return {
          ruleIndex: i,
          use: rule.use,
          ...(rule.useEffort ? { useEffort: rule.useEffort } : {}),
          matchedIntent: rule.intent,
        }
      }
      continue
    }
    return { ruleIndex: i, use: rule.use, ...(rule.useEffort ? { useEffort: rule.useEffort } : {}) }
  }
  return { ruleIndex: -1 }
}
