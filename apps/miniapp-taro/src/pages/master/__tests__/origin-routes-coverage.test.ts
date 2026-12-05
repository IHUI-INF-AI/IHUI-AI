// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 小程序来源页表的**真实性**回归。
 *
 * 为什么必须有这一条:`Taro.getCurrentPages()` 的 route 是 `app.config.ts` 登记的真实路径,
 * 表里写错一个字(例如 `pages/exam` 而真实是 `pages/exam/list`)就会静默失效——感知条永不出现,
 * 而任何只查「表内每条能解析出页名」的测试都照样绿。2026-12-05 就踩过一次:68 条里 54 条
 * 是不存在的路径名。本文件把「表内 key ⊆ 真实路由集合」钉成断言,写错即红。
 */
import { describe, expect, it } from 'vitest'
import { TARO_UI_ROUTES } from '../../../constants/ui-routes.generated'
import { TARO_ORIGIN_ROUTES, originFromRoute } from '@ihui/rn-app/features/master/master-origin'

/** 统一去掉前导斜杠再比,避免两张表写法差异造成假红 */
const norm = (route: string) => route.replace(/^\/+/, '')

const REAL_ROUTES = new Set(TARO_UI_ROUTES.map((entry) => norm(entry.path)))
const TABLE_ROUTES = Object.keys(TARO_ORIGIN_ROUTES)

describe('TARO_ORIGIN_ROUTES 真实性', () => {
  it('表内每条 route 都必须是 app.config 登记过的真实路由', () => {
    const ghosts = TABLE_ROUTES.filter((route) => !REAL_ROUTES.has(norm(route)))
    expect(ghosts, `以下路由不存在于 app.config,来源感知会静默失效:\n${ghosts.join('\n')}`).toEqual([])
  })

  it('每个 tabBar 页都必须登记(最常用的来源页,漏了等于常态失效)', () => {
    const tabRoutes = TARO_UI_ROUTES.filter((entry) => entry.tab).map((entry) => norm(entry.path))
    expect(tabRoutes.length).toBeGreaterThan(0)
    const missing = tabRoutes.filter((route) => !TABLE_ROUTES.some((key) => norm(key) === route))
    expect(missing, `tabBar 页未登记来源:\n${missing.join('\n')}`).toEqual([])
  })

  it('表内每条都能解析出页名,不出现哑条目', () => {
    for (const route of TABLE_ROUTES) {
      const origin = originFromRoute(TARO_ORIGIN_ROUTES, route)
      expect(origin?.pageName, `路由 ${route} 解析不出页名`).toBeTruthy()
    }
  })

  it('覆盖面无死角:共 121 条,且每条 pathname 都以斜杠开头', () => {
    expect(TABLE_ROUTES.length).toBe(121)
    for (const route of TABLE_ROUTES) {
      expect(TARO_ORIGIN_ROUTES[route]!.pathname.startsWith('/'), `路由 ${route} 的 pathname 缺斜杠`).toBe(true)
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
