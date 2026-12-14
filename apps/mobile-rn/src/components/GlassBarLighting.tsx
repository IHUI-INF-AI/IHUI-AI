// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg'
import { GLASS_LIGHTING, type GlassLightStop } from '@ihui/design-tokens'
import { useTheme } from '../context/ThemeContext'

// 2026-12-13 撤掉「边缘遮挡环」(原 EDGE_COVER_DP=1.5 dp 的页底色描边):
// RN 的 border 是**向内**画的 —— 一个 borderRadius=12dp、borderWidth=1.5dp 的盒子,
// 外缘 12dp、内缘只剩 10.5dp,于是玻璃里面凭空多出一条半径更小的暗圈(暗色下
// 页底 #242424 与玻璃 #2A2A2A 差 6 阶,4 倍放大一眼可见)。李总原话:「里面有个圈
// 跟圆角不匹配」。遮挡环的初衷(盖住原生玻璃 1~2px 抗锯齿过渡)远不值得多一条假弧,
// 因此整段移除;圆角统一靠受光层与宿主同半径保证。
//
// 2026-12-14 李总定档「必须共用一个 token,改一处都生效」:受光的方向、光斑、边缘
// 高光、落光、按压光全部收进 `@ihui/design-tokens` 的 `GLASS_LIGHTING`,本组件只负责
// 把 token 画出来 —— 顶栏、底栏、提示弹窗共用这一个组件,不再有第二套角度(此前弹窗
// 单独写的 0.62/1 已删除)。改角度/亮度只改 token 文件,三处同时生效。
//
// 同时按李总「跟容器同步原角度」的要求:渐变用 userSpaceOnUse,按实测宽高把
// 33° 换算成真实坐标 —— 宽条与方卡的光斜度一致,不再被 objectBoundingBox 的
// 宽高比例拉扁/拉陡。

export interface GlassBarLightingProps {
  /** 按压径向受光中心(相对玻璃条左上角,px);不传则只画静态受光层 */
  pressGlow?: { x: number; y: number } | null
  /**
   * 只画按压径向光,不画静态受光层。
   * iOS 26 与 Android 13+ 的原生材质已经自带边缘折射和受光,再叠一层静态光会变成
   * 双层白边;这里只借 Glisse 的 `.lg-glass:after` 按压光语义,补原生材质没有的
   * 「手指按下去那一下」的局部提亮。
   */
  pressOnly?: boolean
  /**
   * 宿主圆角(px)。给了就自裁圆角,避免光层四角漏出直角;不给则由宿主 overflow 裁。
   */
  radius?: number
}

/** 把 token 的色标表渲染成 SVG Stop 列表(白/黑由调用方定,这里只搬不透明度)。 */
function stopsOf(list: readonly GlassLightStop[], color: '#FFFFFF' | '#000000') {
  return list.map((s) => (
    <Stop key={`${color}-${s.offset}`} offset={s.offset} stopColor={color} stopOpacity={s.opacity} />
  ))
}

/**
 * 顶栏 / 底栏 / 提示弹窗共用的玻璃受光层(唯一实现)。
 *
 * 受光方向、光斑位置、边缘高光长度全部来自 `GLASS_LIGHTING`:
 * - 左上角阳光入光(径向泛光) + 33° 斜向正面光,宽条与方卡斜率一致;
 * - 顶边只亮左段、左边只亮上段 —— 不是横贯全宽的 1px 白线(2026-12-14 李总否掉的那款);
 * - 右下角落光 + 右下边收光,读「光从对角穿出去」;
 * - 右上 / 左下对角极淡压暗,拉开明暗让面立起来;
 * - 底缘内侧暗边,读玻璃立在页面上的厚度。
 *
 * 必须放在宿主的圆角裁剪层内;本层只画光,不画背景、不投外阴影、不接收点击。
 */
export function GlassBarLighting({
  pressGlow,
  pressOnly = false,
  radius,
}: GlassBarLightingProps = {}) {
  const { resolvedTheme } = useTheme()
  const dark = resolvedTheme === 'dark'
  const spec = dark ? GLASS_LIGHTING.dark : GLASS_LIGHTING.light
  const uid = useId().replace(/:/g, '')
  const [size, setSize] = useState({ w: 0, h: 0 })
  const tintId = `glass-tint-${uid}`
  const sheenId = `glass-sheen-${uid}`
  const shadeId = `glass-shade-${uid}`
  const bloomId = `glass-bloom-${uid}`
  const exitId = `glass-exit-${uid}`
  const shadeTrId = `glass-shade-tr-${uid}`
  const shadeBlId = `glass-shade-bl-${uid}`
  const edgeTopId = `glass-edge-top-${uid}`
  const edgeLeftId = `glass-edge-left-${uid}`
  const edgeRbId = `glass-edge-rb-${uid}`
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
              r={GLASS_LIGHTING.press.radius}
            >
              {stopsOf(GLASS_LIGHTING.press.stops, '#FFFFFF')}
            </RadialGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${glowId})`} />
        </Svg>
      </View>
    )
  }

  // 33° 受光方向:按实测宽高换算成真实坐标,所有容器斜率一致。
  const angle = (GLASS_LIGHTING.angleDeg * Math.PI) / 180
  const sheenX2 = size.w
  const sheenY2 = size.w * Math.tan(angle)
  const shortSide = Math.min(size.w, size.h)
  const ready = size.w > 0 && size.h > 0

  return (
    <View
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout
        if (width !== size.w || height !== size.h) setSize({ w: width, h: height })
      }}
      style={[
        StyleSheet.absoluteFill,
        radius ? { borderRadius: radius, overflow: 'hidden' } : null,
      ]}
    >
      {ready ? (
        <>
          <Svg width="100%" height="100%">
            <Defs>
              {/* 厚度灰:只给介质厚度,不携带色相 */}
              <LinearGradient id={tintId} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={size.w} y2={size.h}>
                {stopsOf(spec.tint, '#000000')}
              </LinearGradient>
              {/* 斜向正面光:统一 token 角度,经实测宽高换算 */}
              <LinearGradient
                id={sheenId}
                gradientUnits="userSpaceOnUse"
                x1={0}
                y1={0}
                x2={sheenX2}
                y2={sheenY2}
              >
                {stopsOf(spec.sheen, '#FFFFFF')}
              </LinearGradient>
              {/* 左上角阳光入口 */}
              <RadialGradient
                id={bloomId}
                gradientUnits="userSpaceOnUse"
                cx={0}
                cy={0}
                r={shortSide * spec.bloom.radiusRatio}
              >
                {stopsOf(spec.bloom.stops, '#FFFFFF')}
              </RadialGradient>
              {/* 右下角阳光出口 */}
              <RadialGradient
                id={exitId}
                gradientUnits="userSpaceOnUse"
                cx={size.w}
                cy={size.h}
                r={shortSide * spec.exit.radiusRatio}
              >
                {stopsOf(spec.exit.stops, '#FFFFFF')}
              </RadialGradient>
              {/* 对角折光:右上 / 左下极淡压暗,让左上/右下受光读得出来 */}
              <RadialGradient
                id={shadeTrId}
                gradientUnits="userSpaceOnUse"
                cx={size.w}
                cy={0}
                r={shortSide * spec.shadeTopRight.radiusRatio}
              >
                {stopsOf(spec.shadeTopRight.stops, '#000000')}
              </RadialGradient>
              <RadialGradient
                id={shadeBlId}
                gradientUnits="userSpaceOnUse"
                cx={0}
                cy={size.h}
                r={shortSide * spec.shadeBottomLeft.radiusRatio}
              >
                {stopsOf(spec.shadeBottomLeft.stops, '#000000')}
              </RadialGradient>
              {/* 底缘内侧暗边:玻璃下沿的厚度阴影 */}
              <LinearGradient id={shadeId} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={0} y2={size.h}>
                {stopsOf(spec.bottomShade, '#000000')}
              </LinearGradient>
              {/* 贴边高光(顶边左段 / 左边上段 / 右下边上段),均渐隐,不是全宽白线 */}
              <LinearGradient id={edgeTopId} x1="0" y1="0" x2="1" y2="0">
                {stopsOf(spec.edgeTop, '#FFFFFF')}
              </LinearGradient>
              <LinearGradient id={edgeLeftId} x1="0" y1="0" x2="0" y2="1">
                {stopsOf(spec.edgeLeft, '#FFFFFF')}
              </LinearGradient>
              <LinearGradient id={edgeRbId} x1="0" y1="1" x2="0" y2="0">
                {stopsOf(spec.edgeRightBottom, '#FFFFFF')}
              </LinearGradient>
              {pressGlow ? (
                <RadialGradient
                  id={glowId}
                  gradientUnits="userSpaceOnUse"
                  cx={pressGlow.x}
                  cy={pressGlow.y}
                  r={GLASS_LIGHTING.press.radius}
                >
                  {stopsOf(GLASS_LIGHTING.press.stops, '#FFFFFF')}
                </RadialGradient>
              ) : null}
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${tintId})`} />
            <Rect width="100%" height="100%" fill={`url(#${sheenId})`} />
            <Rect width="100%" height="100%" fill={`url(#${bloomId})`} />
            <Rect width="100%" height="100%" fill={`url(#${exitId})`} />
            <Rect width="100%" height="100%" fill={`url(#${shadeTrId})`} />
            <Rect width="100%" height="100%" fill={`url(#${shadeBlId})`} />
            <Rect width="100%" height="100%" fill={`url(#${shadeId})`} />
            {pressGlow ? <Rect width="100%" height="100%" fill={`url(#${glowId})`} /> : null}
          </Svg>

          {/* 顶边高光:只占 token 指定的左段宽度,向右渐隐 */}
          <View
            style={[
              styles.topEdge,
              {
                width: `${GLASS_LIGHTING.edgeSpanTop * 100}%`,
                height: GLASS_LIGHTING.edgeWidth,
              },
            ]}
          >
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id={`${edgeTopId}-w`} x1="0" y1="0" x2="1" y2="0">
                  {stopsOf(spec.edgeTop, '#FFFFFF')}
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${edgeTopId}-w)`} />
            </Svg>
          </View>
          <View
            style={[
              styles.leftEdge,
              {
                width: GLASS_LIGHTING.edgeWidth,
                height: `${GLASS_LIGHTING.edgeSpanLeft * 100}%`,
              },
            ]}
          >
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id={`${edgeLeftId}-w`} x1="0" y1="0" x2="0" y2="1">
                  {stopsOf(spec.edgeLeft, '#FFFFFF')}
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${edgeLeftId}-w)`} />
            </Svg>
          </View>
          <View
            style={[
              styles.rightBottomEdge,
              {
                width: GLASS_LIGHTING.edgeWidth,
                height: `${GLASS_LIGHTING.edgeSpanRightBottom * 100}%`,
              },
            ]}
          >
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id={`${edgeRbId}-w`} x1="0" y1="1" x2="0" y2="0">
                  {stopsOf(spec.edgeRightBottom, '#FFFFFF')}
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill={`url(#${edgeRbId}-w)`} />
            </Svg>
          </View>
        </>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  topEdge: { position: 'absolute', left: 0, top: 0 },
  leftEdge: { position: 'absolute', left: 0, top: 0 },
  rightBottomEdge: { position: 'absolute', right: 0, bottom: 0 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
