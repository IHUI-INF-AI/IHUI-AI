// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { Check } from 'lucide-react-native'
import { FONT_WEIGHTS, ICON_SIZES, rnSpacing, rnType } from '@ihui/design-tokens'
import { tokens } from '../../theme/active-tokens'

/**
 * 购买/权益条目清单唯一实现(ConfirmPurchasePopUp / HandPlatePops / PurchaseNoticePopUp 共用):
 * 每条「✓ + 文案」;默认最后一条用 brandAccent.deep 加粗高亮。
 */
export interface CheckBenefitListProps {
  items: ReadonlyArray<string>
  /** 是否高亮最后一条(默认 true;购买须知类逐条平铺时传 false) */
  highlightLast?: boolean
}

export function CheckBenefitList({ items, highlightLast = true }: CheckBenefitListProps) {
  if (items.length === 0) return null
  return (
    <View style={styles.list}>
      {items.map((item, index) => {
        const highlight = highlightLast && index === items.length - 1
        return (
          <View key={`${item}-${index}`} style={styles.row}>
            <Check size={ICON_SIZES.sm} color={tokens.success.deep} />
            <Text style={[styles.text, highlight ? styles.textHighlight : null]}>{item}</Text>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
    gap: rnSpacing.xs,
    alignItems: 'flex-start',
  } as ViewStyle,
  row: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['xs-loose'],
  } as ViewStyle,
  text: {
    flex: 1,
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.body.lineHeight,
    color: tokens.text.secondary,
  } as TextStyle,
  textHighlight: {
    color: tokens.brandAccent.deep,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
})
