'use client'

import * as React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'

/**
 * 后台分区页签条（2026-12-15 抽取，替代各分区各写一套子导航）。
 *
 * 用途：把一个分区下平级的多张后台页（主列表 / 模板 / 已发放 等）串成一条页签，
 * 解决「页面存在、但全站没有任何入口」的问题。页签走真实 URL，可直接收藏、可刷新。
 *
 * 约束：标签文案由调用方从既有 i18n 命名空间取，组件本身不引入任何新词条。
 */
export interface AdminSectionTabItem {
  href: string
  label: string
}

export function AdminSectionTabs({
  items,
  className,
}: {
  items: AdminSectionTabItem[]
  className?: string
}) {
  const pathname = usePathname()
  if (items.length < 2) return null

  return (
    <nav
      aria-label="分区页签"
      className={cn('mb-4 flex flex-wrap items-center gap-1 border-b border-border', className)}
    >
      {items.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'relative -mb-px rounded-t-md px-3 py-2 text-body transition-colors',
              active
                ? 'border-b-2 border-primary font-medium text-primary'
                : 'border-b-2 border-transparent text-muted-foreground hover:bg-accent hover:text-foreground',
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export default AdminSectionTabs