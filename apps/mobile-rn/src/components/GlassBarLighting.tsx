// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useId, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, {
  ClipPath,
  Defs,
  FeGaussianBlur,
  Filter,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg'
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
  const rimTlId = `glass-rim-tl-${uid}`
  const rimBrId = `glass-rim-br-${uid}`
  const lensOuterId = `glass-lens-outer-${uid}`
  const lensInnerId = `glass-lens-inner-${uid}`
  const dispCyanId = `glass-disp-cyan-${uid}`
  const dispMagentaId = `glass-disp-magenta-${uid}`
  const glowId = `glass-glow-${uid}`
  const clipId = `glass-clip-${uid}`
  const softEdgeId = `glass-soft-edge-${uid}`
  const softWideId = `glass-soft-wide-${uid}`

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
  // 圆角弧高光(2026-12-14 李总定档):高光线必须贴着圆角弧走,不再横竖贴边。
  // 两个四分之一圆环:外弧=宿主圆角,内弧=外弧内缩一个线宽,只画左上入口与右下出口。
  const rim = radius ?? 0
  const rimW = GLASS_LIGHTING.edgeWidth
  const showRim = rim > rimW + 0.5 && size.w > rim * 2 && size.h > rim * 2
  const rimTopLeftPath =
    `M 0 ${rim} A ${rim} ${rim} 0 0 1 ${rim} 0 ` +
    `L ${rim} ${rimW} A ${rim - rimW} ${rim - rimW} 0 0 0 ${rimW} ${rim} Z`
  const rimBottomRightPath =
    `M ${size.w} ${size.h - rim} A ${rim} ${rim} 0 0 1 ${size.w - rim} ${size.h} ` +
    `L ${size.w - rim} ${size.h - rimW} A ${rim - rimW} ${rim - rimW} 0 0 0 ${size.w - rimW} ${size.h - rim} Z`
  // 透镜边(2026-12-14 第三轮「没折射、没厚度」):沿圆角包一圈光学边。
  // 外缘暗收口读「玻璃有多厚」,内壁亮线读「内表面反光」,两端色散读「折射把光分开」。
  // 真机拿不到真 backdrop 时,这三样是液态玻璃唯一读得出来的特征。
  const lens = GLASS_LIGHTING.lens
  const showLens = rim > lens.innerInset + lens.innerWidth + 1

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
              {/* 圆角弧高光:左上入口弧与右下出口弧,沿弧的包围盒斜向渐隐,两端不吃死 */}
              <LinearGradient id={rimTlId} x1="0" y1="1" x2="1" y2="0">
                {stopsOf(spec.rimTopLeft, '#FFFFFF')}
              </LinearGradient>
              <LinearGradient id={rimBrId} x1="1" y1="0" x2="0" y2="1">
                {stopsOf(spec.rimBottomRight, '#FFFFFF')}
              </LinearGradient>
              {/* 透镜外缘暗收口:上重下轻,读厚度 */}
              <LinearGradient id={lensOuterId} x1="0" y1="0" x2="0" y2="1">
                {stopsOf(spec.lensOuter, '#000000')}
              </LinearGradient>
              {/* 透镜内壁亮线:左上起亮,向右下渐隐 */}
              <LinearGradient id={lensInnerId} x1="0" y1="0" x2="1" y2="1">
                {stopsOf(spec.lensInner, '#FFFFFF')}
              </LinearGradient>
              {/* 折射色散:左上取青、右下取品红,只给边缘一丝分色 */}
              <LinearGradient id={dispCyanId} x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={lens.dispersionCyan} stopOpacity={lens.dispersionOpacity} />
                <Stop offset="1" stopColor={lens.dispersionCyan} stopOpacity={0} />
              </LinearGradient>
              <LinearGradient id={dispMagentaId} x1="1" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={lens.dispersionMagenta} stopOpacity={lens.dispersionOpacity} />
                <Stop offset="1" stopColor={lens.dispersionMagenta} stopOpacity={0} />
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
              {/* 血统裁剪:光层自己按宿主圆角裁(SVG 内裁,不依赖 RN 的 overflow)。
                  2026-12-14 真机「光线圆角还是不对」:光斑是整块 Rect,宿主圆角只裁了
                  底部卡片,白光在四角多出一块方角,读成「圆角外面贴了块亮片」。 */}
              <ClipPath id={clipId}>
                <Rect x={0} y={0} width="100%" height="100%" rx={radius ?? 0} ry={radius ?? 0} />
              </ClipPath>
              {/* 2026-12-14 李总「这一圈一圈的描边是干嘛的 那么硬」:
                  此前 lens 用四圈同心圆角矩形描边(青/品红/暗收口/亮内壁)叠出玻璃边,
                  四条都是硬描边,边缘有明确起止,读成"贴了四根线"。
                  真玻璃的边是**光影往内衰减的连续带**,没有边界。
                  这里把四条硬线全删,换成「一条细线 + 高斯模糊」:线本身几乎看不见,
                  糊开后才是从边缘往外散开的光。 */}
              <Filter id={softEdgeId} x="-8%" y="-40%" width="116%" height="180%">
                <FeGaussianBlur stdDeviation="2.4" />
              </Filter>
              <Filter id={softWideId} x="-8%" y="-40%" width="116%" height="180%">
                <FeGaussianBlur stdDeviation="5" />
              </Filter>
            </Defs>
            <G clipPath={`url(#${clipId})`}>
              <Rect width="100%" height="100%" fill={`url(#${tintId})`} />
              <Rect width="100%" height="100%" fill={`url(#${sheenId})`} />
              <Rect width="100%" height="100%" fill={`url(#${bloomId})`} />
              <Rect width="100%" height="100%" fill={`url(#${exitId})`} />
              <Rect width="100%" height="100%" fill={`url(#${shadeTrId})`} />
              <Rect width="100%" height="100%" fill={`url(#${shadeBlId})`} />
              <Rect width="100%" height="100%" fill={`url(#${shadeId})`} />
              {pressGlow ? <Rect width="100%" height="100%" fill={`url(#${glowId})`} /> : null}
              {/* 圆角弧高光:与整面光同组裁剪;高光线沿圆角弧的切线走,不再有顶边/左边的横竖亮线 */}
              {showRim ? (
                <>
                  {/* 圆角弧光也过一遍模糊:弧本身是实心填充,边缘同样硬 */}
                  <Path d={rimTopLeftPath} fill={`url(#${rimTlId})`} filter={`url(#${softEdgeId})`} />
                  <Path d={rimBottomRightPath} fill={`url(#${rimBrId})`} filter={`url(#${softEdgeId})`} />
                </>
              ) : null}
              {/* 透镜边(2026-12-14 第二轮,去硬线):原来四圈同心描边全删。
                  现在是两条被高斯糊开的细线 —— 一条贴外缘(边缘折光亮带),
                  一条缩进 3dp(内壁反光),外加一条极淡的品红糊线当色散。
                  三条都没有明确起止,读出来是从边往内衰减的光,不是线。 */}
              {showLens ? (
                <>
                  <Rect
                    x={0.6}
                    y={0.6}
                    width={Math.max(size.w - 1.2, 0)}
                    height={Math.max(size.h - 1.2, 0)}
                    rx={Math.max(rim - 0.6, 0)}
                    ry={Math.max(rim - 0.6, 0)}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity={dark ? 0.34 : 0.46}
                    strokeWidth={1}
                    filter={`url(#${softEdgeId})`}
                  />
                  <Rect
                    x={lens.innerInset}
                    y={lens.innerInset}
                    width={Math.max(size.w - lens.innerInset * 2, 0)}
                    height={Math.max(size.h - lens.innerInset * 2, 0)}
                    rx={Math.max(rim - lens.innerInset, 0)}
                    ry={Math.max(rim - lens.innerInset, 0)}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeOpacity={dark ? 0.14 : 0.2}
                    strokeWidth={1}
                    filter={`url(#${softEdgeId})`}
                  />
                  <Rect
                    x={0.6}
                    y={0.6}
                    width={Math.max(size.w - 1.2, 0)}
                    height={Math.max(size.h - 1.2, 0)}
                    rx={Math.max(rim - 0.6, 0)}
                    ry={Math.max(rim - 0.6, 0)}
                    fill="none"
                    stroke={lens.dispersionMagenta}
                    strokeOpacity={lens.dispersionOpacity * 0.38}
                    strokeWidth={1}
                    filter={`url(#${softWideId})`}
                  />
                </>
              ) : null}
            </G>
          </Svg>
        </>
      ) : null}
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
