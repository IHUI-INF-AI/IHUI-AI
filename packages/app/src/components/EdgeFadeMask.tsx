// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { EDGE_FADE_HEIGHT_PX, buildEdgeFadeStops } from '@ihui/shared/ui/bottom-fade-spec'

/**
 * 页头底边渐隐遮罩(2026-12-16,李总「顶部标题栏容器底边下方怎么没有跟底部菜单栏顶部
 * 一样的模糊遮罩」)。
 *
 * 底栏停靠态在胶囊上方有一层「页面底色 → 透明」的 24px 渐隐(RN TabBar 走
 * BottomFadeMask edge='bottom');页头这侧此前只给 headerLayer 铺了整块纯色底,正文
 * 滚到页头图层底边被一刀切断,没有同一档过渡。本组件补齐这层,几何与停点直接复用
 * `@ihui/shared/ui/bottom-fade-spec`(与底栏 / Web ScrollEdgeFades 同一份数值,改档只改
 * spec 一处,不在组件里另写数字)。
 *
 * 与 BottomFadeMask 的分工:那边是 mobile-rn 的滚动视口遮罩(悬浮 NavChrome 直接复用它);
 * 这里放在共享层,供共享 PageFrame(全部 PageShell 屏)在 Web / RN / 小程序三端共用同一份
 * 渲染。两者只共用 `bottom-fade-spec` 的数值与停点,不在组件里另写高度或比例。
 * 只用页面底色淡到同色 alpha 0,不做任何背景取样/模糊(2026-12-14 李总定案:彻底不用
 * 液态玻璃,纯色)。
 */
export interface EdgeFadeMaskProps {
  /** 贴哪条边:top = 顶边实底向下渐隐(页头底边用);bottom = 底边实底向上渐隐 */
  edge?: 'top' | 'bottom'
  /** 渐变底色(页面底色) */
  color: string
  /** 渐隐高度(px),默认共享档 EDGE_FADE_HEIGHT_PX(24) */
  heightPx?: number
}

export function EdgeFadeMask({
  edge = 'top',
  color,
  heightPx = EDGE_FADE_HEIGHT_PX,
}: EdgeFadeMaskProps) {
  const gradientId = `ihuiHeaderFade-${edge}`
  return (
    <View pointerEvents="none" style={[styles.mask, { height: heightPx }]}>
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
