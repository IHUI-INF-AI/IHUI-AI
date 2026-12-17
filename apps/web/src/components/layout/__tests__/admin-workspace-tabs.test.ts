// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../../../../..')
const APP = join(REPO, 'apps/web/app/(main)')

/**
 * 工作台标签必须落到真实页面。
 *
 * 背景：`LEARN_TABS` 曾整组指向 `/admin/learn/*` 旧前缀，四个标签点进去全是 404；
 * 这属于“入口看起来有、实际不可用”，比没有入口更伤使用体验。此测试逐条校验
 * `admin-workspace-tabs.tsx` 内的站内 href，防止再次出现死标签。
 */
describe('后台工作台标签解析', () => {
  it('所有标签 href 都有对应 page.tsx', () => {
    const src = readFileSync(join(here, '../admin-workspace-tabs.tsx'), 'utf8')
    const hrefs = [...src.matchAll(/href:\s*'([^']+)'/g)]
      .map((m) => String(m[1] ?? '').split('?')[0] ?? '')
      .filter((href) => href.startsWith('/'))

    const missing = [...new Set(hrefs)].filter((href) => {
      if (href.includes('[')) return false
      return !existsSync(join(APP, href.slice(1), 'page.tsx'))
    })

    expect(missing).toEqual([])
  })


  it('后台静态子页入口全覆盖：除需参数的详情页与 401 页外，每个静态页都必须进侧栏或工作台页签', () => {
    const navSrc = readFileSync(join(here, '../admin-nav-groups.ts'), 'utf8')
    const tabSrc = readFileSync(join(here, '../admin-workspace-tabs.tsx'), 'utf8')
    const linked = new Set<string>(
      [...`${navSrc}\n${tabSrc}`.matchAll(/href:\s*'(\/admin[^']*)'/g)].map((m) =>
        String(m[1] ?? '').split('?')[0] ?? '',
      ),
    )
    // 详情页依赖列表行携带 id，403/未授权页是系统错误页，不应硬塞进业务导航。
    const EXCEPTIONS = new Set([
      '/admin/edu/student/detail',
      '/admin/edu/teacher/detail',
      '/admin/unauthorized',
    ])
    const adminRoot = join(APP, 'admin')
    const staticPages: string[] = []
    const walk = (dir: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name)
        if (entry.isDirectory()) walk(full)
        else if (entry.name === 'page.tsx') {
          const route = '/admin' + full.slice(adminRoot.length, -'/page.tsx'.length).replaceAll('\\', '/')
          if (!route.includes('[')) staticPages.push(route)
        }
      }
    }
    walk(adminRoot)
    const missing = staticPages.filter((route) => !linked.has(route) && !EXCEPTIONS.has(route))
    expect(missing).toEqual([])
  })

  it('被侧栏隐藏的后台页必须仍有工作台页签入口', () => {
    const navSrc = readFileSync(join(here, '../AdminNav.tsx'), 'utf8')
    const hiddenBlock =
      navSrc.match(/SIDEBAR_HIDDEN_GROUP_HREFS\s*=\s*new Set<string>\(\[([\s\S]*?)\]\)/)?.[1] ?? ''
    const hidden = [...hiddenBlock.matchAll(/'(\/admin[^']*)'/g)].map((m) => String(m[1] ?? ''))
    const tabSrc = readFileSync(join(here, '../admin-workspace-tabs.tsx'), 'utf8')
    const tabHrefs = new Set(
      [...tabSrc.matchAll(/href:\s*'(\/admin[^']*)'/g)].map((m) => String(m[1] ?? '')),
    )
    expect(hidden.length).toBeGreaterThan(0)
    expect(hidden.filter((href) => !tabHrefs.has(href))).toEqual([])
  })

  it('关键入口防回退：经营总览与考试管理必须保留在页签里', () => {
    const src = readFileSync(join(here, '../admin-workspace-tabs.tsx'), 'utf8')
    expect(src).toContain("href: '/admin/bi-dashboard'")
    expect(src).toContain("href: '/admin/edu/exam'")
  })
  it('关键入口防回退：生成式 UI 管理台与多语言看板必须在后台侧栏有入口', () => {
    const src = readFileSync(join(here, '../admin-nav-groups.ts'), 'utf8')
    expect(src).toContain("href: '/admin/gen-ui'")
    expect(src).toContain("href: '/admin/i18n-dashboard'")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
