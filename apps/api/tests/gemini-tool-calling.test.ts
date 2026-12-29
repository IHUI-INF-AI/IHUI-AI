// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 第四十一轮：Gemini 协议边的工具调用。
 *
 * 锁三件事：
 *   ① functionDeclarations → 上游 tools 时不丢信息（type 大小写、nullable、enum、排序提示）；
 *   ② 历史 functionCall/functionResponse 的配对——Gemini 没有 id，编一个假 id 上游必 400；
 *   ③ 流式参数是增量片段，半截 JSON 不许发出去。
 */

import { describe, it, expect } from 'vitest'
import {
  geminiToChatBody,
  chatToGeminiResponse,
  geminiStreamPartsChunk,
  geminiRequestSchema,
  type GeminiRequest,
} from '../src/services/gemini-protocol.js'
import {
  accumulatedToGeminiParts,
  createStreamToolAccumulator,
  degradeToGeminiSchema,
  geminiContentsToChatMessages,
  geminiParamsToJsonSchema,
  geminiToolsToOpenAi,
  openAiToolCallsToGeminiParts,
} from '../src/services/gemini-tool-bridge.js'
import type { V1ChatCompletionResponse } from '@ihui/types'

function parse(raw: unknown): GeminiRequest {
  return geminiRequestSchema.parse(raw) as GeminiRequest
}

describe('入站：functionDeclarations → 上游 tools', () => {
  const decl = {
    name: 'read_file',
    description: '读文件',
    parameters: {
      type: 'OBJECT',
      properties: {
        path: { type: 'STRING', description: '路径' },
        mode: { type: 'string', format: 'enum', enum: ['full', 'range'] },
        limit: { type: 'number', nullable: true },
      },
      required: ['path'],
      propertyOrdering: ['path', 'mode'],
    },
  }

  it('类型大小写归一、nullable 展开、format:enum 清掉、propertyOrdering 删除', () => {
    const out = geminiToolsToOpenAi([{ functionDeclarations: [decl] }])
    expect(out.tools).toHaveLength(1)
    const params = out.tools[0]!.function.parameters as Record<string, unknown>
    expect(params['type']).toBe('object')
    const props = params['properties'] as Record<string, Record<string, unknown>>
    expect(props['path']!['type']).toBe('string')
    expect(props['mode']!['format']).toBeUndefined()
    expect(props['mode']!['enum']).toEqual(['full', 'range'])
    expect(props['limit']!['type']).toEqual(['number', 'null'])
    expect(params['propertyOrdering']).toBeUndefined()
    expect(out.notes.some((n) => n.kind === 'nullable-to-union')).toBe(true)
  })

  it('缺 parameters 的声明 → 空 object，不崩', () => {
    const out = geminiToolsToOpenAi([{ functionDeclarations: [{ name: 'ping' }] }])
    expect(out.tools[0]!.function.parameters).toEqual({ type: 'object', properties: {} })
    expect(out.notes.some((n) => n.kind === 'no-parameters')).toBe(true)
  })

  it('缺 name 的声明被跳过并留 note（不静默）', () => {
    const out = geminiToolsToOpenAi([{ functionDeclarations: [{ description: '没有名字' }, decl] }])
    expect(out.tools).toHaveLength(1)
    expect(out.notes.some((n) => n.detail.includes('缺少 name'))).toBe(true)
  })

  it('端到端：geminiToChatBody 把 tools 递进 body', () => {
    const result = geminiToChatBody(
      'gemini-2.5-flash',
      parse({
        contents: [{ role: 'user', parts: [{ text: '读 a.ts' }] }],
        tools: [{ functionDeclarations: [decl] }],
      }),
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.body.tools).toHaveLength(1)
    expect(result.body.toolNotes?.length).toBeGreaterThan(0)
  })

  it('toolConfig 映射：ANY→required，ANY+单名→指定函数，NONE→none，AUTO→auto', () => {
    const withConfig = (cfg: unknown) =>
      geminiToChatBody('m', parse({ contents: [{ role: 'user', parts: [{ text: 'x' }] }], toolConfig: cfg }))
    const any = withConfig({ functionCallingConfig: { mode: 'ANY' } })
    expect(any.ok && any.body.tool_choice).toBe('required')
    const named = withConfig({ functionCallingConfig: { mode: 'ANY', allowedFunctionNames: ['read_file'] } })
    expect(named.ok && named.body.tool_choice).toEqual({ type: 'function', function: { name: 'read_file' } })
    const none = withConfig({ functionCallingConfig: { mode: 'NONE' } })
    expect(none.ok && none.body.tool_choice).toBe('none')
    const auto = withConfig({ functionCallingConfig: { mode: 'AUTO' } })
    expect(auto.ok && auto.body.tool_choice).toBe('auto')
  })
  it('ANY 不许被写成 auto —— 那等于把"必须调用"这条约束放空', () => {
    const out = geminiToChatBody('m', parse({ contents: [{ role: 'user', parts: [{ text: 'x' }] }], toolConfig: { functionCallingConfig: { mode: 'ANY' } } }))
    expect(out.ok).toBe(true)
    if (!out.ok) return
    expect(out.body.tool_choice).not.toBe('auto')
  })
})

