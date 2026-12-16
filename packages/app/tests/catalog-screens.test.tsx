// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { AskListScreen } from '../src/features/ask-list/AskListScreen'
import { BookmarkScreen } from '../src/features/bookmark/BookmarkScreen'
import { McpStoreScreen, type McpStoreItem } from '../src/features/mcp-store/McpStoreScreen'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const flatten = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((a, s) => Object.assign(a, flatten(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const el = (tag: string) => (p: Record<string, unknown>) => {
    const { style, children, testID, accessibilityRole, accessibilityLabel, ...rest } = p
    return createElement(
      tag,
      {
        ...rest,
        ...(testID ? { 'data-testid': testID } : {}),
        ...(accessibilityRole ? { role: accessibilityRole } : {}),
        ...(accessibilityLabel ? { 'aria-label': accessibilityLabel } : {}),
        'data-style': JSON.stringify(flatten(style)),
      },
      typeof children === 'function' ? null : (children as never),
    )
  }
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1, flatten: (s: unknown) => s }
  const FlatList = <T,>({
    data = [],
    renderItem,
    ListEmptyComponent,
    ListFooterComponent,
  }: {
    data?: T[]
    renderItem?: (info: { item: T; index: number }) => ReactNode
    ListEmptyComponent?: ReactNode
    ListFooterComponent?: ReactNode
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
      ListFooterComponent ?? null,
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
    TextInput: el('input'),
    Image: ({ source }: { source?: { uri?: string } }) =>
      createElement('img', { src: source?.uri }),
    RefreshControl: () => null,
    Pressable: ({
      children,
      onPress,
      testID,
      disabled,
    }: {
      children?: ReactNode | ((state: { pressed: boolean }) => ReactNode)
      onPress?: () => void
      testID?: string
      disabled?: boolean
    }) =>
      createElement(
        'div',
        { onClick: disabled === true ? undefined : onPress, 'data-testid': testID },
        typeof children === 'function' ? children({ pressed: false }) : children,
      ),
    ActivityIndicator: () => createElement('i', { 'data-test': 'spinner' }),
    Keyboard: { dismiss: () => undefined },
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 1,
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

const MCP_ITEMS: McpStoreItem[] = [
  {
    key: 'mcp-1',
    serverName: 'demo-server',
    name: '演示服务',
    description: '用于测试的 MCP 服务',
    source: 'official',
    transport: 'sse',
    toolCount: 6,
    installed: true,
    enabled: true,
    grade: 'A',
    reviewStatus: 'approved',
    confirmRequired: false,
  },
  {
    key: 'mcp-2',
    serverName: 'new-server',
    name: '新服务',
    description: '未安装的 MCP 服务',
    source: 'community',
    transport: 'stdio',
    toolCount: 3,
    installed: false,
    enabled: false,
    reviewStatus: 'pending',
    confirmRequired: false,
  },
]

afterEach(cleanup)

describe('MCP 商店、问答与书签三屏品牌化精修', () => {
  it('MCP 商店展示品牌主卡、筛选按钮与补齐内边距的服务卡片', () => {
    const { getByTestId, getByText } = render(
      <McpStoreScreen
        t={t}
        items={MCP_ITEMS}
        filter="all"
        onFilterChange={() => undefined}
        loading={false}
        refreshing={false}
        error=""
        busyKey=""
        onToggle={() => undefined}
        onInstall={() => undefined}
        onUninstall={() => undefined}
        onRefresh={() => undefined}
        onRetry={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('mcp-hero')).toBeTruthy()
    expect(getByText('IHUI MCP STORE')).toBeTruthy()
    expect(getByText('mcpStore.heroInstalledLabel')).toBeTruthy()
    expect(getByTestId('mcp-filter-all')).toBeTruthy()
    expect(getByTestId('mcp-filter-installed')).toBeTruthy()
    expect(getByTestId('mcp-card-mcp-1')).toBeTruthy()
    expect(getByTestId('mcp-card-mcp-2')).toBeTruthy()
  })

  it('问答列表展示品牌主卡与带图标砖的问答卡片', () => {
    const { getByTestId, getByText } = render(
      <AskListScreen
        t={t}
        items={[
          {
            id: 'a1',
            title: '如何接入模型',
            author: '李总',
            answerCount: 2,
            views: 30,
            createdAt: '',
          },
        ]}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onLoadMore={() => undefined}
        onPressItem={() => undefined}
        onCreate={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('ask-hero')).toBeTruthy()
    expect(getByText('IHUI Q&A')).toBeTruthy()
    expect(getByText('askList.heroSubtitle')).toBeTruthy()
    expect(getByTestId('ask-card-a1')).toBeTruthy()
  })

  it('书签页展示品牌主卡并恢复真实卡片表面与稳定操作锚点', () => {
    const { getByTestId, getByText } = render(
      <BookmarkScreen
        t={t}
        items={[
          {
            id: 'b1',
            targetType: 'article',
            targetId: 't1',
            title: '稍后阅读',
            createdAt: '2026-12-17',
          },
        ]}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onPressItem={() => undefined}
        onRemove={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('bookmark-hero')).toBeTruthy()
    expect(getByText('IHUI BOOKMARKS')).toBeTruthy()
    expect(getByText('bookmark.heroSubtitle')).toBeTruthy()
    expect(getByTestId('bookmark-card-b1')).toBeTruthy()
    expect(getByTestId('bookmark-remove-b1')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
