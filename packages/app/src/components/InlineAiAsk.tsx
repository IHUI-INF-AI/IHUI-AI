// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 内联「问 AI」按钮(2026-12-08,2026-12-18 收编共享 Button 组件样式)。
 *
 * 用于区块内空态(列表段、卡片段):整屏 EmptyState 放不下也不该塞的地方,
 * 给一个紧凑的 AI 出口,不改变原布局几何。整屏空态优先用 EmptyState
 * (它自带「问 AI」槽且样式统一)。
 *
 * 外观只走共享 Button(ghost / mini) + 暖纸底/金 Sparkles/深墨字,不再自绘文字链接:
 * 与 ScreenStates 整屏「问 AI」同一套 AI 动作按钮语言。
 *
 * 未注册 opener 时渲染 null —— 不留死按钮(AGENTS §0b)。
 */

import { StyleSheet, Text } from 'react-native'

import {
  FONT_WEIGHTS,
  ICON_SIZES,
  rnCssDark,
  rnCssLight,
  rnType,
} from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { Sparkles } from 'lucide-react-native'

import { AI_ASK_FALLBACK_LABEL, openAiAsk } from './ai-ask-bridge'
import { useAiAskAvailable } from './use-ai-ask'

interface InlineAiAskProps {
  /** 点「问 AI」时带过去的上下文 */
  prompt: string
  label?: string
  colorScheme?: 'light' | 'dark'
  testID?: string
  /**
   * 覆盖默认开 AI 面板的动作(宿主屏自带导航时用,如 RN 包装屏直接 navigate('Chat'))。
   * 传了它就不依赖全局桥是否注册:即使宿主未接 openAiAsk 也能显示出口。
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
  // 2026-12-18 与 ScreenStates 整屏「问 AI」收口成同一套品牌语言:暖纸底 + 金 Sparkles + 深墨字
  const master = colorScheme === 'dark' ? rnCssDark : rnCssLight
  return (
    /* button-exempt: 「问 AI」暖纸底属品牌身份色,与 ScreenStates 整屏问 AI 同一套视觉语言 */
    <Button
      variant="ghost"
      size="xs"
      accessibilityLabel={label}
      testID={testID}
      onPress={onPress ?? (() => void openAiAsk(prompt))}
      style={[styles.wrap, { backgroundColor: master.masterSoft }]}
    >
      <Sparkles size={ICON_SIZES.md} color={master.masterGold} />
      <Text style={[styles.label, { color: master.masterInk }]}>{label}</Text>
    </Button>
  )
}

const styles = StyleSheet.create({
  wrap: {
    alignSelf: 'flex-start',
  },
  label: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
