// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 飞书扫码面板 postMessage 回调协议与来源校验。
 *
 * 官方 LarkSSOSDKWebQRCode-1.0.3 的扫码成功消息是
 * `{ source: 'qrcode', tmp_code: '...' }`，并返回 matchOrigin / matchData 两个校验方法；
 * 正确做法是用它们验完来源和数据后，把 tmp_code 拼回固定的 goto 地址，由飞书 302 到
 * redirect_uri 并携带 code/state。旧监听器只认 data.url / data.redirect_uri，
 * 与真实 SDK 消息形状不符，会导致飞书扫码确认后永远不跳转。
 *
 * 同时必须保持来源隔离：frame-src 含 `https:` 通配，页面上任何第三方 iframe 都可能
 * 伪造消息；只接受这张扫码 iframe 自己发出的官方形状消息，且跳转目标永远是固定 goto 域。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'

const h = vi.hoisted(() => ({
  navigated: [] as string[],
  /** SDK 真会往容器里塞一张跨源 iframe;这里造一个同名结构,让 event.source 有可比对象 */
  madeFrame: null as HTMLIFrameElement | null,
}))

vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }))

vi.mock('@/lib/third-party-config', () => ({
  applyTenantProviderConfig: vi.fn(),
  getPlatformConfig: () => ({
    enabled: true,
    clientId: 'cli_feishu_test',
    appId: '',
    redirectUri: 'https://bsm.aizhs.top/callback?platform=feishu',
    scope: 'contact:user.base:readonly',
  }),
}))

vi.mock('../sdk-loader', () => ({
  loadFeishuQrSdk: () => Promise.resolve(),
}))

// 2026-12-04:面板出码前会先落一条 OAuth 同意记录(ensureOAuthConsentRecorded),
// 本用例只锁 postMessage 来源/落点,故把这条网络腿换成同步 resolve。
vi.mock('@/lib/oauth-utils', () => ({
  ensureOAuthConsentRecorded: () => Promise.resolve(),
  generateState: () => 'state-test',
  saveOAuthState: vi.fn(),
}))

const FEISHU_ORIGIN_RE = /^https:\/\/([\w-]+\.)?(feishu(-boe|-pre)?\.cn|larksuite(-boe|-pre)?\.com)/

class FakeQRLogin {
  constructor(opts: { id: string }) {
    const host = document.getElementById(opts.id)
    if (host) {
      const frame = document.createElement('iframe')
      frame.src = 'https://passport.feishu.cn/suite/passport/sso/qr?goto=x'
      host.appendChild(frame)
      h.madeFrame = frame
    }
  }
  matchOrigin(origin: string) {
    return FEISHU_ORIGIN_RE.test(origin)
  }
  matchData(data: unknown) {
    return (
      !!data &&
      typeof data === 'object' &&
      (data as { source?: unknown }).source === 'qrcode' &&
      typeof (data as { tmp_code?: unknown }).tmp_code === 'string' &&
      (data as { tmp_code: string }).tmp_code.length > 0
    )
  }
  destroy() {}
}

import { FeishuQrPanel } from '../FeishuQrPanel'

/** 被测组件把跳转写成 `window.location.href = …` 赋值;happy-dom 的 href 赋值会走真导航,
 *  这里换成可记录的访问器 —— 注意必须是 setter,只桩 assign/replace 会测出"永远不跳"的假绿。 */
function stubLocation(origin: string) {
  let current = `${origin}/login`
  const fake = {
    origin,
    search: '',
    get href(): string {
      return current
    },
    set href(to: string) {
      h.navigated.push(to)
      current = to
    },
    assign: (to: string) => h.navigated.push(to),
    replace: (to: string) => h.navigated.push(to),
  }
  Object.defineProperty(window, 'location', { configurable: true, value: fake })
  return fake
}

function postMessageFrom(opts: { origin: string; source: unknown; data: unknown }): void {
  const ev = new MessageEvent('message', {
    data: opts.data,
    origin: opts.origin,
    source: opts.source as Window,
  })
  window.dispatchEvent(ev)
}

describe('FeishuQrPanel 扫码回调：官方 tmp_code 协议与来源校验', () => {
  beforeEach(async () => {
    h.navigated = []
    h.madeFrame = null
    stubLocation('https://aizhs.top')
    ;(window as unknown as { QRLogin: unknown }).QRLogin = FakeQRLogin
    render(<FeishuQrPanel refreshKey={0} />)
    // 等 effect 里 loadFeishuQrSdk().then(...) 把 iframe 挂上(监听器在 then 之前就已注册)
    await vi.waitFor(() => expect(h.madeFrame).not.toBeNull())
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  it('① 官方 { source:qrcode, tmp_code } 消息 ⇒ 拼回固定 goto 地址并跳转', () => {
    postMessageFrom({
      origin: 'https://passport.feishu.cn',
      source: h.madeFrame!.contentWindow,
      data: { source: 'qrcode', tmp_code: 'tmp_real_code' },
    })

    expect(h.navigated).toHaveLength(1)
    const to = new URL(h.navigated[0]!)
    expect(to.origin).toBe('https://passport.feishu.cn')
    expect(to.pathname).toBe('/suite/passport/oauth/authorize')
    expect(to.searchParams.get('client_id')).toBe('cli_feishu_test')
    expect(to.searchParams.get('redirect_uri')).toBe('https://bsm.aizhs.top/callback?platform=feishu')
    expect(to.searchParams.get('state')).toBe('state-test')
    expect(to.searchParams.get('tmp_code')).toBe('tmp_real_code')
  })

  it('② 别的 origin / 不是这张扫码 iframe 发出的消息 ⇒ 一律丢弃', () => {
    postMessageFrom({
      origin: 'https://evil.example',
      source: h.madeFrame!.contentWindow,
      data: { source: 'qrcode', tmp_code: 'forged' },
    })
    postMessageFrom({
      origin: 'https://passport.feishu.cn',
      source: window,
      data: { source: 'qrcode', tmp_code: 'forged' },
    })

    expect(h.navigated).toEqual([])
  })

  it('③ 旧式伪造 url/redirect_uri 消息不再触发跳转(不能把用户带去外站)', () => {
    postMessageFrom({
      origin: 'https://passport.feishu.cn',
      source: h.madeFrame!.contentWindow,
      data: { url: 'https://evil.example/collect?code=stolen' },
    })
    postMessageFrom({
      origin: 'https://passport.feishu.cn',
      source: h.madeFrame!.contentWindow,
      data: { source: 'qrcode', tmp_code: '' },
    })

    expect(h.navigated).toEqual([])
  })

  it('④ tmp_code 中的特殊字符被编码，不能注入额外回调参数', () => {
    postMessageFrom({
      origin: 'https://passport.feishu.cn',
      source: h.madeFrame!.contentWindow,
      data: { source: 'qrcode', tmp_code: 'abc&redirect_uri=https://evil.example' },
    })

    expect(h.navigated).toHaveLength(1)
    const to = new URL(h.navigated[0]!)
    expect(to.origin).toBe('https://passport.feishu.cn')
    expect(to.searchParams.get('tmp_code')).toBe('abc&redirect_uri=https://evil.example')
    expect(to.searchParams.get('redirect_uri')).toBe('https://bsm.aizhs.top/callback?platform=feishu')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
