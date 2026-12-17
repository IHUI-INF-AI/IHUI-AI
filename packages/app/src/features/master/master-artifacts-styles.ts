// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 产物屏的样式表（2026-12-10 O76 第二十五刀），从屏内原样抽出。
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
import { badgeBox, cardSurfaceRaised } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createArtifactStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: { flex: 1 },
    list: { flex: 1 },
    listContent: {
      // 水平留白由 PageFrame 骨架 gut=pagePadX 统一给:本屏正文在 <View style={styles.body}>
      // 里(非骨架直接滚动体),骨架兜底分支已给整块 16dp,这里再写 12dp 会叠成 28dp。
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    },
    summary: {
      paddingTop: rnSpacing.xs,
      paddingBottom: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    openError: {
      fontSize: rnType.badge.size,
      color: tk.danger.deepText,
    },
    card: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    kindBadge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.muted,
    },
    kindText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    status: { marginLeft: 'auto', fontSize: rnType.badge.size },
    name: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    meta: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing['2xs'],
    },
    version: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    openBtn: { marginLeft: 'auto', gap: rnSpacing['2xs'] },
    openText: {
      fontSize: rnType.badge.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brandAccent.deep,
    },
  })
}
