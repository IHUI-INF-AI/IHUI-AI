// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 共享 UI 基件的「当前色档」唯一入口。
 *
 * 为什么需要它:
 *   AppImage / Input / Refreshable / Switch 这四个基件都要「按亮暗选 token」,
 *   此前各自 `useColorScheme()` 直接问系统,**绕过了用户的主题选择**
 *   (`themeMode` = light / dark / system,由 apps/mobile-rn 的 ThemeProvider 解析成 resolvedTheme)。
 *   症状:用户把 App 设成「亮色」而手机是暗色模式时,正文按亮色画、基件按暗色画。
 *
 * 为什么住在 ui-native 而不是 packages/app:
 *   这四个基件在 ui-native 里,而 packages/app 反过来依赖 ui-native。Provider 必须比
 *   消费方更低,否则 app 就不能用这些基件。
 *
 * 为什么用 Context 而不是在共享层再读一遍 themeStore:
 *   themeStore 实例由端创建(带 AsyncStorage 传输、带账号级云同步),再造一个就是第二真相源。
 *   这里只做「端把解析结果递进来」;端外(测试 / 无 Provider)回落系统值,与改造前逐字一致。
 */

import { createContext, useContext, type ReactNode } from 'react'
import { useColorScheme } from './rn'

/** 端注入的解析结果;null = 没有端上下文(测试 / 独立渲染) */
export const AppColorSchemeContext = createContext<'light' | 'dark' | null>(null)

/**
 * 基件取色档:端注入的 resolvedTheme 优先,没有就回落系统值。
 * 只该用它取代 `useColorScheme()` —— 后者在 App 内等于「无视用户设置」。
 */
export function useAppColorScheme(): 'light' | 'dark' {
  const injected = useContext(AppColorSchemeContext)
  const system = useColorScheme()
  if (injected) return injected
  return system === 'dark' ? 'dark' : 'light'
}

/** 端根节点用:把已解析的色档递进共享层 */
export function AppColorSchemeProvider({
  scheme,
  children,
}: {
  scheme: 'light' | 'dark'
  children: ReactNode
}) {
  return <AppColorSchemeContext.Provider value={scheme}>{children}</AppColorSchemeContext.Provider>
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
