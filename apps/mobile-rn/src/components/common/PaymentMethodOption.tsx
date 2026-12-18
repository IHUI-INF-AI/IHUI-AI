// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { STROKE_WIDTH, FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Radio, Tappable } from '@ihui/ui-native'
import { tokens } from '../../theme/active-tokens'

export interface PaymentMethodOptionItem {
  id: string
  name: string
  icon?: string
}

export interface PaymentMethodOptionProps {
  method: PaymentMethodOptionItem
  active: boolean
  onPress: () => void
}

/**
 * 支付方式单选项唯一实现(ConfirmPurchasePopUp / HandPlatePops 共用):
 * muted 行底 + 图标砖 + 名称 + 单选圆点;选中态换 success 浅底与 success 描边。
 */
export function PaymentMethodOption({ method, active, onPress }: PaymentMethodOptionProps) {
  return (
    <Tappable
      style={[styles.option, active ? styles.optionActive : null]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked: active }}
    >
      <View style={styles.icon}>
        <Text style={styles.iconText} allowFontScaling={false}>
          {method.icon ?? method.name.charAt(0)}
        </Text>
      </View>
      <Text style={styles.name}>{method.name}</Text>
      <Radio checked={active} checkedColor={tokens.success.deepText} />
    </Tappable>
  )
}

const styles = StyleSheet.create({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tokens.surface.muted,
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
    borderWidth: STROKE_WIDTH.base,
    borderColor: 'transparent',
  } as ViewStyle,
  optionActive: {
    backgroundColor: tokens.success.lighter,
    borderColor: tokens.stroke.selected,
  } as ViewStyle,
  icon: {
    width: 24,
    height: 24,
    borderRadius: rnRadiusFor.popover,
    backgroundColor: tokens.success.DEFAULT,
    alignItems: 'center',
    justifyContent: 'center',
  } as ViewStyle,
  iconText: {
    fontSize: rnType.label.size,
    lineHeight: rnType.label.lineHeight,
    color: tokens.surface.light,
    fontWeight: FONT_WEIGHTS.bold,
  } as TextStyle,
  name: {
    flex: 1,
    marginLeft: rnSpacing['sm-loose'],
    fontSize: rnType.bodySm.size,
    color: tokens.text.primary,
  } as TextStyle,
})
