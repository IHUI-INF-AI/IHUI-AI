// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * CommissionFloatingIcon 佣金悬浮按钮 (mobile-rn 端)
 *
 * 对齐 Uniapp 分销体系中的佣金悬浮按钮:
 * - 固定在右下角的悬浮按钮(absolute bottom-right)
 * - 显示"我的佣金"标签 + 可选金额(¥xxx)
 * - 点击 → onPress(由父级跳转分销页)
 * - 浅色优雅风,品牌色填充,圆角矩形(非圆形)
 * - 无霓虹无渐变,系统字体
 *
 * 任务规格:
 *   interface CommissionFloatingIconProps { amount?: string | number; onPress: () => void }
 */
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { tokens as tk } from '../theme/active-tokens'
import { Banknote } from 'lucide-react-native'

import { rnType, FONT_WEIGHTS, rnRadius, rnSpacing } from '@ihui/design-tokens'
import { useI18n } from '../i18n'

export interface CommissionFloatingIconProps {
  amount?: string | number
  onPress: () => void
}

const CONTAINER_PADDING_H = rnSpacing.md
const CONTAINER_PADDING_V = 8
const TEXT_WRAP_MARGIN_LEFT = rnSpacing['xs-loose']
const LABEL_FONT_SIZE = rnType.badge.size
const AMOUNT_FONT_SIZE = rnType.body.size
const AMOUNT_MARGIN_TOP = 2
const BOTTOM_OFFSET = 80
const RIGHT_OFFSET = 16
const Z_INDEX = 100

const ICON = Banknote
const CURRENCY = '¥'

export function CommissionFloatingIcon({ amount, onPress }: CommissionFloatingIconProps) {
  const { t } = useI18n()
  const displayAmount =
    amount === undefined ? null : typeof amount === 'number' ? amount.toFixed(2) : amount

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onPress}
      style={styles.container}
      accessibilityRole="button"
      accessibilityLabel={t('commission.myLabel')}
    >
      <ICON size={18} color={tk.brand.ctaForeground} />
      <View style={styles.textWrap}>
        <Text style={styles.label} numberOfLines={1}>
          {t('commission.myLabel')}
        </Text>
        {displayAmount !== null ? (
          <Text style={styles.amount} numberOfLines={1}>
            {CURRENCY}
            {displayAmount}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    right: RIGHT_OFFSET,
    bottom: BOTTOM_OFFSET,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tk.brand.cta,
    borderRadius: rnRadius.xl,
    paddingHorizontal: CONTAINER_PADDING_H,
    paddingVertical: CONTAINER_PADDING_V,
    zIndex: Z_INDEX,
  } as ViewStyle,
  textWrap: {
    marginLeft: TEXT_WRAP_MARGIN_LEFT,
  } as ViewStyle,
  label: {
    fontSize: LABEL_FONT_SIZE,
    color: tk.brand.ctaForeground,
    opacity: 0.85,
  } as TextStyle,
  amount: {
    marginTop: AMOUNT_MARGIN_TOP,
    fontSize: AMOUNT_FONT_SIZE,
    fontWeight: FONT_WEIGHTS.bold,
    color: tk.brand.ctaForeground,
  } as TextStyle,
})

export default CommissionFloatingIcon
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
