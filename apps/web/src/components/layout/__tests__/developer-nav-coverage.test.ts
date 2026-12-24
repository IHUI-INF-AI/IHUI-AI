// @vitest-environment node
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * 开发者中心导航完整性回归锁:
 * 每个 /developer/** 子页都必须在 layout 的侧栏导航中有直达入口,
 * 避免新增子页后只能靠总览卡片或地址栏进入。
 */
function resolveWebRoot(): string {
  for (const c of [process.cwd(), path.resolve(process.cwd(), 'apps/web')]) {
    if (existsSync(path.join(c, 'app/(main)/developer/layout.tsx'))) return c
  }
  throw new Error(`未能从 cwd=${process.cwd()} 定位 apps/web 根`)
}

function collectDeveloperPages(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name === '__tests__' || entry.name === 'node_modules') continue
      collectDeveloperPages(full, out)
    } else if (entry.name === 'page.tsx' || entry.name === 'page.ts') {
      const rel = path
        .relative(path.join(resolveWebRoot(), 'app/(main)'), full)
        .replace(/\\/g, '/')
        .replace(/\/page\.tsx?$/, '')
      out.push(`/${rel}`)
    }
  }
  return out
}

describe('开发者中心侧栏导航覆盖全部子页', () => {
  const webRoot = resolveWebRoot()
  const layoutSource = readFileSync(
    path.join(webRoot, 'app/(main)/developer/layout.tsx'),
    'utf8',
  )
  const hrefs = Array.from(layoutSource.matchAll(/href:\s*'([^']+)'/g), (m) => m[1])
  const pages = collectDeveloperPages(path.join(webRoot, 'app/(main)/developer'))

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