// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { vueToNextRedirects } from '../../../config/redirects.config'
import { COMPANY_PLAN_DEPARTMENTS } from '@ihui/shared/data/company'
import { ADMIN_NAV_GROUPS } from '../../layout/admin-nav-groups'
import { ADMIN_HUB_ITEMS, FLAT_NAV_ITEMS, NAV_GROUPS } from '../nav-data'
import type { NavItem } from '../types'

type Item = Pick<NavItem, 'href'> & { children?: Item[] }

const redirectSources = new Set(
  vueToNextRedirects
    .map((rule) => rule.source.replace(/\?.*$/, ''))
    .filter((src) => !src.includes(':')),
)

const flatten = (items: Item[]): string[] =>
  items.flatMap((item) => [item.href, ...(item.children ? flatten(item.children) : [])])

const WEB_ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../../..')

/** 旧入口兼容跳转页:组件直接 `return null`,只在 effect 里 `router.replace(...)`。 */
function isClientRedirectPage(href: string): boolean {
  const clean = (href.split('?')[0] ?? href).replace(/\/$/, '')
  if (clean.includes(':') || clean.includes('[')) return false
  const candidates = [
    join(WEB_ROOT, 'app/(main)', clean, 'page.tsx'),
    join(WEB_ROOT, 'app', clean, 'page.tsx'),
  ]
  const file = candidates.find((f) => existsSync(f))
  if (!file) return false
  const src = readFileSync(file, 'utf8')
  // 只认「整页就是一段兼容跳转」的薄壳(如 /agent-canvas):文件很小且根组件只 return null + replace。
  return src.length < 4000 && /return null\s*;?\s*\}/.test(src) && /router\.replace\(/.test(src)
}

describe('导航不得指向重定向页', () => {
  it('侧栏、管理域、精简导航的 href 都落在真实页面上', () => {
    const hrefs = [
      ...flatten(FLAT_NAV_ITEMS as Item[]),
      ...flatten(NAV_GROUPS.flatMap((group) => group.items) as Item[]),
      ...flatten(ADMIN_HUB_ITEMS as Item[]),
      ...ADMIN_NAV_GROUPS.flatMap((group) => group.items.map((item) => item.href)),
    ]
    const dead = [
      ...new Set(hrefs.filter((href) => redirectSources.has(href.split('?')[0] ?? href))),
    ]
    expect(dead).toEqual([])
  })

  it('导航不得指向客户端兼容跳转空壳页(如已退场的 /agent-canvas)', () => {
    const hrefs = [
      ...new Set(
        flatten(FLAT_NAV_ITEMS as Item[])
          .concat(flatten(NAV_GROUPS.flatMap((group) => group.items) as Item[]))
          .map((href) => href.split('?')[0] ?? href),
      ),
    ]
    const legacyShell = hrefs.filter((href) => isClientRedirectPage(href))
    expect(legacyShell).toEqual([])
  })

  it('公司能力库登记的主入口与保留页面也不得指向客户端兼容跳转空壳页', () => {
    const hrefs = [
      ...new Set(
        COMPANY_PLAN_DEPARTMENTS.flatMap((dept) =>
          dept.sections.flatMap((section) =>
            section.capabilities.flatMap((cap) => [
              cap.href,
              ...(cap.pages ?? []).map((page) => page.href),
            ]),
          ),
        ).map((href) => href.split('?')[0] ?? href),
      ),
    ]
    expect(hrefs.filter((href) => isClientRedirectPage(href))).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
