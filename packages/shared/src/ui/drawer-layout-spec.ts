// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { rnRadiusFor, rnSpacing } from '@ihui/design-tokens'

/**
 * 抽屉头部布局单一源(小程序 DrawerComponent 与 RN Drawer 共用,模式同 model-list-spec)。
 *
 * 消费方式只能是子路径 `@ihui/shared/ui/drawer-layout-spec`(禁止挂根桶)。
 * 品牌横版字标高度统一取 26:RN/Web 的 LogoWordmark 为 80×26,小程序旧品牌 PNG(640×178,比例 3.6)
 * 按 heightFix 等比宽度渲染,不强行拉成 80 宽以免变形;两端高度同档后头部视觉基线一致。
 * 头部内衬对齐 RN/Web 抽屉头部:左右与顶各取 rnSpacing.sm(8),底部 0(不再额外垫 12.5)。
 */
export const DRAWER_HEADER_LOGO_HEIGHT_PX = 26
/** 横版字标宽高比(80×26，与 RN LogoWordmark / 小程序旧品牌横图同源)；RN 以高度求宽度，不在端内写死 80。 */
export const DRAWER_HEADER_LOGO_ASPECT_RATIO = 80 / 26
export const DRAWER_HEADER_PADDING_X_PX = rnSpacing.sm
export const DRAWER_HEADER_PADDING_TOP_PX = rnSpacing.sm
export const DRAWER_HEADER_PADDING_BOTTOM_PX = 0

/** 逻辑 px 到端内单位的注入器(RN 恒等,小程序 rpx)。 */
type DrawerUnit<U extends string | number> = (px: number) => U

/** 左侧抽屉本体圆角:仅右侧两角取 panel 档(与 Web/RN 侧栏同源),左缘贴边保持直角。 */
export function drawerSideSheetStyle<U extends string | number>(
  toUnit: DrawerUnit<U>,
): { borderTopRightRadius: U; borderBottomRightRadius: U } {
  return {
    borderTopRightRadius: toUnit(rnRadiusFor.panel),
    borderBottomRightRadius: toUnit(rnRadiusFor.panel),
  }
}

/** 底部弹层上缘圆角:两端底部面板同取 panel 档(唯一源仍在 radius.js)。 */
export function drawerBottomSheetStyle<U extends string | number>(
  toUnit: DrawerUnit<U>,
): { borderTopLeftRadius: U; borderTopRightRadius: U } {
  return {
    borderTopLeftRadius: toUnit(rnRadiusFor.panel),
    borderTopRightRadius: toUnit(rnRadiusFor.panel),
  }
}

/** 重命名弹窗卡片圆角:RN 独有交互同样只消费共享 panel 角色,不在端内另抄圆角数字。 */
export function drawerRenameCardStyle<U extends string | number>(
  toUnit: DrawerUnit<U>,
): { borderRadius: U } {
  return { borderRadius: toUnit(rnRadiusFor.panel) }
}
