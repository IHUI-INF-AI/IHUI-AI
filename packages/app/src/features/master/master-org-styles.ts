// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「组织视图与单只履历」共享屏的样式表（2026-12-16）。
 */
import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnControlHeight, rnSpacing, rnType, rnRadiusFor, rnSpacingFor } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, buttonAppearance, cardSurfaceRaised } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { RunTone } from './master-org-meta'

export function createOrgStyles(tk: AppThemeTokens) {
  const tone: Record<RunTone, { bg: string; fg: string }> = {
    ok: { bg: tk.success.light, fg: tk.success.deepText },
    bad: { bg: tk.danger.light, fg: tk.danger.deepText },
    warn: { bg: tk.warning.amberLight, fg: tk.warning.amberText },
    muted: { bg: tk.surface.muted, fg: tk.text.secondary },
  }
  return {
    tone,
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
      hero: {
        ...cardSurfaceRaised(tk),
        padding: rnSpacing['sm-loose'],
        gap: rnSpacing.xs,
      },
      heroTitle: {
        fontSize: rnType.bodySm.size,
        lineHeight: rnType.bodySm.lineHeight,
        fontWeight: FONT_WEIGHTS.semibold,
        color: tk.text.primary,
      },
      heroText: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
      sourceCard: {
        ...cardSurfaceRaised(tk),
        padding: rnSpacing['sm-loose'],
        gap: rnSpacing.xs,
      },
      sourceTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
      sourceTitle: {
        fontSize: rnType.bodySm.size,
        lineHeight: rnType.bodySm.lineHeight,
        fontWeight: FONT_WEIGHTS.semibold,
        color: tk.text.primary,
      },
      countBadge: {
        ...badgeBox,
        paddingHorizontal: rnSpacing.xs,
        backgroundColor: tk.surface.muted,
      },
      countText: { ...badgeTextStyle, color: tk.text.secondary },
      sourceHint: {
        fontSize: rnType.badge.size,
        lineHeight: rnType.badge.lineHeight,
        color: tk.text.secondary,
      },
      roleTitle: {
        marginTop: rnSpacing.xs,
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        fontWeight: FONT_WEIGHTS.medium,
        color: tk.text.secondary,
      },
      row: {
        paddingLeft: rnSpacing.sm,
        paddingVertical: rnSpacing.xs,
        borderLeftWidth: 1,
        borderLeftColor: tk.stroke.default,
        gap: rnSpacing['2xs'],
      },
      rowTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
      rowTitle: {
        flex: 1,
        fontSize: rnType.bodySm.size,
        lineHeight: rnType.bodySm.lineHeight,
        fontWeight: FONT_WEIGHTS.medium,
        color: tk.text.primary,
      },
      rowStatus: {
        fontSize: rnType.badge.size,
        lineHeight: rnType.badge.lineHeight,
        color: tk.text.secondary,
      },
      rowDesc: {
        fontSize: rnType.badge.size,
        lineHeight: rnType.badge.lineHeight,
        color: tk.text.secondary,
      },
      rowMeta: {
        fontSize: rnType.badge.size,
        lineHeight: rnType.badge.lineHeight,
        color: tk.text.secondary,
      },
      rowChevron: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.text.secondary },
      briefHeader: {
        ...cardSurfaceRaised(tk),
        padding: rnSpacing['sm-loose'],
        gap: rnSpacing.xs,
      },
      briefName: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
      runCard: {
        ...cardSurfaceRaised(tk),
        padding: rnSpacing['sm-loose'],
        gap: rnSpacing.xs,
      },
      runTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
      runBadge: {
        ...badgeBox,
        paddingHorizontal: rnSpacing.xs,
      },
      runBadgeText: {
        ...badgeTextStyle,
        fontWeight: FONT_WEIGHTS.medium,
      },
      runTime: {
        marginLeft: 'auto',
        fontSize: rnType.badge.size,
        lineHeight: rnType.badge.lineHeight,
        color: tk.text.secondary,
      },
      runGoal: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.primary,
      },
      runError: {
        fontSize: rnType.badge.size,
        lineHeight: rnType.badge.lineHeight,
        color: tk.danger.deepText,
      },
      note: {
        fontSize: rnType.caption.size,
        lineHeight: rnType.caption.lineHeight,
        color: tk.text.secondary,
      },
      retryButton: {
        ...buttonAppearance(tk, 'outline', 'mini'),
        alignSelf: 'flex-start',
        paddingHorizontal: rnSpacing.sm,
      },
      retryText: { fontSize: rnType.badge.size, lineHeight: rnType.badge.lineHeight, color: tk.text.secondary },
    }),
  }
}