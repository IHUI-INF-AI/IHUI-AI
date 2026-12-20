// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsEngineClusters,
  buildNewsEngineItems,
  canonicalNewsEngineUrl,
  cleanNewsEngineSummary,
  normalizeNewsEngineOverview,
  scoreNewsEngineItem,
  stableNewsEngineHash,
  type NewsEngineRawItem,
} from '../engine'

const NOW = Date.parse('2026-12-20T12:00:00.000Z')

function raw(overrides: Partial<NewsEngineRawItem>): NewsEngineRawItem {
  return {
    id: Math.random().toString(36).slice(2),
    sourceId: 's-openai',
    sourceName: 'OpenAI News',
    sourceKind: 'rss',
    sourceTier: 'T1',
    participationMode: 'editorial',
    title: 'OpenAI launches GPT-Live-1.2 with full-duplex voice',
    summary: 'The new model brings natural real-time conversations to ChatGPT.',
    url: 'https://openai.com/index/gpt-live-1-2',
    author: null,
    publishedAt: '2026-12-20T10:00:00.000Z',
    fetchedAt: '2026-12-20T11:00:00.000Z',
    ...overrides,
  }
}

describe('news engine shared model', () => {
  it('规范化 URL、哈希稳定且摘要清洗掉“点击查看原文”这类模板文案', () => {
    expect(canonicalNewsEngineUrl('https://www.OpenAI.com/news/?utm_source=x#top')).toBe(
      'https://openai.com/news',
    )
    expect(stableNewsEngineHash('a')).toBe(stableNewsEngineHash('a'))
    expect(stableNewsEngineHash('a')).not.toBe(stableNewsEngineHash('b'))
    expect(cleanNewsEngineSummary('<p>点击查看原文&gt;</p>')).toBe('')
    expect(cleanNewsEngineSummary('<p>OpenAI 发布新模型，支持实时语音对话。</p>')).toBe(
      'OpenAI 发布新模型，支持实时语音对话。',
    )
  })

  it('透明评分：高质量行业稿可达到精选线，低信息量与 hot_signal 不入选', () => {
    const high = scoreNewsEngineItem({
      title: 'OpenAI 发布 GPT-6.3，API 价格下降 50%',
      summary:
        'OpenAI 今天发布 GPT-6.3，带来更长的上下文、更低的延迟，并向所有开发者开放工具调用。',
      sourceTier: 'T2',
    })
    expect(high.score).toBeGreaterThanOrEqual(82)
    expect(high.selected).toBe(true)
    expect(high.reason).toContain('含明确动作')

    const low = scoreNewsEngineItem({
      title: '欢迎参加本周社区活动',
      summary: '点击查看',
      sourceTier: 'T2',
    })
    expect(low.selected).toBe(false)

    const signal = scoreNewsEngineItem({
      title: 'OpenAI launches GPT-Live-1.2',
      summary: 'A discussion thread on Hacker News.',
      sourceTier: 'T2',
      participationMode: 'hot_signal',
    })
    expect(signal.selected).toBe(false)
    expect(signal.score).toBe(0)
    expect(signal.reason).toContain('热度讨论信号')
  })

  it('事件聚簇：同一 URL 跨信源合并、实体重合可聚簇，hot_signal 只在同 URL 时并入', () => {
    const items = buildNewsEngineItems([
      raw({}),
      raw({
        id: 'b',
        sourceId: 's-media',
        sourceName: 'TechCrunch AI',
        sourceTier: 'T2',
        title: 'OpenAI GPT-Live-1.2 brings live video chat to ChatGPT',
        summary: 'OpenAI is rolling out live video chat inside ChatGPT.',
        url: 'https://techcrunch.com/2026/12/20/openai-live-video-chat/',
      }),
      raw({
        id: 'c',
        sourceId: 's-hn',
        sourceName: 'Hacker News AI 讨论',
        sourceTier: 'T2',
        participationMode: 'hot_signal',
        title: 'OpenAI GPT-Live discussion',
        url: 'https://news.ycombinator.com/item?id=1',
      }),
      raw({
        id: 'd',
        sourceId: 's-syndicated',
        sourceName: '转发媒体',
        sourceTier: 'T2',
        title: 'OpenAI launches GPT-Live-1.2',
        url: 'https://openai.com/index/gpt-live-1-2?utm_source=syndicated',
      }),
    ])

    const clusters = buildNewsEngineClusters(items, { now: NOW })
    expect(clusters).toHaveLength(1)
    expect(clusters[0]?.sourceCount).toBe(3)
    expect(clusters[0]?.itemCount).toBe(3)
    expect(clusters[0]?.hotness).toBeGreaterThan(30)
    expect(clusters[0]?.sources).toContain('OpenAI News')
    expect(clusters[0]?.sources).toContain('TechCrunch AI')
    expect(clusters[0]?.items.some((item) => item.participationMode === 'hot_signal')).toBe(false)

    const withSameUrlSignal = buildNewsEngineItems([
      raw({}),
      raw({
        id: 'sig',
        sourceId: 's-hn',
        sourceName: 'Hacker News AI 讨论',
        sourceTier: 'T2',
        participationMode: 'hot_signal',
        title: 'HN discussion: GPT-Live-1.2',
        url: 'https://openai.com/index/gpt-live-1-2?utm_medium=hn',
      }),
    ])
    const merged = buildNewsEngineClusters(withSameUrlSignal, { now: NOW })
    expect(merged[0]?.sourceCount).toBe(2)
    expect(merged[0]?.items).toHaveLength(2)
  })

  it('总览归一：容错缺字段并把接口数据转成稳定结构', () => {
    const overview = normalizeNewsEngineOverview({
      generatedAt: '2026-12-20T12:00:00.000Z',
      stats: { sources: 1, enabledSources: 1, items: 1, editorialItems: 1, selectedItems: 1 },
      sources: [
        { id: 's1', name: 'OpenAI News', kind: 'rss', tier: 'T1', participationMode: 'editorial' },
      ],
      clusters: [{ id: 'c1', title: '事件一', items: [{ id: 'i1', title: '条目' }] }],
      latest: [{ id: 'i1', title: '条目', score: 90, selected: true }],
    })
    expect(overview).not.toBeNull()
    expect(overview?.stats.sources).toBe(1)
    expect(overview?.sources[0]?.tier).toBe('T1')
    expect(overview?.clusters[0]?.items[0]?.score).toBe(0)
    expect(normalizeNewsEngineOverview(null)).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
