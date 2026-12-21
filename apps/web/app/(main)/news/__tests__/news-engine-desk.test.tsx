// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NEWS_ENGINE_SOURCE_TYPES, type NewsEngineOverview } from '@ihui/shared/news'

const engineState = vi.hoisted(() => ({
  data: null as NewsEngineOverview | null,
  error: null as string | null,
}))

vi.mock('next/navigation', () => ({
  usePathname: () => '/news/sources',
}))
vi.mock('next/link', () => ({
  default: ({ children, href, ...rest }: { children: React.ReactNode; href: string }) =>
    React.createElement('a', { href, ...rest }, children),
}))
vi.mock('@ihui/shared/hooks/use-news-engine', () => ({
  useNewsEngine: () => ({
    data: engineState.data,
    isLoading: false,
    error: engineState.error,
    refresh: vi.fn(),
  }),
}))

import { NewsEngineDesk } from '../desks/NewsEngineDesk'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderEngineDesk() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsEngineDesk />
    </NextIntlClientProvider>,
  )
}

function sampleOverview(): NewsEngineOverview {
  const sources = [
    {
      id: 's-openai',
      name: 'OpenAI News',
      url: 'https://openai.com/news/rss.xml',
      kind: 'rss' as const,
      tier: 'T1' as const,
      participationMode: 'editorial' as const,
      enabled: true,
      status: 'active',
      lastFetchAt: '2026-12-20T11:00:00.000Z',
      lastFetchStatus: 'ok',
      lastFetchCount: 12,
      lastError: null,
      itemCount: 12,
    },
    {
      id: 's-hn',
      name: 'Hacker News AI 讨论',
      url: 'https://hn.algolia.com/api/v1/search_by_date?query=AI',
      kind: 'json_list' as const,
      tier: 'T2' as const,
      participationMode: 'hot_signal' as const,
      enabled: true,
      status: 'active',
      lastFetchAt: '2026-12-20T11:00:00.000Z',
      lastFetchStatus: 'ok',
      lastFetchCount: 8,
      lastError: null,
      itemCount: 8,
    },
  ]
  const items = [
    {
      id: 'i1',
      sourceId: 's-openai',
      sourceName: 'OpenAI News',
      sourceKind: 'rss' as const,
      sourceTier: 'T1' as const,
      participationMode: 'editorial' as const,
      title: 'OpenAI launches GPT-Live-1.2 with full-duplex voice',
      summary: 'The new model brings natural real-time conversations to ChatGPT.',
      url: 'https://openai.com/index/gpt-live-1-2',
      author: null,
      publishedAt: '2026-12-20T10:00:00.000Z',
      fetchedAt: '2026-12-20T11:00:00.000Z',
      score: 94,
      selected: true,
      scoreReason: '官方一手信源 · 标题完整 · 有摘要 · 含明确动作 · 达到精选线',
      keywords: ['openai', 'gpt'],
      clusterId: 'c1',
    },
    {
      id: 'i2',
      sourceId: 's-openai',
      sourceName: 'OpenAI News',
      sourceKind: 'rss' as const,
      sourceTier: 'T1' as const,
      participationMode: 'editorial' as const,
      title: 'Community event next week',
      summary: '',
      url: 'https://openai.com/community',
      author: null,
      publishedAt: '2026-12-19T10:00:00.000Z',
      fetchedAt: '2026-12-20T11:00:00.000Z',
      score: 76,
      selected: false,
      scoreReason: '官方一手信源 · 标题完整 · 留在动态池',
      keywords: ['community'],
      clusterId: 'c2',
    },
  ]
  return {
    generatedAt: '2026-12-20T12:00:00.000Z',
    stats: {
      sources: 2,
      enabledSources: 2,
      items: 2,
      editorialItems: 2,
      selectedItems: 1,
      clusters: 2,
      lastFetchedAt: '2026-12-20T11:00:00.000Z',
    },
    clusters: [
      {
        id: 'c1',
        title: 'OpenAI launches GPT-Live-1.2 with full-duplex voice',
        summary: 'The new model brings natural real-time conversations to ChatGPT.',
        representativeUrl: 'https://openai.com/index/gpt-live-1-2',
        representativeSource: 'OpenAI News',
        representativeTier: 'T1',
        sourceCount: 2,
        itemCount: 2,
        hotness: 68,
        heatLabel: '爆发',
        keywords: ['openai', 'gpt'],
        firstSeenAt: '2026-12-20T10:00:00.000Z',
        latestAt: '2026-12-20T11:00:00.000Z',
        sources: ['OpenAI News', 'TechCrunch AI'],
        items,
      },
      {
        id: 'c2',
        title: 'Community event next week',
        summary: '',
        representativeUrl: 'https://openai.com/community',
        representativeSource: 'OpenAI News',
        representativeTier: 'T1',
        sourceCount: 1,
        itemCount: 1,
        hotness: 18,
        heatLabel: '新晋',
        keywords: ['community'],
        firstSeenAt: '2026-12-19T10:00:00.000Z',
        latestAt: '2026-12-19T10:00:00.000Z',
        sources: ['OpenAI News'],
        items: [items[1]!],
      },
    ],
    latest: items,
    sources,
    sourceTypes: NEWS_ENGINE_SOURCE_TYPES,
  }
}

afterEach(() => {
  cleanup()
  engineState.data = null
  engineState.error = null
})

describe('NewsEngineDesk', () => {
  it('展示总览、事件聚簇、可展开报道、最新入库筛选与信源状态', () => {
    engineState.data = sampleOverview()
    renderEngineDesk()

    expect(screen.getByRole('heading', { name: '自有信源雷达' })).toBeTruthy()
    expect(screen.getByText('自有引擎 · 不依赖第三方资讯 API')).toBeTruthy()
    expect(screen.getAllByText(/OpenAI launches GPT-Live-1.2/).length).toBeGreaterThan(0)

    fireEvent.click(screen.getByRole('button', { name: '展开 2 篇报道' }))
    expect(screen.getAllByText(/OpenAI launches GPT-Live-1\.2/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/社区|Community event next week/).length).toBeGreaterThan(0)

    expect(screen.getAllByText(/动态池/).length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: /精选 1/ }))
    expect(screen.getByRole('button', { name: /精选 1/ }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByText(/动态池/)).toBeNull()

    expect(screen.getAllByText('信源状态').length).toBeGreaterThan(0)
    expect(screen.getByText('Hacker News AI 讨论')).toBeTruthy()
    expect(screen.getByText('POST /api/news/engine/ingest')).toBeTruthy()
  })

  it('接口失败时显示错误并可重新加载', () => {
    engineState.data = null
    engineState.error = '信源雷达加载失败'
    renderEngineDesk()
    expect(screen.getByText('信源雷达加载失败')).toBeTruthy()
    expect(screen.getByRole('button', { name: '重新加载' })).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
