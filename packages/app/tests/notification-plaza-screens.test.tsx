// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { NotificationListScreen } from '../src/features/notification/NotificationListScreen'
import { PlazaScreen } from '../src/features/plaza/PlazaScreen'
import type { NotificationListItem, PlazaItem } from '../src/types'

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

vi.mock('../src/components/category/CategoryMenu', () => ({
  CategoryMenu: () => createElement('div', { 'data-testid': 'category-menu-stub' }),
}))

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  const floop = (style: unknown): Record<string, unknown> => {
    if (style === null || style === undefined) return {}
    if (Array.isArray(style))
      return style.reduce<Record<string, unknown>>((a, s) => Object.assign(a, floop(s)), {})
    if (typeof style === 'object') return style as Record<string, unknown>
    return {}
  }
  const domProps = (p: Record<string, unknown>): Record<string, unknown> => {
    const { style, children, testID, accessibilityRole, accessibilityLabel, ...rest } = p
    return {
      ...rest,
      ...(testID ? { 'data-testid': testID } : {}),
      ...(accessibilityRole ? { role: accessibilityRole } : {}),
      ...(accessibilityLabel ? { 'aria-label': accessibilityLabel } : {}),
      'data-style': JSON.stringify(floop(style)),
      children: children as never,
    }
  }
  const el = (tag: string) => (p: Record<string, unknown>) => createElement(tag, domProps(p))
  const View = el('div')
  const Text = el('span')
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1, flatten: (s: unknown) => s }
  const FlatList = <T,>({
    data = [],
    renderItem,
    ListEmptyComponent,
    ListHeaderComponent,
  }: {
    data?: T[]
    renderItem?: (info: { item: T; index: number }) => ReactNode
    ListEmptyComponent?: ReactNode
    ListHeaderComponent?: ReactNode
  }) =>
    createElement(
      'div',
      null,
      ListHeaderComponent ?? null,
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
    View,
    Text,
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

const NOTICES: NotificationListItem[] = [
  {
    id: 'n1',
    type: 'system',
    title: '系统通知',
    content: '内容',
    read: false,
    createdAt: '2026-12-17',
  },
  {
    id: 'n2',
    type: 'order',
    title: '订单通知',
    content: '内容',
    read: true,
    createdAt: '2026-12-16',
  },
]

const PLAZA_ITEMS: PlazaItem[] = [
  {
    id: 'p1',
    title: '需要一个 AI 客服',
    description: '自动回复客户咨询',
    creator: '李总',
    status: 'waiting',
    price: '100',
    createdAt: '2026-12-17 10:00:00',
  },
]

afterEach(cleanup)

describe('通知列表与需求广场品牌化精修', () => {
  it('原生通知页展示品牌主卡与未读分区头,宿主自绘页头时不重复渲染', () => {
    const base = {
      t,
      items: NOTICES,
      loading: false,
      refreshing: false,
      error: '',
      onRefresh: () => undefined,
      onBack: () => undefined,
      onArchive: () => undefined,
      groupUnread: true,
      colorScheme: 'light' as const,
    }
    const native = render(<NotificationListScreen {...base} />)
    expect(native.getByTestId('notification-hero')).toBeTruthy()
    expect(native.getByText('IHUI NOTIFICATIONS')).toBeTruthy()
    expect(native.getByText('notificationList.heroSubtitle')).toBeTruthy()
    expect(native.getByTestId('notification-unread-header')).toBeTruthy()
    cleanup()

    const web = render(<NotificationListScreen {...base} hideHeader />)
    expect(web.queryByTestId('notification-hero')).toBeNull()
    expect(web.getByTestId('notification-unread-header')).toBeTruthy()
  })

  it('需求广场展示品牌主卡并给双列卡片稳定测试锚点', () => {
    const { getByTestId, getByText } = render(
      <PlazaScreen
        t={t}
        items={PLAZA_ITEMS}
        loading={false}
        refreshing={false}
        loadingMore={false}
        error=""
        status="waiting"
        search=""
        showSearch={false}
        onRefresh={() => undefined}
        onEndReached={() => undefined}
        onStatusChange={() => undefined}
        onSearchChange={() => undefined}
        onSubmitSearch={() => undefined}
        onPressItem={() => undefined}
        onPublish={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('plaza-hero')).toBeTruthy()
    expect(getByText('IHUI PLAZA')).toBeTruthy()
    expect(getByText('plaza.index.heroSubtitle')).toBeTruthy()
    expect(getByTestId('plaza-card-p1')).toBeTruthy()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
