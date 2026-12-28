// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const hoisted = vi.hoisted(() => ({ onClick: null as null | (() => void) }))

vi.mock('@tarojs/taro', () => ({
  default: { navigateTo: vi.fn(), setClipboardData: vi.fn(() => Promise.resolve()) },
}))
vi.mock('@tarojs/components', () => {
  const make = (tag: string) => {
    const Comp = (props: Record<string, unknown>) => {
      if (typeof props.onClick === 'function') hoisted.onClick = props.onClick as () => void
      return createElement(tag, props)
    }
    Comp.displayName = `TaroStub_${tag}`
    return Comp
  }
  return { View: make('div'), Text: make('span'), RichText: make('div') }
})
vi.mock('@/host/on-toast', () => ({ onToast: vi.fn() }))
vi.mock('@/i18n', () => ({ useTt: () => (_key: string, fallback: string) => fallback }))
vi.mock('@/utils/webview-nav', () => ({ navigateToWebView: vi.fn() }))

import { navigateToWebView } from '@/utils/webview-nav'
import WebView, { WebView as NamedWebView, isNavigableWebViewUri } from './native-webview'

describe('rn-compat react-native-webview', () => {
  it('sandbox html 用原生 RichText 渲染', () => {
    const html = renderToStaticMarkup(createElement(WebView, { source: { html: '<p>你好</p>' } }))
    expect(html).toContain('你好')
  })

  it('只把 http(s) 外链交给端内 WebView 页', () => {
    expect(isNavigableWebViewUri('https://www.aizhs.top/chat')).toBe(true)
    expect(isNavigableWebViewUri(' http://example.com ')).toBe(true)
    expect(isNavigableWebViewUri('about:blank')).toBe(false)
    expect(isNavigableWebViewUri('weixin://pay')).toBe(false)
  })

  it('默认导出与命名导出是同一实现，并可渲染外链入口', () => {
    expect(NamedWebView).toBe(WebView)
    const html = renderToStaticMarkup(
      createElement(WebView, { source: { uri: 'https://www.aizhs.top/chat' } }),
    )
    expect(html).toContain('https://www.aizhs.top/chat')
    expect(navigateToWebView).not.toHaveBeenCalled()
    hoisted.onClick?.()
    expect(navigateToWebView).toHaveBeenCalledWith('https://www.aizhs.top/chat')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
