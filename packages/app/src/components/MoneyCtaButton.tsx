// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import type { ComponentType } from 'react'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { FONT_WEIGHTS, ICON_SIZES, rnControlHeight, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { getTokens, type AppThemeMode } from '../theme/tokens'

/**
 * MoneyCtaButton —— 钱包「充值」与会员「开通」两枚钱相关主 CTA 的统一按钮（RN 共享层）。
 *
 * 两种色调（tone）:
 *   · obsidian —— 主 CTA 实底档:取 brand.cta / brand.ctaForeground(亮=黑底白字,暗=白底黑字);
 *   · gold     —— VIP 金档:取 vip.gold 金底 + gray[800] 深字(亮暗同值,与 ui-native Button 的 vip 档同口径)。
 *
 * 唯一实现:调用方(ProfileScreen)只传 tone / title / icon / onPress,不再各写一份 Pressable 与色值。
 * 外观数值全部取自 @ihui/design-tokens(控件高度 / 圆角 / 图标 / 字阶 / 间距),不得在本文件写第二份真相。
 * 定位与宽度由调用方经 style 给(挂在外层 Pressable 上);按压反馈走 children render prop + 数组 style
 * (Pressable 的 style 函数形态会被 react-native-css-interop 吞掉,见 ScrollJumpButton 头注)。
 */
export type MoneyCtaTone = 'obsidian' | 'gold'

export interface MoneyCtaButtonProps {
  /** 色调:obsidian=主 CTA 实底档;gold=VIP 金档 */
  tone: MoneyCtaTone
  /** 已取词文案(调用方注入,组件不内置语种) */
  title: string
  /** 文案左侧线性图标(lucide-react-native 组件),与文案同色 */
  icon?: ComponentType<{ size?: number; color?: string }>
  onPress: () => void
  /** 无障碍名称;缺省退回 title */
  accessibilityLabel?: string
  /** 已解析主题;共享层组件由调用方显式传入,缺省默认 light */
  colorScheme?: AppThemeMode
  /** 仅用于外部布局(宽度/flex/外边距),不得用来改色 */
  style?: StyleProp<ViewStyle>
  disabled?: boolean
  testID?: string
}

export function MoneyCtaButton({
  tone,
  title,
  icon: Icon,
  onPress,
  accessibilityLabel,
  colorScheme = 'light',
  style,
  disabled = false,
  testID,
}: MoneyCtaButtonProps) {
  const tk = getTokens(colorScheme)
  const palette =
    tone === 'gold'
      ? { bg: tk.vip.gold, fg: tk.gray['800'] }
      : { bg: tk.brand.cta, fg: tk.brand.ctaForeground }

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled }}
      testID={testID}
      style={style}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.box,
            { backgroundColor: palette.bg },
            pressed ? styles.pressed : null,
            disabled ? styles.disabled : null,
          ]}
        >
          {Icon ? <Icon size={ICON_SIZES.sm} color={palette.fg} /> : null}
          <Text style={[styles.label, { color: palette.fg }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  box: {
    minHeight: rnControlHeight.medium,
    borderRadius: rnRadius.md,
    paddingHorizontal: rnSpacing.md,
    paddingVertical: rnSpacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rnSpacing.xs,
  },
  label: {
    fontSize: rnType.body.size,
    lineHeight: rnType.body.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  pressed: {
    opacity: 0.6,
  },
  disabled: {
    opacity: 0.5,
  },
})
