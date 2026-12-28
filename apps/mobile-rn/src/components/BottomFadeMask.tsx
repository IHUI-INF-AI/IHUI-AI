// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { rnSpacing } from '@ihui/design-tokens'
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
 *       (与左侧侧边栏同一份 stop),由透明渐浓到页底色;向下再包一段胶囊圆角高度
 *       (`cornerRadius`)的同色实底,盖住胶囊顶角圆角外的缺口;
 *    ② 胶囊底到屏幕底:垫一层真背景模糊(`BarHaloBlurLayer`),滚动到胶囊下方/圆角外
 *       透出来的内容被糊开(2026-12-19 李总「底部透内容要有模糊啊」)。模糊层上沿比胶囊
 *       底高出一个圆角半径,把底角圆角外的两个缺口一并覆盖;采样时由原生视图按
 *       `maskInsetX/maskRadius/maskBottomGap` 抠掉胶囊本体(圆角轮廓内填成两侧可见内容),
 *       不把胶囊白底/图标糊进缝隙造成泛白。
 * 几何与停点单一源:见 `@ihui/shared/ui/bottom-fade-spec`。
 */

interface BottomFadeMaskProps {
  /** 胶囊模式:遮罩底边距屏幕底的距离(px)= 胶囊悬浮量 + 胶囊高(即胶囊顶沿)。传入即贴胶囊四周 */
  offsetFromBottom?: number
  /**
   * 胶囊模式:真背景模糊带高度(px)= 胶囊底到屏幕底的悬浮空隙(如 TabBar 的 floatGap)。
   * 原生采样会按胶囊圆角轮廓遮掉胶囊本体;不传时退回 offsetFromBottom(兼容旧调用)。
   */
  blurStripHeightPx?: number
  /** 胶囊模式:胶囊左右距屏幕边的留边(px),遮罩与胶囊同宽 */
  capsuleInsetPx?: number
  /** 胶囊模式:胶囊圆角(px),遮罩圆角外扩量 + 原生模糊采样抠胶囊轮廓 */
  capsuleRadiusPx?: number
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
  blurStripHeightPx,
  capsuleInsetPx = 0,
  capsuleRadiusPx = 0,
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
          left: rnSpacing.none,
          right: rnSpacing.none,
          height: heightPx,
          pointerEvents: 'none',
          ...(edge === 'top' ? { top: rnSpacing.none} : { bottom: rnSpacing.none}),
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

  // 悬浮胶囊周边:先在「胶囊底 → 屏幕底」这条可见空隙垫真背景模糊,模糊层上沿再抬高
  // 一个胶囊圆角半径,把胶囊底角圆角外的两个缺口一并包住(否则圆角缺口里是清晰内容、
  // 下沿一条水平硬切);原生视图按胶囊圆角轮廓遮掉采样源里的胶囊本体,避免泛白。
  // 再叠 `BarHaloMask`:胶囊上方 24px 现成边缘渐隐 + 胶囊顶角圆角高度的同色实底。
  // 胶囊本体是实底且后渲染,压在两层之上。
  const radius = Math.max(0, capsuleRadiusPx)
  const insetX = Math.max(0, capsuleInsetPx)
  const blurGap = blurStripHeightPx ?? offsetFromBottom
  const blurHeight = blurGap + radius
  return (
    <>
      <BarHaloBlurLayer
        target={blurTarget}
        version={blurVersion}
        maskInsetX={insetX}
        maskRadius={radius}
        maskBottomGap={blurGap}
        style={{
          position: 'absolute',
          left: rnSpacing.none,
          right: rnSpacing.none,
          bottom: rnSpacing.none,
          height: blurHeight,
          pointerEvents: 'none',
        }}
        testID="bottom-bar-blur"
      />
      <BarHaloMask
        anchor="bottom"
        offsetFromBottom={offsetFromBottom}
        color={bg}
        sideInset={insetX}
        cornerRadius={radius}
      />
    </>
  )
}