// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { tokens } from '../../theme/active-tokens'

/**
 * 弹层权益行唯一实现(IntroducePopup / ShareRewardDialog 共用):
 * 行底 surface.muted + 卡片圆角 + 水平内边距,前置槽支持序号或图标,文案占满余宽。
 */
export interface BenefitItemProps {
  text: string
  /** 序号(传了就在前置槽渲染 `N.`) */
  index?: number
  /** 前置图标(与 index 二选一;index 优先) */
  icon?: ReactNode
}

export function BenefitItem({ text, index, icon }: BenefitItemProps) {
  const leading =
    index !== undefined ? <Text style={styles.index}>{`${index + 1}.`}</Text> : (icon ?? null)
  return (
    <View style={styles.item}>
      {leading}
      <Text style={styles.text}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: rnSpacing.sm,
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    paddingVertical: rnSpacing['sm-loose'],
    paddingHorizontal: rnSpacing.md,
  } as ViewStyle,
  index: {
    fontWeight: FONT_WEIGHTS.bold,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.size + 6,
    color: tokens.text.primary,
  } as TextStyle,
  text: {
    flex: 1,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.size + 6,
    color: tokens.text.medium,
  } as TextStyle,
})
