// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]: news-topics-rn-styles-20261221

import { StyleSheet, type TextStyle, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnSpacingFor, rnType, rnCssLight } from '@ihui/design-tokens'
import { buttonForeground, cardSurface } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createNewsTopicsStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    content: {
      gap: rnSpacingFor.cardGap,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing['3xl'],
    },
    hero: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    title: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    desc: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    searchBox: {
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    filterLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
      marginRight: rnSpacing.xs,
    },
    metaLine: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    groupHead: {
      gap: rnSpacing['2xs'],
    },
    groupTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    groupDesc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    count: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    momentumUp: {
      color: tk.success.deepText,
    },
    momentumDown: {
      color: tk.danger.deepText,
    },
    latestBox: {
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    latestTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    latestMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    actionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: buttonForeground(tk, 'tertiary'),
    },
    secondaryActionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: buttonForeground(tk, 'secondary'),
    },
    overlay: {
      flex: 1,
      backgroundColor: rnCssLight.black45,
      justifyContent: 'flex-end',
    },
    sheet: {
      // 运行时由 useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.nearFull) 叠加数值上限
      maxHeight: undefined,
      width: '100%',
      ...cardSurface(tk),
      borderBottomLeftRadius: 0,
      borderBottomRightRadius: 0,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    sheetContent: {
      gap: rnSpacing.sm,
      paddingBottom: rnSpacing.xl,
    },
    sectionTitle: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    eventCard: {
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    eventTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    eventMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
