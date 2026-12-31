// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing } from '@ihui/design-tokens'
import { View } from 'react-native'
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { tokens } from '../theme/active-tokens'
import { BarHaloBlurLayer, BarHaloMask, type BarHaloBlurTargetRef } from '@ihui/rn-app'
import {
  EDGE_FADE_HEIGHT_PX,
  buildEdgeFadeStops,
  type BottomFadeMaskProps as SharedBottomFadeMaskProps,
} from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 滚动边缘淡出遮罩(mobile-rn 端薄适配;props 契约统一来自 @ihui/shared/ui/bottom-fade-spec)。
 *
 * mode='edge':纯线性渐变条 —— 边缘实底色 → 内侧完全透明,高 24px 默认,用于聊天等滚动视口硬边过渡。
 * mode='capsule'(默认):悬浮胶囊周边遮罩 —— 胶囊顶沿往上 24px 渐隐 + 圆角实底,
 * 底到屏幕底垫真背景模糊(原生 BarHaloBlurLayer),几何与停点单一源在 bottom-fade-spec。
 * respectSafeAreaBottom 时底部偏移叠加底部安全区;zIndex 默认 40。
 */

interface BottomFadeMaskProps extends SharedBottomFadeMaskProps<BarHaloBlurTargetRef> {
  blurTarget?: BarHaloBlurTargetRef | null
}

export default function BottomFadeMask({
  mode = 'capsule',
  edge = 'bottom',
  heightPx = EDGE_FADE_HEIGHT_PX,
  color,
  offsetFromBottom: offsetFromBottomBase = 0,
  offsetFromTopPx = 0,
  offsetLeftPx = 0,
  widthPx,
  respectSafeAreaBottom = false,
  capsuleInsetPx = 0,
  capsuleRadiusPx = 0,
  blurStripHeightPx,
  blurTarget = null,
  blurVersion = 0,
  zIndex = 40,
}: BottomFadeMaskProps) {
  const insets = useSafeAreaInsets()
  const bg = color ?? tokens.surface.bg

  if (mode === 'edge') {
    return (
      <View
        style={{
          position: 'absolute',
          left: offsetLeftPx,
          ...(widthPx === undefined ? { right: rnSpacing.none } : { width: widthPx }),
          ...(edge === 'top' ? { top: offsetFromTopPx } : { bottom: offsetFromBottomBase }),
          height: heightPx,
          pointerEvents: 'none',
          zIndex,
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

  // 悬浮胶囊周边:先在「胶囊底 → 屏幕底」垫真背景模糊,模糊层上沿再抬高一个圆角半径;
  // 再叠 BarHaloMask:胶囊上方 24px 渐隐 + 胶囊顶角圆角高度同色实底。
  const offsetFromBottom = offsetFromBottomBase + (respectSafeAreaBottom ? insets.bottom : 0)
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
          bottom: 0,
          height: blurHeight,
          pointerEvents: 'none',
          zIndex,
        }}
        testID="bottom-bar-blur"
      />
      <BarHaloMask
        anchor="bottom"
        offsetFromBottom={offsetFromBottom}
        color={bg}
        sideInset={insetX}
        cornerRadius={radius}
        style={{ zIndex }}
      />
    </>
  )
}
