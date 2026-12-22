// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * pipeChannelStream 的 onEvent 帧变换（transformEvent）单测（2026-12-20 立，对标 Magpie 网关中间件 onEvent）。
 *
 * 钉住：不传变换时原样透传；变换返回新对象时写出改写后的帧且统计按改写后内容累计；
 * 返回 null 时丢弃该帧（不写客户端、不计帧数）；变换抛错时保留原始帧继续；
 * 普通 textMode（emitText）同样走变换。
 */
import { describe, it, expect, vi } from 'vitest'

vi.mock('../../config/index.js', () => ({ config: { CORS_ORIGIN: [], EXTENSION_IDS: [] } }))
vi.mock('../../db/index.js', () => ({ db: {}, dbRead: {} }))
vi.mock('../../utils/logger.js', () => ({
  logger: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}))

import { pipeChannelStream } from '../relay-upstream-forwarder.js'

function sseResponse(lines: string[]): Response {
  const enc = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const l of lines) controller.enqueue(enc.encode(`${l}\n\n`))
      controller.close()
    },
  })
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } })
}

function deltaFrame(content: string, id = 'c1'): string {
  return `data: ${JSON.stringify({
    id,
    choices: [{ index: 0, delta: { content }, finish_reason: null }],
  })}`
}

describe('pipeChannelStream transformEvent (onEvent)', () => {
  it('不传 transformEvent 时原样写出上游帧', async () => {
    const out: string[] = []
    const stats = await pipeChannelStream(
      sseResponse([deltaFrame('你'), deltaFrame('好'), 'data: [DONE]']),
      { writeLine: (l) => out.push(l) },
    )
    expect(out.join('')).toContain('"content":"你"')
    expect(out.join('')).toContain('"content":"好"')
    expect(stats.responseText).toBe('你好')
    expect(stats.streamError).toBeNull()
  })

  it('返回新对象时写出改写后的帧，统计按改写后内容累计', async () => {
    const out: string[] = []
    const seen: string[] = []
    const stats = await pipeChannelStream(sseResponse([deltaFrame('原始A'), deltaFrame('原始B')]), {
      writeLine: (l) => out.push(l),
      transformEvent: (evt) => {
        const choices = evt['choices'] as Array<Record<string, unknown>>
        const delta = choices?.[0]?.['delta'] as Record<string, unknown>
        seen.push(String(delta?.['content']))
        return {
          ...evt,
          pluginTouched: true,
          choices: [{ index: 0, delta: { content: `改写-${String(delta?.['content'])}` } }],
        }
      },
    })
    expect(seen).toEqual(['原始A', '原始B'])
    expect(out.join('')).toContain('改写-原始A')
    expect(out.join('')).not.toContain('"content":"原始B"')
    expect(out.join('')).toContain('"pluginTouched":true')
    expect(stats.responseText).toBe('改写-原始A改写-原始B')
    expect(out.filter((l) => l.startsWith('data:'))).toHaveLength(2)
  })

  it('返回 null 丢弃该帧：不写出、不计帧数、不计内容', async () => {
    const out: string[] = []
    const stats = await pipeChannelStream(
      sseResponse([deltaFrame('保留'), deltaFrame('丢弃'), deltaFrame('也保留')]),
      {
        writeLine: (l) => out.push(l),
        transformEvent: (evt) => {
          const choices = evt['choices'] as Array<Record<string, unknown>>
          const delta = choices?.[0]?.['delta'] as Record<string, unknown>
          return delta?.['content'] === '丢弃' ? null : evt
        },
      },
    )
    const text = out.join('')
    expect(text).toContain('保留')
    expect(text).not.toContain('丢弃')
    expect(stats.responseText).toBe('保留也保留')
    expect(out.filter((l) => l.startsWith('data:'))).toHaveLength(2)
  })

  it('变换抛错时保留原始帧继续，不把流判成错误', async () => {
    const out: string[] = []
    const stats = await pipeChannelStream(sseResponse([deltaFrame('一'), deltaFrame('二')]), {
      writeLine: (l) => out.push(l),
      transformEvent: () => {
        throw new Error('plugin blew up')
      },
    })
    expect(out.join('')).toContain('"content":"一"')
    expect(out.join('')).toContain('"content":"二"')
    expect(stats.responseText).toBe('一二')
    expect(stats.streamError).toBeNull()
  })

  it('textMode（emitText）同样经过变换', async () => {
    const chunks: string[] = []
    const stats = await pipeChannelStream(sseResponse([deltaFrame('abc')]), {
      emitText: (t) => chunks.push(t),
      transformEvent: (evt) => {
        const choices = evt['choices'] as Array<Record<string, unknown>>
        const delta = choices?.[0]?.['delta'] as Record<string, unknown>
        return {
          ...evt,
          choices: [{ index: 0, delta: { content: `${String(delta?.['content'])}-x` } }],
        }
      },
    })
    expect(chunks).toEqual(['abc-x'])
    expect(stats.responseText).toBe('abc-x')
  })
})

describe('pipeChannelStream upstreamStop 采集（第 238 批）', () => {
  it('读取上游 finish_reason 原词并保留最后一帧', async () => {
    const finishFrame = `data: ${JSON.stringify({
      id: 'c2',
      choices: [{ index: 0, delta: {}, finish_reason: 'tool_calls' }],
    })}`
    const stats = await pipeChannelStream(sseResponse([deltaFrame('hi', 'c1'), finishFrame]), {
      writeLine: () => {},
    })
    expect(stats.sawFinish).toBe(true)
    expect(stats.upstreamStop).toBe('tool_calls')
  })

  it('读取上游 service_tier 档位并忽略 auto/default', async () => {
    const tierFrame = `data: ${JSON.stringify({
      id: 'c3',
      service_tier: 'priority',
      choices: [{ index: 0, delta: {}, finish_reason: null }],
    })}`
    const stats = await pipeChannelStream(sseResponse([deltaFrame('hi', 'c3'), tierFrame]), {
      writeLine: () => {},
    })
    expect(stats.tierServed).toBe('priority')

    const defaultFrame = `data: ${JSON.stringify({
      id: 'c4',
      service_tier: 'default',
      choices: [{ index: 0, delta: {}, finish_reason: null }],
    })}`
    const fallback = await pipeChannelStream(sseResponse([defaultFrame]), { writeLine: () => {} })
    expect(fallback.tierServed).toBeNull()
  })

  it('上游未给 finish_reason 时为 null', async () => {
    const stats = await pipeChannelStream(sseResponse([deltaFrame('only')]), {
      writeLine: () => {},
    })
    expect(stats.upstreamStop).toBeNull()
  })
})
