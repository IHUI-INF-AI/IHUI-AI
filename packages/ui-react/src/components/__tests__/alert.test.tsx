// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠


import * as React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Alert } from '../alert'
import { LoginErrorAlert } from '../login-form/login-error-alert'

describe('Alert 共享提示条', () => {
  it('默认以 role=alert 渲染标题、说明、语义色与可访问关闭按钮', () => {
    const html = renderToStaticMarkup(
      React.createElement(Alert, {
        variant: 'danger',
        title: '保存失败',
        description: '请检查网络后重试',
        closable: true,
        closeLabel: '关闭提示',
      }),
    )
    expect(html).toContain('role="alert"')
    expect(html).toContain('保存失败')
    expect(html).toContain('请检查网络后重试')
    expect(html).toContain('bg-red-500/5')
    expect(html).toContain('aria-label="关闭提示"')
  })

  it('登录错误提示复用同一份 Alert 实现', () => {
    const html = renderToStaticMarkup(React.createElement(LoginErrorAlert, { message: '验证码错误' }))
    expect(html).toContain('role="alert"')
    expect(html).toContain('验证码错误')
    expect(html).toContain('bg-red-500/5')
  })
})
