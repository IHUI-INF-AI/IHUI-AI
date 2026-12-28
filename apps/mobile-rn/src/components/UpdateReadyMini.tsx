// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端「一会再说」后的轻量重启胶囊（左侧抽屉底部用户行内右侧）。
 *
 * 2026-12-18 李总纠偏：不再单独占一排做高饱和渐变方钮；改为和用户行同一行，
 * 右侧展示 RotateCw + 「立即重启」轻量胶囊（软蓝底 + 蓝前景，无渐变/无扫光/无落影）。
 * 外观参数只从 UPDATE_PROMPT.mini 取，状态来自 Web/RN 共用的 update-mini-store。
 * 注意：不要给这个 Button 传 pressedStyle —— Button 收到 pressedStyle 会把 style 变成函数，
 * 与 NativeWind 注入的 className 数组叠加后静态高度被丢弃，盒子会塌成 0 高；
 * 按压反馈沿用 Button 基座的 active:opacity-60。
 */
import * as React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { RotateCw } from 'lucide-react-native'
import { FONT_WEIGHTS, ICON_SIZES, UPDATE_PROMPT, rnSpacing } from '@ihui/design-tokens'
import { Button } from '@ihui/ui-native'
import { useUpdateMini } from '@ihui/shared/stores'
import { currentRnTheme } from '../theme/active-tokens'
import { useI18n } from '../i18n'

function MiniButton({
  onRestart,
  label,
  compact,
}: {
  onRestart: () => void
  label: string
  compact: boolean
}): React.JSX.Element {
  const mini = UPDATE_PROMPT.mini
  const dark = currentRnTheme() === 'dark'
  const fg = dark ? mini.fgDark : mini.fg
  const bg = dark ? mini.bgDark : mini.bg

  return (
    // button-exempt: 更新重启轻量胶囊:高度/圆角/底色统一由 UPDATE_PROMPT.mini 跨端契约管控
    <Button
      variant="ghost"
      size="mini"
      onPress={onRestart}
      hitSlop={{ top: rnSpacing.xs, bottom: rnSpacing.xs, left: rnSpacing.xs, right: rnSpacing.xs}}
      style={[
        styles.button,
        { backgroundColor: bg },
        compact
          ? { width: mini.compactSize, height: mini.compactSize, paddingHorizontal: 0 }
          : null,
      ]}
      accessibilityLabel={label}
      testID="update-ready-mini"
    >
      <View pointerEvents="none" style={styles.content}>
        <RotateCw size={ICON_SIZES.sm} color={fg} strokeWidth={mini.iconStroke} />
        {!compact && (
          <Text style={[styles.label, { color: fg }]} numberOfLines={1}>
            {label}
          </Text>
        )}
      </View>
    </Button>
  )
}

export function UpdateReadyMini(): React.JSX.Element | null {
  const { t } = useI18n()
  const { visible, compact, onRestart } = useUpdateMini()
  if (!visible || !onRestart) return null
  return <MiniButton onRestart={onRestart} label={t('appUpdate.restartNow')} compact={compact} />
}

const styles = StyleSheet.create({
  // button-exempt: 更新重启轻量胶囊：高度/圆角/内边距/软蓝底色统一由 UPDATE_PROMPT.mini 跨端契约管控
  button: {
    height: UPDATE_PROMPT.mini.height,
    paddingHorizontal: UPDATE_PROMPT.mini.paddingX,
    paddingVertical: 0,
    borderRadius: UPDATE_PROMPT.mini.radius,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    columnGap: UPDATE_PROMPT.mini.gap,
  },
  label: {
    fontSize: UPDATE_PROMPT.mini.fontSize,
    lineHeight: UPDATE_PROMPT.mini.fontSize + 4,
    fontWeight: FONT_WEIGHTS.medium,
  },
  // 不设按压态样式：Button 基座已带 active:opacity-60，避免函数式 style 导致盒高塌陷（见上注）。
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
