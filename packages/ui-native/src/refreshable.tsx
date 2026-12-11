// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 下拉刷新的唯一出口(2026-12-11 立,R8 档)。
 *
 * 为什么需要它:三根面里 143 处手写 `<RefreshControl>`,其中 104 处**一个颜色都没给** ——
 * iOS 用系统灰、Android 用系统主题色,暗色主题下这枚转圈要么淡到看不见,要么在深底上
 * 顶一块系统白圆盘。剩下 39 处各写各的 tintColor(37 处是 text.secondary、1 处 brand、
 * 1 处两个都写),等于"同一个转圈 39 个观感"。
 *
 * 本组件把这件事收成一处:颜色全部取主题(亮档/暗档各一套),调用方只保留
 * `refreshing` 与 `onRefresh` 两个真参数,别的一律由这里决定。
 *
 * 用法(与原 RefreshControl 位置完全一样,它只当 ScrollView/FlatList 的 refreshControl):
 *   <ScrollView refreshControl={<Refreshable refreshing={r} onRefresh={f} />}>
 *
 * 三枚颜色的语义:
 * - tintColor       = 文字第二档(亮暗都读得出;iOS 用它画转圈)
 * - colors          = 同值数组(Android 用它画彩色转圈)
 * - progressBackgroundColor = 卡片底(Android 转圈背后的圆盘;不写就是系统白,暗色下刺眼)
 *
 * 需要品牌色的品牌强调页(新闻/发布这类主色页),传 `tone="brand"` —— 仍走同一个出口,
 * 只是把色档换成品牌主色(它天然随主题动,不是第二色源)。除此之外不要再手写裸 RefreshControl。
 */
import { RefreshControl } from './rn'
import { useAppColorScheme } from './color-scheme'
import { rnDarkTokens, rnLightTokens } from '@ihui/design-tokens'
import type { ComponentProps } from 'react'

export type RefreshableProps = Omit<
  ComponentProps<typeof RefreshControl>,
  'tintColor' | 'colors' | 'progressBackgroundColor'
> & {
  /** 转圈色调:default = 文字第二档(多数场景);brand = 品牌主色(品牌强调页) */
  tone?: 'default' | 'brand'
}

export function Refreshable({
  refreshing,
  onRefresh,
  tone = 'default',
  ...rest
}: RefreshableProps) {
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  const tint = tone === 'brand' ? tk.brand.DEFAULT : tk.text.secondary
  return (
    /* refresh-exempt: R8 唯一出口本体,颜色由这里统一决定(调用方不得再各写一套) */
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={tint}
      colors={[tint]}
      progressBackgroundColor={tk.surface.card}
      {...rest}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
