// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 学生中心域共享样式(Wave2 2026-10-26 立)。
 *
 * 色板与 status-styles.ts STATUS_PALETTE 同源档位(web 端 amber/emerald/muted/red 语义色):
 * - pending  amber  → 课程进行中(status=1)/ 资源待审核(status=0)
 * - completed emerald → 课程已完成(status=2)/ 资源已发布(status=1)
 * - muted    中性灰  → 课程已退款(status=3)/ 资源已下架(status=2),对齐 web bg-muted
 * - rejected rose   → 资源已驳回(status=3)
 * 品牌色(进度条/进行中数值/快捷入口图标底)一律走 tk.brand token,不硬编码。
 */
import {
  FONT_WEIGHTS,
  rnDarkTokens,
  rnHue,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurfaceRaised } from '@ihui/ui-native'

/** 状态语义色板(固定语义色,不随主题换档;与 STATUS_PALETTE 同档同源,
 *  色相族底/前景唯一真相源 = packages/design-tokens/src/hue-tints.js 的 rnHue 表,2026-10-31 收编)。 */
export const STUDENT_PALETTE = {
  pending: { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg },
  completed: { bg: rnHue.emerald.tint, fg: rnHue.emerald.fg },
  muted: { bg: rnHue.zinc.tintStrong, fg: rnDarkTokens.text.secondary },
  rejected: { bg: rnHue.rose.tintStrong, fg: rnHue.rose.fg },
} as const

export type StudentTone = keyof typeof STUDENT_PALETTE

export function createStudentStyles(tk: AppThemeTokens) {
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
    },
    headerActions: {
      marginLeft: 'auto',
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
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
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing['sm-loose'],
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
    // —— 统计卡网格(报告页)——
    statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['sm-loose'] },
    statCard: {
      ...cardSurfaceRaised(tk, 'subtle'),
      flexGrow: 1,
      flexBasis: '46%',
      padding: rnSpacing.md,
      gap: rnSpacing['xs-loose'],
    },
    statHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    statLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    statValue: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    statValueCompleted: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: STUDENT_PALETTE.completed.fg,
    },
    statValueBrand: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
    // —— 快捷入口(报告页)——
    quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['sm-loose'] },
    quickItem: {
      ...cardSurfaceRaised(tk, 'subtle'),
      flexGrow: 1,
      flexBasis: '46%',
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      padding: rnSpacing.md,
    },
    quickIconBox: {
      width: 36,
      height: 36,
      borderRadius: rnRadiusFor.popover,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    quickText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      flex: 1,
    },
    // —— 导出按钮行 ——
    exportRow: { flexDirection: 'row', gap: rnSpacing.sm, flexWrap: 'wrap' },
    exportBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
    },
    exportBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    // —— 徽章 ——
    badge: {
      ...badgeBox,
      alignSelf: 'flex-start',
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    // —— 列表行 ——
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing['sm-loose'],
    },
    rowMain: { flex: 1, gap: rnSpacing.xs },
    rowTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rowSub: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    rowBody: {
      fontSize: rnType.bodySm.size,
      color: tk.text.secondary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    rowMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
    },
    metaItem: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    thumb: {
      width: 84,
      height: 48,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
    },
    thumbPlaceholder: {
      width: 84,
      height: 48,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // —— 进度条 ——
    progressTrack: {
      height: 6,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brandAccent.deep,
    },
    // —— 操作按钮 ——
    iconBtn: { padding: rnSpacing['xs-loose'], borderRadius: rnRadiusFor.control },
    dangerText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: STUDENT_PALETTE.rejected.fg,
    },
    ctaBtn: {
      alignSelf: 'stretch',
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: rnSpacing['xs-loose'],
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.brand.cta,
    },
    ctaBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    ghostBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 9,
      paddingHorizontal: rnSpacing.lg,
      borderRadius: rnRadiusFor.control,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
    },
    ghostBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    // —— 分页 ——
    pagerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.md,
    },
    pagerBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.sm,
      paddingHorizontal: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.control,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
    },
    pagerBtnText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    pagerBtnTextDisabled: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.medium,
    },
    pageInfo: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    // —— 空态 / 错误 / 骨架 ——
    /* 空态 2026-12-15 迁 EmptyState(student 四屏统一图标砖 + 标题) */
    errorBox: { alignItems: 'center', gap: rnSpacing.sm, paddingVertical: rnSpacing['2xl'] },
    errorText: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    errorSub: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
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
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    skeletonTitle: {
      height: 20,
      width: 160,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    skeletonRow: { height: 56, borderRadius: rnRadiusFor.card, backgroundColor: tk.surface.muted },
    // —— 表单(线下学习记录)——
    formLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
      marginBottom: rnSpacing.xs,
    },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    inputArea: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      borderRadius: rnRadiusFor.control,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
      minHeight: 64,
      textAlignVertical: 'top',
    },
    formRow: { flexDirection: 'row', gap: rnSpacing['sm-loose'] },
    formErr: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: STUDENT_PALETTE.rejected.fg,
    },
    formActions: { flexDirection: 'row', gap: rnSpacing['sm-loose'] },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
