// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 「全部功能」补录清单回归锁（2026-12-24 页面体检整改 · 第 1 批 目录归一）
// 钉住三件事：① 补录分组非空且每条都有展示名；② 组内/组间 href 不重复，也不与既有导航清单重复；
// ③ 每个 href 都是真实存在的页面路由（UI_ROUTES），避免补录出一批死链。
import { describe, it, expect } from 'vitest'
import {
  ALL_EXTRA_FEATURE_GROUPS,
  ALL_NAV_HREFS,
  flattenNavItems,
} from '@/components/sidebar/nav-data'
import { UI_ROUTES } from '@/lib/ui-routes.generated'

describe('全部功能 · 补录清单（ALL_EXTRA_FEATURE_GROUPS）', () => {
  const items = ALL_EXTRA_FEATURE_GROUPS.flatMap((g) => g.items)

  it('至少补录 4 个分组，且每个分组都有直显名', () => {
    expect(ALL_EXTRA_FEATURE_GROUPS.length).toBeGreaterThanOrEqual(4)
    for (const g of ALL_EXTRA_FEATURE_GROUPS) {
      expect(g.labelText.length).toBeGreaterThan(0)
      expect(g.items.length).toBeGreaterThan(0)
    }
  })

  it('每条都有 dynamicLabel（展示与搜索不依赖新增词条）', () => {
    for (const item of items) {
      expect(item.dynamicLabel, item.href).toBeTruthy()
    }
  })

  it('组内与跨组 href 不重复，也不与既有导航清单撞车', () => {
    const hrefs = items.map((i) => i.href)
    expect(new Set(hrefs).size).toBe(hrefs.length)
    const navHrefs = new Set(ALL_NAV_HREFS)
    for (const href of hrefs) expect(navHrefs.has(href), `${href} 已在既有 nav 清单里`).toBe(false)
    // 扁平化后仍不重复
    const flat = flattenNavItems(items).map((i) => i.href)
    expect(new Set(flat).size).toBe(flat.length)
  })

  it('每个 href 都是真实页面路由（不存在死链）', () => {
    const routes = new Set(UI_ROUTES.map((r) => r.path))
    for (const item of items) expect(routes.has(item.href), `${item.href} 不存在于 UI_ROUTES`).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
