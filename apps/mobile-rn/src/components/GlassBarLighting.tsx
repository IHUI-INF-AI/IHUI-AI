// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { withAlpha } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'
import { tokens as tk } from '../theme/active-tokens'

/**
 * 顶栏 / 底栏共用的玻璃受光层(2026-12-05,借鉴 Glisse 的 rim-light / sheen 分层)。
 *
 * 只借视觉原理,不引入其 Web 组件:RN 没有 SVG 背景折射,真实透镜效果做不了;
 * 但玻璃的「上缘高光 + 顶部内侧薄影 + 斜向柔光」是纯叠层,能在不换结构、
 * 不加第三方依赖的前提下把 0.44 半透明底的塑料感压下去。
 *
 * 参数取自 Glisse 的玻璃语义,按本项目已定玻璃底 0.44 重新调低:
 * - rim:亮色白 0.30 / 暗色白 0.13(其 --lg-rim-shine 同量级);
 * - sheen:亮色白 0.14 → 0.04 → 0,暗色白 0.08 → 0.02 → 0;
 * - 顶部薄影:亮色黑 0.04,暗色黑 0.10,只压 18px,不碰内容基线。
 *
 * 必须放在 GLASS_BAR_CLIP 内:圆角裁剪和 overflow:hidden 由宿主承担,
 * 本层只画光,不画背景、不投外阴影、不接收点击。
 */
export function GlassBarLighting() {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const uid = useId().replace(/:/g, '')
  const sheenId = `glass-sheen-${uid}`
  const shadeId = `glass-shade-${uid}`

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={sheenId} x1="0" y1="0" x2="0.85" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.08 : 0.14} />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={dark ? 0.02 : 0.04} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={dark ? 0.1 : 0.04} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${sheenId})`} />
        <Rect width="100%" height="18" fill={`url(#${shadeId})`} />
      </Svg>
      <View
        style={[styles.rim, { backgroundColor: withAlpha(tk.surface.light, dark ? 0.13 : 0.3) }]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  rim: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
