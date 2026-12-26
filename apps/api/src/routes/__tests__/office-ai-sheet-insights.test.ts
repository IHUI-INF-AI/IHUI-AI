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

describe('POST /api/office/sheet-insights 表格 AI 分析', () => {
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

  function insights(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/sheet-insights',
      payload: payload as never,
    })
  }

  it('按表头与样本返回结构化分析结论和建议', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '```json\n{"title":"销售趋势分析","overview":"销量与利润整体上升，但三月有所回落。","findings":["- 二月销量最高（200）","三月销量回落到 150"],"suggestions":["复盘三月下滑原因","关注利润与销量的联动"]}\n```',
      ),
    )
    const res = await insights({
      sheetName: '销售表',
      question: '重点看销量变化',
      headers: ['月份', '销量', '利润'],
      sampleRows: [
        ['一月', '100', '30'],
        ['二月', '200', '50'],
      ],
    })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data.analysis).toEqual({
      title: '销售趋势分析',
      overview: '销量与利润整体上升，但三月有所回落。',
      findings: ['二月销量最高（200）', '三月销量回落到 150'],
      suggestions: ['复盘三月下滑原因', '关注利润与销量的联动'],
    })
    expect(payload.data.model).toBe('test-model')

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      temperature: number
      metadata: { source: string }
    }
    expect(body.temperature).toBe(0.2)
    expect(body.metadata.source).toBe('office-sheet-insights')
    expect(body.messages[1]?.content).toContain('工作表：销售表')
    expect(body.messages[1]?.content).toContain('补充问题：重点看销量变化')
    expect(body.messages[1]?.content).toContain('表头：月份 | 销量 | 利润')
    expect(body.messages[1]?.content).toContain('第 2 行：一月 | 100 | 30')
  })

  it('兼容 summary/insights/recommendations 字段并限制条目数量与文字长度', async () => {
    const findings = Array.from({ length: 10 }, (_, i) => `发现 ${i + 1} ${'长'.repeat(200)}`)
    const suggestions = Array.from({ length: 8 }, (_, i) => `${i + 1}. 建议 ${i + 1}`)
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        JSON.stringify({
          title: '总览',
          summary: '整体结论',
          insights: findings,
          recommendations: suggestions,
        }),
      ),
    )
    const res = await insights({
      sheetName: '销售表',
      headers: ['月份'],
      sampleRows: [['一月']],
    })

    expect(res.statusCode).toBe(200)
    const analysis = res.json().data.analysis as {
      title: string
      overview: string
      findings: string[]
      suggestions: string[]
    }
    expect(analysis.overview).toBe('整体结论')
    expect(analysis.findings).toHaveLength(6)
    expect(analysis.findings[0]!.length).toBeLessThanOrEqual(160)
    expect(analysis.suggestions).toEqual(['建议 1', '建议 2', '建议 3', '建议 4'])
  })

  it('兼容模型输出的分段 Markdown 分析，并过滤末尾寒暄', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '### 整体表现\n7–9 月销量持续稳步增长，整体呈向好趋势。\n\n### 关键发现\n- 7 月至 9 月销量依次为 100、120、150\n- 环比持续提升，增长动能增强\n\n### 可执行建议\n1. 复盘 9 月增长原因并复制有效做法\n2. 提前备货匹配上涨需求\n\n需要我帮你做成简短汇报版吗？',
      ),
    )
    const res = await insights({
      sheetName: '销售表',
      headers: ['月份', '销量'],
      sampleRows: [
        ['7月', '100'],
        ['8月', '120'],
        ['9月', '150'],
      ],
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.analysis).toEqual({
      title: '',
      overview: '7–9 月销量持续稳步增长，整体呈向好趋势。',
      findings: ['7 月至 9 月销量依次为 100、120、150', '环比持续提升，增长动能增强'],
      suggestions: ['复盘 9 月增长原因并复制有效做法', '提前备货匹配上涨需求'],
    })
  })

  it('兼容带表名前缀或括号说明的 Markdown 分节标题', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        [
          '## 销售表整体表现',
          '7–9 月销量与利润同步增长。',
          '## 关键发现（重点看销量）',
          '1. 销量由 100 增至 150',
          '2. 利润由 30 增至 60',
          '## 可执行建议',
          '1. 复盘 9 月增长原因',
        ].join('\n'),
      ),
    )
    const res = await insights({
      sheetName: '销售表',
      headers: ['月份', '销量', '利润'],
      sampleRows: [
        ['7月', '100', '30'],
        ['8月', '120', '50'],
        ['9月', '150', '60'],
      ],
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.analysis).toEqual({
      title: '',
      overview: '7–9 月销量与利润同步增长。',
      findings: ['销量由 100 增至 150', '利润由 30 增至 60'],
      suggestions: ['复盘 9 月增长原因'],
    })
  })

  it('整体结论夹带 Markdown 表格时只保留文字结论', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        JSON.stringify({
          title: '销售表',
          overview:
            '7–9 月销量与利润同步增长。\n| 月份 | 销量 | 利润 |\n| --- | --- | --- |\n| 7月 | 100 | 30 |\n| 8月 | 120 | 50 |\n| 9月 | 150 | 60 |\n整体趋势向好。',
          findings: ['销量逐月提升'],
          suggestions: ['复盘增长原因'],
        }),
      ),
    )
    const res = await insights({
      sheetName: '销售表',
      headers: ['月份', '销量', '利润'],
      sampleRows: [
        ['7月', '100', '30'],
        ['8月', '120', '50'],
        ['9月', '150', '60'],
      ],
    })
    expect(res.statusCode).toBe(200)
    const analysis = res.json().data.analysis as { overview: string }
    expect(analysis.overview).toBe('7–9 月销量与利润同步增长。 整体趋势向好。')
    expect(analysis.overview).not.toContain('|')
  })

  it('兼容模型把关键发现与可执行建议写在整体结论同一段的输出', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        JSON.stringify({
          overview:
            '7月至9月销量与利润同步上升。关键发现：8月销量环比增长20%，利润增长67%。9月销量环比增长25%，利润仅增长20%。可执行建议：重点复盘9月利润弹性回落原因。延续8月有效做法。',
          findings: [],
          suggestions: [],
        }),
      ),
    )
    const res = await insights({
      sheetName: '销售表',
      headers: ['月份', '销量', '利润'],
      sampleRows: [
        ['7月', '100', '30'],
        ['8月', '120', '50'],
        ['9月', '150', '60'],
      ],
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.analysis).toEqual({
      title: '',
      overview: '7月至9月销量与利润同步上升。',
      findings: ['8月销量环比增长20%，利润增长67%。', '9月销量环比增长25%，利润仅增长20%。'],
      suggestions: ['重点复盘9月利润弹性回落原因。', '延续8月有效做法。'],
    })
  })

  it('模型返回无效分析时判失败，不把脏内容交给前端', async () => {
    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('抱歉，我无法分析'))
      .mockResolvedValueOnce(llmResponse('抱歉，我无法分析'))
    const bad = await insights({
      sheetName: '销售表',
      headers: ['月份'],
      sampleRows: [['一月']],
    })
    expect(bad.statusCode).toBe(502)
    expect(bad.json().message).toContain('表格分析')

    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('{"overview":"","findings":[]}'))
      .mockResolvedValueOnce(llmResponse('{"overview":"","findings":[]}'))
    const empty = await insights({
      sheetName: '销售表',
      headers: ['月份'],
      sampleRows: [['一月']],
    })
    expect(empty.statusCode).toBe(502)
  })

  it('无数据、超长问题直接拒绝且不调用模型', async () => {
    const noRows = await insights({ sheetName: '空表', headers: ['月份'], sampleRows: [] })
    expect(noRows.statusCode).toBe(400)

    const blankRows = await insights({
      sheetName: '空表',
      headers: ['月份'],
      sampleRows: [['', ' ']],
    })
    expect(blankRows.statusCode).toBe(400)

    const tooLongQuestion = await insights({
      sheetName: '销售表',
      headers: ['月份'],
      sampleRows: [['一月']],
      question: '分析'.repeat(200),
    })
    expect(tooLongQuestion.statusCode).toBe(413)

    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })

  it('样本最多带 30 行 15 列，避免把整张工作表送出', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse('{"title":"测试","overview":"整体平稳","findings":["无异常"],"suggestions":[]}'),
    )
    const headers = Array.from({ length: 20 }, (_, i) => `列${i + 1}`)
    const sampleRows = Array.from({ length: 40 }, (_, r) =>
      Array.from({ length: 20 }, (_, c) => `R${r + 1}C${c + 1}`),
    )
    const res = await insights({ sheetName: '大表', headers, sampleRows })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as {
      messages: Array<{ content: string }>
    }
    const prompt = body.messages[1]?.content ?? ''
    expect(prompt).toContain('列15')
    expect(prompt).not.toContain('列16')
    expect(prompt).toContain('第 31 行：R30C1')
    expect(prompt).not.toContain('第 32 行')
    expect(prompt).not.toContain('R1C16')
  })
})
