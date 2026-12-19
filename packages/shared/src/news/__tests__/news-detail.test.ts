// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { describe, expect, it } from 'vitest'
import { normalizeNewsArticleDetail, normalizeNewsTags } from '../detail'

describe('资讯详情共享模型', () => {
  it('标签归一：逗号串去空白去空项，数组保序去重', () => {
    expect(normalizeNewsTags(' AI, 大模型 , ,AI,Agent ')).toEqual(['AI', '大模型', 'Agent'])
    expect(normalizeNewsTags([' AI ', null, 'Agent', 'AI', 3])).toEqual(['AI', 'Agent'])
    expect(normalizeNewsTags(null)).toEqual([])
    expect(normalizeNewsTags(undefined)).toEqual([])
  })

  it('完整详情行归一并保留有效交互计数', () => {
    const detail = normalizeNewsArticleDetail({
      id: 'n-1',
      title: '标题',
      summary: '摘要',
      content: '<p>正文</p>',
      coverImage: '/cover.png',
      authorName: '作者',
      categoryId: 'cat-1',
      categoryName: 'AI 产业',
      viewCount: 12,
      publishedAt: '2026-12-19T00:00:00.000Z',
      isPinned: true,
      tags: 'AI, Agent',
      likeCount: 3,
      favoriteCount: 4,
      commentCount: 5,
    })
    expect(detail).toEqual({
      id: 'n-1',
      title: '标题',
      summary: '摘要',
      content: '<p>正文</p>',
      coverImage: '/cover.png',
      authorName: '作者',
      categoryId: 'cat-1',
      categoryName: 'AI 产业',
      viewCount: 12,
      publishedAt: '2026-12-19T00:00:00.000Z',
      isPinned: true,
      tags: ['AI', 'Agent'],
      likeCount: 3,
      favoriteCount: 4,
      commentCount: 5,
      aiScore: null,
      recommendReason: null,
      sourceUrl: null,
      originalTitle: null,
      originalPublishedAt: null,
      isSelected: false,
      storyPublicId: null,
      topicTags: [],
    })
  })

  it('后端详情无交互计数时保持缺省，不编造 0', () => {
    const detail = normalizeNewsArticleDetail({ id: 'n-2', title: 'T', content: 'C' })
    expect(detail).not.toBeNull()
    expect(detail && 'likeCount' in detail).toBe(false)
    expect(detail && 'favoriteCount' in detail).toBe(false)
    expect(detail && 'commentCount' in detail).toBe(false)
  })

  it('commentNum 历史字段映射为 commentCount 且 commentCount 优先', () => {
    expect(normalizeNewsArticleDetail({ id: 'n-3', commentNum: 7 })?.commentCount).toBe(7)
    expect(
      normalizeNewsArticleDetail({ id: 'n-4', commentCount: 2, commentNum: 7 })?.commentCount,
    ).toBe(2)
  })

  it('缺省值统一：空串/null 可选文本归 null，缺失计数/负值/非有限值不保留', () => {
    const detail = normalizeNewsArticleDetail({
      id: 'n-5',
      title: 'T',
      summary: '   ',
      content: 'C',
      coverImage: '',
      authorName: null,
      categoryName: undefined,
      viewCount: -3,
      publishedAt: '',
      isPinned: null,
      likeCount: -1,
      favoriteCount: Number.NaN,
      commentNum: Number.POSITIVE_INFINITY,
    })
    expect(detail).toEqual({
      id: 'n-5',
      title: 'T',
      summary: null,
      content: 'C',
      coverImage: null,
      authorName: null,
      categoryId: null,
      categoryName: null,
      viewCount: 0,
      publishedAt: null,
      isPinned: false,
      tags: [],
      aiScore: null,
      recommendReason: null,
      sourceUrl: null,
      originalTitle: null,
      originalPublishedAt: null,
      isSelected: false,
      storyPublicId: null,
      topicTags: [],
    })
  })

  it('缺文章或缺 id 返回 null', () => {
    expect(normalizeNewsArticleDetail(null)).toBeNull()
    expect(normalizeNewsArticleDetail(undefined)).toBeNull()
    expect(normalizeNewsArticleDetail({ title: '无 id' })).toBeNull()
    expect(normalizeNewsArticleDetail({ id: '   ' })).toBeNull()
  })
})
