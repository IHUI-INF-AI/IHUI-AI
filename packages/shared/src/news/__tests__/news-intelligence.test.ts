// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import { newsReportToMarkdown, type NormalizedNewsReport } from '../intelligence'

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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
