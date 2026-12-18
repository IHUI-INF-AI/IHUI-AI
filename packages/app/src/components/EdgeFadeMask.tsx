// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { EDGE_FADE_HEIGHT_PX, buildEdgeFadeStops } from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 边缘渐变遮罩(2026-12-16 立,2026-12-18 李总「现成的左侧侧边栏上下都有渐变遮罩啊」后
 * 收回为顶/底栏遮罩的唯一渲染件)。
 *
 * 与左侧侧边栏 `ChatScrollFades` / `BottomFadeMask edge` / Web `ScrollEdgeFades` 同一份
 * 共享表:`EDGE_FADE_HEIGHT_PX`(24px)+ `buildEdgeFadeStops(edge)`(边缘 100% 实底 →
 * 内侧 0% 同色透明)。改档只改 `@ihui/shared/ui/bottom-fade-spec` 一处,本组件不另写数字。
 *
 * 不做任何背景取样/模糊(纯页底色渐变),外层负责定位与层级;高度缺省取共享档 24。
 */
export interface EdgeFadeMaskProps {
  /** 贴哪条边:top = 顶边实底向下渐隐;bottom = 底边实底向上渐隐 */
  edge?: 'top' | 'bottom'
  /** 渐变底色(页面底色) */
  color: string
  /** 渐隐高度(px),默认共享档 EDGE_FADE_HEIGHT_PX(24) */
  heightPx?: number
  /** 外层附加定位样式 */
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function EdgeFadeMask({
  edge = 'top',
  color,
  heightPx = EDGE_FADE_HEIGHT_PX,
  style,
  testID,
}: EdgeFadeMaskProps) {
  const gradientId = `ihuiEdgeFadeMask-${edge}`
  return (
    <View pointerEvents="none" testID={testID} style={[styles.mask, { height: heightPx }, style]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            {buildEdgeFadeStops(edge).map((s, i) => (
              <Stop key={i} offset={`${s.offsetPct}%`} stopColor={color} stopOpacity={s.opacity} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  mask: { width: '100%' },
})
