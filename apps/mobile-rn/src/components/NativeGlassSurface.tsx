// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * NativeGlassSurface —— 顶栏 / 底栏的真玻璃承载面(2026-12-05)。
 *
 * 这不是又一层渐变:它把玻璃材质交给系统/原生 shader:
 * - iOS 26+:expo-glass-effect 的 GlassView,底层 UIGlassEffect,
 *   自带边缘折射、镜面高光、自适应色调;
 * - Android 13+:expo-android-glass-view 的 AndroidGlassView,底层
 *   RenderNode 取样 + RenderEffect blur + AGSL 边缘位移/色散;
 * - 其余平台或旧二进制:返回 null,由调用方保留现有
 *   expo-blur + GlassBarLighting 兜底层。
 *
 * 样式纪律:不要把 GLASS_BAR_SURFACE 的 backgroundColor 套在原生玻璃外面,
 * 否则会把折射层整个盖住。外框只留投影,背景/描边交给原生材质。
 */
import type { ReactNode } from 'react'
import { type ColorValue, type ViewProps } from 'react-native'
import { withAlpha } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { tokens as tk } from '../theme/active-tokens'
import {
  loadAndroidGlassModule,
  loadIosGlassModule,
  nativeGlassTarget,
} from '../theme/native-glass'

export interface NativeGlassSurfaceProps extends Omit<ViewProps, 'children'> {
  children?: ReactNode
  /** 圆角(dp);默认与 GLASS_BAR_SURFACE 的 panel 档(12dp) 对齐。 */
  cornerRadius?: number
  /** regular = 磨砂自适应;clear = 更清透、折射更明显。 */
  variant?: 'regular' | 'clear'
  /** Android 13–16 的背景取样源名称;iOS 忽略。 */
  backdropSource?: string
  tintColor?: ColorValue
  /** Android:模糊半径(dp);不传沿用模块按 iOS UIGlassEffect 拟合的档位。 */
  blurRadius?: number
  /** Android:是否启用 AGSL 边缘折射;默认 true(模块默认),旧机无 RuntimeShader 时自动退 blur。 */
  refraction?: boolean
}

export function NativeGlassSurface({
  children,
  cornerRadius = 12,
  variant = 'regular',
  backdropSource,
  tintColor,
  blurRadius,
  refraction,
  style,
  ...rest
}: NativeGlassSurfaceProps) {
  const { resolvedTheme } = useTheme()
  const target = nativeGlassTarget()

  if (target === 'ios') {
    const GlassView = loadIosGlassModule()?.GlassView
    if (!GlassView) return null

    return (
      <GlassView
        {...rest}
        style={style}
        glassEffectStyle={variant}
        tintColor={tintColor}
        colorScheme={resolvedTheme}
      >
        {children}
      </GlassView>
    )
  }

  if (target === 'android') {
    const AndroidGlassView = loadAndroidGlassModule()?.AndroidGlassView
    if (!AndroidGlassView) return null

    return (
      <AndroidGlassView
        {...rest}
        style={style}
        cornerRadius={cornerRadius}
        glassEffectStyle={variant}
        tintColor={tintColor}
        // 没有 backdropSource(例如旧屏没包取样层)或取样未命中(BackdropMode.FLAT)时,
        // 原生模块用这块底色顶上。必须取页底色 surface.bg(明 #F5F5F5 / 暗 #242424):
        // 2026-12-13 模拟器取证 —— 原值 surface.light(#FFFFFF,明暗同值)是"对比白字/白卡面"档,
        // 不是页底色。FLAT 模式下原生侧按 GradientDrawable 画一块圆角矩形(AndroidGlassView.kt
        // commit(): "the tab bar, whose droplet swells past it, would otherwise show a square
        // surface"),12dp 圆角在 1015px 宽的面板上读起来接近直角,四角外露出纯白 ——
        // 用户实报"底部菜单栏后面还有个容器,注意看四个角"正是这块 fallback。
        // 取页底色后与页面同源,FLAT 兜底也读不出边界(门 342 R1 页底单一真相源)。
        fallbackColor={withAlpha(tk.surface.bg, 0.9)}
        theme={resolvedTheme}
        backdropSource={backdropSource}
        blurRadius={blurRadius}
        refraction={refraction}
      >
        {children}
      </AndroidGlassView>
    )
  }

  // 没有原生玻璃:调用方必须自己渲染兜底层;这里不返回假玻璃。
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
