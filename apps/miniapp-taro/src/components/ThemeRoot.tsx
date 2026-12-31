// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { View } from '@tarojs/components'
import { AppColorSchemeProvider } from '@ihui/ui-native/color-scheme'
import { createContext, useContext, type ComponentType, type CSSProperties, type PropsWithChildren } from 'react'
import NetworkBanner from '@/components/NetworkBanner'
import { themeWindowBg, useThemeRoot } from '@/lib/theme'
import { skinWindowBg, useSkinClass } from '@/lib/skin'

interface ThemeRootProps extends PropsWithChildren<unknown> {
  className?: string
  style?: CSSProperties
  /**
   * 是否挂连通性浮层,默认 true。两层来源需要显式关:
   * - 跳转占位页(`pages/index/index` 的 weapp 分支)只借一层背景色,不承载内容;
   * - 嵌套场景由下方 ThemeRootNestedContext 自动去重,不靠人工传参。
   */
  banner?: boolean
}

/**
 * 嵌套检测(2026-12-06):连通性浮层必须在整棵树里只有一枚。
 *
 * 反例(本次整站 H5 构建实测):`HomeEntry` 外层包了一层 `<ThemeRoot>`,
 * 里面的 `H5HomePreview` 自带 `<ThemeRoot>`,两层各挂一枚 `NetworkBanner`,
 * 430×932 视口下 y=9 完全重叠 ⇒ 同一句“暂时连不上服务器”叠成双影。
 * 外层挂、内层不挂,是本组件唯一判据;跨页面栈的驻留页由 `banner={false}` 显式关闭。
 */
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
}: ThemeRootProps) {
  const { resolved, themeClass } = useThemeRoot()
  // 整屏皮肤(2026-12-01):与 .dark 同构的类名开关;CSS 变量块在 app.css 的 .skin-ink
  const skinClass = useSkinClass()
  const nested = useContext(ThemeRootNestedContext)
  const cls = ['theme-root', themeClass, skinClass, className].filter(Boolean).join(' ')
  return (
    <AppColorSchemeProvider scheme={resolved}>
      <ThemeRootNestedContext.Provider value>
        <View
          className={cls}
          style={{
            // 皮肤档的窗口底色跟宣纸/夜山走,不能继续用默认灰(状态栏垫高区会露色差)
            backgroundColor: skinClass ? skinWindowBg('ink', resolved) : themeWindowBg(resolved),
            ...style,
          }}
        >
          {children}
          {/* 连通性浮层(2026-12-06):整棵树只挂最外层一枚;嵌套层由 context 自动跳过 */}
          {banner && !nested ? <NetworkBanner /> : null}
        </View>
      </ThemeRootNestedContext.Provider>
    </AppColorSchemeProvider>
  )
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
