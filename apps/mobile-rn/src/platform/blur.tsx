// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 平台适配层(纯色模式,2026-12-14 李总「本项目彻底不用液态玻璃了」)。
 *
 * 本文件此前承担两件事:
 * 1. `BlurTargetView` —— Android 原生玻璃/expo-blur 的取样源容器,额外套一层
 *    `GlassBackdropSource` 原生视图;
 * 2. `BlurView` —— expo-blur 的直接导出,各弹层/顶栏/底栏用它做真模糊。
 *
 * 现在两件都不要了:取样源只是一个普通 View(仍接收 ref,调用方零改动),
 * `BlurView` 退化成不透明纯色块 —— **不含任何模糊**。
 * 文件名与导出名保留,避免 9 个屏与若干弹层的 import 连锁改动;
 * 内部已没有任何 expo-blur / 原生玻璃代码。
 */

import { forwardRef, type ComponentType } from 'react'
import { View, type StyleProp, type ViewProps } from 'react-native'

/** 取样源容器 → 普通 View。ref 依旧可用(styled forwardRef),调用方不需要改。 */
export const BlurTargetView = forwardRef<View, ViewProps>((props, ref) => (
  <View ref={ref} {...props} />
))
BlurTargetView.displayName = 'BlurTargetView'

/**
 * 取样源名字(纯色模式下已无意义)。
 * 保留导出只为不动 5 个主屏的 `backdropSource={backdropSourceFor(ref)}` 调用:
 * 现在恒返回空串,消费方(NavChrome)也不再读它。
 */
export function backdropSourceFor(_ref: unknown): string {
  return ''
}

/**
 * `BlurView` 的历史签名(expo-blur):调用方会传 intensity / tint / blurMethod / blurTarget。
 * 纯色模式下这些参数全部忽略,只保留 style 与 children —— 渲染出来是一块纯色面。
 * 用 `ComponentType<Record<string, unknown>>` 承接,避免各处调用点因多余 props 报类型错。
 */
export const BlurView: ComponentType<Record<string, unknown>> = ({ style, children }) => (
  <View style={style as StyleProp<never>}>{children as never}</View>
)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
