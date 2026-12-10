// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文本工具桥(2026-12-12 从 doubao-adapter 抽出,单一真相源)。
 *
 * 立因:豆包渠道率先打通「上游协议没有工具字段」的文本桥(doubao-adapter 内闭环);
 * cursor(HTTP/2 Connect + protobuf,请求体只有 conversation_state/user_message_action/
 * conversation_id/requested_model 四段)与 qoder(SDK agent_chat_generation,桥内
 * options.tools 是 Qoder 本机 18 个内置工具白名单,不收外部 schema)同样是
 * **协议层没有外部工具定义字段**。三家的接法若各写一份解析器,迟早漂移成三套方言,
 * 故抽成本层:同一套 [[TOOL_CALL]] 标记、同一份提示词、同一份解析与收尾帧构造。
 *
 * 与 ai-service `_build_text_tool_protocol` 同源(同一套标记与措辞),区别只在传输:
 * 本层在适配器内闭环(构造提示词 → 缓冲流式正文 → 收尾解析成 OpenAI tool_calls 帧),
 * 不需要 ai-service 参与。
 *
 * 纪律:
 *   · 只认 `[[TOOL_CALL]]{"name":..,"arguments":{..}}[[/TOOL_CALL]]`,一次可多块;
 *   · 解析出的 name 必须落在调用方给的白名单里,否则整块丢弃(防模型幻觉工具名);
 *   · 给模型的提示词必须显式声明「工具已挂载、不要拒绝」与「[工具结果]=已执行完」;
 *   · 宿主辅助工具(get_tool_schema/read_tool_output/get_context_remaining)不注入。
 */

export const TEXT_TOOL_CALL_OPEN = '[[TOOL_CALL]]'
export const TEXT_TOOL_CALL_CLOSE = '[[/TOOL_CALL]]'

/**
 * 宿主辅助工具名。2026-11-30 实测豆包在注入辅助工具后会答"没有可调用工具"并拒绝执行,
 * 业务工具被挤出注意力;cursor/qoder 同一类文本桥共用同一份过滤名单。
 */
export const TEXT_TOOL_HELPER_NAMES: ReadonlySet<string> = new Set([
  'get_tool_schema',
  'read_tool_output',
  'get_context_remaining',
])

export interface TextToolCall {
  name: string
  arguments: Record<string, unknown>
}

export interface ParsedTextToolCalls {
  /** 去掉标记块后的正文 */
  text: string
  calls: TextToolCall[]
}

/** 从 OpenAI tools 数组取函数名(兼容 {type,function:{name}} 与裸 {name} 两种形状) */
export function collectTextToolNames(tools: unknown[]): string[] {
  const out: string[] = []
  for (const raw of tools) {
    if (!raw || typeof raw !== 'object') continue
    const t = raw as Record<string, unknown>
    const fn =
      t['function'] && typeof t['function'] === 'object'
        ? (t['function'] as Record<string, unknown>)
        : t
    const name = typeof fn['name'] === 'string' ? fn['name'].trim() : ''
    if (name && !TEXT_TOOL_HELPER_NAMES.has(name)) out.push(name)
  }
  return out
}

/**
 * 把 tools schema 压成提示词(与 ai-service `_build_text_tool_protocol` 同源)。
 * 空数组/全是辅助工具 → 返回空串(调用方据此判定"本轮无工具")。
 */
export function buildTextToolProtocol(tools: unknown[]): string {
  const specs: Array<{ name: string; description: string; parameters: unknown }> = []
  for (const raw of tools) {
    if (!raw || typeof raw !== 'object') continue
    const t = raw as Record<string, unknown>
    const fn =
      t['function'] && typeof t['function'] === 'object'
        ? (t['function'] as Record<string, unknown>)
        : t
    const name = typeof fn['name'] === 'string' ? fn['name'].trim() : ''
    if (!name || TEXT_TOOL_HELPER_NAMES.has(name)) continue
    specs.push({
      name,
      description: String(fn['description'] ?? '').slice(0, 500),
      parameters: fn['parameters'] ?? { type: 'object', properties: {} },
    })
  }
  if (specs.length === 0) return ''
  return [
    '## 工具调用协议（必须遵守）',
    '你可以使用以下工具（JSON Schema）：',
    JSON.stringify(specs),
    '',
    '这些工具已经由宿主挂载并可用；不要回答“工具不存在 / 未注册 / 当前环境不可用”。',
    '需要调用工具时，不要用自然语言描述调用，也不要伪造工具结果；',
    '只输出下面这种标记块（一次可以输出多个）：',
    `${TEXT_TOOL_CALL_OPEN}{"name":"工具名","arguments":{...}}${TEXT_TOOL_CALL_CLOSE}`,
    '示例（原样照这个形状）：',
    `${TEXT_TOOL_CALL_OPEN}{"name":"${specs[0]!.name}","arguments":{}}${TEXT_TOOL_CALL_CLOSE}`,
    '规则：',
    '1. name 必须是上面列出的工具名之一；arguments 必须是 JSON 对象。',
    '2. 不需要工具时，直接正常回答，不要输出标记块。',
    '3. 输入里出现「[工具结果]」= 该工具**已经执行完**，必须直接基于结果回答，禁止再调同名工具。',
    '4. 标记块必须严格使用双方括号 [[TOOL_CALL]] 和 [[/TOOL_CALL]]，不要省略闭合标记。',
    '5. 输入里的「[助手调用工具]」是历史记录（已经调过），不是让你再调一次。',
    '',
  ].join('\n')
}

