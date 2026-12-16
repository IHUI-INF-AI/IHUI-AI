// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'

import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurface } from '@ihui/ui-native'

/** 营销四页共享样式（对齐 web `/products` `/services` `/sponsor` `/resources/affiliates`）。 */
export function createMarketingStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: {
      padding: rnSpacing.md,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.md,
    },

    hero: { alignItems: 'center', gap: rnSpacing.sm, paddingVertical: rnSpacing.sm },
    badge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.muted,
    },
    badgeText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    h1: {
      fontSize: rnType.headline.size,
      lineHeight: rnType.headline.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
    },
    subtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.size * 1.6,
      color: tk.text.secondary,
      textAlign: 'center',
    },

    section: { gap: rnSpacing.sm },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionHint: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },

    card: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.xs,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    iconBox: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardPrice: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    cardUnit: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },
    cardDesc: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.size * 1.6,
      color: tk.text.secondary,
    },
    popularTag: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    popularText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },

    featureRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
    },
    featureText: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.size * 1.6,
      color: tk.text.secondary,
    },

    cta: {
      minHeight: rnSpacing['4xl'],
      borderRadius: rnRadiusFor.control,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.brand.cta,
    },
    ctaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
      textAlign: 'center',
    },
    ctaGhost: {
      minHeight: rnSpacing['4xl'],
      borderRadius: rnRadiusFor.control,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.surface.card,
    },
    ctaGhostText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
      textAlign: 'center',
    },

    note: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.size * 1.7,
      color: tk.text.medium,
    },

    statRow: { flexDirection: 'row', gap: rnSpacing.sm },
    statCard: {
      ...cardSurface(tk),
      flex: 1,
      paddingVertical: rnSpacing.md,
      alignItems: 'center',
      gap: rnSpacing['2xs'],
    },
    statValue: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statLabel: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium, textAlign: 'center' },

    faqCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing['2xs'],
    },
    faqQ: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    faqA: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.size * 1.7,
      color: tk.text.secondary,
    },
  })
}

export type MarketingStyles = ReturnType<typeof createMarketingStyles>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
