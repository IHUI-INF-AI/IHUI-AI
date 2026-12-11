// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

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

/** 健康检查:系统后端与 AI 供应商状态统一入口,排障时不用在两页之间猜。 */
export const HEALTH_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/backend-health', label: '系统健康' },
  { href: '/admin/providers-health', label: '供应商健康' },
]

/** 行为分析:事件统计与观看记录统一入口。 */
export const BEHAVIOR_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/behavior-analytics', label: '行为分析' },
  { href: '/admin/behavior', label: '观看记录' },
]

/** 教育中心:教育总览、教育设置、AI 经验学习统一入口。 */
export const EDU_TABS: AdminWorkspaceTab[] = [
  { href: '/admin/edu', label: '教育总览' },
  { href: '/admin/edu-settings', label: '教育设置' },
  { href: '/admin/meta-learner', label: '经验学习' },
]

const WORKSPACES: AdminWorkspaceTab[][] = [
  PRICING_TABS,
  ANALYTICS_TABS,
  USER_CENTER_TABS,
  HEALTH_TABS,
  BEHAVIOR_TABS,
  EDU_TABS,
]

export function AdminWorkspaceTabs({ items }: { items?: AdminWorkspaceTab[] }) {
  const pathname = usePathname()
  const tabs = items ?? WORKSPACES.find((group) => group.some((item) => item.href === pathname))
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
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