/** 解析正文里的 [[TOOL_CALL]] 块,返回(去掉标记的正文, OpenAI tool_calls) */
export function parseTextToolCalls(
  answer: string,
  allowed: Set<string>,
): ParsedTextToolCalls {
  const spans: Array<[number, number]> = []
  const calls: TextToolCall[] = []
  const re = /\[\[TOOL_CALL\]\]([\s\S]*?)\[\[\/TOOL_CALL\]\]/g
  let match: RegExpExecArray | null
  while ((match = re.exec(answer)) !== null) {
    const payload = (match[1] ?? '').trim()
    if (!payload) continue
    let parsed: unknown
    try {
      parsed = JSON.parse(payload)
    } catch {
      // 非法 JSON 块:丢弃内容,标记同样删掉,避免协议垃圾漏进客户端正文。
      spans.push([match.index, match.index + match[0].length])
      continue
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      spans.push([match.index, match.index + match[0].length])
      continue
    }
    const rec = parsed as Record<string, unknown>
    const name = typeof rec['name'] === 'string' ? rec['name'].trim() : ''
    if (!name || !allowed.has(name)) {
      // 未知工具名(模型幻觉/越权):整块丢弃,但标记同样要删 ——
      // 否则客户端正文里会残留一段 [[TOOL_CALL]] 协议垃圾(2026-12-12 单测钉住)。
      spans.push([match.index, match.index + match[0].length])
      continue
    }
    const args = rec['arguments']
    calls.push({
      name,
      arguments:
        args && typeof args === 'object' && !Array.isArray(args)
          ? (args as Record<string, unknown>)
          : {},
    })
    spans.push([match.index, match.index + match[0].length])
  }
  let cleaned = answer
  for (const [start, end] of spans.sort((a, b) => b[0] - a[0])) {
    cleaned = cleaned.slice(0, start) + cleaned.slice(end)
  }
  return { text: cleaned.trim(), calls }
}

/**
 * 构造 OpenAI tool_calls 收尾帧(finish_reason=tool_calls)。
 * state 用于同一请求内复用 chunk id / created;调用方按自己的前缀区分渠道(如 'doubao')。
 */
export function buildTextToolCallsChunk(
  state: Record<string, unknown>,
  calls: TextToolCall[],
  model: string,
  idPrefix = 'text',
): Record<string, unknown> {
  const stateKey = `${idPrefix}ChunkId`
  const createdKey = `${idPrefix}Created`
  if (typeof state[stateKey] !== 'string') {
    state[stateKey] = `chatcmpl-${idPrefix}-${Date.now().toString(36)}`
    state[createdKey] = Math.floor(Date.now() / 1000)
  }
  return {
    id: state[stateKey],
    object: 'chat.completion.chunk',
    created: state[createdKey],
    model,
    choices: [
      {
        index: 0,
        delta: {
          role: 'assistant',
          content: null,
          tool_calls: calls.map((c, i) => ({
            index: i,
            id: `call_${idPrefix}_${Date.now().toString(36)}_${i}`,
            type: 'function',
            function: { name: c.name, arguments: JSON.stringify(c.arguments) },
          })),
        },
        finish_reason: 'tool_calls',
      },
    ],
  }
}

/**
 * 流式正文缓冲器:上游可能把 `[[TOOL_CALL]]` 标记块拆到多个 chunk,
 * 带工具时先进缓冲、收尾一次性判定(与 doubao 流式路径同策略)。
 * 不带工具时调用方直接逐帧透传,不走本缓冲器。
 */
export class TextToolStreamBuffer {
  private chunks: string[] = []

  push(text: string): void {
    if (text) this.chunks.push(text)
  }

  /** 缓冲区是否为空(用于判断是否需要发"正文已消费"的收尾) */
  get empty(): boolean {
    return this.chunks.length === 0
  }

  take(): string {
    const text = this.chunks.join('')
    this.chunks = []
    return text
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
