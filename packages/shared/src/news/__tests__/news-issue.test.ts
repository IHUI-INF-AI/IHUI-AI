// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import { describe, expect, it } from 'vitest'
import {
  NEWS_ISSUE_DAILY_MAX_FLASHES,
  applyNewsIssueNarrative,
  buildDailyNewsIssue,
  buildPeriodNewsIssue,
  newsIssuePeriodOf,
  newsIssueRangeMs,
  newsIssueToMarkdown,
  normalizeNewsEngineIssue,
  parseNewsIssueNarrative,
  previousNewsIssuePeriod,
  validateNewsIssueNarrative,
  type NewsIssueCandidate,
} from '../issue'

function candidate(overrides: Partial<NewsIssueCandidate> & { id: string; title: string }): NewsIssueCandidate {
  return {
    summary: '摘要',
    url: `https://example.com/${overrides.id}`,
    sourceName: 'InfoQ',
    sourceTier: 'T2',
    score: 82,
    selected: true,
    publishedAt: '2026-12-21T02:00:00.000Z',
    clusterId: overrides.id,
    ...overrides,
  }
}

describe('news issue auto publication', () => {
  it('按北京时间日期归期并给同一事件只保留一条报道', () => {
    expect(newsIssuePeriodOf('daily', '2026-12-21T16:30:00.000Z')).toBe('2026-12-22')
    const range = newsIssueRangeMs('daily', '2026-12-21')
    expect(range?.start).toBe(Date.parse('2026-12-20T16:00:00.000Z'))
    const issue = buildDailyNewsIssue(
      [
        candidate({ id: 'a', title: 'OpenAI 发布 GPT-6 模型', score: 88, clusterId: 'gpt6' }),
        candidate({ id: 'b', title: 'OpenAI 发布 GPT-6 模型：百万上下文', score: 90, clusterId: 'gpt6', sourceName: '量子位' }),
        candidate({ id: 'c', title: '某芯片公司完成 10 亿融资', score: 84, clusterId: 'fund', sourceName: '钛媒体' }),
        candidate({ id: 'old', title: '昨天的旧闻', score: 95, publishedAt: '2026-12-19T02:00:00.000Z' }),
      ],
      { period: '2026-12-21' },
    )
    expect(issue.itemCount).toBe(2)
    expect(issue.sections.flatMap((s) => s.items).some((item) => item.id === 'old')).toBe(false)
    expect(issue.sections.flatMap((s) => s.items).filter((item) => item.title.includes('GPT-6'))).toHaveLength(1)
    expect(issue.title).toContain('2026-12-21')
  })

  it('周报从多期日报汇编并标记持续跟踪事件', () => {
    expect(newsIssuePeriodOf('weekly', '2026-12-21T02:00:00.000Z')).toBe('2026-W52')
    expect(previousNewsIssuePeriod('daily', new Date('2026-12-21T08:00:00+08:00'))).toBe('2026-12-20')
    const day1 = buildDailyNewsIssue(
      [candidate({ id: 'a', title: 'OpenAI 发布 GPT-6 模型', score: 88, publishedAt: '2026-12-21T02:00:00.000Z' })],
      { period: '2026-12-21' },
    )
    const day2 = buildDailyNewsIssue(
      [
        candidate({ id: 'a', title: 'OpenAI 发布 GPT-6 模型', score: 88, publishedAt: '2026-12-22T02:00:00.000Z' }),
        candidate({ id: 'b', title: '某芯片公司完成 10 亿融资', score: 84, publishedAt: '2026-12-22T03:00:00.000Z' }),
      ],
      { period: '2026-12-22' },
    )
    const weekly = buildPeriodNewsIssue('weekly', '2026-W52', [day1, day2])
    expect(weekly.itemCount).toBe(2)
    const ongoing = weekly.sections.find((s) => s.key === 'ongoing')
    expect(ongoing?.items.some((item) => item.title.includes('GPT-6'))).toBe(true)
  })

  it('模型总述解析与栏目导读合并后输出 Markdown', () => {
    const issue = buildDailyNewsIssue(
      [candidate({ id: 'a', title: 'OpenAI 发布 GPT-6 模型', score: 88 })],
      { period: '2026-12-21' },
    )
    const narrative = parseNewsIssueNarrative(
      '```json\n{"overview":"今日焦点是 GPT-6。","sectionIntros":{"headlines":"头条导读"}}\n```',
    )
    expect(narrative).not.toBeNull()
    const applied = applyNewsIssueNarrative(issue, narrative!, 'test/model')
    expect(applied.model).toBe('test/model')
    expect(applied.sections[0]?.intro).toBe('头条导读')
    const markdown = newsIssueToMarkdown(applied)
    expect(markdown).toContain('# AI 情报日报 · 2026-12-21')
    expect(markdown).toContain('今日焦点是 GPT-6。')
  })

  it('最近 7 期已报事件不重复，只有官方一手或 4 家以上独立来源的新进展才允许跟进', () => {
    const day1 = buildDailyNewsIssue(
      [
        candidate({
          id: 'd1',
          title: 'OpenAI 发布 GPT-6 模型',
          score: 90,
          sourceTier: 'T1',
          clusterId: 'evt-gpt6',
          publishedAt: '2026-12-20T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-20' },
    )
    const repeated = buildDailyNewsIssue(
      [
        candidate({
          id: 'd2-plain',
          title: 'OpenAI 发布 GPT-6 模型：媒体复述',
          url: 'https://example.com/repeat',
          score: 95,
          clusterId: 'evt-gpt6',
          publishedAt: '2026-12-21T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-21', previousIssues: [day1] },
    )
    expect(repeated.itemCount).toBe(0)
    expect(repeated.flashes).toHaveLength(0)

    const weakProgress = buildDailyNewsIssue(
      [
        candidate({
          id: 'd2-weak',
          title: 'OpenAI 发布 GPT-6 模型：小进展',
          score: 95,
          clusterId: 'evt-gpt6',
          isProgress: true,
          clusterSourceCount: 2,
          publishedAt: '2026-12-21T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-21', previousIssues: [day1] },
    )
    expect(weakProgress.itemCount).toBe(0)

    const strongProgress = buildDailyNewsIssue(
      [
        candidate({
          id: 'd2-strong',
          title: 'OpenAI 发布 GPT-6 模型：正式开放 API',
          url: 'https://example.com/progress',
          score: 95,
          clusterId: 'evt-gpt6',
          isProgress: true,
          clusterSourceCount: 4,
          publishedAt: '2026-12-21T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-21', previousIssues: [day1] },
    )
    expect(strongProgress.itemCount).toBe(1)
    expect(strongProgress.sections[0]?.items[0]?.reason).toContain('新进展')

    const officialProgress = buildDailyNewsIssue(
      [
        candidate({
          id: 'd2-official',
          title: 'OpenAI 发布 GPT-6 模型：官方更新',
          score: 88,
          sourceTier: 'T1',
          clusterId: 'evt-gpt6',
          isProgress: true,
          clusterSourceCount: 1,
          publishedAt: '2026-12-21T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-21', previousIssues: [day1] },
    )
    expect(officialProgress.itemCount).toBe(1)
  })

  it('正文同源最多 2 条，超出进入快讯且快讯最多 10 条', () => {
    const many = Array.from({ length: 18 }, (_, index) =>
      candidate({
        id: `s${index}`,
        title: `同一媒体第 ${index} 条 AI 动态`,
        score: 95 - index,
        sourceName: '同一媒体',
        clusterId: `cluster-${index}`,
      }),
    )
    const issue = buildDailyNewsIssue(many, { period: '2026-12-21' })
    const main = issue.sections.flatMap((section) => section.items)
    expect(main).toHaveLength(2)
    expect(issue.itemCount).toBe(2)
    expect(issue.flashes).toHaveLength(NEWS_ISSUE_DAILY_MAX_FLASHES)
    expect(main.every((item) => item.sourceName === '同一媒体')).toBe(true)
    expect(issue.flashes.every((item) => item.sourceName === '同一媒体')).toBe(true)

    const distinctSources = Array.from({ length: 15 }, (_, index) =>
      candidate({
        id: `d${index}`,
        title: `第 ${index} 家信源发布新模型`,
        score: 95 - index,
        sourceName: `信源 ${index}`,
        clusterId: `source-${index}`,
      }),
    )
    const split = buildDailyNewsIssue(distinctSources, { period: '2026-12-21' })
    expect(split.itemCount).toBe(12)
    expect(split.flashes).toHaveLength(3)
    const markdown = newsIssueToMarkdown(split)
    expect(markdown).toContain('## 快讯')
    expect(markdown).toContain('信源 12')
  })

  it('周报按事件聚簇合并不同网址，并累计持续天数与版面权重', () => {
    const day1 = buildDailyNewsIssue(
      [
        candidate({
          id: 'a1',
          title: 'OpenAI 发布 GPT-6 模型',
          url: 'https://example.com/a1',
          score: 80,
          clusterId: 'evt-week',
          publishedAt: '2026-12-21T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-21' },
    )
    const day2 = buildDailyNewsIssue(
      [
        candidate({
          id: 'a2',
          title: 'OpenAI 发布 GPT-6 模型：更新',
          url: 'https://example.com/a2',
          score: 90,
          clusterId: 'evt-week',
          isProgress: true,
          publishedAt: '2026-12-22T02:00:00.000Z',
        }),
      ],
      { period: '2026-12-22' },
    )
    const weekly = buildPeriodNewsIssue('weekly', '2026-W52', [day1, day2])
    expect(weekly.itemCount).toBe(1)
    const item = weekly.sections.flatMap((section) => section.items)[0]
    expect(item?.recurring).toBe(true)
    expect(item?.appearances).toBe(2)
    expect(item?.title).toContain('更新')
    expect(item?.reason).toContain('2 期日报')
  })

  it('模型总述/导读出现清单外机构、产品或显著数字时整段回退', () => {
    const issue = buildDailyNewsIssue(
      [
        candidate({
          id: 'a',
          title: 'OpenAI 发布 GPT-6 模型',
          summary: 'OpenAI 宣布新模型开放 100 万上下文。',
          score: 88,
        }),
      ],
      { period: '2026-12-21' },
    )
    const originalOverview = issue.overview
    const checked = validateNewsIssueNarrative(issue, {
      overview: 'Anthropic 发布 Claude 9 并融资 500 亿美元，行业格局生变。',
      sectionIntros: { headlines: 'OpenAI 新模型值得关注。' },
    })
    expect(checked.overview).toBe(originalOverview)
    expect(checked.rejected.some((reason) => reason.startsWith('overview:'))).toBe(true)
    expect(checked.sectionIntros.headlines).toContain('OpenAI')

    const applied = applyNewsIssueNarrative(
      issue,
      {
        overview: 'Anthropic 发布 Claude 9 并融资 500 亿美元。',
        sectionIntros: { headlines: 'OpenAI 新模型值得关注。' },
      },
      'test/model',
    )
    expect(applied.overview).toBe(originalOverview)
    expect(applied.sections[0]?.intro).toContain('OpenAI')

    const accepted = validateNewsIssueNarrative(issue, {
      overview: '今日焦点是 GPT-6，上下文达到 100 万。',
      sectionIntros: {},
    })
    expect(accepted.overview).toBe('今日焦点是 GPT-6，上下文达到 100 万。')
    expect(accepted.rejected).toHaveLength(0)
  })

  it('持久化 payload 兼容旧版无快讯字段并保留聚簇编号', () => {
    const issue = buildDailyNewsIssue(
      [candidate({ id: 'a', title: 'OpenAI 发布 GPT-6 模型', score: 88, clusterId: 'evt-a' })],
      { period: '2026-12-21' },
    )
    const restored = normalizeNewsEngineIssue(JSON.parse(JSON.stringify(issue)))
    expect(restored?.flashes).toEqual([])
    expect(restored?.sections[0]?.items[0]?.clusterId).toBe('evt-a')
    const legacy = normalizeNewsEngineIssue({ ...JSON.parse(JSON.stringify(issue)), flashes: undefined })
    expect(legacy?.flashes).toEqual([])
  })
})