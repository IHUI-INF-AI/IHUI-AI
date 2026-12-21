// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import Fastify from 'fastify'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const dbMocks = vi.hoisted(() => ({
  findPublishedArticles: vi.fn(),
  findNewsReports: vi.fn(),
  findNewsReportByPeriod: vi.fn(),
}))

vi.mock('../src/db/news-queries.js', () => dbMocks)

import { newsFeedsRoutes } from '../src/routes/news-feeds.js'

const article = {
  id: '11111111-1111-1111-1111-111111111111',
  title: 'OpenAI 发布新模型 & 工具',
  summary: '摘要 <重点> 内容',
  content: '<p>正文第一段</p><p>正文第二段</p>',
  recommendReason: '值得关注',
  authorName: 'IHUI 编辑部',
  categoryName: '模型发布',
  sourceUrl: 'https://example.com/article',
  originalTitle: 'OpenAI launches new model & tools',
  originalPublishedAt: new Date('2026-12-20T07:30:00.000Z'),
  publishedAt: new Date('2026-12-20T07:31:00.000Z'),
  createdAt: new Date('2026-12-20T07:32:00.000Z'),
  updatedAt: new Date('2026-12-20T07:33:00.000Z'),
  isSelected: true,
  aiScore: 93,
  storyPublicId: 'story-openai',
  topicTags: ['OpenAI', '模型发布'],
  ingestSource: 'aihot',
}

const reportRow = {
  reportKey: 'daily:2026-12-20',
  kind: 'daily' as const,
  period: '2026-12-20',
  title: '今日 AI 要闻',
  summary: 'AI 日报摘要',
  payload: {
    headline: '今日 AI 要闻',
    overview: '总体概览',
    lead: { title: '头条', leadParagraph: '导语段落' },
    highlights: [],
    sections: [
      {
        label: '模型发布',
        items: [
          {
            title: '新模型发布',
            summary: '详情',
            source: { name: 'OpenAI' },
            links: { original: 'https://example.com/model' },
          },
        ],
      },
    ],
    flashes: [],
  },
  generatedAt: new Date('2026-12-20T08:00:00.000Z'),
  fetchedAt: new Date('2026-12-20T08:01:00.000Z'),
  updatedAt: new Date('2026-12-20T08:02:00.000Z'),
}

async function buildApp() {
  const app = Fastify()
  await app.register(newsFeedsRoutes, { prefix: '/api' })
  await app.ready()
  return app
}

