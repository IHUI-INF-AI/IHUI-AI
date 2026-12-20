// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { PointHistoryScreen } from '../src/features/point-history/PointHistoryScreen'
import { PointRuleScreen } from '../src/features/point-rule/PointRuleScreen'
import { PointsRecordScreen } from '../src/features/points-record/PointsRecordScreen'
import { TokenValueScreen } from '../src/features/token-value/TokenValueScreen'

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

describe('积分历史、积分记录与积分规则三屏品牌化精修', () => {
  it('积分历史展示品牌主卡、流水计数与卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <PointHistoryScreen
        t={t}
        items={[
          { id: 'p1', action: '签到奖励', points: 10, balance: 110, createdAt: '2026-12-17' },
        ]}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('point-history-hero')).toBeTruthy()
    expect(getByText('IHUI POINTS')).toBeTruthy()
    expect(getByText('pointHistory.heroCountLabel')).toBeTruthy()
    expect(getByTestId('point-history-card-p1')).toBeTruthy()
    // 金额统一按“分 → 元两位小数”展示，变动后余额不能裸露原始分
    expect(getByText('+0.10')).toBeTruthy()
    expect(getByText('pointHistory.balance: 1.10')).toBeTruthy()
  })

  it('积分记录展示品牌主卡、记录计数与余额卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <PointsRecordScreen
        t={t}
        items={[
          {
            id: 'pr1',
            source: '任务奖励',
            amount: 20,
            type: 'earn',
            balanceAfter: 120,
            createdAt: '2026-12-17',
          },
        ]}
        balance={120}
        activeTab="all"
        onSelectTab={() => undefined}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('points-record-hero')).toBeTruthy()
    expect(getByText('pointsRecord.heroCountLabel')).toBeTruthy()
    expect(getByTestId('points-record-card-pr1')).toBeTruthy()
    expect(getByText('+0.20')).toBeTruthy()
    expect(getByText('pointsRecord.balanceAfter: 1.20')).toBeTruthy()
  })

  it('积分规则展示品牌主卡、规则计数与卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <PointRuleScreen
        t={t}
        items={[{ id: 'rule1', action: '每日签到', points: 5, desc: '每天签到可得积分' }]}
        loading={false}
        refreshing={false}
        error=""
        onRefresh={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('point-rule-hero')).toBeTruthy()
    expect(getByText('pointRule.heroCountLabel')).toBeTruthy()
    expect(getByTestId('point-rule-card-rule1')).toBeTruthy()
  })

  it('智汇值页余额与流水同样按元两位小数展示，不再出现“万”单位', () => {
    const { container, queryByText } = render(
      <TokenValueScreen
        t={t}
        balance={{ balance: 500981, frozen: 1200, totalUsed: 100 }}
        records={[
          { id: 'tv1', type: 'cost', title: 'AI 对话', amount: -120, time: '2026-12-21' },
        ]}
        loading={false}
        refreshing={false}
        error=""
        activeTab="all"
        onSelectTab={() => undefined}
        onRefresh={() => undefined}
        onRecharge={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(container.textContent).toContain('5009.81')
    expect(container.textContent).toContain('12.00')
    expect(container.textContent).toContain('1.00')
    expect(container.textContent).toContain('-1.20')
    expect(queryByText(/50\.1万|万$/)).toBeNull()
  })
})