describe('入站历史：functionCall / functionResponse 配对', () => {
  it('model 侧 functionCall → assistant.tool_calls；user 侧 functionResponse → role:tool 且 id 对得上', () => {
    const out = geminiContentsToChatMessages([
      { role: 'user', parts: [{ text: '读一下 a.ts' }] },
      { role: 'model', parts: [{ functionCall: { name: 'read_file', args: { path: 'a.ts' } } }] },
      { role: 'user', parts: [{ functionResponse: { name: 'read_file', response: { ok: true } } }] },
    ])
    expect(out.messages).toHaveLength(3)
    const assistant = out.messages[1]!
    expect(assistant.role).toBe('assistant')
    expect(assistant.tool_calls?.[0]?.function.name).toBe('read_file')
    expect(JSON.parse(assistant.tool_calls![0]!.function.arguments)).toEqual({ path: 'a.ts' })
    const tool = out.messages[2]!
    expect(tool.role).toBe('tool')
    expect(tool.tool_call_id).toBe(assistant.tool_calls![0]!.id)
    expect(tool.content).toBe('{"ok":true}')
  })

  it('孤立 functionResponse（没有对应调用）→ 降级成 user 文本，不编 id', () => {
    const out = geminiContentsToChatMessages([
      { role: 'user', parts: [{ text: 'hi' }] },
      { role: 'user', parts: [{ functionResponse: { name: 'ghost_tool', response: { x: 1 } } }] },
    ])
    expect(out.messages.every((m) => m.role !== 'tool')).toBe(true)
    expect(out.messages[1]!.content).toContain('ghost_tool')
    expect(out.notes.some((n) => n.kind === 'field-dropped')).toBe(true)
  })

  it('同名两次调用按 FIFO 配对（并发调同一个工具是常态）', () => {
    const out = geminiContentsToChatMessages([
      { role: 'model', parts: [{ functionCall: { name: 'read_file', args: { path: 'a' } } }] },
      { role: 'model', parts: [{ functionCall: { name: 'read_file', args: { path: 'b' } } }] },
      { role: 'user', parts: [{ functionResponse: { name: 'read_file', response: { data: 'aaa' } } }] },
      { role: 'user', parts: [{ functionResponse: { name: 'read_file', response: { data: 'bbb' } } }] },
    ])
    const calls = out.messages.filter((m) => m.role === 'assistant').flatMap((m) => m.tool_calls ?? [])
    const tools = out.messages.filter((m) => m.role === 'tool')
    expect(calls).toHaveLength(2)
    expect(tools).toHaveLength(2)
    expect(tools[0]!.tool_call_id).toBe(calls[0]!.id)
    expect(tools[1]!.tool_call_id).toBe(calls[1]!.id)
  })

  it('文本 + functionCall 同一条 content：文本保留、调用照发', () => {
    const out = geminiContentsToChatMessages([
      { role: 'model', parts: [{ text: '我来读一下' }, { functionCall: { name: 'read_file', args: { path: 'a' } } }] },
    ])
    expect(out.messages[0]!.content).toBe('我来读一下')
    expect(out.messages[0]!.tool_calls).toHaveLength(1)
  })
})

