// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import { describe, expect, it } from 'vitest'
import {
  applyNewsIssueNarrative,
  buildDailyNewsIssue,
  buildPeriodNewsIssue,
  newsIssuePeriodOf,
  newsIssueRangeMs,
  newsIssueToMarkdown,
  parseNewsIssueNarrative,
  previousNewsIssuePeriod,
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
})