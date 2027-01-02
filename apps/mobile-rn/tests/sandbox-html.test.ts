// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
import { describe, expect, it } from 'vitest'
import { wrapSandboxHtml } from '../src/lib/sandbox-html'

describe('AI 技能 HTML 沙箱包装', () => {
  it('碎片 HTML 被包成完整文档并注入禁脚本 CSP 与基础样式', () => {
    const out = wrapSandboxHtml('<h1>周报</h1><script>alert(1)</script>')
    expect(out).toContain('<!doctype html>')
    expect(out).toContain("default-src 'none'")
    expect(out).toContain('<h1>周报</h1>')
    expect(out.indexOf('Content-Security-Policy')).toBeLessThan(out.indexOf('<h1>周报</h1>'))
  })

  it('已有 head 的文档保留原内容，只在 head 内追加 CSP', () => {
    const out = wrapSandboxHtml('<html><head><title>报告</title></head><body>正文</body></html>')
    expect(out).toContain('<title>报告</title>')
    expect(out).toContain('Content-Security-Policy')
    expect(out.match(/<head>/g)?.length).toBe(1)
    expect(out).toContain('正文')
  })

  it('内嵌 HarmonyOS Sans SC 四字重 data URI 字体，且 CSP 允许 font-src data:', () => {
    const out = wrapSandboxHtml('<h1>周报</h1>')
    expect(out).toContain("font-src data:")
    expect(out.match(/@font-face\{/g)?.length).toBe(4)
    expect(out.match(/data:font\/woff2;base64,/g)?.length).toBe(4)
    expect(out).toContain('font-weight:300')
    expect(out).toContain('font-weight:400')
    expect(out).toContain('font-weight:500')
    expect(out).toContain('font-weight:600 800')
    expect(out).toContain('HarmonyOS Sans SC')
    // wOFF2 base64 magic = d09GMg == "wOF2"
    expect(out).toContain("base64,d09GMg")
  })

  it('已有 html 但缺 head 时补 head 且不重复包 html', () => {
    const out = wrapSandboxHtml('<html><body>内容</body></html>')
    expect(out).toContain('<head><meta http-equiv="Content-Security-Policy"')
    expect(out.match(/<html/g)?.length).toBe(1)
  })
})
