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

describe('POST /api/office/slide-rewrite 演示文稿单页 AI 改写', () => {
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

  function rewrite(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/slide-rewrite',
      payload: payload as never,
    })
  }

  it('按标题、要点、风格与补充要求返回改写后的标题和要点', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '```json\n{"title":"三季度经营：增长与机会并存","points":["销量同比增长 20%","重点市场仍有提升空间"]}\n```',
      ),
    )
    const res = await rewrite({
      slideNumber: 3,
      title: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      tone: 'formal',
      instruction: '更正式一些，突出增长',
    })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data).toMatchObject({
      title: '三季度经营：增长与机会并存',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      model: 'test-model',
    })

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      model: string
      temperature: number
      metadata: { source: string }
    }
    expect(body.model).toBe('workbuddy/deepseek-v4-flash')
    expect(body.temperature).toBe(0.4)
    expect(body.metadata.source).toBe('office-slide-rewrite')
    expect(body.messages[0]?.content).toContain('正式专业')
    expect(body.messages[0]?.content).toContain('保留原意')
    expect(body.messages[0]?.content).toContain('不要编造原文未提供的年份')
    expect(body.messages[1]?.content).toContain('第 3 页')
    expect(body.messages[1]?.content).toContain('不要添加原标题与原要点中没有的年份')
    expect(body.messages[1]?.content).toContain('原标题：三季度经营回顾')
    expect(body.messages[1]?.content).toContain('- 销量同比增长 20%')
    expect(body.messages[1]?.content).toContain('补充要求：更正式一些，突出增长')
  })

  it('兼容 bullets 字段，清理标题空白并限制要点数量与长度', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        JSON.stringify({
          title: '  产品发布\n\n  核心亮点  ',
          bullets: [
            '- 要点一',
            '• 要点二',
            '要点三',
            '要点四',
            '要点五',
            '要点六',
            '要点七',
            '要点八',
          ],
        }),
      ),
    )
    const res = await rewrite({
      slideNumber: 1,
      title: '产品发布',
      points: ['核心卖点'],
    })

    expect(res.statusCode).toBe(200)
    const data = res.json().data as { title: string; points: string[] }
    expect(data.title).toBe('产品发布 核心亮点')
    expect(data.points).toEqual(['要点一', '要点二', '要点三', '要点四', '要点五', '要点六'])
  })

  it('原页没有要点时允许模型返回空要点，只保留标题', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('{"title":"精炼后的标题","points":[]}'))
    const res = await rewrite({ slideNumber: 2, title: '原始标题', points: [] })

    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({ title: '精炼后的标题', points: [] })
  })

  it('兼容模型输出的 Markdown 改写结果，只取第一个版本并忽略后续备选', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '# 幻灯片第1页\n**标题：三季度经营情况回顾**\n**要点：**\n- 销量同比提升 20%\n- 重点市场存在进一步增长潜力\n\n如果你想要优化版本，我给你两个可选：\n版本一（偏正式汇报）\n标题：另一个版本\n- 不应采用\n',
      ),
    )
    const res = await rewrite({
      slideNumber: 1,
      title: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      tone: 'formal',
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      title: '三季度经营情况回顾',
      points: ['销量同比提升 20%', '重点市场存在进一步增长潜力'],
    })
  })

  it('模型返回无效结果时统一报 502，不把脏内容交给前端', async () => {
    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('这不是 JSON'))
      .mockResolvedValueOnce(llmResponse('这不是 JSON'))
    const notJson = await rewrite({ slideNumber: 1, title: '第一页标题', points: ['要点'] })
    expect(notJson.statusCode).toBe(502)
    expect(notJson.json().message).toContain('改写')

    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('{"title":"   ","points":["要点"]}'))
      .mockResolvedValueOnce(llmResponse('{"title":"   ","points":["要点"]}'))
    const emptyTitle = await rewrite({ slideNumber: 1, title: '第一页标题', points: ['要点'] })
    expect(emptyTitle.statusCode).toBe(502)
  })

  it('无标题无要点、补充要求超长直接拒绝且不调用模型', async () => {
    const noContent = await rewrite({ slideNumber: 1, title: '  ', points: [''] })
    expect(noContent.statusCode).toBe(400)
    expect(noContent.json().message).toContain('还没有可改写的内容')

    const tooLong = await rewrite({
      slideNumber: 1,
      title: '标题',
      instruction: '要'.repeat(201),
    })
    expect(tooLong.statusCode).toBe(413)
    expect(tooLong.json().message).toContain('200 字以内')

    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })

  it('标题与要点做长度和条数截断，避免超长提示词', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('{"title":"改写结果","points":[]}'))
    const res = await rewrite({
      slideNumber: 2,
      title: '标'.repeat(200),
      points: Array.from({ length: 20 }, (_, index) => `${index + 1}${'要'.repeat(400)}`),
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as {
      messages: Array<{ content: string }>
    }
    expect(body.messages[0]?.content).toContain('凝练简洁')
    const prompt = body.messages[1]?.content ?? ''
    expect(prompt).toContain(`原标题：${'标'.repeat(120)}`)
    expect(prompt).not.toContain('标'.repeat(121))
    expect(prompt).toContain('- 1' + '要'.repeat(199))
    expect(prompt).not.toContain('- 9')
    expect(prompt).toContain('补充要求：保留原意')
  })

  it('首选模型拒答或异常时自动切换备用模型', async () => {
    aiServiceFetchMock
      .mockResolvedValueOnce(
        llmResponse(
          '该内容涉嫌违反[豆包使用规范](https://www.doubao.com/legal/community_guidelines)，请反馈。',
        ),
      )
      .mockResolvedValueOnce(llmResponse('标题：备用模型改写结果\n- 要点一'))
    const res = await rewrite({ slideNumber: 1, title: '原标题', points: ['要点'] })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({ title: '备用模型改写结果', points: ['要点一'] })
    expect(aiServiceFetchMock).toHaveBeenCalledTimes(2)
    const first = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as { model: string }
    const second = JSON.parse(String(aiServiceFetchMock.mock.calls[1]![2].body)) as {
      model: string
    }
    expect(first.model).toBe('workbuddy/deepseek-v4-flash')
    expect(second.model).toBe('minimax-m4')
  })
})
