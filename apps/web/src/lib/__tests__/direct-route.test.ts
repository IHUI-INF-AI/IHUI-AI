// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  buildDirectRouteBootScript,
  buildRouteSwitchUrl,
  DIRECT_HEALTH_FAIL_THRESHOLD,
  DIRECT_HEALTH_MIN_RETRY_GAP_MS,
  DIRECT_HEALTH_PROBE_TIMEOUT_MS,
  DIRECT_KEEP_ROUTE_FLAG,
  DIRECT_ROUTE_BOOT_SCRIPT,
  DESKTOP_DIRECT_UA_MARKER,
  FAST_DIRECT_ORIGIN,
  isDirectRouteEligibleLocation,
  isFastDirectLocation,
  isLegacyDesktopShell,
  isProxyWebLocation,
  PROXY_WEB_ORIGIN,
  shouldSkipDirectRouteForUserAgent,
} from '../direct-route'
import { detectWsOrigin, buildWsUrl } from '../ws-url'
import { resolveWsApiBaseUrl } from '../api-base-url'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('direct-route — 入口判定', () => {
  it('只把 https://fast.aizhs.top:8443 判为 IPv6 直连入口', () => {
    expect(isFastDirectLocation({ protocol: 'https:', hostname: 'fast.aizhs.top', port: '8443' })).toBe(true)
    expect(isFastDirectLocation({ protocol: 'https:', hostname: 'fast.aizhs.top', port: '' })).toBe(false)
    expect(isFastDirectLocation({ protocol: 'http:', hostname: 'fast.aizhs.top', port: '8443' })).toBe(false)
    expect(isFastDirectLocation({ protocol: 'https:', hostname: 'www.aizhs.top', port: '8443' })).toBe(false)
  })

  it('只把 https://www.aizhs.top(443) 判为代理入口', () => {
    expect(isProxyWebLocation({ protocol: 'https:', hostname: 'www.aizhs.top', port: '' })).toBe(true)
    expect(isProxyWebLocation({ protocol: 'https:', hostname: 'www.aizhs.top', port: '443' })).toBe(true)
    expect(isProxyWebLocation({ protocol: 'https:', hostname: 'www.aizhs.top', port: '8443' })).toBe(false)
    expect(isProxyWebLocation({ protocol: 'http:', hostname: 'www.aizhs.top', port: '' })).toBe(false)
    expect(isProxyWebLocation({ protocol: 'https:', hostname: 'localhost', port: '8801' })).toBe(false)
  })

  it('仅两个合法生产入口纳入自动路由', () => {
    expect(isDirectRouteEligibleLocation({ protocol: 'https:', hostname: 'www.aizhs.top', port: '' })).toBe(true)
    expect(isDirectRouteEligibleLocation({ protocol: 'https:', hostname: 'fast.aizhs.top', port: '8443' })).toBe(true)
    expect(isDirectRouteEligibleLocation({ protocol: 'http:', hostname: 'localhost', port: '8801' })).toBe(false)
    expect(isDirectRouteEligibleLocation({ protocol: 'https:', hostname: 'api.aizhs.top', port: '' })).toBe(false)
  })
})

