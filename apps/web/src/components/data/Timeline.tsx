// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import * as React from 'react'
import { cn } from '@/lib/utils'
import { TapTarget } from '@ihui/ui-react'

export interface TimelineItem {
  /** 列表数据自带的稳定 id;没有时退回标题+序号,避免同标题多条记录 key 冲突。 */
  id?: string
  title: string
  description?: string
  time?: string
  icon?: React.ComponentType<{ className?: string }>
  color?: string
  /** 行主体点击回调(通知时间线点击看全文);行尾 action 槽仍保持独立可点。 */
  onClick?: () => void
  /** D195 行尾操作槽(时间线视图也要能撤销一次状态迁移,不能只在列表视图可达) */
  action?: React.ReactNode
}

interface TimelineProps {
  items: TimelineItem[]
  mode?: 'left' | 'right' | 'alternate'
  className?: string
}

export function Timeline({ items, mode = 'left', className }: TimelineProps) {
  return (
    <div className={cn('relative', className)}>
      <div
        className={cn(
          'absolute top-0 bottom-0 w-px bg-line-container',
          mode === 'left' && 'left-3',
          mode === 'right' && 'right-3',
        )}
      />
      <div className="space-y-4">
        {items.map((item, index) => {
          const Icon = item.icon
          const clickable = typeof item.onClick === 'function'
          return (
            <div
              key={item.id ?? `${item.title}-${index}`}
              className={cn('relative flex gap-3', mode === 'right' && 'flex-row-reverse')}
            >
              <div
                className={cn(
                  'z-10 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ring-2 ring-background',
                )}
                style={{ backgroundColor: item.color ?? 'var(--primary)' }}
              >
                {Icon && <Icon className="h-3 w-3 text-white" />}
              </div>
              <TapTarget asChild><div
                className={cn(
                  'flex-1 min-w-0 pt-0.5',
                  mode === 'right' && 'text-right',
                  clickable && 'group',
                )}
                role={clickable ? 'button' : undefined}
                tabIndex={clickable ? 0 : undefined}
                onClick={
                  clickable
                    ? (event: React.MouseEvent<HTMLDivElement>) => {
                        if ((event.target as HTMLElement).closest('button,a')) return
                        item.onClick?.()
                      }
                    : undefined
                }
                onKeyDown={
                  clickable
                    ? (event: React.KeyboardEvent<HTMLDivElement>) => {
                        if (event.target !== event.currentTarget) return
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          item.onClick?.()
                        }
                      }
                    : undefined
                }
              >
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      'text-body font-medium',
                      clickable && 'transition-colors group-hover:text-primary',
                    )}
                  >
                    {item.title}
                  </span>
                  {item.time && (
                    <span className="text-label text-muted-foreground">{item.time}</span>
                  )}
                  {item.action && <div className="ml-auto shrink-0">{item.action}</div>}
                </div>
                {item.description && (
                  <p className="mt-0.5 text-body text-muted-foreground">{item.description}</p>
                )}
              </div></TapTarget>
            </div>
          )
        })}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
