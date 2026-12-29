// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * RN 端统一关闭按钮 —— 与 Web 端 @ihui/ui-react 的 CloseButton 同语义、同尺寸源。
 *
 * 尺寸与图标严格取 @ihui/design-tokens 的 ICON_BUTTON_SIZES 五档(24/28/32/36/40),
 * 默认 32×32 + 16px 图标(close-button.ts 的规范值);颜色由 theme tone 决定:
 * - muted(默认):亮/暗底通用弱化前景色
 * - primary:标题栏正文前景色
 * - onDark:图片/视频查看器等深色遮罩上使用白字
 * - overlay:图片/视频弹层上的半透明白底关闭钮(继承 Button overlay-soft)
 *
 * 交互、按压反馈、禁用态与无障碍角色全部继承共享 Button(variant="icon-muted" / overlay-soft)。
 */
import { X } from 'lucide-react-native'
import {
  ICON_SIZES,
  rnCssLight,
  rnDarkTokens,
  rnLightTokens,
  type CloseButtonSize,
} from '@ihui/design-tokens'
export type { CloseButtonSize } from '@ihui/design-tokens'
import { Button, type ButtonProps } from './button'
import { useAppColorScheme } from './color-scheme'

export type CloseButtonTone = 'muted' | 'primary' | 'onDark' | 'overlay'

export interface CloseButtonProps extends Omit<
  ButtonProps,
  'children' | 'size' | 'variant' | 'accessibilityLabel'
> {
  /** 容器档位(与图标按钮五档同源),默认 sm=32×32 */
  size?: CloseButtonSize
  /** 前景色调,默认 muted */
  tone?: CloseButtonTone
  /** 无障碍名称(必填,由调用方传本地化后的"关闭"文案) */
  accessibilityLabel: string
}

const CLOSE_BUTTON_SIZE_CLASS: Record<CloseButtonSize, NonNullable<ButtonProps['size']>> = {
  '3xs': 'icon-3xs',
  '2xs': 'icon-2xs',
  sm: 'icon-sm',
  lg: 'icon-lg',
  xl: 'icon-xl',
}

export function CloseButton({
  size = 'sm',
  tone = 'muted',
  accessibilityLabel,
  ...rest
}: CloseButtonProps): React.JSX.Element {
  const scheme = useAppColorScheme()
  const tk = scheme === 'dark' ? rnDarkTokens : rnLightTokens
  const color =
    tone === 'overlay'
      ? rnCssLight.white98
      : tone === 'onDark'
        ? rnCssLight.white95
        : tone === 'primary'
          ? tk.text.primary
          : tk.text.secondary

  return (
    <Button
      {...rest}
      variant={tone === 'overlay' ? 'overlay-soft' : 'icon-muted'}
      size={CLOSE_BUTTON_SIZE_CLASS[size]}
      accessibilityLabel={accessibilityLabel}
    >
      <X
        size={size === '3xs' ? ICON_SIZES.sm : size === 'xl' ? ICON_SIZES.xl : ICON_SIZES.md}
        color={color}
        strokeWidth={2}
      />
    </Button>
  )
}
