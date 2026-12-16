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
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'

/** 徽标横向内距唯一档(px):8 —— 与 Button 的 sm 档内距、Input 的水平内距同刻度 */
export const BADGE_PADDING_X = rnSpacing.sm

/** 徽标纵向内距唯一档(px):2 —— 11px 字高下既贴边又不挤 */
export const BADGE_PADDING_Y = 2

/** 徽标圆角唯一档:chip(6) —— 胶囊感靠小圆角读出来,不用 full(项目禁全圆) */
export const BADGE_RADIUS = rnRadiusFor.chip

/** 徽标盒:只给几何,颜色由调用方叠加 */
export const badgeBox: ViewStyle = {
  alignSelf: 'flex-start',
  paddingHorizontal: BADGE_PADDING_X,
  paddingVertical: BADGE_PADDING_Y,
  borderRadius: BADGE_RADIUS,
}

/** 徽标文字:caption 字号 + medium 字重,颜色由调用方叠加 */
export const badgeTextStyle: TextStyle = {
  fontSize: rnType.caption.size,
  lineHeight: rnType.caption.lineHeight,
  fontWeight: FONT_WEIGHTS.medium,
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
