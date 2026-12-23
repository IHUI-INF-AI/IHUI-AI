// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  COMPANY_DEPARTMENTS,
  COMPANY_PUBLIC_ASSETS,
  COMPANY_ROUTE_TOTAL,
  COMPANY_TOTAL_CAPABILITIES,
  COMPANY_TOTAL_PAGES,
  companyCapabilityCount,
  companyPageCount,
} from '@/data/company/departments'
import { COMPANY_PLAN_REGISTERED_PAGES as COMPANY_REGISTERED_PAGES } from '@ihui/shared/data/company'
import { COMPANY_DEPARTMENT_META } from '@ihui/shared/constants'
import { UI_ROUTES } from '@/lib/ui-routes.generated'

/** 全站路由表既含静态路径也含 :param 动态段;公司入口必须至少命中一种。 */
function matchesUiRoute(href: string): boolean {
  const path = href.split(/[?#]/)[0] ?? ''
  return UI_ROUTES.some((route) => {
    if (route.path === path) return true
    if (!route.param) return false
    const pattern = route.path
      .split('/')
      .map((segment) => {
        if (segment.startsWith(':')) return '[^/]+'
        if (segment === '*') return '.*'
        return segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      })
      .join('/')
    return new RegExp(`^${pattern}$`).test(path)
  })
}

describe('我的公司:部门与能力登记表', () => {
  it('10 个部门 id 唯一且与部门大厅一一对应', () => {
    expect(COMPANY_DEPARTMENTS).toHaveLength(10)
    expect(new Set(COMPANY_DEPARTMENTS.map((dept) => dept.id)).size).toBe(10)
    expect(COMPANY_DEPARTMENTS.map((dept) => dept.id)).toEqual([
      'gm',
      'edu',
      'content',
      'marketing',
      'sales',
      'finance',
      'hr',
      'tech',
      'ops',
      'cs',
    ])
  })

  it('能力总数保持在 99 项(共享数据迁移后按实际登记实数守恒)', () => {
    expect(COMPANY_TOTAL_CAPABILITIES).toBe(99)
  })

  it('部门名称与摘要逐字来自共享常量，三端不再各写一份', () => {
    expect(
      COMPANY_DEPARTMENTS.map((dept) => ({
        id: dept.id,
        name: dept.name,
        summary: dept.summary,
      })),
    ).toEqual(
      COMPANY_DEPARTMENT_META.map((dept) => ({
        id: dept.id,
        name: dept.name,
        summary: dept.summary,
      })),
    )
  })

  it('公司页展示的全站锚点与 UI_ROUTES 用户页数一致，不再沿用早期 935 条体检口径', () => {
    expect(COMPANY_ROUTE_TOTAL).toBe(UI_ROUTES.length)
    expect(UI_ROUTES.some((route) => route.path.startsWith('/sso/'))).toBe(false)
  })

  it('每个部门都有能力、有负责人、有可读摘要', () => {
    for (const dept of COMPANY_DEPARTMENTS) {
      expect(dept.name.length).toBeGreaterThan(0)
      expect(dept.lead.length).toBeGreaterThan(0)
      expect(dept.summary.length).toBeGreaterThan(0)
      expect(companyCapabilityCount(dept)).toBeGreaterThan(0)
      expect(dept.sections.length).toBeGreaterThan(0)
    }
  })

  it('每项能力都有主入口和摘要,同部门内能力名不重复', () => {
    for (const dept of COMPANY_DEPARTMENTS) {
      const names = new Set<string>()
      for (const section of dept.sections) {
        expect(section.title.length).toBeGreaterThan(0)
        for (const cap of section.capabilities) {
          expect(cap.name.length).toBeGreaterThan(0)
          expect(cap.summary.length).toBeGreaterThan(0)
          expect(cap.href.startsWith('/')).toBe(true)
          expect(names.has(cap.name)).toBe(false)
          names.add(cap.name)
          for (const page of cap.pages ?? []) {
            expect(page.name.length).toBeGreaterThan(0)
            expect(page.href.startsWith('/')).toBe(true)
            expect(page.href).not.toBe(cap.href)
          }
        }
      }
    }
  })

  it('登记页面数不超过部门涉及页面数,能力计数与明细一致', () => {
    for (const dept of COMPANY_DEPARTMENTS) {
      const registered = companyPageCount(dept)
      expect(registered).toBeGreaterThan(0)
      expect(registered).toBeLessThanOrEqual(dept.pageCount)
      expect(companyCapabilityCount(dept)).toBe(
        dept.sections.reduce((n, section) => n + section.capabilities.length, 0),
      )
    }
  })

  it('公司公共资产入口全部是站内路径', () => {
    expect(COMPANY_PUBLIC_ASSETS.length).toBeGreaterThan(0)
    for (const asset of COMPANY_PUBLIC_ASSETS) {
      expect(asset.href.startsWith('/')).toBe(true)
      expect(asset.labelKey.length).toBeGreaterThan(0)
    }
  })

  it('能力库登记入口不少于 200 个，且部门页数上界不小于登记面', () => {
    expect(COMPANY_REGISTERED_PAGES).toBeGreaterThanOrEqual(200)
    expect(COMPANY_TOTAL_PAGES).toBeGreaterThanOrEqual(COMPANY_REGISTERED_PAGES)
  })

  it('公司板块每个主入口与保留页面都能命中全站真实路由', () => {
    const hrefs = new Set<string>()
    for (const dept of COMPANY_DEPARTMENTS) {
      for (const section of dept.sections) {
        for (const cap of section.capabilities) {
          hrefs.add(cap.href)
          for (const page of cap.pages ?? []) hrefs.add(page.href)
        }
      }
    }
    const dead = [...hrefs].filter((href) => !matchesUiRoute(href))
    expect(dead).toEqual([])
  })

  it('市场部把 14 个市场入口归并为一个能力并指向插件市场', () => {
    const eco = COMPANY_DEPARTMENTS.find((dept) => dept.id === 'marketing')
      ?.sections.flatMap((section) => section.capabilities)
      .find((cap) => cap.name === '市场与能力入口')
    expect(eco?.href).toBe('/plugins')
    expect(eco?.pages?.map((page) => page.href)).toEqual([
      '/agents',
      '/ai-skills',
      '/skills/market',
      '/capability-market',
      '/app-square',
      '/apps',
      '/mcp-store',
      '/tools',
      '/models',
      '/models/pricing',
      '/spec',
      '/news/ai-world',
      '/community/plaza',
      '/connectors',
    ])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
