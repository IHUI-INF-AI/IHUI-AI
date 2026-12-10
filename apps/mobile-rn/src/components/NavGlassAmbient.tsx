// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { rnRadius, withAlpha } from '@ihui/design-tokens'
import { currentRnTheme, tokens as tk } from '../theme/active-tokens'

/**
 * 顶栏玻璃的本地环境底(2026-12-05,二级页统一真玻璃)。
 *
 * 主 Tab 的顶栏压在滚动内容上,玻璃能折射真实正文;二级页的正文从顶栏下方开始,
 * 玻璃背后只有页面底色,直接上系统材质会变成一条深灰实心条(设置页样板已证)。
 * 这里在玻璃自身位置铺一层很薄的品牌环境光:朱砂在左、山青在右、顶部一道白,
 * 让边缘折射/色散有可采样的像素,但仍保持页面底色,不额外占一层全屏 RenderNode。
 *
 * 只在 NavChrome 的原生玻璃分支渲染;旧二进制 / Android 12 以下仍走原受光层兜底。
 */
export function NavGlassAmbient({ borderRadius = rnRadius.xl }: { borderRadius?: number } = {}) {
  // 2026-12-10 真机实拍:此前用 useTheme().resolvedTheme —— 该值来自 zustand 的
  // AsyncStorage 异步水合,冷启动首帧仍是 system+系统亮色,于是页面(token 同步读盘=dark)
  // 已是暗色、顶栏环境光却按亮色档渲染(朱砂换成了亮档 jade #456f88,顶栏一片蓝灰)。
  // 改取 currentRnTheme(),与模块级 tokens 完全同源,明暗不再分叉。
  const dark = currentRnTheme() === 'dark'
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const brandId = `nav-ambient-brand-${uid}`
  const jadeId = `nav-ambient-jade-${uid}`
  const sheenId = `nav-ambient-sheen-${uid}`
  const edgeId = `nav-ambient-edge-${uid}`
  const shadeId = `nav-ambient-shade-${uid}`
  const prismRedId = `nav-ambient-prism-red-${uid}`
  const prismCyanId = `nav-ambient-prism-cyan-${uid}`
  const brand = dark ? '#C25A49' : tk.brand.DEFAULT
  const jade = dark ? '#7FB09B' : tk.brandAccent.deep

  return (
    <View
      pointerEvents="none"
      style={[
        styles.fill,
        {
          backgroundColor: withAlpha(tk.surface.card, dark ? 0.26 : 0.36),
          borderRadius,
        },
      ]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id={brandId} cx="0.04" cy="0" r="0.42">
            <Stop offset="0" stopColor={brand} stopOpacity={dark ? 0.34 : 0.28} />
            <Stop offset="0.55" stopColor={brand} stopOpacity={dark ? 0.1 : 0.08} />
            <Stop offset="1" stopColor={brand} stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={jadeId} cx="0.96" cy="0" r="0.36">
            <Stop offset="0" stopColor={jade} stopOpacity={dark ? 0.28 : 0.24} />
            <Stop offset="0.55" stopColor={jade} stopOpacity={dark ? 0.08 : 0.06} />
            <Stop offset="1" stopColor={jade} stopOpacity={0} />
          </RadialGradient>
          <LinearGradient id={sheenId} x1="0" y1="0" x2="0.9" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.12 : 0.22} />
            <Stop offset="0.55" stopColor="#FFFFFF" stopOpacity={dark ? 0.03 : 0.05} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={edgeId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.38 : 0.46} />
            <Stop offset="0.05" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="0.95" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={dark ? 0.3 : 0.38} />
          </LinearGradient>
          <LinearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={dark ? 0.06 : 0.02} />
            <Stop offset="1" stopColor="#000000" stopOpacity={0} />
          </LinearGradient>
          <RadialGradient id={prismRedId} cx="0" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#FF6B5A" stopOpacity={dark ? 0.2 : 0.14} />
            <Stop offset="0.55" stopColor="#FF8A5C" stopOpacity={dark ? 0.06 : 0.04} />
            <Stop offset="1" stopColor="#FF8A5C" stopOpacity={0} />
          </RadialGradient>
          <RadialGradient id={prismCyanId} cx="1" cy="0.5" r="0.5">
            <Stop offset="0" stopColor="#62D8FF" stopOpacity={dark ? 0.16 : 0.12} />
            <Stop offset="0.55" stopColor="#7FB09B" stopOpacity={dark ? 0.05 : 0.035} />
            <Stop offset="1" stopColor="#7FB09B" stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${brandId})`} />
        <Rect width="100%" height="100%" fill={`url(#${jadeId})`} />
        <Rect width="100%" height="100%" fill={`url(#${prismRedId})`} />
        <Rect width="100%" height="100%" fill={`url(#${prismCyanId})`} />
        <Rect width="100%" height="100%" fill={`url(#${sheenId})`} />
        <Rect width="100%" height="100%" fill={`url(#${edgeId})`} />
        <Rect width="100%" height="100%" fill={`url(#${shadeId})`} />
      </Svg>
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
    borderRadius: rnRadius.xl,
    overflow: 'hidden',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
