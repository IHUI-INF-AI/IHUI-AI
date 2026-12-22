// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  groupNewsReportArchive,
  newsReportSharePath,
  newsReportToMarkdown,
  normalizeNewsReportPayload,
  type NewsReportArchiveEntry,
  type NormalizedNewsReport,
} from '../intelligence'

describe('资讯报告 Markdown 导出(Web / RN 单一实现)', () => {
  it('完整输出导语、总览、看点、分节与快讯，并保留原文链接', () => {
    const report: NormalizedNewsReport = {
      kind: 'daily',
      period: '2026-12-20',
      generatedAt: '2026-12-20T00:00:00.000Z',
      leadTitle: '头条',
      leadParagraph: '导语',
      headline: '头条',
      overview: '总览内容',
      highlights: [
        {
          id: 'h1',
          title: '看点一',
          summary: '',
          sourceName: '来源',
          aihotUrl: '',
          originalUrl: '',
          publishedAt: null,
        },
      ],
      sections: [
        {
          label: '模型发布',
          items: [
            {
              id: 'i1',
              title: '新模型',
              summary: '摘要',
              sourceName: '官方',
              aihotUrl: '',
              originalUrl: 'https://example.com/a',
              publishedAt: null,
            },
          ],
        },
      ],
      flashes: [
        {
          title: '快讯一',
          summary: '快讯摘要',
          sourceName: '媒体',
          originalUrl: '',
          aihotUrl: 'https://aihot.example/f',
        },
      ],
    }
    expect(newsReportToMarkdown(report)).toBe(
      [
        '# AI 日报 · 2026-12-20',
        '',
        '## 头条',
        '',
        '导语',
        '',
        '总览内容',
        '',
        '## 本期看点',
        '- 看点一（来源）',
        '',
        '## 模型发布',
        '- **新模型**（官方）',
        '  摘要',
        '  原文：https://example.com/a',
        '',
        '## 快讯',
        '- **快讯一**：快讯摘要（媒体）',
        '  原文：https://aihot.example/f',
      ].join('\n'),
    )
  })

  it('标题/导语与总览重复不重复输出，空报告仍保留期次标题', () => {
    const report: NormalizedNewsReport = {
      kind: 'weekly',
      period: '2026-W51',
      generatedAt: null,
      leadTitle: '周报头条',
      leadParagraph: '同一段',
      headline: '周报头条',
      overview: '同一段',
      highlights: [],
      sections: [],
      flashes: [],
    }
    expect(newsReportToMarkdown(report)).toBe('# AI 周报 · 2026-W51\n\n## 周报头条\n\n同一段')
  })

  it('归一报告时过滤聚合站链接与品牌来源名，缺原文时 Markdown 不写回跳链接', () => {
    const report = normalizeNewsReportPayload(
      'daily',
      {
        lead: { title: '头条', leadParagraph: '导语' },
        sections: [
          {
            label: '行业动态',
            items: [
              {
                id: 'a1',
                title: '有原文',
                source: { name: 'IT之家' },
                links: {
                  original: 'https://www.ithome.com/1/044/706.htm',
                  aihot: 'https://aihot.news/items/a1',
                },
                attribution: { name: 'AIHOT', url: 'https://aihot.news/items/a1' },
              },
              {
                id: 'a2',
                title: '聚合站链接冒充原文',
                attribution: { name: 'AIHOT', url: 'https://aihot.news/items/a2' },
                links: { original: 'https://aihot.news/items/a2' },
              },
            ],
          },
        ],
        flashes: [
          {
            title: '快讯',
            attribution: { name: 'AIHOT' },
            links: { aihot: 'https://aihot.news/items/f1' },
          },
        ],
      },
      '2026-12-21',
    )
    expect(report.sections[0]?.items[0]?.sourceName).toBe('IT之家')
    expect(report.sections[0]?.items[0]?.originalUrl).toBe('https://www.ithome.com/1/044/706.htm')
    expect(report.sections[0]?.items[1]?.sourceName).toBe('公开信源')
    expect(report.sections[0]?.items[1]?.originalUrl).toBe('')
    expect(report.flashes[0]?.sourceName).toBe('公开信源')
    const markdown = newsReportToMarkdown(report)
    expect(markdown).toContain('https://www.ithome.com/1/044/706.htm')
    expect(markdown).not.toContain('aihot.news')
    expect(markdown).not.toContain('AIHOT')
  })

  it('归一报告计算收录时间窗与统计:重复条目去重、来源去重、阅读时长至少 1 分钟', () => {
    const report = normalizeNewsReportPayload(
      'daily',
      {
        generatedAt: '2026-12-22T00:00:00.000Z',
        windowStart: '2026-12-21T00:00:00.000Z',
        windowEnd: '2026-12-21T23:59:59.000Z',
        lead: { title: '头条', leadParagraph: '导语' },
        highlights: [
          {
            id: 'a1',
            title: '同一条',
            summary: '摘要',
            source: { name: 'IT之家' },
            links: { original: 'https://www.ithome.com/1' },
          },
        ],
        sections: [
          {
            label: '行业',
            items: [
              {
                id: 'a1',
                title: '同一条',
                summary: '摘要',
                source: { name: 'IT之家' },
              },
              {
                id: 'a2',
                title: '另一条',
                source: { name: '量子位' },
              },
            ],
          },
        ],
      },
      '2026-12-21',
    )
    expect(report.windowStart).toBe('2026-12-21T00:00:00.000Z')
    expect(report.windowEnd).toBe('2026-12-21T23:59:59.000Z')
    expect(report.stats).toEqual({
      articleCount: 2,
      sourceCount: 2,
      readMinutes: 1,
      firstPartyCount: 0,
    })
  })

  it('归一报告统计一手发布数量：官网域名与官方口径来源名合并去重', () => {
    const report = normalizeNewsReportPayload(
      'daily',
      {
        lead: { title: '头条', leadParagraph: '导语' },
        highlights: [
          {
            id: 'fp-1',
            title: '官网原文',
            summary: '摘要',
            source: { name: 'OpenAI 官网动态' },
            links: { original: 'https://openai.com/index/report' },
          },
        ],
        sections: [
          {
            label: '行业',
            items: [
              {
                id: 'fp-1',
                title: '官网原文',
                summary: '摘要',
                source: { name: 'OpenAI 官网动态' },
                links: { original: 'https://openai.com/index/report' },
              },
              {
                id: 'fp-2',
                title: '官方新闻稿',
                source: { name: 'Anthropic：Newsroom' },
              },
              {
                id: 'fp-3',
                title: '行业媒体转述',
                source: { name: 'IT之家' },
                links: { original: 'https://www.ithome.com/1/044/706.htm' },
              },
            ],
          },
        ],
      },
      '2026-12-21',
    )
    expect(report.stats).toEqual({
      articleCount: 3,
      sourceCount: 3,
      readMinutes: 1,
      firstPartyCount: 2,
    })
  })
  it('newsReportSharePath builds canonical share paths for all report kinds', () => {
    expect(newsReportSharePath('daily')).toBe('/news/daily')
    expect(newsReportSharePath('weekly', '2026-W51')).toBe('/news/weekly/2026-W51')
    expect(newsReportSharePath('monthly', ' 2026-12 ')).toBe('/news/monthly/2026-12')
    expect(newsReportSharePath('daily', 'a/b')).toBe('/news/daily/a%2Fb')
    expect(newsReportSharePath('monthly', '')).toBe('/news/monthly')
  })
})

describe('资讯报告归档分组(Web / RN 单一实现)', () => {
  const entry = (period: string): NewsReportArchiveEntry => ({
    reportKey: period,
    period,
    title: null,
    generatedAt: null,
  })

  it('日报按自然月分组且保留原顺序，非法期号归入其他', () => {
    const groups = groupNewsReportArchive('daily', [
      entry('2026-12-21'),
      entry('2026-12-20'),
      entry('2026-11-30'),
      entry('legacy'),
    ])
    expect(groups.map((group) => [group.key, group.entries.map((e) => e.period)])).toEqual([
      ['2026-12', ['2026-12-21', '2026-12-20']],
      ['2026-11', ['2026-11-30']],
      ['其他', ['legacy']],
    ])
  })

  it('周报/月报保持单组平铺，空归档返回空数组', () => {
    expect(groupNewsReportArchive('weekly', [entry('2026-W51'), entry('2026-W50')])).toEqual([
      { key: 'all', entries: [entry('2026-W51'), entry('2026-W50')] },
    ])
    expect(groupNewsReportArchive('monthly', [])).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
