// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { Loader2 } from 'lucide-react'
import { cn } from '../lib/utils'

export type LoadingVariant = 'spinner' | 'skeleton' | 'dots'
export type LoadingSize = 'sm' | 'md' | 'lg'

export interface LoadingProps {
  variant?: LoadingVariant
  size?: LoadingSize
  className?: string
  text?: string
  /** 只输出旋转图标本体（无外层布局 div），用于按钮内/自定义栈式排版的加载态；字色由调用方 className 或父级决定 */
  iconOnly?: boolean
  /** 仅 iconOnly：尊重系统「减少动态效果」偏好，输出 motion-safe:animate-spin 而非常转 */
  motionSafe?: boolean
  /** 仅 iconOnly：透传测试标识 */
  'data-testid'?: string
  /** 仅 iconOnly：提供可读名称时不再 aria-hidden */
  'aria-label'?: string
}

const SIZE_CLASS: Record<LoadingSize, string> = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-10 w-10',
}

/**
 * 加载态唯一实现（Web / 浏览器扩展共用）：spinner / skeleton / dots 三型。
 * 业务侧只用 variant/size/text 组合，不再各自拼 Loader2 旋转或骨屏占位。
 */
export function Loading({
  variant = 'spinner',
  size = 'md',
  className,
  text,
  iconOnly = false,
  motionSafe = false,
  'data-testid': testId,
  'aria-label': ariaLabel,
}: LoadingProps) {
  if (iconOnly) {
    return (
      <Loader2
        data-testid={testId}
        aria-label={ariaLabel}
        aria-hidden={ariaLabel ? undefined : true}
        className={cn(motionSafe ? 'motion-safe:animate-spin' : 'animate-spin', SIZE_CLASS[size], className)}
      />
    )
  }

  if (variant === 'skeleton') {
    return (
      <div className={cn('w-full space-y-2', className)}>
        <div className="h-4 w-3/4 animate-pulse rounded-xs bg-muted" />
        <div className="h-4 w-1/2 animate-pulse rounded-xs bg-muted" />
        <div className="h-4 w-2/3 animate-pulse rounded-xs bg-muted" />
      </div>
    )
  }

  if (variant === 'dots') {
    const dotSize = size === 'sm' ? 'h-1.5 w-1.5' : size === 'lg' ? 'h-3 w-3' : 'h-2 w-2'
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <div className="flex items-center gap-1">
          {[0, 1, 2].map((i) => (
            <span
              key={`dot-${i}`}
              className={cn('animate-bounce rounded-2xl bg-current', dotSize)}
              style={{ animationDelay: `${i * 0.15}s` }}
            />
          ))}
        </div>
        {text && <span className="text-body text-muted-foreground">{text}</span>}
      </div>
    )
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <Loader2 aria-hidden="true" className={cn('animate-spin text-muted-foreground', SIZE_CLASS[size])} />
      {text && <span className="text-body text-muted-foreground">{text}</span>}
    </div>
  )
}
