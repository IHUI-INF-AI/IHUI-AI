// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Anthropic Messages 流式序列的一致性判据（第三十八轮）。
 *
 * 为什么需要它：网关把 OpenAI 兼容流翻译成 Anthropic SSE 事件，客户端是官方 SDK
 * 或 Claude Code 这类严格解析器。事件序列一旦违反协议（两个 block 同时打开、
 * delta 的 index 指向一个已经关掉的 block），客户端不是"效果差一点"，而是直接报错、
 * 丢掉整轮工具调用。而这类错误在普通单测里看不出来 —— 单测只断言"包含某个事件"。
 *
 * 判据取自 Anthropic 官方流式协议的结构约束（不是文本格式细节）：
 *
 *   1. message_start 必须是第一个且只有一个
 *   2. content block 的 index 从 0 开始严格递增，start 的 index 必须是上一个 block + 1
 *   3. 同一时刻只能有一个 block 处于打开状态
 *   4. content_block_delta / content_block_stop 的 index 必须等于当前打开的那个 block
 *   5. 每个打开的 block 必须被 content_block_stop 关闭，然后才能有 message_delta
 *   6. message_delta 之后是 message_stop，之后不能再有任何事件
 *   7. tool_use block 的 input_json_delta 拼起来必须是合法 JSON 对象
 *   8. delta 的类型要与 block 类型匹配（text_delta 不能写进 tool_use block）
 *
 * 纯函数、零依赖，测试与基准共用同一份判据，避免"测试通过但判据是另一套"。
 */

import type { AnthropicSSEEvent } from './anthropic-adapter.js'

export type ConformanceCode =
  | 'missing-message-start'
  | 'message-start-not-first'
  | 'duplicate-message-start'
  | 'block-sequence'
  | 'concurrent-blocks'
  | 'delta-without-open-block'
  | 'delta-index-mismatch'
  | 'delta-type-mismatch'
  | 'stop-index-mismatch'
  | 'unclosed-block'
  | 'duplicate-message-delta'
  | 'message-tail-missing'
  | 'event-after-message-stop'
  | 'tool-block-metadata'
  | 'tool-json-invalid'

export interface ConformanceViolation {
  code: ConformanceCode
  /** 事件在序列里的位置（从 0 起） */
  ordinal: number
  /** 出问题的 block index（能定位时才带） */
  index?: number
  detail: string
}

export interface ConformanceReport {
  ok: boolean
  blockCount: number
  toolBlockCount: number
  violations: ConformanceViolation[]
}

type BlockKind = 'text' | 'tool_use' | 'thinking'

interface BlockRecord {
  kind: BlockKind
  partialJson: string[]
  deltaChars: number
}

/**
 * 校验一条完整的 Anthropic 流式事件序列。
 *
 * `events` 必须是这一轮助手消息的全部事件（从 message_start 到 message_stop），
 * 分段校验会漏掉"跨分片的顺序错误" —— 那正是最容易出问题的地方。
 */
