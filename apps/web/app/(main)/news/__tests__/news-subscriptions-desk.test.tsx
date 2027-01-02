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
import type { NewsFeedsDirectory } from '@ihui/shared/news'

const feedState = vi.hoisted(() => ({ data: null as NewsFeedsDirectory | null }))

vi.mock('next/navigation', () => ({
  usePathname: () => '/news/subscriptions',
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@ihui/shared/hooks/use-news-feeds', () => ({
  useNewsFeeds: () => ({
    data: feedState.data,
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

import { NewsSubscriptionsDesk } from '../desks/NewsSubscriptionsDesk'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderSubscriptionsDesk() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsSubscriptionsDesk />
    </NextIntlClientProvider>,
  )
}

function link(path: string, ext: string) {
  return {
    path,
    url: `https://www.aizhs.top${path}`,
    contentType: ext === 'json' ? 'application/feed+json' : 'application/xml',
  }
}

function sampleDirectory(): NewsFeedsDirectory {
  return {
    type: 'feeds',
    apiVersion: '3.4.0',
    auth: { anonymous: true, readOnly: true, apiKeyRequired: false },
    cache: { etag: true, notModifiedStatus: 304, cacheControl: 'public, s-maxage=120' },
    formats: [
      { id: 'atom', label: 'Atom 1.0', extension: 'xml', contentType: 'application/atom+xml' },
      { id: 'rss', label: 'RSS 2.0', extension: 'rss', contentType: 'application/rss+xml' },
      {
        id: 'json',
        label: 'JSON Feed 1.1',
        extension: 'json',
        contentType: 'application/feed+json',
      },
    ],
    streamCount: 2,
    channelCount: 0,
    topicCount: 3,
    streams: [
      {
        id: 'selected',
        label: '精选',
        description: 'AI 精选条目',
        kind: 'articles',
        cadence: '实时',
        limit: { default: 30, max: 100 },
        atom: link('/api/news/feeds/selected.xml', 'xml'),
        rss: link('/api/news/feeds/selected.rss', 'rss'),
        json: link('/api/news/feeds/selected.json', 'json'),
      },
      {
        id: 'daily',
        label: '日报',
        description: '每日归档',
        kind: 'reports',
        cadence: '每日',
        limit: { default: 12, max: 30 },
        atom: link('/api/news/feeds/daily.xml', 'xml'),
        rss: link('/api/news/feeds/daily.rss', 'rss'),
        json: link('/api/news/feeds/daily.json', 'json'),
      },
    ],
    channels: { count: 0, description: '频道流', items: [] },
    topics: {
      count: 3,
      description: '主题流',
      items: [
        {
          slug: 'openai',
          label: 'OpenAI',
          group: '公司与模型',
          atom: link('/api/news/feeds/topic/openai.xml', 'xml'),
          rss: link('/api/news/feeds/topic/openai.rss', 'rss'),
          json: link('/api/news/feeds/topic/openai.json', 'json'),
        },
        {
          slug: 'agent',
          label: 'Agent 智能体',
          group: '技术方向',
          atom: link('/api/news/feeds/topic/agent.xml', 'xml'),
          rss: link('/api/news/feeds/topic/agent.rss', 'rss'),
          json: link('/api/news/feeds/topic/agent.json', 'json'),
        },
        {
          slug: 'policy',
          label: '政策监管',
          group: '内容类型',
          atom: link('/api/news/feeds/topic/policy.xml', 'xml'),
          rss: link('/api/news/feeds/topic/policy.rss', 'rss'),
          json: link('/api/news/feeds/topic/policy.json', 'json'),
        },
      ],
    },
    opml: {
      path: '/api/news/feeds.opml',
      url: 'https://www.aizhs.top/api/news/feeds.opml',
      contentType: 'application/xml; charset=utf-8',
      defaultFormat: 'atom',
      formats: ['atom', 'rss', 'json'],
      streamCount: 2,
      topicCount: 3,
      outlineCount: 5,
      channelCount: 5,
      description: 'OPML 2.0 全量订阅包',
    },
    legacyFeed: {
      path: '/api/news/feed.xml',
      url: 'https://www.aizhs.top/api/news/feed.xml',
      format: 'atom',
      description: '',
    },
    discovery: {
      directoryUrl: 'https://www.aizhs.top/api/news/feeds',
      markdownUrl: 'https://www.aizhs.top/api/news/feeds?format=markdown',
      opmlUrl: 'https://www.aizhs.top/api/news/feeds.opml',
      guideUrl: 'https://www.aizhs.top/api/news/agent/guide',
      openApiUrl: 'https://www.aizhs.top/api/news/agent/openapi',
      mcpUrl: 'https://www.aizhs.top/api/news/mcp',
    },
  }
}

afterEach(() => {
  cleanup()
  feedState.data = null
})

describe('NewsSubscriptionsDesk', () => {
  it('展示 OPML 全量包、内容流卡片与分组主题流', () => {
    feedState.data = sampleDirectory()
    renderSubscriptionsDesk()
    expect(screen.getByRole('heading', { name: 'AI 订阅中心' })).toBeTruthy()
    expect(
      screen.getByRole('heading', { name: /一次导入全部 2 个内容流 \+ 3 个主题流/ }),
    ).toBeTruthy()
    expect(screen.getAllByText('精选').length).toBeGreaterThan(0)
    expect(screen.getByText('AI 精选条目')).toBeTruthy()
    expect(screen.getByRole('heading', { name: '公司与模型' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Agent 智能体' })).toBeTruthy()
    expect(screen.getByText('政策监管')).toBeTruthy()
    expect(screen.getByText('发现与接入')).toBeTruthy()
  })

  it('切换 RSS 格式后 OPML 与流地址同步切换', () => {
    feedState.data = sampleDirectory()
    renderSubscriptionsDesk()
    const download = screen.getByRole('link', { name: /下载 OPML/ })
    expect(download.getAttribute('href')).toBe('/api/news/feeds.opml')
    fireEvent.click(screen.getByRole('button', { name: 'RSS 2.0' }))
    expect(screen.getByRole('button', { name: 'RSS 2.0' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(screen.getByRole('link', { name: /下载 OPML/ }).getAttribute('href')).toBe(
      '/api/news/feeds.opml?format=rss',
    )
    expect(screen.getAllByRole('button', { name: /复制 RSS 2.0/ })).toHaveLength(2)
    expect(screen.getByText(/当前格式：RSS 2.0/)).toBeTruthy()
  })

  it('复制按钮写入当前 origin 的绝对地址并显示已复制', async () => {
    feedState.data = sampleDirectory()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    renderSubscriptionsDesk()
    fireEvent.click(screen.getByRole('button', { name: /复制 OPML 地址/ }))
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(writeText.mock.calls[0]?.[0]).toContain('/api/news/feeds.opml')
    expect(screen.getByRole('button', { name: /已复制/ })).toBeTruthy()
  })

  it('主题搜索与分组页签过滤主题流', () => {
    feedState.data = sampleDirectory()
    renderSubscriptionsDesk()
    fireEvent.change(screen.getByLabelText('搜索主题流'), { target: { value: 'openai' } })
    expect(screen.getByText('OpenAI')).toBeTruthy()
    expect(screen.queryByText('Agent 智能体')).toBeNull()
    expect(screen.queryByText('政策监管')).toBeNull()
    fireEvent.change(screen.getByLabelText('搜索主题流'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('tab', { name: '技术方向' }))
    expect(screen.getByText('Agent 智能体')).toBeTruthy()
    expect(screen.queryByText('OpenAI')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
