// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextIntlClientProvider } from 'next-intl'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { NewsStoryDetail } from '@ihui/shared/news'
import { StoryClient } from '../StoryClient'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderStory() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <StoryClient storyId="story-1" />
    </NextIntlClientProvider>,
  )
}

const queryState = vi.hoisted(() => ({ story: null as NewsStoryDetail | null }))

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({
    data: queryState.story,
    isLoading: false,
    error: null,
    refetch: vi.fn(),
  }),
}))

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: 'story-1' }),
  usePathname: () => '/news/story/story-1',
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn(), prefetch: vi.fn() }),
}))

function buildStory(): NewsStoryDetail {
  return {
    publicId: 'story-1',
    title: '时间线验收事件',
    status: 'active',
    digest: '',
    latest: '',
    sourceCount: 2,
    reportCount: 2,
    firstReportAt: '2026-12-18T08:00:00.000Z',
    latestAt: '2026-12-20T10:00:00.000Z',
    sourceNames: ['来源甲', '来源乙'],
    reports: [
      {
        id: 'report-new',
        title: '最新报道标题',
        summary: '最新报道摘要',
        sourceName: '来源甲',
        publishedAt: '2026-12-20T10:00:00.000Z',
        originalUrl: '',
        aihotUrl: '',
        articleId: null,
      },
      {
        id: 'report-old',
        title: '最早报道标题',
        summary: '最早报道摘要',
        sourceName: '来源乙',
        publishedAt: '2026-12-18T08:00:00.000Z',
        originalUrl: '',
        aihotUrl: '',
        articleId: null,
      },
    ],
    topic: null,
    coverage: [],
    related: [],
    heatSeries: [],
    whyHot: null,
    developments: [
      {
        factId: 'dev-new',
        title: '最新进展节点',
        firstReportAt: '2026-12-20T09:00:00.000Z',
        reportCount: 1,
        representative: null,
      },
      {
        factId: 'dev-old',
        title: '最早进展节点',
        firstReportAt: '2026-12-18T09:00:00.000Z',
        reportCount: 1,
        representative: null,
      },
    ],
    officialReports: [],
    timeline: [],
    topics: [],
    mentions: [],
    summary: '',
    excerpt: '',
    digestUpdatedAt: null,
  }
}

function precedes(first: HTMLElement, second: HTMLElement): boolean {
  return Boolean(first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING)
}

describe('事件页双时间线排序切换', () => {
  beforeEach(() => {
    queryState.story = buildStory()
  })

  afterEach(() => {
    cleanup()
  })

  it('默认最新在前，切换最早在前时核心进展与报道时间线同步倒转', () => {
    renderStory()

    const newestButton = screen.getByRole('button', { name: '最新在前' })
    const oldestButton = screen.getByRole('button', { name: '最早在前' })
    expect(newestButton.getAttribute('aria-pressed')).toBe('true')
    expect(oldestButton.getAttribute('aria-pressed')).toBe('false')
    expect(precedes(screen.getByText('最新报道标题'), screen.getByText('最早报道标题'))).toBe(true)
    expect(precedes(screen.getByText('最新进展节点'), screen.getByText('最早进展节点'))).toBe(true)

    fireEvent.click(oldestButton)

    expect(oldestButton.getAttribute('aria-pressed')).toBe('true')
    expect(newestButton.getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('2 篇 · 最早在前')).toBeTruthy()
    expect(precedes(screen.getByText('最早报道标题'), screen.getByText('最新报道标题'))).toBe(true)
    expect(precedes(screen.getByText('最早进展节点'), screen.getByText('最新进展节点'))).toBe(true)

    fireEvent.click(newestButton)

    expect(screen.getByText('2 篇 · 最新在前')).toBeTruthy()
    expect(precedes(screen.getByText('最新报道标题'), screen.getByText('最早报道标题'))).toBe(true)
  })
})
