// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Text, View } from '@tarojs/components'
import { AppColorSchemeProvider } from '@ihui/ui-native/color-scheme'
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ComponentType,
  type CSSProperties,
  type PropsWithChildren,
  type ReactNode,
} from 'react'
import { getRnTokens, rnRadius, TARO_RPX_PER_PX } from '@ihui/design-tokens'
import {
  FLOAT_BOX_FONT_SIZE_PX,
  FLOAT_BOX_ICON_SIZE_PX,
  FLOAT_BOX_TEXT_LINE_HEIGHT_PX,
} from '@ihui/shared/ui/float-box-spec'
import { chipSurface, type BarTheme } from '@/constants/bar-surface'
import {
  LOADING_INLINE_PADDING_X_PX,
  LOADING_INLINE_PADDING_Y_PX,
  LOADING_LABEL_FONT_PX,
  LOADING_LABEL_GAP_PX,
  loadingSpinnerBoxStyle,
} from '@ihui/shared/ui/loading-spec'
import { useAuthReadyGate } from '@/hooks/use-auth-ready-gate'
import LineIcon from '@/components/LineIcon'
import { t, useI18n } from '@/i18n'
import { themeWindowBg, useAppTheme, useThemeRoot } from '@/lib/theme'
import { getNetworkStatus, subscribeNetworkStatus } from '@/lib/network-status'
import { skinWindowBg, useSkinClass } from '@/lib/skin'
import { toUnit as unit } from '@/utils/rpx'
import { getTopBarMetrics } from '@/utils/system-info'
import type { ConnectivityBannerKind } from '@ihui/shared/utils/connectivity'

interface ThemeRootProps extends PropsWithChildren<unknown> {
  className?: string
  style?: CSSProperties
  /**
   * 是否挂连通性浮层,默认 true。两层来源需要显式关:
   * - 跳转占位页(`pages/index/index` 的 weapp 分支)只借一层背景色,不承载内容;
   * - 嵌套场景由下方 ThemeRootNestedContext 自动去重,不靠人工传参。
   */
  banner?: boolean
  /**
   * 壳挂载即取数的页面：等小程序冷启动鉴权判定落定后再渲染子屏，避免打出 401 错误态。
   * 等的是「鉴权判定落定」而非「已登录」；未登录但已判定照常放行，由壳自己的 401 处理。
   */
  authGate?: boolean
  /**
   * 自定义导航 RN 壳页：把系统状态栏高度垫在顶部，避免 NavBar 被状态栏/胶囊压住。
   * 仅 custom nav 壳页使用；原生导航页保持默认 false，避免多垫一层。
   */
  safeArea?: boolean
  /**
   * 首页/社区/我的这类承载 RN 壳的 tab 页：外层补 `rn-home-viewport` 整页视口壳，
   * 给 flex:1 子屏确定父高度。需与 safeArea 搭配用于 RN 壳页。
   */
  viewport?: boolean
}

/**
 * 嵌套检测(2026-12-06):连通性浮层必须在整棵树里只有一枚。
 *
 * 反例(本次整站 H5 构建实测):`HomeEntry` 外层包了一层 `<ThemeRoot>`,
 * 里面的 `H5HomePreview` 自带 `<ThemeRoot>`,两层各挂一枚 `NetworkBanner`,
 * 430×932 视口下 y=9 完全重叠 ⇒ 同一句“暂时连不上服务器”叠成双影。
 * 外层挂、内层不挂,是本组件唯一判据;跨页面栈的驻留页由 `banner={false}` 显式关闭。
 */
const SLIDE_MS = 250

/** 三档语义前景(图标色):玻璃底是统一一档,差异只在图标与文案。 */
export function networkBannerTone(resolved: BarTheme, banner: ConnectivityBannerKind): string {
  const tk = getRnTokens(resolved)
  if (banner === 'offline') return tk.danger.DEFAULT
  if (banner === 'slow') return tk.warning.amberText
  return tk.text.secondary
}

const KIND_ICON = {
  offline: 'wifi-off',
  slow: 'wifi',
  unconfirmed: 'circle-help',
} as const

