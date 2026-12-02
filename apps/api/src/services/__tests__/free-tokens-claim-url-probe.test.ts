// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * URL 探针（urlProbeHit）单测（2026-12-01 立）。
 *
 * 守的是一个真实误判：硅基流动配方的登录墙写的是裸词 `login`，
 * 而控制台存在 `/console/login-history` 这种 URL 带 login 的正常页面。
 * 裸子串会把「人早就登录完了」判成「还在登录墙」，流程永远不往下走、最后超时失败。
 *
 * 规则：带点的按域名匹配，不带的按路径段匹配；`login` 只认整段，不认 `login-history`。
 */

import { describe, expect, it } from 'vitest'

import { urlProbeHit } from '../../jobs/free-token-claim-page.mjs'

describe('urlProbeHit 路径段匹配', () => {
  it('裸词 login 命中真正的登录页', () => {
    expect(urlProbeHit('https://account.siliconflow.cn/zh/login?redirect=%2F', ['login'])).toBe(true)
    expect(urlProbeHit('https://cloud.tencent.com/login', ['login'])).toBe(true)
    expect(urlProbeHit('https://x.com/account/login', ['login'])).toBe(true)
  })

  it('裸词 login 不误伤 login-history / login-logs 这类正常页', () => {
    expect(urlProbeHit('https://cloud.siliconflow.cn/console/login-history', ['login'])).toBe(false)
    expect(urlProbeHit('https://cloud.siliconflow.cn/console/login-logs', ['login'])).toBe(false)
    expect(urlProbeHit('https://cloud.siliconflow.cn/account/keys', ['login'])).toBe(false)
  })

  it('带斜杠的 /login 与裸词同义', () => {
    expect(urlProbeHit('https://cloud.tencent.com/login', ['/login'])).toBe(true)
    expect(urlProbeHit('https://cloud.tencent.com/console/login-history', ['/login'])).toBe(false)
  })

  it('多段路径要连续命中', () => {
    expect(urlProbeHit('https://account.siliconflow.cn/zh/login', ['zh/login'])).toBe(true)
    expect(urlProbeHit('https://account.siliconflow.cn/zh/console', ['zh/login'])).toBe(false)
  })
})

describe('urlProbeHit 域名匹配', () => {
  it('域名片段命中主机名（允许前缀子域）', () => {
    expect(urlProbeHit('https://account.siliconflow.cn/zh/login', ['account.siliconflow'])).toBe(true)
    expect(urlProbeHit('https://console.cloud.tencent.com/api', ['console.cloud.tencent.com'])).toBe(true)
    expect(urlProbeHit('https://cloud.siliconflow.cn/account/ak', ['cloud.siliconflow.cn'])).toBe(true)
  })

  it('域名片段不被路径里的同名字符串骗过去', () => {
    expect(urlProbeHit('https://evil.example.com/account.siliconflow', ['account.siliconflow'])).toBe(false)
    expect(urlProbeHit('https://evil.example.com/console.cloud.tencent.com', ['console.cloud.tencent.com'])).toBe(false)
  })
})

describe('urlProbeHit 边界', () => {
  it('空 keys 或不合法 URL 一律判否', () => {
    expect(urlProbeHit('https://cloud.siliconflow.cn/', [])).toBe(false)
    expect(urlProbeHit('not-a-url', ['login'])).toBe(false)
    expect(urlProbeHit('https://cloud.siliconflow.cn/', ['', '  '])).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
