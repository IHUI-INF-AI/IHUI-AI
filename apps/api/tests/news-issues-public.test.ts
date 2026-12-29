// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { NewsEngineIssue } from '@ihui/shared/news'

const service = vi.hoisted(() => ({
  listNewsEngineIssues: vi.fn(),
  getNewsEngineIssue: vi.fn(),
  generateNewsIssue: vi.fn(),
  runScheduledNewsIssues: vi.fn(),
}))

vi.mock('../src/services/news-issues.js', () => service)

import { newsIssuesRoutes } from '../src/routes/news-issues.js'

const issue: NewsEngineIssue = {
  kind: 'daily',
  period: '2026-12-21',
  title: 'AI 情报日报 · 2026-12-21',
  overview: '今日要点',
  highlights: ['头条'],
  sections: [
    {
      key: 'headlines',
      title: '今日要闻',
      intro: '',
      items: [
        {
          id: 'a1',
          title: '示例头条',
          summary: '摘要',
          url: 'https://example.com/a1',
          sourceName: '示例信源',
          sourceTier: 'T1',
          score: 90,
          reason: '',
          category: '',
          publishedAt: '2026-12-21T00:00:00.000Z',
          isProgress: false,
        },
      ],
    },
  ],
  flashes: [
    {
      id: 'f1',
      title: '示例快讯',
      url: 'https://example.com/f1',
      sourceName: '示例信源',
      sourceTier: 'T1',
      score: 60,
      reason: '超出正文配额',
      summary: '',
      category: '',
      publishedAt: '2026-12-21T00:00:00.000Z',
      isProgress: false,
    },
  ],
  itemCount: 1,
  sourceCount: 1,
  model: 'rule',
  generatedAt: '2026-12-21T08:25:00.000Z',
}

async function buildApp() {
  const app = Fastify({ logger: false })
  await app.register(newsIssuesRoutes, { prefix: '/api' })
  return app
}

describe('公开自动刊物路由', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    service.listNewsEngineIssues.mockResolvedValue([issue])
    service.getNewsEngineIssue.mockResolvedValue(issue)
  })

  it('列表直接返回扁平刊物对象，不再把正文藏在 payload 下', async () => {
    const app = await buildApp()
    try {
      const response = await app.inject({ method: 'GET', url: '/api/news/engine/issues?limit=2' })
      const body = response.json() as { code: number; data: { issues: Array<Record<string, unknown>> } }
      expect(response.statusCode).toBe(200)
      expect(body.code).toBe(0)
      expect(service.listNewsEngineIssues).toHaveBeenCalledWith(undefined, 2)
      expect(body.data.issues).toHaveLength(1)
      expect(body.data.issues[0]).toMatchObject({ kind: 'daily', period: '2026-12-21' })
      expect(Array.isArray(body.data.issues[0]?.sections)).toBe(true)
      expect(Array.isArray(body.data.issues[0]?.flashes)).toBe(true)
      expect(body.data.issues[0]).not.toHaveProperty('payload')
    } finally {
      await app.close()
    }
  })

  it('单期 JSON 直接返回扁平刊物对象', async () => {
    const app = await buildApp()
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/news/engine/issues/daily/2026-12-21',
      })
      const body = response.json() as { code: number; data: { issue: Record<string, unknown> } }
      expect(response.statusCode).toBe(200)
      expect(body.data.issue).toMatchObject({ kind: 'daily', period: '2026-12-21', itemCount: 1 })
      expect(body.data.issue).not.toHaveProperty('payload')
      expect(Array.isArray(body.data.issue.flashes)).toBe(true)
    } finally {
      await app.close()
    }
  })

  it('format=markdown 返回可直接投喂 Agent 的 Markdown 正文', async () => {
    const app = await buildApp()
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/news/engine/issues/daily/2026-12-21?format=markdown',
      })
      expect(response.statusCode).toBe(200)
      expect(response.headers['content-type']).toContain('text/markdown')
      expect(response.body).toContain('# AI 情报日报 · 2026-12-21')
      expect(response.body).toContain('示例头条')
      expect(response.body).toContain('## 快讯')
      expect(response.body).toContain('示例快讯')
    } finally {
      await app.close()
    }
  })

  it('未出刊的期号返回 404', async () => {
    service.getNewsEngineIssue.mockResolvedValue(null)
    const app = await buildApp()
    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/news/engine/issues/daily/1999-01-01',
      })
      expect(response.statusCode).toBe(404)
    } finally {
      await app.close()
    }
  })
})
