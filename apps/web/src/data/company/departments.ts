// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 部门能力数据的 web 薄壳（2026-12-14）。
 *
 * 唯一的组织结构与能力文本已下沉到 `@ihui/shared/data/company`（RN「我的公司」
 * 与 Web 公司大厅读同一份）；本文件只做两件 web 独有的事：
 *  1. 把 shared 的 `iconName` 字符串映射成 lucide 组件（`icon` 字段）；
 *  2. 按 href 从侧栏导航取图标（`companyIcon`，能力卡用它，不复制第二份图标清单）。
 *
 * 因此改名、改摘要、加能力都只改 shared 一处，Web 与 App 同时生效。
 */

import {
  Building2,
  Code2,
  GraduationCap,
  LifeBuoy,
  Megaphone,
  Newspaper,
  Radio,
  ShoppingBag,
  UsersRound,
  Wallet,
} from 'lucide-react'

import {
  COMPANY_PLAN_DEPARTMENTS,
  COMPANY_PLAN_TOTAL_CAPABILITIES,
  COMPANY_PLAN_TOTAL_PAGES,
  companyPlanCapabilityCount,
  companyPlanDepartment,
  companyPlanPageCount,
  type CompanyCapability,
  type CompanyPageLink,
  type CompanyPlanDepartment,
  type CompanySection,
} from '@ihui/shared/data/company'

import { DOMAIN_HUB_GROUPS, NAV_GROUPS, flattenNavItems } from '@/components/sidebar/nav-data'
import type { NavItem } from '@/components/sidebar/types'
import { UI_ROUTES } from '@/lib/ui-routes.generated'

export type { CompanyCapability, CompanyPageLink, CompanySection }
export { COMPANY_PUBLIC_ASSETS } from '@ihui/shared/data/company'

/** 与侧边栏同源的图标类型：只约定 className，避免第二套图标契约。 */
export type CompanyIcon = NavItem['icon']

const ICON_BY_NAME: Record<string, CompanyIcon> = {
  Building2,
  Code2,
  GraduationCap,
  LifeBuoy,
  Megaphone,
  Newspaper,
  Radio,
  ShoppingBag,
  UsersRound,
  Wallet,
}

export interface CompanyDepartment extends Omit<CompanyPlanDepartment, 'iconName'> {
  icon: CompanyIcon
}

/** 兜底图标必须是非空常量：`Record` 索引在 noUncheckedIndexedAccess 下全是 undefined，直接取会造出「可能没有图标」的部门。 */
const FALLBACK_DEPARTMENT_ICON: CompanyIcon = Building2

/** 现有导航全量索引：用于按 href 取图标，不复制第二份图标清单。 */
const NAV_INDEX: Map<string, NavItem> = (() => {
  const map = new Map<string, NavItem>()
  for (const group of [...NAV_GROUPS, ...DOMAIN_HUB_GROUPS]) {
    for (const item of flattenNavItems(group.items)) {
      if (!map.has(item.href)) map.set(item.href, item)
    }
  }
  return map
})()

export function companyIcon(href: string, fallback: CompanyIcon): CompanyIcon {
  return NAV_INDEX.get(href)?.icon ?? fallback
}

export const COMPANY_DEPARTMENTS: CompanyDepartment[] = COMPANY_PLAN_DEPARTMENTS.map((dept) => ({
  ...dept,
  icon: ICON_BY_NAME[dept.iconName] ?? FALLBACK_DEPARTMENT_ICON,
}))

export function companyDepartment(id: string): CompanyDepartment | undefined {
  const plan = companyPlanDepartment(id)
  if (!plan) return undefined
  return COMPANY_DEPARTMENTS.find((d) => d.id === plan.id)
}

export const companyCapabilityCount = companyPlanCapabilityCount
export const companyPageCount = companyPlanPageCount
export const COMPANY_TOTAL_CAPABILITIES = COMPANY_PLAN_TOTAL_CAPABILITIES
export const COMPANY_TOTAL_PAGES = COMPANY_PLAN_TOTAL_PAGES
export { COMPANY_PLAN_REGISTERED_PAGES as COMPANY_REGISTERED_PAGES } from '@ihui/shared/data/company'

/**
 * 用户页总数：直接取当前 `ui-routes.generated.ts` 的真实条数。
 * 2026-12-14 修存量红：原写死 991，路由表缩减后与 UI_ROUTES 不一致，
 * 单测「全站锚点与用户页数一致」实测 991≠896 一直红；改为派生后随路由表自动对。
 */
export const COMPANY_ROUTE_TOTAL = UI_ROUTES.length
