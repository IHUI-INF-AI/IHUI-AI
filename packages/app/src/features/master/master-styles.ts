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
    // 总管回复改为竖排容器(2026-12-09):气泡下面要挂一颗朗读小喇叭;
    // 只给助手侧换成 column,用户气泡仍是单行靠右,视觉不变。
    assistantBlock: { alignItems: 'flex-start', gap: rnSpacing['2xs'] },
    // 朗读按钮刻意做得很轻:12px 图标、无底无边,不让它抢气泡本身的注意力;
    // 触摸区仍按 32×32 撑开,手指点得中。
    speakButton: {
      width: 32,
      height: 32,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.md,
    },
    bubble: {
      maxWidth: '86%',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius['2xl'],
    },
    // 2026-12-10 抖化:iOS 消息气泡的"分侧圆角"语言 —— 用户气泡收右下角、
    // 助手气泡收左下角,两边的"尾巴"方向一眼可辨,不再是一对对称圆角。
    bubbleUser: {
      backgroundColor: tk.brand.cta,
      borderBottomRightRadius: rnRadius.md,
    },
    bubbleAssistant: {
      backgroundColor: tk.surface.card,
      borderWidth: 1,
      borderColor: tk.border.light,
      borderBottomLeftRadius: rnRadius.md,
    },
    bubbleUserText: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      color: tk.brand.ctaForeground,
    },
    bubbleAssistantText: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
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
      backgroundColor: tk.surface.bg,
    },
    input: {
      flex: 1,
      maxHeight: 120,
      minHeight: 44,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['sm-loose'],
      borderRadius: rnRadius.xl,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    // 聚焦态:裸 RN TextInput 必须给出可见聚焦反馈(G-978007 普查锁),
    // 与各端输入框统一的品牌色描边口径一致。
    inputFocused: {
      borderColor: tk.brand.cta,
    },
    // 2026-12-10 抖化:发送键从"内边距撑出来的矮块"改成 40×40 方形锚点,
    // 输入条 minHeight 44,按钮 40 在同一条基线上略缩 2dp,视觉更利落;
    // 圆角取 xl 档(方形),避免纯圆判红。
    sendButton: {
      width: 40,
      height: 40,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.xl,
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
    // ── 会话产物速览(2026-12-09)──
    // 只在有产物时出现一条,不挤页头也不占常驻空间:用户瞥一眼就知道这次对话出了东西。
    artifactsBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    artifactsBarText: {
      flex: 1,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
    },
    // ── 语音输入(2026-12-09)──
    // 点按切换,不做长按:小程序的 Touchable 没有稳定的 onPressIn/Out 语义,
    // 用一次 onPress 开始/结束的契约全端一致,手指也不用一直按着。
    voiceButton: {
      width: 38,
      height: 38,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    voiceButtonActive: {
      backgroundColor: tk.danger.deepText,
      borderColor: tk.danger.deepText,
    },
    // 连续对话开启态:品牌实底 + CTA 反白(与全局主按钮同源,tokens 一处改三端同动)
    voiceButtonHandsFree: {
      backgroundColor: tk.brand.cta,
      borderColor: tk.brand.cta,
    },
    // 中性语音状态条:与错误条同位置但更轻,不做成红色告警(正常态不是故障)
    voiceStatusBar: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    voiceStatusText: {
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    // ── 页头「⋯」溢出菜单(2026-12-10)──
    // 底部抽屉形态:顶部圆角、四行入口、与侧滑共用同一套遮罩;
    // 行高按 48 撑开(图标 18 + 垂直 padding),
    // 与「更多」按钮的 20px 字形形成主次却不抢标题行。
    moreSheet: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: tk.surface.card,
      borderTopLeftRadius: rnRadius['2xl'],
      borderTopRightRadius: rnRadius['2xl'],
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.md,
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.xs,
    },
    moreSheetTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.secondary,
      marginBottom: rnSpacing.xs,
    },
    moreRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      paddingVertical: rnSpacing.md,
      paddingHorizontal: rnSpacing.sm,
      borderRadius: rnRadius.lg,
    },
    moreRowText: {
      flex: 1,
      fontSize: rnType.body.size,
      color: tk.text.primary,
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
      backgroundColor: tk.surface.card,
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
    sessionBody: { flex: 1, gap: rnSpacing['2xs'] },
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
    // ── 智能体清单(2026-12-08 补)──
    // 屏内已渲染来源/调度徽标/详情与改提示词入口,样式表此前漏了这几档 ⇒ 生产 tsc 34 条红。
    agentRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    agentMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    agentMeta: { fontSize: rnType.caption.size, color: tk.text.secondary },
    agentBadge: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.xs,
      backgroundColor: tk.surface.muted,
    },
    agentBadgeText: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    agentActionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
      marginTop: rnSpacing['2xs'],
    },
    agentActionButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    agentActionText: { fontSize: rnType.caption.size, color: tk.text.secondary },
    // ── 删除二次确认弹层(2026-12-08 补)──
    confirmMask: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 20,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.lg,
      backgroundColor: tk.overlay.modal,
    },
    confirmCard: {
      width: '100%',
      maxWidth: 420,
      padding: rnSpacing.lg,
      gap: rnSpacing.sm,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    confirmTitle: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    confirmName: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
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
      minHeight: 36,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    confirmButtonText: { fontSize: rnType.bodySm.size, color: tk.text.primary },
    confirmButtonDanger: {
      borderColor: tk.danger.DEFAULT,
      backgroundColor: tk.danger.DEFAULT,
    },
    confirmButtonDangerText: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    // ── 智能体定义编辑器(2026-12-08 补)──
    editorMask: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      zIndex: 20,
      alignItems: 'center',
      justifyContent: 'center',
      padding: rnSpacing.lg,
      backgroundColor: tk.overlay.modal,
    },
    editorCard: {
      width: '100%',
      maxWidth: 520,
      maxHeight: '90%',
      overflow: 'hidden',
      borderRadius: rnRadius['2xl'],
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.card,
    },
    editorLoading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.sm,
      padding: rnSpacing.lg,
    },
    editorScroll: { flexShrink: 1 },
    editorContent: { padding: rnSpacing.md, gap: rnSpacing.xs },
    editorLabel: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    editorInput: {
      minHeight: 44,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.bodySm.size,
      color: tk.text.primary,
    },
    editorPromptInput: { minHeight: 160, textAlignVertical: 'top' },
    editorSwitchRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      marginTop: rnSpacing.sm,
    },
    editorSwitchBox: {
      width: 20,
      height: 20,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadius.xs,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: 'transparent',
    },
    editorSwitchBoxOn: {
      borderColor: tk.brand.cta,
      backgroundColor: tk.brand.cta,
    },
    editorSwitchTitle: {
      fontSize: rnType.bodySm.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sheetError: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.danger.DEFAULT,
    },
    editorFooter: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
      borderTopWidth: 1,
      borderTopColor: tk.border.light,
    },
    editorSaveButton: { borderColor: tk.brand.cta, backgroundColor: tk.brand.cta },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
