// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  WEB_PORTAL_SECTIONS,
  buildWebPortalUrl,
} from '../../../packages/shared/src/constants/web-portal'

import { vueToNextRedirects } from '../src/config/redirects.config'
import { UI_ROUTES } from '../src/lib/ui-routes.generated'

/**
 * 三端门户链接治理锁（2026-12-09）：
 * - 门户条目是 RN/小程序 WebView 的唯一入口台账，路径必须命中真实 page.tsx；
 * - 不允许把用户带去旧地址再 308，入口应直达最终页；
 * - 不允许同一路径在两个分组重复登记，重复入口只保留一处；
 * - domain 不许出现字符串 'undefined'（历史自动生成残留）。
 *
 * 直连本仓源码而不是 `@ihui/shared`：本机 apps/web/node_modules 的共享包 junction
 * 指向生产仓 D:\DevEnv\ihui-prod，测试若走包名会读到旧生产副本，测不到本仓改动。
 */
const entries = WEB_PORTAL_SECTIONS.flatMap((section) =>
  section.entries.map((entry) => ({ ...entry, section: section.titleKey })),
)

const normalize = (path: string) =>
  (path.startsWith('/') ? path : `/${path}`).replace(/\/+$/, '') || '/'

const routePattern = (path: string) =>
  new RegExp(
    `^${path
      .split('/')
      .map((segment) =>
        segment.startsWith(':') ? '[^/]+' : segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      )
      .join('/')}$`,
  )

const routeMatchers = UI_ROUTES.map((route) => ({ ...route, pattern: routePattern(route.path) }))

const matchesRoute = (path: string) =>
  routeMatchers.some((route) => (route.param ? route.pattern.test(path) : route.path === path))

const redirectSources = new Set(vueToNextRedirects.map((redirect) => redirect.source))

describe('三端门户链接台账', () => {
  it('全部入口命中真实页面，不落在旧的二次跳转地址', () => {
    const dead = entries
      .map((entry) => ({ key: entry.key, path: normalize(entry.path) }))
      .filter((entry) => !matchesRoute(entry.path) || redirectSources.has(entry.path))

    expect(dead).toEqual([])
  })

  it('同一路径不在多个分组重复登记', () => {
    const seen = new Map<string, string[]>()
    for (const entry of entries) {
      const path = normalize(entry.path)
      const owners = seen.get(path) ?? []
      owners.push(entry.key)
      seen.set(path, owners)
    }

    const duplicates = [...seen.entries()].filter(([, keys]) => keys.length > 1)
    expect(duplicates).toEqual([])
  })

  it('domain 不出现字符串 undefined', () => {
    const broken = entries.filter((entry) => entry.domain === 'undefined').map((entry) => entry.key)
    expect(broken).toEqual([])
  })

  it('拼出的完整地址同源、无双斜杠', () => {
    for (const entry of entries) {
      const url = buildWebPortalUrl('https://aizhs.top/', entry)
      expect(url.startsWith('https://aizhs.top/')).toBe(true)
      expect(url.slice('https://aizhs.top'.length)).not.toMatch(/^\/\//)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
