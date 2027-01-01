// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「组织视图与单只履历」共享屏的样式表（2026-12-16）。
 */
import { StyleSheet } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, cardSurface } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { RunTone } from './master-org-meta'

export function orgRunTone(tk: AppThemeTokens): Record<RunTone, { bg: string; fg: string }> {
  return {
    ok: { bg: tk.success.light, fg: tk.success.deepText },
    bad: { bg: tk.danger.light, fg: tk.danger.deepText },
    warn: { bg: tk.warning.amberLight, fg: tk.warning.amberText },
    muted: { bg: tk.surface.muted, fg: tk.text.secondary },
  }
}

export function createOrgStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: { flex: 1 },
    list: { flex: 1 },
    listContent: {
      // 水平留白由 PageFrame 骨架 gut=pagePadX 统一给(见 master-artifacts-styles 注释)。
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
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
      ...cardSurface(tk),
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
    rowChevron: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    briefHeader: {
      ...cardSurface(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    briefActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    briefName: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    runCard: {
      ...cardSurface(tk),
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
    runIssueDetail: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.danger.deepText,
    },
    note: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    retryText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
  })
}
