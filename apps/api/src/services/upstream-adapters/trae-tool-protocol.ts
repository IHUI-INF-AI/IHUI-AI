// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * Trae 工具调用协议桥(2026-12-01 立)。
 *
 * 背景:Trae remote chat_sessions 协议体里没有 OpenAI `tools` / `tool_choice` 字段,
 * 事件流也只回文本。平台 v1 的 OpenAI 兼容面必须能返回 `tool_calls`,否则同题同工具
 * 基线无法建立。
 *
 * 做法:网关侧受控协议 —— 把工具清单与"只输出 JSON 请求单"的规则注入 query,
 * 模型返回 JSON 后由本模块解析成 OpenAI tool_calls。解析器同时接受:
 * - 标准双引号 JSON
 * - 模型常见的单引号/无引号键/尾逗号 JSON 变体
 * - Markdown 代码块或 `<tool_call>` 包裹
 * - 裸 `{"name":...,"arguments":...}` 单调用形状
 *
 * 安全边界:只认请求里声明过的工具名;未声明的名字一律不转成 tool_calls,
 * 原文本照常作为 content 返回,避免把模型幻觉变成真实执行。
 */
import { randomUUID } from 'node:crypto'

export interface TraeToolSpec {
  name: string
  description: string
  parameters: unknown
}

export interface TraeParsedToolCall {
  id: string
  type: 'function'
  function: { name: string; arguments: string }
}

/** 从 OpenAI tools 数组提取可注入提示的工具清单;非法项跳过 */
export function extractTraeToolSpecs(tools: unknown[] | undefined): TraeToolSpec[] {
  if (!Array.isArray(tools)) return []
  const specs: TraeToolSpec[] = []
  for (const raw of tools) {
    if (raw === null || typeof raw !== 'object') continue
    const item = raw as Record<string, unknown>
    const fn =
      item.type === 'function' && item.function !== null && typeof item.function === 'object'
        ? (item.function as Record<string, unknown>)
        : null
    const name = typeof fn?.name === 'string' ? fn.name.trim() : ''
    if (name === '') continue
    const description = typeof fn?.description === 'string' ? fn.description.trim() : ''
    specs.push({
      name,
      description,
      parameters:
        fn?.parameters !== null && typeof fn?.parameters === 'object'
          ? fn.parameters
          : { type: 'object', properties: {} },
    })
  }
  return specs
}

function toolChoiceName(toolChoice: unknown): string | null {
  if (toolChoice === null || typeof toolChoice !== 'object') return null
  const choice = toolChoice as Record<string, unknown>
  const fn =
    choice.type === 'function' && choice.function !== null && typeof choice.function === 'object'
      ? (choice.function as Record<string, unknown>)
      : null
  return typeof fn?.name === 'string' && fn.name.trim() !== '' ? fn.name.trim() : null
}

/**
 * 生成注入 query 的工具调用协议提示。
 * - tool_choice='none' / 没有合法工具 → null(完全不改变原请求)
 * - tool_choice=required 或指定函数 → 明确强制调用
 */
export function buildTraeToolProtocolHint(
  tools: unknown[] | undefined,
  toolChoice?: unknown,
  parallelToolCalls?: boolean,
): string | null {
  if (toolChoice === 'none') return null
  const specs = extractTraeToolSpecs(tools)
  if (specs.length === 0) return null

  const forcedName = toolChoiceName(toolChoice)
  const required = toolChoice === 'required' || forcedName !== null
  const single = parallelToolCalls === false || forcedName !== null

  const toolLines = specs.map((spec, i) => {
    const desc = spec.description === '' ? '(无描述)' : spec.description
    return [
      `${i + 1}. ${spec.name}: ${desc}`,
      `   parameters: ${JSON.stringify(spec.parameters)}`,
    ].join('\n')
  })

  const rules = [
    '- 需要调用工具时，只输出一个 JSON 对象，不要解释、不要拒绝、不要输出 Markdown 代码块。',
    '- 输出格式必须是：{"tool_calls":[{"name":"工具名","arguments":{...}}]}',
    '- 所有键和字符串必须使用双引号；arguments 必须是符合 parameters schema 的 JSON 对象。',
    '- 只能使用下面清单中的工具名，不得编造不存在的工具。',
    required
      ? forcedName !== null
        ? `- 本次必须调用工具 ${forcedName}，不得改用其他工具。`
        : '- 本次必须至少调用一个工具。'
      : '- 不需要调用工具时，正常回答用户，不要输出 tool_calls JSON。',
    single ? '- 一次最多只能调用一个工具。' : '- 可以一次调用多个工具，按顺序放进 tool_calls 数组。',
  ]

  return [
    '[IHUI Gateway Tool Calling Protocol]',
    '你是工具调用请求生成器。网关已注册下列工具，JSON 会被网关真正执行。禁止回答“没有这个工具”，禁止解释、拒绝或要求用户接 MCP/插件。你只负责生成请求单。',
    '可用工具：',
    toolLines.join('\n'),
    '调用规则：',
    rules.join('\n'),
  ].join('\n')
}

/** 去掉 Markdown 代码块围栏与 `<tool_call>` 包裹 */
function stripWrappers(text: string): string {
  return text
    .replace(/```(?:json|JSON)?\s*/g, '')
    .replace(/```/g, '')
    .replace(/<\/?tool_call>/g, '')
    .trim()
}

/**
 * 单引号 JSON → 双引号 JSON。
 * 只处理字符串边界与必要转义;字符串内的双引号会被转义,避免破坏结构。
 */
