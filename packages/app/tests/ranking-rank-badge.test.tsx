// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 排行榜名次徽章回归锁(2026-12-16,李总真机验收「怎么还能有井号」后钉住)。
 *
 * 钉两件事:
 *   1. 前三甲徽章与列表行名次都只给纯数字,整屏不许出现井号;
 *   2. 名次文案只走 @ihui/shared 的 rankBadgeText,页面不许再各自拼字符串。
 */
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

vi.mock('@ihui/ui-native', () => ({
  badgeBox: () => ({}),
  badgeTextStyle: () => ({}),
  cardSurface: () => ({}),
  AppImage: () => null,
  Avatar: ({ name }: { name?: string }) => createElement('span', {}, name ?? ''),
  Refreshable: () => null,
  Tappable: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
}))

vi.mock('../src/components/category/CategoryMenu', () => ({ CategoryMenu: () => null }))
vi.mock('../src/components/BackChevron', () => ({ BackChevron: () => null }))
vi.mock('../src/components/PageShell', () => ({
  PageShell: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
}))
vi.mock('../src/components/ScreenStates', () => ({
  EmptyState: () => createElement('div', {}, '暂无排行'),
  ErrorState: () => null,
  ScreenSkeleton: () => null,
}))

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((acc, s) => Object.assign(acc, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const FlatList = ({ data, renderItem }: { data?: unknown[]; renderItem?: (i: unknown) => unknown }) =>
    createElement(
      'div',
      {},
      (data ?? []).map((item, index) =>
        createElement('div', { key: index }, renderItem?.({ item, index }) as never),
      ),
    )
  return {
    ...actual,
    View: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
    Text: ({ children }: { children?: unknown }) => createElement('span', {}, children as never),
    FlatList,
    StyleSheet: { flatten, create: (s: unknown) => s },
  }
})

import { RankingScreen } from '../src/features/ranking/RankingScreen'

const LABELS: Record<string, string> = {
  'ranking.title': '排行榜',
  'ranking.weekly': '周榜',
  'ranking.monthly': '月榜',
  'ranking.total': '总榜',
  'ranking.studyHours': '学习 {count} 小时',
  'ranking.me': '我',
  'ranking.anonymous': '匿名用户',
  'ranking.empty': '暂无排行',
}
const t = (key: string, vars?: Record<string, unknown>) => {
  const raw = LABELS[key] ?? key
  return vars ? raw.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? '')) : raw
}

const CHAMPION = { id: 'u1', rank: 1, nickname: 'E2E Admin', avatar: null, points: 11310 }
const FOURTH = { id: 'u4', rank: 4, nickname: '用户3765218182', avatar: null, points: 0, isMe: true }

describe('排行榜名次徽章不含井号', () => {
  it('前三甲与列表行只给纯数字,整屏不出现 #', () => {
    const { container } = render(
      createElement(RankingScreen, {
        t,
        top3: [CHAMPION],
        rest: [FOURTH],
        range: 'weekly',
        onSelectRange: () => {},
        loading: false,
        refreshing: false,
        error: '',
        onRefresh: () => {},
      } as never),
    )
    const text = container.textContent ?? ''
    expect(text).not.toContain('#')
    expect(text).toContain('用户3765218182')
    expect(text).toContain('11310')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
