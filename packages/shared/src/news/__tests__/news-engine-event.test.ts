// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsEngineEventBrief,
  buildNewsEngineEventCoverage,
  buildNewsEngineEventMarkdown,
  buildNewsEngineEventSources,
  formatNewsEngineEventClock,
  formatNewsEngineEventSpan,
  sortNewsEngineEventItems,
} from '../engine-event'
import { buildNewsEngineItems, type NewsEngineCluster, type NewsEngineRawItem } from '../engine'

function raw(overrides: Partial<NewsEngineRawItem>): NewsEngineRawItem {
  return {
    id: Math.random().toString(36).slice(2),
    sourceId: 's-openai',
    sourceName: 'OpenAI News',
    sourceKind: 'rss',
    sourceTier: 'T1',
    participationMode: 'editorial',
    title: 'OpenAI launches GPT-Live-1.2 with real-time voice',
    summary: 'The new model brings natural real-time conversations to ChatGPT and developers.',
    url: 'https://openai.com/index/gpt-live-1-2',
    author: null,
    publishedAt: '2026-12-20T08:00:00.000Z',
    fetchedAt: '2026-12-20T08:05:00.000Z',
    ...overrides,
  }
}

function sampleCluster(): NewsEngineCluster {
  const items = buildNewsEngineItems([
    raw({ id: 't1', publishedAt: '2026-12-20T08:00:00.000Z' }),
    raw({
      id: 't2',
      sourceId: 's-techcrunch',
      sourceName: 'TechCrunch AI',
      sourceTier: 'T2',
      title: 'OpenAI GPT-Live-1.2 brings live video chat to ChatGPT',
      summary: 'OpenAI is rolling out live video chat inside ChatGPT for paid users.',
      url: 'https://techcrunch.com/2026/12/20/openai-gpt-live-video/',
      publishedAt: '2026-12-20T10:30:00.000Z',
    }),
    raw({
      id: 't3',
      sourceId: 's-qbit',
      sourceName: '量子位',
      sourceTier: 'T2',
      title: 'OpenAI GPT-Live-1.2 实测延迟更低',
      summary: '量子位实测新模型语音对话延迟明显下降，并支持视频画面理解。',
      url: 'https://www.qbitai.com/2026/12/gpt-live-test.html',
      publishedAt: '2026-12-20T12:00:00.000Z',
    }),
    raw({
      id: 't4',
      sourceId: 's-hn',
      sourceName: 'Hacker News AI 讨论',
      sourceTier: 'T2',
      participationMode: 'hot_signal',
      title: 'Hacker News discussion on GPT-Live-1.2',
      summary: 'Developers discuss latency and pricing.',
      url: 'https://news.ycombinator.com/item?id=123',
      publishedAt: '2026-12-20T11:00:00.000Z',
    }),
  ])
  return {
    id: 'evt_test',
    title: 'OpenAI launches GPT-Live-1.2 with real-time voice',
    summary: 'The new model brings natural real-time conversations to ChatGPT and developers.',
    representativeUrl: 'https://openai.com/index/gpt-live-1-2',
    representativeSource: 'OpenAI News',
    representativeTier: 'T1',
    sourceCount: 4,
    itemCount: 4,
    hotness: 72,
    heatLabel: '爆发',
    keywords: ['openai', 'gpt-live'],
    firstSeenAt: '2026-12-20T08:00:00.000Z',
    latestAt: '2026-12-20T12:00:00.000Z',
    sources: ['OpenAI News', 'TechCrunch AI', '量子位', 'Hacker News AI 讨论'],
    items,
  }
}

