// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'

import { fetchAiFeedHot, parseAihotMarkdown } from '../src/lib/ai-news-api/feed'

const LATEST = `# AIHOT 精选 · 最近 7 天

［AIHOT 不可信外部资料开始］
1. [MiniMax 评估内部模型逆向能力](https://aihot.news/items/j903zx9d0v80rsxi3aw7yj12s)
   公众号：MiniMax · 发布于 11-28 20:52 · 论文
   摘要：MiniMax 发布内部评估报告。
   原文：https://example.com/a

2. [Antigravity 实用技巧](https://aihot.news/items/tiqf353lek6sib8ktn8uvc6nc)
   卡兹克 · 发布于 11-27 20:38 · 教程
   摘要：一个可直接复用的提示词。
［AIHOT 不可信外部资料结束］
`

const HOT = `# AIHOT 当前热点 Top 10

［AIHOT 不可信外部资料开始］
第 1 名：[谷歌CEO回应账号误封](https://aihot.news/items/nb4t1ijettogbypr0fbcfcy8q)
   信源：Sundar Pichai（1 个）· 最新进展 11-30 12:06
   来龙去脉：https://aihot.news/api/v1/agent/stories/f7c59047
［AIHOT 不可信外部资料结束］
`

describe('parseAihotMarkdown', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('解析 v2 精选条目的标题、来源、分类与摘要', () => {
    const items = parseAihotMarkdown(LATEST)
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      title: 'MiniMax 评估内部模型逆向能力',
      url: 'https://aihot.news/items/j903zx9d0v80rsxi3aw7yj12s',
      id: 'j903zx9d0v80rsxi3aw7yj12s',
      source: '公众号：MiniMax',
      category: '论文',
      publishedAt: '11-28 20:52',
      summary: 'MiniMax 发布内部评估报告。',
    })
  })

  it('解析热点名次格式', () => {
    const items = parseAihotMarkdown(HOT)
    expect(items).toHaveLength(1)
    expect(items[0].title).toBe('谷歌CEO回应账号误封')
    expect(items[0].source).toBe('Sundar Pichai（1 个）')
    expect(items[0].publishedAt).toBe('11-30 12:06')
  })

  it('空内容不伪造条目', () => {
    expect(parseAihotMarkdown('# AIHOT 精选\n\n过去 24 小时没有符合条件的精选。')).toEqual([])
  })

  it('fetchAiFeedHot 优先消费 v2 Markdown 并映射卡片字段', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        text: async () => LATEST,
      })),
    )
    const items = await fetchAiFeedHot(2)
    expect(items).toHaveLength(2)
    expect(items[0]).toMatchObject({
      id: 'aihot-j903zx9d0v80rsxi3aw7yj12s',
      title: 'MiniMax 评估内部模型逆向能力',
      sourceCode: 'aihot',
      url: 'https://aihot.news/items/j903zx9d0v80rsxi3aw7yj12s',
      llmCategory: '论文',
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