describe('news-feeds 路由', () => {
  beforeEach(() => {
    dbMocks.findPublishedArticles.mockReset()
    dbMocks.findNewsReports.mockReset()
    dbMocks.findNewsReportByPeriod.mockReset()
    dbMocks.findPublishedArticles.mockResolvedValue({
      list: [article],
      total: 1,
      page: 1,
      pageSize: 30,
    })
    dbMocks.findNewsReports.mockResolvedValue([
      {
        reportKey: reportRow.reportKey,
        kind: reportRow.kind,
        period: reportRow.period,
        title: reportRow.title,
        generatedAt: reportRow.generatedAt,
      },
    ])
    dbMocks.findNewsReportByPeriod.mockResolvedValue(reportRow)
  })

  it('订阅目录 JSON 可稳定命中 ETag 304，format=markdown 返回 Markdown 目录', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/news/feeds' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/json')
    expect(res.headers.etag).toBeTruthy()
    const data = res.json()
    expect(data.type).toBe('feeds')
    expect(data.streamCount).toBe(6)
    expect(data.channelCount).toBe(9)
    expect(data.channels.items).toHaveLength(9)
    expect(data.topicCount).toBe(44)
    expect(data.opml).toMatchObject({
      path: '/api/news/feeds.opml',
      defaultFormat: 'atom',
      outlineCount: 68,
    })
    expect(data.opml.url).toContain('/api/news/feeds.opml')

    const cached = await app.inject({
      method: 'GET',
      url: '/api/news/feeds',
      headers: { 'if-none-match': res.headers.etag as string },
    })
    expect(cached.statusCode).toBe(304)
    expect(cached.body).toBe('')

    const md = await app.inject({ method: 'GET', url: '/api/news/feeds?format=markdown' })
    expect(md.statusCode).toBe(200)
    expect(md.headers['content-type']).toContain('text/markdown')
    expect(md.body).toContain('# IHUI AI 资讯订阅中心')
    expect(md.body).toContain('/api/news/feeds/selected.xml')
    expect(md.body).toContain('## 一键导入')
    expect(md.body).toContain('/api/news/feeds.opml')

    const bad = await app.inject({ method: 'GET', url: '/api/news/feeds?format=xml' })
    expect(bad.statusCode).toBe(400)
    await app.close()
  })

  it('selected.xml 返回 Atom 1.0、ETag 304、错误参数与未知文件状态码', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/news/feeds/selected.xml' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/atom+xml')
    expect(res.headers['x-news-api-version']).toBe('3.4.0')
    expect(res.body).toContain('<title>OpenAI 发布新模型 &amp; 工具</title>')
    expect(res.body).toContain('<summary type="text">摘要 &lt;重点&gt; 内容</summary>')
    expect(res.body).not.toContain('<content type="text">')
    expect(dbMocks.findPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 30, selected: true, sort: 'latest-time' }),
    )

    const cached = await app.inject({
      method: 'GET',
      url: '/api/news/feeds/selected.xml',
      headers: { 'if-none-match': `W/${res.headers.etag as string}` },
    })
    expect(cached.statusCode).toBe(304)

    expect(
      (await app.inject({ method: 'GET', url: '/api/news/feeds/selected.xml?limit=101' }))
        .statusCode,
    ).toBe(400)
    expect(
      (await app.inject({ method: 'GET', url: '/api/news/feeds/selected.xml?limit=0' })).statusCode,
    ).toBe(400)
    expect(
      (await app.inject({ method: 'GET', url: '/api/news/feeds/unknown.xml' })).statusCode,
    ).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: '/api/news/feeds/selected.yaml' })).statusCode,
    ).toBe(404)
    await app.close()
  })

  it('full.json 返回 JSON Feed 1.1 并包含全文、推荐理由与扩展字段', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/news/feeds/full.json?limit=5' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/feed+json')
    const feed = res.json()
    expect(feed.version).toBe('https://jsonfeed.org/version/1.1')
    expect(feed.items).toHaveLength(1)
    expect(feed.items[0].content_text).toContain('正文第一段\n正文第二段')
    expect(feed.items[0].content_text).toContain('推荐理由：值得关注')
    expect(feed.items[0]._ihui).toMatchObject({ aiScore: 93, storyId: 'story-openai' })
    expect(dbMocks.findPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 5, selected: true }),
    )
    await app.close()
  })

  it('频道流按频道口径筛选：一手频道传 firstParty，全文频道带正文，未知频道 404', async () => {
    const app = await buildApp()
    const firstParty = await app.inject({
      method: 'GET',
      url: '/api/news/feeds/channel/first-party.xml?limit=10',
    })
    expect(firstParty.statusCode).toBe(200)
    expect(firstParty.body).toContain('频道：一手')
    expect(firstParty.body).toContain('/news?channel=first-party')
    expect(dbMocks.findPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 10, firstParty: true, selected: false }),
    )

    dbMocks.findPublishedArticles.mockClear()
    const industry = await app.inject({
      method: 'GET',
      url: '/api/news/feeds/channel/industry.json',
    })
    expect(industry.statusCode).toBe(200)
    expect(dbMocks.findPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ categoryName: 'AI 产业动态', selected: false }),
    )

    dbMocks.findPublishedArticles.mockClear()
    const selectedFull = await app.inject({
      method: 'GET',
      url: '/api/news/feeds/channel/selected/full.json?limit=5',
    })
    expect(selectedFull.statusCode).toBe(200)
    const fullFeed = selectedFull.json()
    expect(fullFeed.feed_url).toContain('/api/news/feeds/channel/selected/full.json')
    expect(fullFeed.items[0].content_text).toContain('推荐理由：值得关注')
    expect(dbMocks.findPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({ pageSize: 5, selected: true }),
    )

    expect(
      (await app.inject({ method: 'GET', url: '/api/news/feeds/channel/unknown.xml' })).statusCode,
    ).toBe(404)
    expect(
      (await app.inject({ method: 'GET', url: '/api/news/feeds/channel/model-release/full.rss' }))
        .statusCode,
    ).toBe(200)
    await app.close()
  })

  it('daily.rss 返回 RSS 2.0 报告流，包含完整 Markdown 正文', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/news/feeds/daily.rss?limit=3' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/rss+xml')
    expect(res.body).toContain('<title>日报 · 2026-12-20 — 今日 AI 要闻</title>')
    expect(res.body).toContain('2026-12-20')
    expect(res.body).toContain('<dc:creator>IHUI AI</dc:creator>')
    expect(res.body).toContain('/api/news/agent/daily/2026-12-20')
    expect(dbMocks.findNewsReports).toHaveBeenCalledWith('daily', 3)
    await app.close()
  })

  it('主题流按主题关键词过滤，未知主题返回 404', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/news/feeds/topic/openai.json' })
    expect(res.statusCode).toBe(200)
    expect(res.json()._ihui.stream).toBe('topic:openai')
    expect(dbMocks.findPublishedArticles).toHaveBeenCalledWith(
      expect.objectContaining({
        topicKeywords: expect.arrayContaining(['openai', 'chatgpt']),
        selected: undefined,
      }),
    )
    const unknown = await app.inject({
      method: 'GET',
      url: '/api/news/feeds/topic/not-a-topic.xml',
    })
    expect(unknown.statusCode).toBe(404)
    await app.close()
  })

  it('feeds.opml 返回 OPML 2.0 全量包，支持格式切换、ETag 304 与非法格式 400', async () => {
    const app = await buildApp()
    const res = await app.inject({ method: 'GET', url: '/api/news/feeds.opml' })
    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toContain('application/xml')
    expect(res.headers['x-news-api-version']).toBe('3.4.0')
    expect(res.headers.etag).toBeTruthy()
    expect(res.body).toContain('<opml version="2.0">')
    expect(res.body).toContain('<title>IHUI AI 情报订阅中心</title>')
    expect(res.body).toContain('/api/news/feeds/selected.xml')
    expect(res.body).toContain('/api/news/feeds/monthly.xml')
    expect(res.body).toContain('/api/news/feeds/topic/openai.xml')
    expect((res.body.match(/xmlUrl="/g) ?? []).length).toBe(68)
    expect((res.body.match(/<outline type="rss"/g) ?? []).length).toBe(68)
    expect(dbMocks.findPublishedArticles).not.toHaveBeenCalled()
    expect(dbMocks.findNewsReports).not.toHaveBeenCalled()

    const cached = await app.inject({
      method: 'GET',
      url: '/api/news/feeds.opml',
      headers: { 'if-none-match': `W/${res.headers.etag as string}` },
    })
    expect(cached.statusCode).toBe(304)
    expect(cached.body).toBe('')

    const rss = await app.inject({ method: 'GET', url: '/api/news/feeds.opml?format=rss' })
    expect(rss.statusCode).toBe(200)
    expect(rss.body).toContain('内容流（RSS 2.0）')
    expect(rss.body).toContain('/api/news/feeds/selected.rss')
    expect(rss.body).toContain('/api/news/feeds/topic/openai.rss')
    expect(rss.body).not.toContain('/api/news/feeds/selected.xml')
    expect((rss.body.match(/xmlUrl="/g) ?? []).length).toBe(68)

    const json = await app.inject({ method: 'GET', url: '/api/news/feeds.opml?format=json' })
    expect(json.statusCode).toBe(200)
    expect(json.body).toContain('/api/news/feeds/full.json')
    expect(json.body).toContain('/api/news/feeds/topic/openai.json')
    expect(json.body).not.toContain('/api/news/feeds/selected.xml')
    expect((json.body.match(/xmlUrl="/g) ?? []).length).toBe(68)

    const alias = await app.inject({ method: 'GET', url: '/api/news/feeds.opml?format=xml' })
    expect(alias.statusCode).toBe(200)
    expect(alias.body).toContain('/api/news/feeds/selected.xml')

    const bad = await app.inject({ method: 'GET', url: '/api/news/feeds.opml?format=yaml' })
    expect(bad.statusCode).toBe(400)
    await app.close()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

