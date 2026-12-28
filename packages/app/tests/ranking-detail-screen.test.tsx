// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 排行榜详情页回归锁(2026-12-16,真机暴露三个缺陷后钉住)。
 *
 * 钉三件事:
 *   1. 后端给 level 就显示「第N名 · 等级 X」与「等级: Lv.X」,不再恒定 0;
 *   2. 后端没给 level 就只显示名次,不拿 0 冒充等级;
 *   3. 后端没给 studyHours 就整块不渲染「学习时长」,不显示假的 0h。
 *
 * 这些字段当前无值(`/ranking/users` 只回 level,不回学习时长),所以「不渲染」
 * 才是正确形态;将来后端补字段,组件自动显示,不需要改测试里的角色口径。
 */
import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

vi.mock('../src/theme/tokens', () => ({
  getTokens: () => ({
    text: { primary: '#111111', medium: '#666666', secondary: '#888888' },
    surface: { muted: '#eeeeee', card: '#ffffff' },
  }),
}))

vi.mock('@ihui/ui-native', () => ({
  cardSurface: () => ({}),
  AppImage: () => null,
  Avatar: ({ name }: { name?: string }) => createElement('span', {}, name ?? ''),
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
  return {
    ...actual,
    View: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
    Text: ({ children }: { children?: unknown }) => createElement('span', {}, children as never),
    ScrollView: ({ children }: { children?: unknown }) =>
      createElement('div', {}, children as never),
    StyleSheet: { flatten, create: (s: unknown) => s },
  }
})

import { RankingDetailScreen } from '../src/features/ranking-detail/RankingDetailScreen'

const LABELS: Record<string, string> = {
  'rankingDetail.levelDesc': '等级',
  'rankingDetail.points': '智汇值',
  'rankingDetail.rank': '排名',
  'rankingDetail.studyHours': '学习时长',
  'rankingDetail.rankLabel': '第{rank}名',
}
const t = (key: string, params?: Record<string, string | number>) => {
  const raw = LABELS[key] ?? key
  if (!params) return raw
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`))
}

const base = {
  avatar: 'https://example.com/a.png',
  title: '用户0000',
  rank: 4,
  points: 519,
}

describe('排行详情页字段真实性', () => {
  it('给了等级就显示名次 + 等级,Lv. 与说明同行', () => {
    const { container } = render(
      createElement(RankingDetailScreen, {
        t,
        detail: { ...base, level: 3 },
      } as never),
    )
    const text = container.textContent ?? ''
    expect(text).toContain('第4名')
    expect(text).toContain('等级 3')
    expect(text).toContain('Lv.3')
    expect(text).toContain('519')
    // 后端没给学习时长 ⇒ 整块不出现
    expect(text).not.toContain('学习时长')
  })

  it('没有等级就只说名次,不拿 0 顶', () => {
    const { container } = render(
      createElement(RankingDetailScreen, { t, detail: { ...base } } as never),
    )
    const text = container.textContent ?? ''
    expect(text).toContain('第4名')
    expect(text).not.toContain('等级 0')
    expect(text).not.toContain('Lv.0')
    expect(text).not.toContain('Lv.')
  })

  it('学习时长有真值才显示', () => {
    const { container } = render(
      createElement(RankingDetailScreen, {
        t,
        detail: { ...base, level: 3, studyHours: 12 },
      } as never),
    )
    const text = container.textContent ?? ''
    expect(text).toContain('学习时长')
    expect(text).toContain('12h')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
