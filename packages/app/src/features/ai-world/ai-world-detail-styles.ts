// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { cardSurfaceRaised } from '@ihui/ui-native'

export function createAiWorldDetailStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    coverStage: {
      width: '100%',
      height: 192,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
      alignItems: 'center',
      justifyContent: 'center',
    },
    coverLogo: {
      width: 128,
      height: 128,
      backgroundColor: 'transparent',
    },
    coverFallback: {
      width: '100%',
      height: 192,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      lineHeight: rnType.heading.lineHeight,
    },
    favBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: 5,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      backgroundColor: tk.surface.muted,
    },
    favBtnActive: {
      borderColor: tk.brand.cta,
      backgroundColor: tk.brand.cta,
    },
    favBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    // 配对前景键必须与底键同前缀(favBtnActive × favBtnActiveText),门 83 R3 才认得到兄弟对
    favBtnActiveText: { color: tk.brand.ctaForeground },
    favBtnTextPending: { opacity: 0.6 },
    favErrorText: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, color: tk.danger.deepText },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.md },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    metaText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    summary: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.secondary,
    },
    infoGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: 'transparent',
    },
    infoCell: {
      width: '47%',
      gap: rnSpacing['2xs'],
    },
    infoLabel: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    infoValue: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    topicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    topicChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    topicText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    sectionTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    content: {
      fontSize: rnType.body.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.text.medium,
    },
    contentEmpty: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, color: tk.text.medium },
    updatedText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
