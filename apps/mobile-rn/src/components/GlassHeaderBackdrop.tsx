// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import { loadAndroidGlassModule, nativeGlassTarget } from '../theme/native-glass'
import { NativeGlassSurface } from './NativeGlassSurface'
import { NavGlassAmbient } from './NavGlassAmbient'
import { useTheme } from '../context/ThemeContext'
import { tokens as tk } from '../theme/active-tokens'

/**
 * 共享屏页头的 RN 真玻璃背景(2026-12-06)。
 *
 * `packages/app` 的 GlassHeader 只提供插槽,真玻璃在这里落地:
 * - iOS 26+:`GlassView` 系统材质;
 * - Android 13–16:同尺寸 `GlassBackdropSource` + `AndroidGlassView` AGSL 折射;
 * - 没有原生能力的旧二进制 / Expo Go:返回 null,共享屏页头保持原来的透明布局,
 *   不额外加一层假的渐变底。
 */
export function GlassHeaderBackdrop({
  borderRadius = 0,
  backdropSource,
}: {
  borderRadius?: number
  backdropSource?: string
}) {
  const target = nativeGlassTarget()
  const rawId = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const sourceId = `ihui-header-ambient-${rawId}`
  const { resolvedTheme } = useTheme()
  const baseColor = resolvedTheme === 'dark' ? tk.surface.dark : tk.surface.light

  if (!target) return null

  const GlassBackdropSource =
    target === 'android' ? loadAndroidGlassModule()?.GlassBackdropSource : null

  // 有页面级取样源(GlassScreen 注入)时,玻璃必须直接引用它,不能再自己包一层
  // 环境光取样源 —— 那样采到的是渐变而不是正文,页头永远是实心条。
  if (backdropSource) {
    return (
      <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <NavGlassAmbient borderRadius={borderRadius} />
        </View>
        <NativeGlassSurface
          style={StyleSheet.absoluteFill}
          cornerRadius={borderRadius}
          variant="clear"
          blurRadius={8}
          backdropSource={target === 'android' ? backdropSource : undefined}
        />
      </View>
    )
  }

  return (
    <View style={[styles.fill, { borderRadius, overflow: 'hidden' }]}>
      {GlassBackdropSource ? (
        <GlassBackdropSource name={sourceId} style={StyleSheet.absoluteFill} pointerEvents="none">
          {/* 取样源必须有实底，NavGlassAmbient 自身是半透明；否则 capture 读到透明并渲染成黑条。 */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: baseColor }]} />
          <NavGlassAmbient borderRadius={borderRadius} />
        </GlassBackdropSource>
      ) : (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <NavGlassAmbient borderRadius={borderRadius} />
        </View>
      )}
      <NativeGlassSurface
        style={StyleSheet.absoluteFill}
        cornerRadius={borderRadius}
        variant="clear"
        blurRadius={8}
        backdropSource={target === 'android' ? sourceId : undefined}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  fill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
