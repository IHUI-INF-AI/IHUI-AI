// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 本文件为 Switch 族的「几何单一源」(web / RN / 小程序三端共用)。
// 2026-12-04 用户定案:Switch 一律实底,不再有玻璃材质;本文件只保留几何档。

/**
 * Switch 族的「几何」单一源(web / RN / 小程序三端共用)。
 *
 * 三端真实实现坐标:
 *  - web  = packages/ui-react/src/components/switch.tsx(Radix SwitchPrimitive + CSS);
 *  - RN   = packages/ui-native/src/switch.tsx(Pressable + Animated);
 *  - 小程序 = apps/miniapp-taro/src/components/Switch.tsx(Taro View + WXSS)。
 *
 * 本表只存几何档(逻辑 px + 圆角档名):三端 1:1 消费。
 * 圆角只给档名不给 px:px 归 packages/design-tokens/src/radius.js 的 RADIUS_STEPS 单源。
 * 消费方式:子路径 `@ihui/shared/ui/switch-spec`(禁挂根桶,避免整棵 src 进被检程序)。
 */

/** 尺寸档集合(类型级键约束:spec 增档而某端没接 ⇒ tsc 红)。 */
export const SWITCH_SIZE_TIERS = ["sm", "md", "lg"] as const;
export type SwitchSizeTier = (typeof SWITCH_SIZE_TIERS)[number];

/** 轨道宽度(逻辑 px):web `w-9/w-11/w-[52px]` = 36/44/52。 */
export const SWITCH_TRACK_W_PX: Record<SwitchSizeTier, number> = {
  sm: 36,
  md: 44,
  lg: 52,
};

/** 轨道高度(逻辑 px):web `h-5/h-6/h-7` = 20/24/28。 */
export const SWITCH_TRACK_H_PX: Record<SwitchSizeTier, number> = {
  sm: 20,
  md: 24,
  lg: 28,
};

/** 轨道内边距(逻辑 px):web `p-[3px]` = 3。 */
export const SWITCH_TRACK_PADDING_PX = 3;

/** 轨道边框宽(逻辑 px):web/RN 统一取 1。
 *  注意:web 侧曾写 1.5px,但 Chrome 会把边框宽度取整到 1px(实测 DPR1/2/4 都是 1px),
 *  只留在 RN 端变粗 ⇒ 两端反而分叉。这里取两端实际生效值 1。 */
export const SWITCH_TRACK_BORDER_W_PX = 1;

/** 轨道圆角档名:取 `md`(6px),方形小圆角。
 *  项目明令禁止胶囊:2xl(16px)在 24 高轨道上会被钳成 12px 胶囊,
 *  `xl`(12px)也正好等于短边一半,同样成胶囊;只有 lg 及以下才是圆角矩形。 */
export const SWITCH_TRACK_RADIUS_TIER = "md";

/** 拇指尺寸(逻辑 px):web `h-3 w-3 / h-4 w-4 / h-5 w-5` = 12/16/20。 */
export const SWITCH_THUMB_SIZE_PX: Record<SwitchSizeTier, number> = {
  sm: 12,
  md: 16,
  lg: 20,
};

/** 拇指圆角档名:取 `md`(6px),小方角,不做正圆。
 *  拇指三档是正方形(12/16/20),但项目同样不取 full/短边一半:
 *  那是几何正圆,不是这套 Neo-Brutalist 开关的形。 */
export const SWITCH_THUMB_RADIUS_TIER = "md";

/**
 * 拇指 ON 态位移(逻辑 px = 轨道宽 − 2×边框 − 2×内边距 − 拇指宽):
 * sm 16 / md 20 / lg 24。早期按 1.5px 边框算成 15/19/23,
 * 边框收成 1px 后必须同步 +1,否则 ON 态右侧会比左侧多 1px。
 */
export const SWITCH_THUMB_TRANSLATE_X_PX: Record<SwitchSizeTier, number> = {
  sm: 16,
  md: 20,
  lg: 24,
};

// ON 底色 token 名 = `brand-accent`(见上):该值以 Tailwind / nativewind 类名承载,
// 端内必须写字面量类名才能进扫描面 ⇒ 端内不可能消费 TS 常量,
// 2026-10-27 撤零消费出口 SWITCH_ON_BG_TOKEN(token 名保留在本段说明里)。

/** 默认尺寸档。 */
export const SWITCH_DEFAULT_SIZE: SwitchSizeTier = "md";
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
