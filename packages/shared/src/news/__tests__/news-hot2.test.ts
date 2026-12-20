// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildNewsStoryBrief,
  newsHeatSparkChangePct,
  newsHotTopicTrendView,
  newsStoryHeatStats,
  normalizeNewsIntelligence,
  normalizeNewsStoryDetail,
} from '../intelligence'

describe('热点榜 2.0 归一与展示', () => {
  it('保留热力值、涨跌、徽标、参与者、spark 与站内覆盖统计', () => {
    const data = normalizeNewsIntelligence({
      stats: { totalArticles: 10, totalSources: 5, hotTopics: 1 },
      hotMeta: {
        computedAt: '2026-12-20T02:00:00.000Z',
        windowHours: 48,
        algorithm: 'heat-v1-48h-halflife24h',
      },
      hotTopics: [
        {
          rank: 1,
          storyPublicId: 'story-1',
          title: '某模型发布',
          heat: 161,
          trend: 'down',
          trendPct: -20,
          badges: ['surge', 'unknown'],
          participantCount: 40,
          sourceCount: 7,
          participants: [{ sourceId: 's1', name: '某媒体', kind: 'editorial' }],
          spark: [100, null, 120, 140],
          latestTitle: '官方公布定价',
          coverageCount: 3,
          coverageSources: 2,
          maxAiScore: 88,
        },
      ],
    })
    expect(data.hotMeta?.windowHours).toBe(48)
    const topic = data.hotTopics[0]
    expect(topic?.heat).toBe(161)
    expect(topic?.trend).toBe('down')
    expect(topic?.trendPct).toBe(-20)
    expect(topic?.badges).toEqual(['surge'])
    expect(topic?.participants?.[0]?.name).toBe('某媒体')
    expect(topic?.spark).toEqual([100, null, 120, 140])
    expect(topic?.latestTitle).toBe('官方公布定价')
    expect(topic?.coverageCount).toBe(3)
    expect(newsHotTopicTrendView(topic!)).toEqual({
      label: '快速升温',
      tone: 'up',
      pctText: '-20%',
    })
    expect(newsHeatSparkChangePct(topic!.spark)).toBe(40)
  })

  it('老快照缺少富字段时仍可正常归一', () => {
    const data = normalizeNewsIntelligence({
      stats: {},
      hotTopics: [{ rank: 2, title: '旧热点', sourceCount: 3, sourceNames: ['A'] }],
    })
    const topic = data.hotTopics[0]
    expect(topic?.heat).toBeNull()
    expect(topic?.spark).toEqual([])
    expect(topic?.coverageCount).toBe(0)
    expect(data.hotMeta).toBeUndefined()
  })
})

describe('事件页 2.0 富数据归一', () => {
  it('解析热度曲线、为什么热、核心进展、一手信源、主题与实体', () => {
    const story = normalizeNewsStoryDetail({
      publicId: 'story-1',
      title: '事件标题',
      digest: '事件综述',
      topic: {
        rank: 3,
        storyPublicId: 'story-1',
        title: '事件标题',
        heat: 80,
        trend: 'up',
        trendPct: 12,
        badges: ['rising'],
        participantCount: 10,
        sourceCount: 4,
      },
      heat: [
        { hour: '2026-12-19T00:00:00Z', heat: 40, participants: 3 },
        { hour: '2026-12-19T01:00:00Z', heat: 60, participants: 5 },
        { hour: '2026-12-19T02:00:00Z', heat: 80, participants: 8 },
      ],
      whyHot: {
        participants48h: 10,
        newParticipants6h: 4,
        recentReports24h: 6,
        observationComplete: true,
        rank: 3,
      },
      developments: [
        {
          factId: 'f1',
          title: '官方发布',
          firstReportAt: '2026-12-19T00:00:00Z',
          reportCount: 2,
          representative: {
            id: 'r1',
            title: '官方公告',
            summary: '摘要',
            source: { id: 's1', name: '官方', firstParty: true },
            publishedAt: '2026-12-19T00:00:00Z',
          },
        },
      ],
      officialReports: [
        { id: 'o1', title: '官方原文', source: { name: '官方', firstParty: true } },
      ],
      timeline: [{ id: 't1', title: '时间线报道', source: { name: '媒体' } }],
      topics: [{ slug: 'models', name: '模型' }],
      mentions: [{ href: '/x', names: ['OpenAI', 'GPT'] }],
    })
    expect(story?.heatSeries).toHaveLength(3)
    expect(story?.whyHot?.participants48h).toBe(10)
    expect(story?.developments?.[0]?.title).toBe('官方发布')
    expect(story?.officialReports?.[0]?.firstParty).toBe(true)
    expect(story?.topics?.[0]).toEqual({ slug: 'models', name: '模型' })
    expect(story?.mentions?.[0]?.names).toEqual(['OpenAI', 'GPT'])
    expect(story?.reports[0]?.title).toBe('时间线报道')
    const stats = newsStoryHeatStats(story!.heatSeries!)
    expect(stats.current).toBe(80)
    expect(stats.peak).toBe(80)
    expect(stats.pointCount).toBe(3)
    const brief = buildNewsStoryBrief(story!, 'https://aizhs.top/news/story/story-1')
    expect(brief).toContain('## 核心进展')
    expect(brief).toContain('事件综述')
    expect(brief).toContain('https://aizhs.top/news/story/story-1')
  })
})
