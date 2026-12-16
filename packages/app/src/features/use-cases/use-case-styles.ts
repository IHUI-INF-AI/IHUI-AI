// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType, rnSpacingFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurface } from '@ihui/ui-native'

/** AI 用例共享屏样式（对齐 web `/use-cases` 与各用例子页；颜色全走既有 token）。 */
export function createUseCaseStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.md },
    intro: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.size * 1.6,
    },
    listCard: {
      ...cardSurface(tk),
      overflow: 'hidden',
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
    },
    listIcon: {
      width: rnSpacing['3xl'],
      height: rnSpacing['3xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listBody: { flex: 1, gap: rnSpacing['2xs'] },
    listTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    listBadge: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.medium },

    hero: { alignItems: 'center', gap: rnSpacing.sm, paddingVertical: rnSpacing.md },
    badge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      backgroundColor: tk.surface.muted,
    },
    badgeText: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight, color: tk.text.secondary },
    h1: {
      fontSize: rnType.headline.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      textAlign: 'center',
      lineHeight: rnType.headline.lineHeight,
    },
    subtitle: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      textAlign: 'center',
      lineHeight: rnType.label.size * 1.6,
    },
    metricRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.md,
      justifyContent: 'center',
      paddingTop: rnSpacing.xs,
    },
    metricItem: { alignItems: 'center', minWidth: rnSpacing['4xl'] },
    metricValue: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
    metricLabel: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      marginTop: rnSpacing['2xs'],
    },

    section: {
      // 区域容器不铺底(L1 契约):这一块装的是若干 pointCard,组内卡片自带 card 底;
      // 外框再刷一层 card 会变成「卡里套卡」,暗档下同色叠同色、亮档下白压白,只剩圆角在说话。
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    bulletRow: { flexDirection: 'row', gap: rnSpacing['2xs'] },
    bulletDot: {
      fontSize: rnType.label.size,
      color: tk.brandAccent.deep,
      lineHeight: rnType.label.size * 1.7,
    },
    bulletText: {
      flex: 1,
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.size * 1.7,
    },

    pointCard: { gap: rnSpacing['2xs'], paddingVertical: rnSpacing['2xs'] },
    pointTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    pointText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.label.size * 1.7,
    },

    stepRow: { flexDirection: 'row', gap: rnSpacing.sm, paddingVertical: rnSpacing['2xs'] },
    stepIndex: {
      width: rnSpacing.lg,
      height: rnSpacing.lg,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      textAlign: 'center',
      lineHeight: rnSpacing.lg,
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.secondary,
      overflow: 'hidden',
    },
    stepBody: { flex: 1, gap: rnSpacing['2xs'] },

    benefitWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    benefitCard: { width: '47%', gap: rnSpacing['2xs'], paddingVertical: rnSpacing['2xs'] },
    benefitIcon: {
      width: rnSpacing['2xl'],
      height: rnSpacing['2xl'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    benefitTitle: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginTop: rnSpacing['2xs'],
    },
    benefitText: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
      lineHeight: rnType.caption.size * 1.6,
    },

    backLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      alignSelf: 'flex-start',
      paddingVertical: rnSpacing.xs,
    },
    backText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brandAccent.deep,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
