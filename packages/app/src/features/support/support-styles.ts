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
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, buttonAppearance, buttonForeground, cardSurfaceRaised } from '@ihui/ui-native'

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
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scroll: { padding: rnSpacing.md, paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.md },
    /* 宿主已提供四周内衬时不叠第二层(Web 承载器 px-4 py-4,2026-12-07 逐像素收尾);块间距取 web 的 space-y-4(16) */
    scrollFlush: { padding: 0, paddingBottom: rnSpacingFor.pageBottom, gap: rnSpacing.lg },
    hero: { gap: rnSpacing.xs },
    heroTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroSubtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    /* 页签外观由共享组件 SegmentedTabs 自带(与分类菜单同一套令牌),这里只留外层间距,
       不再各自写一套容器/胶囊/文字样式 */
    tabRowSpacing: {
      marginTop: rnSpacing.xs,
      marginBottom: rnSpacing.sm,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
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
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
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
    badge: {
      ...badgeBox,
    },
    badgeText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    // empty-exempt: 空态内除图标文字外还挂自定义辅助按钮(emptyBtn/assistBtn),需保留专属布局
    emptyBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderStyle: 'dashed',
      borderColor: tk.stroke.strong,
      borderRadius: rnRadiusFor.card,
      paddingVertical: rnSpacing['3xl'],
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    /* 空态正文:对齐 Web 原版 text-body(14px,2026-12-07 逐像素收尾) */
    emptyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    /* 表单 */
    fieldLabel: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing.xs,
    },
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.strong,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    inputMultiline: { minHeight: 96, textAlignVertical: 'top' },
    replyInput: { minHeight: 56, textAlignVertical: 'top' },
    formErr: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.deepText,
    },
    formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: rnSpacing.sm },
    /* 按钮几何与字:对齐 Web 原版 Button size=sm —— 固定 32 高(h-8)+ px-3 + text-xs + font-medium(2026-12-07 逐像素收尾) */
    /* Button sm 档:ui-react 实测 h-8 px-3 text-xs(12px) + rounded-md,字重 medium */
    primaryBtnText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: buttonForeground(tk, 'primary'),
    },
    secondaryBtn: {
      // 外观收编 R26:「返回列表」类次操作取 outline + compact,与基座 Button 同源。
      ...buttonAppearance(tk, 'outline', 'compact'),
      alignSelf: 'flex-start',
      paddingHorizontal: rnSpacing.md,
    },
    secondaryBtnText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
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
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      flex: 1,
    },
    detailNo: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    metaLine: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: rnSpacing.sm },
    metaLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    descBox: {
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    descLabel: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
    },
    descText: {
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
      lineHeight: rnType.bodySm.lineHeight,
    },
    commentsBox: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: tk.stroke.default,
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
    commentMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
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
      borderColor: tk.stroke.default,
      borderRadius: rnRadius.md,
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing['xs-loose'],
    },
    errorText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.danger.deepText,
    },
    skeletonRow: { height: 44, borderRadius: rnRadiusFor.card, backgroundColor: tk.surface.muted },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
