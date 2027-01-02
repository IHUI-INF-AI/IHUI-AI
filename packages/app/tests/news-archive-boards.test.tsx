// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-archive-boards-rn-test-20261221

import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { emptyNewsTrends, type NewsTrendsPayload } from '@ihui/shared/news'
import { NewsStoriesBoard } from '../src/features/news/NewsStoriesBoard'
import { NewsTopicsBoard } from '../src/features/news/NewsTopicsBoard'
import zhCN from '../../i18n/messages/mobile-rn/zh-CN.json'

// 图标走通用替身（ListPager 引入左右箭头），新增图标名不再打断整屏渲染
vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

const dict = zhCN as Record<string, unknown>
const t = (key: string, params?: Record<string, string | number>): string => {
  let cur: unknown = dict
  for (const part of key.split('.'))
    cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[part] : undefined
  const raw = typeof cur === 'string' ? cur : key
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

const archive = {
  entries: [
    {
      publicId: 'story-1',
      title: '某公司发布新一代模型',
      summary: '多源报道显示该模型在推理与多模态上提升明显。',
      status: 'active',
      sourceCount: 5,
      reportCount: 8,
      firstReportAt: '2026-12-20T08:00:00Z',
      latestAt: '2026-12-21T08:00:00Z',
      topics: [{ slug: 'openai', name: 'OpenAI' }],
      coverageCount: 3,
      coverageSources: 2,
      maxAiScore: 88,
    },
  ],
  page: 1,
  pageCount: 2,
  pageSize: 30,
  total: 31,
  latestAt: '2026-12-21T08:00:00Z',
  statusCounts: { active: 12, watching: 4, settled: 15 },
  topTopics: [{ slug: 'openai', name: 'OpenAI', count: 9 }],
  meta: { source: 'db', syncedAt: '2026-12-21T08:00:00Z', archivedTotal: 31 },
}

const storyDetail = {
  publicId: 'story-1',
  title: '某公司发布新一代模型',
  status: 'active',
  digest: '这是一段事件摘要。',
  latest: '最新进展',
  sourceCount: 5,
  reportCount: 8,
  firstReportAt: '2026-12-20T08:00:00Z',
  latestAt: '2026-12-21T08:00:00Z',
  sourceNames: ['官网'],
  reports: [
    {
      id: 'article-1',
      title: '首篇报道',
      summary: '报道摘要',
      sourceName: '官网',
      publishedAt: '2026-12-21T08:00:00Z',
      originalUrl: 'https://example.com/1',
      aihotUrl: 'https://example.com/1',
      articleId: 'article-1',
      selected: true,
    },
  ],
  topic: null,
  coverage: [],
  related: [],
  developments: [
    {
      factId: 'fact-1',
      title: '核心进展一',
      firstReportAt: null,
      reportCount: 2,
      representative: null,
    },
  ],
  officialReports: [
    {
      id: 'official-1',
      title: '官方公告',
      summary: '公告摘要',
      sourceName: '官网',
      firstParty: true,
      publishedAt: '2026-12-21T08:00:00Z',
      selected: true,
    },
  ],
}

const trends: NewsTrendsPayload = {
  ...emptyNewsTrends(30),
  total: 120,
  changePercent: 12,
  topicCatalog: [
    {
      slug: 'openai',
      label: 'OpenAI',
      count: 9,
      previousCount: 6,
      delta: 3,
      groupId: 'companies',
      groupLabel: '公司与模型',
      latest: { title: 'OpenAI 最新动态', sourceName: '官网', publishedAt: '2026-12-21T08:00:00Z' },
      dailyCounts: Array.from({ length: 30 }, () => 0),
      momentum: { recentDays: 3, recentCount: 6, priorCount: 3, delta: 3, changePercent: 100 },
    },
    {
      slug: 'agent',
      label: 'Agent 智能体',
      count: 4,
      previousCount: 2,
      delta: 2,
      groupId: 'directions',
      groupLabel: '技术方向',
      latest: { title: 'Agent 最新动态', sourceName: '博客', publishedAt: '2026-12-21T09:00:00Z' },
      dailyCounts: Array.from({ length: 30 }, () => 0),
      momentum: { recentDays: 3, recentCount: 4, priorCount: 2, delta: 2, changePercent: 100 },
    },
  ],
}

const chronicle = {
  type: 'topic-chronicle',
  topic: { slug: 'openai', label: 'OpenAI' },
  days: 30,
  generatedAt: '2026-12-21T08:00:00Z',
  stats: {
    totalArticles: 20,
    totalEvents: 3,
    majorEvents: 1,
    activeDays: 5,
    selectedCount: 4,
    averageScore: 80,
    peakDate: '2026-12-21',
    peakCount: 8,
  },
  daily: [],
  events: [
    {
      key: 'event-1',
      articleId: 'article-1',
      storyId: null,
      title: '大事记事件一',
      summary: '事件摘要',
      publishedAt: '2026-12-21T08:00:00Z',
      firstPublishedAt: '2026-12-21T08:00:00Z',
      sourceName: '官网',
      sourceNames: ['官网'],
      sourceCount: 1,
      articleCount: 1,
      aiScore: 88,
      isSelected: true,
      important: true,
      importance: 9,
      matchedTopics: ['openai'],
    },
  ],
}

vi.mock('@ihui/shared/hooks/use-news-stories-archive', () => ({
  useNewsStoriesArchive: () => ({
    data: archive,
    isLoading: false,
    isFetching: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

vi.mock('@ihui/shared/hooks/use-news-story-detail', () => ({
  useNewsStoryDetail: () => ({
    data: storyDetail,
    isLoading: false,
    error: null,
    refresh: vi.fn(),
  }),
}))

vi.mock('@ihui/shared/hooks/use-news-trends', () => ({
  useNewsTrends: () => ({ data: trends, isLoading: false, error: null, refresh: vi.fn() }),
}))

vi.mock('@ihui/shared/hooks/use-news-topic-chronicle', () => ({
  useNewsTopicChronicle: () => ({
    data: chronicle,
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
  AppModal: (p: { visible?: boolean; children?: ReactNode }) =>
    p.visible ? createElement('div', { 'data-modal': 'true' }, p.children) : null,
  cardSurface: () => ({}),
  badgeBox: {},
  badgeTextStyle: {},
  buttonForeground: () => '#111111',
  PressScale: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  useReduceMotionEnabled: () => true,
  useDialogMaxHeightStyle: () => ({}),
  DIALOG_HEIGHT_RATIOS: {
    stats: 0.45,
    standard: 0.7,
    articleComment: 0.72,
    businessForm: 0.78,
    tall: 0.8,
    extraTall: 0.85,
    nearFull: 0.88,
  },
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
  TextInput: (p: { value?: string; onChangeText?: (value: string) => void }) =>
    createElement('input', {
      value: p.value,
      onChange: (event: { target: { value: string } }) => p.onChangeText?.(event.target.value),
    }),
  Modal: (p: { visible?: boolean; children?: ReactNode }) =>
    p.visible ? createElement('div', { 'data-modal': 'true' }, p.children) : null,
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

describe('RN 事件库与主题总览', () => {
  it('事件库展示状态统计与条目，并可打开原生事件情报室', () => {
    const { container } = render(createElement(NewsStoriesBoard, { t }))
    const text = container.textContent || ''
    expect(text).toContain('AI 事件库')
    expect(text).toContain('某公司发布新一代模型')
    expect(text).toContain('站内已收录 3 篇 · AI 88')
    expect(text).toContain('第 1 / 2 页 · 共 31 条')

    const open = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '查看事件脉络',
    )
    expect(open).toBeTruthy()
    fireEvent.click(open as Element)
    const modalText = container.textContent || ''
    expect(modalText).toContain('事件情报室')
    expect(modalText).toContain('核心进展一')
    expect(modalText).toContain('官方公告')
  })

  it('主题总览按分组展示主题与动能，并可打开主题大事记', () => {
    const onSelectTopic = vi.fn()
    const { container } = render(createElement(NewsTopicsBoard, { onSelectTopic, t }))
    const text = container.textContent || ''
    expect(text).toContain('AI 主题总览')
    expect(text).toContain('公司与模型 · 20')
    expect(text).toContain('OpenAI 最新动态')
    expect(text).toContain('近 3 日 6 条 · 前 3 日 3 条 · +3 (+100%)')

    const chronicleBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '主题大事记',
    )
    expect(chronicleBtn).toBeTruthy()
    fireEvent.click(chronicleBtn as Element)
    expect(container.textContent || '').toContain('大事记事件一')

    const selectBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '查看主题资讯',
    )
    expect(selectBtn).toBeTruthy()
    fireEvent.click(selectBtn as Element)
    expect(onSelectTopic).toHaveBeenCalledWith('openai')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
