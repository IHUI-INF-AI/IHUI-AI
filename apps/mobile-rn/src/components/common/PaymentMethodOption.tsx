// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { OptionChip, Radio } from '@ihui/ui-native'
import { tokens } from '../../theme/active-tokens'

export interface PaymentMethodOptionItem {
  id: string
  name: string
  icon?: string
}

interface PaymentMethodOptionProps {
  method: PaymentMethodOptionItem
  active: boolean
  onPress: () => void
}

/**
 * 支付方式单选项唯一实现(ConfirmPurchasePopUp / HandPlatePops 共用):
 * 共享 OptionChip 承载单选项外观 + 图标砖 + 名称 + 单选圆点;选中态用 success 浅底与选中描边。
 */
export function PaymentMethodOption({ method, active, onPress }: PaymentMethodOptionProps) {
  return (
    <OptionChip
      role="radio"
      selected={active}
      onPress={onPress}
      variant="outline"
      palette={{
        activeBg: tokens.success.lighter,
        activeBorder: tokens.line.selected,
        activeText: tokens.text.primary,
        inactiveBg: tokens.surface.muted,
        inactiveBorder: 'transparent',
        inactiveText: tokens.text.primary,
      }}
      leading={
        <View style={styles.icon}>
          <Text style={styles.iconText} allowFontScaling={false}>
            {method.icon ?? method.name.charAt(0)}
          </Text>
        </View>
      }
      label={
        <View style={styles.labelRow}>
          <Text style={styles.name}>{method.name}</Text>
          <Radio checked={active} checkedColor={tokens.success.deepText} />
        </View>
      }
      style={styles.option}
    />
  )
}

const styles = StyleSheet.create({
  option: {
    alignItems: 'center',
    alignSelf: 'stretch',
    gap: rnSpacing['sm-loose'],
    borderRadius: rnRadiusFor.card,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing['sm-loose'],
  } as ViewStyle,
  labelRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  icon: {
    width: rnSpacing['2xl'],
    height: rnSpacing['2xl'],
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
    fontSize: rnType.bodySm.size,
    color: tokens.text.primary,
  } as TextStyle,
})