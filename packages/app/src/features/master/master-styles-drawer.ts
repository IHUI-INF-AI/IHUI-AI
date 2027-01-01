// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏样式表 · 会话抽屉（2026-12-10 O76 第二十九刀），从 master-styles 原样抽出。
 */
import { STROKE_WIDTH, FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterDrawerStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // ── 会话抽屉(2026-12-04)──
    // 覆盖层压在整屏之上,不做页面跳转:翻历史时草稿还在,关掉抽屉能接着打字。
    sheetBackdrop: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: tk.overlay.modal,
      // 高于移动端 InputDock(zIndex 10),遮罩须盖住输入栏,否则底部抽屉会被输入栏压住、末端入口点不到
      zIndex: 40,
    },
    sheet: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      width: '82%',
      maxWidth: 360,
      backgroundColor: tk.surface.card,
      borderLeftWidth: STROKE_WIDTH.base,
      borderLeftColor: tk.line.container,
      zIndex: 41,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    sheetTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sheetHint: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    sheetBatchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      borderTopWidth: STROKE_WIDTH.base,
      borderBottomWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
    },
    sheetBatchMeta: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    sheetBatchActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    agentSelectBox: {
      width: 18,
      height: 18,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.text.secondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    agentSelectBoxOn: {
      borderColor: tk.line.selected,
    },
    sheetList: { flex: 1 },
    sheetListContent: {
      paddingHorizontal: rnSpacing.sm,
      paddingBottom: rnSpacing.lg,
      gap: rnSpacing.xs,
    },
    sessionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
    },
    sessionRowActive: { backgroundColor: tk.surface.muted },
    sessionBody: { flex: 1, gap: rnSpacing['2xs'] },
    sessionTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sessionPreview: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    sessionTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    sheetEmpty: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.lg,
      gap: rnSpacing.xs,
    },
    sheetEmptyText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
  })
}
