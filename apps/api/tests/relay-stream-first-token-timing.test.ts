// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pipeChannelStream } from '../src/services/relay-upstream-forwarder.js'

function makeUpstream(): { response: Response; push: (text: string) => void; close: () => void } {
  let controller: ReadableStreamDefaultController<Uint8Array> | null = null
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c
    },
  })
  return {
    response: new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } }),
    push: (text: string) => controller?.enqueue(new TextEncoder().encode(text)),
    close: () => controller?.close(),
  }
}

describe('pipeChannelStream 首文本/首推理耗时', () => {
  afterEach(() => vi.useRealTimers())

  it('分别记录首个推理增量与首个可见文本的相对耗时', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const lines: string[] = []
    const done = pipeChannelStream(up.response, {
      writeLine: (l) => lines.push(l),
      heartbeatMs: 0,
    })
    await vi.advanceTimersByTimeAsync(50)
    up.push('data: {"choices":[{"delta":{"reasoning_content":"想一想"}}]}\n\n')
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(30)
    up.push('data: {"choices":[{"delta":{"content":"答案"}}]}\n\n')
    await vi.advanceTimersByTimeAsync(0)
    up.push('data: {"choices":[{"delta":{"content":"继续"}}]}\n\n')
    up.close()
    const stats = await done
    expect(stats.firstReasoningMs).toBeGreaterThanOrEqual(50)
    expect(stats.firstTextMs).not.toBeNull()
    expect((stats.firstTextMs ?? 0) - (stats.firstReasoningMs ?? 0)).toBeGreaterThanOrEqual(30)
    expect(stats.responseText).toBe('答案继续')
  })

  it('有 reasoning_tokens 但上游未发推理增量时首推理耗时为 null（供 reasoning_hidden 判定）', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const done = pipeChannelStream(up.response, { writeLine: () => {}, heartbeatMs: 0 })
    up.push(
      'data: {"choices":[{"delta":{"content":"答案"}}],"usage":{"prompt_tokens":10,"completion_tokens":20,"completion_tokens_details":{"reasoning_tokens":12}}}\n\n',
    )
    up.close()
    const stats = await done
    expect(stats.reasoningTokens).toBe(12)
    expect(stats.firstReasoningMs).toBeNull()
    expect(stats.firstTextMs).not.toBeNull()
    expect(stats.streamError).toBeNull()
  })

  it('只有可见文本时首推理耗时保持 null', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const done = pipeChannelStream(up.response, { writeLine: () => {}, heartbeatMs: 0 })
    await vi.advanceTimersByTimeAsync(20)
    up.push('data: {"choices":[{"delta":{"content":"hi"}}]}\n\n')
    up.close()
    const stats = await done
    expect(stats.firstReasoningMs).toBeNull()
    expect(stats.firstTextMs).toBeGreaterThanOrEqual(20)
  })

  it('Anthropic 原生 SSE thinking_delta / text_delta 同样采集耗时并聚合文本', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const done = pipeChannelStream(up.response, { writeLine: () => {}, heartbeatMs: 0 })
    await vi.advanceTimersByTimeAsync(40)
    up.push('data: {"type":"content_block_delta","delta":{"type":"thinking_delta","thinking":"想"}}\n\n')
    await vi.advanceTimersByTimeAsync(0)
    await vi.advanceTimersByTimeAsync(25)
    up.push('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"你好"}}\n\n')
    await vi.advanceTimersByTimeAsync(0)
    up.push('data: {"type":"content_block_delta","delta":{"type":"text_delta","text":"世界"}}\n\n')
    up.close()
    const stats = await done
    expect(stats.firstReasoningMs).toBeGreaterThanOrEqual(40)
    expect(stats.firstTextMs).not.toBeNull()
    expect((stats.firstTextMs ?? 0) - (stats.firstReasoningMs ?? 0)).toBeGreaterThanOrEqual(25)
    expect(stats.responseText).toBe('你好世界')
  })

  it('OpenAI Responses API output_text delta 同样记录首文本耗时', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const done = pipeChannelStream(up.response, { writeLine: () => {}, heartbeatMs: 0 })
    await vi.advanceTimersByTimeAsync(15)
    up.push('data: {"type":"response.output_text.delta","delta":"A"}\n\n')
    up.close()
    const stats = await done
    expect(stats.firstTextMs).toBeGreaterThanOrEqual(15)
    expect(stats.responseText).toBe('A')
  })

  it('flowMs 按可见正文 10% 到 90% 字节跨度乘以 10/8 计算', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const done = pipeChannelStream(up.response, { writeLine: () => {}, heartbeatMs: 0 })
    await vi.advanceTimersByTimeAsync(10)
    for (let i = 0; i < 10; i += 1) {
      up.push('data: {"choices":[{"delta":{"content":"a"}}]}\n\n')
      await vi.advanceTimersByTimeAsync(0)
      if (i < 9) await vi.advanceTimersByTimeAsync(10)
    }
    up.close()
    const stats = await done
    // 第 1 个 chunk 跨过 10%（t=10ms），第 9 个 chunk 跨过 90%（t=90ms）⇒ (90-10)*10/8=100
    expect(stats.flowMs).toBe(100)
  })

  it('只有单个正文块时 flowMs 保持 null', async () => {
    vi.useFakeTimers()
    const up = makeUpstream()
    const done = pipeChannelStream(up.response, { writeLine: () => {}, heartbeatMs: 0 })
    up.push('data: {"choices":[{"delta":{"content":"一次性整段"}}]}\n\n')
    up.close()
    const stats = await done
    expect(stats.flowMs).toBeNull()
  })
})