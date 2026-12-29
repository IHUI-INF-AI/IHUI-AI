// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import {
  NEWS_FEED_STREAMS,
  buildNewsAtomFeed,
  buildNewsFeedsDirectory,
  buildNewsFeedsOpml,
  buildNewsJsonFeed,
  buildNewsRssFeed,
  escapeXml,
  getNewsFeedFormatMeta,
  getNewsFeedStreamSpec,
  parseNewsFeedChannelFile,
  parseNewsFeedFile,
  parseNewsFeedTopicFile,
  parseNewsFeedsOpmlFormat,
  renderNewsFeedsDirectoryMarkdown,
  toFeedPlainText,
  type NewsFeedDocument,
} from '../src/utils/news-feeds.js'

function sampleDoc(overrides: Partial<NewsFeedDocument> = {}): NewsFeedDocument {
  return {
    streamId: 'selected',
    title: 'IHUI AI 情报台 · 精选',
    subtitle: '精选 <AI> & 趋势',
    homeUrl: 'https://aizhs.top/news',
    alternateUrl: 'https://aizhs.top/news',
    feedUrl: 'https://aizhs.top/api/news/feeds/selected.xml',
    updatedAt: '2026-12-20T07:31:00.000Z',
    entries: [
      {
        id: 'https://aizhs.top/news/11111111-1111-1111-1111-111111111111',
        url: 'https://aizhs.top/news/11111111-1111-1111-1111-111111111111',
        title: 'OpenAI & Google <模型> 新进展',
        summary: '一句话<摘要> & 重点',
        contentText: '全文第一段\n\n推荐理由：值得看',
        publishedAt: '2026-12-20T07:30:00.000Z',
        updatedAt: '2026-12-20T07:31:00.000Z',
        authorName: 'IHUI 编辑部',
        sourceName: 'OpenAI Blog',
        sourceUrl: 'https://example.com/news?id=1&lang=zh',
        categoryName: '模型发布',
        tags: ['模型发布', 'OpenAI', 'GPT'],
        meta: { articleId: '11111111-1111-1111-1111-111111111111', aiScore: 92 },
      },
    ],
    ...overrides,
  }
}

describe('news-feeds 目录与文件名解析', () => {
  it('注册 6 个内容流，覆盖精选、全部、全文、日报、周报、月报', () => {
    expect(NEWS_FEED_STREAMS.map((stream) => stream.id)).toEqual([
      'selected',
      'all',
      'full',
      'daily',
      'weekly',
      'monthly',
    ])
    expect(getNewsFeedStreamSpec('full')).toMatchObject({
      kind: 'articles',
      selected: true,
      fullContent: true,
      limitMax: 50,
    })
    expect(getNewsFeedStreamSpec('monthly')).toMatchObject({
      kind: 'reports',
      reportKind: 'monthly',
    })
  })

  it('解析三种格式扩展名并拒绝未知流与非法文件名', () => {
    expect(parseNewsFeedFile('selected.xml')).toEqual({ stream: 'selected', format: 'atom' })
    expect(parseNewsFeedFile('all.rss')).toEqual({ stream: 'all', format: 'rss' })
    expect(parseNewsFeedFile('monthly.json')).toEqual({ stream: 'monthly', format: 'json' })
    expect(parseNewsFeedFile('unknown.xml')).toBeNull()
    expect(parseNewsFeedFile('selected.yaml')).toBeNull()
    expect(parseNewsFeedFile('../etc/passwd.xml')).toBeNull()
    expect(parseNewsFeedTopicFile('llm.xml')).toEqual({ slug: 'llm', format: 'atom' })
    expect(parseNewsFeedTopicFile('Bad Slug.json')).toBeNull()
    expect(parseNewsFeedChannelFile('first-party.xml')).toEqual({
      channelId: 'first-party',
      format: 'atom',
      fullContent: false,
    })
    expect(parseNewsFeedChannelFile('channel/model-release/full.rss')).toEqual({
      channelId: 'model-release',
      format: 'rss',
      fullContent: true,
    })
    expect(parseNewsFeedChannelFile('channel/Bad.xml')).toBeNull()
  })

  it('解析 OPML 导出格式：默认 atom，支持 atom/xml、rss、json，拒绝其他值', () => {
    expect(parseNewsFeedsOpmlFormat(undefined)).toEqual({ ok: true, format: 'atom' })
    expect(parseNewsFeedsOpmlFormat('')).toEqual({ ok: true, format: 'atom' })
    expect(parseNewsFeedsOpmlFormat('atom')).toEqual({ ok: true, format: 'atom' })
    expect(parseNewsFeedsOpmlFormat('xml')).toEqual({ ok: true, format: 'atom' })
    expect(parseNewsFeedsOpmlFormat('rss')).toEqual({ ok: true, format: 'rss' })
    expect(parseNewsFeedsOpmlFormat('json')).toEqual({ ok: true, format: 'json' })
    expect(parseNewsFeedsOpmlFormat('yaml').ok).toBe(false)
    expect(parseNewsFeedsOpmlFormat(123).ok).toBe(false)
  })

  it('格式元数据带正确 MIME 与扩展名', () => {
    expect(getNewsFeedFormatMeta('atom').contentType).toContain('application/atom+xml')
    expect(getNewsFeedFormatMeta('rss').extension).toBe('rss')
    expect(getNewsFeedFormatMeta('json').contentType).toContain('application/feed+json')
  })
})

describe('news-feeds OPML 2.0 全量订阅导出', () => {
  it('默认 atom：输出 68 条流（6 内容流 + 9 频道普通/全文 18 条 + 44 主题流），按分组组织', () => {
    const opml = buildNewsFeedsOpml({ baseUrl: 'https://aizhs.top/' })
    expect(opml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(opml).toContain('<opml version="2.0">')
    expect(opml).toContain('<title>IHUI AI 情报订阅中心</title>')
    expect(opml).toContain('<ownerName>IHUI AI</ownerName>')
    expect(opml).toContain('<outline text="内容流（Atom 1.0）" title="内容流">')
    expect(opml).toContain('<outline text="主题流（Atom 1.0）" title="主题流">')
    expect(opml).toContain('<outline text="公司与模型" title="公司与模型"')
    expect(opml).toContain('xmlUrl="https://aizhs.top/api/news/feeds/selected.xml"')
    expect(opml).toContain('xmlUrl="https://aizhs.top/api/news/feeds/monthly.xml"')
    expect(opml).toContain('xmlUrl="https://aizhs.top/api/news/feeds/topic/openai.xml"')
    expect(opml).toContain('xmlUrl="https://aizhs.top/api/news/feeds/topic/policy.xml"')
    expect(opml).toContain('xmlUrl="https://aizhs.top/api/news/feeds/channel/selected.xml"')
    expect(opml).toContain('xmlUrl="https://aizhs.top/api/news/feeds/channel/industry/full.xml"')
    expect(opml).not.toContain('selected.rss')
    expect(opml).not.toContain('selected.json')
    expect((opml.match(/<outline type="rss"/g) ?? []).length).toBe(68)
    expect((opml.match(/xmlUrl="/g) ?? []).length).toBe(68)
    expect(opml.trimEnd().endsWith('</opml>')).toBe(true)
  })

  it('format=rss / format=json 可切换每条流的订阅地址，仍保持 68 条且输出确定性', () => {
    const rss = buildNewsFeedsOpml({ baseUrl: 'https://aizhs.top', format: 'rss' })
    expect(rss).toContain('内容流（RSS 2.0）')
    expect(rss).toContain('xmlUrl="https://aizhs.top/api/news/feeds/selected.rss"')
    expect(rss).toContain('xmlUrl="https://aizhs.top/api/news/feeds/topic/openai.rss"')
    expect(rss).toContain('xmlUrl="https://aizhs.top/api/news/feeds/channel/first-party/full.rss"')
    expect(rss).not.toContain('selected.xml')
    expect((rss.match(/xmlUrl="/g) ?? []).length).toBe(68)
    expect(rss).toBe(buildNewsFeedsOpml({ baseUrl: 'https://aizhs.top', format: 'rss' }))

    const json = buildNewsFeedsOpml({ baseUrl: 'https://aizhs.top', format: 'json' })
    expect(json).toContain('内容流（JSON Feed 1.1）')
    expect(json).toContain('xmlUrl="https://aizhs.top/api/news/feeds/full.json"')
    expect(json).toContain('xmlUrl="https://aizhs.top/api/news/feeds/topic/openai.json"')
    expect(json).toContain('xmlUrl="https://aizhs.top/api/news/feeds/channel/paper/full.json"')
    expect(json).not.toContain('selected.xml')
    expect((json.match(/xmlUrl="/g) ?? []).length).toBe(68)
  })

  it('OPML 属性正确转义，防止 XML 注入', () => {
    const opml = buildNewsFeedsOpml({ baseUrl: 'https://aizhs.top/?a=1&b="2"' })
    expect(opml).toContain('&amp;b=&quot;2&quot;')
    expect(opml).not.toContain('b="2"')
  })
})

describe('news-feeds 目录中的 OPML 集成', () => {
  it('目录 JSON 暴露 opml 描述与 discovery.opmlUrl', () => {
    const directory = buildNewsFeedsDirectory({ baseUrl: 'https://aizhs.top' })
    expect(directory.opml).toMatchObject({
      path: '/api/news/feeds.opml',
      url: 'https://aizhs.top/api/news/feeds.opml',
      defaultFormat: 'atom',
      streamCount: 6,
      channelCount: 9,
      topicCount: 44,
      outlineCount: 68,
    })
    expect(directory.opml.contentType).toContain('application/xml')
    expect(directory.opml.formats).toEqual(['atom', 'rss', 'json'])
    expect(directory.discovery.opmlUrl).toBe('https://aizhs.top/api/news/feeds.opml')
  })

  it('Markdown 目录包含一键导入段与 OPML 地址', () => {
    const directory = buildNewsFeedsDirectory({ baseUrl: 'https://aizhs.top' })
    const md = renderNewsFeedsDirectoryMarkdown(directory)
    expect(md).toContain('## 一键导入')
    expect(md).toContain('https://aizhs.top/api/news/feeds.opml')
    expect(md).toContain('OPML 2.0 全量导出')
    expect(md).toContain('68 条流')
  })
})

describe('news-feeds Atom 1.0 渲染', () => {
  it('输出规范 Atom：自引用、转义、摘要、全文、分类与原文链接', () => {
    const xml = buildNewsAtomFeed(sampleDoc())
    expect(xml.startsWith('<?xml version="1.0" encoding="utf-8"?>')).toBe(true)
    expect(xml).toContain('<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="zh-CN">')
    expect(xml).toContain(
      '<link href="https://aizhs.top/api/news/feeds/selected.xml" rel="self" type="application/atom+xml"/>',
    )
    expect(xml).toContain('<title>OpenAI &amp; Google &lt;模型&gt; 新进展</title>')
    expect(xml).toContain(
      '<link href="https://example.com/news?id=1&amp;lang=zh" rel="related" type="text/html"/>',
    )
    expect(xml).toContain('<summary type="text">一句话&lt;摘要&gt; &amp; 重点</summary>')
    expect(xml).toContain('<content type="text">全文第一段\n\n推荐理由：值得看</content>')
    expect(xml).toContain('<category term="模型发布"/>')
    expect(xml).toContain('<category term="OpenAI"/>')
    expect(xml).toContain('<author><name>IHUI 编辑部</name></author>')
    expect(xml).toContain('<updated>2026-12-20T07:31:00.000Z</updated>')
    expect(xml.endsWith('</feed>\n')).toBe(true)
  })

  it('空目录仍输出合法 feed 且使用文档更新时间', () => {
    const xml = buildNewsAtomFeed(sampleDoc({ entries: [] }))
    expect(xml).toContain('<updated>2026-12-20T07:31:00.000Z</updated>')
    expect(xml).not.toContain('<entry>')
    expect(xml).toContain('</feed>')
  })
})

describe('news-feeds RSS 2.0 渲染', () => {
  it('输出 RSS 2.0：channel 自引用、item 正文、作者、分类与来源', () => {
    const xml = buildNewsRssFeed(sampleDoc())
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true)
    expect(xml).toContain('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"')
    expect(xml).toContain(
      '<atom:link href="https://aizhs.top/api/news/feeds/selected.xml" rel="self" type="application/rss+xml"/>',
    )
    expect(xml).toContain(
      '<link>https://aizhs.top/news/11111111-1111-1111-1111-111111111111</link>',
    )
    expect(xml).toContain('<description>全文第一段')
    expect(xml).toContain('<dc:creator>IHUI 编辑部</dc:creator>')
    expect(xml).toContain('<category>OpenAI</category>')
    expect(xml).toContain(
      '<source url="https://example.com/news?id=1&amp;lang=zh">OpenAI Blog</source>',
    )
    expect(xml).toContain('<lastBuildDate>Sun, 20 Dec 2026 07:31:00 GMT</lastBuildDate>')
  })

  it('没有正文时回退摘要，确保 description 不为空', () => {
    const doc = sampleDoc()
    const entry = { ...doc.entries[0]!, contentText: null }
    const xml = buildNewsRssFeed({ ...doc, entries: [entry] })
    expect(xml).toContain('<description>一句话&lt;摘要&gt; &amp; 重点</description>')
  })
})

describe('news-feeds JSON Feed 1.1 渲染', () => {
  it('输出规范 JSON Feed 1.1 并保留扩展字段', () => {
    const feed = buildNewsJsonFeed(sampleDoc())
    expect(feed.version).toBe('https://jsonfeed.org/version/1.1')
    expect(feed.feed_url).toBe('https://aizhs.top/api/news/feeds/selected.xml')
    expect(feed.language).toBe('zh-CN')
    expect(feed._ihui).toMatchObject({
      stream: 'selected',
      updatedAt: '2026-12-20T07:31:00.000Z',
    })
    const items = feed.items as Array<Record<string, unknown>>
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({
      id: 'https://aizhs.top/news/11111111-1111-1111-1111-111111111111',
      title: 'OpenAI & Google <模型> 新进展',
      external_url: 'https://example.com/news?id=1&lang=zh',
      authors: [{ name: 'IHUI 编辑部' }],
      tags: ['模型发布', 'OpenAI', 'GPT'],
      _ihui: { articleId: '11111111-1111-1111-1111-111111111111', aiScore: 92 },
    })
    expect(items[0]!.content_text).toContain('全文第一段')
    expect(items[0]!.summary).toBe('一句话<摘要> & 重点')
  })

  it('空摘要与空正文不输出空字段', () => {
    const doc = sampleDoc()
    const entry = { ...doc.entries[0]!, summary: null, contentText: null, meta: null }
    const feed = buildNewsJsonFeed({ ...doc, entries: [entry] })
    const item = (feed.items as Array<Record<string, unknown>>)[0]
    expect(item).not.toHaveProperty('summary')
    expect(item).not.toHaveProperty('content_text')
    expect(item).not.toHaveProperty('_ihui')
  })
})

describe('news-feeds 订阅目录', () => {
  it('目录列出 6 个内容流、9 个频道流与 44 个主题流，每个流提供三种格式绝对地址', () => {
    const directory = buildNewsFeedsDirectory({ baseUrl: 'https://aizhs.top/' })
    expect(directory.type).toBe('feeds')
    expect(directory.streamCount).toBe(6)
    expect(directory.channelCount).toBe(9)
    expect(directory.channels.items).toHaveLength(9)
    expect(directory.topicCount).toBe(44)
    expect(directory.topics.items).toHaveLength(44)
    expect(directory.auth).toEqual({ anonymous: true, readOnly: true, apiKeyRequired: false })
    expect(directory.formats.map((item) => item.id)).toEqual(['atom', 'rss', 'json'])
    for (const stream of directory.streams) {
      expect(stream.atom.path).toBe(`/api/news/feeds/${stream.id}.xml`)
      expect(stream.atom.url).toBe(`https://aizhs.top/api/news/feeds/${stream.id}.xml`)
      expect(stream.rss.url).toBe(`https://aizhs.top/api/news/feeds/${stream.id}.rss`)
      expect(stream.json.contentType).toContain('application/feed+json')
    }
    const firstParty = directory.channels.items.find((item) => item.id === 'first-party')
    expect(firstParty?.atom.path).toBe('/api/news/feeds/channel/first-party.xml')
    expect(firstParty?.full.atom.path).toBe('/api/news/feeds/channel/first-party/full.xml')
    const topic = directory.topics.items.find((item) => item.slug === 'openai')
    expect(topic?.atom.path).toBe('/api/news/feeds/topic/openai.xml')
    expect(directory.legacyFeed.url).toBe('https://aizhs.top/api/news/feed.xml')
    expect(directory.discovery.mcpUrl).toBe('https://aizhs.top/api/news/mcp')
  })

  it('目录是确定性的（两次构建完全一致），以支持稳定 ETag 命中 304', () => {
    expect(buildNewsFeedsDirectory({ baseUrl: 'https://aizhs.top' })).toEqual(
      buildNewsFeedsDirectory({ baseUrl: 'https://aizhs.top' }),
    )
  })

  it('Markdown 目录覆盖内容流、主题流、兼容入口与发现链接', () => {
    const directory = buildNewsFeedsDirectory({ baseUrl: 'https://aizhs.top' })
    const md = renderNewsFeedsDirectoryMarkdown(directory)
    expect(md).toContain('# IHUI AI 资讯订阅中心')
    expect(md).toContain('## 内容流')
    expect(md).toContain('## 频道流')
    expect(md).toContain('https://aizhs.top/api/news/feeds/channel/first-party/full.xml')
    expect(md).toContain('## 主题流')
    expect(md).toContain('https://aizhs.top/api/news/feeds/selected.xml')
    expect(md).toContain('https://aizhs.top/api/news/feeds/monthly.rss')
    expect(md).toContain('https://aizhs.top/api/news/feeds/topic/openai.json')
    expect(md).toContain('https://aizhs.top/api/news/mcp')
    expect(md).toContain('支持 ETag')
  })
})

describe('news-feeds 文本与转义工具', () => {
  it('escapeXml 清理控制字符并转义 XML 特殊字符', () => {
    expect(escapeXml('a&b<c>"d"\'e\u0001')).toBe('a&amp;b&lt;c&gt;&quot;d&quot;&apos;e')
  })

  it('toFeedPlainText 把 HTML 正文转成可读纯文本并解码基础实体', () => {
    const text = toFeedPlainText('<p>第一段&amp;</p><p>第二段<br/>换行</p><ul><li>条目</li></ul>')
    expect(text).toBe('第一段&\n第二段\n换行\n- 条目')
    expect(toFeedPlainText(null)).toBe('')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

