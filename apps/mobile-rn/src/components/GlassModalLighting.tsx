// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 平台特有:依赖 react-native-svg(斜向光照层),不进 ui-native 共享包。
import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTheme } from '../context/ThemeContext'

/**
 * 弹层玻璃的受光层(2026-12-14,李总定档:「左上角阳光射入,右下角落光射出」)。
 *
 * 立因:此前 GlassModalSurface 用一道 1.5px 顶缘白线表达厚度,真机上读成横贯全宽的贴纸边
 * (李总原话:顶部亮线太难看)。玻璃的厚度不是一条线,而是光从一侧进来、从对角出去:
 *   ① 左上角泛光:径向光斑,太阳刚打进来最亮,向外散掉;
 *   ② 左上边缘高光:只有顶边左侧约三成 + 左边上段一小截,向右/向下渐隐(不是全宽白线);
 *   ③ 斜向光带:左上→右下整面对角线衰减,给整块面「受光方向」;
 *   ④ 右下角出口光 + 右下边缘收光:对角处一层极淡白,读到光穿过去了;
 *   ⑤ 底缘薄影:压一道黑,让玻璃立起来。
 * 仅用白/黑两档不变量,亮暗各自调 opacity,不新开色值令牌。
 */
export interface GlassModalLightingProps {
  /** 与宿主同档的圆角(px);本层自裁圆角,避免四角漏出直角光 */
  radius: number
}

export function GlassModalLighting({ radius }: GlassModalLightingProps) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const uid = useId().replace(/:/g, '')
  const bloomId = `gm-bloom-${uid}`
  const sunId = `gm-sun-${uid}`
  const exitId = `gm-exit-${uid}`
  const shadeId = `gm-shade-${uid}`
  const brShadeId = `gm-brashade-${uid}`
  const blShadeId = `gm-blshade-${uid}`
  const topEdgeId = `gm-topedge-${uid}`
  const leftEdgeId = `gm-leftedge-${uid}`
  const rightEdgeId = `gm-rightedge-${uid}`

  const edge = dark ? 0.4 : 0.72
  const edgeSoft = dark ? 0.12 : 0.2

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}
    >
      {/* ① ③ ④ ⑤ 整面光 */}
      <Svg width="100%" height="100%">
        <Defs>
          {/* ① 左上角泛光:太阳入口,径向散开 */}
          <RadialGradient id={bloomId} cx="0" cy="0" r="0.85">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.26 : 0.5} />
            <Stop offset="0.32" stopColor="#FFFFFF" stopOpacity={dark ? 0.1 : 0.22} />
            <Stop offset="0.7" stopColor="#FFFFFF" stopOpacity={dark ? 0.02 : 0.05} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          {/* ③ 斜向光带:左上最亮,沿对角线衰减 */}
          <LinearGradient id={sunId} x1="0" y1="0" x2="0.62" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.16 : 0.3} />
            <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={dark ? 0.07 : 0.14} />
            <Stop offset="0.66" stopColor="#FFFFFF" stopOpacity={dark ? 0.02 : 0.04} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          {/* ④ 右下角出口光:对角处起量,越靠角落越亮 */}
          <RadialGradient id={exitId} cx="1" cy="1" r="0.5">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.18 : 0.32} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={dark ? 0.06 : 0.11} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </RadialGradient>
          {/* ⑤ 底缘薄影 */}
          <LinearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={0} />
            <Stop offset="0.72" stopColor="#000000" stopOpacity={dark ? 0.06 : 0.02} />
            <Stop offset="1" stopColor="#000000" stopOpacity={dark ? 0.22 : 0.09} />
          </LinearGradient>
          {/* ⑥ 对角折光:右上角压一层极淡暗(光从左上来,这里是被挡住的背面) */}
          <RadialGradient id={brShadeId} cx="1" cy="0" r="0.42">
            <Stop offset="0" stopColor="#000000" stopOpacity={dark ? 0.18 : 0.08} />
            <Stop offset="0.55" stopColor="#000000" stopOpacity={dark ? 0.05 : 0.025} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </RadialGradient>
          {/* ⑥ 对角折光:左下角同理压暗,与左上泛光拉开明暗对比,面才立体 */}
          <RadialGradient id={blShadeId} cx="0" cy="1" r="0.42">
            <Stop offset="0" stopColor="#000000" stopOpacity={dark ? 0.16 : 0.07} />
            <Stop offset="0.55" stopColor="#000000" stopOpacity={dark ? 0.04 : 0.02} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${sunId})`} />
        <Rect width="100%" height="100%" fill={`url(#${bloomId})`} />
        <Rect width="100%" height="100%" fill={`url(#${exitId})`} />
        <Rect width="100%" height="100%" fill={`url(#${brShadeId})`} />
        <Rect width="100%" height="100%" fill={`url(#${blShadeId})`} />
        <Rect width="100%" height="100%" fill={`url(#${shadeId})`} />
      </Svg>

      {/* ② 顶边高光:只有左侧约三成,向右渐隐 —— 不是之前那条全宽白线 */}
      <View style={[styles.topEdge, { height: 1.5 }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={topEdgeId} x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={edge} />
              <Stop offset="0.16" stopColor="#FFFFFF" stopOpacity={edgeSoft} />
              <Stop offset="0.36" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${topEdgeId})`} />
        </Svg>
      </View>

      {/* ② 左边高光:上段一小截,向下渐隐 */}
      <View style={[styles.leftEdge, { width: 1.5 }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={leftEdgeId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={edge} />
              <Stop offset="0.22" stopColor="#FFFFFF" stopOpacity={edgeSoft} />
              <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${leftEdgeId})`} />
        </Svg>
      </View>

      {/* ④ 右下边缘收光:贴右下角上段,向上渐隐 */}
      <View style={[styles.rightEdge, { width: 1.5 }]}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={rightEdgeId} x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.28 : 0.4} />
              <Stop offset="0.3" stopColor="#FFFFFF" stopOpacity={edgeSoft} />
              <Stop offset="0.62" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${rightEdgeId})`} />
        </Svg>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  topEdge: { position: 'absolute', left: 0, right: 0, top: 0 },
  leftEdge: { position: 'absolute', left: 0, top: 0, bottom: '55%' },
  rightEdge: { position: 'absolute', right: 0, bottom: 0, height: '34%' },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
