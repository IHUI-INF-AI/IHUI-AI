// @vitest-environment node
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import { collectRoutesUnder, extractNavHrefs, resolveWebRoot } from './nav-coverage-utils'

/**
 * 模型中心导航完整性回归锁:
 * 每个 /models/** 子页都必须在 models/layout.tsx 的侧栏导航中有直达入口。
 */
describe('模型中心侧栏导航覆盖全部子页', () => {
  const webRoot = resolveWebRoot()
  const hrefs = extractNavHrefs(path.join(webRoot, 'app/(main)/models/layout.tsx'))
  const pages = collectRoutesUnder(webRoot, 'models')

  it('每个模型中心子页都有侧栏入口', () => {
    // 2026-12-24 体检 9.56 已删除重复的 /models/contact（统一走全站 /contact），现存 8 个子页
    expect(pages.length).toBeGreaterThanOrEqual(8)
    const missing = pages.filter((route) => !hrefs.includes(route))
    expect(missing).toEqual([])
  })

  it('重复的 /models/contact 旧页不得回潮，侧栏联系入口统一指向 /contact', () => {
    expect(pages).not.toContain('/models/contact')
    expect(hrefs).not.toContain('/models/contact')
    expect(hrefs).toContain('/contact')
  })

  it('侧栏入口不重复且只指向模型中心、可用渠道、全站联系页或开发者密钥文档', () => {
    expect(new Set(hrefs).size).toBe(hrefs.length)
    for (const href of hrefs) {
      expect(
        href === '/models' ||
          href === '/available-channels' ||
          href === '/contact' ||
          href.startsWith('/models/') ||
          href === '/developer/relay/keys' ||
          href === '/developer/api-docs',
      ).toBe(true)
    }
  })
})
