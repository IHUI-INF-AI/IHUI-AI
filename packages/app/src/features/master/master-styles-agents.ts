// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏样式表 · 智能体清单 / 删除二次确认弹层（2026-12-10 O76 第二十九刀），从 master-styles 原样抽出。
 */
import {
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadius,
  rnSpacing,
  rnType,
} from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterAgentStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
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
      // 2026-12-10 档位收口：36 = rnControlHeight.regular，原先裸写 36（门 331 存量红点）
      minHeight: rnControlHeight.regular,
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
  })
}
