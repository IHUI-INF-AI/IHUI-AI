// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * POST /api/master/monetize-draft 判据（2026-12-17 立）。
 * 钉住：模型返回围栏 JSON 能收成草案；模型没回来/返回垃圾一律 200 + draft:null；
 * 未登录 401、参数脏 400；调模型时把面板给的产物清单与在编数原样带上。
 */
import Fastify from 'fastify'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { callAiServiceMock, authenticateMock } = vi.hoisted(() => ({
  callAiServiceMock: vi.fn(),
  authenticateMock: vi.fn(),
}))

vi.mock('../../plugins/auth.js', () => ({ authenticate: authenticateMock }))
vi.mock('../subagents-extended-routes.js', () => ({
  callAiService: callAiServiceMock,
  safeParseLlmJson: (text: string) => {
    const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
    const candidate = fence ? fence[1]! : text
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start === -1 || end <= start) return null
    try {
      return JSON.parse(candidate.slice(start, end + 1))
    } catch {
      return null
    }
  },
}))

import { masterMonetizeRoutes } from '../master-monetize.js'

async function buildApp() {
  const app = Fastify()
  await app.register(masterMonetizeRoutes, { prefix: '/api/master' })
  return app
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('POST /api/master/monetize-draft', () => {
  it('把产物清单与在编数交给模型，围栏 JSON 收成草案原样返回', async () => {
    authenticateMock.mockImplementation(async (req: { userId?: string }) => {
      req.userId = 'u-1'
    })
    callAiServiceMock.mockResolvedValue(
      '好的，草案如下：\n```json\n{"title":"口播稿代写助手","summary":"帮店主写口播稿","priceMinYuan":99,"priceMaxYuan":299,"tags":["口播"],"copy":"一句话说清产品","delivery":["一版口播稿"]}\n```',
    )
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/monetize-draft',
      payload: {
        artifacts: [{ name: '口播稿第 3 版', kind: 'docx' }],
        focusName: '口播稿第 3 版',
        staffTotal: 5,
        published: 2,
        pending: 1,
      },
    })

    expect(res.statusCode).toBe(200)
    const body = JSON.parse(res.body)
    expect(body.code).toBe(0)
    expect(body.data.draft).toMatchObject({
      title: '口播稿代写助手',
      summary: '帮店主写口播稿',
      priceMinYuan: 99,
      priceMaxYuan: 299,
      tags: ['口播'],
    })
    expect(callAiServiceMock).toHaveBeenCalledTimes(1)
    const [sysPrompt, userMessage] = callAiServiceMock.mock.calls[0]!
    expect(String(sysPrompt)).toContain('只返回 JSON')
    expect(String(sysPrompt)).toContain('focusName')
    const sent = JSON.parse(String(userMessage))
    expect(sent.artifacts[0].name).toBe('口播稿第 3 版')
    expect(sent.focusName).toBe('口播稿第 3 版')
    expect(sent.staffTotal).toBe(5)
    expect(sent.published).toBe(2)
    await app.close()
  })

  it('focusName 是空白串 → 400，不白调模型', async () => {
    authenticateMock.mockImplementation(async (req: { userId?: string }) => {
      req.userId = 'u-1'
    })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/monetize-draft',
      payload: { focusName: '   ' },
    })
    expect(res.statusCode).toBe(400)
    expect(callAiServiceMock).not.toHaveBeenCalled()
    await app.close()
  })

  it('模型超时/没回来 → 200 + draft:null，不阻塞前端', async () => {
    authenticateMock.mockImplementation(async (req: { userId?: string }) => {
      req.userId = 'u-1'
    })
    callAiServiceMock.mockResolvedValue(null)
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/monetize-draft', payload: {} })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.draft).toBeNull()
    await app.close()
  })

  it('模型返回垃圾文本 → 200 + draft:null', async () => {
    authenticateMock.mockImplementation(async (req: { userId?: string }) => {
      req.userId = 'u-1'
    })
    callAiServiceMock.mockResolvedValue('抱歉，我暂时无法回答。')
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/monetize-draft', payload: {} })
    expect(res.statusCode).toBe(200)
    expect(JSON.parse(res.body).data.draft).toBeNull()
    expect(callAiServiceMock).toHaveBeenCalledTimes(1)
    await app.close()
  })

  it('参数脏（超过 10 条产物）→ 400，不白调模型', async () => {
    authenticateMock.mockImplementation(async (req: { userId?: string }) => {
      req.userId = 'u-1'
    })
    const app = await buildApp()
    const res = await app.inject({
      method: 'POST',
      url: '/api/master/monetize-draft',
      payload: { artifacts: Array.from({ length: 11 }, (_, i) => ({ name: `产物${i}` })) },
    })
    expect(res.statusCode).toBe(400)
    expect(callAiServiceMock).not.toHaveBeenCalled()
    await app.close()
  })

  it('未登录 → 401，不调模型', async () => {
    authenticateMock.mockRejectedValue(Object.assign(new Error('未登录'), { statusCode: 401 }))
    const app = await buildApp()
    const res = await app.inject({ method: 'POST', url: '/api/master/monetize-draft', payload: {} })
    expect(res.statusCode).toBe(401)
    expect(callAiServiceMock).not.toHaveBeenCalled()
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
