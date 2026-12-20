// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { buildNewsTrends, buildTopicMomentum, beijingDayKey, normalizeNewsTrends } from '../trends'

const NOW = Date.parse('2026-12-20T04:00:00.000Z') // 北京时间 2026-12-20 12:00

const CANDIDATES = [
  {
    title: 'Google 发布 Gemini 3.5',
    summary: '多模态与推理升级',
    authorName: 'Google Blog',
    publishedAt: '2026-12-20T02:00:00.000Z',
    aiScore: 90,
    isSelected: true,
    topicTags: ['google'],
  },
  {
    title: 'OpenAI 推出企业智能体',
    summary: 'Agent 工作流',
    authorName: 'OpenAI',
    publishedAt: '2026-12-19T18:00:00.000Z',
    aiScore: 80,
    isSelected: false,
    topicTags: ['openai', 'agent'],
  },
  {
    title: '某厂商发布存储芯片',
    summary: '与 AI 无关的旧闻',
    authorName: 'Chip News',
    // 北京时间 2026-12-06 23:30，两个周期之外（应被忽略）
    publishedAt: '2026-12-06T15:30:00.000Z',
    aiScore: 99,
    isSelected: true,
    topicTags: [],
  },
  {
    title: 'OpenAI 上周回顾',
    summary: 'Agent 安全进展',
    authorName: 'OpenAI',
    // 北京时间 2026-12-12 10:00，前一个 7 日周期内
    publishedAt: '2026-12-12T02:00:00.000Z',
    aiScore: 70,
    isSelected: true,
    topicTags: ['openai'],
  },
  {
    title: '无时间字段的脏数据',
    summary: '不应进入统计',
    authorName: 'Ghost',
    aiScore: 99,
  },
]

