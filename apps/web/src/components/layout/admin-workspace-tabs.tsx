// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// [IHUI-AI-PROVENANCE]: 本文件为 IHUI-AI 原创代码，未经授权不得移除本声明。

'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

import { cn } from '@/lib/utils'

export interface AdminWorkspaceTab {
  href: string
  label: string
}

/** 定价工作台:总览、治理、价目维护共用一套入口,避免三套页面各挂各的。 */
export const PRICING_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/model-pricing', label: '价目总览' },
  { href: '/admin/model-pricing-console', label: '定价治理' },
  { href: '/admin/ai-pricing', label: '价目维护' },
]

/** 分析中心:经营总览、访问明细、访问趋势、统计快照统一入口。 */
export const ANALYTICS_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/bi-dashboard', label: '经营总览' },
  { href: '/admin/visit-tracking', label: '访问明细' },
  { href: '/admin/visit-trend', label: '访问趋势' },
  { href: '/admin/statistics', label: '统计快照' },
]

/** 用户中心:全部用户、会员、组织成员、VIP 记录统一入口。 */
export const USER_CENTER_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/users', label: '全部用户' },
  { href: '/admin/members', label: '会员' },
  { href: '/admin/member/users', label: '组织成员' },
  { href: '/admin/auth-user-vip', label: 'VIP 记录' },
]

export function AdminWorkspaceTabs({ items }: { items?: AdminWorkspaceTab[] }) {
  const pathname = usePathname()
  const tabs =
    items ??
    (PRICING_TABS.some((item) => item.href === pathname)
      ? PRICING_TABS
      : ANALYTICS_TABS.some((item) => item.href === pathname)
        ? ANALYTICS_TABS
        : USER_CENTER_TABS.some((item) => item.href === pathname)
          ? USER_CENTER_TABS
          : null)
  if (!tabs) return null
  return (
    <nav
      aria-label="工作台分区"
      className="border-border bg-background/95 sticky top-0 z-20 -mx-4 mb-4 overflow-x-auto border-b px-4 backdrop-blur"
    >
      <div className="flex min-w-max items-center gap-1 py-2">
        {tabs.map((item) => {
          const active = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'rounded-md px-3 py-1.5 text-label transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              {item.label}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
