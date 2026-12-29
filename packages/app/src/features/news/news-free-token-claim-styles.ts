// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType, rnCssLight } from '@ihui/design-tokens'
import { cardSurface } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createNewsFreeTokenClaimStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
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
    headerRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    headerText: {
      flex: 1,
      minWidth: 0,
      gap: rnSpacing['2xs'],
    },
    provider: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    title: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    capabilityBox: {
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
    },
    capabilityText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brandAccent.deep,
    },
    progressWrap: {
      gap: rnSpacing.xs,
    },
    progressRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.xs,
    },
    progressLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    progressStep: {
      flex: 1,
      minWidth: 0,
      textAlign: 'right',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    progressTrack: {
      height: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.inputBg,
      overflow: 'hidden',
    },
    progressFill: {
      height: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.brandAccent.deep,
    },
    statusBox: {
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      gap: rnSpacing.xs,
    },
    statusDanger: {
      backgroundColor: tk.danger.light,
    },
    statusWarn: {
      backgroundColor: tk.warning.light,
    },
    statusSuccess: {
      backgroundColor: tk.success.light,
    },
    statusNeutral: {
      backgroundColor: tk.surface.inputBg,
    },
    statusTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    statusTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statusDesc: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    statusDangerText: {
      color: tk.danger.deepText,
    },
    statusWarnText: {
      color: tk.warning.amberText,
    },
    statusSuccessText: {
      color: tk.success.deepText,
    },
    actionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    logBox: {
      maxHeight: 148,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
      gap: rnSpacing['2xs'],
    },
    logLine: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    logLineDanger: {
      color: tk.danger.deepText,
    },
    footer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.xs,
      paddingTop: rnSpacing.xs,
    },
    footerNote: {
      flexShrink: 1,
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.medium,
    },
    footerActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    linkText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
  })
}

export type NewsFreeTokenClaimStyles = ReturnType<typeof createNewsFreeTokenClaimStyles>
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
