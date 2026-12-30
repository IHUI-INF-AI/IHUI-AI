// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { Text, type AccessibilityState } from 'react-native'
import type { AppIcon } from '@ihui/types'
import { NAVBAR_ACTION_GLYPH_PX } from '@ihui/shared/ui/navbar-spec'
import { Button } from '@ihui/ui-native'
import { getTokens, type AppThemeMode } from '../theme/tokens'

interface HeaderIconButtonProps {
  icon: AppIcon | string
  onPress: () => void
  accessibilityLabel: string
  accessibilityState?: AccessibilityState
  disabled?: boolean
  colorScheme: AppThemeMode
  testID?: string
}

/** 页头右侧图标动作统一按钮：透明底、无描边，尺寸与图标墨迹取共享档位。 */
export function HeaderIconButton({
  icon: Icon,
  onPress,
  accessibilityLabel,
  accessibilityState,
  disabled,
  colorScheme,
  testID,
}: HeaderIconButtonProps) {
  const tk = getTokens(colorScheme)
  return (
    <Button
      variant="icon-muted"
      size="icon-lg"
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      testID={testID}
      hitSlop={8}
    >
      {typeof Icon === 'string' ? (
        <Text style={{ fontSize: NAVBAR_ACTION_GLYPH_PX, color: tk.text.medium }}>{Icon}</Text>
      ) : (
        <Icon size={NAVBAR_ACTION_GLYPH_PX} color={tk.text.medium} />
      )}
    </Button>
  )
}