const NETWORK_BANNER_HOST_STYLE: CSSProperties = {
  position: 'fixed',
  top: unit(8),
  left: 0,
  right: 0,
  zIndex: 9999,
  display: 'flex',
  flexDirection: 'row',
  justifyContent: 'center',
  paddingLeft: unit(16),
  paddingRight: unit(16),
  pointerEvents: 'none',
}

export function networkBannerPillStyle(resolved: BarTheme, entered: boolean): CSSProperties {
  const tk = getRnTokens(resolved)
  return {
    // 玻璃面(顶栏/底栏同一枚):底 + 描边 + 圆角 + 模糊 + 投影,此处只叠几何与进场
    ...chipSurface(resolved),
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    gap: unit(8),
    maxWidth: '80%',
    paddingTop: unit(10),
    paddingBottom: unit(10),
    paddingLeft: unit(16),
    paddingRight: unit(16),
    borderRadius: unit(rnRadius.xl),
    color: tk.text.primary,
    transform: entered ? 'translateY(0)' : 'translateY(-110%)',
    opacity: entered ? 1 : 0,
    transition: `transform ${SLIDE_MS}ms ease, opacity ${SLIDE_MS}ms ease`,
    pointerEvents: 'none',
  }
}

const TEXT_STYLE: CSSProperties = {
  // 字号走 rpx() 换算,不用 taroType 的 '28rpx' 字面量:inline style 里的 rpx 在 H5 不生效
  // (utils/rpx 头注的既发事故),weapp 原生端仍按 rpx 输出,两端视觉同档。
  fontSize: unit(FLOAT_BOX_FONT_SIZE_PX),
  lineHeight: unit(FLOAT_BOX_TEXT_LINE_HEIGHT_PX),
}

export function NetworkBanner() {
  const { t } = useI18n()
  const { resolved } = useAppTheme()
  const [state, setState] = useState(getNetworkStatus())
  const [entered, setEntered] = useState(false)

  useEffect(() => subscribeNetworkStatus(() => setState(getNetworkStatus())), [])

  const visible = state.banner !== 'none'

  // 每次从无到有都重播入场(与 RN 的滑入一致);退场直接卸载,不拦内容
  useEffect(() => {
    if (!visible) {
      setEntered(false)
      return undefined
    }
    const id = setTimeout(() => setEntered(true), 16)
    return () => clearTimeout(id)
  }, [visible])

  if (!visible) return null

  const messageKey =
    state.banner === 'unconfirmed'
      ? state.reason === 'probe-target-unreachable'
        ? 'network.serverUnreachable'
        : 'network.probeUnavailable'
      : state.banner === 'offline'
        ? 'network.offline'
        : 'network.slow'

  return (
    <View style={NETWORK_BANNER_HOST_STYLE} data-kind={state.banner}>
      <View style={networkBannerPillStyle(resolved, entered)}>
        <LineIcon
          name={KIND_ICON[state.banner]}
          size={FLOAT_BOX_ICON_SIZE_PX * TARO_RPX_PER_PX}
          color={networkBannerTone(resolved, state.banner)}
        />
        <Text style={{ ...TEXT_STYLE, color: getRnTokens(resolved).text.primary }}>
          {t(messageKey)}
        </Text>
      </View>
    </View>
  )
}

/** 鉴权就绪前的加载态：直角几何全部消费 @ihui/shared/ui/loading-spec，与 RN 区块级 Loading 同源。 */
function AuthGateLoading() {
  return (
    <View
      className="flex flex-col items-center justify-center"
      style={{
        paddingTop: unit(LOADING_INLINE_PADDING_Y_PX),
        paddingBottom: unit(LOADING_INLINE_PADDING_Y_PX),
        paddingLeft: unit(LOADING_INLINE_PADDING_X_PX),
        paddingRight: unit(LOADING_INLINE_PADDING_X_PX),
      }}
    >
      <View style={{ ...loadingSpinnerBoxStyle(unit), marginBottom: unit(LOADING_LABEL_GAP_PX) }}>
        <View className="w-3xl h-3xl rounded-full border-2 border-line-container border-t-line-selected animate-spin" />
      </View>
      <Text className="text-muted-foreground" style={{ fontSize: unit(LOADING_LABEL_FONT_PX) }}>
        {t('tail.8')}
      </Text>
    </View>
  )
}

