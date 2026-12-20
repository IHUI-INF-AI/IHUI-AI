// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  NEWS_SEARCH_RECENT_MAX,
  buildNewsSearchAnswerHref,
  emptyNewsSearchResponse,
  normalizeNewsSearchQuery,
  normalizeNewsSearchResponse,
  parseNewsSearchRecent,
  scoreNewsSearchText,
  withNewsSearchRecent,
} from '../search'

describe('news search shared model', () => {
  it('标题命中权重高于正文，全文命中可被识别', () => {
    const now = Date.parse('2026-12-21T08:00:00.000Z')
    const titleHit = scoreNewsSearchText(
      'OpenAI',
      { title: 'OpenAI 发布新模型', content: '正文没有关键词', aiScore: 80 },
      now,
    )
    const contentHit = scoreNewsSearchText(
      'OpenAI',
      { title: '一条普通新闻', content: '正文提到 OpenAI 的新进展', aiScore: 80 },
      now,
    )
    expect(titleHit.score).toBeGreaterThan(contentHit.score)
    expect(titleHit.matchedIn).toContain('title')
    expect(contentHit.matchedIn).toContain('content')
  })

  it('多词查询、主题标签、推荐理由与时效加分均参与评分', () => {
    const now = Date.parse('2026-12-21T08:00:00.000Z')
    const result = scoreNewsSearchText(
      'Claude 编程',
      {
        title: 'Claude 编程能力更新',
        summary: '面向开发者的新版本',
        topicTags: ['anthropic', 'coding', '编程'],
        recommendReason: '官方一手发布',
        aiScore: 90,
        publishedAt: '2026-12-20T10:00:00.000Z',
      },
      now,
    )
    expect(result.score).toBeGreaterThan(150)
    expect(result.matchedIn).toContain('title')
    expect(result.matchedIn).toContain('topicTags')
    expect(scoreNewsSearchText('不存在的词', { title: 'OpenAI' }, now).score).toBe(0)
  })

  it('查询归一化限制长度并压缩空白', () => {
    expect(normalizeNewsSearchQuery('  大模型   发布  ')).toBe('大模型 发布')
    expect(normalizeNewsSearchQuery('x'.repeat(300)).length).toBe(100)
    expect(normalizeNewsSearchQuery('   ')).toBe('')
  })

  it('最近搜索去重置顶并限制数量', () => {
    let recent: string[] = []
    for (let i = 0; i < NEWS_SEARCH_RECENT_MAX + 3; i += 1) {
      recent = withNewsSearchRecent(recent, `query-${i}`)
    }
    expect(recent.length).toBe(NEWS_SEARCH_RECENT_MAX)
    recent = withNewsSearchRecent(recent, 'QUERY-3')
    expect(recent[0]).toBe('QUERY-3')
    expect(recent.filter((item) => item.toLowerCase() === 'query-3')).toHaveLength(1)
    expect(parseNewsSearchRecent(JSON.stringify([' a ', 'A', '', 3, 'b']))).toEqual(['a', 'b'])
    expect(parseNewsSearchRecent('not-json')).toEqual([])
  })

  it('响应归一化容忍缺字段并计算总数', () => {
    const normalized = normalizeNewsSearchResponse({
      query: 'agent',
      tookMs: 12,
      counts: { articles: 2, stories: 1, topics: 1, reports: 0, sources: 0 },
      articles: [{ id: 'a1', title: 'Agent 更新', topicTags: ['agent'], matchedIn: ['title'] }],
      stories: [],
      topics: [{ slug: 'agent', label: 'Agent 智能体' }],
      reports: [],
      sources: [],
    })
    expect(normalized.total).toBe(4)
    expect(normalized.articles[0]?.title).toBe('Agent 更新')
    expect(normalized.answerHref).toBe('/news?search=agent')
    expect(emptyNewsSearchResponse(' ').answerHref).toBeNull()
    expect(buildNewsSearchAnswerHref('Claude 编程')).toBe('/news?search=Claude%20%E7%BC%96%E7%A8%8B')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
