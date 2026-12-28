// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

const captured = vi.hoisted(() => ({
  categoryMenu: null as null | {
    items: Array<{ id: string; label: string }>
    selectedId: string
    onSelect: (id: string) => void
    testID?: string
  },
}))

vi.mock('../src/components/category/CategoryMenu', () => ({
  CategoryMenu: (props: {
    items: Array<{ id: string; label: string }>
    selectedId: string
    onSelect: (id: string) => void
    testID?: string
  }) => {
    captured.categoryMenu = props
    return null
  },
}))

vi.mock('../src/components/TextField', () => ({ TextField: () => null }))

vi.mock('@ihui/ui-native', () => ({
  badgeBox: () => ({}),
  badgeTextStyle: () => ({}),
  buttonForeground: () => '#fff',
  cardSurface: () => ({}),
  cardSurfaceRaised: () => ({}),
  Button: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
  Loading: () => null,
  Tappable: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
  Refreshable: () => null,
  useReduceMotionEnabled: () => false,
}))

vi.mock('react-native', () => ({
  ScrollView: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
  StyleSheet: { create: (styles: unknown) => styles, hairlineWidth: 1 },
  Text: ({ children }: { children?: unknown }) => createElement('span', {}, children as never),
  View: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
  Pressable: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
  Animated: {
    View: ({ children }: { children?: unknown }) => createElement('div', {}, children as never),
    Value: class {
      interpolate() {
        return this
      }
    },
    timing: () => ({ start: () => {} }),
  },
  Easing: { out: (f: unknown) => f, quad: (f: unknown) => f },
  useReduceMotionEnabled: () => false,
}))

import { TeamKnowledgeScreen } from '../src/features/team-knowledge/TeamKnowledgeScreen'

const LABELS: Record<string, string> = {
  'teamKnowledge.kindAll': '全部',
  'teamKnowledge.kind.memory': '记忆',
  'teamKnowledge.kind.wiki': '文档',
  'teamKnowledge.kind.card': '卡片',
}

function t(key: string): string {
  return LABELS[key] ?? key
}

const SPACE = {
  id: 'space-1',
  name: '产品组知识库',
  visibility: 'team' as const,
  myRole: 'owner' as const,
}

function renderScreen(overrides: Record<string, unknown> = {}) {
  return render(
    createElement(TeamKnowledgeScreen, {
      t,
      teamId: 'team-1',
      onChangeTeamId: () => {},
      spaces: [SPACE],
      selectedSpaceId: SPACE.id,
      onSelectSpace: () => {},
      members: [],
      items: [],
      kind: '',
      onSelectKind: () => {},
      loading: false,
      error: null,
      onSearch: () => {},
      onCreateSpace: () => Promise.resolve(),
      ...overrides,
    } as never),
  )
}

describe('团队知识条目类型筛选', () => {
  it('页面级类型筛选走唯一 CategoryMenu，四档齐全且默认选中全部', () => {
    captured.categoryMenu = null
    renderScreen()
    const menu = captured.categoryMenu
    expect(menu).not.toBeNull()
    expect(menu?.testID).toBe('team-knowledge-kind-filter')
    expect(menu?.items).toEqual([
      { id: 'all', label: '全部' },
      { id: 'memory', label: '记忆' },
      { id: 'wiki', label: '文档' },
      { id: 'card', label: '卡片' },
    ])
    expect(menu?.selectedId).toBe('all')
  })

  it('选中类型映射为宿主筛选值，全部映射回空串', () => {
    const onSelectKind = vi.fn()
    renderScreen({ kind: 'memory', onSelectKind })
    expect(captured.categoryMenu?.selectedId).toBe('memory')
    captured.categoryMenu?.onSelect('wiki')
    expect(onSelectKind).toHaveBeenLastCalledWith('wiki')
    captured.categoryMenu?.onSelect('all')
    expect(onSelectKind).toHaveBeenLastCalledWith('')
  })

  it('未注入筛选回调时不渲染类型筛选', () => {
    captured.categoryMenu = null
    renderScreen({ onSelectKind: undefined })
    expect(captured.categoryMenu).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
