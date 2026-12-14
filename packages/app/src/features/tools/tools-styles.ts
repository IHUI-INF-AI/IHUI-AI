// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

/** 工具中心共享屏样式(Wave2 tools 域;颜色全部走既有 token,零硬编码)。 */
export function createToolsStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    /* 宿主自带底色时透出宿主底(Web 承载器白底,2026-12-07 逐像素收尾) */
    bgTransparent: { backgroundColor: 'transparent' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacing['3xl'], gap: rnSpacing.lg },
    /* 宿主已提供四周内衬时不叠第二层(Web 承载器 px-4 py-4,2026-12-07 逐像素收尾) */
    scrollFlush: { padding: 0, paddingBottom: rnSpacing['3xl'], gap: rnSpacing.lg },
    hero: { gap: rnSpacing.xs },
    heroTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroSubtitle: { fontSize: rnType.label.size, color: tk.text.secondary },
    section: { gap: rnSpacing.md },
    sectionHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    sectionTitle: {
      fontSize: rnType.title.size,
      lineHeight: 28,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    emptyBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderStyle: 'dashed',
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.card,
      paddingVertical: rnSpacing['3xl'],
      alignItems: 'center',
    },
    /* 空态正文:对齐 web 原版 text-body(14px/20px,2026-12-07 逐像素收尾) */
    emptyText: { fontSize: rnType.body.size, lineHeight: 20, color: tk.text.medium },
    cardGrid: { gap: rnSpacing['sm-loose'] },
    cardRow: { flexDirection: 'row', gap: rnSpacing['sm-loose'] },
    cardInRow: { flex: 1 },
    cardPlaceholder: { flex: 1 },
    card: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'transparent',
      padding: rnSpacing.md,
    },
    iconChip: {
      width: 40,
      height: 40,
      borderRadius: rnRadiusFor.chip,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    cardMain: { flex: 1, gap: rnSpacing['2xs'] },
    cardTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: { fontSize: rnType.label.size, color: tk.text.secondary },
    errorBox: {
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingVertical: rnSpacing['2xl'],
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'transparent',
    },
    errorText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorSub: { fontSize: rnType.label.size, color: tk.text.secondary },
    refreshBtn: {
      alignSelf: 'center',
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.xl,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    refreshText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    skeletonTitle: {
      height: 20,
      width: 160,
      borderRadius: rnRadius.md,
      backgroundColor: tk.stroke.default,
    },
    skeletonRow: { height: 64, borderRadius: rnRadiusFor.card, backgroundColor: tk.stroke.default },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
