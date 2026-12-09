// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  COMPANY_DEPARTMENTS,
  COMPANY_PUBLIC_ASSETS,
  COMPANY_REGISTERED_PAGES,
  COMPANY_TOTAL_CAPABILITIES,
  COMPANY_TOTAL_PAGES,
  companyCapabilityCount,
  companyPageCount,
} from '@/data/company/departments'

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

  it('能力总数保持在 100 项(整合不得丢能力)', () => {
    expect(COMPANY_TOTAL_CAPABILITIES).toBe(100)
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
