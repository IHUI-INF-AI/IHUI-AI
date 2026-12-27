// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ai-assist 匿名诊断端点测试(O37)。
 *
 * 覆盖:
 *  - 规则表:各渠道的 causeCode/stepIds/retryable(含 access_denied 关键词识别)
 *  - clampAiSummary:剥围栏、压空白、限长
 *  - 路由:模型可用 → source='ai';模型不可达 → source='rules' 且仍 200(匿名页永远有兜底)
 *  - 路由:非法渠道 / 超长 message → 400
 */
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import Fastify from 'fastify'

const { llmQueue } = vi.hoisted(() => ({
  llmQueue: [] as (Error | { __status?: number; content?: string })[],
}))

vi.mock('../src/utils/ai-service-fetch.js', () => ({
  aiServiceSystemFetch: vi.fn(async () => {
    const next = llmQueue.shift()
    if (next instanceof Error) throw next
    return new Response(JSON.stringify(next ?? {}), {
      status: next?.__status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    })
  }),
}))

import {
  aiAssistRoutes,
  ruleBasedDiagnosis,
  clampAiSummary,
} from '../src/routes/ai-assist'

describe('ruleBasedDiagnosis 规则表', () => {
  it('支付失败 → payment.failed + 查看订单步骤', () => {
    const r = ruleBasedDiagnosis('payment', 'failed', '支付未完成')
    expect(r.causeCode).toBe('payment.failed')
    expect(r.stepIds).toContain('check_payment')
    expect(r.stepIds).toContain('view_orders')
    expect(r.retryable).toBe(true)
  })

  it('登录取消授权(access_denied 关键词)→ login.oauth_denied', () => {
    const r = ruleBasedDiagnosis('login', undefined, 'error=access_denied')
    expect(r.causeCode).toBe('login.oauth_denied')
    expect(r.stepIds).toContain('relogin')
  })

  it('登录其它失败 → login.callback_failed', () => {
    const r = ruleBasedDiagnosis('login', 'callback_failed', '网络错误')
    expect(r.causeCode).toBe('login.callback_failed')
  })

  it('搜索空结果 → search.empty 且不可重试', () => {
    const r = ruleBasedDiagnosis('search', 'empty')
    expect(r.causeCode).toBe('search.empty')
    expect(r.retryable).toBe(false)
  })

  it('上传失败 → upload.failed 含排查大小步骤', () => {
    const r = ruleBasedDiagnosis('upload', 'upload.failed', '网络错误')
    expect(r.causeCode).toBe('upload.failed')
    expect(r.stepIds).toContain('check_file_size')
  })

  it('未知渠道走兜底', () => {
    const r = ruleBasedDiagnosis('generic')
    expect(r.causeCode).toBe('generic.unknown')
    expect(r.retryable).toBe(true)
  })
})

describe('clampAiSummary', () => {
  it('剥 markdown 围栏并压空白', () => {
    const s = clampAiSummary('```text\n  原因甲。\n\n下一步乙。  \n```')
    expect(s).toBe('原因甲。 下一步乙。')
  })

  it('空内容 → null', () => {
    expect(clampAiSummary('   \n ')).toBeNull()
  })

  it('超长截断到 300 字符加省略号', () => {
    const s = clampAiSummary('啊'.repeat(500))
    expect(s).not.toBeNull()
    expect([...s!].length).toBe(301) // 300 + …
  })
})

describe('POST /api/ai-assist/diagnose', () => {
  const server = Fastify({ logger: false })

  beforeAll(async () => {
    await server.register(aiAssistRoutes, { prefix: '/api' })
    await server.ready()
  })

  afterAll(async () => {
    await server.close()
  })

  it('模型可用 → source=ai 且带摘要', async () => {
    llmQueue.push({ content: '常见原因是网络抖动。稍后重试即可。' })
    const res = await server.inject({
      method: 'POST',
      url: '/api/ai-assist/diagnose',
      payload: { channel: 'payment', errorCode: 'failed', message: '支付失败', locale: 'zh-CN' },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.code).toBe(0)
    expect(body.data.diagnosis.source).toBe('ai')
    expect(body.data.diagnosis.aiSummary).toContain('重试')
    expect(body.data.diagnosis.causeCode).toBe('payment.failed')
  })

  it('模型不可达 → 回落 rules 仍 200', async () => {
    llmQueue.push(new Error('ECONNREFUSED'))
    const res = await server.inject({
      method: 'POST',
      url: '/api/ai-assist/diagnose',
      payload: { channel: 'upload', errorCode: 'upload.failed', message: '上传失败' },
    })
    expect(res.statusCode).toBe(200)
    const body = res.json()
    expect(body.data.diagnosis.source).toBe('rules')
    expect(body.data.diagnosis.aiSummary).toBeNull()
    expect(body.data.diagnosis.causeCode).toBe('upload.failed')
  })

  it('模型返回 error 字段 → 同回落 rules', async () => {
    llmQueue.push({ error: 'boom', content: '不该被采用' } as never)
    const res = await server.inject({
      method: 'POST',
      url: '/api/ai-assist/diagnose',
      payload: { channel: 'search' },
    })
    expect(res.statusCode).toBe(200)
    expect(res.json().data.diagnosis.source).toBe('rules')
  })

  it('非法渠道 → 400', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/ai-assist/diagnose',
      payload: { channel: 'hacked-channel' },
    })
    expect(res.statusCode).toBe(400)
    expect(res.json().code).toBe(400)
  })

  it('超长 message → 400(限 500 字符)', async () => {
    const res = await server.inject({
      method: 'POST',
      url: '/api/ai-assist/diagnose',
      payload: { channel: 'login', message: 'x'.repeat(501) },
    })
    expect(res.statusCode).toBe(400)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
