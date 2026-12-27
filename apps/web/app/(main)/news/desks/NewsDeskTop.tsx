// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

'use client'

import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { NewsDeskActions, NewsDeskNav } from '../NewsDeskNav'

interface Props {
  icon?: ReactNode
  iconClassName?: string
  title: ReactNode
  subtitle?: ReactNode
  onRefresh?: () => void
  isRefreshing?: boolean
  /** 可选的额外工具条（如信源雷达的治理入口），排在导航下方。 */
  children?: ReactNode
}

/**
 * 资讯子台统一头部：标题 + 右侧全局动作（更多频道 / 搜索 / 提醒 / 阅读档案）+ 单行导航。
 * 所有子台共用同一结构，窄栏不再把入口挤在标题行里，也不会缺少全局功能入口。
 */
export function NewsDeskTop({
  icon,
  iconClassName,
  title,
  subtitle,
  onRefresh,
  isRefreshing = false,
  children,
}: Props) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {icon ? (
            <span
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                iconClassName,
              )}
            >
              {icon}
            </span>
          ) : null}
          <div className="min-w-0">
            <h1 className="text-title font-semibold tracking-tight text-foreground">{title}</h1>
            {subtitle ? (
              <p className="mt-0.5 line-clamp-1 text-caption text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        </div>
        <NewsDeskActions onRefresh={onRefresh} isRefreshing={isRefreshing} />
      </div>
      <NewsDeskNav />
      {children ? <div className="flex flex-wrap items-center gap-1.5">{children}</div> : null}
    </>
  )
}