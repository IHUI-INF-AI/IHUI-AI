// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏样式表 · 来源页感知条 / 会话产物速览 / 语音输入（2026-12-10 O76 第二十九刀），从 master-styles 原样抽出。
 */
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnControlHeight,
  rnSpacing,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterBarStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    // ── 来源页感知条(2026-12-05)──
    // 站在输入框正上方:用户一眼看到"我能接着这页聊",点一下就把上下文写进草稿。
    originBar: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    originBarText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    // ── 会话产物速览(2026-12-09)──
    // 只在有产物时出现一条,不挤页头也不占常驻空间:用户瞥一眼就知道这次对话出了东西。
    memoryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    memoryBarText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    morningBriefBar: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.subtle,
      backgroundColor: tk.surface.card,
    },
    morningBriefBody: {
      flex: 1,
      gap: rnSpacing['2xs'],
    },
    morningBriefTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    morningBriefText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    artifactsBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.popover,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.card,
    },
    artifactsBarText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    voiceButton: { width: rnControlHeight.medium },
    voiceButtonActive: {
      backgroundColor: tk.danger.deepText,
      borderColor: tk.stroke.danger,
    },
    // 连续对话开启态:品牌实底 + CTA 反白(与全局主按钮同源,tokens 一处改三端同动)
    voiceButtonHandsFree: {
      backgroundColor: tk.brand.cta,
      borderColor: tk.stroke.selected,
    },
    // 中性语音状态条:与错误条同位置但更轻,不做成红色告警(正常态不是故障)
    voiceStatusBar: {
      marginHorizontal: rnSpacing.md,
      marginBottom: rnSpacing.sm,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.popover,
      backgroundColor: tk.surface.card,
    },
    voiceStatusText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
  })
}
