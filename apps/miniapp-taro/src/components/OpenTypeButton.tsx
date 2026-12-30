// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Button } from '@tarojs/components'
import type { ComponentProps } from 'react'
import { buttonVariants } from '@ihui/ui-native'

type ButtonVariantProps = NonNullable<Parameters<typeof buttonVariants>[0]>
type OpenTypeButtonProps = ComponentProps<typeof Button> & {
  size?: ButtonVariantProps['size']
  variant?: ButtonVariantProps['variant']
}

/**
 * 小程序原生 openType 能力按钮统一出口(客服/分享/头像/手机号授权等必须走微信原生 Button)。
 * 传入 size/variant 时复用 @ihui/ui-native 的同一张按钮档位表;不传时保留宿主原样(头像等非按钮壳)。
 */
export function OpenTypeButton({
  size,
  variant,
  className,
  hoverClass,
  ...props
}: OpenTypeButtonProps) {
  const styled = size !== undefined || variant !== undefined
  const cls = styled
    ? buttonVariants({
        size,
        variant,
        className: ['ui-opentype-btn', className].filter(Boolean).join(' '),
      })
    : className
  const resolvedHoverClass = hoverClass ?? (styled ? 'opacity-60' : undefined)
  return (
    <Button
      {...props}
      className={cls}
      {...(resolvedHoverClass ? { hoverClass: resolvedHoverClass } : {})}
    />
  )
}

export default OpenTypeButton
