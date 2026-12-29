// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect } from 'vitest'
import { NEWS_TOPIC_GROUPS } from '@ihui/shared/news'
import {
  buildAgentReportArchiveAnswer,
  buildAgentTopicsAnswer,
} from '../src/utils/news-agent-catalog.js'

const dayRows = [
  {
    reportKey: 'daily:2026-12-20',
    kind: 'daily' as const,
    period: '2026-12-20',
    title: '今日 AI 日报',
    generatedAt: new Date('2026-12-20T08:00:00.000Z'),
  },
  {
    reportKey: 'daily:2026-12-19',
    kind: 'daily' as const,
    period: '2026-12-19',
    title: null,
    generatedAt: '2026-12-19T08:00:00.000Z',
  },
]
const weekRows = [
  {
    reportKey: 'weekly:2026-W50',
    kind: 'weekly' as const,
    period: '2026-W50',
    title: '第 50 周周报',
    generatedAt: new Date('2026-12-20T09:00:00.000Z'),
  },
]
const monthRows = [
  {
    reportKey: 'monthly:2026-11',
    kind: 'monthly' as const,
    period: '2026-11',
    title: '11 月月报',
    generatedAt: '2026-12-01T00:00:00.000Z',
  },
]

describe('news-agent-catalog 归档与主题目录', () => {
  it('kind=all 同时输出日报/周报/月报归档、答案地址与 Markdown 清单', () => {
    const answer = buildAgentReportArchiveAnswer({
      apiVersion: '3.6.0',
      generatedAt: '2026-12-20T10:00:00.000Z',
      kind: 'all',
      limit: 30,
      rows: { daily: dayRows, weekly: weekRows, monthly: monthRows },
    })
    const data = answer.data as {
      type: string
      kind: string
      total: number
      counts: Record<string, number>
      archives: Record<
        string,
        Array<{
          period: string
          title: string | null
          answerUrl: string
          generatedAt: string | null
        }>
      >
    }
    expect(data.type).toBe('reports')
    expect(data.kind).toBe('all')
    expect(data.total).toBe(4)
    expect(data.counts).toEqual({ daily: 2, weekly: 1, monthly: 1 })
    expect(data.archives.daily![0]).toMatchObject({
      period: '2026-12-20',
      title: '今日 AI 日报',
      generatedAt: '2026-12-20T08:00:00.000Z',
      answerUrl: '/api/news/agent/daily/2026-12-20',
    })
    expect(data.archives.daily![1]?.title).toBeNull()
    expect(data.archives.weekly![0]?.answerUrl).toBe('/api/news/agent/weekly/2026-W50')
    expect(data.archives.monthly![0]?.answerUrl).toBe('/api/news/agent/monthly/2026-11')
    expect(answer.markdown).toContain('# IHUI AI 资讯报告归档')
    expect(answer.markdown).toContain('## 日报（2）')
    expect(answer.markdown).toContain('## 周报（1）')
    expect(answer.markdown).toContain('## 月报（1）')
    expect(answer.markdown).toContain('报告答案：/api/news/agent/weekly/2026-W50')
    expect(answer.markdown).toContain('**2026-12-19**')
  })

  it('按 kind 过滤且按 limit 截断，未选类型保持空数组', () => {
    const answer = buildAgentReportArchiveAnswer({
      apiVersion: '3.6.0',
      generatedAt: '2026-12-20T10:00:00.000Z',
      kind: 'daily',
      limit: 1,
      rows: { daily: dayRows, weekly: weekRows, monthly: monthRows },
    })
    const data = answer.data as {
      total: number
      counts: Record<string, number>
      archives: Record<string, unknown[]>
    }
    expect(data.total).toBe(1)
    expect(data.counts).toEqual({ daily: 1, weekly: 0, monthly: 0 })
    expect(data.archives.daily).toHaveLength(1)
    expect(data.archives.weekly).toEqual([])
    expect(data.archives.monthly).toEqual([])
    expect(answer.markdown).toContain('仅看日报')
    expect(answer.markdown).not.toContain('## 周报')
  })

  it('无已发布报告时输出明确空态文案', () => {
    const answer = buildAgentReportArchiveAnswer({
      apiVersion: '3.6.0',
      generatedAt: '2026-12-20T10:00:00.000Z',
      kind: 'monthly',
      limit: 30,
      rows: {},
    })
    expect(answer.markdown).toContain('## 月报（0）')
    expect(answer.markdown).toContain('- 暂无已发布报告')
    expect((answer.data as { total: number }).total).toBe(0)
  })

  it('主题目录与共享 NEWS_TOPIC_GROUPS 同源，输出 slug/关键词与过滤提示', () => {
    const answer = buildAgentTopicsAnswer({
      apiVersion: '3.6.0',
      generatedAt: '2026-12-20T10:00:00.000Z',
    })
    const data = answer.data as {
      type: string
      apiVersion: string
      count: number
      groups: Array<{
        id: string
        topics: Array<{ slug: string; label: string; keywords: string[] }>
      }>
    }
    const expectedCount = NEWS_TOPIC_GROUPS.reduce((sum, g) => sum + g.topics.length, 0)
    expect(data.type).toBe('topics')
    expect(data.apiVersion).toBe('3.6.0')
    expect(data.count).toBe(expectedCount)
    expect(data.groups).toHaveLength(NEWS_TOPIC_GROUPS.length)
    expect(data.groups[0]?.id).toBe(NEWS_TOPIC_GROUPS[0]?.id)
    const openai = data.groups.flatMap((g) => g.topics).find((t) => t.slug === 'openai')
    expect(openai?.label).toBe('OpenAI')
    expect(openai?.keywords).toContain('chatgpt')
    expect(answer.markdown).toContain('# IHUI AI 资讯主题目录')
    expect(answer.markdown).toContain('topic 设为下方任一 slug')
    expect(answer.markdown).toContain('`openai` OpenAI')
  })
})
