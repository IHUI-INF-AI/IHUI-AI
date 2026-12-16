// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「待你确认」共享屏的样式表（2026-12-10 O76 第二十六刀），从屏内原样抽出。
 */
import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnControlHeight, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { cardSurfaceRaised, buttonAppearance } from '@ihui/ui-native'

export function createApprovalStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    headerAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      minHeight: rnControlHeight.mini,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    headerActionText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    list: { flex: 1 },
    listContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.xl,
      gap: rnSpacing.sm,
    },
    card: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    cardTitle: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    meta: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    error: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.danger.deepText },
    confirmBox: {
      marginTop: rnSpacing.xs,
      paddingTop: rnSpacing.sm,
      borderTopWidth: 1,
      borderTopColor: tk.stroke.default,
      gap: rnSpacing.xs,
    },
    confirmHint: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    input: {
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing.sm,
      height: rnControlHeight.mini,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    inputFocused: { borderColor: tk.brand.cta },
    mismatch: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.warning.amberText },
    confirmFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    cardFoot: { flexDirection: 'row', justifyContent: 'flex-end' },
    ghostButton: {
      ...buttonAppearance(tk, 'outline', 'mini'),
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.sm,
    },
    ghostText: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.text.secondary },
    dangerButton: {
      // 外观收编 R26:危险操作取唯一档案的 danger 变体(mini 档与相邻 ghostButton 同高)。
      ...buttonAppearance(tk, 'danger', 'mini'),
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.md,
    },
    dangerText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.surface.onBrand,
    },
    disabled: { opacity: 0.45 },
  })
}
