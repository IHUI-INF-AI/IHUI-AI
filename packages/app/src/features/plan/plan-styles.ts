// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnHue,
  rnRadius,
  rnSpacing,
  rnTokens,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurfaceRaised } from '@ihui/ui-native'

/**
 * Plan 域语义色板基档(与 web 端 plan 组件 slate/blue/emerald/amber/rose 同源,
 * 固定语义色不随主题换档 —— 与 status-styles.ts 的 STATUS_PALETTE 同一模式;
 * 色值唯一真相源 = packages/design-tokens/src/hue-tints.js 的 rnHue 表,2026-10-31 收编不再手抄;
 * 相近色统一:草稿/待处理/低优先级/未变 共用 SLATE,进行中/中优先级 共用 BLUE,以此类推)。
 */
const SLATE = { bg: rnHue.slate.tintStrong, fg: rnHue.slate.fg, dot: rnHue.slate.dot }
const BLUE = { bg: rnHue.blue.tintStrong, fg: rnHue.blue.fgStrong, dot: rnHue.blue.dot }
const EMERALD = { bg: rnHue.emerald.tint, fg: rnHue.emerald.fg, dot: rnHue.emerald.dot }
const AMBER = { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg, dot: rnTokens.warning.amberText }
const ROSE = { bg: rnHue.rose.tintStrong, fg: rnHue.rose.fg, dot: rnHue.rose.dot }

/** 计划状态 / 步骤状态 / 优先级 / diff 类型 → 语义色(键名与 @ihui/shared/plan 枚举一致)。 */
export const PLAN_PALETTE = {
  draft: SLATE,
  active: BLUE,
  completed: EMERALD,
  archived: AMBER,
  pending: SLATE,
  in_progress: BLUE,
  blocked: ROSE,
  skipped: AMBER,
  low: SLATE,
  medium: BLUE,
  high: AMBER,
  critical: ROSE,
  added: EMERALD,
  removed: ROSE,
  modified: AMBER,
  unchanged: SLATE,
} as const

export function createPlanStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      flexShrink: 1,
    },
    headerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.control,
    },
    headerBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.md },
    hero: { gap: rnSpacing.xs },
    heroTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroSubtitle: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    filterRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    filterChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
    },
    filterChipActive: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    filterChipText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    filterChipActiveText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      flexShrink: 1,
    },
    cardSub: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    badge: {
      ...badgeBox,
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    goalText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    progressRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    progressTrack: {
      flex: 1,
      height: 8,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    progressFill: { height: '100%', borderRadius: rnRadius.md, backgroundColor: EMERALD.dot },
    progressPct: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    statRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
    },
    statItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    statDot: { width: 8, height: 8, borderRadius: rnRadius.md },
    statLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    statValue: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    statTotal: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    tagRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
    },
    tagChip: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.chip,
      paddingHorizontal: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['2xs'],
    },
    tagText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      paddingTop: rnSpacing.sm,
    },
    footDate: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    linkBtnText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brandAccent.deep,
    },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.md },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    fieldLabel: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    fieldContent: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    /* 空态 2026-12-15 迁 EmptyState(计划列表与详情两屏);emptyTitle/emptyDesc 仍服务卡片内一行小提示 */
    emptyTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    emptyDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    primaryBtn: {
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.xl,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    primaryBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    secondaryBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.xl,
      borderRadius: rnRadiusFor.control,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      backgroundColor: tk.surface.card,
    },
    secondaryBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    btnDisabled: { opacity: 0.5 },
    formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.sm },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    inputMultiline: { minHeight: 64, textAlignVertical: 'top' },
    formErr: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.error.onBg,
      backgroundColor: tk.error.bg,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.popover,
    },
    stepCard: {
      ...cardSurfaceRaised(tk, 'subtle'),
      gap: rnSpacing.sm,
      padding: rnSpacing['sm-loose'],
    },
    stepHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    stepIndex: {
      minWidth: 22,
      height: 20,
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.xs,
    },
    stepIndexText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    stepTitle: {
      flex: 1,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    stepDesc: {
      fontSize: rnType.label.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    stepBadges: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
    },
    stepFoot: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    iconBtn: {
      width: 28,
      height: 28,
      borderRadius: rnRadiusFor.control,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconBtnDisabled: { opacity: 0.3 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
    chip: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    chipActive: { backgroundColor: tk.selection.DEFAULT, borderColor: tk.selection.DEFAULT },
    chipText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    chipTextActive: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.selection.foreground,
    },
    noticeBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      backgroundColor: AMBER.bg,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.popover,
    },
    noticeText: {
      flex: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: AMBER.fg,
    },
    diffSummaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['xs-loose'] },
    diffChangeRow: {
      borderLeftWidth: 3,
      borderLeftColor: tk.stroke.strong,
      paddingLeft: rnSpacing['sm-loose'],
      gap: rnSpacing['2xs'],
      paddingVertical: rnSpacing['xs-loose'],
    },
    diffChangeTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    diffChangeDetail: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    diffChangeKind: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    confirmBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      backgroundColor: ROSE.bg,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.popover,
    },
    confirmText: {
      flex: 1,
      fontSize: rnType.label.size,
      color: ROSE.fg,
      lineHeight: rnType.bodySm.lineHeight,
    },
    confirmActions: { flexDirection: 'row', gap: rnSpacing['xs-loose'] },
    skeletonTitle: {
      height: 20,
      width: 160,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    skeletonRow: { height: 96, borderRadius: rnRadiusFor.card, backgroundColor: tk.surface.muted },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
