// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * EmptyState 空态族的结构与几何单一源(web 薄壳与 RN 薄壳共用),形状照 card-spec / badge-spec。
 *
 * 两端真实实现坐标:
 *  - web 端 = apps/web/src/components/common/Empty.tsx(图标砖 + 标题 + 描述 + 动作)
 *  - RN 端  = packages/ui-native/src/empty-state.tsx(同形态,2026-12-15 新建)
 *
 * 立因(2026-12-15 「多端同步一致」批次):
 *  Web 端早就有统一 Empty,RN 端却没有对应物 —— 「暂无…」文案散在 40+ 个屏里各写一套
 *  (有的只有一行灰字、有的图标大小不一、有的间距 8/12/16 混用),同一份"空态"在两端
 *  是两个长相。这是李总「整个项目不允许乱七八糟」里最高频的一种不一致。
 *
 * 取值以 Web 端定稿为基准(AGENTS:跨端 UI 以 Web 桌面形态为基准,RN 向 Web 看齐):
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
export const EMPTY_ICON_PX = 32

/** 图标底座圆角档名(取自 RADIUS_STEPS,本文件不写 px)。Web 定稿 = 2xl(16)。 */
export const EMPTY_ICON_RADIUS_TIER = '2xl' as const

/** 图标砖与文案组之间的纵向间距(px)。Web `gap-3` = 12。 */
export const EMPTY_GAP_PX = 12

/** 空态整体上下内边距(px)。Web `py-8` = 32。 */
export const EMPTY_PADDING_Y_PX = 32

/** 标题字号档(取自 typography.ts 的 rnType / Tailwind text-* 同名档)。Web `text-base` = 16。 */
export const EMPTY_TITLE_TIER = 'title' as const

/** 描述字号档。Web `text-body` = 14(SM 档,含 muted 语义由壳层给色)。 */
export const EMPTY_DESC_TIER = 'body' as const

/** 标题与描述之间的行距(px)。Web `space-y-1` = 4。 */
export const EMPTY_TITLE_GAP_PX = 4

/** 动作区与文案组之间的间距(px)。Web `mt-2` = 8。 */
export const EMPTY_ACTION_GAP_PX = 8