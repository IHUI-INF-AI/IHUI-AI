// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// 主题切换零帧过渡守卫契约:任何 <html class> 主题切换都必须先禁用首帧过渡,
// 不允许暗色背景已生效、带 transition 的按钮仍停在亮色首帧(李总 2026-12-27 定规)。

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

import { THEME_SWITCH_GUARD_SCRIPT } from '../theme-switch-guard'

const webRoot = resolve(__dirname, '../../..')
const layout = readFileSync(resolve(webRoot, 'app/layout.tsx'), 'utf8')
const css = readFileSync(resolve(webRoot, 'app/theme-switch-guard.css'), 'utf8')

describe('主题切换零帧过渡守卫', () => {
  it('layout 在 head 安装守卫脚本并加载首帧禁过渡样式', () => {
    expect(layout).toContain("import './theme-switch-guard.css'")
    expect(layout).toContain('data-ihui-theme-switch-guard="1"')
    expect(layout).toContain('THEME_SWITCH_GUARD_SCRIPT')
    expect(layout.indexOf('data-ihui-theme-switch-guard="1"')).toBeLessThan(layout.indexOf('</head>'))
  })

  it('脚本监听 html class 变化,并在绘制前设置/随后撤销 data-theme-switching', () => {
    expect(THEME_SWITCH_GUARD_SCRIPT).toContain('new MutationObserver')
    expect(THEME_SWITCH_GUARD_SCRIPT).toContain("attributeFilter:['class']")
    expect(THEME_SWITCH_GUARD_SCRIPT).toContain("setAttribute('data-theme-switching','1')")
    expect(THEME_SWITCH_GUARD_SCRIPT).toContain("removeAttribute('data-theme-switching')")
    expect(THEME_SWITCH_GUARD_SCRIPT).toContain('root.getBoundingClientRect()')
    expect(THEME_SWITCH_GUARD_SCRIPT).toContain('requestAnimationFrame')
  })

  it('守卫样式在首帧强制关闭全部元素及伪元素的过渡,并取消滚动条颜色过渡', () => {
    expect(css).toContain('html[data-theme-switching],')
    expect(css).toContain('html[data-theme-switching] *')
    expect(css).toContain('html[data-theme-switching] *::before')
    expect(css).toContain('html[data-theme-switching] *::after')
    expect(css).toMatch(/transition:\s*none\s*!important/)
    expect(css).toMatch(/\.thin-scroll\s*\{[^}]*transition:\s*none\s*!important/)
  })
})