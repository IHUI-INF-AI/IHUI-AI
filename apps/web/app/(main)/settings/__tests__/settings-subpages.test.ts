import { describe, expect, it } from 'vitest'

import { NAV_GROUPS, SUB_PAGE_GROUP_KEYS, SUB_PAGES } from '../helpers'

describe('设置中心「全部设置」分组', () => {
  it('覆盖侧栏全部设置子页且不重复', () => {
    const navHrefs = NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href)).filter(
      (href) => href !== '/settings',
    )
    const subHrefs = SUB_PAGES.map((item) => item.href)

    expect(new Set(subHrefs).size).toBe(subHrefs.length)
    for (const href of navHrefs) expect(subHrefs).toContain(href)
    expect(subHrefs).toContain('/user/profile')
  })

  it('每个入口归属有效分组且分组均有内容', () => {
    const groupKeys = new Set<string>(SUB_PAGE_GROUP_KEYS)
    for (const item of SUB_PAGES) expect(groupKeys.has(item.groupKey)).toBe(true)
    for (const key of SUB_PAGE_GROUP_KEYS) {
      expect(SUB_PAGES.some((item) => item.groupKey === key)).toBe(true)
    }
  })
})
