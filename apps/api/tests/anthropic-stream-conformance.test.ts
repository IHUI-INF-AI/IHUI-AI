// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第三十八轮：Anthropic 流式协议一致性回归锁。
 *
 * 与 f-307 的分工：f-307 锁的是"并行工具的参数不能串到一起"，这一份锁的是
 * **事件序列本身能不能被严格客户端解析** —— block 顺序、同一时刻只能开一个 block、
 * delta/stop 的 index 必须指向当前打开的那个 block、tool 参数拼起来必须是合法 JSON。
 *
 * 病灶来自改造前的实测（fc-bench/protocol-conformance-bench.mjs --tag=before）：
 * 并行工具时序列是 start0 → delta0 → start1 → delta1 → stop0 → stop1，两个 block
 * 同时打开、stop 指错 index；单工具也不是干净的（文本块被关两次、phantom stop）。
 * 客户端（官方 SDK / Claude Code）遇到这种流直接判非法，整轮工具调用作废。
 */
import { describe, it, expect } from 'vitest'
import {
  createStreamState,
  openAIStreamChunkToAnthropicEvents,
  anthropicRequestToOpenAI,
  type AnthropicSSEEvent,
  type OpenAIChatChunk,
} from '../src/services/anthropic-adapter'
import {
  checkAnthropicEventSequence,
  type ConformanceCode,
} from '../src/services/anthropic-stream-conformance'

type Delta = OpenAIChatChunk['choices'][0]['delta']

function makeChunk(delta: Delta, finishReason: string | null = null): OpenAIChatChunk {
  return {
    id: 'chatcmpl-conformance',
    model: 'claude-3-5-sonnet',
    choices: [{ index: 0, delta, finish_reason: finishReason }],
  }
}

function run(
  chunks: OpenAIChatChunk[],
  mode: 'incremental' | 'buffered' = 'incremental',
): { events: AnthropicSSEEvent[]; state: ReturnType<typeof createStreamState> } {
  const state = createStreamState('claude-3-5-sonnet', { toolArgsMode: mode })
  const events: AnthropicSSEEvent[] = []
  for (const chunk of chunks) {
    events.push(...openAIStreamChunkToAnthropicEvents(chunk, state))
  }
  return { events, state }
}

function blockStarts(events: AnthropicSSEEvent[]): number[] {
  return events.filter((e) => e.type === 'content_block_start').map((e) => e.index)
}

function stopIndexes(events: AnthropicSSEEvent[]): number[] {
  return events.filter((e) => e.type === 'content_block_stop').map((e) => e.index)
}

/** 按 block index 聚合工具参数，模拟客户端拼装 */
function toolJson(events: AnthropicSSEEvent[]): Map<number, string> {
  const acc = new Map<number, string>()
  for (const e of events) {
    if (e.type === 'content_block_delta' && e.delta.type === 'input_json_delta') {
      acc.set(e.index, (acc.get(e.index) ?? '') + e.delta.partial_json)
    }
  }
  return acc
}

