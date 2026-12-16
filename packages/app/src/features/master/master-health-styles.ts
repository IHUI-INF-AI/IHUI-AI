// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 「全员体检」共享屏的样式表（2026-12-16）。
 */
import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnControlHeight, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, buttonAppearance, cardSurfaceRaised } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { MasterHealthVerdict } from './master-health-meta'

export function createHealthStyles(tk: AppThemeTokens) {
  const badgeTone: Record<MasterHealthVerdict, { bg: string; fg: string }> = {
    critical: { bg: tk.danger.light, fg: tk.danger.deepText },
    watch: { bg: tk.warning.amberLight, fg: tk.warning.amberText },
    healthy: { bg: tk.success.light, fg: tk.success.deepText },
    idle: { bg: tk.surface.muted, fg: tk.text.secondary },
  }
  return {
    badgeTone,
    styles: StyleSheet.create({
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
      summary: {
        paddingTop: rnSpacing.xs,
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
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
      cardTitle: {
        flex: 1,
        fontSize: rnType.bodySm.size,
        lineHeight: rnType.bodySm.lineHeight,
        fontWeight: FONT_WEIGHTS.semibold,
        color: tk.text.primary,
      },
      verdictBadge: {
        ...badgeBox,
        paddingHorizontal: rnSpacing.xs,
      },
      verdictText: {
        ...badgeTextStyle,
        fontWeight: FONT_WEIGHTS.medium,
      },
      reason: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.primary,
      },
      meta: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.text.secondary },
      errorText: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.danger.deepText },
      retryButton: {
        ...buttonAppearance(tk, 'outline', 'mini'),
        alignSelf: 'flex-start',
        paddingHorizontal: rnSpacing.sm,
      },
      retryText: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.text.secondary },
    }),
  }
}