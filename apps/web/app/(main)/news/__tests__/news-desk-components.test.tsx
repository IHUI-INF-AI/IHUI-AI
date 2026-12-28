// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { NewsHotTopic } from '@ihui/shared/news'
import { NewsRichDigest } from '../NewsRichDigest'
import { HotTopicsList } from '../HotTopicsList'
import { NewsHotBoard } from '../NewsHotBoard'
import { NewsDeskNav } from '../NewsDeskNav'
import { NewsTopicsDesk } from '../desks/NewsTopicsDesk'
import { AiNewsCard } from '../ai-world/AiNewsCard'
import type { AiWorldItem } from '../ai-world/types'

const hookState = vi.hoisted(() => ({ days: 30 }))

vi.mock('next/navigation', () => ({
  usePathname: () => '/news/topics',
}))
vi.mock('@ihui/shared/hooks/use-news-trends', () => ({
  useNewsTrends: (days: number) => {
    hookState.days = days
    return {
      data: {
        total: 12,
        changePercent: 20,
        topicCatalog: [
          {
            slug: 'openai',
            label: 'OpenAI',
            count: 5,
            previousCount: 2,
            delta: 3,
            groupId: 'companies',
            groupLabel: '公司与模型',
            latest: {
              title: 'OpenAI 发布新模型',
              sourceName: 'OpenAI',
              publishedAt: '2026-12-20T00:00:00.000Z',
            },
            dailyCounts: [0, 1, 0, 2, 1, 0, 1],
            momentum: {
              recentDays: 3,
              recentCount: 2,
              priorCount: 1,
              delta: 1,
              changePercent: 100,
            },
          },
          {
            slug: 'google',
            label: 'Google',
            count: 2,
            previousCount: 0,
            delta: 2,
            groupId: 'companies',
            groupLabel: '公司与模型',
            latest: {
              title: 'Google 发布新模型',
              sourceName: 'Google',
              publishedAt: '2026-12-19T00:00:00.000Z',
            },
            dailyCounts: [0, 0, 1, 0, 0, 1, 0],
            momentum: {
              recentDays: 3,
              recentCount: 4,
              priorCount: 0,
              delta: 4,
              changePercent: null,
            },
          },
        ],
      },
      isLoading: false,
      error: null,
      refresh: vi.fn(),
    }
  },
}))

vi.mock('next-intl', async () => {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const messages = JSON.parse(
    fs.readFileSync(
      path.resolve(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'),
      'utf8',
    ),
  ) as Record<string, unknown>
  const read = (key: string): string | undefined => {
    const found = key.split('.').reduce<unknown>((node, part) => {
      if (node && typeof node === 'object' && part in (node as Record<string, unknown>)) {
        return (node as Record<string, unknown>)[part]
      }
      return undefined
    }, messages)
    return typeof found === 'string' ? found : undefined
  }
  return {
    useLocale: () => 'zh-CN',
    useTranslations: (namespace?: string) => {
      const translate = (key: string, vars?: Record<string, unknown>) => {
        const template = (namespace ? read(`${namespace}.${key}`) : undefined) ?? read(key) ?? key
        return vars
          ? template.replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name] ?? `{${name}}`))
          : template
      }
      translate.has = (key: string) =>
        (namespace ? read(`${namespace}.${key}`) !== undefined : false) || read(key) !== undefined
      return translate
    },
  }
})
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

afterEach(() => {
  cleanup()
  hookState.days = 30
})

describe('资讯板块组件', () => {
  it('NewsDeskNav 提供主题入口且当前路径高亮', () => {
    render(<NewsDeskNav />)
    const link = screen.getByRole('link', { name: '主题' })
    expect(link.getAttribute('href')).toBe('/news/topics')
    expect(link.getAttribute('aria-current')).toBe('page')
  })

  it('NewsTopicsDesk 支持 7/14/30 天范围切换并展示主题卡', () => {
    render(<NewsTopicsDesk />)
    expect(screen.getByRole('heading', { name: 'AI 主题' })).toBeTruthy()
    const openaiLink = screen.getByRole('link', { name: /OpenAI/ })
    expect(openaiLink.getAttribute('href')).toBe('/news?topic=openai')
    expect(within(openaiLink).getByRole('img', { name: /近 30 天热度走势/ })).toBeTruthy()
    expect(within(openaiLink).getByText('近 3 日 2 条 · 较前 3 日 +100%')).toBeTruthy()
    expect(screen.getByText(/近 3 日升温主题/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '近 7 天' }))
    expect(hookState.days).toBe(7)
    expect(within(openaiLink).getByRole('img', { name: /近 7 天热度走势/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: '近 7 天' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('button', { name: '近 30 天' }).getAttribute('aria-pressed')).toBe(
      'false',
    )
  })

  it('NewsTopicsDesk 支持按最热/升温最快/最新排序', () => {
    render(<NewsTopicsDesk />)
    const companies = () => screen.getByRole('region', { name: '公司与模型' })
    expect(within(companies()).getAllByRole('link')[0]?.textContent).toContain('OpenAI')
    fireEvent.click(screen.getByRole('button', { name: '升温最快' }))
    expect(screen.getByRole('button', { name: '升温最快' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(within(companies()).getAllByRole('link')[0]?.textContent).toContain('Google')
    fireEvent.click(screen.getByRole('button', { name: '最新' }))
    expect(within(companies()).getAllByRole('link')[0]?.textContent).toContain('OpenAI')
  })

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
    expect(screen.getAllByText(/热度/).length).toBeGreaterThan(0)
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
