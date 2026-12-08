// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 生成流消费器测试：不 mock fetch，直接喂假 ReadableStream。
 * 覆盖：delta 聚合、done 元信息、error 拒绝、无 done 的截断流、跨块拆帧。
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { consumeGenUiSse, createRemoteStreamingCompletion } from '../generate-client'

function streamOf(parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part))
      controller.close()
    },
  })
}

const deltaFrame = (content: string) => `data: ${JSON.stringify({ type: 'delta', content })}\n\n`
const doneFrame = (model?: string, stub?: boolean) =>
  `data: ${JSON.stringify({ type: 'done', model, stub })}\n\n`
const startFrame = (model: string, attempts: unknown[] = []) =>
  `data: ${JSON.stringify({ type: 'start', model, attempts })}\n\n`

describe('consumeGenUiSse', () => {
  it('聚合 delta 并返回 done 元信息', async () => {
    const received: string[] = []
    const result = await consumeGenUiSse(
      streamOf([
        deltaFrame('{"version":'),
        deltaFrame('"1.0"}'),
        `data: ${JSON.stringify({ type: 'done', model: 'agnes-3.0-flash', stub: false })}\n\n`,
      ]),
      (delta) => received.push(delta),
    )

    expect(result.text).toBe('{"version":"1.0"}')
    expect(result.model).toBe('agnes-3.0-flash')
    expect(result.stub).toBe(false)
    expect(received).toEqual(['{"version":', '"1.0"}'])
  })

  it('error 帧 → 抛出该消息', async () => {
    await expect(
      consumeGenUiSse(
        streamOf([
          deltaFrame('半'),
          `data: ${JSON.stringify({ type: 'error', message: '上游超时' })}\n\n`,
        ]),
      ),
    ).rejects.toThrow('上游超时')
  })

  it('没有 done 帧就结束：保留已收正文，交给合同层校验/修复', async () => {
    const result = await consumeGenUiSse(streamOf([deltaFrame('半截')]))
    expect(result.text).toBe('半截')
  })

  it('跨块切断帧也能拼回来（含 \\r\\n 归一）', async () => {
    const full =
      deltaFrame('0123456789') + `data: ${JSON.stringify({ type: 'done', model: 'm' })}\n\n`
    const crlf = full.replaceAll('\n', '\r\n')
    const parts = [crlf.slice(0, 9), crlf.slice(9, 40), crlf.slice(40)]

    const result = await consumeGenUiSse(streamOf(parts))

    expect(result.text).toBe('0123456789')
    expect(result.model).toBe('m')
  })

  it('连接在 done 帧后异常断开：先从残余 buffer 认领 done，不把成功当失败', async () => {
    let sent = false
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (!sent) {
          sent = true
          controller.enqueue(
            new TextEncoder().encode(
              deltaFrame('{"version":"1.0"}') +
                `data: ${JSON.stringify({ type: 'done', model: 'm' })}\n`,
            ),
          )
          return
        }
        controller.error(new Error('terminated'))
      },
    })

    const result = await consumeGenUiSse(stream)

    expect(result.text).toBe('{"version":"1.0"}')
    expect(result.model).toBe('m')
  })

  it('连接异常断开且已有正文 → 保留正文，交给合同层修复', async () => {
    let sent = false
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (!sent) {
          sent = true
          controller.enqueue(new TextEncoder().encode(deltaFrame('半截')))
          return
        }
        controller.error(new Error('terminated'))
      },
    })

    const result = await consumeGenUiSse(stream)
    expect(result.text).toBe('半截')
  })

  it('连接异常断开且零正文 → 明确报中断，不静默成功', async () => {
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        controller.error(new Error('terminated'))
      },
    })

    await expect(consumeGenUiSse(stream)).rejects.toThrow('生成流中断：terminated')
  })

  it('未知帧与坏 JSON 被忽略，不影响后续 delta', async () => {
    const result = await consumeGenUiSse(
      streamOf([
        'data: {"type":"usage","total":1}\n\n',
        'data: {broken}\n\n',
        deltaFrame('ok'),
        doneFrame(),
      ]),
    )

    expect(result.text).toBe('ok')
  })

  it('start 帧带模型与降级记录；done 缺模型时沿用 start 的模型', async () => {
    const starts: { model?: string; attempts?: unknown[] }[] = []
    const result = await consumeGenUiSse(
      streamOf([
        startFrame('mock/backup', [{ model: 'mock/primary', ok: false, status: 503 }]),
        deltaFrame('ok'),
        doneFrame(),
      ]),
      undefined,
      (start) => starts.push(start),
    )

    expect(starts).toEqual([
      { model: 'mock/backup', attempts: [{ model: 'mock/primary', ok: false, status: 503 }] },
    ])
    expect(result.model).toBe('mock/backup')
  })
})

describe('createRemoteStreamingCompletion', () => {
  const originalFetch = globalThis.fetch

  afterEach(() => {
    globalThis.fetch = originalFetch
    vi.restoreAllMocks()
  })

  function mockFetch(responses: (() => Response)[]): ReturnType<typeof vi.fn> {
    let index = 0
    const mock = vi.fn(async () => {
      const factory = responses[Math.min(index, responses.length - 1)]
      index += 1
      return factory!()
    })
    vi.stubGlobal('fetch', mock)
    return mock
  }

  it('零字截断 → 自动整请求重试一次，并成功返回', async () => {
    const mock = mockFetch([
      () => new Response(streamOf([]), { status: 200 }),
      () =>
        new Response(streamOf([deltaFrame('重试成功'), doneFrame('mock/backup')]), { status: 200 }),
    ])
    const received: string[] = []
    const completion = createRemoteStreamingCompletion((delta) => received.push(delta))

    const result = await completion('prompt')

    expect(mock).toHaveBeenCalledTimes(2)
    expect(received).toEqual(['重试成功'])
    expect(result.model).toBe('mock/backup')
  })

  it('已经收到正文但没收到 done → 不整请求重试，保留正文交给合同层', async () => {
    const mock = mockFetch([() => new Response(streamOf([deltaFrame('半截')]), { status: 200 })])
    const completion = createRemoteStreamingCompletion(() => undefined)

    const result = await completion('prompt')
    expect(result.text).toBe('半截')
    expect(mock).toHaveBeenCalledTimes(1)
  })

  it('error 帧 → 不重试，直接抛出上游原因', async () => {
    const mock = mockFetch([
      () =>
        new Response(
          streamOf([
            deltaFrame('半'),
            `data: ${JSON.stringify({ type: 'error', message: '上游超时' })}\n\n`,
          ]),
          { status: 200 },
        ),
    ])
    const completion = createRemoteStreamingCompletion(() => undefined)

    await expect(completion('prompt')).rejects.toThrow('上游超时')
    expect(mock).toHaveBeenCalledTimes(1)
  })

  it('HTTP 错误（全部模型失败）→ 不重试', async () => {
    const mock = mockFetch([() => new Response('{"message":"已尝试 3 个模型"}', { status: 502 })])
    const completion = createRemoteStreamingCompletion(() => undefined)

    await expect(completion('prompt')).rejects.toThrow('HTTP 502')
    expect(mock).toHaveBeenCalledTimes(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
