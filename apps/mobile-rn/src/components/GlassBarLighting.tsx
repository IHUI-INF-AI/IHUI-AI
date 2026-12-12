// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId } from 'react'
import { PixelRatio, StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { tokens as tk } from '../theme/active-tokens'
import { useTheme } from '../context/ThemeContext'

export interface GlassBarLightingProps {
  /** 按压径向受光中心(相对玻璃条左上角,px);不传则只画静态受光层 */
  pressGlow?: { x: number; y: number } | null
  /**
   * 只画按压径向光,不画静态 sheen / 受光边 / 冷调染色。
   * iOS 26 与 Android 13+ 的原生材质已经自带边缘折射和受光,再叠一层静态光会变成
   * 双层白边;这里只借 Glisse 的 `.lg-glass:after` 按压光语义,补原生材质没有的
   * 「手指按下去那一下」的局部提亮。
   */
  pressOnly?: boolean
  /**
   * 宿主圆角(px)。给了就画一圈**贴合圆角**的 1px 受光边(玻璃最关键的那道边);
   * 不给则退回旧行为(顶部 1px 直边),兼容未升级的调用点。
   */
  radius?: number
}

/**
 * 顶栏 / 底栏共用的玻璃受光层(2026-12-05,借鉴 Glisse 的 rim-light / sheen 分层)。
 *
 * 只借视觉原理,不引入其 Web 组件:RN 没有 SVG 背景折射,真实透镜效果做不了;
 * 但玻璃的「上缘高光 + 顶部内侧薄影 + 斜向柔光」是纯叠层,能在不换结构、
 * 不加第三方依赖的前提下把 0.44 半透明底的塑料感压下去。
 *
 * 参数取自 Glisse 的玻璃语义,按本项目已定玻璃底 0.6 重新调:
 * - 冷调染色:brandAccent.deep 0.05 → 0.025 → 0,给白底页一点"介质冷暖";
 * - sheen:亮色白 0.20 → 0.05 → 0,暗色白 0.10 → 0.03 → 0;
 * - 底部内侧暗边(2026-12-09 从顶部挪到底部):亮色黑 0.07,暗色黑 0.18,压 1/3 高度;
 * - 受光边:贴合宿主圆角的 1px 描边,横向渐变 白 0.06 → 0.22 → 0.38 → 0.22 → 0.06,
 *   中心受光、两端收暗,像真实玻璃边缘的 facing light,而不是均匀白框;
 * - 按压径向光:借用其 `.lg-glass:after` 的 240px 径向语义,按 180px 收敛,
 *   白 0.07 → 0.02 → 0,只由底栏按压触发。
 *
 * 必须放在 GLASS_BAR_CLIP 内:圆角裁剪和 overflow:hidden 由宿主承担,
 * 本层只画光,不画背景、不投外阴影、不接收点击。
 */
export function GlassBarLighting({
  pressGlow,
  pressOnly = false,
  radius,
}: GlassBarLightingProps = {}) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  // SVG 坐标是物理 px,宿主传进来的 radius 是 dp —— 必须按屏幕密度换算。
  // 2026-12-13 模拟器取证:原来直接把 dp 当 px 用(12dp 写成 12px),
  // 在 2.75 倍密度屏上受光边只有 4.2dp 圆角,玻璃面板本体是 12dp 圆角,
  // 四角因此支出一条"方角"白线,用户读成"底部菜单栏后面还有个容器"。
  const radiusPx = radius ? radius * PixelRatio.get() : 0
  const uid = useId().replace(/:/g, '')
  const tintId = `glass-tint-${uid}`
  const sheenId = `glass-sheen-${uid}`
  const shadeId = `glass-shade-${uid}`
  const rimId = `glass-rim-${uid}`
  const glowId = `glass-glow-${uid}`
  const auroraAId = `glass-aurora-a-${uid}`
  const auroraBId = `glass-aurora-b-${uid}`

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
    <View
      pointerEvents="none"
      // 2026-12-13 模拟器取证:受光层的色散/柔光都是整块 Rect 直角填充,原来靠宿主
      // overflow 裁圆角 —— 走原生玻璃时宿主 `nativeClip` 刻意不设 overflow(会裁掉
      // iOS 折射),四角因此漏出淡蓝色散,读成"玻璃后面还有一块方形容器"。
      // 传了 radius 就在这里自裁:只影响光层自己,不碰原生玻璃本体的折射。
      style={[
        StyleSheet.absoluteFill,
        radius ? { borderRadius: radius, overflow: 'hidden' } : null,
      ]}
    >
      <Svg width="100%" height="100%">
        <Defs>
          {/* 冷调染色:玻璃是"有厚度的介质",不是纯白雾;极淡的品牌冷蓝让白底页上也能看出材质,
              而不是继续糊成一张白卡。暗色档加倍,否则黑底上看不出冷暖。 */}
          <LinearGradient id={tintId} x1="0" y1="0" x2="0.3" y2="1">
            <Stop offset="0" stopColor={tk.brandAccent.deep} stopOpacity={dark ? 0.18 : 0.13} />
            <Stop offset="0.55" stopColor={tk.brandAccent.deep} stopOpacity={dark ? 0.09 : 0.06} />
            <Stop offset="1" stopColor={tk.brandAccent.deep} stopOpacity={0} />
          </LinearGradient>
          {/* 液态玻璃的"色散环境":左侧冷青、右侧淡紫,中段留白。
              安卓真模糊在没有彩色背景时会把玻璃糊成一块淡蓝塑料;这两道极淡的
              色带让白底页也能读出"玻璃在折射环境光",而不是纯色填充。 */}
          <LinearGradient id={auroraAId} x1="0" y1="0" x2="1" y2="0.4">
            <Stop offset="0" stopColor="#67C8FF" stopOpacity={dark ? 0.1 : 0.24} />
            <Stop offset="0.42" stopColor="#67C8FF" stopOpacity={0} />
            <Stop offset="1" stopColor="#67C8FF" stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={auroraBId} x1="0" y1="0" x2="1" y2="0.6">
            <Stop offset="0" stopColor="#B79CFF" stopOpacity={0} />
            <Stop offset="0.58" stopColor="#B79CFF" stopOpacity={0} />
            <Stop offset="1" stopColor="#B79CFF" stopOpacity={dark ? 0.08 : 0.2} />
          </LinearGradient>
          {/* 斜向柔光:左上受光最亮,向右下衰减(玻璃厚度的正面光) */}
          <LinearGradient id={sheenId} x1="0" y1="0" x2="0.85" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.14 : 0.3} />
            <Stop offset="0.45" stopColor="#FFFFFF" stopOpacity={dark ? 0.05 : 0.08} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
          </LinearGradient>
          {/* 底部内侧暗边:玻璃下沿的厚度阴影(2026-12-09 从顶部挪到底部)——
              顶部压暗会把它读成"上面盖了层灰纱",底部压暗才是"一块有厚度的玻璃立在页面上"。 */}
          <LinearGradient id={shadeId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#000000" stopOpacity={0} />
            <Stop offset="0.68" stopColor="#000000" stopOpacity={dark ? 0.06 : 0.025} />
            <Stop offset="1" stopColor="#000000" stopOpacity={dark ? 0.2 : 0.1} />
          </LinearGradient>
          {/* 受光边:顶边中心最亮、两端收暗的横向渐变(近似真实边缘高光,不是四边均匀白描边) */}
          <LinearGradient id={rimId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity={dark ? 0.07 : 0.14} />
            <Stop offset="0.18" stopColor="#FFFFFF" stopOpacity={dark ? 0.14 : 0.36} />
            <Stop offset="0.5" stopColor="#FFFFFF" stopOpacity={dark ? 0.22 : 0.6} />
            <Stop offset="0.82" stopColor="#FFFFFF" stopOpacity={dark ? 0.14 : 0.36} />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity={dark ? 0.07 : 0.14} />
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
        <Rect width="100%" height="100%" fill={`url(#${tintId})`} />
        <Rect width="100%" height="100%" fill={`url(#${sheenId})`} />
        {/* 冷青 / 淡紫两道色散环境光,叠在白色 sheen 之下、暗边之上 */}
        <Rect width="100%" height="100%" fill={`url(#${auroraAId})`} />
        <Rect width="100%" height="100%" fill={`url(#${auroraBId})`} />
        <Rect width="100%" height="100%" fill={`url(#${shadeId})`} />
        {radius ? (
          // 贴着圆角走的一圈 1px 受光边;x/y 各让 0.5 让描边完整落在盒内,不被宿主裁掉一半。
          // rx/ry 取换算后的物理 px(见上方 radiusPx),与原生玻璃/容器圆角同一条尺寸。
          <Rect
            x={0.5}
            y={0.5}
            width="99%"
            height="99%"
            rx={Math.max(0, radiusPx - 0.5)}
            ry={Math.max(0, radiusPx - 0.5)}
            fill="none"
            stroke={`url(#${rimId})`}
            strokeWidth={1}
          />
        ) : (
          <Rect width="100%" height="1" fill={`url(#${rimId})`} />
        )}
        {pressGlow ? <Rect width="100%" height="100%" fill={`url(#${glowId})`} /> : null}
      </Svg>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
