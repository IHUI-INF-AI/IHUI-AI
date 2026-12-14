// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode, RefObject } from 'react'
import { StyleSheet, type View } from 'react-native'
import { loadAndroidGlassModule, nativeGlassTarget } from '../theme/native-glass'
import { tokens as tk } from '../theme/active-tokens'
import { BlurTargetView } from '../platform/blur'

/**
 * 页面级玻璃取样源(2026-12-06,统一页头第四刀)。
 *
 * 此前二级页的 `GlassHeaderBackdrop` 把 `NavGlassAmbient` 自己包进
 * `GlassBackdropSource`,玻璃采样到的只是环境渐变,不是正文 —— 页头看起来
 * 永远是实心条。这里把**正文**包进取样源,页头玻璃作为它的兄弟层压在上面,
 * 才能折射真实内容;玻璃本身不能位于自己的取样源内部,所以本组件只包正文。
 */
export function GlassScreenBackdrop({
  sourceId,
  children,
  blurTargetRef,
}: {
  sourceId: string
  children: ReactNode
  blurTargetRef?: RefObject<View | null>
}) {
  const target = nativeGlassTarget()
  const GlassBackdropSource =
    target === 'android' ? loadAndroidGlassModule()?.GlassBackdropSource : null

  if (GlassBackdropSource) {
    // 取样源必须自带不透明底色：页面根容器的背景在 source 之外，玻璃只采 source 自身
    // 的 RenderNode。顶部留白区若透明，capture 路径会把它读成黑色，页头变成黑条。
    const backgroundColor = tk.surface.bg

    return (
      <GlassBackdropSource name={sourceId} style={[styles.fill, { backgroundColor }]}>
        {children}
      </GlassBackdropSource>
    )
  }

  // 没有 AGSL 原生取样源(Android 13~16 的 hidden API 把 setBackdropRenderEffect 拒了):
  // 正文交给 expo-blur 的 BlurTargetView 做取样,页头 BlurView 指向同一个 ref ——
  // 这是这条链路里唯一还能落地的「原生真模糊」:正文滚到页头背后会被真高斯模糊糊开,
  // 不是画上去的白条。2026-12-14 李总「现在需要看到原生液态玻璃」。
  return (
    <BlurTargetView ref={blurTargetRef} style={styles.sourceFill}>
      {children}
    </BlurTargetView>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  /**
   * 取样源容器必须显式列布局 + 撑满宽度。
   * 2026-12-14 真机:只给 flex:1 时 ExpoBlurTargetView 在 Android 上按默认
   * 主轴排布,GlassScreen 的 body(fragment 两个子节点)被横向摆开,整页右移、
   * 左侧留白、页头只剩右半截。这里锁死 column + stretch + 满宽。
   */
  sourceFill: {
    flex: 1,
    width: '100%',
    flexDirection: 'column',
    alignItems: 'stretch',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
