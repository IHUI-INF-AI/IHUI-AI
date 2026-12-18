// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { CouponScreen } from '../src/features/coupon/CouponScreen'
import { InviteScreen } from '../src/features/invite/InviteScreen'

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
    ListHeaderComponent,
    ListEmptyComponent,
  }: {
    data?: T[]
    renderItem?: (info: { item: T; index: number }) => ReactNode
    ListHeaderComponent?: ReactNode
    ListEmptyComponent?: ReactNode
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

afterEach(cleanup)

describe('邀请记录与优惠券两屏品牌化精修', () => {
  it('邀请页展示品牌主卡、已邀请计数、邀请码与记录卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <InviteScreen
        t={t}
        info={{ inviteCode: 'IHUI2026', totalInvited: 5, totalReward: 88 }}
        records={[
          {
            id: 'r1',
            nickname: '好友甲',
            invitedAt: '2026-12-17',
            reward: 10,
            status: 'completed',
          },
        ]}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onShare={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('invite-hero')).toBeTruthy()
    expect(getByText('IHUI INVITE')).toBeTruthy()
    expect(getByText('invite.heroCountLabel')).toBeTruthy()
    expect(getByText('IHUI2026')).toBeTruthy()
    expect(getByTestId('invite-card-r1')).toBeTruthy()
  })

  it('优惠券页展示品牌主卡、当前券数量、状态页签与券卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <CouponScreen
        t={t}
        items={[
          {
            id: 'c1',
            name: '新人立减券',
            amount: 10,
            minSpend: 50,
            validUntil: '2026-12-31',
            status: 'available',
          },
        ]}
        activeTab="available"
        onSelectTab={() => undefined}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('coupon-hero')).toBeTruthy()
    expect(getByText('IHUI COUPONS')).toBeTruthy()
    expect(getByText('coupon.heroCountLabel')).toBeTruthy()
    expect(getByTestId('coupon-tab-switch')).toBeTruthy()
    expect(getByTestId('coupon-card-c1')).toBeTruthy()
  })
})
