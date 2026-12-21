// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  NEWS_FEED_FORMAT_OPTIONS,
  buildNewsFeedLinkList,
  buildNewsFeedTopicGroups,
  newsFeedFormatLabel,
  newsFeedLinkFor,
  newsFeedOpmlPath,
  newsFeedOpmlUrl,
  normalizeNewsFeedsDirectory,
  type NewsFeedsDirectory,
} from '../feeds'

function link(name: string) {
  return {
    path: `/api/news/feeds/${name}`,
    url: `https://www.aizhs.top/api/news/feeds/${name}`,
    contentType: 'application/xml; charset=utf-8',
  }
}

function sampleDirectory(): NewsFeedsDirectory {
  return {
    type: 'feeds',
    apiVersion: '3.4.0',
    auth: { anonymous: true, readOnly: true, apiKeyRequired: false },
    cache: { etag: true, notModifiedStatus: 304, cacheControl: 'public, max-age=120' },
    formats: [
      { id: 'atom', label: 'Atom 1.0', extension: 'xml', contentType: 'application/atom+xml' },
    ],
    streamCount: 2,
    channelCount: 1,
    topicCount: 3,
    streams: [
      {
        id: 'selected',
        label: '精选',
        description: 'AI 精选条目',
        kind: 'articles',
        cadence: '实时',
        limit: { default: 30, max: 100 },
        atom: link('selected.xml'),
        rss: link('selected.rss'),
        json: link('selected.json'),
      },
      {
        id: 'daily',
        label: '日报',
        description: '每日归档',
        kind: 'reports',
        cadence: '每日',
        limit: { default: 12, max: 30 },
        atom: link('daily.xml'),
        rss: link('daily.rss'),
        json: link('daily.json'),
      },
    ],
    channels: {
      count: 1,
      description: '频道流',
      items: [
        {
          id: 'selected',
          label: '精选',
          caption: 'AI 精选',
          atom: link('channel/selected.xml'),
          rss: link('channel/selected.rss'),
          json: link('channel/selected.json'),
          full: {
            atom: link('channel/selected/full.xml'),
            rss: link('channel/selected/full.rss'),
            json: link('channel/selected/full.json'),
          },
        },
      ],
    },
    topics: {
      count: 3,
      description: '主题流',
      items: [
        {
          slug: 'openai',
          label: 'OpenAI',
          group: '公司与模型',
          atom: link('topic/openai.xml'),
          rss: link('topic/openai.rss'),
          json: link('topic/openai.json'),
        },
        {
          slug: 'agent',
          label: 'Agent 智能体',
          group: '技术方向',
          atom: link('topic/agent.xml'),
          rss: link('topic/agent.rss'),
          json: link('topic/agent.json'),
        },
        {
          slug: 'policy',
          label: '政策监管',
          group: '内容类型',
          atom: link('topic/policy.xml'),
          rss: link('topic/policy.rss'),
          json: link('topic/policy.json'),
        },
      ],
    },
    opml: {
      path: '/api/news/feeds.opml',
      url: 'https://www.aizhs.top/api/news/feeds.opml',
      contentType: 'application/xml; charset=utf-8',
      defaultFormat: 'atom',
      formats: ['atom', 'rss', 'json'],
      streamCount: 2,
      channelCount: 1,
      topicCount: 3,
      outlineCount: 7,
      description: 'OPML 全量包',
    },
    legacyFeed: {
      path: '/api/news/feed.xml',
      url: 'https://www.aizhs.top/api/news/feed.xml',
      format: 'atom',
      description: '',
    },
    discovery: {
      directoryUrl: 'https://www.aizhs.top/api/news/feeds',
      markdownUrl: 'https://www.aizhs.top/api/news/feeds?format=markdown',
      opmlUrl: 'https://www.aizhs.top/api/news/feeds.opml',
      guideUrl: 'https://www.aizhs.top/api/news/agent/guide',
      openApiUrl: 'https://www.aizhs.top/api/news/agent/openapi',
      mcpUrl: 'https://www.aizhs.top/api/news/mcp',
    },
  }
}

describe('资讯订阅中心共享模型', () => {
  it('归一化合法订阅目录并拒绝错误结构', () => {
    const dir = normalizeNewsFeedsDirectory(sampleDirectory())
    expect(dir?.streams.map((item) => item.id)).toEqual(['selected', 'daily'])
    expect(dir?.topics.items).toHaveLength(3)
    expect(dir?.channelCount).toBe(1)
    expect(dir?.channels.items[0]?.full.rss.path).toBe('/api/news/feeds/channel/selected/full.rss')
    expect(dir?.opml.outlineCount).toBe(7)
    expect(normalizeNewsFeedsDirectory(null)).toBeNull()
    expect(normalizeNewsFeedsDirectory({ type: 'other', streams: [] })).toBeNull()
    expect(normalizeNewsFeedsDirectory({ type: 'feeds', streams: [] })).toBeNull()
  })

  it('缺字段时补齐默认值并把非法格式回落 Atom', () => {
    const raw = {
      type: 'feeds',
      streams: [
        {
          id: 'all',
          limit: { default: 30, max: 100 },
          atom: {
            path: '/api/news/feeds/all.xml',
            url: 'https://www.aizhs.top/api/news/feeds/all.xml',
          },
        },
      ],
      topics: { items: [{ slug: 'openai', label: 'OpenAI', group: '公司与模型' }] },
      opml: {
        url: 'https://www.aizhs.top/api/news/feeds.opml',
        defaultFormat: 'yaml',
        formats: ['bad', 'rss'],
      },
    }
    const dir = normalizeNewsFeedsDirectory(raw)
    expect(dir).not.toBeNull()
    const firstStream = dir!.streams[0]!
    expect(firstStream.kind).toBe('articles')
    expect(firstStream.atom.path).toBe('/api/news/feeds/all.xml')
    expect(dir!.topics.items[0]!.rss.path).toBe('/api/news/feeds/topic/openai.rss')
    expect(dir!.opml.defaultFormat).toBe('atom')
    expect(dir!.opml.formats).toEqual(['rss'])
  })

  it('三种格式选项与格式标签唯一', () => {
    expect(NEWS_FEED_FORMAT_OPTIONS.map((item) => item.id)).toEqual(['atom', 'rss', 'json'])
    expect(newsFeedFormatLabel('atom')).toBe('Atom 1.0')
    expect(newsFeedFormatLabel('rss')).toBe('RSS 2.0')
    expect(newsFeedFormatLabel('json')).toBe('JSON Feed 1.1')
  })

  it('按格式取订阅地址并回落到 Atom', () => {
    const dir = sampleDirectory()
    const first = dir.streams[0]!
    expect(newsFeedLinkFor(first, 'rss').path).toBe('/api/news/feeds/selected.rss')
    expect(newsFeedLinkFor(first, 'json').path).toBe('/api/news/feeds/selected.json')
    expect(
      newsFeedLinkFor({ ...first, rss: { path: '', url: '', contentType: '' } }, 'rss').path,
    ).toBe('/api/news/feeds/selected.xml')
  })

  it('OPML 地址默认不加查询串，其余格式追加 format', () => {
    const dir = sampleDirectory()
    expect(newsFeedOpmlPath(dir, 'atom')).toBe('/api/news/feeds.opml')
    expect(newsFeedOpmlPath(dir, 'rss')).toBe('/api/news/feeds.opml?format=rss')
    expect(newsFeedOpmlPath(dir, 'json')).toBe('/api/news/feeds.opml?format=json')
    expect(newsFeedOpmlUrl(dir, 'atom')).toBe('https://www.aizhs.top/api/news/feeds.opml')
    expect(newsFeedOpmlUrl(dir, 'json')).toBe(
      'https://www.aizhs.top/api/news/feeds.opml?format=json',
    )
  })

  it('主题流按官方分组顺序整理并支持关键词过滤', () => {
    const dir = sampleDirectory()
    const all = buildNewsFeedTopicGroups(dir.topics.items)
    expect(all.map((group) => group.label)).toEqual(['公司与模型', '技术方向', '内容类型'])
    const search = buildNewsFeedTopicGroups(dir.topics.items, 'OPENAI')
    expect(search).toHaveLength(1)
    expect(search[0]!.topics.map((topic) => topic.slug)).toEqual(['openai'])
    expect(buildNewsFeedTopicGroups(dir.topics.items, '不存在')).toEqual([])
  })

  it('生成全部流地址清单并随格式切换', () => {
    const dir = sampleDirectory()
    const atom = buildNewsFeedLinkList(dir, 'atom')
    expect(atom).toContain('IHUI AI 资讯订阅地址（Atom 1.0）')
    expect(atom).toContain('精选：https://www.aizhs.top/api/news/feeds/selected.xml')
    expect(atom).toContain(
      '公司与模型 · OpenAI：https://www.aizhs.top/api/news/feeds/topic/openai.xml',
    )
    expect(atom).toContain('精选（全文）：https://www.aizhs.top/api/news/feeds/channel/selected/full.xml')
    const rss = buildNewsFeedLinkList(dir, 'rss')
    expect(rss).toContain('精选：https://www.aizhs.top/api/news/feeds/selected.rss')
    expect(rss).toContain('精选（全文）：https://www.aizhs.top/api/news/feeds/channel/selected/full.rss')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
