// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { StyleProp, TextStyle, ViewStyle } from 'react-native'
import { FONT_WEIGHTS, rnType } from '@ihui/design-tokens'
import {
  UNREAD_BADGE_STYLE,
  formatUnreadBadgeText,
} from '@ihui/shared/ui/unread-badge-spec'
import { Text, View } from './rn'

const S = UNREAD_BADGE_STYLE

/**
 * RN 未读数字角标唯一组件（2026-12-25 全站未读角标收口）。
 *
 * 与 Web `@ihui/ui-react` 的 `UnreadCountBadge` 共用 `@ihui/shared/ui/unread-badge-spec`
 * 的 `UNREAD_BADGE_STYLE` 与 `formatUnreadBadgeText`：16px 高、最小宽 16、左右 4px、
 * 圆角 6、red-500 #EF4444、10px/600 白字、1–999 原样、>999 显示 999+。
 * 跨端差异只在承载方式：Web 用 CSS/内联样式，RN 用原生样式对象；
 * RN 的 `lineHeight` 取字阶 token（10/12）避免安卓裁字，不另写字号字重。
 * 外观覆盖（定位、外边距、主题反色）只允许通过 `style`/`textStyle` 叠加。
 */
export interface UnreadCountBadgeProps {
  /** 未读数；0、负数、非有限值不渲染。 */
  count: number
  /** 只叠加定位/外边距等布局，不覆盖共享视觉值。 */
  style?: StyleProp<ViewStyle>
  /** 特殊底色（如选中页签反色）才允许覆盖字色。 */
  textStyle?: StyleProp<TextStyle>
  testID?: string
  accessibilityLabel?: string
}

const BADGE_BOX: ViewStyle = {
  minWidth: S.minWidth,
  height: S.height,
  paddingHorizontal: S.paddingX,
  borderRadius: S.radius,
  backgroundColor: S.red,
  alignItems: 'center',
  justifyContent: 'center',
}

const BADGE_TEXT: TextStyle = {
  color: S.text,
  fontSize: S.fontSize,
  lineHeight: rnType.badge.lineHeight,
  fontWeight: FONT_WEIGHTS.semibold,
  fontVariant: ['tabular-nums'],
}

export function UnreadCountBadge({
  count,
  style,
  textStyle,
  testID,
  accessibilityLabel,
}: UnreadCountBadgeProps) {
  const text = formatUnreadBadgeText(count)
  if (!text) return null
  return (
    <View
      style={[BADGE_BOX, style]}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
    >
      <Text style={[BADGE_TEXT, textStyle]}>{text}</Text>
    </View>
  )
}