// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 快捷笔记屏样式(D03,从 QuickNotesScreen 拆出的纯样式模块)
 * 圆角只走 rnRadiusFor 档位;描边只取 tk.border.*(墨档禁用,守门 83 R8)。
 */

import { StyleSheet, type TextStyle } from 'react-native'
import {
  rnSpacingFor,
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnControlHeight,
} from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurface, badgeTextStyle } from '@ihui/ui-native'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

export function formatQuickNoteStamp(ts: number): string {
  return createDateFormatter(undefined, 'shortDateTime').format(new Date(ts))
}

export function createQuickNotesStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['sm-loose'],
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['xs-loose'],
    },
    title: {
      flex: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    // 2026-12-17 顶栏纯图标按钮:36×36 方形盒(regular 高度)+ 24dp 图标
    addBtn: {
      width: rnControlHeight.regular,
      height: rnControlHeight.regular,
      paddingHorizontal: 0,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroWrap: {
      // 水平留白由 PageFrame 骨架 gut=pagePadX 统一给(固定顶部区每个子节点已包 16dp),
      // 这里再写 12dp 会叠成 28dp。
      paddingTop: rnSpacing.sm,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingTop: rnSpacing['xs-loose'],
    },
    searchGrow: { flex: 1 },
    archivedToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['xs-loose'],
      alignSelf: 'flex-start',
      paddingVertical: rnSpacing.sm,
    },
    archivedDot: {
      width: 14,
      height: 14,
      borderRadius: rnRadiusFor.tiny,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.containerStrong,
      backgroundColor: tk.surface.card,
    },
    archivedDotOn: { backgroundColor: tk.brandAccent.deep, borderColor: tk.line.selected },
    archivedToggleText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    // 水平留白由 PageFrame 的 contentContainerStyle paddingHorizontal: gut 单源给,
    // FlatList 自身 style 不再写 padding(否则 12dp + 16dp 叠成 28dp)。
    list: { flex: 1 },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacingFor.cardGap,
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    badgeArchived: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    badgeArchivedText: {
      ...badgeTextStyle,
      color: tk.text.medium,
    },
    cardContent: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    cardActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginTop: rnSpacing['sm-loose'],
    },
    insertBtn: {
      gap: rnSpacing.xs,
    },
    insertBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
    },
    iconBtn: {
      width: 32,
    },
  })
}

export function createQuickNoteEditorStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    modalTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    input: { marginBottom: rnSpacing['sm-loose'], fontSize: rnType.body.size } as TextStyle,
    inputMultiline: {
      minHeight: 120,
      marginBottom: rnSpacing['sm-loose'],
      fontSize: rnType.body.size,
    } as TextStyle,
    modalActions: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      gap: rnSpacing['sm-loose'],
      marginTop: rnSpacing.xs,
    },
    cancelBtn: {},
    cancelBtnText: { color: tk.text.secondary, fontSize: rnType.body.size },
    saveBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
