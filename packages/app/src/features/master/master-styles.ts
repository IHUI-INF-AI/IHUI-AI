// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_STYLES, FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

/**
 * 「AI 总管」共享屏样式表(RN 端与小程序端同一份)。
 *
 * 口径与 about-styles 同源:圆角一律走 rnRadius 档(守门 77),
 * 卡片与输入框描边取中性档 border.light(守门 83 R8,不取墨档),
 * 发送按钮取 brand.cta + brand.ctaForeground 成对(§4 品牌 CTA 同源)。
 */
export function createMasterStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    headerTitle: {
      flex: 1,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    headerAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
    },
    headerActionText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    list: { flex: 1, paddingHorizontal: rnSpacing.md },
    listContent: { paddingVertical: rnSpacing.md, gap: rnSpacing.sm },
    bubbleRowUser: { flexDirection: 'row', justifyContent: 'flex-end' },
    bubbleRowAssistant: { flexDirection: 'row', justifyContent: 'flex-start' },
    bubble: {
      maxWidth: '86%',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.lg,
    },
    bubbleUser: { backgroundColor: tk.brand.cta },
    bubbleAssistant: {
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    bubbleUserText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
    },
    bubbleAssistantText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    bubbleErrorText: { color: tk.text.secondary, fontStyle: FONT_STYLES.italic },
    welcome: {
      margin: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.sm,
    },
    welcomeLine: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    welcomeHint: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginTop: rnSpacing.sm,
    },
    composer: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing.md,
      borderTopWidth: 1,
      borderTopColor: tk.border.light,
      backgroundColor: tk.surface.bg,
    },
    input: {
      flex: 1,
      maxHeight: 120,
      minHeight: 40,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
    },
    // 聚焦态:裸 RN TextInput 必须给出可见聚焦反馈(G-978007 普查锁),
    // 与各端输入框统一的品牌色描边口径一致。
    inputFocused: {
      borderColor: tk.brand.cta,
    },
    sendButton: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      opacity: 1,
    },
    sendButtonDisabled: { opacity: 0.4 },
    sendButtonText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    errorBar: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.sm,
      padding: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    errorBarText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    // ── 来源页感知条(2026-12-05)──
    // 站在输入框正上方:用户一眼看到"我能接着这页聊",点一下就把上下文写进草稿。
    originBar: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    originBarText: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    // ── 会话抽屉(2026-12-04)──
    // 覆盖层压在整屏之上,不做页面跳转:翻历史时草稿还在,关掉抽屉能接着打字。
    sheetBackdrop: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(0,0,0,0.28)',
    },
    sheet: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      width: '82%',
      maxWidth: 360,
      backgroundColor: tk.surface.bg,
      borderLeftWidth: 1,
      borderLeftColor: tk.border.light,
    },
    sheetHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    sheetTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sheetHint: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    sheetList: { flex: 1 },
    sheetListContent: {
      paddingHorizontal: rnSpacing.sm,
      paddingBottom: rnSpacing.lg,
      gap: rnSpacing.xs,
    },
    sessionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
    },
    sessionRowActive: { backgroundColor: tk.surface.muted },
    sessionBody: { flex: 1, gap: 2 },
    sessionTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    sessionPreview: { fontSize: rnType.caption.size, color: tk.text.secondary },
    sessionTime: { fontSize: rnType.caption.size, color: tk.text.secondary },
    sessionDelete: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
    },
    sheetEmpty: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.lg,
      gap: rnSpacing.xs,
    },
    sheetEmptyText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    // 抽屉里的失败回执:就地一行,不弹原生提示
    sheetError: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      fontSize: rnType.caption.size,
      color: '#d9534f',
    },
    // ── 智能体抽屉(2026-12-06)──
    agentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    agentMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      flexWrap: 'wrap',
    },
    agentMeta: { fontSize: rnType.caption.size, color: tk.text.secondary },
    agentBadge: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: 1,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    agentBadgeText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    // ── 删除二次确认(自绘,替代平台 Alert)──
    confirmMask: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(0,0,0,0.42)',
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.lg,
    },
    confirmCard: {
      width: '100%',
      maxWidth: 320,
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.bg,
    },
    confirmTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    confirmName: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    confirmText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    confirmRow: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.xs,
    },
    confirmButton: {
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
    },
    confirmButtonText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    confirmButtonDanger: { backgroundColor: '#d9534f' },
    confirmButtonDangerText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: '#ffffff',
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
