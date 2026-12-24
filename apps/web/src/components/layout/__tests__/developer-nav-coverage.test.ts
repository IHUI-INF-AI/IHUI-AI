// @vitest-environment node
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { collectRoutesUnder, extractNavHrefs, resolveWebRoot } from './nav-coverage-utils'

/**
 * 开发者中心导航完整性回归锁:
 * 每个 /developer/** 子页都必须在 layout 的侧栏导航中有直达入口,
 * 避免新增子页后只能靠总览卡片或地址栏进入。
 */
describe('开发者中心侧栏导航覆盖全部子页', () => {
  const webRoot = resolveWebRoot()
  const hrefs = extractNavHrefs(path.join(webRoot, 'app/(main)/developer/layout.tsx'))
  const pages = collectRoutesUnder(webRoot, 'developer')

  it('每个开发者子页都有侧栏入口', () => {
    expect(pages.length).toBeGreaterThanOrEqual(20)
    const missing = pages.filter((route) => !hrefs.includes(route))
    expect(missing).toEqual([])
  })

  it('侧栏入口不重复且都指向 /developer 或门户页', () => {
    expect(new Set(hrefs).size).toBe(hrefs.length)
    for (const href of hrefs) {
      expect(href === '/developers' || href === '/developer' || href.startsWith('/developer/')).toBe(
        true,
      )
    }
  })
})