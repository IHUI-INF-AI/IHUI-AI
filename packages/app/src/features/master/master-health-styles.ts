// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 「全员体检」共享屏的样式表（2026-12-16）。
 */
import { StyleSheet } from 'react-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, cardSurfaceRaised } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'
import type { MasterHealthVerdict } from './master-health-meta'

export function healthBadgeTone(
  tk: AppThemeTokens,
): Record<MasterHealthVerdict, { bg: string; fg: string }> {
  return {
    critical: { bg: tk.danger.light, fg: tk.danger.deepText },
    watch: { bg: tk.warning.amberLight, fg: tk.warning.amberText },
    healthy: { bg: tk.success.light, fg: tk.success.deepText },
    idle: { bg: tk.surface.muted, fg: tk.text.secondary },
  }
}

export function createHealthStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: { flex: 1 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    refresh: {
      // 2026-12-17 顶栏图标统一 24dp(ICON_SIZES 2xl):按钮盒同步由 mini(24) 抬到 regular(36),
      // 24 图标在 36 盒里四周留 6dp,放在 56 高的页头里不贴边、命中区也达标。
      width: rnControlHeight.regular,
      height: rnControlHeight.regular,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
    },
    list: { flex: 1 },
    listContent: {
      // 水平留白由 PageFrame 骨架 gut=pagePadX 统一给(见 master-artifacts-styles 注释)。
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    },
    summary: {
      paddingTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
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
    meta: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    errorText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.danger.deepText,
    },
    retryText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
  })
}
