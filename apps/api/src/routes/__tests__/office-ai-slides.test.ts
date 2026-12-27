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

describe('POST /api/office/slides 演示大纲', () => {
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

  function slides(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/slides',
      payload: payload as never,
    })
  }

  it('按主题和页数生成结构化演示大纲', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '```json\n{"slides":[{"title":"新品发布","points":["封面副标题：新品名称","发布时间与地点"]},{"title":"核心卖点","points":["卖点一","卖点二","卖点三"]}]}\n```',
      ),
    )
    const res = await slides({ topic: '季度新品发布演示', slideCount: 5 })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data.slideCount).toBe(2)
    expect(payload.data.slides).toEqual([
      { title: '新品发布', points: ['封面副标题：新品名称', '发布时间与地点'] },
      { title: '核心卖点', points: ['卖点一', '卖点二', '卖点三'] },
    ])
    expect(payload.data.model).toBe('test-model')

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      temperature: number
      max_tokens: number
      metadata: { source: string }
    }
    expect(body.metadata.source).toBe('office-slides')
    expect(body.temperature).toBeGreaterThan(0)
    expect(body.max_tokens).toBeGreaterThanOrEqual(2000)
    expect(body.messages[0]?.content).toContain('幻灯片大纲助手')
    expect(body.messages[1]?.content).toContain('页数：5 页')
    expect(body.messages[1]?.content).toContain('季度新品发布演示')
  })

  it('兼容纯文本围栏、数组与 body 多行要点，并限制标题/要点数量与长度', async () => {
    const manyPoints = Array.from({ length: 12 }, (_, index) => `- 第${index + 1}条要点`)
    const huge = JSON.stringify(
      Array.from({ length: 20 }, (_, index) => ({
        title: `${index + 1}`.padEnd(100, '长'),
        body: manyPoints.join('\n'),
      })),
    )
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse(`\`\`\`\n${huge}\n\`\`\``))
    const res = await slides({ topic: '超长输出测试' })

    expect(res.statusCode).toBe(200)
    const data = res.json().data as {
      slides: Array<{ title: string; points: string[] }>
      slideCount: number
    }
    expect(data.slideCount).toBe(12)
    expect(data.slides).toHaveLength(12)
    expect(data.slides[0]?.title.length).toBe(80)
    expect(data.slides[0]?.points).toHaveLength(8)
    expect(data.slides[0]?.points[0]).toBe('第1条要点')
    expect(data.slides[0]?.points[0]!.length).toBeLessThanOrEqual(160)
  })

  it('兼容模型输出的纯文本分页大纲，并在安全拒答时自动重试一次', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '第1页：三季度经营回顾\n- 销量同比增长 20%\n- 重点市场仍有提升空间\n\n第2页：下一步行动\n- 深耕重点市场\n- 跟踪销量变化\n\n需要我帮你调整吗？',
      ),
    )
    const markdown = await slides({ topic: '三季度经营回顾', slideCount: 3 })
    expect(markdown.statusCode).toBe(200)
    expect(markdown.json().data.slides).toEqual([
      { title: '三季度经营回顾', points: ['销量同比增长 20%', '重点市场仍有提升空间'] },
      { title: '下一步行动', points: ['深耕重点市场', '跟踪销量变化'] },
    ])

    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '该内容涉嫌违反[豆包使用规范](https://www.doubao.com/legal/community_guidelines)，请反馈。',
      ),
    )
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('第1页：封面\n- 主题概述\n- 核心目标'))
    const retried = await slides({ topic: '年度复盘', slideCount: 3 })
    expect(retried.statusCode).toBe(200)
    expect(retried.json().data.slides).toEqual([
      { title: '封面', points: ['主题概述', '核心目标'] },
    ])
    expect(aiServiceFetchMock).toHaveBeenCalledTimes(3)
  })

  it('模型返回非大纲内容时判失败，不把脏内容交给前端', async () => {
    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('抱歉，我无法完成这个请求'))
      .mockResolvedValueOnce(llmResponse('抱歉，我无法完成这个请求'))
    const bad = await slides({ topic: '做一个演示' })
    expect(bad.statusCode).toBe(502)
    expect(bad.json().message).toContain('演示大纲')

    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('{"slides":[{"title":"","points":["要点"]}]}'))
      .mockResolvedValueOnce(llmResponse('{"slides":[{"title":"","points":["要点"]}]}'))
    const emptyTitle = await slides({ topic: '做一个演示' })
    expect(emptyTitle.statusCode).toBe(502)
  })

  it('缺少主题、超长主题与非法页数均直接拒绝且不调用模型', async () => {
    const empty = await slides({ topic: '   ' })
    expect(empty.statusCode).toBe(400)

    const tooLong = await slides({ topic: '演示'.repeat(1200) })
    expect(tooLong.statusCode).toBe(413)

    const badCount = await slides({ topic: '产品培训', slideCount: 2 })
    expect(badCount.statusCode).toBe(400)

    const floatCount = await slides({ topic: '产品培训', slideCount: 4.5 })
    expect(floatCount.statusCode).toBe(400)

    const hugeCount = await slides({ topic: '产品培训', slideCount: 13 })
    expect(hugeCount.statusCode).toBe(400)

    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })
})
