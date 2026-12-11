// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 文本工具桥公共层 + cursor/qoder 接入单测(2026-12-12 立)。
 *
 * 覆盖点:
 * - 公共层:协议文本含工具名与双方括号标记、宿主辅助工具过滤、多块解析、未知工具名丢弃、收尾帧形状;
 * - cursor:带工具时 prepend_user_messages 里出现 [system] 协议文本,不带工具时零注入;
 * - qoder:带工具时 messages[0] 是 system 协议,不带工具时首条仍是 user。
 *
 * 全部离线:不连上游、不发网络请求。
 */
import { describe, it, expect } from 'vitest'
import {
  buildTextToolCallsChunk,
  buildTextToolProtocol,
  collectTextToolNames,
  parseTextToolCalls,
} from '../src/services/upstream-adapters/text-tool-protocol.js'
import { buildAgentRunRequest } from '../src/services/upstream-adapters/cursor-adapter.js'
import { buildBridgeBody } from '../src/services/upstream-adapters/qoder-adapter.js'
import type { NormalizedChatRequest } from '../src/services/relay-upstream-adapters.js'

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'get_weather',
      description: '查询城市天气',
      parameters: {
        type: 'object',
        properties: { city: { type: 'string' } },
        required: ['city'],
      },
    },
  },
]

function req(partial: Partial<NormalizedChatRequest>): NormalizedChatRequest {
  return {
    model: 'auto',
    messages: [{ role: 'user', content: '帮我查一下天气' }],
    stream: false,
    ...partial,
  }
}

describe('text-tool-protocol 公共层', () => {
  it('协议文本包含工具名与双方括号标记', () => {
    const text = buildTextToolProtocol(TOOLS)
    expect(text).toContain('[[TOOL_CALL]]')
    expect(text).toContain('[[/TOOL_CALL]]')
    expect(text).toContain('get_weather')
    expect(text).toContain('查询城市天气')
  })

  it('宿主辅助工具被过滤,只剩业务工具', () => {
    const names = collectTextToolNames([
      ...TOOLS,
      { type: 'function', function: { name: 'get_tool_schema' } },
      { type: 'function', function: { name: 'read_tool_output' } },
    ])
    expect(names).toEqual(['get_weather'])
    expect(
      buildTextToolProtocol([{ type: 'function', function: { name: 'get_tool_schema' } }]),
    ).toBe('')
  })

  it('多块解析:去标记、丢未知工具名、参数原样解析', () => {
    const answer =
      '好的，我先查。' +
      '[[TOOL_CALL]]{"name":"get_weather","arguments":{"city":"上海"}}[[/TOOL_CALL]]' +
      '另外[[TOOL_CALL]]{"name":"delete_everything","arguments":{}}[[/TOOL_CALL]]' +
      '以上。'
    const r = parseTextToolCalls(answer, new Set(['get_weather']))
    expect(r.calls).toHaveLength(1)
    expect(r.calls[0]).toEqual({ name: 'get_weather', arguments: { city: '上海' } })
    expect(r.text).not.toContain('[[TOOL_CALL]]')
  })

  it('非法 JSON 块整块丢弃(不冒泡)', () => {
    const r = parseTextToolCalls('[[TOOL_CALL]]{bad json[[/TOOL_CALL]]正文', new Set(['get_weather']))
    expect(r.calls).toHaveLength(0)
  })

  it('收尾帧 finish_reason=tool_calls 且带 function 名与参数串', () => {
    const chunk = buildTextToolCallsChunk(
      {},
      [{ name: 'get_weather', arguments: { city: '上海' } }],
      'auto',
      'cursor',
    )
    const choice = (chunk['choices'] as Array<Record<string, unknown>>)[0]!
    expect(choice['finish_reason']).toBe('tool_calls')
    const toolCalls = (choice['delta'] as Record<string, unknown>)['tool_calls'] as Array<
      Record<string, unknown>
    >
    const fn = toolCalls[0]!['function'] as Record<string, unknown>
    expect(fn['name']).toBe('get_weather')
    expect(JSON.parse(String(fn['arguments']))).toEqual({ city: '上海' })
  })
})

describe('cursor 文本工具桥', () => {
  it('带工具时 prepend 里出现 [system] 协议文本', () => {
    const buf = buildAgentRunRequest(
      req({ model: 'cursor/auto', stream: true, tools: TOOLS }),
    )
    const text = buf.toString('utf8')
    expect(text).toContain('[system]')
    expect(text).toContain('[[TOOL_CALL]]')
    expect(text).toContain('get_weather')
  })

  it('不带工具时不注入任何协议文本', () => {
    const buf = buildAgentRunRequest(req({ model: 'cursor/auto', stream: false }))
    const text = buf.toString('utf8')
    expect(text).not.toContain('[[TOOL_CALL]]')
    expect(text).not.toContain('[system]')
  })
})

describe('qoder 文本工具桥', () => {
  it('带工具时 messages[0] 是 system 协议', () => {
    const body = buildBridgeBody(req({ model: 'qoder/auto', stream: true, tools: TOOLS }))
    const msgs = body['messages'] as Array<{ role: string; content: unknown }>
    expect(msgs[0]!.role).toBe('system')
    expect(String(msgs[0]!.content)).toContain('[[TOOL_CALL]]')
    expect(msgs[1]!.role).toBe('user')
  })

  it('不带工具时首条仍是 user(零注入)', () => {
    const body = buildBridgeBody(req({ model: 'qoder/auto', stream: false }))
    const msgs = body['messages'] as Array<{ role: string }>
    expect(msgs[0]!.role).toBe('user')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
