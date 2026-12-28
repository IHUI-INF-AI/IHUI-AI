// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 网络提示浮层装车取证(2026-12-06 立)。

// 背景:OfflineBanner 旧形态是 AppInner 里的一行,一出现就把下面的导航容器整体下推
// (用户实报"把下面的容器都给搞窜位置了")。本用例渲染真 App.tsx,钉死两件事:
// ① 提示真的渲染到 App 树上(不是只在组件单测里好看);
// ② 它的载体是 absolute 覆盖层(top 与 FloatBox 同一档),不参与布局流。
// 若被搬回 SafeAreaView 内或改回普通流式 View,这条当场红。
//
// mock 清单沿用 app-root-background-focused-route.test.tsx / push-registrar-wired.test.tsx
// 的已验证口径;唯一新增是 @ihui/rn-app 的最小替身 —— 本用例的被测对象是网络浮层,
// 不是玻璃页头,不能让并行重构中的共享包把这条判据拖红(被测边界要写清楚)。
import { describe, expect, it, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'

// App.tsx 模块求值期读 __DEV__(jsdom 无此全局,不定义即 ReferenceError),按先例置 true。
;(globalThis as Record<string, unknown>).__DEV__ = true

vi.mock('react-native', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    AppRegistry: { registerComponent: vi.fn(), runApplication: vi.fn() },
    LogBox: { ignoreAllLogs: vi.fn() },
  }
})
vi.mock('expo-font', () => ({ useFonts: () => [true] }))
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }))
vi.mock('react-native-safe-area-context', async () => {
  // App 的启动屏(LaunchScreen)读 SafeAreaInsetsContext 做"整屏居中"补偿;
  // 本地替身必须与真实包同 API 面,否则整个 App 树会因缺导出直接渲染失败。
  const { createContext } = await import('react')
  return {
    SafeAreaProvider: ({ children }: { children: unknown }) => children,
    SafeAreaView: ({ children }: { children: unknown }) => children,
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
    SafeAreaInsetsContext: createContext({ top: 0, bottom: 0, left: 0, right: 0 }),
  }
})
vi.mock('@react-navigation/native', () => ({
  createNavigationContainerRef: () => ({
    isReady: () => false,
    getRootState: () => undefined,
    getCurrentRoute: () => undefined,
    navigate: () => {},
    reset: () => {},
    canGoBack: () => false,
    addListener: () => () => {},
  }),
  NavigationContainer: ({ children }: { children: unknown }) => children,
  DarkTheme: {},
  DefaultTheme: {},
  getStateFromPath: () => undefined,
}))
vi.mock('../src/navigation/RootNavigator', () => ({ RootNavigator: () => null }))
vi.mock('../src/navigation/linking', () => ({ linking: {} }))
vi.mock('../src/platform/push', () => ({
  Notifications: {
    addNotificationResponseReceivedListener: () => ({ remove: vi.fn() }),
    getLastNotificationResponseAsync: async () => null,
    clearLastNotificationResponseAsync: async () => {},
  },
}))
vi.mock('../src/navigation/navigation-ref', () => ({
  navigationRef: {
    isReady: () => true,
    getCurrentRoute: () => undefined,
    addListener: () => () => {},
  },
  navigateTo: vi.fn(),
}))
vi.mock('../src/lib/wechat', () => ({ registerWechat: async () => {}, isWechatAvailable: () => false }))
vi.mock('../src/lib/oauth-deeplink', () => ({
  subscribeOAuthDeepLink: () => () => {},
  getInitialOAuthDeepLink: async () => null,
}))
vi.mock('../src/stores/auth-store', () => ({
  rnAuthStore: { getState: () => ({ token: null }) },
  useAuthStore: Object.assign(
    (selector?: (s: { token: null }) => unknown) =>
      selector ? selector({ token: null }) : { token: null },
    { getState: () => ({ token: null }) },
  ),
  hydrateAuth: vi.fn(),
  selectIsAuthenticated: (s: { token: string | null }) => Boolean(s.token),
}))
vi.mock('../src/components/GlobalFloatBox', () => ({ GlobalFloatBox: () => null }))
vi.mock('../src/components/PrivacyPolicyModal', () => ({ PrivacyPolicyModal: () => null }))
vi.mock('../src/components/DevErrorToast', () => ({ DevErrorToast: () => null }))
vi.mock('../src/context/ThemeContext', () => ({
  ThemeProvider: ({ children }: { children: unknown }) => children,
  useTheme: () => ({ resolvedTheme: 'light', skin: null }),
}))
vi.mock('../src/context/AuthContext', () => ({
  AuthProvider: ({ children }: { children: unknown }) => children,
  useAuth: () => ({ token: null }),
}))
// 2026-12-13 App.tsx 启动链新增 detectDeviceLocale()(i18n 出口),整体替换模块会把它抹掉;
// 一律 importOriginal 后再覆盖(与 push-registrar-wired 同一条处置)。
vi.mock('../src/i18n', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    t: (key: string) => key,
    I18nProvider: ({ children }: { children: unknown }) => children,
    useI18n: () => ({ t: (key: string) => `KEY:${key}` }),
  }
})
// 档位直接喂 slow:被测的是"上屏形态",档位判据属共享层,另有 connectivity-grading 用例。
vi.mock('../src/context/NetworkContext', () => ({
  NetworkProvider: ({ children }: { children: unknown }) => children,
  useNetwork: () => ({ banner: 'slow', reason: 'slow-response' }),
}))
vi.mock('../src/hooks/use-push', () => ({ usePush: () => ({ register: vi.fn() }) }))
vi.mock('@ihui/rn-app', async (importOriginal) => {
  const actual = (await importOriginal()) as Record<string, unknown>
  return {
    ...actual,
    PageHeaderProvider: ({ children }: { children: unknown }) => children,
    PageFrameBackdropProvider: ({ children }: { children: unknown }) => children,
    scaleText: actual.scaleText,
  }
})

import App from '../App'
import { FLOAT_BOX_TOP_OFFSET } from '../src/components/FloatBox'

describe('网络提示浮层装车接线', () => {
  it('slow 档真的上屏,载体是 absolute 覆盖层且顶距与 FloatBox 同档(不参与布局流)', async () => {
    const { container } = render(<App />)
    // 隐私门现在异步读 AsyncStorage;默认夹具已预置“已同意”,等 Providers 挂载后断言。
    await waitFor(() => expect(container.textContent).toContain('KEY:network.slow'))
    const leaf = [...container.querySelectorAll<HTMLElement>('*')].find(
      (n) => n.children.length === 0 && n.textContent === 'KEY:network.slow',
    )
    if (!leaf) throw new Error('找不到 slow 档文案节点:接线已断,不得当"没渲染"放行')
    let node: HTMLElement | null = leaf
    while (node && node.style.position !== 'absolute') node = node.parentElement
    if (!node) throw new Error('slow 档不在 absolute 覆盖层里:已退回布局流,会把下面的容器挤下去')
    expect(node.style.top).toBe(`${FLOAT_BOX_TOP_OFFSET}px`)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
