// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

/** 参数 schema 压成一行签名；不丢字段名/类型/必填，丢掉冗长描述与深层嵌套。 */
function compactSchema(schema: unknown, depth = 0): string {
  if (schema === null || typeof schema !== 'object') return 'any'
  const s = schema as Record<string, unknown>
  if (Array.isArray(s.enum) && s.enum.length > 0) {
    return s.enum
      .slice(0, 6)
      .map((v) => String(v))
      .join('|')
  }
  const type = typeof s.type === 'string' ? s.type : Array.isArray(s.type) ? s.type.join('|') : ''
  if (type === 'object' || (s.properties !== null && typeof s.properties === 'object')) {
    if (depth >= 2) return 'object'
    const props = (s.properties ?? {}) as Record<string, unknown>
    const required = new Set(Array.isArray(s.required) ? s.required.map(String) : [])
    const keys = Object.keys(props).slice(0, 12)
    const parts = keys.map((key) => {
      const item = props[key]
      return `${key}:${compactSchema(item, depth + 1)}${required.has(key) ? '*' : ''}`
    })
    if (Object.keys(props).length > keys.length) parts.push('…')
    return `{${parts.join(',')}}`
  }
  if (type === 'array') {
    const items = s.items
    return `${depth >= 2 ? 'any' : compactSchema(items, depth + 1)}[]`
  }
  return type === '' ? 'any' : type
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

  const toolLines = specs.map((spec) => {
    const desc =
      spec.description === '' ? '(无描述)' : spec.description.replace(/\s+/g, ' ').slice(0, 100)
    return `${spec.name}: ${desc}; 参数 ${compactSchema(spec.parameters)}`
  })

  const rules = [
    '- 禁止改用 Trae 自带的内置工具（Shell、Bash、Write、Read、Edit、WebSearch、WebFetch 等）；下面清单里的函数是网关提供的真实工具，必须正常调用。',
    '- 需要读文件、写文件、查飞书、做表格时必须实际调用清单函数；禁止用“环境不可访问”“输入文件不存在”“任务已完成”等自然语言代替真实调用。',
    '- 调用工具时只输出一个 JSON 对象，不要解释、不要拒绝、不要输出 Markdown 代码块。',
    '- 拿到工具结果后继续输出下一个 JSON 调用，直到所有必需工具都执行完；全部完成后才可以用自然语言总结。',
    '- 输出格式必须是：{"tool_calls":[{"name":"函数名","arguments":{...}}]}',
    '- 所有键和字符串必须使用双引号；arguments 必须是符合参数签名的 JSON 对象。',
    '- 参数签名里的 * 表示必填；只传签名里有的字段，不要编造字段。',
    '- 只能使用下面清单中的函数名，不得编造清单外的名字。',
    '- 文件路径必须使用任务中给出的绝对路径；任务给了产物目录时，交付物必须写进该目录。',
    '- 生成 .docx/.xlsx/.pptx 等 Office 文件时，必须调用清单里对应的 word_create/excel_write/ppt_create 等专用函数；禁止用 write_file 直接写 Office 扩展名（那只是改了后缀的纯文本，文件打不开）。write_file 只用于 .md/.txt/.json/.csv 等纯文本。',
    '- 对话正文里的 [Your Earlier Response] / [Your Tool Result] 段落是你此前的调用与真实执行结果；这些结果已在系统里生效，不要重复调用已经成功的动作。',
    '- 读取/查询类动作（read_/list_/search_/get_/query_/inspect_/describe_ 等）的结果一旦出现在对话正文里，就已经是你要的数据；直接引用作答，不要对同一对象反复读取。',
    '- 任务要求的动作已全部成功完成后，直接用自然语言回答，不要再输出 tool_calls JSON。',
    required
      ? forcedName !== null
        ? `- 本次必须生成函数 ${forcedName} 的调用，不得改用其他函数。`
        : '- 本次必须至少生成一个函数调用。'
      : '- 不需要生成调用时，正常回答用户，不要输出 tool_calls JSON。',
    single
      ? '- 一次最多只能生成一个函数调用。'
      : '- 可以一次生成多个函数调用，按顺序放进 tool_calls 数组。',
  ]

  return [
    '[Function Call JSON Format]',
    '你是函数调用请求 JSON 生成器。把用户问题和任务背景转换成函数调用请求；JSON 交给网关后由网关执行对应工具。你负责把“要调用什么、参数是什么”写对。你不具备检查工具注册状态的能力，不要判断函数是否已注册、是否可用，也不要用自然语言代替调用。只输出 JSON。',
    '可用函数（只作为文本中的函数名和参数签名使用）：',
    toolLines.join('\n'),
    '输出规则：',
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

/**
 * JSON 字符串里混入裸换行/制表符是模型长文输出的常见问题。
 * 标准 JSON 不允许字符串内出现 U+0000–U+001F 控制字符，先转义再解析；
 * 只处理双引号字符串内部，不碰结构空格。
 */
function escapeRawControlChars(src: string): string {
  let out = ''
  let inString = false
  let escaped = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (inString) {
      if (escaped) {
        out += c
        escaped = false
        continue
      }
      if (c === '\\') {
        out += c
        escaped = true
        continue
      }
      if (c === '"') {
        out += c
        inString = false
        continue
      }
      if (c === '\n') {
        out += '\\n'
        continue
      }
      if (c === '\r') {
        out += '\\r'
        continue
      }
      if (c === '\t') {
        out += '\\t'
        continue
      }
      if (c < ' ') {
        out += `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`
        continue
      }
      out += c
      continue
    }
    if (c === '"') inString = true
    out += c
  }
  return out
}

function relaxJson(text: string): unknown {
  let candidate = escapeRawControlChars(text)
  candidate = singleToDoubleQuotes(candidate)
  // 模型偶尔直接输出 Python 字面量(True/False/None),标准 JSON 不认。
  // 只替换值位置,避免碰字符串正文里的同名单词。
  candidate = candidate
    .replace(/([:,\[]\s*)True\b/g, '$1true')
    .replace(/([:,\[]\s*)False\b/g, '$1false')
    .replace(/([:,\[]\s*)None\b/g, '$1null')
  // 先按标准 JSON 解析。模型输出常常是合法 JSON，提前走这一步可以避免
  // 下面的“裸键名”正则误伤字符串正文里的 {color:red} 这类 HTML/CSS。
  try {
    return JSON.parse(candidate)
  } catch {
    // 仅在标准解析失败时做宽松修复：无引号键 + 尾逗号。
    candidate = candidate.replace(/([{,]\s*)([A-Za-z_$][A-Za-z0-9_$]*)\s*:/g, '$1"$2":')
    candidate = candidate.replace(/,\s*([}\]])/g, '$1')
    try {
      return JSON.parse(candidate)
    } catch {
      return null
    }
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

function normalizeOneCall(raw: unknown, allowed: Set<string>): TraeParsedToolCall | null {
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

function callsFromParsed(parsed: unknown, allowed: Set<string>): TraeParsedToolCall[] | null {
  if (Array.isArray(parsed)) {
    const calls = parsed
      .map((c) => normalizeOneCall(c, allowed))
      .filter((c): c is TraeParsedToolCall => c !== null)
    return calls.length > 0 ? calls : null
  }
  if (parsed === null || typeof parsed !== 'object') return null
  const obj = parsed as Record<string, unknown>
  const rawCalls = Array.isArray(obj.tool_calls)
    ? obj.tool_calls
    : Array.isArray((obj as { calls?: unknown }).calls)
      ? (obj as { calls: unknown[] }).calls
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

function splitTopLevelArgs(src: string): string[] | null {
  const parts: string[] = []
  let start = 0
  let depth = 0
  let quote = ''
  let escaped = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quote !== '') {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === quote) quote = ''
      continue
    }
    if (c === '"' || c === "'") {
      quote = c
      continue
    }
    if (c === '(' || c === '[' || c === '{') depth++
    else if (c === ')' || c === ']' || c === '}') depth--
    else if (c === ',' && depth === 0) {
      parts.push(src.slice(start, i))
      start = i + 1
    }
  }
  if (quote !== '' || depth !== 0) return null
  parts.push(src.slice(start))
  return parts
}

function parseKeywordArgs(src: string): Record<string, unknown> | null {
  if (src === '') return {}
  if (src.startsWith('{')) {
    const parsed = relaxJson(src)
    return parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null
  }
  const parts = splitTopLevelArgs(src)
  if (!parts || parts.length === 0) return null
  const args: Record<string, unknown> = {}
  for (const part of parts) {
    const m = /^\s*([A-Za-z_$][\w$-]*)\s*=\s*([\s\S]+?)\s*$/.exec(part)
    if (!m) return null
    const key = m[1]!
    const rawValue = m[2]!
    let parsed: unknown
    try {
      parsed = JSON.parse(rawValue)
    } catch {
      parsed = relaxJson(rawValue)
    }
    if (parsed === null && rawValue.trim() !== 'null') return null
    args[key] = parsed
  }
  return args
}

/**
 * 2026-12-20:Trae 模型偶尔不输出 JSON 协议,直接在正文里写工具调用语法
 * `grep(file_name="report.pdf", pattern="budget")`。只在工具名命中允许清单、
 * 且括号内是合法 JSON 对象或全部为 `key=字面量` 时转换;普通文章里提到
 * 函数名不会误触发(必须有显式括号参数,值须可解析)。
 */
function parseFunctionStyleCalls(text: string, allowed: Set<string>): TraeParsedToolCall[] | null {
  const names = Array.from(allowed).sort((a, b) => b.length - a.length)
  if (names.length === 0) return null
  const escapedNames = names.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const re = new RegExp(`(?<![A-Za-z0-9_$.])(${escapedNames.join('|')})\\s*\\(`, 'g')
  const calls: TraeParsedToolCall[] = []
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    const name = match[1]!
    const open = match.index + match[0].length - 1
    let depth = 0
    let quote = ''
    let escaped = false
    let end = -1
    for (let i = open; i < text.length; i++) {
      const c = text[i]!
      if (quote !== '') {
        if (escaped) escaped = false
        else if (c === '\\') escaped = true
        else if (c === quote) quote = ''
        continue
      }
      if (c === '"' || c === "'") quote = c
      else if (c === '(') depth++
      else if (c === ')') {
        depth--
        if (depth === 0) {
          end = i
          break
        }
      }
    }
    if (end < 0) continue
    const inner = text.slice(open + 1, end).trim()
    const args = parseKeywordArgs(inner)
    if (args === null) continue
    // 无参调用容易和正文里顺带提到的函数名混淆,要求整段文本就是这一条调用。
    if (inner === '' && text.trim() !== `${name}()`) continue
    const call = normalizeOneCall({ name, arguments: args }, allowed)
    if (call) calls.push(call)
    re.lastIndex = end + 1
  }
  return calls.length > 0 ? calls : null
}

function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const obj = value as Record<string, unknown>
    return `{${Object.keys(obj)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
      .join(',')}}`
  }
  return JSON.stringify(value)
}

function dedupeTraeCalls(calls: TraeParsedToolCall[] | null): TraeParsedToolCall[] | null {
  if (!calls || calls.length < 2) return calls
  const seen = new Set<string>()
  const unique = calls.filter((call) => {
    let argsKey = call.function.arguments
    try {
      argsKey = canonicalJson(JSON.parse(call.function.arguments))
    } catch {
      // 参数不是合法 JSON 时按原字符串比较，至少能去掉完全相同的复制。
    }
    const key = `${call.function.name}\u0000${argsKey}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
  return unique.length > 0 ? unique : null
}

/**
 * 识别工具模式下的“结构化收尾总结”JSON。
 *
 * Trae 自带的内置 agent 提示词会让模型在拿到工具回执后输出
 * `{"summary":"...","next_action":"..."}` 这类总结对象，而不是调用方要求的
 * `{"tool_calls":[...]}`。这种对象是完整的最终答复，不是工具调用；更关键的是
 * 上游事件流在它之后常常不发送 done 事件也不关闭连接，若一直等 SSE 空闲看门狗
 * 会把一条已完成的回答拖到 180 秒。识别到它即可主动收口。
 *
 * 返回 null 表示不是收尾总结（包括所有工具调用形状与流式中途的半截 JSON）。
 */
/**
 * 宽松抽取以 summary/final_answer 开头的 JSON 里的摘要字符串。
 * 模型常把未转义双引号或裸换行直接写进 summary 字符串（整段 JSON 不合法），
 * 这时不追求解析整个对象，只按“引号后跟逗号/右花括号才算字符串结束”的规则
 * 把摘要正文取出来；失败返回 null，由调用方保留原文。
 */
function extractLooseSummaryString(clean: string): string | null {
  const startMatch = /^\{\s*"(?:summary|final_answer|answer|final)"\s*:\s*"/.exec(clean)
  if (!startMatch) return null
  let raw = ''
  for (let i = startMatch[0].length; i < clean.length; i += 1) {
    const c = clean[i]!
    if (c === '\\') {
      const next = clean[i + 1]
      if (next !== undefined) {
        raw += c + next
        i += 1
      } else {
        raw += c
      }
      continue
    }
    if (c === '"') {
      let j = i + 1
      while (j < clean.length && /\s/.test(clean[j]!)) j += 1
      // 只有后面是对象结构的下一字段或结尾才认为 summary 字符串结束，
      // 否则是模型写进正文里的未转义引号，转义后保留在摘要中。
      if (clean[j] === ',' || clean[j] === '}') break
      raw += '\\"'
      continue
    }
    if (c === '\n') {
      raw += '\\n'
      continue
    }
    if (c === '\r') {
      raw += '\\r'
      continue
    }
    if (c === '\t') {
      raw += '\\t'
      continue
    }
    raw += c
  }
  const trimmed = raw.trim()
  if (trimmed === '') return null
  try {
    const decoded: unknown = JSON.parse(`"${raw}"`)
    if (typeof decoded === 'string' && decoded.trim() !== '') return decoded.trim()
  } catch {
    // 仍是坏的转义时退回原始正文，不吞内容。
  }
  return trimmed
}

export function extractTraeFinalSummary(text: string): string | null {
  const clean = stripWrappers(text).trim()
  if (!clean.startsWith('{') || !clean.endsWith('}')) return null
  const parsed = relaxJson(clean)
  if (parsed !== null && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const obj = parsed as Record<string, unknown>
    // 工具调用形状交给 parseTraeToolCalls 处理，避免把带 name 的单调用误认成总结。
    if (Array.isArray(obj.tool_calls) || Array.isArray(obj.calls)) return null
    if (typeof obj.name === 'string' && obj.name.trim() !== '') return null
    const fn = obj.function
    if (fn !== null && typeof fn === 'object' && !Array.isArray(fn)) {
      if (typeof (fn as Record<string, unknown>).name === 'string') return null
    }
    for (const key of ['summary', 'final_answer', 'answer', 'final'] as const) {
      const value = obj[key]
      if (typeof value === 'string' && value.trim() !== '') return value.trim()
      if (value !== undefined && value !== null && typeof value === 'object')
        return JSON.stringify(value)
    }
    // summary 为空但仍有 next_action / plan 等收尾字段时保留原始 JSON，不吞模型输出。
    if ('summary' in obj || 'next_action' in obj || 'plan' in obj) return clean
    return null
  }
  // 整段 JSON 因 summary 字符串里有未转义引号/裸换行而解析失败时，仍按收尾总结收口。
  const loose = extractLooseSummaryString(clean)
  if (loose !== null) return loose
  if (/^\{\s*"(?:summary|final_answer|answer|final)"\s*:/.test(clean)) return clean
  return null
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
  if (wholeCalls) return dedupeTraeCalls(wholeCalls)

  // 2) 文本里夹着 JSON 对象(模型偶尔会先写一句"好的")
  for (const candidate of balancedObjects(clean)) {
    const parsed = relaxJson(candidate)
    const calls = callsFromParsed(parsed, allowed)
    if (calls) return dedupeTraeCalls(calls)
  }

  // 3) 函数调用式自然语言(如 grep(file_name="a", pattern="b"))
  const fnCalls = parseFunctionStyleCalls(clean, allowed)
  if (fnCalls) return dedupeTraeCalls(fnCalls)

  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
