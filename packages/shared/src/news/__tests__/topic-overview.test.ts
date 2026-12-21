// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: topic-overview-test-20261221

import { describe, expect, it } from 'vitest'
import { emptyNewsTrends, type NewsTrendCatalogTopic, type NewsTrendsPayload } from '../trends'
import { buildNewsTopicOverview } from '../topic-overview'

function topic(
  slug: string,
  patch: Partial<NewsTrendCatalogTopic> = {},
): NewsTrendCatalogTopic {
  return {
    slug,
    label: slug,
    count: 0,
    previousCount: 0,
    delta: 0,
    groupId: '',
    groupLabel: '',
    latest: null,
    dailyCounts: [0, 0, 0, 0, 0, 0, 0],
    momentum: { recentDays: 3, recentCount: 0, priorCount: 0, delta: 0, changePercent: null },
    ...patch,
  }
}

function payload(): NewsTrendsPayload {
  return {
    ...emptyNewsTrends(30),
    topicCatalog: [
      topic('openai', {
        count: 3,
        delta: 1,
        groupId: 'companies',
        groupLabel: '公司与模型',
        latest: { title: 'OpenAI 发布新模型', sourceName: '官网', publishedAt: '2026-12-20T08:00:00Z' },
        momentum: { recentDays: 3, recentCount: 5, priorCount: 4, delta: 1, changePercent: 25 },
      }),
      topic('agent', {
        count: 2,
        delta: 8,
        groupId: 'directions',
        groupLabel: '技术方向',
        latest: { title: 'Agent 新进展', sourceName: '博客', publishedAt: '2026-12-21T08:00:00Z' },
        momentum: { recentDays: 3, recentCount: 9, priorCount: 1, delta: 8, changePercent: 800 },
      }),
    ],
  }
}

describe('主题总览共享模型', () => {
  it('按官方主题目录补全零数据主题，并支持关键词与标签覆盖', () => {
    const groups = buildNewsTopicOverview({
      data: payload(),
      rangeDays: 30,
      keyword: 'agent',
      labelFor: (slug, fallback) => (slug === 'agent' ? '智能体' : fallback),
    })
    expect(groups).toHaveLength(1)
    expect(groups[0]?.id).toBe('directions')
    expect(groups[0]?.topics.map((item) => item.label)).toContain('智能体')
    expect(groups[0]?.topics[0]?.momentum.delta).toBe(8)
  })

  it('升温排序把动量最高的主题排在最前，周期切换更新零数据序列长度', () => {
    const rising = buildNewsTopicOverview({
      data: payload(),
      rangeDays: 7,
      sort: 'rising',
    })
    const directions = rising.find((group) => group.id === 'directions')
    expect(directions?.topics[0]?.slug).toBe('agent')
    const all = rising.flatMap((group) => group.topics)
    expect(all.find((item) => item.slug === 'deepseek')?.dailyCounts).toHaveLength(7)
  })

  it('分组筛选只返回指定分组并应用分组标题覆盖', () => {
    const groups = buildNewsTopicOverview({
      data: payload(),
      rangeDays: 30,
      groupFilter: 'companies',
      groupLabelFor: (_id, fallback) => `${fallback}（自定义）`,
    })
    expect(groups).toHaveLength(1)
    expect(groups[0]?.label).toContain('（自定义）')
    expect(groups[0]?.topics.every((item) => item.groupId === 'companies')).toBe(true)
  })
})