// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SW 注册闸的判据 + 接线(2026-12-14)。
 *
 * 为什么值得单测:这条闸挡的不是"功能",而是"开发时到底在看哪份代码"。
 * 旧判据 `!location.host.includes('localhost')` 漏掉 127.0.0.1,导致本地 dev 起了 SW、
 * 页面被旧 precache 回放——改源码看不到、重启 dev 看不到、删 `.next` 也看不到。
 * 所以这里既钉判据本身(哪些主机名算本机),也钉"布局真的用了这个判据",
 * 防止有人改回手写 `includes('localhost')` 又静悄悄失效。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { SW_SKIP_HOST_PATTERN, shouldRegisterServiceWorker } from '@/lib/sw-register-gate'

describe('SW 注册闸:本机与内网一律不注册', () => {
  const devHosts = [
    'localhost',
    '127.0.0.1',
    '127.1.2.3',
    '0.0.0.0',
    '[::1]',
    '::1',
    '10.0.0.5',
    '192.168.1.20',
    '172.16.0.9',
    '172.31.255.1',
    'lh-mac.local',
  ]

  it.each(devHosts)('%s → 不注册', (host) => {
    expect(shouldRegisterServiceWorker(host)).toBe(false)
  })

  const prodHosts = ['aizhs.top', 'www.aizhs.top', 'api.aizhs.top', '172.32.0.1', '8.8.8.8']
  it.each(prodHosts)('%s → 注册', (host) => {
    expect(shouldRegisterServiceWorker(host)).toBe(true)
  })

  it('判据大小写不敏感(浏览器可能给大小写混合的 hostname)', () => {
    expect(shouldRegisterServiceWorker('LocalHost')).toBe(false)
    expect(shouldRegisterServiceWorker('AIZHS.TOP')).toBe(true)
  })
})

describe('SW 注册闸接线:布局必须走这条闸', () => {
  const layout = readFileSync(join(process.cwd(), 'app', 'layout.tsx'), 'utf8')

  it('引用 sw-register-gate 的判据', () => {
    expect(layout).toContain("from '@/lib/sw-register-gate'")
    expect(layout).toContain('SW_SKIP_HOST_PATTERN')
  })

  it('不再手写 includes(\'localhost\') 这种漏判(注释里讲历史不算)', () => {
    // 代码形态是 `&& !location.host.includes('localhost')){`;注释里可以提旧判据,但不能再有活的判断
    expect(layout).not.toContain("&& !location.host.includes('localhost'))")
  })

  it('注入脚本用的是同一份正则源(单一真相源)', () => {
    expect(layout).toContain('JSON.stringify(SW_SKIP_HOST_PATTERN.source)')
    expect(SW_SKIP_HOST_PATTERN.source.length).toBeGreaterThan(10)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
