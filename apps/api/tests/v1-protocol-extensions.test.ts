import { describe, it, expect } from 'vitest'
import {
  applyProtocolExtensions,
  buildStreamUsageChunk,
  type ChatCompletionRequest,
} from '../src/routes/v1-protocol-extensions.js'

describe('OpenAI stream_options.include_usage 协议', () => {
  const base: ChatCompletionRequest = {
    model: 'doubao/person-qwen4-max',
    messages: [{ role: 'user', content: 'hi' }],
    stream: true,
  }

  it('缺省不开启 usage chunk(OpenAI 规范默认 false)', () => {
    expect(applyProtocolExtensions(base).streamUsageEnabled).toBe(false)
    expect(applyProtocolExtensions({ ...base, stream_options: {} }).streamUsageEnabled).toBe(false)
  })

  it('显式 stream_options.include_usage=true 才开启', () => {
    expect(
      applyProtocolExtensions({ ...base, stream_options: { include_usage: true } })
        .streamUsageEnabled,
    ).toBe(true)
  })

  it('显式 include_usage=false 保持关闭', () => {
    expect(
      applyProtocolExtensions({ ...base, stream_options: { include_usage: false } })
        .streamUsageEnabled,
    ).toBe(false)
  })

  it('非流式即使传 include_usage=true 也不开启', () => {
    expect(
      applyProtocolExtensions({
        ...base,
        stream: false,
        stream_options: { include_usage: true },
      }).streamUsageEnabled,
    ).toBe(false)
  })
})

describe('buildStreamUsageChunk', () => {
  it('输出 choices 为空、usage 完整的 SSE 帧', () => {
    const line = buildStreamUsageChunk('chatcmpl-x', 'doubao/person-qwen4-max', 10, 5)
    expect(line.startsWith('data: ')).toBe(true)
    expect(line.endsWith('\n\n')).toBe(true)
    const payload = JSON.parse(line.slice(6))
    expect(payload.id).toBe('chatcmpl-x')
    expect(payload.object).toBe('chat.completion.chunk')
    expect(payload.model).toBe('doubao/person-qwen4-max')
    expect(payload.choices).toEqual([])
    expect(payload.usage).toEqual({
      prompt_tokens: 10,
      completion_tokens: 5,
      total_tokens: 15,
    })
  })
})
