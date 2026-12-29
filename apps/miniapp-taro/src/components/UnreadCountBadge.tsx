// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import type { CSSProperties } from 'react'
import { Text, View } from '@tarojs/components'
import {
  UNREAD_BADGE_STYLE,
  formatUnreadBadgeText,
} from '@ihui/shared/ui/unread-badge-spec'
import { toUnit } from '@/utils/rpx'

const S = UNREAD_BADGE_STYLE

const BADGE_BOX: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minWidth: toUnit(S.minWidth),
  height: toUnit(S.height),
  paddingLeft: toUnit(S.paddingX),
  paddingRight: toUnit(S.paddingX),
  borderRadius: toUnit(S.radius),
  backgroundColor: S.red,
  boxSizing: 'border-box',
}

const BADGE_TEXT: CSSProperties = {
  color: S.text,
  fontSize: toUnit(S.fontSize),
  lineHeight: S.lineHeight,
  fontWeight: S.fontWeight,
  fontVariantNumeric: 'tabular-nums',
}

/**
 * 小程序未读数字角标唯一组件（2026-12-25 全站未读角标收口）。
 *
 * 与 Web `@ihui/ui-react`、RN `@ihui/ui-native` 的 `UnreadCountBadge` 共用
 * `UNREAD_BADGE_STYLE` 与 `formatUnreadBadgeText`；几何经 `toUnit` 换算 rpx，
 * 调用方只通过 `className` 叠加外边距等布局，不覆盖视觉值。
 */
export function UnreadCountBadge({
  count,
  className,
}: {
  count: number
  className?: string
}) {
  const text = formatUnreadBadgeText(count)
  if (!text) return null
  return (
    <View className={className} style={BADGE_BOX}>
      <Text style={BADGE_TEXT}>{text}</Text>
    </View>
  )
}

export default UnreadCountBadge