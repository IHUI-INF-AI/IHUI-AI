// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  COMPANY_DEPARTMENT_META,
  type CompanyDepartmentId,
} from '../../constants/company-departments'
import {
  COMPANY_PLAN_TOTAL_CAPABILITIES,
  COMPANY_PLAN_TOTAL_PAGES,
  COMPANY_PLAN_REGISTERED_PAGES,
  COMPANY_PUBLIC_ASSETS,
} from '../../data/company'
import {
  buildCompanyOpsCatalog,
  COMPANY_OPS_DEPARTMENT_GUIDE,
  COMPANY_OPS_DEPARTMENT_NAMES,
  searchCompanyOpsCatalog,
} from '../company-ops'

describe('company-ops 总管运营目录', () => {
  const catalog = buildCompanyOpsCatalog()

  it('十个部门与共享数据同源，不丢能力也不重复编号', () => {
    expect(catalog.departments.map((dept) => dept.id)).toEqual(
      COMPANY_DEPARTMENT_META.map((dept) => dept.id),
    )
    expect(catalog.totals).toEqual({
      departments: 10,
      capabilities: COMPANY_PLAN_TOTAL_CAPABILITIES,
      registeredPages: COMPANY_PLAN_REGISTERED_PAGES,
      listedPages: COMPANY_PLAN_TOTAL_PAGES,
    })
    const ids = catalog.departments.flatMap((dept) =>
      dept.sections.flatMap((section) => section.capabilities.map((item) => item.id)),
    )
    expect(ids).toHaveLength(COMPANY_PLAN_TOTAL_CAPABILITIES)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('公共资源与公司页同源进入总管目录，不漏入口也不带空名称', () => {
    expect(catalog.publicAssets).toHaveLength(COMPANY_PUBLIC_ASSETS.length)
    expect(catalog.publicAssets.map((item) => item.href)).toEqual(
      COMPANY_PUBLIC_ASSETS.map((item) => item.href),
    )
    for (const asset of catalog.publicAssets) {
      expect(asset.name.length).toBeGreaterThan(0)
      expect(asset.labelKey.length).toBeGreaterThan(0)
      expect(asset.href.startsWith('/')).toBe(true)
    }
    expect(catalog.publicAssets.some((item) => item.name === '全部功能')).toBe(true)
  })

  it('每个部门都有可执行的工具通道，且部门名与元数据一致', () => {
    for (const meta of COMPANY_DEPARTMENT_META) {
      expect(COMPANY_OPS_DEPARTMENT_NAMES[meta.id]).toBe(meta.name)
      const guide = COMPANY_OPS_DEPARTMENT_GUIDE[meta.id as CompanyDepartmentId]
      expect(guide.packs.length).toBeGreaterThan(0)
      expect(guide.tools.length).toBeGreaterThan(0)
      expect(guide.note.length).toBeGreaterThan(8)
    }
    const department = catalog.departments.find((item) => item.id === 'finance')
    expect(department?.capabilityCount).toBeGreaterThan(0)
    expect(department?.execution.packs).toContain('business')
  })

  it('按部门筛选支持 id、中文名与代号，关键词检索可多词同时命中', () => {
    const finance = searchCompanyOpsCatalog(catalog, { department: '财务', limit: 100 })
    expect(finance.total).toBeGreaterThan(0)
    expect(finance.total).toBeLessThan(COMPANY_PLAN_TOTAL_CAPABILITIES)
    expect(finance.items.every((item) => item.departmentId === 'finance')).toBe(true)

    const byCode = searchCompanyOpsCatalog(catalog, { department: 'finance', limit: 100 })
    expect(byCode.total).toBe(finance.total)

    const declared = searchCompanyOpsCatalog(catalog, { query: '账套 申报', limit: 100 })
    expect(declared.total).toBeGreaterThan(0)
    expect(
      declared.items.some((item) => item.name === '账套与申报' && item.summary.includes('申报')),
    ).toBe(true)

    const bank = searchCompanyOpsCatalog(catalog, { query: '银行 流水', limit: 100 })
    expect(bank.total).toBeGreaterThan(0)
    expect(bank.items.every((item) => item.departmentId === 'finance')).toBe(true)
    expect(bank.total).toBeLessThanOrEqual(finance.total)
  })

  it('分页参数收敛到 1-100，偏移越界返回空列表且保留总数', () => {
    const first = searchCompanyOpsCatalog(catalog, { limit: 0, offset: -5 })
    expect(first.limit).toBe(1)
    expect(first.offset).toBe(0)
    expect(first.items).toHaveLength(1)

    const capped = searchCompanyOpsCatalog(catalog, { limit: 999 })
    expect(capped.limit).toBe(100)

    const tail = searchCompanyOpsCatalog(catalog, {
      limit: 5,
      offset: COMPANY_PLAN_TOTAL_CAPABILITIES + 10,
    })
    expect(tail.total).toBe(COMPANY_PLAN_TOTAL_CAPABILITIES)
    expect(tail.items).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
