// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「AI 总管」共享屏样式表 · 智能体定义编辑器（2026-12-10 O76 第二十九刀），从 master-styles 原样抽出。
 */
import { FONT_WEIGHTS, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { buttonAppearance, buttonForeground, cardSurfaceRaised } from '@ihui/ui-native'

export function createMasterEditorStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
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
      ...cardSurfaceRaised(tk),
      width: '100%',
      maxWidth: 520,
      overflow: 'hidden',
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
    seedPanel: {
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
      marginBottom: rnSpacing.xs,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: 'transparent',
    },
    seedRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    seedInput: { flex: 1 },
    seedApply: { ...buttonAppearance(tk, 'primary', 'mini'), paddingHorizontal: rnSpacing.sm },
    seedApplyText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    seedNote: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    editorLabel: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    editorInput: {
      minHeight: 44,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    editorPromptInput: { minHeight: 160, textAlignVertical: 'top' },
    editorListInput: { minHeight: 72, textAlignVertical: 'top' },
    editorChipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: rnSpacing.sm,
    },
    editorChip: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: 'transparent',
    },
    editorChipActive: {
      borderColor: tk.brand.cta,
      backgroundColor: tk.brand.cta,
    },
    editorChipText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    editorChipTextActive: {
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    editorTabs: {
      flexDirection: 'row',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.sm,
    },
    editorTab: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      borderRadius: rnRadiusFor.chip,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: 'transparent',
    },
    editorTabActive: {
      borderColor: tk.brand.cta,
      backgroundColor: tk.brand.cta,
    },
    editorTabText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    editorTabTextActive: {
      color: tk.brand.ctaForeground,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    versionList: {
      flexShrink: 1,
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    versionRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    versionBody: { flex: 1, gap: rnSpacing.xs },
    versionTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    versionMeta: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    versionAction: {
      ...buttonAppearance(tk, 'outline', 'mini'),
      paddingHorizontal: rnSpacing.sm,
    },
    versionActionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'outline'),
    },
    editorEmptyText: {
      paddingVertical: rnSpacing.xl,
      textAlign: 'center',
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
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
      borderRadius: rnRadiusFor.tiny,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      backgroundColor: 'transparent',
    },
    editorSwitchBoxOn: {
      borderColor: tk.brand.cta,
      backgroundColor: tk.brand.cta,
    },
    editorSwitchTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sheetError: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.danger.deepText,
    },
    editorFooter: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      padding: rnSpacing.md,
      borderTopWidth: 1,
      borderTopColor: tk.stroke.default,
    },
    editorSaveButton: { borderColor: tk.brand.cta, backgroundColor: tk.brand.cta },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
