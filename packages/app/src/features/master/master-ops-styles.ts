// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 一人公司 · 运营三屏（经营账本 / 扩编 / 变现）共享样式（2026-12-17 立）。
 *
 * 三屏同一套卡片、格子、徽章与按钮行节奏：改一处三屏同步；
 * 颜色只取主题 token，不自立 hex；间距全部走 rnSpacing / rnSpacingFor。
 */
import { StyleSheet } from 'react-native'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnControlHeight,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { badgeBox, badgeTextStyle, cardSurfaceRaised } from '@ihui/ui-native'
import type { AppThemeTokens } from '../../theme/tokens'

export function createMasterOpsStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    body: { flex: 1 },
    scroll: { flex: 1 },
    content: {
      // 水平留白由 PageFrame 骨架 gut=pagePadX 统一给(见 master-artifacts-styles 注释)。
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    },
    refresh: {
      // 2026-12-17 顶栏图标统一 24dp(ICON_SIZES 2xl):按钮盒同步由 mini(24) 抬到 regular(36),
      // 24 图标在 36 盒里四周留 6dp,放在 56 高的页头里不贴边、命中区也达标。
      width: rnControlHeight.regular,
      height: rnControlHeight.regular,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
    },
    section: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.sm,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    sectionTitle: {
      flex: 1,
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    note: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    subNote: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    errorText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    tileRow: { flexDirection: 'row', gap: rnSpacing.xs },
    tile: {
      flex: 1,
      ...cardSurfaceRaised(tk),
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    tileValue: {
      fontSize: rnType.titleLg.size,
      lineHeight: rnType.titleLg.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      fontVariant: ['tabular-nums'],
    },
    tileLabel: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
    },
    rowDivider: {
      borderTopWidth: STROKE_WIDTH.hairline,
      borderTopColor: tk.stroke.subtle,
    },
    rowMain: { flex: 1, gap: rnSpacing['2xs'] },
    rowTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    rowText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    badge: {
      ...badgeBox,
      paddingHorizontal: rnSpacing.xs,
      backgroundColor: tk.surface.muted,
    },
    badgeText: { ...badgeTextStyle, color: tk.text.secondary },
    badgeOk: { ...badgeBox, paddingHorizontal: rnSpacing.xs, backgroundColor: tk.success.light },
    badgeOkText: { ...badgeTextStyle, color: tk.success.deepText },
    badgeWarn: {
      ...badgeBox,
      paddingHorizontal: rnSpacing.xs,
      backgroundColor: tk.warning.amberLight,
    },
    badgeWarnText: { ...badgeTextStyle, color: tk.warning.amberText },
    badgeGold: { ...badgeBox, paddingHorizontal: rnSpacing.xs, backgroundColor: tk.surface.muted },
    badgeGoldText: { ...badgeTextStyle, color: tk.vip.goldText },
    input: {
      minHeight: rnControlHeight.regular,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing.xs,
      color: tk.text.primary,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      textAlignVertical: 'top',
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    mutedBox: {
      backgroundColor: tk.surface.muted,
      borderRadius: rnRadiusFor.control,
      padding: rnSpacing.sm,
      gap: rnSpacing['2xs'],
    },
    checkRow: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.xs },
    checkText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    hintText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.warning.amberText,
    },
    draftCopy: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      paddingVertical: rnSpacing.xs,
    },
    linkMain: { flex: 1, gap: rnSpacing['2xs'] },
  })
}

export type MasterOpsStyles = ReturnType<typeof createMasterOpsStyles>
