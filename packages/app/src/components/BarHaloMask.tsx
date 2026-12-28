// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnSpacing } from '@ihui/design-tokens'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { EDGE_FADE_HEIGHT_PX } from '@ihui/shared/ui/bottom-fade-spec'
import { EdgeFadeMask } from './EdgeFadeMask'

/**
 * 顶栏 / 底栏四周的遮罩(2026-12-18 李总「现成的左侧侧边栏上下都有渐变遮罩啊」)。
 *
 * 直接复用左侧侧边栏那套现成的边缘渐变(`@ihui/shared/ui/bottom-fade-spec` 的
 * `EDGE_FADE_HEIGHT_PX` + `buildEdgeFadeStops`,与 `ChatScrollFades` / `BottomFadeMask edge`
 * 同一份数值与渲染件 `EdgeFadeMask`):以栏本体宽度为基准铺遮罩,边缘落 24px 由页底色
 * 100% 渐隐到同色透明。不另画柔光停点、不走背景取样模糊。
 *
 *   ① `anchor='top'`:高 `barPx + 24` —— 页头整块页底色实底,壳底往下 24px 渐隐到透明;
 *   ② `anchor='bottom'`:只有 24px 渐隐带,底边贴在 `offsetFromBottom`(胶囊顶沿)——
 *      胶囊顶沿往上 24px 由透明渐浓到页底色,胶囊下方与屏幕底保持全透明(内容可透出),
 *      不再铺页底色实底挡住胶囊下面的滚动内容。
 *
 * 2026-12-19 李总「顶部菜单栏/底部菜单栏四个角不对劲,因为圆角的问题」:
 * 遮罩不能通栏铺满屏幕宽——栏本体左右各留 8dp 透明边、四角是 12dp 圆角,通栏直角矩形
 * 会把圆角外的缺口盖成一块方块并在圆角处形成水平硬切。现在:
 *   · `sideInset` 把遮罩左右裁到与栏本体同宽,栏两侧留白保持透明;
 *   · `cornerRadius` 给底栏胶囊用:24px 渐隐带底下再接一段 `cornerRadius` 高的同色实底
 *     (盒子底边从胶囊顶沿下移 `cornerRadius`),盖住胶囊顶角圆角外的两个缺口,渐隐带
 *     仍止于胶囊顶沿;多出的实底部分被胶囊本身遮住,只在圆角缺口可见。
 * 遮罩 `pointerEvents="none"` 穿透点击与滚动;胶囊本身的实底、描边、投影完全不动。
 */
interface BarHaloMaskProps {
  /** top = 顶栏四周;bottom = 底栏四周(贴屏幕底) */
  anchor: 'top' | 'bottom'
  /** 遮罩底色(页面底色令牌) */
  color: string
  /** anchor='top':实测页头高度(px) */
  barPx?: number
  /** anchor='bottom':胶囊顶沿距屏幕底的距离(px) */
  offsetFromBottom?: number
  /** 左右留边(px):与栏本体同宽,不吞掉栏两侧的透明留白(默认 0=通栏) */
  sideInset?: number
  /** anchor='bottom':胶囊圆角(px)。>0 时在渐隐带下接一段同高的同色实底,包住顶角圆角缺口 */
  cornerRadius?: number
  /** 宿主附加定位/层级样式(如 PageFrame 的 zIndex) */
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function BarHaloMask({
  anchor,
  color,
  barPx = 0,
  offsetFromBottom = 0,
  sideInset = 0,
  cornerRadius = 0,
  style,
  testID,
}: BarHaloMaskProps) {
  const isTop = anchor === 'top'
  const side = Math.max(0, sideInset)
  const radius = Math.max(0, cornerRadius)
  const box = isTop
    ? { top: rnSpacing.none, height: barPx + EDGE_FADE_HEIGHT_PX, left: side, right: side }
    : {
        bottom: offsetFromBottom - radius,
        height: EDGE_FADE_HEIGHT_PX + radius,
        left: side,
        right: side,
      }

  return (
    <View
      pointerEvents="none"
      testID={testID}
      style={[styles.mask, box, { pointerEvents: 'none' }, style]}
    >
      {isTop ? (
        <>
          <View style={{ height: barPx, backgroundColor: color }} />
          <EdgeFadeMask edge="top" color={color} />
        </>
      ) : (
        <>
          <EdgeFadeMask edge="bottom" color={color} />
          {radius > 0 ? <View style={{ height: radius, backgroundColor: color }} /> : null}
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  mask: { position: 'absolute', left: rnSpacing.none, right: rnSpacing.none},
})
