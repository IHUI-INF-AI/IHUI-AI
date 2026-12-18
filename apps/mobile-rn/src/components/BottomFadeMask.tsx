// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
import { tokens } from '../theme/active-tokens'
import { BarHaloBlurLayer, BarHaloMask, type BarHaloBlurTargetRef } from '@ihui/rn-app'
import { EDGE_FADE_HEIGHT_PX, buildEdgeFadeStops } from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 滚动边缘淡出遮罩(mobile-rn 端;RN 不支持 CSS mask-image,用 react-native-svg 实现)
 *
 * 两种模式:
 * 1) 多端一致「边缘渐变覆盖层」(不传 offsetFromBottom):贴父容器上/下边缘的一条纯线性
 *    渐变 —— 边缘实底色 → 内侧完全透明,高 24px(heightPx)。用于聊天等滚动视口的硬边过渡。
 *    左侧侧边栏 `ChatScrollFades` 上下两条渐变就是这一支。
 * 2) 悬浮胶囊周边遮罩(传 offsetFromBottom,TabBar 在用),由两段拼成:
 *    ① 胶囊顶沿往上 24px:共享 `BarHaloMask` anchor='bottom' 的现成边缘渐变
 *       (与左侧侧边栏同一份 stop),由透明渐浓到页底色;
 *    ② 胶囊顶沿到屏幕底:透明可透区垫一层真背景模糊(`BarHaloBlurLayer`),滚到胶囊
 *       下面/四周透出来的内容被糊开(2026-12-19 李总「底部透内容要有模糊啊」),不再是
 *       生硬的清晰内容;胶囊本身是实底,压在模糊层之上。
 * 几何与停点单一源:见 `@ihui/shared/ui/bottom-fade-spec`。
 */

export interface BottomFadeMaskProps {
  /** 胶囊模式:遮罩底边距屏幕底的距离(px)= 胶囊悬浮量 + 胶囊高(即胶囊顶沿)。传入即贴胶囊四周 */
  offsetFromBottom?: number
  /** 边缘渐变模式:贴滚动视口哪条边缘,默认 'bottom' */
  edge?: 'top' | 'bottom'
  /** 边缘渐变模式:渐变高度(px),默认 24 */
  heightPx?: number
  /** 底色覆盖(默认页面背景令牌 tokens.surface.bg;抽屉等面板场景传面板自身底色) */
  color?: string
  /** 本屏正文取样目标(底栏透明区真背景模糊;不传则只留现成边缘渐变) */
  blurTarget?: BarHaloBlurTargetRef | null
  /** 取样目标就绪代次(变化即重建模糊层完成绑定) */
  blurVersion?: number
}

export default function BottomFadeMask({
  offsetFromBottom,
  edge = 'bottom',
  heightPx = EDGE_FADE_HEIGHT_PX,
  color,
  blurTarget = null,
  blurVersion = 0,
}: BottomFadeMaskProps) {
  const bg = color ?? tokens.surface.bg

  if (offsetFromBottom === undefined) {
    // 边缘模式:纯线性,无平台 —— edge 一侧 100% 实底,内侧 0% 完全透明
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

  // 悬浮胶囊周边:先铺「胶囊顶沿 → 屏幕底」透明区的真背景模糊,再叠胶囊上方 24px
  // 现成边缘渐变。胶囊本体是实底且后渲染,盖在模糊层之上;左右与下方透出的内容被糊开。
  return (
    <>
      <BarHaloBlurLayer
        target={blurTarget}
        version={blurVersion}
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          bottom: 0,
          height: offsetFromBottom,
          pointerEvents: 'none',
        }}
        testID="bottom-bar-blur"
      />
      <BarHaloMask anchor="bottom" offsetFromBottom={offsetFromBottom} color={bg} />
    </>
  )
}