describe('direct-route — URL 切换与爬虫跳过', () => {
  it('切换保留 pathname / search / hash', () => {
    expect(
      buildRouteSwitchUrl(FAST_DIRECT_ORIGIN, {
        pathname: '/chat/history',
        search: '?room=1&from=www',
        hash: '#msg-9',
      }),
    ).toBe('https://fast.aizhs.top:8443/chat/history?room=1&from=www#msg-9')
    expect(buildRouteSwitchUrl(PROXY_WEB_ORIGIN, { pathname: '/', search: '', hash: '' })).toBe(
      'https://www.aizhs.top/',
    )
  })

  it('爬虫 UA 跳过切换,普通浏览器不跳过', () => {
    expect(shouldSkipDirectRouteForUserAgent('Mozilla/5.0 (compatible; Googlebot/2.1)')).toBe(true)
    expect(shouldSkipDirectRouteForUserAgent('Mozilla/5.0 (compatible; bingbot/2.0)')).toBe(true)
    expect(
      shouldSkipDirectRouteForUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
      ),
    ).toBe(false)
  })

  it('启动脚本包含直连探测、回退与冷却机制,并跳过本地/iframe', () => {
    const script = buildDirectRouteBootScript()
    expect(DIRECT_ROUTE_BOOT_SCRIPT).toBe(script)
    expect(script).toContain('https://fast.aizhs.top:8443')
    expect(script).toContain('https://www.aizhs.top')
    expect(script).toContain('/api/health')
    expect(script).toContain('no-cors')
    expect(script).toContain('ihui_direct_route')
    expect(script).toContain('window.top!==window')
    expect(script).toContain('loc.replace')
    expect(script).toContain(DESKTOP_DIRECT_UA_MARKER)
    expect(script).toContain('_ihui_desktop=1')
    expect(script).toContain('ihui-dock-tab-')
    expect(script).toContain('browser-tab-')
  })

  it('fast 页内探活不因首屏排队/切前台抖动误判回退 www，远控中可冻结路由切换', () => {
    const script = buildDirectRouteBootScript()
    // 6s 超时、3 次确认、至少 15s 间隔：首屏加载或快速切换标签页不会叠满失败次数。
    expect(DIRECT_HEALTH_PROBE_TIMEOUT_MS).toBeGreaterThanOrEqual(6000)
    expect(DIRECT_HEALTH_FAIL_THRESHOLD).toBeGreaterThanOrEqual(3)
    expect(DIRECT_HEALTH_MIN_RETRY_GAP_MS).toBeGreaterThanOrEqual(15000)
    expect(script).toContain('HPROBE')
    expect(script).toContain('MIN_GAP')
    expect(script).toContain("document.readyState==='complete'")
    // 远控会话进行中页面置位，探活直接跳过且不累计失败。
    expect(script).toContain(DIRECT_KEEP_ROUTE_FLAG)
    expect(script).toContain('if(held())')
  })

  it('旧版桌面薄壳(无直连 UA 标记)跳过直连;新版带标记才放行', () => {
    const normalUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36'
    expect(isLegacyDesktopShell(normalUA, false)).toBe(false)
    expect(isLegacyDesktopShell(normalUA, true)).toBe(true)
    expect(isLegacyDesktopShell(`${normalUA} ${DESKTOP_DIRECT_UA_MARKER}`, true)).toBe(false)
  })
})

describe('direct-route — 直连页面的 WS / REST 同源收口', () => {
  it('页面在 fast 入口时,WS 源忽略 build 期 api.aizhs.top env,强制同源直连', () => {
    vi.stubEnv('NEXT_PUBLIC_WS_BASE_URL', 'https://api.aizhs.top')
    vi.stubGlobal('window', {
      location: {
        protocol: 'https:',
        hostname: 'fast.aizhs.top',
        port: '8443',
        host: 'fast.aizhs.top:8443',
        origin: 'https://fast.aizhs.top:8443',
      },
    })
    expect(detectWsOrigin()).toBe('')
    expect(buildWsUrl('/ws/notifications', 'tok')).toBe(
      'wss://fast.aizhs.top:8443/ws/notifications?token=tok',
    )
    expect(resolveWsApiBaseUrl()).toBe('https://fast.aizhs.top:8443')
  })

  it('页面在 www 入口时仍沿用显式 WS env(代理链路)', () => {
    vi.stubEnv('NEXT_PUBLIC_WS_BASE_URL', 'https://api.aizhs.top')
    vi.stubGlobal('window', {
      location: {
        protocol: 'https:',
        hostname: 'www.aizhs.top',
        port: '',
        host: 'www.aizhs.top',
        origin: 'https://www.aizhs.top',
      },
    })
    expect(detectWsOrigin()).toBe('wss://api.aizhs.top')
    expect(resolveWsApiBaseUrl()).toBe('https://api.aizhs.top')
  })
})

describe('direct-route — 单一真相源守卫(2026-12-21)', () => {
  const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../../../../..')

  it('边缘注入与 Web 构建共用同一启动脚本模块', () => {
    const edge = readFileSync(resolve(repoRoot, 'deploy/win/ihui-local-edge.mjs'), 'utf8')
    expect(edge).toContain("from './lib/direct-route-boot-script.mjs'")
    expect(edge).toContain(
      'const DIRECT_ROUTE_BOOT_SCRIPT = `<script ${DIRECT_ROUTE_MARK}>${buildDirectRouteBootScript()}</script>`',
    )
    expect(buildDirectRouteBootScript()).toContain('/api/health')
    // 两处 HTML 管线(公开/登录缓存页 + 动态应用页)都必须接线,缺一即漏页。
    expect(edge).toContain('raw = injectDirectRouteBootHtml(raw)')
    expect(edge).toContain('body = injectDirectRouteBootHtml(body)')
    expect(edge).toContain("data-ihui-direct-route=\"1\"")
  })

  it('根布局 layout.tsx 已内联同一份启动脚本并带幂等标记(边缘见到标记不再重复注入)', () => {
    const layout = readFileSync(resolve(repoRoot, 'apps/web/app/layout.tsx'), 'utf8')
    expect(layout).toContain("import { DIRECT_ROUTE_BOOT_SCRIPT } from '@/lib/direct-route'")
    expect(layout).toContain('data-ihui-direct-route="1"')
    expect(layout).toContain('__html: DIRECT_ROUTE_BOOT_SCRIPT')
  })
})