export function checkAnthropicEventSequence(events: AnthropicSSEEvent[]): ConformanceReport {
  const violations: ConformanceViolation[] = []
  const blocks = new Map<number, BlockRecord>()
  let openBlock: number | null = null
  let nextExpectedIndex = 0
  let sawMessageStart = false
  let sawMessageDelta = false
  let sawMessageStop = false
  let toolBlockCount = 0

  const push = (code: ConformanceCode, ordinal: number, detail: string, index?: number): void => {
    violations.push(
      index === undefined ? { code, ordinal, detail } : { code, ordinal, index, detail },
    )
  }

  for (let ordinal = 0; ordinal < events.length; ordinal += 1) {
    const event = events[ordinal]
    // noUncheckedIndexedAccess：数组下标类型是 T | undefined，循环边界内实际不会缺
    if (event === undefined) continue
    if (sawMessageStop) {
      push('event-after-message-stop', ordinal, `message_stop 之后还有 ${event.type}`)
      continue
    }

    switch (event.type) {
      case 'message_start': {
        if (sawMessageStart) push('duplicate-message-start', ordinal, '第二个 message_start')
        else if (ordinal !== 0)
          push('message-start-not-first', ordinal, 'message_start 不是第一个事件')
        sawMessageStart = true
        break
      }
      case 'content_block_start': {
        if (sawMessageDelta)
          push('event-after-message-stop', ordinal, 'message_delta 之后又开 block')
        if (openBlock !== null) {
          push(
            'concurrent-blocks',
            ordinal,
            `block ${openBlock} 还开着就开了 block ${event.index}`,
            event.index,
          )
        }
        if (event.index !== nextExpectedIndex) {
          push(
            'block-sequence',
            ordinal,
            `期望 block ${nextExpectedIndex}，实际 ${event.index}`,
            event.index,
          )
        }
        const kind = event.content_block.type
        blocks.set(event.index, { kind, partialJson: [], deltaChars: 0 })
        openBlock = event.index
        nextExpectedIndex = event.index + 1
        if (kind === 'tool_use') {
          toolBlockCount += 1
          const blk = event.content_block
          if (!blk.id || !blk.name) {
            push(
              'tool-block-metadata',
              ordinal,
              `tool_use block 缺 id/name（id=${blk.id || '空'}）`,
              event.index,
            )
          }
        }
        break
      }
      case 'content_block_delta': {
        if (openBlock === null) {
          push('delta-without-open-block', ordinal, '没有打开任何 block 就发 delta', event.index)
          break
        }
        if (event.index !== openBlock) {
          push(
            'delta-index-mismatch',
            ordinal,
            `当前打开的是 block ${openBlock}，delta 却指向 ${event.index}`,
            event.index,
          )
        }
        const record = blocks.get(event.index)
        if (record) {
          const deltaType = event.delta.type
          const expected: Record<BlockKind, string> = {
            text: 'text_delta',
            thinking: 'thinking_delta',
            tool_use: 'input_json_delta',
          }
          if (deltaType !== expected[record.kind]) {
            push(
              'delta-type-mismatch',
              ordinal,
              `${record.kind} block 收到 ${deltaType}`,
              event.index,
            )
          }
          if (deltaType === 'input_json_delta') record.partialJson.push(event.delta.partial_json)
          if (deltaType === 'text_delta') record.deltaChars += event.delta.text.length
        }
        break
      }
      case 'content_block_stop': {
        if (openBlock === null) {
          push('stop-index-mismatch', ordinal, '没有打开的 block 却发 stop', event.index)
          break
        }
        if (event.index !== openBlock) {
          push(
            'stop-index-mismatch',
            ordinal,
            `当前打开的是 block ${openBlock}，stop 却指向 ${event.index}`,
            event.index,
          )
          break
        }
        const record = blocks.get(event.index)
        if (record?.kind === 'tool_use') {
          const joined = record.partialJson.join('')
          if (joined.length > 0) {
            try {
              const parsed: unknown = JSON.parse(joined)
              if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
                push('tool-json-invalid', ordinal, 'tool 参数不是 JSON 对象', event.index)
              }
            } catch {
              push(
                'tool-json-invalid',
                ordinal,
                `tool 参数不是合法 JSON：${joined.slice(0, 60)}`,
                event.index,
              )
            }
          }
        }
        openBlock = null
        break
      }
      case 'message_delta': {
        if (openBlock !== null) {
          push('unclosed-block', ordinal, `block ${openBlock} 没关就发 message_delta`, openBlock)
        }
        if (sawMessageDelta) push('duplicate-message-delta', ordinal, '第二个 message_delta')
        sawMessageDelta = true
        break
      }
      case 'message_stop': {
        if (openBlock !== null) {
          push('unclosed-block', ordinal, `block ${openBlock} 没关就发 message_stop`, openBlock)
        }
        sawMessageStop = true
        break
      }
      default: {
        // 类型穷尽：新增事件类型时这里会报编译错，逼着同步判据
        const never: never = event
        void never
      }
    }
  }

  if (!sawMessageStart) push('missing-message-start', 0, '整条序列没有 message_start')
  if (!sawMessageDelta) push('message-tail-missing', events.length, '没有 message_delta')
  if (!sawMessageStop) push('message-tail-missing', events.length, '没有 message_stop')

  return {
    ok: violations.length === 0,
    blockCount: blocks.size,
    toolBlockCount,
    violations,
  }
}

/** 把违规压成一行，测试/基准日志用。 */
export function formatConformanceViolation(v: ConformanceViolation): string {
  const at = v.index === undefined ? `#${v.ordinal}` : `#${v.ordinal} block ${v.index}`
  return `${v.code} ${at}: ${v.detail}`
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
