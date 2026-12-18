// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { LayoutDashboard } from 'lucide-react'
import { describe, expect, it } from 'vitest'

import type { AdminNavItem } from '../admin-nav-groups'
import { groupMoreNavItems } from '../admin-nav-more-groups'

const item = (href: string): AdminNavItem => ({
  href,
  labelKey: 'dashboard',
  icon: LayoutDashboard,
  dynamicLabel: href,
})

describe('groupMoreNavItems', () => {
  it('按模块把未归组入口分节，教育/财务/AI/运维不再混在一起', () => {
    const sections = groupMoreNavItems([
      item('/admin/edu/student/levels'),
      item('/admin/finance/invoices'),
      item('/admin/relay/account-pool'),
      item('/admin/system/operation-logs'),
    ])
    expect(sections.map((s) => s.groupKey)).toEqual(['courseExam', 'finance', 'aiAgent', 'ops'])
    expect(sections.map((s) => s.items[0]?.href)).toEqual([
      '/admin/edu/student/levels',
      '/admin/finance/invoices',
      '/admin/relay/account-pool',
      '/admin/system/operation-logs',
    ])
  })

  it('未知路径进运营管理兜底，不会被丢掉', () => {
    const sections = groupMoreNavItems([item('/admin/unknown-future-page')])
    expect(sections).toHaveLength(1)
    expect(sections[0]?.groupKey).toBe('operation')
    expect(sections[0]?.items[0]?.href).toBe('/admin/unknown-future-page')
  })

  it('每条入口只出现一次，不因多个前缀规则重复', () => {
    const input = [
      item('/admin/edu/course'),
      item('/admin/exam/papers'),
      item('/admin/live/categories'),
      item('/admin/developer/api'),
      item('/admin/oauth/apps'),
      item('/admin/site-map'),
    ]
    const sections = groupMoreNavItems(input)
    const all = sections.flatMap((s) => s.items.map((i) => i.href))
    expect(all).toHaveLength(input.length)
    expect(new Set(all).size).toBe(input.length)
  })

  it('ai-cost 只落 AI 分节，不因分析规则重复出现', () => {
    const sections = groupMoreNavItems([item('/admin/ai-cost')])
    expect(sections).toHaveLength(1)
    expect(sections[0]?.groupKey).toBe('aiAgent')
  })

  it('分节顺序固定：课程考试 → 财务 → AI → 运维 → 开发 → 其他', () => {
    const sections = groupMoreNavItems([
      item('/admin/developer/api'),
      item('/admin/system/tasks'),
      item('/admin/relay/models'),
      item('/admin/orders'),
      item('/admin/edu/course'),
    ])
    expect(sections.map((s) => s.groupKey)).toEqual([
      'courseExam',
      'finance',
      'aiAgent',
      'ops',
      'developer',
    ])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
