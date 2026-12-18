// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { EdgeFadeMask } from './EdgeFadeMask'

/**
 * 顶栏 / 底栏四周的遮罩(2026-12-18 李总「现成的左侧侧边栏上下都有渐变遮罩啊」)。
 *
 * 直接复用左侧侧边栏那套现成的边缘渐变(`@ihui/shared/ui/bottom-fade-spec` 的
 * `EDGE_FADE_HEIGHT_PX` + `buildEdgeFadeStops`,与 `ChatScrollFades` / `BottomFadeMask edge`
 * 同一份数值与渲染件 `EdgeFadeMask`):通栏铺满屏幕宽,把栏本体连同左右留白一起托住,
 * 再在栏的外沿留 24px 由页底色 100% 渐隐到同色透明。不另画柔光停点、不走背景取样模糊。
 *
 *   ① `anchor='top'`:高 `barPx + 24` —— 页头整块页底色实底,壳底往下 24px 渐隐到透明;
 *   ② `anchor='bottom'`:高 `24 + offsetFromBottom` —— 胶囊顶沿往上 24px 由透明渐浓到
 *      页底色,胶囊四周与屏幕底铺页底色实底。
 * 遮罩 `pointerEvents="none"` 穿透点击与滚动;胶囊本身的实底、描边、投影完全不动。
 */
export interface BarHaloMaskProps {
  /** top = 顶栏四周;bottom = 底栏四周(贴屏幕底) */
  anchor: 'top' | 'bottom'
  /** 遮罩底色(页面底色令牌) */
  color: string
  /** anchor='top':实测页头高度(px) */
  barPx?: number
  /** anchor='bottom':胶囊顶沿距屏幕底的距离(px) */
  offsetFromBottom?: number
  /** 宿主附加定位/层级样式(如 PageFrame 的 zIndex、NavChrome 的负边距铺满通栏) */
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function BarHaloMask({
  anchor,
  color,
  barPx = 0,
  offsetFromBottom = 0,
  style,
  testID,
}: BarHaloMaskProps) {
  const isTop = anchor === 'top'
  const total = isTop ? barPx + EDGE_FADE_HEIGHT_PX : EDGE_FADE_HEIGHT_PX + offsetFromBottom

  return (
    <View
      pointerEvents="none"
      testID={testID}
      style={[
        styles.mask,
        isTop ? styles.top : styles.bottom,
        { height: total, pointerEvents: 'none' },
        style,
      ]}
    >
      {isTop ? (
        <>
          <View style={{ height: barPx, backgroundColor: color }} />
          <EdgeFadeMask edge="top" color={color} />
        </>
      ) : (
        <>
          <EdgeFadeMask edge="bottom" color={color} />
          <View style={{ height: offsetFromBottom, backgroundColor: color }} />
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  mask: { position: 'absolute', left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
})
