// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  NEWS_READING_PREFERENCES_DEFAULT,
  buildNewsArticleMarkdown,
  countNewsReadingStats,
  decodeNewsHtmlEntities,
  newsHtmlToMarkdown,
  newsHtmlToPlainText,
  normalizeNewsReadingPreferences,
  splitNewsReadingSpeechChunks,
} from '../reading'

describe('资讯精读共享模型', () => {
  it('阅读偏好遇到坏数据回落默认档，合法值原样保留', () => {
    expect(normalizeNewsReadingPreferences(null)).toEqual(NEWS_READING_PREFERENCES_DEFAULT)
    expect(
      normalizeNewsReadingPreferences({ fontSize: 'huge', lineHeight: 3, width: 'full' }),
    ).toEqual(NEWS_READING_PREFERENCES_DEFAULT)
    expect(
      normalizeNewsReadingPreferences({ fontSize: 'xl', lineHeight: 'relaxed', width: 'wide' }),
    ).toEqual({ fontSize: 'xl', lineHeight: 'relaxed', width: 'wide' })
  })

  it('富文本转纯文本会去掉脚本噪音、解码实体并保留段落结构', () => {
    const html =
      '<p>第一段&nbsp;<strong>加粗</strong></p><script>alert(1)</script><ul><li>要点 A</li><li>要点 B</li></ul><p>Tom &amp; Jerry &#8212; 结束</p>'
    const plain = newsHtmlToPlainText(html)
    expect(plain).not.toContain('alert')
    expect(plain).toContain('第一段 加粗')
    expect(plain).toContain('- 要点 A')
    expect(plain).toContain('- 要点 B')
    expect(plain).toContain('Tom & Jerry — 结束')
    expect(decodeNewsHtmlEntities('&#x4e2d;&#25991;')).toBe('中文')
  })

  it('富文本转 Markdown 保留标题、链接、强调与列表', () => {
    const md = newsHtmlToMarkdown(
      '<h2>进展</h2><p>查看 <a href="https://example.com/a">原文</a>，这是 <strong>重点</strong>。</p><ul><li>一</li><li>二</li></ul>',
    )
    expect(md).toContain('#### 进展')
    expect(md).toContain('[原文](https://example.com/a)')
    expect(md).toContain('**重点**')
    expect(md).toContain('- 一')
    expect(md).toContain('- 二')
  })

  it('中英文混排统计字数与预计阅读时长，空内容返回 0', () => {
    const stats = countNewsReadingStats('<p>人工智能正在改变世界，AI agents are changing work.</p>')
    expect(stats.cjkChars).toBe(10)
    expect(stats.latinWords).toBe(5)
    expect(stats.wordCount).toBe(15)
    expect(stats.readingMinutes).toBe(1)
    expect(countNewsReadingStats('')).toEqual({
      charCount: 0,
      wordCount: 0,
      cjkChars: 0,
      latinWords: 0,
      readingMinutes: 0,
    })
  })

  it('朗读分段按句号合并短句、切分超长句并限制单段长度', () => {
    expect(splitNewsReadingSpeechChunks('')).toEqual([])
    const chunks = splitNewsReadingSpeechChunks(
      '<p>第一句话很短。第二句话也短！第三句是一段比较长的内容，需要被拆成多段来朗读，避免浏览器一句话读太久导致中断。</p>',
      24,
    )
    expect(chunks.length).toBeGreaterThan(1)
    expect(chunks.every((chunk) => chunk.length <= 24)).toBe(true)
    expect(chunks.join('')).toContain('第一句话很短')
    expect(chunks.join('')).toContain('避免浏览器一句话读太久导致中断')
  })

  it('Markdown 导出包含元信息、摘要、正文、事件与去重标签', () => {
    const md = buildNewsArticleMarkdown(
      {
        id: 'article 1',
        title: 'OpenAI 发布新模型',
        summary: '一句话摘要',
        content: '<p>正文第一段</p><p>正文第二段</p>',
        authorName: '智汇 AI',
        categoryName: '模型',
        originalPublishedAt: '2026-12-20T03:00:00.000Z',
        aiScore: 82,
        isSelected: true,
        recommendReason: '值得关注',
        tags: ['openai', '模型'],
        topicTags: ['openai'],
        sourceUrl: 'https://example.com/post',
        storyPublicId: 'story-1',
      },
      { url: 'https://www.aizhs.top/news/article%201', exportedAt: '2026-12-21T00:00:00.000Z' },
    )
    expect(md.startsWith('# OpenAI 发布新模型')).toBe(true)
    expect(md).toContain('AI 评分：82/100')
    expect(md).toContain('精选资讯')
    expect(md).toContain('站内阅读：https://www.aizhs.top/news/article%201')
    expect(md).toContain('原文链接：https://example.com/post')
    expect(md).toContain('## 摘要\n\n一句话摘要')
    expect(md).toContain('## 推荐理由\n\n值得关注')
    expect(md).toContain('## 正文\n\n正文第一段\n\n正文第二段')
    expect(md).toContain('/news/story/story-1')
    expect(md).toContain('#openai #模型')
    expect(md.match(/#openai/g)?.length).toBe(1)
    expect(md).toContain('导出于 2026-12-21T00:00:00.000Z')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
