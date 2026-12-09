// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnHue,
  rnHueTintOnly,
  rnRadius,
  rnSpacing,
  rnTokens,
  rnType,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

/**
 * 工单状态语义色板(与 web helpers.ts STATUS_BADGE 同源:
 * pending=灰 / open=amber / resolved=emerald / closed=orange / rejected=red,
 * 固定语义色,不随主题换档 —— 与 status-styles.ts STATUS_PALETTE 同一先例)。
 * 底色/前景一律取色相族唯一真相源 rnHue(端内不得再手抄 rgba/#hex 字面量);
 * alpha 按本屏原取值选档(0.10→tint、0.12→tintStrong),收编前后字符串逐字节相同。
 */
export const TICKET_STATUS_PALETTE = {
  pending: { bg: rnHue.tailwindGray.tintStrong, fg: rnHue.tailwindGray.fg },
  open: { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg },
  resolved: { bg: rnHue.emerald.tint, fg: rnHue.emerald.fg },
  closed: { bg: rnHue.orange.tintStrong, fg: rnHue.orange.fg },
  rejected: { bg: rnHueTintOnly.red.tintStrong, fg: rnTokens.danger.DEFAULT },
} as const

/** 优先级色板(与 web 端 amber/sky/red 语义同源;取档同上,值来自 rnHue)。 */
export const TICKET_PRIORITY_PALETTE = {
  low: { bg: rnHue.tailwindGray.tintStrong, fg: rnHue.tailwindGray.fg },
  medium: { bg: rnHue.sky.tint, fg: rnHue.sky.fg },
  high: { bg: rnHue.amber.tintStrong, fg: rnHue.amber.fg },
  urgent: { bg: rnHueTintOnly.red.tintStrong, fg: rnTokens.danger.DEFAULT },
} as const

/** 服务评价星标琥珀色(web fill-amber-500 同源,取 design-tokens 的 warning.amber 单一真相源)。 */
export const RATING_AMBER = rnTokens.warning.amberText

export function createSupportStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    /* 宿主自带底色时透出宿主底(Web 承载器白底/卡片底,2026-12-07 逐像素收尾) */
    bgTransparent: { backgroundColor: 'transparent' },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacing['3xl'], gap: rnSpacing.md },
    /* 宿主已提供四周内衬时不叠第二层(Web 承载器 px-4 py-4,2026-12-07 逐像素收尾);块间距取 web 的 space-y-4(16) */
    scrollFlush: { padding: 0, paddingBottom: rnSpacing['3xl'], gap: rnSpacing.lg },
    hero: { gap: rnSpacing.xs },
    heroTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroSubtitle: { fontSize: rnType.label.size, color: tk.text.secondary },
    /* 页签(web tab 条同源:容器描边 + 选中胶囊实底;底色/圆角/内衬 2026-12-07 对齐
       web 自写版的 `bg-muted/30` + `rounded-lg` + `px-3 py-1.5`,原先取 muted 实色
       比 web 深 14 个亮度、圆角小 2px、内衬各差 1/2px,像素闸实测 3% 主要来源在此) */
    tabRow: {
      flexDirection: 'row',
      gap: rnSpacing.xs,
      padding: rnSpacing.xs,
      borderRadius: rnRadius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.light,
      /* 对齐 web 原版 bg-muted/30(#ebebeb 30% 叠白 = #f9f9f9,2026-12-07 逐像素收尾) */
      backgroundColor: 'rgba(235, 235, 235, 0.3)',
    },
    tabBtn: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
    },
    tabBtnActive: {
      /* 对齐 web 原版 bg-background(#f5f5f5),不是纯白(2026-12-07 逐像素收尾) */
      backgroundColor: tk.surface.bg,
    },
    tabText: {
      /* 对齐 web 原版 text-body font-medium(14px/500,2026-12-07 逐像素收尾) */
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    tabTextActive: { color: tk.selection.foreground },
    card: {
      backgroundColor: tk.surface.light,
      borderRadius: rnRadius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'transparent',
      padding: rnSpacing.md,
      gap: rnSpacing['sm-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    iconBox: {
      width: 36,
      height: 36,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    rowTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rowSub: { fontSize: rnType.caption.size, color: tk.text.medium },
    badge: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: 3,
      borderRadius: rnRadius.md,
    },
    badgeText: { fontSize: rnType.caption.size, fontWeight: FONT_WEIGHTS.semibold },
    emptyBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderStyle: 'dashed',
      borderColor: tk.border.medium,
      borderRadius: rnRadius.lg,
      paddingVertical: rnSpacing['3xl'],
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    /* 空态正文:对齐 Web 原版 text-body(14px,2026-12-07 逐像素收尾) */
    emptyText: { fontSize: rnType.body.size, color: tk.text.secondary },
    /* 表单 */
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing.xs,
    },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.medium,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
    },
    inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
    replyInput: { minHeight: 56, textAlignVertical: 'top' },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.sm },
    chip: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.medium,
      backgroundColor: tk.surface.inputBg,
    },
    chipActive: { backgroundColor: tk.brand.cta, borderColor: tk.brand.cta },
    chipText: { fontSize: rnType.label.size, color: tk.text.secondary },
    chipActiveText: { color: tk.brand.ctaForeground, fontWeight: FONT_WEIGHTS.semibold },
    formErr: { fontSize: rnType.label.size, color: tk.danger.deepText },
    formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.sm },
    /* 按钮几何与字:对齐 Web 原版 Button size=sm —— 固定 32 高(h-8)+ px-3 + text-xs + font-medium(2026-12-07 逐像素收尾) */
    primaryBtn: {
      height: 32,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    /* Button sm 档:ui-react 实测 h-8 px-3 text-xs(12px) + rounded-md,字重 medium */
    primaryBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.brand.ctaForeground,
    },
    secondaryBtn: {
      alignSelf: 'flex-start',
      height: 32,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadius.md,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.medium,
      backgroundColor: tk.surface.inputBg,
    },
    secondaryBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.medium,
    },
    /* 空态按钮:空态整体居中,按钮不再靠左(2026-12-07 收编,与 Web 原版对齐) */
    emptyBtn: { alignSelf: 'center' },
    /* 对齐 web 原版提交按钮的 mt-1(4px,2026-12-07 逐像素收尾) */
    submitBtnGap: { marginTop: rnSpacing.xs },
    /* 空态 AI 入口横排(图标 + 文案) */
    assistBtn: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    btnDisabled: { opacity: 0.6 },
    /* 详情 */
    detailTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      flex: 1,
    },
    detailNo: { fontSize: rnType.caption.size, color: tk.text.medium },
    metaLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: rnSpacing.sm },
    metaLabel: { fontSize: rnType.label.size, color: tk.text.secondary },
    descBox: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    descLabel: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    descText: { fontSize: rnType.bodySm.size, color: tk.text.primary, lineHeight: 19 },
    commentsBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      padding: rnSpacing.sm,
      gap: rnSpacing.sm,
      maxHeight: 220,
    },
    commentRow: {
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      gap: rnSpacing['2xs'],
    },
    commentAdmin: { backgroundColor: tk.surface.muted },
    commentUser: { backgroundColor: tk.surface.muted },
    commentMeta: { fontSize: rnType.caption.size, color: tk.text.medium },
    commentRole: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    commentText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    starRow: { flexDirection: 'row', gap: rnSpacing['xs-loose'] },
    ratingBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.border.light,
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing['xs-loose'],
    },
    errorText: { fontSize: rnType.bodySm.size, color: tk.danger.deepText },
    skeletonRow: { height: 44, borderRadius: rnRadius.lg, backgroundColor: tk.border.light },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
