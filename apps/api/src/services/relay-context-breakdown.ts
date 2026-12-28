// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 用量 › 上下文拆解(2026-12-21 立,对标 Magpie context breakdown)。
 *
 * 只把最近 10 条网关请求的「按桶 token 估算」留在进程内存里(不落库、不存全文),
 * 供管理端查看上下文都被什么吃掉了:系统提示词 / 工具定义 / 指令与技能 / 文件 /
 * 其他工具输出 / 对话。并按智能体汇总 0-100 的上下文省油分与标签。
 */
import { estimateTextTokens } from '../utils/token-estimate.js'

export const CONTEXT_BREAKDOWN_MAX_ENTRIES = 10
export const CONTEXT_BREAKDOWN_MAX_USERS = 500
const CONTEXT_SCORE_BASE_TOKENS = 8_000
const CONTEXT_SCORE_ZERO_TOKENS = 128_000
const CONTEXT_IMAGE_TOKEN_ESTIMATE = 800

const CONTEXT_CATEGORIES = [
  'system',
  'tools',
  'instructions',
  'files',
  'toolOutputs',
  'conversation',
] as const
type ContextCategory = (typeof CONTEXT_CATEGORIES)[number]

const CONTEXT_CATEGORY_LABELS: Record<ContextCategory, string> = {
  system: '系统提示词',
  tools: '工具定义',
  instructions: '指令与技能',
  files: '文件',
  toolOutputs: '其他工具输出',
  conversation: '对话',
}

interface ContextBucket {
  category: ContextCategory
  tokens: number
  share: number
}

interface ContextTopItem {
  category: ContextCategory
  label: string
  tokens: number
}

interface ContextBreakdownEntry {
  id: string
  at: string
  model: string
  agent: string
  endpoint: string
  totalTokens: number
  score: number
  labels: string[]
  buckets: ContextBucket[]
  topItems: ContextTopItem[]
}

interface ContextAgentSummary {
  agent: string
  requests: number
  avgTokens: number
  maxTokens: number
  score: number
  labels: string[]
  lastAt: string
}

interface ContextRecordInput {
  model: string
  agent?: string | undefined
  endpoint?: string | undefined
  messages?: unknown
  system?: unknown
  tools?: unknown
  userId?: string | undefined
}

type StoredContextEntry = ContextBreakdownEntry & { userId: string }

const FILE_LIKE = /<file\b|file_path|^diff --git |^\+\+\+ |^--- a\/|apply_patch/m
const INSTRUCTION_LIKE =
  /AGENTS\.md|CLAUDE\.md|SKILL\.md|#\s*Skills?\b|#\s*Instructions\b|available skills|技能列表|工作流|MCP/i

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function contentToText(content: unknown): string {
  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map((part) => {
        if (typeof part === 'string') return part
        if (!isRecord(part)) return ''
        if (typeof part['text'] === 'string') return part['text']
        if (typeof part['content'] === 'string') return part['content']
        if (Array.isArray(part['content'])) return contentToText(part['content'])
        return ''
      })
      .filter(Boolean)
      .join('\n')
  }
  if (content === undefined || content === null) return ''
  return typeof content === 'string' ? content : JSON.stringify(content)
}

function clampScore(raw: number): number {
  return Math.max(0, Math.min(100, Math.round(raw)))
}

/** 上下文省油分:≤8k token 满分 100,≥128k 归 0,中间线性。 */
export function contextEfficiencyScore(totalTokens: number): number {
  const excess = Math.max(0, totalTokens - CONTEXT_SCORE_BASE_TOKENS)
  const span = CONTEXT_SCORE_ZERO_TOKENS - CONTEXT_SCORE_BASE_TOKENS
  return clampScore(100 - (excess / span) * 100)
}

interface Accumulator {
  buckets: Record<ContextCategory, number>
  items: Map<string, ContextTopItem>
}

function addItem(acc: Accumulator, category: ContextCategory, label: string, tokens: number): void {
  if (tokens <= 0) return
  acc.buckets[category] += tokens
  const key = `${category}|${label}`
  const prev = acc.items.get(key)
  if (prev) prev.tokens += tokens
  else acc.items.set(key, { category, label, tokens })
}

function addSystemText(acc: Accumulator, text: string, label = '系统提示词'): void {
  if (!text.trim()) return
  const category: ContextCategory = INSTRUCTION_LIKE.test(text) ? 'instructions' : 'system'
  addItem(
    acc,
    category,
    category === 'instructions' ? '指令与技能' : label,
    estimateTextTokens(text),
  )
}

function addUserText(acc: Accumulator, text: string, label = '用户消息'): void {
  if (!text.trim()) return
  if (FILE_LIKE.test(text)) {
    addItem(acc, 'files', '文件内容', estimateTextTokens(text))
    return
  }
  if (INSTRUCTION_LIKE.test(text)) {
    addItem(acc, 'instructions', '指令与技能', estimateTextTokens(text))
    return
  }
  addItem(acc, 'conversation', label, estimateTextTokens(text))
}

