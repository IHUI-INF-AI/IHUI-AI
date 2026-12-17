// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏样式表 · 值班汇报收件箱（2026-12-17，对齐 Web 的 MasterReportInbox）。
 *
 * 与记忆抽屉共用右侧 `sheet` 外壳，本表只补汇报摘要条、分组卡与明细行。
 * 所有间距/圆角/描边走设计令牌，状态色取语义 token，不写裸色值。
 */
import { FONT_WEIGHTS, STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterReportStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    reportSummary: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    reportSummaryStrong: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    reportSummaryText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportSummaryDanger: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    reportFilterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
    },
    reportHighlight: {
      backgroundColor: tk.warning.amberLight,
      color: tk.warning.amberText,
      borderRadius: rnRadiusFor.tiny,
    },
    reportFilterEmptyBox: {
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.lg,
    },
    reportFilterEmpty: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    reportSuggestingNotice: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    reportSuggestingText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportBatchNotice: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      gap: rnSpacing.xs,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.card,
    },
    reportBatchNoticeHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    reportBatchNoticeTitle: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    reportBatchNoticeClose: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
    },
    reportBatchNoticeCloseText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportBatchReceiptScroll: { maxHeight: rnSpacing['4xl'] * 3 },
    reportBatchNoticeLine: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportList: { flex: 1 },
    reportListContent: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    reportGroup: {
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.card,
    },
    reportGroupHead: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      gap: rnSpacing.xs,
    },
    reportGroupTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    reportGroupTitle: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    reportGroupKind: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    reportGroupMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportLatestRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
    },
    reportDot: {
      width: rnSpacing.xs,
      height: rnSpacing.xs,
      borderRadius: rnRadiusFor.tiny,
      marginTop: rnSpacing['2xs'],
    },
    reportDotOk: { backgroundColor: tk.success.deepText },
    reportDotFail: { backgroundColor: tk.danger.deepText },
    reportLatestText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportItems: {
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.default,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      gap: rnSpacing.sm,
    },
    reportGroupMore: {
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.default,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      alignItems: 'flex-start',
    },
    reportItem: { gap: rnSpacing['2xs'] },
    reportItemHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    reportItemStatusOk: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.success.deepText,
    },
    reportItemStatusFail: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.danger.deepText,
    },
    reportItemTime: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportItemSummary: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportItemError: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    reportTimeline: {
      gap: rnSpacing['2xs'],
      marginTop: rnSpacing.xs,
      paddingLeft: rnSpacing.xs,
      borderLeftWidth: STROKE_WIDTH.hairline,
      borderLeftColor: tk.stroke.default,
    },
    reportFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing.md,
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.default,
    },
    reportFooterHint: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    reportActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    reportActionDisabled: { opacity: 0.45 },
    reportActionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    reportBodyHint: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.lg,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    reportExecuteNotice: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
    },
    reportExecuteNoticeOk: { color: tk.success.deepText },
    reportExecuteNoticeFail: { color: tk.danger.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
