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

describe('POST /api/office/speaker-notes 演示文稿 AI 演讲稿', () => {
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

  function speakerNotes(payload: unknown) {
    return app.inject({
      method: 'POST',
      url: '/api/office/speaker-notes',
      payload: payload as never,
    })
  }

  it('按页面标题、要点、风格和时长生成演讲稿与提示', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '```json\n{"script":"大家好，这一页我们来看三季度的整体表现。\\n先看销量，再看来年机会。","tips":["开场停顿一秒","最后一句放慢语速"]}\n```',
      ),
    )
    const res = await speakerNotes({
      slideNumber: 3,
      slideTitle: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      style: 'professional',
      durationSeconds: 90,
    })

    expect(res.statusCode).toBe(200)
    const payload = res.json()
    expect(payload.code).toBe(0)
    expect(payload.data).toMatchObject({
      script: '大家好，这一页我们来看三季度的整体表现。\n先看销量，再看来年机会。',
      deliveryTips: ['开场停顿一秒', '最后一句放慢语速'],
      style: 'professional',
      durationSeconds: 90,
      model: 'test-model',
    })

    const [, path, init] = aiServiceFetchMock.mock.calls[0]!
    expect(path).toBe('/api/llm/complete')
    const body = JSON.parse(String(init.body)) as {
      messages: Array<{ role: string; content: string }>
      temperature: number
      metadata: { source: string }
    }
    expect(body.temperature).toBe(0.6)
    expect(body.metadata.source).toBe('office-speaker-notes')
    expect(body.messages[0]?.content).toContain('演讲稿助手')
    expect(body.messages[0]?.content).toContain('专业稳重')
    expect(body.messages[1]?.content).toContain('约 90 秒')
    expect(body.messages[1]?.content).toContain('标题：三季度经营回顾')
    expect(body.messages[1]?.content).toContain('- 销量同比增长 20%')
    expect(body.messages[1]?.content).toContain('演讲提示：')
    expect(body.messages[1]?.content).toContain('2 到 3 条简短的演讲提示')
  })

  it('兼容 speech/deliveryTips 字段并清理多余空白与条目数量', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        JSON.stringify({
          speech: '  第一段。\r\n\r\n  第二段。  ',
          deliveryTips: ['提示一', '提示二', '提示三', '提示四'],
        }),
      ),
    )
    const res = await speakerNotes({
      slideNumber: 1,
      slideTitle: '产品发布',
      points: ['核心卖点'],
    })

    expect(res.statusCode).toBe(200)
    const data = res.json().data as {
      script: string
      deliveryTips: string[]
      style: string
      durationSeconds: number
    }
    expect(data.script).toBe('第一段。\n第二段。')
    expect(data.deliveryTips).toEqual(['提示一', '提示二', '提示三'])
    expect(data.style).toBe('natural')
    expect(data.durationSeconds).toBe(60)
  })

  it('兼容模型输出的 Markdown 演讲稿与演讲提示', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(
      llmResponse(
        '演讲稿：\n各位好，下面回顾三季度经营情况。\n销量同比增长百分之二十，重点市场仍有提升空间。\n\n演讲提示：\n- 开场语气平稳\n- 讲到增长数据时稍加重语气\n\n需要我帮你调整吗？',
      ),
    )
    const res = await speakerNotes({
      slideNumber: 1,
      slideTitle: '三季度经营回顾',
      points: ['销量同比增长 20%', '重点市场仍有提升空间'],
      style: 'natural',
      durationSeconds: 60,
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data).toMatchObject({
      script: '各位好，下面回顾三季度经营情况。\n销量同比增长百分之二十，重点市场仍有提升空间。',
      deliveryTips: ['开场语气平稳', '讲到增长数据时稍加重语气'],
    })
  })

  it('模型返回无效演讲稿时统一报 502，不把脏内容交给前端', async () => {
    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('这不是 JSON'))
      .mockResolvedValueOnce(llmResponse('这不是 JSON'))
    const notJson = await speakerNotes({
      slideNumber: 1,
      slideTitle: '第一页标题',
      points: [],
    })
    expect(notJson.statusCode).toBe(502)
    expect(notJson.json().message).toContain('演讲稿')

    aiServiceFetchMock
      .mockResolvedValueOnce(llmResponse('{"script":"   ","tips":["提示"]}'))
      .mockResolvedValueOnce(llmResponse('{"script":"   ","tips":["提示"]}'))
    const emptyScript = await speakerNotes({
      slideNumber: 1,
      slideTitle: '第一页标题',
      points: [],
    })
    expect(emptyScript.statusCode).toBe(502)
  })

  it('无标题无要点、时长越界直接拒绝且不调用模型', async () => {
    const noContent = await speakerNotes({ slideNumber: 1, slideTitle: '  ', points: [''] })
    expect(noContent.statusCode).toBe(400)
    expect(noContent.json().message).toContain('还没有可生成演讲稿的内容')

    const tooShort = await speakerNotes({
      slideNumber: 1,
      slideTitle: '标题',
      durationSeconds: 10,
    })
    expect(tooShort.statusCode).toBe(400)
    expect(tooShort.json().message).toContain('20–180 秒')

    const tooLong = await speakerNotes({
      slideNumber: 1,
      slideTitle: '标题',
      durationSeconds: 300,
    })
    expect(tooLong.statusCode).toBe(400)

    expect(aiServiceFetchMock).not.toHaveBeenCalled()
  })

  it('标题与要点做长度和条数截断，避免超长提示词', async () => {
    aiServiceFetchMock.mockResolvedValueOnce(llmResponse('{"script":"一段演讲稿","tips":[]}'))
    const res = await speakerNotes({
      slideNumber: 2,
      slideTitle: '标'.repeat(200),
      points: Array.from({ length: 20 }, (_, index) => `${index + 1}${'要'.repeat(400)}`),
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(String(aiServiceFetchMock.mock.calls[0]![2].body)) as {
      messages: Array<{ content: string }>
    }
    const prompt = body.messages[1]?.content ?? ''
    expect(prompt).toContain(`标题：${'标'.repeat(120)}`)
    expect(prompt).not.toContain('标'.repeat(121))
    expect(prompt).toContain('- 1' + '要'.repeat(299))
    expect(prompt).not.toContain('- 13')
  })
})
