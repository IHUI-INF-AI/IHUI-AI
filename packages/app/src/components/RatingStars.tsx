// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { StyleSheet, View } from 'react-native'
import { Star } from 'lucide-react-native'
import { ICON_SIZES, rnSpacing, type IconSizeName } from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'
import { getTokens } from '../theme/tokens'

/** 星级配色档:warning=通用琥珀评分;vip=会员金 */
export type RatingStarsTone = 'warning' | 'vip'

export interface RatingStarsProps {
  /** 评分值(0..max,四舍五入取整星) */
  value: number
  colorScheme: 'light' | 'dark'
  /** 星星总数,默认 5 */
  max?: number
  /** 图标尺寸档,默认 xs */
  size?: IconSizeName
  /** 配色档,默认 warning */
  tone?: RatingStarsTone
  /** 传入即渲染为可点评分选择器(点击第 n 颗回调 n) */
  onChange?: (value: number) => void
  /** 可编辑态的无障碍文案(默认显示星数数字) */
  rateLabel?: (star: number) => string
}

/**
 * 评分星星唯一实现(RN / 共享屏共用):
 * 只读展示与可点评分选择器同源,禁止各屏再手写 '★' 文本或重复 Star 循环。
 */
export function RatingStars({
  value,
  colorScheme,
  max = 5,
  size = 'xs',
  tone = 'warning',
  onChange,
  rateLabel,
}: RatingStarsProps) {
  const tk = getTokens(colorScheme)
  const total = Math.max(0, Math.floor(max))
  const filled = Math.max(0, Math.min(total, Math.round(Number.isFinite(value) ? value : 0)))
  const activeColor = tone === 'vip' ? tk.vip.goldText : tk.warning.amberText
  const activeFill = tone === 'vip' ? tk.vip.goldText : tk.warning.amberText
  const inactiveColor = tone === 'vip' ? tk.stroke.default : tk.text.secondary

  return (
    <View style={styles.row}>
      {Array.from({ length: total }, (_, index) => {
        const star = index + 1
        const icon = (
          <Star
            size={ICON_SIZES[size]}
            color={star <= filled ? activeColor : inactiveColor}
            fill={star <= filled ? activeFill : 'transparent'}
            strokeWidth={2}
          />
        )
        if (!onChange) {
          return <Star key={star} size={ICON_SIZES[size]} color={star <= filled ? activeColor : inactiveColor} fill={star <= filled ? activeFill : 'transparent'} strokeWidth={2} />
        }
        return (
          <Tappable
            key={star}
            onPress={() => onChange(star)}
            accessibilityRole="button"
            accessibilityLabel={rateLabel ? rateLabel(star) : String(star)}
          >
            {icon}
          </Tappable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rnSpacing['2xs'],
  },
})
