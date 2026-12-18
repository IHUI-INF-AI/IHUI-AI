// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
import { tokens } from '../theme/active-tokens'
import { BarHaloMask } from '@ihui/rn-app'
import type { BarHaloBlurTargetRef } from '@ihui/rn-app'
import {
  EDGE_FADE_HEIGHT_PX,
  CAPSULE_FADE_HEIGHT_PX,
  buildEdgeFadeStops,
} from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 滚动边缘淡出遮罩(mobile-rn 端;RN 不支持 CSS mask-image,用 react-native-svg 实现)
 *
 * 两种模式:
 * 1) 多端一致「边缘渐变覆盖层」(不传 offsetFromBottom):贴父容器上/下边缘的一条纯线性
 *    渐变 —— 边缘实底色 → 内侧完全透明,高 24px(heightPx)。用于聊天等滚动视口的硬边过渡。
 * 2) 悬浮胶囊四周柔光遮罩(传 offsetFromBottom,TabBar 在用):落到共享 `BarHaloMask`
 *    anchor='bottom' —— 页底色半透明(封顶 0.68)从 90px 外渐浓到胶囊顶沿,胶囊两侧与
 *    悬浮间距维持半透明浓度,内容从遮罩下经过仍看得见(2026-12-18 李总要求不再不透明)。
 * 几何与停点单一源:见 `@ihui/shared/ui/bottom-fade-spec`。
 */

export interface BottomFadeMaskProps {
  /** 旧胶囊模式:渐变段底边距屏幕底的距离(px)= 胶囊悬浮量 + 胶囊高(即胶囊顶沿)。传入即走旧几何 */
  offsetFromBottom?: number
  /** 旧胶囊模式渐变段高度(px),默认 90 */
  height?: number
  /** 新模式:贴滚动视口哪条边缘,默认 'bottom' */
  edge?: 'top' | 'bottom'
  /** 新模式渐变高度(px),默认 24 */
  heightPx?: number
  /** 底色覆盖(默认页面背景令牌 tokens.surface.bg;抽屉等面板场景传面板自身底色) */
  color?: string
  /** 本屏正文取样目标(2026-12-18):传入即在胶囊四周做真背景模糊 */
  blurTarget?: BarHaloBlurTargetRef | null
  /** 取样目标就绪代次 */
  blurVersion?: number
}

export default function BottomFadeMask({
  offsetFromBottom,
  height = CAPSULE_FADE_HEIGHT_PX,
  edge = 'bottom',
  heightPx = EDGE_FADE_HEIGHT_PX,
  color,
  blurTarget = null,
  blurVersion = 0,
}: BottomFadeMaskProps) {
  const bg = color ?? tokens.surface.bg

  if (offsetFromBottom === undefined) {
    // 新模式:纯线性,无平台 —— edge 一侧 100% 实底,内侧 0% 完全透明
    return (
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          height: heightPx,
          pointerEvents: 'none',
          ...(edge === 'top' ? { top: 0 } : { bottom: 0 }),
        }}
      >
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={`ihuiEdgeFade-${edge}`} x1="0" y1="0" x2="0" y2="1">
              {buildEdgeFadeStops(edge).map((s, i) => (
                <Stop key={i} offset={`${s.offsetPct}%`} stopColor={bg} stopOpacity={s.opacity} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#ihuiEdgeFade-${edge})`} />
        </Svg>
      </View>
    )
  }

  // 悬浮胶囊四周:共享 BarHaloMask 半透明柔光遮罩 + 真背景模糊(页底色封顶 0.68,内容透出可见)
  return (
    <BarHaloMask
      anchor="bottom"
      offsetFromBottom={offsetFromBottom}
      fadePx={height}
      color={bg}
      blurTarget={blurTarget}
      blurVersion={blurVersion}
    />
  )
}
