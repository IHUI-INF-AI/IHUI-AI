// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 内联「问 AI」文字按钮（2026-12-08）。
 *
 * 用于区块内空态（列表段、卡片段）：整屏 EmptyState 放不下也不该塞的地方，
 * 用一行小字链接给 AI 出口，不改变原布局几何。整屏空态优先用 EmptyState
 * （它自带「问 AI」槽且样式统一）。
 *
 * 未注册 opener 时渲染 null —— 不留死按钮（AGENTS §0b）。
 */

import { StyleSheet, Text } from 'react-native'

import { rnType, rnSpacing } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

import { getTokens } from '../theme/tokens'
import { AI_ASK_FALLBACK_LABEL, openAiAsk } from './ai-ask-bridge'
import { useAiAskAvailable } from './use-ai-ask'

export interface InlineAiAskProps {
  /** 点「问 AI」时带过去的上下文 */
  prompt: string
  label?: string
  colorScheme?: 'light' | 'dark'
  testID?: string
  /**
   * 覆盖默认开 AI 面板的动作（宿主屏自带导航时用，如 RN 包装屏直接 navigate('Chat')）。
   * 传了它就不依赖全局桥是否注册：即使宿主未接 openAiAsk 也能显示出口。
   */
  onPress?: () => void
}

export function InlineAiAsk({
  prompt,
  label = AI_ASK_FALLBACK_LABEL,
  colorScheme = 'light',
  testID,
  onPress,
}: InlineAiAskProps) {
  const available = useAiAskAvailable()
  if (!available && !onPress) return null
  const tk = getTokens(colorScheme)
  return (
    <Tappable
      accessibilityRole="button"
      testID={testID}
      onPress={onPress ?? (() => void openAiAsk(prompt))}
      style={styles.wrap}
    >
      <Text style={[styles.text, { color: tk.text.medium }]}>{label}</Text>
    </Tappable>
  )
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
    paddingHorizontal: rnSpacing['2xs'],
    paddingVertical: rnSpacing.xs,
  },
  text: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    textDecorationLine: 'underline',
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
