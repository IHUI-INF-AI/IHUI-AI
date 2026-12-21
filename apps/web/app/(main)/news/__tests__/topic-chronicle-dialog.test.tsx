// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { NewsTopicChronicleDays, NewsTopicChroniclePayload } from '@ihui/shared/news'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderDialog() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <TopicChronicleDialog topic={{ slug: 'openai', label: 'OpenAI' }} onOpenChange={() => {}} />
    </NextIntlClientProvider>,
  )
}

const hookState = vi.hoisted(() => ({ slug: '', days: 30, refresh: vi.fn() }))

vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))

vi.mock('@ihui/shared/hooks/use-news-topic-chronicle', () => ({
  useNewsTopicChronicle: (slug: string | null, days: NewsTopicChronicleDays) => {
    hookState.slug = slug ?? ''
    hookState.days = days
    return {
      data: {
        type: 'topic-chronicle',
        topic: { slug: 'openai', label: 'OpenAI' },
        days,
        generatedAt: '2026-12-21T04:00:00.000Z',
        stats: {
          totalArticles: 3,
          totalEvents: 2,
          majorEvents: 1,
          activeDays: 2,
          selectedCount: 1,
          averageScore: 69,
          peakDate: '2026-12-20',
          peakCount: 2,
        },
        daily: [],
        events: [
          {
            key: 'story:new',
            articleId: 'article-new',
            storyId: 'story-new',
            title: 'OpenAI 发布新模型',
            summary: '新模型发布摘要',
            publishedAt: '2026-12-20T05:00:00.000Z',
            firstPublishedAt: '2026-12-20T02:00:00.000Z',
            sourceName: 'The Verge',
            sourceNames: ['TechCrunch', 'The Verge'],
            sourceCount: 2,
            articleCount: 2,
            aiScore: 82,
            isSelected: true,
            important: true,
            importance: 96,
            matchedTopics: ['openai'],
          },
          {
            key: 'article:old',
            articleId: 'article-old',
            storyId: null,
            title: 'OpenAI 招聘更新',
            summary: '招聘摘要',
            publishedAt: '2026-12-19T03:00:00.000Z',
            firstPublishedAt: '2026-12-19T03:00:00.000Z',
            sourceName: 'OpenAI Blog',
            sourceNames: ['OpenAI Blog'],
            sourceCount: 1,
            articleCount: 1,
            aiScore: 55,
            isSelected: false,
            important: false,
            importance: 55,
            matchedTopics: ['openai'],
          },
        ],
      } satisfies NewsTopicChroniclePayload,
      isLoading: false,
      error: null,
      refresh: hookState.refresh,
    }
  },
}))

import { TopicChronicleDialog } from '../TopicChronicleDialog'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('TopicChronicleDialog', () => {
  it('展示主题大事记统计与事件，支持时间窗和排序切换', () => {
    renderDialog()

    expect(screen.getByRole('heading', { name: 'OpenAI · 大事记' })).toBeTruthy()
    expect(screen.getByText('TechCrunch、The Verge · 合并 2 篇报道')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'OpenAI 发布新模型' }).getAttribute('href')).toBe(
      '/news/article-new',
    )
    expect(screen.getByRole('link', { name: '查看事件脉络' }).getAttribute('href')).toBe(
      '/news/story/story-new',
    )
    expect(screen.getByRole('button', { name: '近 30 天' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(hookState.slug).toBe('openai')
    expect(hookState.days).toBe(30)

    fireEvent.click(screen.getByRole('button', { name: '最早在前' }))
    expect(screen.getByRole('button', { name: '最早在前' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    const titles = screen.getAllByRole('heading', { level: 3 }).map((node) => node.textContent)
    expect(titles[0]).toBe('OpenAI 招聘更新')

    fireEvent.click(screen.getByRole('button', { name: '近 90 天' }))
    expect(hookState.days).toBe(90)
    expect(screen.getByRole('button', { name: '近 90 天' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('heading', { name: 'OpenAI · 大事记' })).toBeTruthy()
  })

  it('可复制含站内链接的 Markdown 大事记', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    renderDialog()

    fireEvent.click(screen.getByRole('button', { name: '复制 Markdown' }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    const markdown = writeText.mock.calls[0]?.[0] as string
    expect(markdown).toContain('# OpenAI · 主题大事记（近 30 天）')
    expect(markdown).toContain('/news/article-new')
    expect(screen.getByRole('button', { name: '已复制 Markdown' })).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
