// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 「AI 总管」操作记录抽屉样式（2026-12-20）。颜色全取自主题 token，间距走 rnSpacing。
 */
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterOperationLogStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      flex: 1,
    },
    body: {
      flex: 1,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    filters: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    listContent: {
      paddingBottom: rnSpacing.lg,
      gap: rnSpacing.xs,
    },
    row: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.card,
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    rowHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    title: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    time: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    summary: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    footer: {
      alignItems: 'center',
      paddingTop: rnSpacing.xs,
    },
  })
}
