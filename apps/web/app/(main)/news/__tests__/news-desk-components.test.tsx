// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, render, screen } from '@testing-library/react'
import type { NewsHotTopic } from '@ihui/shared/news'
import { NewsRichDigest } from '../NewsRichDigest'
import { HotTopicsList } from '../HotTopicsList'
import { NewsHotBoard } from '../NewsHotBoard'
import { AiNewsCard } from '../ai-world/AiNewsCard'
import type { AiWorldItem } from '../ai-world/types'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, vars?: Record<string, unknown>) =>
    vars ? `${key}:${JSON.stringify(vars)}` : key,
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))

const topic: NewsHotTopic = {
  id: '1',
  storyPublicId: 'story-abc',
  externalItemId: 'item-1',
  rank: 1,
  title: 'OpenAI 发布新一代推理模型',
  summary: '多源报道聚焦推理能力提升',
  sourceName: 'OpenAI',
  originalUrl: 'https://example.com/original',
  sourceCount: 6,
  signalCount: 8,
  participantCount: 4,
  sourceNames: ['OpenAI', 'The Verge', 'Reuters'],
  latestAt: '2026-12-20T01:00:00.000Z',
  articleId: 'article-1',
  articleSummary: null,
}

const item: AiWorldItem = {
  id: 'news-1',
  kind: 'news',
  categoryId: null,
  title: 'Anthropic 发布新模型',
  summary: '模型在长上下文与工具调用上大幅提升',
  url: 'https://example.com/item',
  coverImage: 'https://cdn.example.com/cover.jpg',
  source: 'Anthropic',
  sourceUrl: null,
  publishedAt: new Date(Date.now() - 10 * 60_000).toISOString(),
  fetchedAt: null,
  metadata: {
    sourceName: 'Anthropic',
    newsCategoryLabel: '模型',
    score: 91,
    reason: '首次公开新架构细节，信息增量高',
    selected: true,
    originalUrl: 'https://example.com/item',
    storyPublicId: 'story-xyz',
  },
  viewCount: 0,
  likeCount: 0,
  trendingScore: null,
  trendingMetrics: null,
  trendingUpdatedAt: null,
}

afterEach(cleanup)

describe('资讯板块组件', () => {
  it('NewsRichDigest 解析 Markdown 标题、加粗、列表与段落', () => {
    const { container } = render(
      <NewsRichDigest
        content={'## 事件综述\n\n**核心** 变化\n\n- 第一条\n- 第二条\n\n1. 顺序一'}
      />,
    )
    expect(screen.getByRole('heading', { name: '事件综述' })).toBeTruthy()
    expect(container.querySelector('strong')?.textContent).toBe('核心')
    expect(container.querySelectorAll('ul > li')).toHaveLength(2)
    expect(container.querySelectorAll('ol > li')).toHaveLength(1)
  })

  it('HotTopicsList 展示热度分级并链接到站内事件页', () => {
    render(<HotTopicsList topics={[topic]} />)
    expect(screen.getByText('升')).toBeTruthy()
    expect(screen.getByText('7,240')).toBeTruthy()
    expect(screen.getByText(/6\s*家来源/)).toBeTruthy()
    const link = screen.getByRole('link')
    expect(link.getAttribute('href')).toBe('/news/story/story-abc')
    expect(link.textContent).toContain('OpenAI 发布新一代推理模型')
  })

  it('NewsHotBoard 标题指向事件脉络页并展示热度', () => {
    render(<NewsHotBoard topics={[topic]} isLoading={false} error={null} onRetry={() => {}} />)
    const links = screen.getAllByRole('link')
    expect(links.some((a) => a.getAttribute('href') === '/news/story/story-abc')).toBe(true)
    expect(screen.getByText(/热度/)).toBeTruthy()
  })

  it('AiNewsCard 直连远程原图并展示 AI 评分、推荐理由与事件入口', () => {
    const { container } = render(<AiNewsCard item={item} />)
    expect(container.querySelector('img')?.getAttribute('src')).toContain(
      'https://cdn.example.com/cover.jpg',
    )
    expect(screen.getByText('AI 91')).toBeTruthy()
    expect(screen.getByText(/推荐理由/)).toBeTruthy()
    expect(screen.getByText(/首次公开新架构细节/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /事件脉络/ }).getAttribute('href')).toBe(
      '/news/story/story-xyz',
    )
    expect(screen.getByRole('link', { name: /阅读全文/ }).getAttribute('href')).toBe(
      '/news/ai-world/news-1',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