describe('流式事件序列一致性', () => {
  it('单工具：文本块与工具块顺序合法，每块恰好一枚 stop', () => {
    const { events } = run([
      makeChunk({ content: '我来读。' }),
      makeChunk({
        tool_calls: [{ index: 0, id: 'call_a', type: 'function', function: { name: 'read_file' } }],
      }),
      makeChunk({ tool_calls: [{ index: 0, function: { arguments: '{"path":"a.txt"}' } }] }),
      makeChunk({}, 'tool_calls'),
    ])
    const report = checkAnthropicEventSequence(events)
    expect(report.violations).toEqual([])
    expect(report.toolBlockCount).toBe(1)
    expect(blockStarts(events)).toEqual([0, 1])
    expect(stopIndexes(events)).toEqual([0, 1])
  })

  it('并行两工具且参数交错到达：序列合法、两块参数各自完整', () => {
    const { events, state } = run([
      makeChunk({
        tool_calls: [
          { index: 0, id: 'call_w', type: 'function', function: { name: 'get_weather' } },
          { index: 1, id: 'call_t', type: 'function', function: { name: 'get_time' } },
        ],
      }),
      makeChunk({
        tool_calls: [
          { index: 0, function: { arguments: '{"city":' } },
          { index: 1, function: { arguments: '{"tz":' } },
        ],
      }),
      makeChunk({
        tool_calls: [
          { index: 0, function: { arguments: '"北京"}' } },
          { index: 1, function: { arguments: '"UTC"}' } },
        ],
      }),
      makeChunk({}, 'tool_calls'),
    ])
    const report = checkAnthropicEventSequence(events)
    expect(report.violations).toEqual([])
    expect(report.toolBlockCount).toBe(2)
    expect(state.droppedToolArgChars).toBe(0)
    expect(stopIndexes(events)).toEqual([0, 1])
    const args = toolJson(events)
    expect(JSON.parse(args.get(0) ?? '')).toEqual({ city: '北京' })
    expect(JSON.parse(args.get(1) ?? '')).toEqual({ tz: 'UTC' })
  })

  it('文本→工具→再文本：block index 严格递增且不跳号', () => {
    const { events } = run([
      makeChunk({ content: '先读文件。' }),
      makeChunk({
        tool_calls: [{ index: 0, id: 'call_a', type: 'function', function: { name: 'read_file' } }],
      }),
      makeChunk({ tool_calls: [{ index: 0, function: { arguments: '{"path":"a.txt"}' } }] }),
      makeChunk({ content: '读完了。' }),
      makeChunk({}, 'stop'),
    ])
    const report = checkAnthropicEventSequence(events)
    expect(report.violations).toEqual([])
    expect(blockStarts(events)).toEqual([0, 1, 2])
    expect(stopIndexes(events)).toEqual([0, 1, 2])
  })

  it('思维链→文本不共享 block，各自独立开合', () => {
    const { events } = run([
      makeChunk({ reasoning_content: '先想一想' }),
      makeChunk({ content: '结论如下' }),
      makeChunk({}, 'stop'),
    ])
    const report = checkAnthropicEventSequence(events)
    expect(report.violations).toEqual([])
    expect(blockStarts(events)).toEqual([0, 1])
  })

  it('同一 tool index 换 id（上游整帧重发）产生独立调用，参数不叠加', () => {
    const { events } = run([
      makeChunk({
        tool_calls: [
          { index: 0, id: 'call_a', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.txt"}' } },
          { index: 1, id: 'call_b', type: 'function', function: { name: 'list_dir', arguments: '{"path":"."}' } },
        ],
      }),
      makeChunk({
        tool_calls: [
          { index: 0, id: 'call_c', type: 'function', function: { name: 'read_file', arguments: '{"path":"b.txt"}' } },
        ],
      }),
      makeChunk({}, 'tool_calls'),
    ])
    const report = checkAnthropicEventSequence(events)
    expect(report.violations).toEqual([])
    expect(report.toolBlockCount).toBe(3)
    const args = [...toolJson(events).values()].sort()
    expect(args).toEqual(['{"path":"."}', '{"path":"a.txt"}', '{"path":"b.txt"}'])
  })

  it('max_tokens 截断：buffered 模式丢弃不完整调用并按正常结束收尾', () => {
    const chunks = [
      makeChunk({
        tool_calls: [{ index: 0, id: 'call_a', type: 'function', function: { name: 'read_file' } }],
      }),
      makeChunk({ tool_calls: [{ index: 0, function: { arguments: '{"path":"a' } }] }),
      makeChunk({}, 'length'),
    ]
    const buffered = run(chunks, 'buffered')
    const report = checkAnthropicEventSequence(buffered.events)
    expect(report.violations).toEqual([])
    expect(report.toolBlockCount).toBe(0)
    expect(buffered.state.droppedToolCalls).toBe(1)
    const messageDelta = buffered.events.find((e) => e.type === 'message_delta')
    // finish_reason=length 映射成 max_tokens：调用被截断，客户端看到的是"输出到上限"而不是"要调工具"
    expect(messageDelta?.type === 'message_delta' ? messageDelta.delta.stop_reason : null).toBe('max_tokens')

    // incremental 模式保实时：已经流出去的参数没法收回，这是顺序协议的结构性上限
    const incremental = run(chunks, 'incremental')
    const codes = checkAnthropicEventSequence(incremental.events).violations.map((v) => v.code)
    expect(codes).toContain('tool-json-invalid')
  })
})

describe('请求方向语义', () => {
  it('tool_choice=any 映射成 required（强制至少调一个工具），不是 auto', () => {
    const out = anthropicRequestToOpenAI({
      model: 'm',
      max_tokens: 100,
      tools: [{ name: 'read_file', input_schema: { type: 'object' } }],
      tool_choice: { type: 'any' },
      messages: [{ role: 'user', content: '读 a.txt' }],
    })
    expect(out.tool_choice).toBe('required')
  })
})

describe('判据本身可判红（防止判据失效）', () => {
  /** 一条完全合法的事件序列，下面的每条变异都在它上面做单点破坏 */
  function baseValidSequence(): AnthropicSSEEvent[] {
    return run([
      makeChunk({ content: 'hi' }),
      makeChunk({
        tool_calls: [{ index: 0, id: 'call_a', type: 'function', function: { name: 'read_file' } }],
      }),
      makeChunk({ tool_calls: [{ index: 0, function: { arguments: '{"path":"a.txt"}' } }] }),
      makeChunk({}, 'tool_calls'),
    ]).events
  }

  const MUTATIONS: Array<{
    name: string
    code: ConformanceCode
    mutate: (events: AnthropicSSEEvent[]) => AnthropicSSEEvent[]
  }> = [
    { name: '删掉 message_start', code: 'missing-message-start', mutate: (e) => e.slice(1) },
    { name: '重复 message_start', code: 'duplicate-message-start', mutate: (e) => [e[0]!, ...e] },
    {
      name: 'delta 抢在 start 之前',
      code: 'delta-without-open-block',
      mutate: (e) => {
        const [first, ...rest] = e
        const deltaAt = rest.findIndex((x) => x.type === 'content_block_delta')
        const [delta] = rest.splice(deltaAt, 1)
        return [first!, delta!, ...rest]
      },
    },
    {
      name: 'block index 跳号',
      code: 'block-sequence',
      mutate: (e) => e.map((x) => (x.type === 'content_block_start' && x.index === 1 ? { ...x, index: 5 } : x)),
    },
    {
      name: '工具参数拼起来不是合法 JSON',
      code: 'tool-json-invalid',
      mutate: (e) =>
        e.map((x) =>
          x.type === 'content_block_delta' && x.delta.type === 'input_json_delta'
            ? { ...x, delta: { type: 'input_json_delta' as const, partial_json: '{"path"' } }
            : x,
        ),
    },
    {
      name: 'block 没关就发 message_delta',
      code: 'unclosed-block',
      mutate: (e) => {
        const stopAt = e.map((x) => x.type).lastIndexOf('content_block_stop')
        return e.filter((_, i) => i !== stopAt)
      },
    },
    { name: 'message_stop 之后还有事件', code: 'event-after-message-stop', mutate: (e) => [...e, { type: 'message_stop' }] },
  ]

  it('单点破坏逐条都能判红，且报的是对应那一条', () => {
    expect(checkAnthropicEventSequence(baseValidSequence()).ok).toBe(true)
    for (const m of MUTATIONS) {
      const report = checkAnthropicEventSequence(m.mutate(baseValidSequence()))
      expect(report.ok, `${m.name} 应该判红却放过了`).toBe(false)
      expect(
        report.violations.map((v) => v.code),
        `${m.name} 报错了类型`,
      ).toContain(m.code)
    }
  })

  it('两个 block 同时打开会被判出来', () => {
    const bad: AnthropicSSEEvent[] = [
      {
        type: 'message_start',
        message: {
          id: 'msg_x',
          type: 'message',
          role: 'assistant',
          model: 'm',
          content: [],
          stop_reason: null,
          stop_sequence: null,
          usage: { input_tokens: 0, output_tokens: 0 },
        },
      },
      { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
      { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'a' } },
      {
        type: 'content_block_start',
        index: 1,
        content_block: { type: 'tool_use', id: 'call_a', name: 'x', input: {} },
      },
      { type: 'content_block_stop', index: 0 },
      { type: 'content_block_stop', index: 1 },
      { type: 'message_delta', delta: { stop_reason: 'tool_use', stop_sequence: null }, usage: { output_tokens: 1 } },
      { type: 'message_stop' },
    ]
    const report = checkAnthropicEventSequence(bad)
    expect(report.ok).toBe(false)
    expect(report.violations.map((v) => v.code)).toEqual(
      expect.arrayContaining(['concurrent-blocks', 'stop-index-mismatch']),
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
