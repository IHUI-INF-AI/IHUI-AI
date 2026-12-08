// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'
import {
  buildWebviewBridgeRuntimeScript,
  buildWebviewResultUrl,
  createWebviewBridgeEvent,
  parseWebviewBridgeEvent,
  parseWebviewResultUrl,
  postWebviewBridgeEvent,
} from '../webview-bridge'

const base = { type: 'nav' as const, action: 'back', status: 'ok' as const, ts: 1_700_000_000_000 }

describe('webview-bridge 信封', () => {
  it('构造 → JSON → 解析 往返一致', () => {
    const event = createWebviewBridgeEvent({ ...base, payload: { from: 'h5', ok: true, n: 1 } })
    const parsed = parseWebviewBridgeEvent(JSON.stringify(event))
    expect(parsed).toEqual(event)
  })

  it('deep-link 回跳 URL 往返一致', () => {
    const event = createWebviewBridgeEvent({
      ...base,
      type: 'payment',
      action: 'paid',
      payload: { orderNo: 'A1' },
    })
    const url = buildWebviewResultUrl('ihui', event)
    expect(url.startsWith('ihui://webview/result?')).toBe(true)
    expect(parseWebviewResultUrl(url)).toEqual(event)
  })

  it('拒绝非法版本 / 动作 / 状态 / 载荷', () => {
    expect(parseWebviewBridgeEvent({ ...base, v: 2 })).toBeNull()
    expect(parseWebviewBridgeEvent({ ...base, v: 1, action: '../back' })).toBeNull()
    expect(parseWebviewBridgeEvent({ ...base, v: 1, status: 'done' })).toBeNull()
    expect(parseWebviewBridgeEvent({ ...base, v: 1, payload: { fn: () => 1 } })).toBeNull()
    expect(parseWebviewBridgeEvent({ ...base, v: 1, payload: { nested: { x: 1 } } })).toBeNull()
    expect(parseWebviewBridgeEvent('not-json')).toBeNull()
  })

  it('拒绝超长字符串与超量键', () => {
    expect(parseWebviewBridgeEvent({ ...base, v: 1, payload: { s: 'x'.repeat(513) } })).toBeNull()
    const big = Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`k${i}`, i]))
    expect(parseWebviewBridgeEvent({ ...base, v: 1, payload: big })).toBeNull()
  })

  it('运行时脚本只暴露 post，且两座桥都在', () => {
    const script = buildWebviewBridgeRuntimeScript()
    expect(script).toContain('window.IHUIWebView')
    expect(script).toContain('ReactNativeWebView')
    expect(script).toContain('wx.miniProgram')
  })

  it('postWebviewBridgeEvent：无桥返回 false，有桥原样投递', () => {
    expect(postWebviewBridgeEvent(createWebviewBridgeEvent(base))).toBe(false)
    const sent: unknown[] = []
    const host = globalThis as unknown as {
      IHUIWebView?: { post: (event: unknown) => void }
    }
    host.IHUIWebView = { post: (event) => sent.push(event) }
    try {
      const event = createWebviewBridgeEvent(base)
      expect(postWebviewBridgeEvent(event)).toBe(true)
      expect(sent).toEqual([event])
    } finally {
      delete host.IHUIWebView
    }
  })
})
