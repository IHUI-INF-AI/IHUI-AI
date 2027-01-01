// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { Trash2 } from 'lucide-react'
import { Button, Loading } from '@ihui/ui-react'
import { ICON_BUTTON_SIZES, type IconButtonTierName } from '@ihui/design-tokens'
import { cn } from '@/lib/utils'

type ButtonProps = ComponentProps<typeof Button>
const ICON_DELETE_BUTTON_SIZE: Record<IconButtonTierName, ButtonProps['size']> = {
  xs: 'icon-xs',
  sm: 'icon',
  lg: 'icon-lg',
  xl: 'icon-xl',
}
type IconProps = Omit<ComponentProps<typeof Trash2>, 'className'> & {
  [key: `data-${string}`]: string | number | boolean | undefined
}

function DeleteGlyph({
  loading,
  iconClassName,
  loadingIconClassName,
  iconProps,
}: {
  loading: boolean
  iconClassName?: string | null
  loadingIconClassName?: string
  iconProps?: IconProps
}) {
  return loading ? (
    <Loading
      iconOnly
      size="sm"
      className={loadingIconClassName ?? iconClassName ?? undefined}
    />
  ) : (
    <Trash2 {...iconProps} className={iconClassName ?? undefined} />
  )
}

interface RowDeleteButtonProps extends Omit<ButtonProps, 'variant' | 'size'> {
  /** 图标尺寸类名；传 null 可保留原按钮无图标类名的外观。 */
  iconClassName?: string | null
  /** 透传给垃圾桶图标的其它无障碍等属性。 */
  iconProps?: IconProps
  size?: ButtonProps['size']
  variant?: ButtonProps['variant']
  /** danger 追加红色危险态（默认）；default 完全沿用调用方原有类名。 */
  tone?: 'danger' | 'default'
  /** 加载中时用旋转图标替换垃圾桶图标，按钮文案与禁用态保持不变。 */
  loading?: boolean
  /** 加载图标类名；缺省沿用 iconClassName。 */
  loadingIconClassName?: string
}

/**
 * 列表行内统一的删除按钮：默认幽灵小按钮 + 红色垃圾桶图标，保留调用方原有事件、禁用态与无障碍属性。
 * 文案型删除按钮传入 children 时图标在前、文案在后，与原有排版一致。
 */
export function RowDeleteButton({
  className,
  iconClassName = 'h-4 w-4',
  iconProps,
  children,
  size = 'sm',
  variant = 'ghost',
  tone = 'danger',
  loading = false,
  loadingIconClassName,
  ...props
}: RowDeleteButtonProps) {
  return (
    <Button
      variant={variant}
      size={size}
      className={cn(tone === 'danger' && 'text-destructive hover:text-destructive', className)}
      {...props}
    >
      <DeleteGlyph
        loading={loading}
        iconClassName={iconClassName}
        loadingIconClassName={loadingIconClassName}
        iconProps={iconProps}
      />
      {children}
    </Button>
  )
}

interface IconDeleteButtonProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'children'
> {
  /** 默认原生 button；传 tap 使用带触控反馈的 TapTarget，原有外观类名原样保留。 */
  as?: 'button' | 'tap'
  /** 图标按钮尺寸档：传入后容器与图标统一走共享尺寸令牌，不再由调用方手写 p-*。 */
  size?: IconButtonTierName
  iconClassName?: string | null
  iconProps?: IconProps
  loading?: boolean
  loadingIconClassName?: string
  children?: ReactNode
}

/**
 * 行内图标型删除按钮：保留原生 button 或 TapTarget 的承载方式，统一垃圾桶/加载图标切换。
 * 不追加按钮外观类名，调用方原有 className、事件、禁用态与无障碍属性全部原样透传。
 */
export function IconDeleteButton({
  as,
  className,
  size,
  iconClassName,
  iconProps,
  loading = false,
  loadingIconClassName,
  children,
  type = 'button',
  ...props
}: IconDeleteButtonProps) {
  // `as` 保留为兼容入参：IconDeleteButton 的两种历史承载已统一收编到共享 Button。
  void as
  const tier = size ? ICON_BUTTON_SIZES[size] : null
  const effectiveIconClass = iconClassName ?? tier?.icon ?? 'h-4 w-4'
  const effectiveLoadingIconClass = loadingIconClassName ?? effectiveIconClass
  return (
    <Button
      variant="icon-muted"
      size={size ? ICON_DELETE_BUTTON_SIZE[size] : 'auto'}
      type={type}
      className={className}
      {...props}
    >
      <DeleteGlyph
        loading={loading}
        iconClassName={effectiveIconClass}
        loadingIconClassName={effectiveLoadingIconClass}
        iconProps={iconProps}
      />
      {children}
    </Button>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