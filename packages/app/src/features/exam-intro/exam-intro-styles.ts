// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { cardSurfaceRaised } from '@ihui/ui-native'

/** 「试卷介绍」共享屏样式表(web + 小程序;RN 无此屏)。数值/圆角/CTA 均走 design-tokens 角色档。 */
export function createExamIntroStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    scroll: { flex: 1, backgroundColor: tk.surface.bg },
    scrollContent: { padding: rnSpacing['sm-loose'], paddingBottom: rnSpacingFor.pageBottom },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginBottom: rnSpacing.sm,
    },
    backBtn: { paddingVertical: rnSpacing.xs, paddingRight: rnSpacing.xs },
    headerTitle: { flex: 1, fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, color: tk.text.secondary },
    card: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacing['sm-loose'],
    },
    paperTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.xs,
    },
    description: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.size * 1.6,
      marginBottom: rnSpacing.sm,
    },
    statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    statCell: {
      width: '48%',
      borderRadius: rnRadiusFor.control,
      paddingVertical: rnSpacing.sm,
      alignItems: 'center',
    },
    statLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
      marginBottom: rnSpacing.xs,
    },
    statValue: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionCard: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing.md,
      marginBottom: rnSpacing['sm-loose'],
    },
    sectionTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.xs,
    },
    partRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.xs,
    },
    partLabel: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, color: tk.text.secondary },
    partValue: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.medium,
    },
    ruleItem: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.size * 1.6,
      marginBottom: rnSpacing.xs,
    },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: rnSpacing.xs,
    },
    historyLeft: { flex: 1, gap: rnSpacing['2xs'] },
    historyStatus: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.medium,
    },
    historyMeta: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, color: tk.text.secondary },
    historyScore: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    historyScoreFailed: { color: tk.danger.deepText },
    startBtn: {
      alignItems: 'center',
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    startBtnDisabled: { opacity: 0.6 },
    startText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    errorText: {
      fontSize: rnType.bodySm.size,
      color: tk.danger.deepText,
      marginTop: rnSpacing.sm,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
