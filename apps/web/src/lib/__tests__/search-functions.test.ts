// 站内功能搜索回归锁（2026-12-25 页面体检 9.72）
// 同一 href 存在多个导航名称时，不能因先出现分组父项名称而把后登记的具体页面名搜丢。
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, it, expect } from 'vitest'
import { collectSearchableNavItems, matchFunctionEntries } from '@/lib/search-functions'
import type { NavItem } from '@/components/sidebar/types'

const icon = (() => null) as unknown as NavItem['icon']

describe('matchFunctionEntries 同地址多名称匹配', () => {
  it('同 href 的分组父项与子项，按子项名称也能命中并展示子项名称', () => {
    const parent: NavItem = { href: '/admin/shop/withdrawals', labelKey: 'group', icon }
    const child: NavItem = { href: '/admin/shop/withdrawals', labelKey: 'withdrawals', icon }
    const labels: Record<string, string> = { group: '财务管理', withdrawals: '提现管理' }
    const matches = matchFunctionEntries(
      [parent, child],
      '提现管理',
      (item) => labels[item.labelKey] ?? item.labelKey,
      24,
    )
    expect(matches).toHaveLength(1)
    expect(matches[0]?.item).toBe(child)
    expect(matches[0]?.label).toBe('提现管理')
  })

  it('真实导航清单里「提现管理」「操作日志」等后登记名称可搜到', () => {
    const zh = JSON.parse(
      readFileSync(join(__dirname, '../../../../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
    ) as { nav?: Record<string, unknown> }
    const labelOf = (item: NavItem): string => {
      if (item.dynamicLabel) return item.dynamicLabel
      let cur: unknown = zh.nav
      for (const seg of item.labelKey.split('.')) {
        if (!cur || typeof cur !== 'object') return item.labelKey
        cur = (cur as Record<string, unknown>)[seg]
      }
      return typeof cur === 'string' ? cur : item.labelKey
    }
    const all = collectSearchableNavItems()
    for (const [query, href] of [
      ['提现管理', '/admin/shop/withdrawals'],
      ['操作日志', '/admin/system/operation-logs'],
    ] as const) {
      const matches = matchFunctionEntries(all, query, labelOf, 24)
      expect(
        matches.some((m) => m.item.href === href && m.label === query),
        query,
      ).toBe(true)
    }
  })
})
