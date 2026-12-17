// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment node

import { describe, expect, it } from 'vitest'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join, relative, sep } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../..')
const APP = join(REPO, 'apps/web/app')

function collectRoutes(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    if (statSync(full).isDirectory()) {
      if (name === 'api' || name.startsWith('_')) continue
      collectRoutes(full, out)
    } else if (name === 'page.tsx') {
      const segs = relative(APP, full).split(sep).slice(0, -1)
      out.push('/' + segs.filter((s) => !/^\(.*\)$/.test(s)).join('/'))
    }
  }
  return out
}

const routes = collectRoutes(APP)
const dynamicRoutes = routes
  .filter((r) => r.includes('['))
  .map((r) => new RegExp('^' + r.replace(/\[[^\]]+\]/g, '[^/]+') + '$'))

const routeSet = new Set(routes)
const routeExistsCache = new Map<string, boolean>()

function routeExists(href: string): boolean {
  const cached = routeExistsCache.get(href)
  if (cached !== undefined) return cached
  const exists = routeSet.has(href) || dynamicRoutes.some((re) => re.test(href))
  routeExistsCache.set(href, exists)
  return exists
}

function collectFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (['node_modules', '.next', 'dist', '.turbo'].includes(name)) continue
    const full = join(dir, name)
    if (statSync(full).isDirectory()) collectFiles(full, out)
    else if (/\.(tsx|ts)$/.test(name) && !/\.(test|spec)\./.test(name)) out.push(full)
  }
  return out
}

/**
 * 站内链接必须落到真实页面。
 *
 * 背景：2026-12-15 扫描 883 条路由时仍发现 3 条死链（学习工作台旧前缀、分销提现旧地址），
 * 用户点进去直接 404。此测试覆盖 href / router.push / redirect 三类入口，防止死链回潮。
 */
describe('站内链接解析', () => {
  it('源码中的站内地址都有对应页面', () => {
    const files = [
      ...collectFiles(join(REPO, 'apps/web/app')),
      ...collectFiles(join(REPO, 'apps/web/src')),
    ]

    const missing: string[] = []
    for (const file of files) {
      const text = readFileSync(file, 'utf8')
      const hits: string[] = []
      for (const re of [
        /href\s*[:=]\s*["']([^"'`]+)["']/g,
        /router\.(?:push|replace)\(\s*["']([^"'`]+)["']/g,
        /redirect\(\s*["']([^"'`]+)["']/g,
      ]) {
        for (const m of text.matchAll(re)) hits.push(m[1])
      }

      for (const raw of hits) {
        if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/api/')) continue
        const href = raw.split('?')[0].split('#')[0]
        if (!href || href === '/' || href.includes('${') || /\.[a-z0-9]{2,5}$/i.test(href)) continue
        if (!routeExists(href)) missing.push(`${relative(REPO, file)} -> ${href}`)
      }
    }

    expect([...new Set(missing)]).toEqual([])
  }, 60_000)
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