function singleToDoubleQuotes(src: string): string {
  let out = ''
  let state: 'normal' | 'single' | 'double' = 'normal'
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (state === 'normal') {
      if (c === "'") {
        out += '"'
        state = 'single'
      } else if (c === '"') {
        out += '"'
        state = 'double'
      } else {
        out += c
      }
      continue
    }
    if (state === 'double') {
      out += c
      if (c === '\\') {
        const next = src[i + 1]
        if (next !== undefined) {
          out += next
          i++
        }
      } else if (c === '"') {
        state = 'normal'
      }
      continue
    }
    // single-quoted string
    if (c === '\\') {
      const next = src[i + 1]
      if (next === "'") {
        out += "'"
        i++
      } else if (next === '"') {
        out += '\\"'
        i++
      } else {
        out += c
      }
    } else if (c === "'") {
      out += '"'
      state = 'normal'
    } else if (c === '"') {
      out += '\\"'
    } else {
      out += c
    }
  }
  return out
}

function relaxJson(text: string): unknown {
  let candidate = singleToDoubleQuotes(text)
  // 无引号键:{"name":...} / {name:...}
  candidate = candidate.replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1"$2":')
  // 尾逗号
  candidate = candidate.replace(/,\s*([}\]])/g, '$1')
  try {
    return JSON.parse(candidate)
  } catch {
    return null
  }
}

/** 从文本里逐个提取顶层平衡的 `{...}`(跳过字符串内的花括号) */
function balancedObjects(text: string): string[] {
  const objects: string[] = []
  let depth = 0
  let start = -1
  let inString = false
  let quote = ''
  let escaped = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (c === '\\') {
        escaped = true
      } else if (c === quote) {
        inString = false
      }
      continue
    }
    if (c === '"' || c === "'") {
      inString = true
      quote = c
      continue
    }
    if (c === '{') {
      if (depth === 0) start = i
      depth++
    } else if (c === '}') {
      if (depth > 0) {
        depth--
        if (depth === 0 && start >= 0) {
          objects.push(text.slice(start, i + 1))
          start = -1
        }
      }
    }
  }
  return objects
}

function toArgumentsString(value: unknown): string {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (trimmed === '') return '{}'
    // 字符串里已经是合法/可修复的 JSON 对象 → 规范成双引号 JSON;
    // 不是 JSON 就包成 {"value":...},保证 arguments 永远是合法 JSON 字符串。
    const parsed = relaxJson(trimmed)
    if (parsed !== null && typeof parsed === 'object') return JSON.stringify(parsed)
    return JSON.stringify({ value: trimmed })
  }
  if (value !== null && typeof value === 'object') return JSON.stringify(value)
  if (value === null || value === undefined) return '{}'
  return JSON.stringify({ value })
}

function normalizeOneCall(
  raw: unknown,
  allowed: Set<string>,
): TraeParsedToolCall | null {
  if (raw === null || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const fn =
    item.function !== null && typeof item.function === 'object'
      ? (item.function as Record<string, unknown>)
      : null
  const nameRaw =
    typeof item.name === 'string'
      ? item.name
      : typeof fn?.name === 'string'
        ? fn.name
        : typeof item.tool_name === 'string'
          ? item.tool_name
          : ''
  const name = nameRaw.trim()
  if (name === '' || (allowed.size > 0 && !allowed.has(name))) return null
  const argsRaw =
    item.arguments ?? fn?.arguments ?? item.args ?? item.parameters ?? item.input ?? {}
  const idRaw = typeof item.id === 'string' ? item.id.trim() : ''
  const id = idRaw !== '' ? idRaw : `call_${randomUUID().replace(/-/g, '').slice(0, 24)}`
  return {
    id,
    type: 'function',
    function: { name, arguments: toArgumentsString(argsRaw) },
  }
}

function callsFromParsed(
  parsed: unknown,
  allowed: Set<string>,
): TraeParsedToolCall[] | null {
  if (parsed === null || typeof parsed !== 'object') return null
  const obj = parsed as Record<string, unknown>
  const rawCalls = Array.isArray(obj.tool_calls)
    ? obj.tool_calls
    : Array.isArray((obj as { calls?: unknown }).calls)
      ? ((obj as { calls: unknown[] }).calls)
      : null
  if (rawCalls !== null) {
    const calls = rawCalls
      .map((c) => normalizeOneCall(c, allowed))
      .filter((c): c is TraeParsedToolCall => c !== null)
    return calls.length > 0 ? calls : null
  }
  const single = normalizeOneCall(obj, allowed)
  return single ? [single] : null
}

/**
 * 解析模型输出中的工具调用请求。
 * 返回 null 表示"不是工具调用"(调用方应把原文当普通 content 返回)。
 */
export function parseTraeToolCalls(
  text: string,
  allowedNames: Iterable<string>,
): TraeParsedToolCall[] | null {
  if (text.trim() === '') return null
  const allowed = new Set(Array.from(allowedNames))
  if (allowed.size === 0) return null
  const clean = stripWrappers(text)

  // 1) 整段就是一个 JSON
  const whole = relaxJson(clean)
  const wholeCalls = callsFromParsed(whole, allowed)
  if (wholeCalls) return wholeCalls

  // 2) 文本里夹着 JSON 对象(模型偶尔会先写一句"好的")
  for (const candidate of balancedObjects(clean)) {
    const parsed = relaxJson(candidate)
    const calls = callsFromParsed(parsed, allowed)
    if (calls) return calls
  }

  return null
}
