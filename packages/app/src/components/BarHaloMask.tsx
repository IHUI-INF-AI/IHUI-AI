// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import {
  CAPSULE_FADE_HEIGHT_PX,
  buildSoftCapsuleFadeStops,
  buildSoftTopBarFadeStops,
} from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 透明悬浮栏四周柔光遮罩(2026-12-18 李总「那怎么不透明呢 还有顶部标题栏上下左右也得是啊」)。
 *
 * 顶栏与底栏共用这一枚渲染件,几何/停点全部来自共享表 `@ihui/shared/ui/bottom-fade-spec`:
 *   ① 只用页面底色的半透明浓度(封顶 0.42,内侧 0.26,外缘 0),不再用 1.0 实底把滚动内容盖没;
 *   ② `anchor='top'`:页头高度内维持浓度,壳底往下按镜像停点渐隐到 0;
 *   ③ `anchor='bottom'`:胶囊顶沿往上 90px 渐隐,胶囊两侧与悬浮间距维持半透明浓度到屏幕底。
 * 遮罩全宽、`pointerEvents="none"` 穿透点击与滚动;胶囊本身的实底、描边、投影完全不动。
 */
export interface BarHaloMaskProps {
  /** top = 页头四周;bottom = 底栏四周(贴屏幕底) */
  anchor: 'top' | 'bottom'
  /** 遮罩底色(页面底色令牌) */
  color: string
  /** anchor='top':实测页头高度(px) */
  barPx?: number
  /** anchor='bottom':胶囊顶沿距屏幕底的距离(px) */
  offsetFromBottom?: number
  /** 渐隐段高度(px),默认共享档 90 */
  fadePx?: number
  /** 宿主附加定位/层级样式(如 PageFrame 的 zIndex、NavChrome 的负边距铺满通栏) */
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function BarHaloMask({
  anchor,
  color,
  barPx = 0,
  offsetFromBottom = 0,
  fadePx = CAPSULE_FADE_HEIGHT_PX,
  style,
  testID,
}: BarHaloMaskProps) {
  const isTop = anchor === 'top'
  const stops = isTop
    ? buildSoftTopBarFadeStops(barPx, fadePx)
    : buildSoftCapsuleFadeStops(fadePx, offsetFromBottom)
  const total = isTop ? barPx + fadePx : fadePx + offsetFromBottom
  const gradientId = isTop ? 'ihuiTopBarHalo' : 'ihuiBottomFade'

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
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            {stops.map((s, i) => (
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
  mask: { position: 'absolute', left: 0, right: 0 },
  top: { top: 0 },
  bottom: { bottom: 0 },
})
