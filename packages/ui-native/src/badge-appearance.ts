// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 徽标(只读标记)几何唯一档(2026-12-15 立)。
 *
 * 立因:三根面里 `badge`/`statusBadge`/`typeBadge`/`vipBadge` 这类只读标记块 100+ 处,
 * 圆角并存 chip(6)/tiny(2)/md(6) 三种写法、横向内距 6/8/10、纵向 1/2/4 三种,
 * 方块计数徽标又各写一套 —— 同一个"小标签"长成三张脸,是李总说的「乱七八糟」的典型。
 *
 * 本档只统一**几何**,不碰**颜色**:
 *   - 颜色是语义(成功绿/警告黄/危险红/品牌色),各屏按业务含义取 tokens.*.light 等,
 *     强行下沉成 tone 表会把「同一个绿在不同语境下用不同深浅」也一并冻住;
 *   - 几何是形状,形状没有语义理由分叉。
 *
 * 用法(屏内样式块):
 *   badge: { ...badgeBox, backgroundColor: tk.warning.light },
 *   badgeText: { ...badgeTextStyle, color: tk.warning.deepText },
 *
 * 方形计数徽标(等宽等高、居中数字)不走本档:它不是"标签",是"角标",
 * 几何由 badge-spec 的 BADGE_* 与各组件的方形档承担。
 */
import type { TextStyle, ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnType } from '@ihui/design-tokens'
import {
  BADGE_PADDING_X_PX,
  BADGE_PADDING_Y_PX,
  BADGE_RADIUS_TIER,
  BADGE_TEXT_TIER,
} from '@ihui/shared/ui/badge-spec'

/**
 * 几何/字阶/字重与 <Badge> 及 Web 端同源(badge-spec):
 * 横向 10 / 纵向 2 / 圆角 md(6) / label 12px / semibold。
 * 屏内 ...badgeBox / ...badgeTextStyle 不再自留第二套 8px、11px、medium 数值。
 */
const BADGE_RADIUS_BY_TIER: Record<typeof BADGE_RADIUS_TIER, number> = { md: rnRadiusFor.chip }
const BADGE_TEXT_BY_TIER: Record<typeof BADGE_TEXT_TIER, { size: number; lineHeight: number }> = {
  xs: rnType.label,
}

export const BADGE_PADDING_X = BADGE_PADDING_X_PX
export const BADGE_PADDING_Y = BADGE_PADDING_Y_PX
export const BADGE_RADIUS = BADGE_RADIUS_BY_TIER[BADGE_RADIUS_TIER]

/** 徽标盒:只给几何,颜色由调用方叠加 */
export const badgeBox: ViewStyle = {
  alignSelf: 'flex-start',
  paddingHorizontal: BADGE_PADDING_X,
  paddingVertical: BADGE_PADDING_Y,
  borderRadius: BADGE_RADIUS,
}

/** 徽标文字:与 Badge 同字阶(label 12/16)+ semibold,颜色由调用方叠加 */
export const badgeTextStyle: TextStyle = {
  fontSize: BADGE_TEXT_BY_TIER[BADGE_TEXT_TIER].size,
  lineHeight: BADGE_TEXT_BY_TIER[BADGE_TEXT_TIER].lineHeight,
  fontWeight: FONT_WEIGHTS.semibold,
  // 等宽数字:与 <Badge> 同源,未读数/余额变动时徽标宽度不跳动
  fontVariant: ['tabular-nums'],
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
