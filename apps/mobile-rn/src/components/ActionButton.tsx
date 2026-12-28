// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { rnSpacing } from '@ihui/design-tokens'
import type { ComponentProps } from 'react'
import { StyleSheet, type PressableStateCallbackType } from 'react-native'
import { Button } from '@ihui/ui-native'

type ButtonProps = ComponentProps<typeof Button>

interface ActionButtonProps extends Omit<ButtonProps, 'children'> {
  label: string
  /** 管理后台字段名:与 loading 同义 */
  busy?: boolean
  /** 规格面板语义档:dark/green → default, red → destructive, light → outline(仅工具条/独立控件;弹层 footer/表单取消键禁用,改显式传 variant="tertiary",R47 守门) */
  tone?: 'dark' | 'green' | 'red' | 'light'
}

/**
 * 表单/面板动作按钮唯一实现:标签 + 共享 Button。
 * 管理后台 ActionButton 与规格高级面板 ActionButton 共用这一份,
 * 不再各自包一层同名组件;尺寸默认 sm,加载态与禁用态走同一套规则。
 */
export function ActionButton({
  label,
  busy,
  tone,
  loading,
  disabled,
  variant,
  size = 'sm',
  style,
  ...rest
}: ActionButtonProps) {
  const resolvedVariant =
    variant ?? (tone === 'red' ? 'destructive' : tone === 'light' ? 'outline' : 'default')
  const resolvedStyle =
    typeof style === 'function'
      ? (state: PressableStateCallbackType) => [styles.actionBtn, style(state)]
      : [styles.actionBtn, style]
  return (
    <Button
      {...rest}
      variant={resolvedVariant}
      size={size}
      loading={loading ?? busy}
      disabled={disabled || busy}
      style={resolvedStyle}
    >
      {label}
    </Button>
  )
}

const styles = StyleSheet.create({
  actionBtn: { minWidth: rnSpacing['2xs'] * 44},
})
