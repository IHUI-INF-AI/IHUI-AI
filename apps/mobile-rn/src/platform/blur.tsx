// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台适配层:为鸿蒙(RNOH + ArkTS 自写桥)留替换点 —— 模糊视图统一从这里取。
// BlurView/BlurTargetView 是组件类型,必须原样透出才能直接当 JSX 用。

import type { ComponentProps, RefObject } from 'react'
import { createContext, useContext, useId } from 'react'
import { StyleSheet, type View } from 'react-native'
import { BlurTargetView as ExpoBlurTargetView, BlurView } from 'expo-blur'
import {
  hasAndroidNativeGlass,
  loadAndroidGlassModule,
  TAB_BAR_GLASS_BACKDROP_SOURCE,
} from '../theme/native-glass'
import { useTheme } from '../context/ThemeContext'
import { tokens as tk } from '../theme/active-tokens'

export { BlurView }
// 抽屉专用取样源:直接取 expo-blur 的 BlurTargetView,不再套 GlassBackdropSource。
// 全局包一层玻璃取样源会把整棵导航树染上 surface 底色,沉浸屏/透明屏可能露边;
// 抽屉只需要 expo-blur 的 RenderNode 取样,直接给原生 BlurTargetView 即可。
export { ExpoBlurTargetView as DrawerBlurTargetView }

/**
 * 全局抽屉取样源(2026-12-07):侧栏是全局 Modal,单屏各自的 BlurTargetView 看不见它;
 * 由 App 在 NavigationContainer 外层包一层 expo-blur 的 BlurTargetView,Drawer 直接取。
 * 这里刻意不套 GlassBackdropSource:抽屉只要 expo-blur 的 RenderNode,不需要玻璃底色。
 * Modal 在 Android 是独立窗口,能否取到主窗口 RenderNode 由原生实现决定 ——
 * 取不到时 BlurView 自身的兜底 + 下面那层压暗仍成立,不会白屏。
 */
export const DrawerBlurBackdropContext = createContext<RefObject<View | null> | null>(null)

export function useDrawerBlurBackdrop(): RefObject<View | null> | null {
  return useContext(DrawerBlurBackdropContext)
}

type BlurTargetViewProps = ComponentProps<typeof ExpoBlurTargetView>

/**
 * 每个取样目标一枚唯一名字。
 *
 * 主 Tab 是 `lazy:false` 的 BottomTabs,5 个主屏会同时挂载;如果所有
 * GlassBackdropSource 都叫同一个名字,native 侧 HashMap 只会留下最后挂载的那个,
 * 当前屏的底栏就会折射到别的屏。这里按 ref 记名,TabBar 用同一枚 ref 取回。
 */
const backdropNames = new WeakMap<object, string>()
let backdropSeq = 0

/** 给 TabBar 用:按 blurTarget ref 找回本屏的取样源名字。 */
export function backdropSourceFor(ref: unknown): string {
  if (ref && typeof ref === 'object') {
    const key = ref as object
    let name = backdropNames.get(key)
    if (!name) {
      // 不依赖“内容先渲染、TabBar 后渲染”的顺序:谁先要名字,谁就把它钉在 ref 上。
      // 否则 TabBar 先渲染时会退回共享名,原生 HashMap 又把多屏折射串到一起。
      name = `${TAB_BAR_GLASS_BACKDROP_SOURCE}-${++backdropSeq}`
      backdropNames.set(key, name)
    }
    return name
  }
  return TAB_BAR_GLASS_BACKDROP_SOURCE
}

/**
 * Android 13+ 的原生玻璃需要“玻璃背后的内容”作为 RenderNode 取样源。
 * 各屏本来就把内容包在 BlurTargetView 里供 expo-blur 取样,这里直接复用同一层:
 * 外面再套 GlassBackdropSource,不新增任何屏幕级改动,也不会把玻璃本身包进去。
 *
 * iOS / web / Android <13 原样返回 expo-blur 的 BlurTargetView,行为不变。
 */
export function BlurTargetView({ ref, ...props }: BlurTargetViewProps) {
  const reactId = useId()
  const { resolvedTheme } = useTheme()
  const backdropColor = resolvedTheme === 'dark' ? tk.surface.dark : tk.surface.light
  const generatedName = `${TAB_BAR_GLASS_BACKDROP_SOURCE}-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  // ref 是对象时以 ref 为键(与 TabBar 共用同一枚名字);没有 ref 的极端用法才退回 useId。
  const sourceName = ref && typeof ref === 'object' ? backdropSourceFor(ref) : generatedName

  if (!hasAndroidNativeGlass()) {
    return <ExpoBlurTargetView ref={ref} {...props} />
  }

  const GlassBackdropSource = loadAndroidGlassModule()?.GlassBackdropSource
  if (!GlassBackdropSource) {
    return <ExpoBlurTargetView ref={ref} {...props} />
  }

  return (
    <GlassBackdropSource
      name={sourceName}
      style={[props.style, { backgroundColor: backdropColor }]}
    >
      <ExpoBlurTargetView
        ref={ref}
        {...props}
        style={[styles.backdropFill, { backgroundColor: backdropColor }]}
      />
    </GlassBackdropSource>
  )
}

const styles = StyleSheet.create({
  backdropFill: {
    flex: 1,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