describe('出站：tool_calls → functionCall parts', () => {
  const withToolCalls = (toolCalls: unknown, content = ''): V1ChatCompletionResponse =>
    ({
      id: 'c1',
      object: 'chat.completion',
      created: 1,
      model: 'deepseek-chat',
      choices: [{ index: 0, message: { role: 'assistant', content, tool_calls: toolCalls }, finish_reason: 'stop' }],
      usage: { prompt_tokens: 3, completion_tokens: 4, total_tokens: 7 },
    }) as unknown as V1ChatCompletionResponse

  it('args 字符串解析成对象（Gemini 只收对象）', () => {
    const out = chatToGeminiResponse(
      withToolCalls([{ id: 'call_1', type: 'function', function: { name: 'read_file', arguments: '{"path":"a.ts"}' } }]),
    )
    const parts = out.candidates[0]!.content.parts
    expect(parts).toHaveLength(1)
    expect(parts[0]!.functionCall).toEqual({ name: 'read_file', args: { path: 'a.ts' } })
  })

  it('文本与调用同时存在 → 两个 part，文本在前', () => {
    const out = chatToGeminiResponse(
      withToolCalls([{ id: 'call_1', type: 'function', function: { name: 'f', arguments: '{}' } }], '先说一句'),
    )
    const parts = out.candidates[0]!.content.parts
    expect(parts).toHaveLength(2)
    expect(parts[0]!.text).toBe('先说一句')
    expect(parts[1]!.functionCall?.name).toBe('f')
  })

  it('参数 JSON 非法 → 空对象 + 留 note（不发半截 JSON）', () => {
    const out = chatToGeminiResponse(
      withToolCalls([{ id: 'call_1', type: 'function', function: { name: 'f', arguments: '{"a":' } }]),
    )
    expect(out.candidates[0]!.content.parts[0]!.functionCall).toEqual({ name: 'f', args: {} })
    expect(out.toolNotes?.some((n) => n.detail.includes('不完整'))).toBe(true)
    expect(out.toolNotes?.some((n) => n.detail === 'call-args-invalid')).toBe(true)
  })

  it('既无文本也无调用 → 一个空 text part（空 parts 数组会被部分 SDK 判非法）', () => {
    const out = chatToGeminiResponse(withToolCalls(undefined, ''))
    expect(out.candidates[0]!.content.parts).toEqual([{ text: '' }])
  })

  it('多个调用 → 多个 functionCall part，顺序不变', () => {
    const out = chatToGeminiResponse(
      withToolCalls([
        { id: 'c1', type: 'function', function: { name: 'a', arguments: '{"x":1}' } },
        { id: 'c2', type: 'function', function: { name: 'b', arguments: '{"y":2}' } },
      ]),
    )
    const names = out.candidates[0]!.content.parts.map((p) => p.functionCall?.name)
    expect(names).toEqual(['a', 'b'])
  })

  it('openAiToolCallsToGeminiParts 对缺函数名的条目跳过', () => {
    const out = openAiToolCallsToGeminiParts([{ id: 'x', type: 'function', function: {} }])
    expect(out.parts).toHaveLength(0)
    expect(out.notes.length).toBeGreaterThan(0)
  })
})

describe('流式：增量片段 → 完整 functionCall', () => {
  it('按 index 拼装参数片段与 id/name', () => {
    const acc = createStreamToolAccumulator()
    acc.push([{ index: 0, id: 'call_1', function: { name: 'read_file', arguments: '{"pa' } }])
    acc.push([{ index: 0, function: { arguments: 'th":"a.ts"}' } }])
    const calls = acc.finalize()
    expect(calls).toHaveLength(1)
    expect(calls[0]!.name).toBe('read_file')
    expect(calls[0]!.argsValid).toBe(true)
    const { parts, dropped } = accumulatedToGeminiParts(calls)
    expect(dropped).toBe(0)
    expect(parts[0]!.functionCall?.args).toEqual({ path: 'a.ts' })
  })

  it('多个 index 交错发片段 → 保序且各自独立', () => {
    const acc = createStreamToolAccumulator()
    acc.push([{ index: 1, id: 'c2', function: { name: 'b', arguments: '{"y":' } }])
    acc.push([{ index: 0, id: 'c1', function: { name: 'a', arguments: '{"x":' } }])
    acc.push([{ index: 1, function: { arguments: '2}' } }])
    acc.push([{ index: 0, function: { arguments: '1}' } }])
    const { parts } = accumulatedToGeminiParts(acc.finalize())
    expect(parts.map((p) => p.functionCall?.name)).toEqual(['a', 'b'])
    expect(parts[0]!.functionCall?.args).toEqual({ x: 1 })
  })

  it('被截断的半截 JSON：整枚丢弃并计数（不许发出去）', () => {
    const acc = createStreamToolAccumulator()
    acc.push([{ index: 0, id: 'c1', function: { name: 'write_file', arguments: '{"path":"a.ts","content":"const a' } }])
    const calls = acc.finalize()
    expect(calls[0]!.argsValid).toBe(false)
    const { parts, dropped } = accumulatedToGeminiParts(calls)
    expect(parts).toHaveLength(0)
    expect(dropped).toBe(1)
  })

  it('缺 name 的片段不进 finalize（不生成无名调用）', () => {
    const acc = createStreamToolAccumulator()
    acc.push([{ index: 0, id: 'c1', function: { arguments: '{}' } }])
    expect(acc.finalize()).toHaveLength(0)
  })

  it('geminiStreamPartsChunk 形状：parts + role:model', () => {
    const chunk = geminiStreamPartsChunk([{ functionCall: { name: 'f', args: { a: 1 } } }], 'm')
    expect(chunk.candidates[0]!.content.role).toBe('model')
    expect(chunk.candidates[0]!.content.parts[0]!.functionCall?.args).toEqual({ a: 1 })
  })
})

