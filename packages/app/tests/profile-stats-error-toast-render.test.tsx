// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「统计加载失败统一走顶部滑下错误弹窗」的真实渲染锁(2026-12-18 李总定档)。
 *
 * 页内不再插红色 errorBar:错误文案只走全项目唯一出口 ErrorToast(宿主顶部滑下);
 * 恢复入口 = 从没拿到过统计且宿主接了 onRetryStats 时,整块六格统计格可轻点重试。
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

// ErrorToast 用替身记录"有没有走顶部滑下弹窗",这是统一出口的观察点。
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
  // 透传 accessibilityRole ⇒ data-a11y,让 "页内不出现 alert 角色" 这一格可以断言。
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
    // 否则"点统计格重试"这条断言是在点一个不存在的东西。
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

describe('ProfileScreen 统计失败统一走顶部滑下错误弹窗(真实渲染 + 真实点击)', () => {
  it('过期态:错误只走 ErrorToast,页内不再出现 alert 红条;轻点统计格真回调重试', () => {
    const onRetryStats = vi.fn()
    const { container, queryByText } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: null,
        error: '登录已过期，请重新登录',
        onRetryStats,
      }),
    )

    // 1) 错误文案走统一 ErrorToast 顶部滑下出口,且不在页内正文里渲染一遍
    expect(toastMessages).toEqual(['登录已过期，请重新登录'])
    expect(queryByText('登录已过期，请重新登录')).toBeNull()
    // 2) 页内没有内嵌 alert 错误条
    expect(container.querySelector('[data-a11y="alert"]')).toBeNull()
    // 3) 统计格变成可点重试,点下去真触发宿主的恢复动作
    const retry = container.querySelector('button[aria-label="profile.clickRetry"]')
    expect(retry).toBeTruthy()
    fireEvent.click(retry as HTMLButtonElement)
    expect(onRetryStats).toHaveBeenCalledTimes(1)
  })

  it('自定义重试文案:宿主给了 retryLabel 就用它(过期时说"重新登录"而不是"点击重试")', () => {
    const onRetryStats = vi.fn()
    const { container } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: null,
        error: '登录已过期',
        onRetryStats,
        retryLabel: '重新登录',
      }),
    )
    expect(container.querySelector('button[aria-label="profile.clickRetry"]')).toBeNull()
    const retry = container.querySelector('button[aria-label="重新登录"]')
    expect(retry).toBeTruthy()
    fireEvent.click(retry as HTMLButtonElement)
    expect(onRetryStats).toHaveBeenCalledTimes(1)
  })

  it('web 形态(不传 onRetryStats):错误照走 ErrorToast,统计格不可点 —— 既有行为零影响', () => {
    const { container } = render(
      createElement(ProfileScreen, {
        ...baseProps,
        stats: null,
        error: '加载失败',
      }),
    )
    expect(toastMessages).toEqual(['加载失败'])
    expect(container.querySelector('[data-a11y="alert"]')).toBeNull()
    expect(container.querySelector('button[aria-label="profile.clickRetry"]')).toBeNull()
  })

  it('有旧值只是刷新失败:保留六格数据,不换成错误条,统计格也不可点重试', () => {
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
    expect(container.querySelector('button[aria-label="profile.clickRetry"]')).toBeNull()
    expect(toastMessages).toEqual(['刷新失败'])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
