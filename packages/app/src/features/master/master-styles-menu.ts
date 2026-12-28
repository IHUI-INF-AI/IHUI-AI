// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏样式表 · 页头「⋯」溢出菜单（2026-12-10 O76 第二十九刀），从 master-styles 原样抽出。
 */
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle } from '@ihui/ui-native'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterMenuStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // ── 页头「⋯」溢出菜单(2026-12-10)──
    // 底部抽屉形态:顶部圆角、四行入口、与侧滑共用同一套遮罩;
    // 行高按 48 撑开(图标 18 + 垂直 padding),
    // 与「更多」按钮的 20px 字形形成主次却不抢标题行。
    moreSheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: tk.surface.card,
      borderTopLeftRadius: rnRadiusFor.panel,
      borderTopRightRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing['3xl'],
      // 入口分组后行数变多：极小屏/横屏最多占 88% 高度，内容在抽屉内滚动，不顶出屏幕。
      // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull) 叠加数值上限。
      maxHeight: undefined,
      // 高于移动端 InputDock(zIndex 10)，否则末尾「记忆 / 沟通偏好」会被输入栏遮住点不到
      zIndex: 41,
    },
    moreSheetScrollContent: { gap: rnSpacing.xs },
    moreSheetTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.secondary,
      marginBottom: rnSpacing.xs,
    },
    moreSectionTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.secondary,
      marginTop: rnSpacing.xs,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
    },
    moreRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadiusFor.card,
    },
    moreRowText: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    moreRowBadge: {
      ...badgeBox,
      paddingHorizontal: rnSpacing.xs,
      backgroundColor: tk.danger.light,
    },
    moreRowBadgeText: { ...badgeTextStyle, color: tk.danger.deepText },
  })
}
