// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../../theme/tokens'
import { cardSurfaceRaised } from '@ihui/ui-native'

/** PDF 工具台共享屏样式(Wave2 tools 域,对齐 web /tools/pdf/* 三页;颜色全走既有 token)。 */
export function createPdfToolsStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.xs,
      gap: rnSpacing.md,
    },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    // 切换条外观交给唯一分段页签,这里只留外边距
    tabSwitch: {
      marginHorizontal: rnSpacing.md,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.xs,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.md },
    desc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    uploadBox: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['xs-loose'],
      borderWidth: StyleSheet.hairlineWidth,
      borderStyle: 'dashed',
      borderColor: tk.stroke.strong,
      borderRadius: rnRadiusFor.card,
      paddingVertical: rnSpacing['3xl'],
    },
    uploadText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    fileRow: {
      ...cardSurfaceRaised(tk, 'subtle'),
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
    },
    fileMain: { flex: 1, gap: rnSpacing['2xs'] },
    fileName: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    fileMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    iconBtn: { padding: rnSpacing['xs-loose'] },
    orderBtns: { flexDirection: 'row', gap: rnSpacing['2xs'] },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    chip: {
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.chip,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    chipActive: { backgroundColor: tk.surface.muted, borderColor: tk.stroke.default },
    chipText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    chipTextActive: { color: tk.brandAccent.deep, fontWeight: FONT_WEIGHTS.semibold },
    field: { gap: rnSpacing['xs-loose'] },
    fieldLabel: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    hintBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderStyle: 'dashed',
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.popover,
      padding: rnSpacing.md,
    },
    hintText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    posGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    posCell: {
      width: '31%',
      alignItems: 'center',
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    posCellActive: { backgroundColor: tk.surface.muted, borderColor: tk.stroke.default },
    posText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    posTextActive: { color: tk.brandAccent.deep, fontWeight: FONT_WEIGHTS.semibold },
    previewBox: {
      ...cardSurfaceRaised(tk, 'subtle'),
      height: 160,
      padding: rnSpacing.md,
    },
    previewInner: { flex: 1 },
    submitRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    submitBtn: {},
    submitBtnDisabled: { opacity: 0.5 },
    submitText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    rowHint: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    progressTrack: {
      height: 8,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brandAccent.deep,
    },
    noticeBox: {
      flexDirection: 'row',
      gap: rnSpacing['sm-loose'],
      backgroundColor: tk.warning.light,
      borderRadius: rnRadiusFor.popover,
      padding: rnSpacing.md,
    },
    noticeMain: { flex: 1, gap: rnSpacing.xs },
    noticeTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.warning.amberText,
    },
    noticeText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.warning.amberText,
    },
    resultBox: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    resultHint: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    downloadRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    downloadText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
