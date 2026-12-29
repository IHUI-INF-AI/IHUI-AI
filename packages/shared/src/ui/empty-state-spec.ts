// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { ICON_SIZES, rnSpacing } from '@ihui/design-tokens'

/**
 * EmptyState 空态族的结构与几何单一源(web 薄壳与 RN 薄壳共用),形状照 card-spec / badge-spec。
 *
 * 两端真实实现坐标:
 *  - web 端 = apps/web/src/components/common/Empty.tsx(图标砖 + 标题 + 描述 + 动作)
 *  - RN 端  = packages/app/src/components/ScreenStates.tsx 的 EmptyState
 *    (2026-12-10 起 RN 唯一实现;历史 props 适配壳已于 2026-12-23 删除,各屏直连共享实现)
 *
 * 立因(2026-12-15 「多端同步一致」批次):
 *  两端虽各有统一出口,但几何口径漂了:图标 32 vs 28、标题 16/500 vs 15/600、
 *  描述 14 vs 13、纵向 gap 12 vs 10 —— 同一份"没数据"在两端差 1-4px,肉眼并排即可辨。
 *  本表把 Web 定稿收成唯一档,RN 跟齐(AGENTS:跨端 UI 以 Web 桌面形态为基准)。
 *
 * 取值以 Web 端定稿为基准:
 *  图标底座 64×64 + 2xl 圆角(16) + 图标 32 + 纵向 gap 12 + 上下 padding 32
 *  标题 title 档(16/24 medium) + 描述 body 档(14/20 muted) + 动作间距 8
 *
 * 本表只存**取值档**,不存承载形式;类名字面量必须留在两端壳里
 * (spec 文件不在 Tailwind / nativewind 的扫描面内,拼串产不出规则)。
 * 圆角**只给档名不给 px**:px 归 packages/design-tokens/src/radius.js 的 RADIUS_STEPS 与守门 77 单源。
 *
 * 消费方式:子路径 `@ihui/shared/ui/empty-state-spec`(禁挂根桶 —— 根桶出口会把整棵
 * src/chat 拉进被检程序,rn-app typecheck 历史实测从 0 错变 8 错,O81 记录)。
 */

/** 图标底座边长(px)。Web 定稿 = 64(h-16 w-16)。 */
export const EMPTY_ICON_BOX_PX = 64

/** 底座内图标边长(px)。Web 定稿 = 32(h-8 w-8);RN 的 lucide 图标用 size prop 取本值。 */
export const EMPTY_ICON_PX = ICON_SIZES['4xl']

/** 空态/错误态线性图标描边宽(px):Web/RN/小程序同取一档,避免一端 1.75、一端默认 2 的细线差。 */
export const EMPTY_ICON_STROKE_WIDTH_PX = 1.75

/** 图标底座圆角档名(取自 RADIUS_STEPS,本文件不写 px)。Web 定稿 = 2xl(16)。 */
export const EMPTY_ICON_RADIUS_TIER = '2xl' as const

/** 图标砖与文案组之间的纵向间距(px)。Web `gap-3` = 12。 */
export const EMPTY_GAP_PX = rnSpacing.md

/** 空态整体上下内边距(px)。Web `py-8` = 32。 */
export const EMPTY_PADDING_Y_PX = rnSpacing['3xl']

/** 标题字号档(取自 typography.ts 的 rnType / Tailwind text-* 同名档)。Web `text-base` = 16。 */
export const EMPTY_TITLE_TIER = 'title' as const

/** 描述字号档。Web `text-body` = 14(SM 档,含 muted 语义由壳层给色)。 */
export const EMPTY_DESC_TIER = 'body' as const

/** 标题与描述之间的行距(px)。Web `space-y-1` = 4。 */
export const EMPTY_TITLE_GAP_PX = rnSpacing.xs
/** 「问 AI」按钮内图标—文字间距(px):两端同取 rnSpacing.xs。 */
export const EMPTY_ASK_GAP_PX = rnSpacing.xs

/** 动作区与文案组之间的间距(px)。Web `mt-2` = 8。 */
export const EMPTY_ACTION_GAP_PX = rnSpacing.sm

/* ------------------------------------------------------------------
 * dense / bare 两档(2026-12-15 补:此前只有完整档,Web 端因而没有
 * 紧凑与极简出口,39 处后台列表只能各写一行灰字 —— 同是「没数据」,
 * 与完整档的空态是两套语言。三档口径与 RN 的 dense/bare 逐项相等。
 * ------------------------------------------------------------------ */

/** dense 档图标圆底边长(px)。RN 定稿 = 44。 */
export const EMPTY_DENSE_GLYPH_PX = 44

/** dense 档整体内边距(px)。RN = 20(xl)。 */
export const EMPTY_DENSE_PADDING_PX = rnSpacing.xl

/** dense 档纵向间距(px)。RN = 8(sm)。 */
export const EMPTY_DENSE_GAP_PX = rnSpacing.sm

/** dense 档标题字号档。RN = bodySm(13)。 */

/** bare 档上下内边距(px)。RN = 24(2xl)。 */
export const EMPTY_BARE_PADDING_Y_PX = rnSpacing['2xl']

/** bare 档文案字号档。RN = bodySm(13)。 */

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
