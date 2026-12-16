// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「我的任务」共享屏的样式表（2026-12-10 O76 第三十一刀），从屏内原样抽出。
 */
import { FONT_WEIGHTS, rnControlHeight, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '../../theme/tokens'
import { badgeBox, cardSurfaceRaised, badgeTextStyle } from '@ihui/ui-native'

export const createTaskStyles = (tk: AppThemeTokens) =>
  StyleSheet.create({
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
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    headerAction: { gap: rnSpacing.xs },
    headerActionText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    searchGrow: {
      marginHorizontal: rnSpacing['sm-loose'],
      marginBottom: rnSpacing.sm,
    },
    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing.sm,
    },
    statItem: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    statTotal: {
      marginLeft: 'auto',
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    list: { flex: 1 },
    listContent: {
      paddingHorizontal: rnSpacing.md,
      paddingBottom: rnSpacing.xl,
      gap: rnSpacing.sm,
    },
    group: { gap: rnSpacing.sm },
    groupHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.sm,
    },
    groupTitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    groupCount: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    noMatch: {
      paddingVertical: rnSpacing.lg,
      textAlign: 'center',
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    hierarchy: {
      ...cardSurfaceRaised(tk),
      gap: rnSpacing.xs,
      padding: rnSpacing['sm-loose'],
    },
    hierarchyHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    hierarchyTitle: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    hierarchyMeta: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    hierarchyClear: {
      marginLeft: 'auto',
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    hierarchyClearText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    hierarchyParent: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    hierarchyParentGoal: {
      flex: 1,
      fontSize: rnType.caption.size,
      color: tk.text.primary,
    },
    hierarchyWaiting: {
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
      paddingVertical: rnSpacing.xs,
    },
    hierarchyChild: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.xs },
    hierarchyIndex: {
      minWidth: 18,
      textAlign: 'center',
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    hierarchyChildBody: { flex: 1, gap: rnSpacing['2xs'] },
    hierarchyChildTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    card: {
      ...cardSurfaceRaised(tk),
      padding: rnSpacing['sm-loose'],
      gap: rnSpacing.xs,
    },
    cardTop: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
    badge: {
      ...badgeBox,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
    },
    dot: { width: 6, height: 6, borderRadius: rnRadiusFor.full },
    badgeText: {
      ...badgeTextStyle,
    },
    pulse: { marginLeft: rnSpacing['2xs'] },
    time: {
      marginLeft: 'auto',
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    goal: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: rnSpacing.xs },
    metaItem: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    errorLine: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.danger.deepText,
    },
    steps: {
      marginTop: rnSpacing.xs,
      paddingTop: rnSpacing.xs,
      borderTopWidth: 1,
      borderTopColor: tk.stroke.default,
      gap: rnSpacing['2xs'],
    },
    stepsHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    stepsTitle: {
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.secondary,
    },
    stepRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['2xs'] },
    stepText: {
      flex: 1,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    stepStatus: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    stepDuration: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    stepEmpty: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    followupRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.xs,
    },
    talkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      marginTop: rnSpacing.xs,
    },
    talkInput: {
      flex: 1,
      minHeight: rnControlHeight.mini,
      borderWidth: 1,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.control,
      backgroundColor: tk.surface.inputBg,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.primary,
    },
    cardFoot: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: rnSpacing.sm,
      marginTop: rnSpacing['2xs'],
    },
    footAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing['2xs'],
      paddingVertical: rnSpacing['2xs'],
    },
    footActionText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    openHint: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    expandText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      color: tk.text.secondary,
    },
    rotated: { transform: [{ rotate: '180deg' }] },
  })
