// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { ADMIN_PAGES } from '../../screens/admin-pages.generated'
import { resolveAdminPageKey } from '../../screens/AdminConsoleScreen'

/**
 * 管理台深页的键归一化。
 *
 * 生成表的键是 Next 的动态段字面量（`theme/edit/[id]`），深链带的是真实值（`theme/edit/3`）。
 * 2026-12-15 真机实测 `/admin/theme/edit/3` 掉进「手机端未适配」降级卡 —— 明明适配过。
 * 这里把归一化钉住，并顺带扫一遍 279 条别名，确保没有第二条同类落空。
 */

const GENERATED = join(__dirname, '..', '..', 'navigation', 'linking.screens.generated.ts')

function adminAliases(): string[] {
  const source = readFileSync(GENERATED, 'utf8')
  const start = source.indexOf('AdminConsole: {')
  expect(start).toBeGreaterThan(-1)
  const end = source.indexOf('\n  },', start)
  const block = source.slice(start, end < 0 ? start + 40000 : end)
  return [...block.matchAll(/'([^']+)'/g)]
    .map((m) => m[1] ?? '')
    .filter((part) => part === 'admin' || part.startsWith('admin/'))
}

describe('管理台深页键归一化', () => {
  it('带参数的深页把真实值还原成动态段键', () => {
    expect(resolveAdminPageKey('theme/edit/3')).toBe('theme/edit/[id]')
    expect(resolveAdminPageKey('/admin/theme/edit/3')).toBe('theme/edit/[id]')
    expect(resolveAdminPageKey('saas/acme')).toBe('saas/[slug]')
    expect(resolveAdminPageKey('/admin/saas/acme/backups')).toBe('saas/[slug]/backups')
    expect(resolveAdminPageKey('gen/demo-spec')).toBe('gen/[specId]')
    expect(resolveAdminPageKey('edu/exam/questions/single')).toBe('edu/exam/questions/[type]')
  })

  it('普通深页原样命中', () => {
    expect(resolveAdminPageKey('live')).toBe('live')
    expect(resolveAdminPageKey('/admin/live')).toBe('live')
    expect(resolveAdminPageKey('theme')).toBe('theme')
  })

  it('根路径落驾驶舱（空键 = ADMIN_PAGES 的驾驶舱条目）', () => {
    expect(resolveAdminPageKey('')).toBe('')
    expect(ADMIN_PAGES['']).toBeDefined()
  })

  it('真的不存在的页保持原值，交给降级卡如实告知', () => {
    expect(resolveAdminPageKey('no-such-page')).toBe('no-such-page')
    expect(ADMIN_PAGES['no-such-page']).toBeUndefined()
  })

  it('279 条 admin 别名归一化后都能命中页面键（无第二条同类死链）', () => {
    const misses = adminAliases()
      .map((alias) => resolveAdminPageKey(alias))
      .filter((key) => !ADMIN_PAGES[key])
    expect(misses).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
