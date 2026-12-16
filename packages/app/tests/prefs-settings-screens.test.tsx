// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { ApiSettingsScreen } from '../src/features/api-settings/ApiSettingsScreen'
import { SwitchPrefsScreen } from '../src/features/switch-prefs/SwitchPrefsScreen'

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

describe('开关偏好与接口设置两屏品牌化精修', () => {
  it('开关偏好展示品牌主卡、设置计数、补齐内边距的卡片与行锚点', () => {
    const { getByTestId, getByText } = render(
      <SwitchPrefsScreen
        t={t}
        colorScheme="light"
        onBack={() => undefined}
        title="偏好设置"
        items={[{ key: 'notify', label: '消息通知', desc: '接收重要提醒' }]}
        values={{ notify: true }}
        loading={false}
        error={null}
        onToggle={() => undefined}
        onRetry={() => undefined}
      />,
    )
    expect(getByTestId('switch-prefs-hero')).toBeTruthy()
    expect(getByText('IHUI PREFERENCES')).toBeTruthy()
    expect(getByText('switchPrefs.heroCountLabel')).toBeTruthy()
    expect(getByTestId('switch-prefs-card')).toBeTruthy()
    expect(getByTestId('switch-pref-row-notify')).toBeTruthy()
  })

  it('接口设置展示品牌主卡与配置卡片锚点', () => {
    const { getByTestId, getByText } = render(
      <ApiSettingsScreen
        t={t}
        config={{
          token: 'demo-token',
          baseUrl: 'https://api.aizhs.top',
          botId: 'bot-1',
          timeout: 30,
        }}
        showToken={false}
        saving={false}
        testing="idle"
        testMsg=""
        toast=""
        loading={false}
        defaultBaseUrl="https://api.aizhs.top"
        defaultTimeout={30}
        onConfigChange={() => undefined}
        onToggleShowToken={() => undefined}
        onSave={() => undefined}
        onReset={() => undefined}
        onTest={() => undefined}
        onBack={() => undefined}
        colorScheme="light"
      />,
    )
    expect(getByTestId('api-settings-hero')).toBeTruthy()
    expect(getByText('IHUI API')).toBeTruthy()
    expect(getByTestId('api-settings-card')).toBeTruthy()
  })
})
