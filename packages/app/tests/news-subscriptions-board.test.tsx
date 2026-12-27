// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-subscriptions-rn-test-20261221

import { createElement, type ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { normalizeNewsFeedsDirectory } from '@ihui/shared/news'
import { NewsSubscriptionsBoard } from '../src/features/news/NewsSubscriptionsBoard'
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

const directory = normalizeNewsFeedsDirectory({
  type: 'feeds',
  streams: [
    {
      id: 'selected',
      label: '精选情报',
      description: '编辑精选流',
      kind: 'articles',
      cadence: '实时',
      limit: { default: 20, max: 50 },
      atom: {
        path: '/api/news/feeds/selected.xml',
        url: 'https://www.aizhs.top/api/news/feeds/selected.xml',
      },
      rss: {
        path: '/api/news/feeds/selected.rss',
        url: 'https://www.aizhs.top/api/news/feeds/selected.rss',
      },
      json: {
        path: '/api/news/feeds/selected.json',
        url: 'https://www.aizhs.top/api/news/feeds/selected.json',
      },
    },
  ],
  channels: {
    count: 1,
    description: '频道',
    items: [
      {
        id: 'first-party',
        label: '一手情报',
        caption: '自采一手信源',
        atom: {
          path: '/api/news/feeds/channel/first-party.xml',
          url: 'https://www.aizhs.top/api/news/feeds/channel/first-party.xml',
        },
        rss: {
          path: '/api/news/feeds/channel/first-party.rss',
          url: 'https://www.aizhs.top/api/news/feeds/channel/first-party.rss',
        },
        json: {
          path: '/api/news/feeds/channel/first-party.json',
          url: 'https://www.aizhs.top/api/news/feeds/channel/first-party.json',
        },
        full: {
          atom: {
            path: '/api/news/feeds/channel/first-party/full.xml',
            url: 'https://www.aizhs.top/api/news/feeds/channel/first-party/full.xml',
          },
          rss: {
            path: '/api/news/feeds/channel/first-party/full.rss',
            url: 'https://www.aizhs.top/api/news/feeds/channel/first-party/full.rss',
          },
          json: {
            path: '/api/news/feeds/channel/first-party/full.json',
            url: 'https://www.aizhs.top/api/news/feeds/channel/first-party/full.json',
          },
        },
      },
    ],
  },
  topics: {
    count: 1,
    description: '主题',
    items: [
      {
        slug: 'models',
        label: '模型发布',
        group: '方向',
        atom: {
          path: '/api/news/feeds/topic/models.xml',
          url: 'https://www.aizhs.top/api/news/feeds/topic/models.xml',
        },
        rss: {
          path: '/api/news/feeds/topic/models.rss',
          url: 'https://www.aizhs.top/api/news/feeds/topic/models.rss',
        },
        json: {
          path: '/api/news/feeds/topic/models.json',
          url: 'https://www.aizhs.top/api/news/feeds/topic/models.json',
        },
      },
    ],
  },
  opml: {
    path: '/api/news/feeds.opml',
    url: 'https://www.aizhs.top/api/news/feeds.opml',
    defaultFormat: 'atom',
    formats: ['atom', 'rss', 'json'],
    streamCount: 1,
    channelCount: 1,
    topicCount: 1,
    outlineCount: 4,
  },
})

vi.mock('@ihui/shared/hooks/use-news-feeds', () => ({
  useNewsFeeds: () => ({ data: directory, isLoading: false, error: null, refresh: vi.fn() }),
}))

vi.mock('@ihui/ui-native', () => ({
  Button: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  OptionChip: (p: { label: string; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.label),
  openExternal: vi.fn(),
  Refreshable: () => null,
  PressScale: (p: { children?: ReactNode; onPress?: () => void }) =>
    createElement('button', { onClick: p.onPress }, p.children),
  useReduceMotionEnabled: () => true,
  badgeBox: {},
  badgeTextStyle: {},
  cardSurface: () => ({}),
  buttonForeground: () => '#111111',
}))

vi.mock('react-native', () => ({
  Platform: {
    OS: 'ios',
    select: (choices: Record<string, string>) => choices.default ?? choices.ios ?? '',
  },
  useWindowDimensions: () => ({ width: 390, height: 844, scale: 2, fontScale: 1 }),
  View: (p: { children?: ReactNode; style?: unknown }) => createElement('div', null, p.children),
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

describe('RN 订阅中心', () => {
  it('展示内容流、频道普通版/全文版与主题流，并可复制全文地址', () => {
    const onCopy = vi.fn(() => true)
    const onOpenLink = vi.fn()
    const { container } = render(createElement(NewsSubscriptionsBoard, { onCopy, onOpenLink, t }))
    const text = container.textContent || ''
    expect(text).toContain('精选情报')
    expect(text).toContain('一手情报')
    expect(text).toContain('模型发布')
    expect(text).toContain('1 个频道 · 2 条流')

    const fullCopy = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent === '复制全文版',
    )
    expect(fullCopy).toBeTruthy()
    fireEvent.click(fullCopy as Element)
    expect(onCopy).toHaveBeenCalledWith(
      'https://www.aizhs.top/api/news/feeds/channel/first-party/full.xml',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
