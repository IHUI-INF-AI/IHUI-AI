// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 首页首屏词库裁剪守门（2026-12-15 立）。
 *
 * 事故：首页以 shared 为底、web 只覆盖壳级命名空间，而 `businessLicense` 在
 * shared（footer / label0-6 / scope 系列）与 web（creditCode/address/legalRep…）两本里
 * 各占一半子键。裁剪后的首屏缺 web 侧字段 → 页脚的营业执照公示弹层一挂载就抛
 * MISSING_MESSAGE → 客户端自愈拉回整本词库（生产实测首屏多背 970KB 解码）。
 *
 * 本测试用真实两本 zh-CN 词库跑一遍 pickHomeMessages，断言双源命名空间是并集、
 * 页脚/弹层要的键一个不缺。谁把 DUAL_SOURCE_KEYS 改回单源、或删掉并集逻辑，这里必红。
 */
import { describe, expect, it } from 'vitest'
import type { AbstractIntlMessages } from 'next-intl'
import sharedZhCN from '@ihui/i18n/messages/shared/zh-CN.json'
import webZhCN from '@ihui/i18n/messages/web/zh-CN.json'
import { DUAL_SOURCE_KEYS, pickHomeMessages, sliceRouteMessages } from '../route-messages'
import { mergeNamespace } from '../merge-namespace'
import shellNs from '../shell-ns.json'
import routeNsMap from '../route-ns-map.json'

const shared = sharedZhCN as unknown as AbstractIntlMessages
// 服务端 full 的真实口径：shared 为底、web 深度覆盖（与服务端 mergeMessages 同义）
const full = mergeNamespace(sharedZhCN, webZhCN) as unknown as AbstractIntlMessages

describe('首页首屏词库裁剪', () => {
  it('双源命名空间必须是并集，shared 与 web 的子键一个都不能少', () => {
    const home = pickHomeMessages(full, shared)
    for (const ns of DUAL_SOURCE_KEYS) {
      const fromShared = (sharedZhCN as unknown as Record<string, unknown>)[ns] as
        | Record<string, unknown>
        | undefined
      const fromWeb = (webZhCN as unknown as Record<string, unknown>)[ns] as
        | Record<string, unknown>
        | undefined
      const picked = home[ns] as Record<string, unknown> | undefined
      expect(picked, `首页切片缺命名空间 ${ns}`).toBeTruthy()
      for (const key of Object.keys(fromShared ?? {})) {
        expect(picked?.[key], `${ns}.${key}（shared 侧）在首页切片里丢了`).toBeTruthy()
      }
      for (const key of Object.keys(fromWeb ?? {})) {
        expect(picked?.[key], `${ns}.${key}（web 侧）在首页切片里丢了`).toBeTruthy()
      }
    }
  })

  it('营业执照弹层与页脚要用的键在首页首屏可取到', () => {
    const home = pickHomeMessages(full, shared)
    const ns = home.businessLicense as Record<string, unknown> | undefined
    // 弹层字段（web 侧）
    for (const key of ['creditCode', 'address', 'legalRep', 'viewScan', 'licenseTitle']) {
      expect(ns?.[key], `businessLicense.${key} 缺失`).toBeTruthy()
    }
    // 页脚字段（shared 侧）
    for (const key of ['footer', 'label0', 'scopeTitle', 'scopeValue']) {
      expect(ns?.[key], `businessLicense.${key} 缺失`).toBeTruthy()
    }
  })

  it('首页首屏不得整本下发：只在 web 侧的大命名空间不能进切片', () => {
    const home = pickHomeMessages(full, shared)
    const homeAdmin = home['admin'] as Record<string, unknown> | undefined
    const sharedAdmin = (sharedZhCN as unknown as { admin?: Record<string, unknown> }).admin
    // shared 仅保留壳级 admin 小词典；切片里的 admin 必须与 shared 子键完全一致，
    // web 侧 97 个子键的大命名空间绝不能随首屏下发。
    expect(homeAdmin?.aiModels).toBeUndefined()
    expect(Object.keys(homeAdmin ?? {}).sort()).toEqual(Object.keys(sharedAdmin ?? {}).sort())
  })

  it('壳级命名空间必须取 shared+web 深合并后的完整版本，首页不得退回 shared 旧版', () => {
    const home = pickHomeMessages(full, shared)
    for (const ns of shellNs as string[]) {
      if (full[ns] === undefined) continue
      expect(home[ns], `首页切片缺壳命名空间 ${ns}`).toEqual(full[ns])
    }
    expect(Object.keys((home.ai as Record<string, unknown>) ?? {}).length).toBeGreaterThan(
      Object.keys((shared.ai as Record<string, unknown>) ?? {}).length,
    )
  })

  it('首页路由映射的命名空间一个不少，且不再铺底无关 shared 大词库', () => {
    const home = pickHomeMessages(full, shared)
    for (const ns of routeNsMap['/'] ?? []) {
      if (full[ns] === undefined) continue
      expect(home[ns], `首页切片缺路由映射命名空间 ${ns}`).toEqual(full[ns])
    }
    // 首页静态闭包不取 master 等 shared 大词库，不再整本铺底（省约 89KB RSC 载荷）
    expect(home['master']).toBeUndefined()
  })

  it('总管系列路由首屏切片必须带 master 命名空间，避免开口示例回落成「文案暂不可用」', () => {
    for (const route of ['/master', '/m/master', '/master-float', '/master/approvals']) {
      expect(
        (routeNsMap as Record<string, string[]>)[route],
        `${route} 路由缺少 master 命名空间`,
      ).toContain('master')
      const sliced = sliceRouteMessages(route, full)
      const master = (sliced?.messages as Record<string, unknown> | undefined)?.master as
        | Record<string, unknown>
        | undefined
      const starters = master?.starters as Record<string, unknown> | undefined
      expect(starters?.developerFirstLabel, `${route} 切片缺 master.starters 开口示例`).toBeTruthy()
      expect(starters?.roleOperations, `${route} 切片缺 master.starters 角色标签`).toBeTruthy()
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
