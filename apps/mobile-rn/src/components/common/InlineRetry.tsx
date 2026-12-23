// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, Text } from 'react-native'
import { rnSpacing, rnType } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

/**
 * InlineRetry —— 行内错误重试的唯一实现(2026-12-23 收口)。
 *
 * 此前 EduHistoryScreen/ErrorLine、EduCanteenProcurementScreen/PageError 与
 * EarningsHubScreen 的错误行各写一份同样的「文案 + 点此重试」;统一收成这一件,
 * 保留原有居中文字样式与按钮语义,屏幕内不再自建 ErrorLine/PageError。
 */
export interface InlineRetryProps {
  text: string
  onRetry: () => void
  /** 文案色调:默认主文色;danger 用于加载/提交失败的行内错误 */
  tone?: 'default' | 'danger'
  /** 只消费文色,调用方传当前主题 tk 即可 */
  tk: { text: { primary: string }; danger?: { deepText: string } }
}

export function InlineRetry({ text, onRetry, tk, tone = 'default' }: InlineRetryProps): React.JSX.Element {
  const color = tone === 'danger' ? (tk.danger?.deepText ?? tk.text.primary) : tk.text.primary
  return (
    <Tappable accessibilityRole="button" onPress={onRetry} style={styles.wrap}>
      <Text style={[styles.text, { color }]}>{text}，点此重试</Text>
    </Tappable>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', paddingVertical: rnSpacing.sm },
  text: { fontSize: rnType.caption.size, lineHeight: rnType.caption.lineHeight },
})