function addAnthropicStyleBlocks(acc: Accumulator, blocks: unknown[]): void {
  for (const raw of blocks) {
    if (typeof raw === 'string') {
      addUserText(acc, raw)
      continue
    }
    if (!isRecord(raw)) continue
    const type = String(raw['type'] ?? '')
    if (type === 'text' || type === 'input_text' || type === 'output_text') {
      addUserText(acc, typeof raw['text'] === 'string' ? raw['text'] : '')
    } else if (type === 'tool_result') {
      const text = contentToText(raw['content'])
      const category: ContextCategory = FILE_LIKE.test(text) ? 'files' : 'toolOutputs'
      addItem(acc, category, '工具输出', estimateTextTokens(text))
    } else if (type === 'tool_use') {
      const text = `${String(raw['name'] ?? '')} ${JSON.stringify(raw['input'] ?? {})}`
      addItem(acc, 'conversation', '助手工具调用', estimateTextTokens(text))
    } else if (type === 'image' || type === 'image_url' || type === 'file' || type === 'document') {
      addItem(acc, 'files', '图片/附件', CONTEXT_IMAGE_TOKEN_ESTIMATE)
    } else {
      const text = contentToText(raw['content'] ?? raw['text'] ?? '')
      if (text) addUserText(acc, text)
    }
  }
}

export function analyzeContextRequest(input: ContextRecordInput): ContextBreakdownEntry {
  const acc: Accumulator = {
    buckets: { system: 0, tools: 0, instructions: 0, files: 0, toolOutputs: 0, conversation: 0 },
    items: new Map(),
  }

  if (input.system !== undefined) {
    const systemText = contentToText(input.system)
    addSystemText(acc, systemText)
  }

  if (Array.isArray(input.tools) && input.tools.length > 0) {
    const tokens = estimateTextTokens(JSON.stringify(input.tools))
    addItem(acc, 'tools', `工具定义（${input.tools.length} 个）`, tokens)
  }

  const messages = Array.isArray(input.messages) ? input.messages : []
  for (const raw of messages) {
    if (!isRecord(raw)) continue
    const role = String(raw['role'] ?? 'user').toLowerCase()
    const content = raw['content']
    if (role === 'system' || role === 'developer') {
      addSystemText(acc, contentToText(content), '系统提示词')
      continue
    }
    if (role === 'tool' || role === 'function') {
      const text = contentToText(content)
      const category: ContextCategory = FILE_LIKE.test(text) ? 'files' : 'toolOutputs'
      addItem(acc, category, '工具输出', estimateTextTokens(text))
      continue
    }
    if (role === 'assistant') {
      if (Array.isArray(content)) {
        for (const part of content) {
          if (typeof part === 'string') {
            addItem(acc, 'conversation', '助手消息', estimateTextTokens(part))
            continue
          }
          if (!isRecord(part)) continue
          const type = String(part['type'] ?? '')
          if (type === 'text' || type === 'output_text') {
            addItem(acc, 'conversation', '助手消息', estimateTextTokens(String(part['text'] ?? '')))
          } else if (type === 'tool_use') {
            const text = `${String(part['name'] ?? '')} ${JSON.stringify(part['input'] ?? {})}`
            addItem(acc, 'conversation', '助手工具调用', estimateTextTokens(text))
          }
        }
      } else {
        const text = contentToText(content)
        if (text) addItem(acc, 'conversation', '助手消息', estimateTextTokens(text))
      }
      const calls = Array.isArray(raw['tool_calls']) ? raw['tool_calls'] : []
      if (calls.length > 0) {
        addItem(acc, 'conversation', '助手工具调用', estimateTextTokens(JSON.stringify(calls)))
      }
      continue
    }
    // user 及其他未知角色
    if (Array.isArray(content)) addAnthropicStyleBlocks(acc, content)
    else addUserText(acc, contentToText(content))
  }

  const totalTokens = CONTEXT_CATEGORIES.reduce((sum, c) => sum + acc.buckets[c], 0)
  const buckets: ContextBucket[] = CONTEXT_CATEGORIES.map((category) => ({
    category,
    tokens: acc.buckets[category],
    share: totalTokens > 0 ? Math.round((acc.buckets[category] / totalTokens) * 100) : 0,
  }))

  const score = contextEfficiencyScore(totalTokens)
  const labels: string[] = []
  const dominant = [...buckets].sort((a, b) => b.tokens - a.tokens)[0]
  if (dominant && totalTokens > 0 && dominant.tokens / totalTokens >= 0.4) {
    const dominantLabel: Record<ContextCategory, string> = {
      system: '系统提示词为主',
      tools: '工具定义为主',
      instructions: '指令与技能为主',
      files: '文件为主',
      toolOutputs: '工具输出为主',
      conversation: '对话为主',
    }
    labels.push(dominantLabel[dominant.category])
  }
  if (totalTokens >= 100_000) labels.push('上下文超 10 万 token')
  if (totalTokens > 0 && score <= 30) labels.push('上下文偏重')
  if (totalTokens > 0 && score >= 80) labels.push('上下文精简')
  if (labels.length === 0 && totalTokens > 0) labels.push('上下文适中')

  const topItems = [...acc.items.values()].sort((a, b) => b.tokens - a.tokens).slice(0, 6)

  return {
    id: `${Date.now()}-${nextSeq()}`,
    at: new Date().toISOString(),
    model: input.model || 'unknown',
    agent: input.agent?.trim() || '未标识智能体',
    endpoint: input.endpoint ?? 'chat',
    totalTokens,
    score,
    labels,
    buckets,
    topItems,
  }
}

let seq = 0
function nextSeq(): number {
  seq = (seq + 1) % 1_000_000
  return seq
}

const recentEntries: StoredContextEntry[] = []
const userRecentEntries = new Map<string, StoredContextEntry[]>()

function toPublicEntry(entry: StoredContextEntry): ContextBreakdownEntry {
  const { userId: _userId, ...rest } = entry
  return rest
}

/** 采集一条请求的上下文快照(仅内存,最近 10 条；同时按用户隔离保留各最近 10 条)。 */
export function recordContextRequest(input: ContextRecordInput): ContextBreakdownEntry {
  const entry = analyzeContextRequest(input)
  const userId = String(input.userId ?? '').trim()
  const stored: StoredContextEntry = { ...entry, userId }
  recentEntries.unshift(stored)
  if (recentEntries.length > CONTEXT_BREAKDOWN_MAX_ENTRIES) {
    recentEntries.length = CONTEXT_BREAKDOWN_MAX_ENTRIES
  }
  if (userId) {
    const list = userRecentEntries.get(userId) ?? []
    list.unshift(stored)
    if (list.length > CONTEXT_BREAKDOWN_MAX_ENTRIES) {
      list.length = CONTEXT_BREAKDOWN_MAX_ENTRIES
    }
    if (userRecentEntries.has(userId)) userRecentEntries.delete(userId)
    userRecentEntries.set(userId, list)
    if (userRecentEntries.size > CONTEXT_BREAKDOWN_MAX_USERS) {
      const oldest = userRecentEntries.keys().next().value
      if (oldest !== undefined) userRecentEntries.delete(oldest)
    }
  }
  return entry
}

export function getRecentContextEntries(userId?: string): ContextBreakdownEntry[] {
  if (userId !== undefined) {
    const key = String(userId).trim()
    return key ? (userRecentEntries.get(key) ?? []).map(toPublicEntry) : []
  }
  return recentEntries.map(toPublicEntry)
}

/** 按智能体汇总:平均 token、峰值、平均省油分、标签并集(取最近一条的主标签)。 */
export function summarizeContextByAgent(entries?: ContextBreakdownEntry[]): ContextAgentSummary[] {
  const scoped = entries ?? getRecentContextEntries()
  const groups = new Map<string, ContextBreakdownEntry[]>()
  for (const entry of scoped) {
    const list = groups.get(entry.agent)
    if (list) list.push(entry)
    else groups.set(entry.agent, [entry])
  }
  const rows: ContextAgentSummary[] = []
  for (const [agent, list] of groups) {
    const total = list.reduce((sum, e) => sum + e.totalTokens, 0)
    const score = Math.round(list.reduce((sum, e) => sum + e.score, 0) / list.length)
    const labels = [...new Set(list.flatMap((e) => e.labels))].slice(0, 5)
    rows.push({
      agent,
      requests: list.length,
      avgTokens: Math.round(total / list.length),
      maxTokens: Math.max(...list.map((e) => e.totalTokens)),
      score,
      labels,
      lastAt: list[0]?.at ?? new Date(0).toISOString(),
    })
  }
  return rows.sort((a, b) => b.requests - a.requests || b.lastAt.localeCompare(a.lastAt))
}

export function getContextBreakdownView(opts: { userId?: string } = {}): {
  entries: ContextBreakdownEntry[]
  agents: ContextAgentSummary[]
  categories: Array<{ key: ContextCategory; label: string }>
  maxEntries: number
} {
  const entries =
    opts.userId !== undefined ? getRecentContextEntries(opts.userId) : getRecentContextEntries()
  return {
    entries,
    agents: summarizeContextByAgent(entries),
    categories: CONTEXT_CATEGORIES.map((key) => ({ key, label: CONTEXT_CATEGORY_LABELS[key] })),
    maxEntries: CONTEXT_BREAKDOWN_MAX_ENTRIES,
  }
}

export function resetContextBreakdownForTest(): void {
  recentEntries.length = 0
  userRecentEntries.clear()
  seq = 0
}
