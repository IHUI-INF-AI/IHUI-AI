// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 模型计划与流式建连降级（POC 第十轮）
 * 纯决策单测：不连模型、不起 Fastify。
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  buildGenUiModelPlan,
  defaultGenUiModelPlan,
  openGenUiStream,
  splitModelChain,
} from '../gen-ui-model-plan'
import { probeGenUiStream } from '../gen-ui-stream-probe'
import { LAST_RESORT_MODEL_CHAIN } from '../../utils/retired-providers'

const ENV_KEY = 'GEN_UI_MODEL_CHAIN'
const originalEnv = process.env[ENV_KEY]

function streamFor(parts: string[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const part of parts) controller.enqueue(new TextEncoder().encode(part))
      controller.close()
    },
  })
}

afterEach(() => {
  if (originalEnv === undefined) delete process.env[ENV_KEY]
  else process.env[ENV_KEY] = originalEnv
})

describe('buildGenUiModelPlan', () => {
  it('显式模型排第一，后面按链补齐并去重', () => {
    expect(
      buildGenUiModelPlan({
        requested: 'mock/primary',
        chain: ['mock/primary', 'mock/backup', 'mock/third'],
      }),
    ).toEqual(['mock/primary', 'mock/backup', 'mock/third'])
  })

  it('退役 provider 一律跳过（显式与链中都不放行）', () => {
    expect(
      buildGenUiModelPlan({
        requested: 'stepfun/old',
        chain: ['stepfun/legacy', 'mock/backup'],
      }),
    ).toEqual(['mock/backup'])
  })

  it('最多 3 档，避免失败路径无限拖长', () => {
    expect(
      buildGenUiModelPlan({
        chain: ['mock/a', 'mock/b', 'mock/c', 'mock/d', 'mock/e'],
      }),
    ).toEqual(['mock/a', 'mock/b', 'mock/c'])
  })

  it('空串/纯空白不算候选', () => {
    expect(buildGenUiModelPlan({ requested: '  ', chain: ['', '  ', 'mock/a'] })).toEqual([
      'mock/a',
    ])
  })
})

describe('splitModelChain', () => {
  it('逗号分隔、去空白、丢空项', () => {
    expect(splitModelChain(' mock/a , ,mock/b,  ')).toEqual(['mock/a', 'mock/b'])
  })

  it('空值返回空数组', () => {
    expect(splitModelChain(undefined)).toEqual([])
    expect(splitModelChain('')).toEqual([])
  })
})

describe('defaultGenUiModelPlan', () => {
  it('配置链优先，末位兜底链垫底且去重', () => {
    process.env[ENV_KEY] = 'mock/first,mock/second'
    expect(defaultGenUiModelPlan()).toEqual(['mock/first', 'mock/second', 'agnes/agnes-3.0-flash'])
  })

  it('显式模型插到配置链最前', () => {
    process.env[ENV_KEY] = 'mock/first'
    expect(defaultGenUiModelPlan('mock/explicit')).toEqual([
      'mock/explicit',
      'mock/first',
      'agnes/agnes-3.0-flash',
    ])
  })

  it('末位兜底三档：两条实测 200 的 agnes 腿在前，pollinations 垫最后', () => {
    // 2026-12-11:pollinations 于 2026-11-27 被移除的理由是「返回 422 MODEL_NOT_CONFIGURED」,
    // 事后查明那是本仓 relay 两处缺陷(baseUrl 硬补 /v1 + upstreamModel 漏传),两处已修并各带
    // 单测,relay 实测普通对话 200、带 tools 返回 tool_calls。故作为第三档接回,
    // 额度为每 IP 每 45 秒 1 次 ⇒ 只能垫底,不得前移。
    expect(LAST_RESORT_MODEL_CHAIN).toEqual([
      'agnes/agnes-3.0-flash',
      'agnes/agnes-2.5-flash',
      'pollinations/openai-fast',
    ])
  })
})

describe('openGenUiStream', () => {
  it('第一档 503、第二档 200 → 选第二档，并留下失败记录', async () => {
    const fetchStream = vi
      .fn()
      .mockResolvedValueOnce(new Response('busy', { status: 503 }))
      .mockResolvedValueOnce(new Response('data: ok\n\n', { status: 200 }))

    const result = await openGenUiStream(
      ['mock/a', 'mock/b'],
      fetchStream,
      new AbortController().signal,
    )

    expect(result.model).toBe('mock/b')
    expect(result.response?.status).toBe(200)
    expect(result.attempts).toEqual([
      expect.objectContaining({ model: 'mock/a', ok: false, status: 503, error: 'busy' }),
    ])
  })

  it('第一档抛网络错、第二档 200 → 继续换档', async () => {
    const fetchStream = vi
      .fn()
      .mockRejectedValueOnce(new Error('ECONNREFUSED'))
      .mockResolvedValueOnce(new Response('data: ok\n\n', { status: 200 }))

    const result = await openGenUiStream(
      ['mock/a', 'mock/b'],
      fetchStream,
      new AbortController().signal,
    )

    expect(result.model).toBe('mock/b')
    expect(result.attempts[0]).toMatchObject({ model: 'mock/a', error: 'ECONNREFUSED' })
  })

  it('主档 429、备用 2.5 200 → 降级成功且留下 429 记录', async () => {
    const fetchStream = vi.fn().mockImplementation(async (model: string) => {
      if (model === 'agnes/agnes-3.0-flash') {
        return new Response('rate limited', { status: 429 })
      }
      return new Response(streamFor(['data: ok\n\n']), { status: 200 })
    })

    const result = await openGenUiStream(
      ['agnes/agnes-3.0-flash', 'agnes/agnes-2.5-flash'],
      fetchStream,
      new AbortController().signal,
    )

    expect(result.model).toBe('agnes/agnes-2.5-flash')
    expect(result.response?.status).toBe(200)
    expect(result.attempts[0]).toMatchObject({
      model: 'agnes/agnes-3.0-flash',
      ok: false,
      status: 429,
    })
  })

  it('全部失败 → 返回最后原因与每档记录', async () => {
    const fetchStream = vi
      .fn()
      .mockResolvedValueOnce(new Response('nope', { status: 429 }))
      .mockRejectedValueOnce(new Error('boom'))

    const result = await openGenUiStream(
      ['mock/a', 'mock/b'],
      fetchStream,
      new AbortController().signal,
    )

    expect(result.response).toBeUndefined()
    expect(result.model).toBe('')
    expect(result.error).toBe('boom')
    expect(result.attempts).toHaveLength(2)
  })

  it('200 但没有 body 也算失败，继续下一档', async () => {
    const fetchStream = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 200 }))
      .mockResolvedValueOnce(new Response('data: ok\n\n', { status: 200 }))

    const result = await openGenUiStream(
      ['mock/a', 'mock/b'],
      fetchStream,
      new AbortController().signal,
    )

    expect(result.model).toBe('mock/b')
    expect(result.attempts[0]).toMatchObject({ model: 'mock/a', status: 200 })
  })

  it('调用前已取消 → 一档都不试', async () => {
    const controller = new AbortController()
    controller.abort()
    const fetchStream = vi.fn()

    const result = await openGenUiStream(['mock/a'], fetchStream, controller.signal)

    expect(fetchStream).not.toHaveBeenCalled()
    expect(result.error).toBe('客户端已取消')
  })

  it('200 但首帧是 error（ai-service 的真实失败形态）→ 换下一档', async () => {
    const errorSse = `event: error\ndata: ${JSON.stringify({ type: 'error', message: '模型不存在' })}\n\n`
    const okSse = `event: chunk\ndata: ${JSON.stringify({ content: 'ok' })}\n\nevent: done\ndata: {}\n\n`

    const fetchStream = vi
      .fn()
      .mockResolvedValueOnce(new Response(streamFor([errorSse]), { status: 200 }))
      .mockResolvedValueOnce(new Response(streamFor([okSse]), { status: 200 }))

    const result = await openGenUiStream(
      ['mock/a', 'mock/b'],
      fetchStream,
      new AbortController().signal,
      (response) => probeGenUiStream(response.body!, { timeoutMs: 50 }),
    )

    expect(result.model).toBe('mock/b')
    expect(result.attempts[0]).toMatchObject({ model: 'mock/a', ok: false, status: 200 })
    expect(result.attempts[0]!.error).toContain('模型不存在')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
