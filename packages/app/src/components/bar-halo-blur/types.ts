// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode, RefObject } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { View } from 'react-native'

/**
 * 顶/底悬浮栏「真背景模糊」的取样目标(2026-12-18 李总「模糊呢?没模糊效果吗」)。
 *
 * 为什么需要这一层:Android 上 `expo-blur` 的 BlurView 不会自动模糊"屏幕背后",
 * 必须显式指向一个 `BlurTargetView`(官方 API `blurTarget`);不给就静默降级成纯半透明 ——
 * 这正是"看着像没生效"的坑。于是把「本屏正文是哪块」收成一个显式引用:
 *
 *   · 正文侧:`<BarHaloBlurTarget targetRef={ref}>` 包住本屏滚动内容;
 *   · 浮层侧:`<BarHaloMask blurTarget={ref} blurVersion={v}>`(顶栏 halo / 底栏 halo 共用)。
 *
 * 为什么用 props 而不是全局登记表:一个屏内同时存在"顶栏 + 底栏 + 正文"三者,同屏传同一个
 * ref 天然正确;tab 屏保活时多个屏同时挂载,全局登记表会被"最后挂载者"串台 —— 底部就会糊出
 * 另一个屏的内容。这里坚持同屏显式传参,从结构上排除串台。
 *
 * `version` 只为一件真事:BlurView 在 `componentDidMount` 里用 `findNodeHandle` 绑定目标,
 * 而顶栏 halo 常常先于正文挂载(NavChrome 的正文是它的兄弟,排在后面)。取样容器首帧
 * `onLayout` 后把版本号 +1,halo 据此重建 BlurView 完成绑定。
 */
export type BarHaloBlurTargetRef = RefObject<View | null>

export interface BarHaloBlurTargetProps {
  /** 本屏取样目标引用(顶栏与底栏共用同一枚) */
  targetRef: BarHaloBlurTargetRef
  /** 取样容器首帧就绪:宿主据此把 `blurVersion` +1,让 halo 重建 BlurView */
  onReady?: () => void
  children: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

export interface BarHaloBlurLayerProps {
  /** 取样目标(未传时本层不渲染,退化为纯渐变) */
  target?: BarHaloBlurTargetRef | null
  /** 绑定代次(变化即重建,确保取样目标已就绪) */
  version?: number
  testID?: string
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
