// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { FavoriteScreen } from '../src/features/favorite/FavoriteScreen'
import { HistoryScreen } from '../src/features/history/HistoryScreen'
import { SearchScreen } from '../src/features/search/SearchScreen'
import type { FavoriteItemRow, HistoryItem, SearchScreenItem } from '../src/types'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const el =
    (tag: string) =>
    ({
      children,
      testID,
      accessibilityRole,
      accessibilityLabel,
    }: {
      children?: ReactNode
      testID?: string
      accessibilityRole?: string
      accessibilityLabel?: string
    }) =>
      createElement(
        tag,
        {
          'data-testid': testID,
          role: accessibilityRole,
          'aria-label': accessibilityLabel,
        },
        typeof children === 'function' ? null : children,
      )
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1 }
  const FlatList = <T,>({
    data = [],
    renderItem,
    ListEmptyComponent,
  }: {
    data?: T[]
    renderItem?: (info: { item: T; index: number }) => ReactNode
    ListEmptyComponent?: ReactNode
  }) =>
    createElement(
      'div',
      null,
      data.length === 0
        ? (ListEmptyComponent ?? null)
        : data.map((item, index) =>
            createElement(
              'div',
              { key: (item as { id?: string }).id ?? index },
              renderItem?.({ item, index }),
            ),
          ),
    )
  return {
    ...actual,
    useColorScheme: () => 'light',
    View: el('div'),
    Text: el('span'),
    ScrollView: el('div'),
    FlatList,
    TouchableOpacity: ({
      children,
      disabled,
      onPress,
    }: {
      children?: ReactNode
      disabled?: boolean
      onPress?: () => void
    }) => createElement('button', { disabled: disabled === true, onClick: onPress }, children),
    TextInput: ({
      value,
      onChangeText,
      onSubmitEditing,
      placeholder,
    }: {
      value?: string
      onChangeText?: (text: string) => void
      onSubmitEditing?: () => void
      placeholder?: string
    }) =>
      createElement('input', {
        value,
        placeholder,
        onChange: (e: { target: { value: string } }) => onChangeText?.(e.target.value),
        onKeyDown: (e: { key: string }) => {
          if (e.key === 'Enter') onSubmitEditing?.()
        },
      }),
    Image: ({ source }: { source?: { uri?: string } }) =>
      createElement('img', { src: source?.uri }),
    RefreshControl: () => null,
    Pressable: ({
      children,
      onPress,
      testID,
    }: {
      children?: ReactNode | ((state: { pressed: boolean }) => ReactNode)
      onPress?: () => void
      testID?: string
    }) =>
      createElement(
        'div',
        { onClick: onPress, 'data-testid': testID },
        typeof children === 'function' ? children({ pressed: false }) : children,
      ),
    ActivityIndicator: () => createElement('i', { 'data-test': 'spinner' }),
    Keyboard: { dismiss: () => undefined },
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 2,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default },
    Animated: {
      View: el('div'),
      Text: el('span'),
      Value: class {
        constructor(public v: number) {}
        setValue() {}
        stopAnimation() {}
        interpolate() {
          return this
        }
      },
      timing: () => ({
        start: (cb?: (r: { finished: boolean }) => void) => cb?.({ finished: true }),
      }),
      spring: () => ({ start: (cb?: () => void) => cb?.() }),
      parallel: () => ({ start: (cb?: () => void) => cb?.() }),
    },
    Easing: {
      out: (f: unknown) => f,
      in: (f: unknown) => f,
      inOut: (f: unknown) => f,
      linear: (f: unknown) => f,
      cubic: (f: unknown) => f,
    },
    StyleSheet,
  }
})

const t = (key: string, vars?: Record<string, string | number>) => {
  const parts = Object.entries(vars ?? {}).map(([k, v]) => `${k}=${v}`)
  return parts.length > 0 ? `${key}[${parts.join(',')}]` : key
}

const HISTORY_ITEMS: HistoryItem[] = [
  {
    id: 'h1',
    targetId: 'c1',
    targetType: 'article',
    title: '历史文章',
    visitedAt: '2026-12-17',
    meta: '2 次浏览',
  },
]

const FAVORITE_ITEMS: FavoriteItemRow[] = [
  {
    id: 'f1',
    targetType: 'article',
    targetId: 'a1',
    title: '收藏文章',
    cover: null,
    createdAt: '2026-12-17',
  },
]

const SEARCH_RESULTS: SearchScreenItem[] = [
  { id: 's1', type: 'article', title: '搜索结果', summary: '摘要' },
]

afterEach(cleanup)

describe('搜索、历史与收藏三屏品牌化精修', () => {
  it('搜索页发现态展示品牌主卡与搜索范围,结果态仍渲染结果卡', () => {
    const baseProps = {
      t,
      keyword: '',
      loading: false,
      error: '',
      searched: false,
      onKeywordChange: () => undefined,
      onSearch: () => undefined,
      onPressItem: () => undefined,
      onBack: () => undefined,
      colorScheme: 'light' as const,
    }
    const discover = render(<SearchScreen {...baseProps} results={[]} />)
    expect(discover.getByTestId('search-hero')).toBeTruthy()
    expect(discover.getByText('IHUI SEARCH')).toBeTruthy()
    expect(discover.getByText('search.scope')).toBeTruthy()
    cleanup()

    const results = render(
      <SearchScreen {...baseProps} keyword="文章" searched results={SEARCH_RESULTS} />,
    )
    expect(results.queryByTestId('search-hero')).toBeNull()
    expect(results.getByText('搜索结果')).toBeTruthy()
  })

  it('历史页展示 BrandHero 主卡与带测试锚点的历史卡片', () => {
    const { getByTestId, getByText } = render(
      <HistoryScreen
        t={t}
        items={HISTORY_ITEMS}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onPressItem={() => undefined}
        onBack={() => undefined}
        onDeleteItem={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('history-hero')).toBeTruthy()
    expect(getByText('IHUI HISTORY')).toBeTruthy()
    expect(getByText('history.heroSubtitle')).toBeTruthy()
    expect(getByTestId('history-card-h1')).toBeTruthy()
    expect(getByTestId('history-delete-h1')).toBeTruthy()
  })

  it('收藏页展示 BrandHero 主卡、类型页签与收藏卡片', () => {
    const { getByTestId, getByText } = render(
      <FavoriteScreen
        t={t}
        items={FAVORITE_ITEMS}
        activeTab="all"
        onSelectTab={() => undefined}
        loading={false}
        refreshing={false}
        loadingMore={false}
        error=""
        onRefresh={() => undefined}
        onLoadMore={() => undefined}
        onDelete={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('favorite-hero')).toBeTruthy()
    expect(getByText('IHUI FAVORITES')).toBeTruthy()
    expect(getByText('favorite.heroSubtitle')).toBeTruthy()
    expect(getByTestId('favorite-tab-switch')).toBeTruthy()
    expect(getByTestId('favorite-card-f1')).toBeTruthy()
    expect(getByTestId('favorite-delete-f1')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