describe('资讯 N 日情报趋势共享模型', () => {
  it('按北京时间自然日分桶，跨 UTC 日期仍归入正确北京时间当天', () => {
    expect(beijingDayKey(Date.parse('2026-12-19T18:00:00.000Z'))).toBe('2026-12-20')
    const result = buildNewsTrends(CANDIDATES, { days: 7, nowMs: NOW })
    expect(result.daily).toHaveLength(7)
    expect(result.daily[0]?.date).toBe('2026-12-14')
    expect(result.daily[6]?.date).toBe('2026-12-20')
    const today = result.daily.find((d) => d.date === '2026-12-20')
    expect(today?.total).toBe(2)
    expect(today?.selected).toBe(1)
    expect(today?.avgScore).toBe(85)
  })

  it('区分本期与前期，统计总数与变化百分比', () => {
    const result = buildNewsTrends(CANDIDATES, { days: 7, nowMs: NOW })
    expect(result.total).toBe(2)
    expect(result.previousTotal).toBe(1)
    expect(result.changePercent).toBe(100)
    expect(result.selectedCount).toBe(1)
    expect(result.activeSources).toBe(2)
    expect(result.avgScore).toBe(85)
    expect(result.hottestDay).toEqual({ date: '2026-12-20', total: 2 })
  })

  it('主题热度按本期计数排序并计算相对前期的升温差值', () => {
    const result = buildNewsTrends(CANDIDATES, { days: 7, nowMs: NOW })
    expect(result.topTopics.map((t) => t.slug)).toContain('google')
    expect(result.topTopics.map((t) => t.slug)).toContain('openai')
    const openai = result.topTopics.find((t) => t.slug === 'openai')
    expect(openai).toMatchObject({ count: 1, previousCount: 1, delta: 0 })
    const google = result.topTopics.find((t) => t.slug === 'google')
    expect(google).toMatchObject({ count: 1, previousCount: 0, delta: 1 })
  })

  it('无前期数据时变化率为 null，不伪造百分比', () => {
    const result = buildNewsTrends([CANDIDATES[0]!], { days: 7, nowMs: NOW })
    expect(result.previousTotal).toBe(0)
    expect(result.changePercent).toBeNull()
    expect(result.topSources[0]?.name).toBe('Google Blog')
  })

  it('支持 14 日与 30 日周期，并把窗口外旧闻留在前一期或忽略', () => {
    const candidates = [
      ...CANDIDATES,
      {
        title: 'OpenAI 十二月中旬发布',
        summary: '14 日周期内、7 日周期外',
        authorName: 'OpenAI',
        // 北京时间 2026-12-10 10:00
        publishedAt: '2026-12-10T02:00:00.000Z',
        aiScore: 75,
        isSelected: false,
        topicTags: ['openai'],
      },
    ]
    const week = buildNewsTrends(candidates, { days: 7, nowMs: NOW })
    const halfMonth = buildNewsTrends(candidates, { days: 14, nowMs: NOW })
    const month = buildNewsTrends(candidates, { days: 30, nowMs: NOW })
    expect(week.total).toBe(2)
    expect(halfMonth.days).toBe(14)
    expect(halfMonth.daily).toHaveLength(14)
    expect(halfMonth.total).toBe(4)
    expect(halfMonth.previousTotal).toBe(1)
    expect(halfMonth.changePercent).toBe(300)
    expect(halfMonth.topTopics.find((t) => t.slug === 'openai')).toMatchObject({
      count: 3,
      previousCount: 0,
      delta: 3,
    })
    expect(month.days).toBe(30)
    expect(month.daily).toHaveLength(30)
    expect(month.total).toBe(5)
    expect(month.changePercent).toBeNull()
  })

  it('主题总览覆盖全部 26 个主题，并带本期计数与最新一条资讯', () => {
    const result = buildNewsTrends(CANDIDATES, { days: 30, nowMs: NOW })
    expect(result.topicCatalog).toHaveLength(26)
    expect(result.topicCatalog.map((t) => t.slug)).toContain('embodied')
    const zero = result.topicCatalog.find((t) => t.slug === 'embodied')
    expect(zero).toMatchObject({ count: 0, delta: 0, latest: null, groupId: 'directions' })
    const openai = result.topicCatalog.find((t) => t.slug === 'openai')
    expect(openai).toMatchObject({
      count: 2,
      previousCount: 0,
      delta: 2,
      groupId: 'companies',
      latest: {
        title: 'OpenAI 推出企业智能体',
        sourceName: 'OpenAI',
        publishedAt: '2026-12-19T18:00:00.000Z',
      },
    })
    expect(openai?.dailyCounts).toHaveLength(30)
    expect(openai?.dailyCounts.reduce((sum, n) => sum + n, 0)).toBe(2)
    expect(openai?.dailyCounts[29]).toBe(1)
    const week = buildNewsTrends(CANDIDATES, { days: 7, nowMs: NOW })
    const weekTopic = week.topicCatalog.find((t) => t.slug === 'openai')
    expect(weekTopic?.dailyCounts).toEqual([0, 0, 0, 0, 0, 0, 1])
  })

  it('主题动量对比最近 3 日与前 3 日，并从逐日序列确定性推导', () => {
    const momentumCandidates = [
      {
        title: 'OpenAI 前窗一条',
        publishedAt: '2026-12-15T02:00:00.000Z',
        topicTags: ['openai'],
      },
      {
        title: 'OpenAI 近三日第一条',
        publishedAt: '2026-12-18T02:00:00.000Z',
        topicTags: ['openai'],
      },
      {
        title: 'OpenAI 近三日第二条',
        publishedAt: '2026-12-19T02:00:00.000Z',
        topicTags: ['openai'],
      },
      {
        title: 'OpenAI 近三日第三条',
        publishedAt: '2026-12-20T02:00:00.000Z',
        topicTags: ['openai'],
      },
    ]
    const result = buildNewsTrends(momentumCandidates, { days: 7, nowMs: NOW })
    const openai = result.topicCatalog.find((t) => t.slug === 'openai')
    expect(openai?.dailyCounts).toEqual([0, 1, 0, 0, 1, 1, 1])
    expect(openai?.momentum).toEqual({
      recentDays: 3,
      recentCount: 3,
      priorCount: 1,
      delta: 2,
      changePercent: 200,
    })
    expect(buildTopicMomentum([0, 0, 0, 0, 0, 0])).toEqual({
      recentDays: 3,
      recentCount: 0,
      priorCount: 0,
      delta: 0,
      changePercent: null,
    })
  })

  it('归一化把缺失的 topicCatalog 回落为全量空目录，并保留合法最新资讯', () => {
    const legacy = normalizeNewsTrends({
      days: 30,
      topTopics: [{ slug: 'google', count: 3, previousCount: 1 }],
      topicCatalog: [
        {
          slug: 'openai',
          count: 4,
          previousCount: 2,
          delta: 2,
          latest: {
            title: 'OpenAI 新模型',
            sourceName: 'OpenAI',
            publishedAt: '2026-12-19T18:00:00.000Z',
          },
          dailyCounts: [1, -2, '3', 1],
        },
        { slug: 'not-a-topic', count: 99 },
      ],
    })
    expect(legacy.topicCatalog).toHaveLength(26)
    expect(legacy.topicCatalog.find((t) => t.slug === 'openai')).toMatchObject({
      count: 4,
      previousCount: 2,
      delta: 2,
      latest: { title: 'OpenAI 新模型', sourceName: 'OpenAI' },
    })
    expect(legacy.topicCatalog.find((t) => t.slug === 'openai')?.dailyCounts).toHaveLength(30)
    expect(legacy.topicCatalog.find((t) => t.slug === 'openai')?.dailyCounts.slice(0, 4)).toEqual([
      1, 0, 0, 1,
    ])
    expect(legacy.topicCatalog.find((t) => t.slug === 'openai')?.momentum).toEqual({
      recentDays: 3,
      recentCount: 0,
      priorCount: 0,
      delta: 0,
      changePercent: null,
    })
    expect(legacy.topicCatalog.find((t) => t.slug === 'google')).toMatchObject({
      count: 3,
      previousCount: 1,
      delta: 2,
      latest: null,
    })
  })

  it('响应归一能吃脏数据并回落安全默认值', () => {
    const normalized = normalizeNewsTrends({
      days: 14,
      total: 12.8,
      previousTotal: -3,
      changePercent: 12.6,
      daily: [{ date: '2026-12-20', total: 3.9 }, { date: 'bad' }, null],
      topTopics: [
        { slug: 'google', count: 2, previousCount: 1 },
        { slug: '', count: 9 },
      ],
      topSources: [
        { name: 'OpenAI', count: 2 },
        { name: '', count: 3 },
      ],
    })
    expect(normalized.days).toBe(14)
    expect(normalized.total).toBe(12)
    expect(normalized.previousTotal).toBe(0)
    expect(normalized.changePercent).toBe(13)
    expect(normalized.daily).toHaveLength(1)
    expect(normalized.daily[0]).toMatchObject({ date: '2026-12-20', label: '12/20', total: 3 })
    expect(normalized.topTopics).toEqual([
      { slug: 'google', label: 'Google', count: 2, previousCount: 1, delta: 1 },
    ])
    expect(normalized.topSources).toEqual([{ name: 'OpenAI', count: 2 }])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
