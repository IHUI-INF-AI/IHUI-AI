// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「统计失败常驻提示条」的真实渲染锁。
 *
 * 与 `src/features/profile/__tests__/stats-error-bar.test.ts`(纯函数判据)分工不同:
 * 那一份钉"什么条件下该显示",这一份钉"显示了以后用户真能点到、点了真能恢复,
 * 并且同一句话不会被 4 秒即消的 toast 再说一遍"。
 *
 * 立因(2026-12-15):登录态过期后「我的」页六格统计只剩一排 `--`,而恢复入口此前只有
 * 一条 4 秒后消失的 toast —— 用户既看不见原因,也没有可点的动作。真机像素证据需要
 * 稳定设备窗口,这一层用 jsdom 真实渲染把交互行为先钉死(不冒充真机验收)。
 */
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render } from '@testing-library/react'

// 提升到工厂之上:vi.mock 工厂会被提升到 import 之前,普通顶层 const 会落进 TDZ。
const { toastMessages } = vi.hoisted(() => ({ toastMessages: [] as string[] }))

vi.mock('lucide-react-native', async () => {
  const { lucideMock } = await import('./helpers/lucide-mock')
  return lucideMock()
})

// ErrorToast 用替身记录"有没有被要求弹",因为这正是去重判据的观察点。
vi.mock('../src/components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) => {
    if (typeof message === 'string' && message.trim()) toastMessages.push(message)
    return null
  },
}))

vi.mock('../src/components/ScreenStates', async () => {
  const { screenStatesMock } = await import('./helpers/screen-states-mock')
  return screenStatesMock({
    ScreenSkeleton: () => createElement('div', { 'data-testid': 'profile-skeleton' }),
  })
})

vi.mock('../src/components/MoreLink', () => ({
  useFontMultiplier: () => 1,
}))

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  // 透传 accessibilityRole ⇒ data-a11y,让 "errorBar 是 alert 角色" 这一格可以断言,
  // 而不是只断言"屏上有这段文字"。
  const el =
    (tag: string) =>
    ({
      children,
      accessibilityRole,
      accessibilityLabel,
    }: {
      children?: ReactNode
      accessibilityRole?: string
      accessibilityLabel?: string
    }) =>
      createElement(
        tag,
        { 'data-a11y': accessibilityRole, 'aria-label': accessibilityLabel },
        children,
      )
  const StyleSheet = { create: <T,>(s: T) => s, hairlineWidth: 1 }
  return {
    ...actual,
    useColorScheme: () => 'light',
    View: el('div'),
    Text: el('span'),
    ScrollView: el('div'),
    // design-tokens 的 rnRadius/rnSpacing 经 PixelRatio/Dimensions 换算,缺这两个导出整屏直接抛
    PixelRatio: {
      get: () => 2,
      getFontScale: () => 2,
      getPixelSizeForLayoutSize: (n: number) => n,
      roundToNearestPixel: (n: number) => n,
    },
    Dimensions: { get: () => ({ width: 390, height: 844 }) },
    Platform: { OS: 'ios', select: (o: Record<string, unknown>) => o.ios ?? o.default },
    TouchableOpacity: ({ children, disabled }: { children?: ReactNode; disabled?: boolean }) =>
      createElement('button', { disabled: disabled === true }, children),
    ActivityIndicator: () => createElement('i', { 'data-test': 'spinner' }),
    RefreshControl: () => null,
    // Tappable(ui-native)的可点容器承载是 Pressable:桩成 button 并透传 onPress/无障碍名,
    // 否则"点重试"这条断言是在点一个不存在的东西。
    Pressable: ({
      children,
      disabled,
      onPress,
      accessibilityRole,
      accessibilityLabel,
    }: {
      children?: ReactNode
      disabled?: boolean
      onPress?: () => void
      accessibilityRole?: string
      accessibilityLabel?: string
    }) =>
      createElement(
        'button',
        {
          disabled: disabled === true,
          onClick: onPress as never,
          'data-a11y': accessibilityRole,
          'aria-label': accessibilityLabel,
        },
        typeof children === 'function' ? null : children,
      ),
    StyleSheet,
  }
})

import { ProfileScreen } from '../src/features/profile/ProfileScreen'

/** 极简 t:把键直接当文案回显,断言面就是"哪个键出现在什么条件下" */
const t = (key: string) => key

const user = { nickname: '系统管理员', phone: '18643389808', email: '502319984@qq.com' }

const zeroStats = {
  courseCount: 0,
  favoriteCount: 0,
  followingCount: 0,
  fansCount: 0,
  points: 0,
}

const baseProps = {
  t,
  user,
  menuSections: [],
  onNavigate: () => undefined,
  onLogout: () => undefined,
  onToast: () => undefined,
}

afterEach(() => {
  cleanup()
  toastMessages.length = 0
})

describe('ProfileScreen 统计失败常驻提示条(真实渲染 + 真实点击)', () => {
  it('过期态:渲染 alert 角色提示条,点重试真回调,且不再重复弹 toast', () => {
    const onRetryStats = vi.fn()
    const { container, getByText } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: null,
        error: '登录已过期，请重新登录',
        onRetryStats,
      }),
    )

    // 1) 阻断条以 alert 角色出现,并带出错误原因
    const bar = container.querySelector('[data-a11y="alert"]')
    expect(bar).toBeTruthy()
    expect(getByText('登录已过期，请重新登录')).toBeTruthy()

    // 2) 同一句话不再走 4 秒即消的 toast(去重:一个入口只说一遍)
    expect(toastMessages).toEqual([])

    // 3) 用户点"点击重试"能真正触发宿主的恢复动作
    const retry = getByText('profile.clickRetry').closest('button') as HTMLButtonElement
    expect(retry).toBeTruthy()
    fireEvent.click(retry)
    expect(onRetryStats).toHaveBeenCalledTimes(1)
  })

  it('自定义重试文案:宿主给了 retryLabel 就用它(过期时说"重新登录"而不是"点击重试")', () => {
    const { getByText, queryByText } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: null,
        error: '登录已过期',
        onRetryStats: vi.fn(),
        retryLabel: '重新登录',
      }),
    )
    expect(getByText('重新登录')).toBeTruthy()
    expect(queryByText('profile.clickRetry')).toBeNull()
  })

  it('web 形态(不传 onRetryStats):不出阻断条,维持原 toast 行为 —— 既有行为零影响', () => {
    const { container } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: null,
        error: '加载失败',
      }),
    )
    expect(container.querySelector('[data-a11y="alert"]')).toBeNull()
    expect(toastMessages).toEqual(['加载失败'])
  })

  it('有旧值只是刷新失败:保留六格数据,不换成阻断条', () => {
    const { container, getByText } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: zeroStats,
        error: '刷新失败',
        onRetryStats: vi.fn(),
      }),
    )
    expect(container.querySelector('[data-a11y="alert"]')).toBeNull()
    expect(getByText('wallet.points')).toBeTruthy()
    expect(toastMessages).toEqual(['刷新失败'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