describe('反向：JSON Schema → Gemini 子集（降级器）', () => {
  it('type 联合 → 取非 null 一支 + nullable', () => {
    const { schema } = degradeToGeminiSchema({ type: ['string', 'null'], description: 'x' })
    expect(schema['type']).toBe('string')
    expect(schema['nullable']).toBe(true)
    expect(schema['description']).toBe('x')
  })

  it('$ref 内联（本地 definitions）', () => {
    const out = degradeToGeminiSchema({
      type: 'object',
      properties: { user: { $ref: '#/definitions/User' } },
      definitions: { User: { type: 'object', properties: { name: { type: 'string' } } } },
    })
    const props = out.schema['properties'] as Record<string, Record<string, unknown>>
    expect(props['user']!['type']).toBe('object')
    expect(out.notes.some((n) => n.kind === 'ref-resolved')).toBe(true)
  })

  it('additionalProperties / oneOf / const 都被处理并留 note', () => {
    const out = degradeToGeminiSchema({
      type: 'object',
      additionalProperties: false,
      properties: {
        kind: { const: 'a' },
        v: { oneOf: [{ type: 'string' }, { type: 'number' }] },
      },
    })
    expect(out.schema['additionalProperties']).toBeUndefined()
    const props = out.schema['properties'] as Record<string, Record<string, unknown>>
    expect(props['kind']!['enum']).toEqual(['a'])
    expect(props['kind']!['const']).toBeUndefined()
    expect(props['v']!['type']).toBe('string')
    expect(out.notes.some((n) => n.kind === 'const-to-enum')).toBe(true)
    expect(out.notes.some((n) => n.kind === 'union-picked')).toBe(true)
  })

  it('未知 format 被删，enum + string 补 format:enum', () => {
    const out = degradeToGeminiSchema({ type: 'string', format: 'uuid' })
    expect(out.schema['format']).toBeUndefined()
    const withEnum = degradeToGeminiSchema({ type: 'string', enum: ['a', 'b'] })
    expect(withEnum.schema['format']).toBe('enum')
  })

  it('降级后不含任何 Gemini 明文禁用的字段', () => {
    const forbidden = ['$ref', 'additionalProperties', 'oneOf', 'allOf', '$schema', 'const', 'examples', 'propertyNames']
    const out = degradeToGeminiSchema({
      $schema: 'http://json-schema.org/draft-07/schema#',
      type: 'object',
      additionalProperties: { type: 'string' },
      propertyNames: { pattern: '^a' },
      properties: { a: { const: 1, examples: [1] }, b: { allOf: [{ type: 'string' }] } },
    })
    const text = JSON.stringify(out.schema)
    for (const key of forbidden) {
      expect(text.includes(`"${key}"`), `残留禁用字段 ${key}`).toBe(false)
    }
  })

  it('geminiParamsToJsonSchema 有 properties 缺 type 时补 object', () => {
    const out = geminiParamsToJsonSchema({ properties: { a: { type: 'string' } } })
    expect(out.schema['type']).toBe('object')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
