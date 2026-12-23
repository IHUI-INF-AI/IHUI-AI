// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 家长端(edu/parent)共享排版件:页面骨架样式 + 空态/错误态。
 *
 * 为什么单独立一份:首页(`EduParentScreen`)、聚合账单(`EduParentBillsView`)、
 * 账单卡(`EduParentBillsCard`)三处都要"卡片 + 两端对齐读数行",各写一份必然漂移
 * (本仓已因"同一件事两处各写一遍"出过欠费口径事故)。样式表因此只在这里生成。
 *
 * 布局约束(守门 241 / docs/UI_GUIDELINES.md §13.4):
 * 读数行一律 `space-between`,读数文本 `flexShrink: 0`(行宽不够时不先压数字);
 * 标签侧 `flexShrink: 1` 让位。
 */
import { StyleSheet } from 'react-native'
import type { AppThemeTokens } from '@ihui/rn-app'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import { cardSurface } from '@ihui/ui-native'

export type ParentT = (key: string, params?: Record<string, string | number>) => string

export function createParentStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    flex: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing.lg,
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: { ...rnType.heading, color: tk.text.primary },
    tabBar: { paddingHorizontal: rnSpacing.lg, paddingBottom: rnSpacing.md },
    body: { padding: rnSpacing.lg, gap: rnSpacing.md },
    card: {
      ...cardSurface(tk),
      padding: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    pressed: { opacity: 0.6 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    rowLabel: {
      flexShrink: 1,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    rowValue: {
      flexShrink: 0,
      ...rnType.body,
      color: tk.text.primary,
      fontVariant: ['tabular-nums'],
    },
    strong: {
      flexShrink: 1,
      ...rnType.body,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    strongValue: {
      flexShrink: 0,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      fontVariant: ['tabular-nums'],
    },
    dangerNote: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.deepText,
      textAlign: 'center',
    },
  })
}
