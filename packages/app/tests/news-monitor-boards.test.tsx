// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-monitor-boards-rn-test-20261221

import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { NEWS_RESET_PROVIDERS, NEWS_RESET_STATUS_LABELS } from '@ihui/shared/news'
import { openExternal } from '@ihui/ui-native'
import { NewsEngineBoard } from '../src/features/news/NewsEngineBoard'
import { NewsResetsBoard } from '../src/features/news/NewsResetsBoard'
import zhCN from '../../i18n/messages/mobile-rn/zh-CN.json'

const dict = zhCN as Record<string, unknown>
const t = (key: string, params?: Record<string, string | number>): string => {
  let cur: unknown = dict
  for (const part of key.split('.'))
    cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[part] : undefined
  const raw = typeof cur === 'string' ? cur : key
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

const engine = {
  generatedAt: '2026-12-21T08:00:00Z',
  stats: {
    sources: 30,
    enabledSources: 30,
    items: 500,
    editorialItems: 364,
    selectedItems: 133,
    clusters: 287,
    lastFetchedAt: '2026-12-21T08:00:00Z',
  },
  clusters: [
    {
      id: 'cluster-1',
      title: '聚簇标题一',
      summary: '聚簇摘要',
      representativeUrl: 'https://example.com/cluster',
      representativeSource: '官网',
      representativeTier: 'T1',
      sourceCount: 4,
      itemCount: 6,
      hotness: 1234,
      heatLabel: '爆发',
      growthRate: 50,
    },
  ],
  latest: [
    {
      id: 'item-1',
      sourceId: 'source-1',
      sourceName: '官方博客',
      sourceKind: 'rss',
      sourceTier: 'T1',
      participationMode: 'direct',
      title: '最新入库标题',
      summary: '最新摘要',
      url: 'https://example.com/item',
      author: null,
      publishedAt: '2026-12-21T07:00:00Z',
      fetchedAt: '2026-12-21T08:00:00Z',
      score: 86,
      selected: true,
      scoreReason: '动作词 +1.0',
      keywords: ['模型'],
      clusterId: 'cluster-1',
    },
  ],
  sources: [
    {
      id: 'source-1',
      name: '官方博客',
      url: 'https://example.com/feed',
      kind: 'rss',
      tier: 'T1',
      participationMode: 'direct',
      enabled: true,
      status: 'active',
      lastFetchAt: '2026-12-21T08:00:00Z',
      lastFetchStatus: 'ok',
      lastFetchCount: 3,
      lastError: null,
      itemCount: 12,
    },
  ],
  sourceTypes: [],
}

const firstProvider = NEWS_RESET_PROVIDERS[0]
if (!firstProvider) throw new Error('测试缺少额度重置服务配置')
const providerMeta = firstProvider

const resetsOverview = {
  generatedAt: '2026-12-21T08:00:00Z',
  providers: NEWS_RESET_PROVIDERS.map((meta) => ({
    id: meta.id,
    label: meta.label,
    service: meta.service,
    accent: meta.accent,
    available: true,
    eventCount: 2,
    pendingCount: meta.id === providerMeta?.id ? 1 : 0,
    latestEvent: null,
    upcoming: [],
    stats: {
      windowDays: 90,
      resetCount: 3,
      creditCount: 1,
      avgIntervalDays: 14,
      medianIntervalDays: 13,
      lastResetDay: '2026-12-20',
      daysSinceLastReset: 1,
    },
    prediction: null,
    checkedAt: null,
    fetchedAt: '2026-12-21T08:00:00Z',
    lastError: null,
    stale: false,
  })),
  pending: [],
  timeline: [
    {
      provider: 'claude',
      label: 'Claude',
      eventId: 'event-2',
      kind: 'reset',
      statusKey: 'confirmed',
      day: '2026-12-19',
      title: 'Claude 重置事件',
      time: '2026-12-19T08:00:00Z',
    },
  ],
}

const resetsDetail = {
  provider: providerMeta,
  snapshot: {
    schemaVersion: 1,
    timezone: 'Asia/Shanghai',
    today: '2026-12-21',
    checkedAt: '2026-12-21T08:00:00Z',
    historyFrom: '2026-09-01',
    events: [
      {
        id: 'event-1',
        kind: 'reset',
        rawType: 'reset',
        status: 'confirmed',
        statusKey: 'confirmed',
        label: '周度重置',
        displayLabel: 'Codex 周度重置',
        title: null,
        scope: 'Plus 用户',
        day: '2026-12-20',
        createdAt: '2026-12-20T08:00:00Z',
        updatedAt: null,
        confirmedAt: '2026-12-20T08:00:00Z',
        occurredOn: '2026-12-20',
        confirmationBasis: null,
        schedule: { label: '官方公告', from: null, to: null },
        presentation: null,
        posts: [
          {
            id: 'post-1',
            author: 'codex',
            publishedAt: '2026-12-20T08:00:00Z',
            stage: null,
            text: '重置已发放',
            originalText: null,
            url: 'https://example.com/post',
            context: [],
          },
        ],
        url: 'https://example.com/event',
      },
    ],
    activities: [],
    monitor: null,
  },
  stats: {
    windowDays: 90,
    resetCount: 3,
    creditCount: 1,
    avgIntervalDays: 14,
    medianIntervalDays: 13,
    lastResetDay: '2026-12-20',
    daysSinceLastReset: 1,
  },
  prediction: {
    windowStartDay: '2026-12-25',
    windowEndDay: '2027-01-02',
    pointDay: '2026-12-29',
    confidence: 'medium',
    sampleSize: 6,
  },
  fetchedAt: '2026-12-21T08:00:00Z',
  lastError: null,
  stale: false,
}

vi.mock('@ihui/shared/hooks/use-news-engine', () => ({
  useNewsEngine: () => ({ data: engine, isLoading: false, error: null, refresh: vi.fn() }),
}))

vi.mock('@ihui/shared/hooks/use-news-resets', () => ({
  useNewsResets: () => ({
    overview: resetsOverview,
    detail: resetsDetail,
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

vi.mock('@ihui/ui-native', () => ({
  Button: (p: { children?: ReactNode; onPress?: () => void; disabled?: boolean }) =>
    createElement('button', { onClick: p.onPress, disabled: p.disabled }, p.children),
  OptionChip: (p: { label: string; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.label),
  Refreshable: () => null,
  PressScale: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  useReduceMotionEnabled: () => true,
  badgeBox: {},
  badgeTextStyle: {},
  cardSurface: () => ({}),
  buttonForeground: () => '#111111',
  openExternal: vi.fn(),
}))

vi.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: (choices: Record<string, string>) => choices.default ?? choices.ios ?? '',
  },
  useWindowDimensions: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
  View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  Text: (p: { children?: ReactNode }) => createElement('span', null, p.children),
  ScrollView: (p: { children?: ReactNode }) => createElement('div', null, p.children),
  StyleSheet: { create: (styles: unknown) => styles },
  Animated: {
    Value: class {
      setValue() {}
      interpolate() {
        return 0
      }
    },
    View: (p: { children?: ReactNode }) => createElement('div', null, p.children),
    timing: () => ({ start: () => ({ stop() {} }) }),
    loop: () => ({ start() {}, stop() {} }),
    sequence: () => ({ start() {} }),
  },
  Easing: {
    inOut: (f: unknown) => f,
    ease: (v: number) => v,
    out: (f: unknown) => f,
    quad: (v: number) => v,
  },
}))

describe('RN 信源雷达与额度重置日历', () => {
  it('信源雷达展示统计、聚簇、最新入库与信源，并可打开原文', () => {
    const { container } = render(createElement(NewsEngineBoard, { t }))
    const text = container.textContent || ''
    expect(text).toContain('AI 信源雷达')
    expect(text).toContain('30/30')
    expect(text).toContain('聚簇标题一')
    expect(text).toContain('最新入库标题')
    expect(text).toContain('官方博客')
    expect(text).toContain('已入库 12 条')

    const clusterBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '阅读代表报道',
    )
    expect(clusterBtn).toBeTruthy()
    fireEvent.click(clusterBtn as Element)
    expect(openExternal).toHaveBeenCalledWith('https://example.com/cluster')
  })

  it('额度重置日历展示统计预测、事件帖文与跨服务时间线', () => {
    const onOpenLink = vi.fn()
    const { container } = render(createElement(NewsResetsBoard, { onOpenLink, t }))
    const text = container.textContent || ''
    expect(text).toContain('AI 额度重置日历')
    expect(text).toContain('Codex 周度重置')
    expect(text).toContain(NEWS_RESET_STATUS_LABELS.confirmed)
    expect(text).toContain('重置已发放')
    expect(text).toContain('2026-12-25 ~ 2027-01-02')
    expect(text).toContain('Claude 重置事件')

    const originalBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '查看原文',
    )
    expect(originalBtn).toBeTruthy()
    fireEvent.click(originalBtn as Element)
    expect(onOpenLink).toHaveBeenCalledWith('https://example.com/post')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
