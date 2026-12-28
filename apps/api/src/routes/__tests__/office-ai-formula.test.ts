// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import Fastify, { type FastifyInstance } from 'fastify'

const { aiServiceFetchMock } = vi.hoisted(() => ({ aiServiceFetchMock: vi.fn() }))

vi.mock('../../plugins/require-permission.js', () => ({
  requireAuth: async (request: { userId?: string }) => {
    request.userId = 'test-user'
  },
}))

vi.mock('../../utils/ai-service-fetch.js', () => ({
  aiServiceFetch: aiServiceFetchMock,
  aiServiceFetchStream: vi.fn(),
  AiServiceTimeoutError: class AiServiceTimeoutError extends Error {},
}))

import { officeAiRoutes } from '../office-ai.js'

function llmResponse(content: string): {
  ok: boolean
  status: number
  json: () => Promise<{ content: string; model: string }>
} {
  return {
    ok: true,
    status: 200,
    json: async () => ({ content, model: 'test-model' }),
  }
}

describe('POST /api/office/formula 表格 AI 公式', () => {
  let app: FastifyInstance

  beforeAll(async () => {
    app = Fastify({ logger: false })
    await app.register(officeAiRoutes, { prefix: '/api/office' })
    await app.ready()
  })

  beforeEach(() => {
    aiServiceFetchMock.mockReset()
  })

  afterAll(async () => {
    await app.close()
  })

  function formula(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/formula',
      payload: payload as never,
    })
  }

  it('按表头与样本生成公式并回传说明', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '```json\n{"formula":"=IFERROR(ROUND((C2-B2)/B2,2),\\"\\")","explanation":"按收入和成本计算毛利率"}\n```',
      ),
    )
    const res = await formula({
      instruction: '根据收入和成本计算毛利率',
      sheetName: '销售表',
      cellRef: 'd2',
      rangeRef: 'D2:D10',
      headers: ['月份', '成本', '收入'],
      sampleRows: [['一月', '100', '200']],
    })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data.formula).toBe('=IFERROR(ROUND((C2-B2)/B2,2),"")')
    expect(payload.data.explanation).toBe('按收入和成本计算毛利率')
    expect(payload.data.cellRef).toBe('D2')
    expect(payload.data.rangeRef).toBe('D2:D10')
    expect(payload.data.model).toBe('test-model')

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      temperature: number
      metadata: { source: string }
    }
    expect(body.temperature).toBe(0)
    expect(body.metadata.source).toBe('office-formula')
    expect(body.messages[1]?.content).toContain('根据收入和成本计算毛利率')
    expect(body.messages[1]?.content).toContain('表头：月份 | 成本 | 收入')
    expect(body.messages[1]?.content).toContain('第 2 行：一月 | 100 | 200')
    expect(body.messages[1]?.content).toContain('将填充选区：D2:D10')
  })

  it('纯文本公式行也能归一（全角等号与代码围栏）', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('```\n＝SUM(B2:B9)\n```'))
    const res = await formula({ instruction: '合计销量', cellRef: 'B10' })

    expect(res.statusCode).toBe(200)
    expect(res.json().data.formula).toBe('=SUM(B2:B9)')
    expect(res.json().data.explanation).toBeTruthy()
  })

  it('模型返回非公式或危险函数时判失败，不把脏内容交给前端', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('抱歉，我无法完成这个请求'))
    const bad = await formula({ instruction: '算个合计', cellRef: 'B10' })
    expect(bad.statusCode).toBe(502)
    expect(bad.json().message).toContain('公式')

    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse('{"formula":"=WEBSERVICE(\\"https://example.com\\")","explanation":"抓取"}'),
    )
    const dangerous = await formula({ instruction: '抓取外部数据', cellRef: 'B2' })
    expect(dangerous.statusCode).toBe(502)
  })

  it('缺少要求、非法地址与超长要求均直接拒绝且不调用模型', async () => {
    const empty = await formula({ instruction: '   ', cellRef: 'B2' })
    expect(empty.statusCode).toBe(400)

    const badCell = await formula({ instruction: '算合计', cellRef: 'B2:C3' })
    expect(badCell.statusCode).toBe(400)

    const badRange = await formula({ instruction: '算合计', cellRef: 'B2', rangeRef: 'B2:C' })
    expect(badRange.statusCode).toBe(400)

    const tooLong = await formula({ instruction: '算合计'.repeat(200), cellRef: 'B2' })
    expect(tooLong.statusCode).toBe(413)
    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })

  it('样本最多带 8 行 20 列，避免把整张表送出', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('{"formula":"=A2","explanation":"引用"}'))
    const rows = Array.from({ length: 12 }, (_, r) =>
      Array.from({ length: 25 }, (_, c) => `R${r + 1}C${c + 1}`),
    )
    const res = await formula({ instruction: '引用同行首列', cellRef: 'B2', sampleRows: rows })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as {
      messages: Array<{ content: string }>
    }
    const prompt = body.messages[1]?.content ?? ''
    expect(prompt).toContain('第 9 行：R8C1')
    expect(prompt).not.toContain('第 10 行')
    expect(prompt).not.toContain('R1C21')
  })
})
