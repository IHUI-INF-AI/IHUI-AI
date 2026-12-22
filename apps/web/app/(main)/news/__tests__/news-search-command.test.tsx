// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NEWS_SEARCH_RECENT_STORAGE_KEY, type NewsSearchResponse } from '@ihui/shared/news'

const searchMocks = vi.hoisted(() => ({
  getNewsSearch: vi.fn(),
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/news',
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@ihui/api-client', async (importOriginal) => {
  const original = await importOriginal<typeof import('@ihui/api-client')>()
  return { ...original, getNewsSearch: searchMocks.getNewsSearch }
})

import { NewsSearchCommand } from '../NewsSearchCommand'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderSearchCommand() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsSearchCommand />
    </NextIntlClientProvider>,
  )
}

function discoveryData(): NewsSearchResponse {
  return {
    query: '',
    tookMs: 8,
    total: 0,
    counts: { articles: 0, stories: 0, topics: 0, reports: 0, sources: 0 },
    articles: [],
    stories: [],
    topics: [],
    reports: [],
    sources: [],
    discovery: {
      hotQueries: ['OpenAI', 'Agent'],
      hotStories: [
        {
          storyPublicId: 'story-1',
          title: 'OpenAI 发布新一代语音模型',
          summary: '实时语音能力再升级',
          rank: 1,
          sourceCount: 4,
          signalCount: 9,
          latestAt: '2026-12-21T08:00:00.000Z',
          score: 99,
        },
      ],
      topics: [
        { slug: 'openai', label: 'OpenAI', groupId: 'companies', groupLabel: '公司与模型', count: 12, score: 12 },
      ],
    },
    answerHref: null,
  }
}

function queryData(query: string): NewsSearchResponse {
  return {
    query,
    tookMs: 15,
    total: 4,
    counts: { articles: 1, stories: 1, topics: 1, reports: 1, sources: 0 },
    articles: [
      {
        id: 'article-1',
        title: 'Claude 编程能力迎来更新',
        summary: '正文命中：开发者可以用新的方式组织代码。',
        sourceName: 'Anthropic News',
        categoryName: 'AI 新闻',
        originalUrl: 'https://example.com/claude',
        coverImage: '',
        aiScore: 91,
        isSelected: true,
        storyPublicId: null,
        topicTags: ['anthropic'],
        publishedAt: '2026-12-21T06:00:00.000Z',
        matchedIn: ['title', 'content'],
        score: 168,
      },
    ],
    stories: [
      {
        storyPublicId: 'story-2',
        title: 'Claude 编程工具讨论升温',
        summary: '多个信源跟进报道',
        rank: 2,
        sourceCount: 3,
        signalCount: 6,
        latestAt: '2026-12-21T07:30:00.000Z',
        score: 142,
      },
    ],
    topics: [
      { slug: 'anthropic', label: 'Anthropic', groupId: 'companies', groupLabel: '公司与模型', count: 0, score: 110 },
    ],
    reports: [
      {
        kind: 'daily',
        period: '2026-12-21',
        title: 'Claude 编程日报',
        summary: '今日要点汇总',
        generatedAt: '2026-12-21T08:00:00.000Z',
        score: 140,
      },
    ],
    sources: [],
    discovery: { hotQueries: [], hotStories: [], topics: [] },
    answerHref: `/news?search=${encodeURIComponent(query)}`,
  }
}

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  searchMocks.getNewsSearch.mockReset()
})

describe('NewsSearchCommand', () => {
  it('空状态展示最近搜索与热点发现，Ctrl+K 可打开', async () => {
    window.localStorage.setItem(NEWS_SEARCH_RECENT_STORAGE_KEY, JSON.stringify(['Claude', 'Agent']))
    searchMocks.getNewsSearch.mockResolvedValue({ success: true, data: discoveryData() })
    renderSearchCommand()

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(await screen.findByRole('dialog', {}, { timeout: 5000 })).toBeTruthy()
    expect(await screen.findByText('正在热议')).toBeTruthy()
    expect(screen.getByText('最近搜索')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Claude' }).hasAttribute('data-news-search-item')).toBe(
      true,
    )
    expect(searchMocks.getNewsSearch).toHaveBeenCalledWith('', expect.any(AbortSignal))
    await screen.findByText('OpenAI 发布新一代语音模型')
  })

  it('输入关键词后展示分组结果、命中字段与 AI 直答入口', async () => {
    searchMocks.getNewsSearch.mockImplementation(async (query: string) => ({
      success: true,
      data: query ? queryData(query) : discoveryData(),
    }))
    renderSearchCommand()
    fireEvent.click(screen.getByRole('button', { name: '打开资讯全局搜索' }))
    const input = await screen.findByRole('textbox', { name: '搜索资讯' }, { timeout: 5000 })
    fireEvent.change(input, { target: { value: 'Claude 编程' } })

    await waitFor(
      () => {
        expect(searchMocks.getNewsSearch).toHaveBeenCalledWith('Claude 编程', expect.any(AbortSignal))
      },
      { timeout: 1500 },
    )
    expect(await screen.findByText('Claude 编程能力迎来更新')).toBeTruthy()
    expect(screen.getByText('命中标题')).toBeTruthy()
    expect(screen.getByText('命中正文')).toBeTruthy()
    expect(screen.getByText('Claude 编程工具讨论升温')).toBeTruthy()
    expect(screen.getByText('Claude 编程日报')).toBeTruthy()
    const answerLink = screen.getByRole('link', { name: /AI 直答「Claude 编程」/ })
    expect(answerLink.getAttribute('href')).toBe(
      `/news?search=${encodeURIComponent('Claude 编程')}`,
    )
    expect(screen.getByRole('link', { name: /查看全部 4 条结果/ }).getAttribute('href')).toBe(
      `/news?search=${encodeURIComponent('Claude 编程')}`,
    )
  })

  it('搜索失败时展示错误与重新搜索按钮', async () => {
    searchMocks.getNewsSearch.mockResolvedValue({ success: false, error: '搜索服务暂时不可用' })
    renderSearchCommand()
    fireEvent.click(screen.getByRole('button', { name: '打开资讯全局搜索' }))
    expect(await screen.findByText('搜索服务暂时不可用', {}, { timeout: 5000 })).toBeTruthy()
    expect(screen.getByRole('button', { name: '重新搜索' })).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
