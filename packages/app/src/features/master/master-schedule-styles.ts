// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 「AI 总管 · 定时任务」共享屏样式（2026-12-16 立）。
 *
 * 颜色/间距/圆角一律取主题 token 与设计令牌，不写裸值；
 * 底色分层沿用 RN 四层契约：页底 PageShell 负责，卡片走 cardSurfaceRaised，
 * 输入框走 surface.inputBg（L3）。
 */
import { StyleSheet } from 'react-native'
import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, cardSurfaceRaised } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createScheduleStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: { flex: 1 },
    refresh: {
      width: rnControlHeight.mini,
      height: rnControlHeight.mini,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    list: { flex: 1 },
    listContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    topSummary: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    primaryButton: {
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: rnSpacing.xs,
    },
    primaryButtonText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    secondaryButton: {
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: rnSpacing.xs,
    },
    secondaryButtonText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    secondaryButtonDangerText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.danger.deepText,
    },
    buttonDisabled: { opacity: 0.5 },
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    filterChip: {
      ...badgeBox,
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.sm,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    filterChipActive: {
      borderColor: tk.stroke.selected,
      backgroundColor: tk.surface.muted,
    },
    filterText: {
      ...badgeTextStyle,
      color: tk.text.secondary,
    },
    filterTextActive: {
      ...badgeTextStyle,
      color: tk.text.primary,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    card: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    kindBadge: {
      ...badgeBox,
      paddingHorizontal: rnSpacing.xs,
      backgroundColor: tk.surface.muted,
    },
    kindBadgeDispatch: { backgroundColor: tk.success.light },
    kindText: {
      ...badgeTextStyle,
      color: tk.text.secondary,
    },
    kindTextDispatch: {
      ...badgeTextStyle,
      color: tk.success.deepText,
      fontWeight: FONT_WEIGHTS.medium,
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    triggerText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    meta: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    targetText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    errorText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.danger.deepText,
    },
    actionRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.xs,
    },
    resultBox: {
      marginTop: rnSpacing.xs,
      padding: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.muted,
    },
    resultText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    noticeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.success.deepText,
    },
    form: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.sm,
    },
    formTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    fieldLabel: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      minHeight: rnControlHeight.mini,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    inputFocused: { borderColor: tk.stroke.focus },
    inputMultiline: { minHeight: rnControlHeight.mini * 2, textAlignVertical: 'top' },
    formHint: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    formActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.xs,
    },
    emptyAction: {
      alignItems: 'center',
      paddingVertical: rnSpacing.xs,
    },
    emptyButton: {
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyButtonText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    iconGap: { marginRight: rnSpacing.xs },
    iconSize: { width: ICON_SIZES.sm, height: ICON_SIZES.sm },
  })
}