describe('news engine event room model', () => {
  it('统计分档覆盖与来源视角，按信源档位优先排序', () => {
    const cluster = sampleCluster()
    const coverage = buildNewsEngineEventCoverage(cluster)
    expect(coverage).toEqual([
      { tier: 'T1', label: 'T1 一手', sources: 1, items: 1 },
      { tier: 'T1_5', label: 'T1.5 准官方', sources: 0, items: 0 },
      { tier: 'T2', label: 'T2 行业', sources: 3, items: 3 },
    ])

    const sources = buildNewsEngineEventSources(cluster)
    expect(sources).toHaveLength(4)
    expect(sources[0]?.sourceName).toBe('OpenAI News')
    expect(sources[0]?.tier).toBe('T1')
    expect(sources[0]?.bestUrl).toContain('openai.com')
    expect(sources.find((row) => row.sourceName === '量子位')?.bestSummary).toContain('实测')
    expect(sources.every((row) => row.itemCount === 1)).toBe(true)
  })

  it('生成确定性情报摘要并识别最早与最新进展来源', () => {
    const brief = buildNewsEngineEventBrief(sampleCluster())
    expect(brief.sourceCount).toBe(4)
    expect(brief.itemCount).toBe(4)
    expect(brief.editorialCount).toBe(3)
    expect(brief.signalCount).toBe(1)
    expect(brief.multiSource).toBe(true)
    expect(brief.durationMs).toBe(4 * 3_600_000)
    expect(brief.digest).toContain('共有 4 家独立信源发布 4 篇报道')
    expect(brief.digest).toContain('T1 一手 1 家、T2 行业 3 家')
    expect(brief.digest).toContain('OpenAI News 最早报道，量子位 带来最新进展')
    expect(brief.digest).toContain('当前热度 72（爆发）')
    expect(brief.coverage[0]?.sources).toBe(1)
  })

  it('报道时间线支持最新在前与最早在前稳定排序', () => {
    const cluster = sampleCluster()
    expect(sortNewsEngineEventItems(cluster.items, 'latest').map((item) => item.id)).toEqual([
      't3',
      't4',
      't2',
      't1',
    ])
    expect(sortNewsEngineEventItems(cluster.items, 'earliest').map((item) => item.id)).toEqual([
      't1',
      't2',
      't4',
      't3',
    ])
  })

  it('格式化北京时间、持续时长与 Markdown 事件简报', () => {
    expect(formatNewsEngineEventClock('2026-12-20T08:00:00.000Z')).toBe('2026-12-20 16:00')
    expect(formatNewsEngineEventClock(null)).toBe('时间未知')
    expect(formatNewsEngineEventSpan(4 * 3_600_000)).toBe('4 小时')
    expect(formatNewsEngineEventSpan(90 * 60_000)).toBe('1 小时 30 分')
    expect(formatNewsEngineEventSpan(30 * 60_000)).toBe('30 分钟')
    expect(formatNewsEngineEventSpan(26 * 3_600_000)).toBe('1 天 2 小时')
    expect(formatNewsEngineEventSpan(30_000)).toBe('不足 1 小时')

    const markdown = buildNewsEngineEventMarkdown(sampleCluster())
    expect(markdown).toContain('# 事件情报简报：OpenAI launches GPT-Live-1.2')
    expect(markdown).toContain('## 多源覆盖')
    expect(markdown).toContain('- T1 一手：1 家 / 1 篇')
    expect(markdown).toContain('## 信源视角')
    expect(markdown).toContain('[T1 一手] OpenAI News（1 篇')
    expect(markdown).toContain('## 报道时间线（最新在前）')
    expect(markdown).toContain('讨论信号')
    expect(markdown.indexOf('量子位 · OpenAI GPT-Live-1.2 实测延迟更低')).toBeLessThan(
      markdown.indexOf('OpenAI News · OpenAI launches GPT-Live-1.2'),
    )
  })

  it('空事件也能安全降级，不抛出异常', () => {
    const empty: NewsEngineCluster = {
      ...sampleCluster(),
      sourceCount: 0,
      itemCount: 0,
      sources: [],
      items: [],
      firstSeenAt: null,
      latestAt: null,
    }
    const brief = buildNewsEngineEventBrief(empty)
    expect(brief.sourceCount).toBe(0)
    expect(brief.digest).toContain('暂无可用报道条目')
    expect(() => buildNewsEngineEventMarkdown(empty)).not.toThrow()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
