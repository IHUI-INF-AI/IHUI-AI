// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 「端路由名 → 总管来源上下文」回归(RN 与小程序两张表)。
 *
 * 这条链的失败方式是静默的:页名猜错,AI 会照着错页名给建议,用户看不出哪里错了。
 * 因此本文件锁四件事:
 *  - 表里每一条都必须能解析出页名(字典命中,或端专属页显式给名);两条都没有 = 红;
 *  - 显式 pageName 与字典不一致 = 红(端内自养中文表就是漂移源头);
 *  - 未登记的路由返回 null,不显示假上下文;
 *  - 详情页把 id 带成 entityId 拼进 pathname,列表页不带。
 */
import { describe, expect, it } from 'vitest'
import { knownPageNameFromPath } from '@ihui/shared/chat/page-names'
import sharedZh from '../../../../../i18n/messages/shared/zh-CN.json'
import type { TFunction } from '../../../types'
import { RN_ORIGIN_ROUTES, TARO_ORIGIN_ROUTES, originFromRoute } from '../master-origin'

const sharedDict = sharedZh as Record<string, unknown>
const t = ((key: string) => {
  let cur: unknown = sharedDict
  for (const part of key.split('.')) {
    cur = cur && typeof cur === 'object' ? (cur as Record<string, unknown>)[part] : undefined
  }
  return typeof cur === 'string' ? cur : key
}) as unknown as TFunction
const TABLES = [
  ['RN', RN_ORIGIN_ROUTES],
  ['TARO', TARO_ORIGIN_ROUTES],
] as const

describe.each(TABLES)('%s_ORIGIN_ROUTES 页名可解析', (_name, table) => {
  it('每条都能解析出页名(字典或显式),不留哑条目', () => {
    for (const [route, entry] of Object.entries(table)) {
      const resolved = knownPageNameFromPath(entry.pathname) ?? (entry.pageNameKey ? t(entry.pageNameKey) : null)
      expect(resolved, `路由 ${route}(${entry.pathname})解析不出页名`).toBeTruthy()
    }
  })

  it('显式 pageName 不得与字典不一致', () => {
    for (const [route, entry] of Object.entries(table)) {
      if (!entry.pageNameKey) continue
      const dict = knownPageNameFromPath(entry.pathname)
      if (dict) {
        expect(t(entry.pageNameKey), `路由 ${route} 的显式页名与字典(${dict})不一致`).toBe(dict)
      }
    }
  })
})

describe('originFromRoute', () => {
  it('列表页:页名来自共享字典,不带记录号', () => {
    expect(originFromRoute(RN_ORIGIN_ROUTES, 'Order')).toEqual({
      pageName: '订单',
      pathname: '/orders',
      entityId: undefined,
    })
  })

  it('详情页:把 id 拼进 pathname 并作为 entityId 传出去', () => {
    expect(originFromRoute(RN_ORIGIN_ROUTES, 'LiveDetail', { id: 'live-9' })).toEqual({
      pageName: '直播',
      pathname: '/live/live-9',
      entityId: 'live-9',
    })
  })

  it('详情页缺 id 时退化成列表页语义,不拼空段', () => {
    expect(originFromRoute(RN_ORIGIN_ROUTES, 'LiveDetail')).toEqual({
      pageName: '直播',
      pathname: '/live',
      entityId: undefined,
    })
  })

  it('未登记的路由返回 null(宁可不显示,不猜页名)', () => {
    expect(originFromRoute(RN_ORIGIN_ROUTES, 'Agent')).toBeNull()
    expect(originFromRoute(RN_ORIGIN_ROUTES, 'Chat')).toBeNull()
    expect(originFromRoute(TARO_ORIGIN_ROUTES, 'pages/webview')).toBeNull()
  })

  it('非字符串 id(数字/对象)不被当成记录号', () => {
    expect(originFromRoute(RN_ORIGIN_ROUTES, 'Automations', { id: 42 })?.entityId).toBeUndefined()
  })

  it('小程序路由带前导斜杠也能解析', () => {
    expect(originFromRoute(TARO_ORIGIN_ROUTES, '/pages/exam/list')?.pageName).toBe('考试')
  })

  it('端专属页用显式页名兜底(字典未收录)', () => {
    expect(originFromRoute(TARO_ORIGIN_ROUTES, 'pages/circle/index', undefined, t)?.pageName).toBe('圈子')
    expect(originFromRoute(TARO_ORIGIN_ROUTES, 'pages/study/index', undefined, t)?.pageName).toBe('学习')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
