// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '../context/ThemeContext'

export interface GlassBarLightingProps {
  /** 按压径向受光中心(相对玻璃条左上角,px);不传则只画静态受光层 */
  pressGlow?: { x: number; y: number } | null
  /**
   * 只画按压径向光,不画静态 sheen / 顶部薄影 / rim。
   * iOS 26 与 Android 13+ 的原生材质已经自带边缘折射和受光,再叠一层静态光会变成
   * 双层白边;这里只借 Glisse 的 `.lg-glass:after` 按压光语义,补原生材质没有的
   * 「手指按下去那一下」的局部提亮。
   */
  pressOnly?: boolean
}

/**
 * 顶栏 / 底栏共用的玻璃受光层(2026-12-05,借鉴 Glisse 的 rim-light / sheen 分层)。
 *
 * 只借视觉原理,不引入其 Web 组件:RN 没有 SVG 背景折射,真实透镜效果做不了;
 * 但玻璃的「上缘高光 + 顶部内侧薄影 + 斜向柔光」是纯叠层,能在不换结构、
 * 不加第三方依赖的前提下把 0.44 半透明底的塑料感压下去。
 *
 * 参数取自 Glisse 的玻璃语义,按本项目已定玻璃底 0.44 重新调低:
 * - rim:顶边中心亮、两端收暗的受光带,近似其 rimMap 的 facing 光照,
 *   亮色白 0.30 → 0.05,暗色白 0.13 → 0.02;不是四边均匀白描边;
 * - sheen:亮色白 0.14 → 0.04 → 0,暗色白 0.08 → 0.02 → 0;
 * - 顶部薄影:亮色黑 0.04,暗色黑 0.10,只压 18px,不碰内容基线;
 * - 按压径向光:借用其 `.lg-glass:after` 的 240px 径向语义,按 180px 收敛,
 *   白 0.07 → 0.02 → 0,只由底栏按压触发。
 *
 * 必须放在 GLASS_BAR_CLIP 内:圆角裁剪和 overflow:hidden 由宿主承担,
 * 本层只画光,不画背景、不投外阴影、不接收点击。
 */
export function GlassBarLighting({ pressGlow, pressOnly = false }: GlassBarLightingProps = {}) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const uid = useId().replace(/:/g, '')
  const sheenId = `glass-sheen-${uid}`
  const shadeId = `glass-shade-${uid}`
  const rimId = `glass-rim-${uid}`
  const glowId = `glass-glow-${uid}`

  if (pressOnly) {
    if (!pressGlow) return null
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%">
          <Defs>
            <RadialGradient
              id={glowId}
              gradientUnits="userSpaceOnUse"
              cx={pressGlow.x}
              cy={pressGlow.y}
              r={180}
            >
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.07} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.02} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${glowId})`} />
        </Svg>
      </View>
    )
  }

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
          <LinearGradient id={rimId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.02 : 0.05} />
            <Stop offset="0.18" stopColor="#FFFFFF" stopOpacity={dark ? 0.08 : 0.18} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={dark ? 0.13 : 0.3} />
            <Stop offset="0.82" stopColor="#FFFFFF" stopOpacity={dark ? 0.08 : 0.18} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={dark ? 0.02 : 0.05} />
          </LinearGradient>
          {pressGlow ? (
            <RadialGradient
              id={glowId}
              gradientUnits="userSpaceOnUse"
              cx={pressGlow.x}
              cy={pressGlow.y}
              r={180}
            >
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.07} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0.02} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          ) : null}
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${sheenId})`} />
        <Rect width="100%" height="18" fill={`url(#${shadeId})`} />
        <Rect width="100%" height="1" fill={`url(#${rimId})`} />
        {pressGlow ? <Rect width="100%" height="100%" fill={`url(#${glowId})`} /> : null}
      </Svg>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
