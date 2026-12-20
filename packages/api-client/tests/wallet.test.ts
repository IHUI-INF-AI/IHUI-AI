// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi, afterEach } from 'vitest'

import { setTransport, type Transport } from '../src/transport.js'
import { getDailyCreditsUsage, zhihuiValueDetailLabel } from '../src/endpoints/wallet.js'
import { getTokenFlows } from '../src/endpoints/token.js'

describe('getDailyCreditsUsage(GET /api/zhihui-value/usage/daily)', () => {
  afterEach(() => {
    setTransport(undefined as unknown as Transport)
  })

  function okTransport(payload: unknown) {
    const body = { code: 0, message: 'ok', data: payload }
    return vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      // BUG-13:fetchApi 对 2xx 走 response.text(),mock 的 text 必须与 json 同源。
      text: async () => JSON.stringify(body),
      json: async () => body,
    })) as unknown as Transport
  }

  it('days 传入时拼进 query string 并回传聚合桶', async () => {
    const transport = okTransport({
      days: 4,
      startDate: '2026-08-30',
      endDate: '2026-09-02',
      timezone: 'UTC',
      buckets: [
        { date: '2026-08-30', count: 0, points: 0, sessions: 0 },
        { date: '2026-08-31', count: 2, points: 30, sessions: 3 },
      ],
    })
    setTransport(transport)

    const res = await getDailyCreditsUsage({ days: 4 })
    expect(res.success).toBe(true)
    expect(res.data?.timezone).toBe('UTC')
    expect(res.data?.buckets[1]?.count).toBe(2)
    expect(res.data?.buckets[1]?.sessions).toBe(3)
    const url = (transport.mock.calls[0] as [string, unknown] | undefined)?.[0]
    expect(url).toBe('/api/zhihui-value/usage/daily?days=4')
  })

  it('不传 days 时不带 query string(服务端默认 90)', async () => {
    const transport = okTransport({
      days: 90,
      startDate: '',
      endDate: '',
      timezone: 'UTC',
      buckets: [],
    })
    setTransport(transport)

    const res = await getDailyCreditsUsage()
    expect(res.success).toBe(true)
    const url = (transport.mock.calls[0] as [string, unknown] | undefined)?.[0]
    expect(url).toBe('/api/zhihui-value/usage/daily')
  })
})

describe('zhihuiValueDetailLabel 与流水标题业务中文', () => {
  afterEach(() => {
    setTransport(undefined as unknown as Transport)
  })

  it('技术描述映射为中文，纯中文备注原样保留', () => {
    expect(
      zhihuiValueDetailLabel('ai_media', '媒体生成扣分(image, model=gpt-image-2.5, units=1)'),
    ).toBe('AI 媒体生成用量结算')
    expect(zhihuiValueDetailLabel('workspace_agent', 'workspace agent fe1f04 iteration 1')).toBe(
      '编程助手用量结算',
    )
    expect(zhihuiValueDetailLabel('admin_adjust', '活动补发')).toBe('活动补发')
    expect(zhihuiValueDetailLabel('ai_chat', '2026-12-21')).toBe('AI 对话用量结算')
    expect(zhihuiValueDetailLabel('unknown_source', 'LLM chat x')).toBe('智汇值变动')
  })

  it('getTokenFlows 记录标题使用业务来源中文，不暴露内部技术描述', async () => {
    const body = {
      code: 0,
      message: 'ok',
      data: {
        list: [
          {
            id: 'f1',
            amountCents: -44,
            description: '媒体生成扣分(image, model=gpt-image-2.5, units=1)',
            createdAt: '2026-12-14T10:28:00.000Z',
            source: 'ai_media',
          },
        ],
        total: 1,
      },
    }
    const transport = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: { get: () => null },
      text: async () => JSON.stringify(body),
      json: async () => body,
    })) as unknown as Transport
    setTransport(transport)
    const res = await getTokenFlows()
    expect(res.success).toBe(true)
    expect(res.data?.list[0]?.agentName).toBe('AI 媒体生成')
    expect(res.data?.list[0]?.amount).toBe(-44)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
