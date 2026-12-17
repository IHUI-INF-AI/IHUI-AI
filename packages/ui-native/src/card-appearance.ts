// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 卡片表面唯一档案(2026-12-14 立)。
 *
 * 立因:`<Card>` 组件已存在却几乎零消费(三根面实测 0 个文件 import),
 * 屏里各写 `backgroundColor: surface.card + borderRadius: rnRadius.lg +
 * borderWidth:1 + borderColor: border.light` —— 光描边一项就有「有边/无边/透明边」
 * 三种写法并存,叠在一起就是李总说的「乱七八糟」。
 *
 * 本档只回答卡片表面三件事(与 buttonAppearance 同构):
 *   cardSurface(tk)        → 卡片底:surface.card + 卡片圆角档(无描边、无投影)
 *   cardSurfaceRaised(tk)  → 浮层/遮罩上才抬起可辨:卡片底 + 中性描边 stroke.default
 *   cardPadding            → 卡片内边距唯一档(12),需要另加行盒时再叠加
 *
 * 静息卡片不画描边是 2026-11-23 定档(与 <Card> 组件的 bg-card rounded-lg 一致),
 * 靠页底与卡面的色差分层的;叠在图片/画布上的浮层卡片才用 raised 档。
 * 2026-12-17 全仓收口:静息页面卡片(110 处调用 + 手写描边 26 处)统一改 cardSurface 去描边,
 * raised 仅保留给浮层/遮罩上的卡片(更新重启提示、安装确认模态、导入分析 sheet 选项行)。
 */
import type { ViewStyle } from 'react-native'
import { STROKE_WIDTH, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'

/** 只取本档真正用到的色槽(结构性最小集) */
export interface CardSurfaceTokens {
  surface: { card: string }
  stroke?: { default?: string; subtle?: string }
}

/** 卡片内边距唯一档(px):与 card-spec 的 CARD_PADDING_PX 同值,屏内不再写 12/14/16 */
export const CARD_PADDING = rnSpacingFor.cardPad

/**
 * 静息卡片表面:只是「一块卡片」,不描边、不投影。
 *
 * 2026-12-18 统一去投影:RN 的 elevation / shadow 会被紧包父容器与 ScrollView 的边界裁切,
 * 同一页里走 cardSurface 的卡片有影、没走 cardSurface 的块没影,视觉上就是「一会有一会没有」。
 * 静息卡片与 Web <Card> 对齐为纯色块(仅 surface.card + 卡片圆角),层次靠页底色差与间距。
 * 投影只留给真正悬浮在内容之上的非模态浮件,且投影层不得与 overflow:'hidden' 同层(否则自裁)。
 */
export function cardSurface(_tk: CardSurfaceTokens): ViewStyle {
  return {
    backgroundColor: _tk.surface.card,
    borderRadius: rnRadiusFor.card,
  }
}

/**
 * 需要与同底色浮层区分时才加中性描边;与 cardSurface 同口径不带投影。
 *
 * tone 只允许两档:default(10% 黑/12% 白,常用)、subtle(6% 黑/8% 白,极轻分隔)。
 * stress 原因:部分存量卡原本用 stroke.subtle(更淡),直接换成 default 会整体变重,
 * 给一档显式选择,收编时保持原观感,而不是"统一成更重的那一档"。
 */
export function cardSurfaceRaised(
  tk: CardSurfaceTokens,
  tone: 'default' | 'subtle' = 'default',
): ViewStyle {
  return {
    ...cardSurface(tk),
    borderWidth: STROKE_WIDTH.base,
    borderColor: (tone === 'subtle' ? tk.stroke?.subtle : tk.stroke?.default) ?? 'transparent',
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
