// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnHue,
  rnRadius,
  rnTokens,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurfaceRaised } from '@ihui/ui-native'

/**
 * edu-ai 域固定语义色板(与 web 端 tailwind sky/violet/rose/amber/emerald/indigo/fuchsia/blue/purple
 * 同源,固定语义色不随主题换档;先例见 status-styles.ts STATUS_PALETTE 同口径注释)。
 * 色值唯一真相源 = packages/design-tokens/src/hue-tints.js 的 rnHue 表(2026-10-31 收编,不再手抄)。
 * 注:`slate` 键的值实为 zinc 族(zinc-600 前景 + zinc-500 通道底),键名因被调用点按名取用而保留。
 * 结构色(容器/文字/边框/输入底/CTA)一律走 tk.* token,零硬编码。
 */
export const EDU_AI_PALETTE = {
  sky: { bg: rnHue.sky.tint, fg: rnHue.sky.fg },
  violet: { bg: rnHue.violet.tint, fg: rnHue.violet.fg },
  rose: { bg: rnHue.rose.tintStrong, fg: rnHue.rose.fg },
  amber: { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg },
  emerald: { bg: rnHue.emerald.tint, fg: rnHue.emerald.fg },
  indigo: { bg: rnHue.indigo.tint, fg: rnHue.indigo.fg },
  fuchsia: { bg: rnHue.fuchsia.tint, fg: rnHue.fuchsia.fg },
  blue: { bg: rnHue.blue.tint, fg: rnHue.blue.fg },
  purple: { bg: rnHue.purple.tint, fg: rnHue.purple.fg },
  slate: { bg: rnHue.zinc.tintStrong, fg: rnHue.zinc.fg },
  star: { bg: rnHue.amber.tintStrong, fg: rnTokens.warning.amberText },
} as const

export type EduAiTone = keyof typeof EDU_AI_PALETTE

export function createEduAiStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing.xs,
      gap: rnSpacing.md,
    },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    // 切换条外观交给唯一分段页签,这里只留外边距
    tabSwitch: {
      marginHorizontal: rnSpacing.md,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.xs,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.md },
    hero: { gap: rnSpacing.xs },
    heroTitle: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroSubtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      backgroundColor: tk.surface.inputBg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    searchInput: {
      flex: 1,
      paddingVertical: 9,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardSub: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    cardBody: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    row: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    rowSub: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    badgeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
    },
    badge: {
      ...badgeBox,
      alignSelf: 'flex-start',
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    stars: { fontSize: rnType.label.size, lineHeight: rnType.label.lineHeight, letterSpacing: 1 },
    pager: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    pagerText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    pagerBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
    },
    pagerBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    pagerBtnDisabled: { opacity: 0.4 },
    /* 空态 2026-12-15 迁 EmptyState(虚线框 + 一行字 → 图标砖 + 标题,全站同一套空态语言) */
    errorBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      backgroundColor: tk.error.bg,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
    },
    errorText: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.error.onBg,
    },
    skeletonTitle: {
      height: 20,
      width: 160,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    skeletonRow: { height: 72, borderRadius: rnRadiusFor.card, backgroundColor: tk.surface.muted },
    detailHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.md },
    detailTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      flex: 1,
    },
    detailSub: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    section: { gap: rnSpacing['xs-loose'] },
    sectionTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sectionItem: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing['xs-loose'] },
    sectionItemText: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    marker: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    fieldBox: {
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    fieldLabel: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    fieldValue: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    linkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing['xs-loose'] },
    linkText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brandAccent.deep,
    },
    textarea: {
      minHeight: 96,
      textAlignVertical: 'top',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    counter: {
      alignSelf: 'flex-end',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    input: {
      flex: 1,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: 9,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    ctaBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    ctaBtnDisabled: { opacity: 0.5 },
    ctaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    outlineBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
    },
    outlineBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    stepRow: { flexDirection: 'row', gap: rnSpacing['sm-loose'] },
    stepNodeWrap: { width: 34, alignItems: 'center' },
    stepNode: {
      width: 34,
      height: 34,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepMain: { flex: 1, gap: rnSpacing.xs, paddingBottom: rnSpacing['md-loose'] },
    stepHead: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
    },
    stepLabel: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    stepError: {
      fontSize: rnType.label.size,
      color: EDU_AI_PALETTE.rose.fg,
      lineHeight: rnType.bodySm.lineHeight,
    },
    resultBox: {
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing['xs-loose'],
    },
    resultText: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    historyRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
    },
    historyRowActive: { backgroundColor: tk.surface.muted },
    historyMain: { flex: 1, gap: rnSpacing['2xs'] },
    historyPrompt: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