/**
 * 鉴权就绪门（原 AuthReadyGate）：壳承载页挂载即取数，等冷启动鉴权判定落定再放行。
 * 只在 authGate 档挂载，未声明该档的 ThemeRoot 不订阅鉴权状态。
 *
 * 等的是「鉴权判定落定」(gateReady)，**不是**「已登录」(gate.allow)：
 * 未登录但已判定时照常渲染真相源，由壳自己的 401 处理显示错误态；
 * 若这里等 allow，未登录用户会永久停在加载中，比原来更差。
 */
function AuthReadyContent({ children }: { children: ReactNode }) {
  // gate 对象每次渲染都是新字面量，但 waitUntilReady 是稳定引用 ⇒ 解构后作依赖，effect 不会因新对象重跑。
  const { ready: gateReady, waitUntilReady } = useAuthReadyGate()
  const [ready, setReady] = useState(gateReady)
  useEffect(() => {
    if (gateReady) {
      setReady(true)
      return
    }
    return waitUntilReady(() => setReady(true))
  }, [gateReady, waitUntilReady])
  if (!ready) return <AuthGateLoading />
  return <>{children}</>
}

const ThemeRootNestedContext = createContext(false)

/**
 * 页面主题根容器(2026-09-03 立)— 所有页面的最外层 View 统一替换为本组件。
 *
 * 作用:
 * - 挂载 .theme-root 基础类(背景/文字色绑定 token)+ .dark 类(暗色时,
 *   app.css 的 .dark 变量块随子树生效,与 web 端 tokens.css .dark 同源)
 * - 订阅 eventCenter 主题变化(settings 页切换后全端实时响应)
 * - useDidShow 重放原生 chrome(导航栏/tabBar/窗口背景),幂等
 * - 背景同时写 inline 实色:2026-11-27 实测自定义导航栏页的分包 CSS 里
 *   `--color-background` 未落到 page 根,只靠 `.theme-root` 的 var() 会让状态栏/顶部
 *   垫高区透明,露出原生黑底(顶部出现一条黑带)。inline 值随 resolved 主题实时切换。
 *
 * 用法:<ThemeRoot> 替换页面原根 <View className="page-xxx"> →
 *       <ThemeRoot className="page-xxx">(原 className 传入,不丢样式)。
 */
export default function ThemeRoot({
  children,
  className = '',
  style,
  banner = true,
  safeArea = false,
  viewport = false,
  authGate = false,
}: ThemeRootProps) {
  const { resolved, themeClass } = useThemeRoot()
  // 整屏皮肤(2026-12-01):与 .dark 同构的类名开关;CSS 变量块在 app.css 的 .skin-ink
  const skinClass = useSkinClass()
  const nested = useContext(ThemeRootNestedContext)
  const cls = ['theme-root', themeClass, skinClass, className].filter(Boolean).join(' ')
  const statusBarHeight = safeArea ? getTopBarMetrics().statusBarHeight : 0
  const root = (
    <AppColorSchemeProvider scheme={resolved}>
      <ThemeRootNestedContext.Provider value>
        <View
          className={cls}
          style={{
            // 皮肤档的窗口底色跟宣纸/夜山走,不能继续用默认灰(状态栏垫高区会露色差)
            backgroundColor: skinClass ? skinWindowBg('ink', resolved) : themeWindowBg(resolved),
            // 自定义导航壳页：给 flex:1 子屏确定视口高度，并把状态栏高度计入盒内
            ...(safeArea
              ? { height: '100vh', boxSizing: 'border-box', paddingTop: statusBarHeight }
              : null),
            ...style,
          }}
        >
          {authGate ? <AuthReadyContent>{children}</AuthReadyContent> : children}
          {/* 连通性浮层(2026-12-06):整棵树只挂最外层一枚;嵌套层由 context 自动跳过 */}
          {banner && !nested ? <NetworkBanner /> : null}
        </View>
      </ThemeRootNestedContext.Provider>
    </AppColorSchemeProvider>
  )
  return viewport ? <View className="rn-home-viewport">{root}</View> : root
}

/** 用统一主题根包裹共享屏，避免每个小程序页面重复套壳。 */
export function withThemeRoot(Shell: ComponentType): ComponentType {
  return function ThemedShellPage() {
    return (
      <ThemeRoot>
        <Shell />
      </ThemeRoot>
    )
  }
}
