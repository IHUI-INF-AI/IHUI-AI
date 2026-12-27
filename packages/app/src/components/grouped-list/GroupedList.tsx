// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'

/**
 * 分组列表(标题 + 行栈)的唯一真相源。
 *
 * 改 `GROUPED_LIST_HAIRLINE` 一处 ⇒ 所有引用本文件的屏(设置页、后续同形态页)行间缝同时变,
 * 不再各屏各写一个 gap。要换行高/内边距/行底,同样只动下面两个工厂。
 *
 * 为什么缝是「间距」不是「描边线」:AGENTS §4 明令禁止把单边 border / `<hr>` 当纯分割线,
 * 行边界只能靠间距或底色对比表达。1 是页底透出的发丝缝 —— 整组看着连成一张卡,
 * 行与行又留得住边界;4 太宽会把一组切成一堆独立小块。
 */
const GROUPED_LIST_HAIRLINE = 1

/** 分组标题:字号 + 颜色唯一源(设置页 / 我的页同口径,改这里两屏一起变;字重走默认 400) */
export function groupedListSectionTitle(tk: AppThemeTokens): TextStyle {
  return {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    color: tk.text.secondary,
  }
}

/** 行底走卡片档。分组外壳本身透明,行就是卡面;亮暗都用 surface.card。 */
function groupedListRowBg(tk: AppThemeTokens, colorScheme: 'light' | 'dark'): string {
  void colorScheme
  return tk.surface.card
}

/** 分组容器:透明底 + 圆角裁外轮廓 + 发丝缝(首末行的圆角由 overflow 裁出) */
export function groupedListCardStyle(): ViewStyle {
  return {
    borderRadius: rnRadiusFor.card,
    backgroundColor: 'transparent',
    overflow: 'hidden',
    gap: GROUPED_LIST_HAIRLINE, // spacing-role-exempt: 1px 发丝缝是组件几何单一源,4dp 太宽会把一组卡切成碎片
  }
}

/** 行壳:统一行高 60、内边距与「左文右值」两段对齐 */
export function groupedListRowStyle(tk: AppThemeTokens, colorScheme: 'light' | 'dark'): ViewStyle {
  return {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: rnSpacing['2xs'] * 30,
    paddingVertical: rnSpacing['md-loose'],
    paddingHorizontal: rnSpacing.md,
    backgroundColor: groupedListRowBg(tk, colorScheme),
  }
}
const groupedSectionStyles = StyleSheet.create({
  section: { gap: rnSpacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
  accent: {
    width: rnSpacing['2xs'] * 1.5,
    height: rnSpacing.lg,
    borderRadius: rnRadiusFor.tiny,
    flexShrink: 0,
  },
  title: { flexShrink: 1 },
})

/**
 * 分组容器:品牌强调竖条 + 分组标题 + 分组卡片(外壳透明)。
 * 设置页与「我的」页共用这一份结构/几何;行壳仍走 groupedListRowStyle。
 */
export function GroupedListSection({
  title,
  tk,
  children,
}: {
  title: string
  tk: AppThemeTokens
  children: ReactNode
}) {
  return (
    <View style={groupedSectionStyles.section}>
      <View style={groupedSectionStyles.head}>
        <View style={[groupedSectionStyles.accent, { backgroundColor: tk.brandAccent.deep }]} />
        <Text style={[groupedListSectionTitle(tk), groupedSectionStyles.title]}>{title}</Text>
      </View>
      <View style={groupedListCardStyle()}>{children}</View>
    </View>
  )
}

// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