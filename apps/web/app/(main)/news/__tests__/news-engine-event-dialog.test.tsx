// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { NextIntlClientProvider } from 'next-intl'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import type { NewsEngineCluster } from '@ihui/shared/news'

import { NewsEngineEventDialog } from '../desks/NewsEngineEventDialog'

const here = dirname(fileURLToPath(import.meta.url))
const zhMessages = JSON.parse(
  readFileSync(join(here, '../../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>

function renderDialog(cluster: NewsEngineCluster) {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={zhMessages as never}>
      <NewsEngineEventDialog cluster={cluster} onOpenChange={() => {}} />
    </NextIntlClientProvider>,
  )
}

function sampleCluster(): NewsEngineCluster {
  const item = (
    id: string,
    sourceId: string,
    sourceName: string,
    sourceTier: 'T1' | 'T2',
    title: string,
    publishedAt: string,
    score: number,
    extra: Partial<NewsEngineCluster['items'][number]> = {},
  ) => ({
    id,
    sourceId,
    sourceName,
    sourceKind: 'rss' as const,
    sourceTier,
    participationMode: 'editorial' as const,
    title,
    summary: `${sourceName} 报道摘要：${title}`,
    url: `https://example.com/${id}`,
    author: null,
    publishedAt,
    fetchedAt: publishedAt,
    score,
    selected: score >= 86,
    scoreReason: '透明评分理由',
    keywords: ['openai'],
    clusterId: 'evt_1',
    ...extra,
  })
  const items = [
    item(
      'i1',
      's-openai',
      'OpenAI News',
      'T1',
      'OpenAI launches GPT-Live-1.2 with real-time voice',
      '2026-12-20T08:00:00.000Z',
      94,
    ),
    item(
      'i2',
      's-techcrunch',
      'TechCrunch AI',
      'T2',
      'OpenAI GPT-Live-1.2 brings live video chat to ChatGPT',
      '2026-12-20T10:30:00.000Z',
      88,
    ),
    item(
      'i3',
      's-qbit',
      '量子位',
      'T2',
      'OpenAI GPT-Live-1.2 实测延迟更低',
      '2026-12-20T12:00:00.000Z',
      84,
    ),
    item(
      'i4',
      's-hn',
      'Hacker News AI 讨论',
      'T2',
      'Hacker News discussion on GPT-Live-1.2',
      '2026-12-20T11:00:00.000Z',
      0,
      {
        sourceKind: 'json_list',
        participationMode: 'hot_signal',
        selected: false,
        url: 'https://news.ycombinator.com/item?id=123',
      },
    ),
  ]
  return {
    id: 'evt_1',
    title: 'OpenAI launches GPT-Live-1.2 with real-time voice',
    summary: 'The new model brings natural real-time conversations to ChatGPT and developers.',
    representativeUrl: 'https://example.com/i1',
    representativeSource: 'OpenAI News',
    representativeTier: 'T1',
    sourceCount: 4,
    itemCount: 4,
    hotness: 72,
    heatLabel: '爆发',
    keywords: ['openai', 'gpt-live'],
    firstSeenAt: '2026-12-20T08:00:00.000Z',
    latestAt: '2026-12-20T12:00:00.000Z',
    sources: ['OpenAI News', 'TechCrunch AI', '量子位', 'Hacker News AI 讨论'],
    items,
  }
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('NewsEngineEventDialog', () => {
  it('展示事件情报室摘要、多源覆盖与信源视角，并支持时间线倒序切换', () => {
    renderDialog(sampleCluster())

    expect(screen.getByRole('heading', { name: '事件情报室' })).toBeTruthy()
    expect(screen.getByText(/共有 4 家独立信源发布 4 篇报道/)).toBeTruthy()
    expect(screen.getByRole('region', { name: '多源覆盖' })).toBeTruthy()
    expect(screen.getByRole('region', { name: '信源视角' })).toBeTruthy()
    expect(screen.getAllByText('量子位').length).toBeGreaterThan(0)
    expect(screen.getAllByText('OpenAI GPT-Live-1.2 实测延迟更低').length).toBeGreaterThan(0)
    expect(screen.getAllByText('OpenAI News').length).toBeGreaterThan(0)

    const timeline = () => screen.getByRole('list', { name: '报道时间线列表' })
    const firstTitle = () => within(timeline()).getAllByRole('listitem')[0]?.textContent ?? ''
    expect(firstTitle()).toContain('量子位')
    expect(screen.getByRole('button', { name: '最新在前' }).getAttribute('aria-pressed')).toBe(
      'true',
    )

    fireEvent.click(screen.getByRole('button', { name: '最早在前' }))
    expect(screen.getByRole('button', { name: '最早在前' }).getAttribute('aria-pressed')).toBe(
      'true',
    )
    expect(firstTitle()).toContain('OpenAI launches GPT-Live-1.2')
    expect(firstTitle()).toContain('OpenAI News')
  })

  it('复制事件简报 Markdown 并反馈状态', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    renderDialog(sampleCluster())

    fireEvent.click(screen.getByRole('button', { name: '复制事件简报' }))
    expect(await screen.findByText('已复制事件简报 Markdown')).toBeTruthy()
    expect(writeText).toHaveBeenCalledTimes(1)
    const markdown = String(writeText.mock.calls[0]?.[0] ?? '')
    expect(markdown).toContain('# 事件情报简报：')
    expect(markdown).toContain('## 报道时间线（最新在前）')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
