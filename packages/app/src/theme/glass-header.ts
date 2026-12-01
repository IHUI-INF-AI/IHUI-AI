// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).

import { StyleSheet, type ViewStyle } from 'react-native'
import { ELEVATION_STEPS, rnRadius, rnSpacing } from '@ihui/design-tokens'
import type { AppThemeTokens } from './tokens'

/**
 * 悬浮玻璃标题栏的统一视觉面（共享层）。
 *
 * 与 RN 端 `theme/glass-bar-surface.ts` / 小程序端 `constants/glass-bar-surface.ts`
 * 保持同一套语汇：左右停靠 10、顶部留 6、圆角 12(xl)、玻璃底、细描边、四向投影。
 *
 * 共享屏的标题栏此前各写各的 padding/背景，导致有的页面像一条裸行、有的像卡片。
 * 统一由本 mixin 注入到各屏的 header 样式对象，RN / 小程序共用同一份 tokens。
 */
export function glassHeaderStyle(tk: AppThemeTokens): ViewStyle {
  return {
    marginHorizontal: 10,
    marginTop: 6,
    marginBottom: rnSpacing.sm,
    borderRadius: rnRadius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: tk.border.light,
    backgroundColor: tk.glass.bg,
    ...ELEVATION_STEPS.lg,
    shadowRadius: 10,
    elevation: 10,
  }
}
