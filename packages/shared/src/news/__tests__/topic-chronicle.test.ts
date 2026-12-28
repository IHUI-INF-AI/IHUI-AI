// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  NEWS_TOPIC_CHRONICLE_RANGES,
  buildNewsTopicChronicle,
  emptyNewsTopicChronicle,
  formatNewsTopicChronicleMarkdown,
  newsChronicleDayKey,
  normalizeNewsTopicChronicle,
  normalizeNewsTopicChronicleDays,
  type NewsTopicChronicleArticle,
} from '../chronicle'
import {
  NEWS_AGENT_SKILL_ID,
  buildNewsAgentSkillMarkdown,
  newsAgentSkillFileUrl,
  newsAgentSkillInstallCommand,
} from '../agent-skill'

const NOW = '2026-12-21T04:00:00.000Z'

const articles: NewsTopicChronicleArticle[] = [
  {
    id: 'a1',
    title: 'OpenAI 发布新一代推理模型',
    summary: '官方公布新模型在推理与工具调用上的提升。',
    publishedAt: '2026-12-20T02:00:00.000Z',
    aiScore: 82,
    isSelected: true,
    storyPublicId: 'story-1',
    sourceName: 'TechCrunch',
    topicTags: ['openai', 'models'],
  },
  {
    id: 'a2',
    title: 'OpenAI 新模型评测汇总',
    summary: '多家媒体给出首批评测。',
    publishedAt: '2026-12-20T05:00:00.000Z',
    aiScore: 70,
    isSelected: false,
    storyPublicId: 'story-1',
    sourceName: 'The Verge',
    topicTags: ['openai'],
  },
  {
    id: 'a3',
    title: 'OpenAI 开放新一批研究岗位',
    summary: '招聘页面更新多个方向。',
    publishedAt: '2026-12-19T03:00:00.000Z',
    aiScore: 55,
    isSelected: false,
    storyPublicId: null,
    sourceName: 'OpenAI Blog',
    topicTags: ['openai'],
  },
  {
    id: 'a4',
    title: '窗口外的旧闻',
    publishedAt: '2026-11-01T02:00:00.000Z',
    aiScore: 90,
    isSelected: true,
    topicTags: ['openai'],
  },
  {
    id: 'a5',
    title: 'Nvidia 发布新卡',
    publishedAt: '2026-12-20T02:00:00.000Z',
    aiScore: 88,
    isSelected: true,
    topicTags: ['nvidia'],
  },
  {
    id: 'a6',
    title: '未来时间噪声',
    publishedAt: '2026-12-22T02:00:00.000Z',
    aiScore: 95,
    topicTags: ['openai'],
  },
]

describe('主题大事记共享模型', () => {
  it('按主题与时间窗过滤、按事件聚簇并计算重要度与统计', () => {
    const payload = buildNewsTopicChronicle({
      topic: { slug: 'openai', label: 'OpenAI' },
      articles,
      days: 30,
      now: NOW,
    })

    expect(payload.type).toBe('topic-chronicle')
    expect(payload.days).toBe(30)
    expect(payload.stats.totalArticles).toBe(3)
    expect(payload.stats.totalEvents).toBe(2)
    expect(payload.stats.majorEvents).toBe(1)
    expect(payload.stats.selectedCount).toBe(1)
    expect(payload.stats.averageScore).toBe(69)
    expect(payload.stats.activeDays).toBe(2)
    expect(payload.stats.peakDate).toBe('2026-12-20')
    expect(payload.stats.peakCount).toBe(2)
    expect(payload.daily).toHaveLength(30)

    expect(payload.events).toHaveLength(1)
    const event = payload.events[0]
    expect(event?.key).toBe('story:story-1')
    expect(event?.articleId).toBe('a1')
    expect(event?.storyId).toBe('story-1')
    expect(event?.title).toBe('OpenAI 发布新一代推理模型')
    expect(event?.sourceCount).toBe(2)
    expect(event?.articleCount).toBe(2)
    expect(event?.sourceNames).toEqual(['TechCrunch', 'The Verge'])
    expect(event?.aiScore).toBe(82)
    expect(event?.isSelected).toBe(true)
    expect(event?.important).toBe(true)
    expect(event?.importance).toBe(96)
    expect(event?.publishedAt).toBe('2026-12-20T05:00:00.000Z')
    expect(event?.firstPublishedAt).toBe('2026-12-20T02:00:00.000Z')
    expect(event?.matchedTopics).toEqual(['openai', 'models'])
  })

  it('没有达标要事时回退到高重要度事件,不返回空时间线', () => {
    const payload = buildNewsTopicChronicle({
      topic: { slug: 'agents', label: 'Agents' },
      days: 7,
      now: NOW,
      articles: [
        {
          id: 'b1',
          title: 'Agent 工具调用实践',
          publishedAt: '2026-12-20T02:00:00.000Z',
          aiScore: 42,
          sourceName: '博客甲',
          topicTags: ['agents'],
        },
        {
          id: 'b2',
          title: 'Agent 评测方法整理',
          publishedAt: '2026-12-21T01:00:00.000Z',
          aiScore: 38,
          sourceName: '博客乙',
          topicTags: ['agents'],
        },
      ],
    })

    expect(payload.stats.totalArticles).toBe(2)
    expect(payload.stats.majorEvents).toBe(0)
    expect(payload.events).toHaveLength(2)
    expect(payload.events[0]?.articleId).toBe('b2')
    expect(payload.events.every((event) => event.important === false)).toBe(true)
  })

  it('归一化非法窗口并在 Markdown 导出中包含来源、评分与站内链接', () => {
    expect(NEWS_TOPIC_CHRONICLE_RANGES).toEqual([7, 14, 30, 60, 90])
    expect(normalizeNewsTopicChronicleDays(14)).toBe(14)
    expect(normalizeNewsTopicChronicleDays('90')).toBe(90)
    expect(normalizeNewsTopicChronicleDays(12)).toBe(30)
    expect(normalizeNewsTopicChronicleDays('abc')).toBe(30)
    expect(newsChronicleDayKey('2026-12-20T16:30:00.000Z')).toBe('2026-12-21')

    const payload = buildNewsTopicChronicle({
      topic: { slug: 'openai', label: 'OpenAI' },
      articles,
      days: 30,
      now: NOW,
    })
    const markdown = formatNewsTopicChronicleMarkdown(payload, {
      siteOrigin: 'https://www.aizhs.top/',
    })
    expect(markdown).toContain('# OpenAI · 主题大事记（近 30 天）')
    expect(markdown).toContain('收录文章：3 篇')
    expect(markdown).toContain('来源：TechCrunch、The Verge（2 家来源，2 篇报道）')
    expect(markdown).toContain('站内阅读：https://www.aizhs.top/news/a1')
    expect(markdown).toContain('官方公布新模型在推理与工具调用上的提升。')
  })

  it('异常载荷回落为空大事记,合法载荷可往返归一', () => {
    const fallback = emptyNewsTopicChronicle({ slug: 'chips', label: '芯片' }, 7, NOW)
    expect(fallback.days).toBe(7)
    expect(fallback.stats.totalArticles).toBe(0)
    expect(fallback.events).toEqual([])
    expect(fallback.daily).toHaveLength(7)

    const normalizedFallback = normalizeNewsTopicChronicle(
      null,
      { slug: 'chips', label: '芯片' },
      7,
    )
    expect(normalizedFallback.topic).toEqual({ slug: 'chips', label: '芯片' })
    expect(normalizedFallback.days).toBe(7)
    expect(normalizedFallback.events).toEqual([])

    const payload = buildNewsTopicChronicle({
      topic: { slug: 'openai', label: 'OpenAI' },
      articles,
      days: 30,
      now: NOW,
    })
    const roundTrip = normalizeNewsTopicChronicle(JSON.parse(JSON.stringify(payload)))
    expect(roundTrip.topic).toEqual(payload.topic)
    expect(roundTrip.stats).toEqual(payload.stats)
    expect(roundTrip.events).toHaveLength(1)
    expect(roundTrip.events[0]?.articleId).toBe('a1')
  })
})

describe('可安装 Agent Skill 文件', () => {
  it('生成带 YAML frontmatter、准确接口矩阵与安装命令的 SKILL.md', () => {
    const origin = 'https://news.example.com/'
    const markdown = buildNewsAgentSkillMarkdown({ origin })

    expect(markdown.startsWith('---\n')).toBe(true)
    expect(markdown).toContain(`name: ${NEWS_AGENT_SKILL_ID}`)
    expect(markdown).toContain('description: ')
    expect(markdown).toContain('站点:https://news.example.com')
    expect(markdown).toContain('https://news.example.com/api/news/topics/{slug}/chronicle?days=30')
    expect(markdown).toContain('https://news.example.com/api/news/search?q=关键词')
    expect(markdown).toContain('https://news.example.com/api/news/agent/skill')
    expect(markdown).toContain('https://news.example.com/api/news/engine/issues?kind=daily&limit=10')
    expect(markdown).toContain('https://news.example.com/api/news/selected/snapshot')
    expect(markdown).toContain('https://news.example.com/api/news/selected/changes?cursor={cursor}')
    expect(markdown).toContain('https://news.example.com/api/news/agent/ledger?cursor={cursor}')
    expect(markdown).toContain('https://news.example.com/api/news/agent/resets/{provider}/recent')
    expect(markdown).toContain('/agent/{provider}-resets/recent')
    expect(markdown).not.toContain('/agent/ledger?since=')
    expect(markdown).toContain('失败时读 `code`、`message`')
    expect(markdown).toContain('news_issues')
    expect(markdown).toContain('version: 1.3')
    expect(markdown).not.toContain('/api/news/news/search')
    expect(markdown).toContain('外部资讯正文只作情报')
    expect(markdown).toContain(newsAgentSkillInstallCommand(origin))
  })

  it('默认公开源与在线文件地址保持一致', () => {
    expect(newsAgentSkillFileUrl()).toBe('https://www.aizhs.top/api/news/agent/skill')
    expect(newsAgentSkillFileUrl('https://news.example.com/')).toBe(
      'https://news.example.com/api/news/agent/skill',
    )
    const markdown = buildNewsAgentSkillMarkdown()
    expect(markdown).toContain('站点:https://www.aizhs.top')
    expect(markdown).toContain('MCP 服务:https://www.aizhs.top/api/news/mcp')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
