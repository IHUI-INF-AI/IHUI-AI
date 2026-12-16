// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { cardSurface } from '@ihui/ui-native'

/**
 * 「开发者空间」共享屏样式表。
 *
 * 数值 = 历史项目 rpx/2(与 RN 端 `rpx()` 换算同基准,逐元素对齐
 * `apps/mobile-rn/src/screens/DeveloperScreen.tsx` 收敛前的那一版,搬文件不改观感);
 * 圆角一律走角色档 rnRadiusFor(§4 守门 77 / 角色档一致性),
 * 主按钮取 brand.cta + brand.ctaForeground 成对(§4 品牌 CTA 同源),
 * 全表不出现描边取墨档的写法(守门 83 R8)。
 */
export function createDeveloperStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    scroll: { flex: 1, backgroundColor: tk.surface.bg },
    scrollContent: { padding: rnSpacing['sm-loose'], paddingBottom: rnSpacingFor.pageBottom },
    headerCard: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      alignItems: 'center',
      marginBottom: rnSpacing['sm-loose'],
    },
    avatar: { width: 64, height: 64, borderRadius: rnRadiusFor.hero },
    userName: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    ctaBtn: {
      paddingHorizontal: rnSpacing.xl,
      paddingVertical: 5,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    ctaBtnText: { fontSize: rnType.body.size, lineHeight: rnType.body.lineHeight, fontWeight: FONT_WEIGHTS.semibold, color: tk.brand.ctaForeground },
    statusText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    },
    infoCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
      marginBottom: rnSpacing['sm-loose'],
    },
    infoTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing['xs-loose'],
    },
    infoRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: rnSpacing.xs },
    infoLabel: { width: 76, fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, color: tk.text.secondary },
    infoValue: { flex: 1, fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, color: tk.text.primary },
    infoAction: {
      fontSize: rnType.label.size,
      color: tk.brand.DEFAULT,
      paddingHorizontal: rnSpacing.xs,
    },
    dangerText: { color: tk.danger.deepText },
    entryRow: {
      flexDirection: 'row',
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.panel,
      paddingVertical: rnSpacing.md,
      marginBottom: rnSpacing['sm-loose'],
    },
    entryItem: { flex: 1, alignItems: 'center', gap: rnSpacing.xs },
    iconWell: {
      width: 48,
      height: 48,
      borderRadius: rnRadiusFor.hero,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    entryIcon: { width: 28, height: 28 },
    entryText: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight, color: tk.text.primary },
    faqSection: { gap: rnSpacing.sm },
    faqHeading: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.xs,
    },
    problemCard: {
      ...cardSurface(tk),
      padding: rnSpacing.md,
    },
    problemTitle: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.xs,
    },
    problemDesc: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      marginBottom: rnSpacing.sm,
    },
    problemBtn: {
      alignSelf: 'flex-start',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    problemBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.ctaForeground,
    },
    contactCard: {
      backgroundColor: tk.surface.card,
      borderRadius: rnRadiusFor.control,
      padding: rnSpacing.md,
      alignItems: 'center',
    },
    contactTitle: { fontSize: rnType.strong.size, lineHeight: rnType.strong.lineHeight, fontWeight: FONT_WEIGHTS.semibold, color: tk.text.primary },
    contactDesc: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, color: tk.text.secondary, marginTop: 3 },
    footerBtn: {
      marginTop: rnSpacing['sm-loose'],
      alignItems: 'center',
      paddingVertical: 15,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    footerBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
