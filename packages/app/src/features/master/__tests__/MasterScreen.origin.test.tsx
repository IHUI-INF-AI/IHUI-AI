// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 移动端「来源页感知」回归 —— 移动端没有 Web 那种常驻侧栏,用户的真实路径是
 * "从某一页跳进总管来问这一页的事"。这条能力有三处必须量到,缺一处就等于没做:
 *
 *  - 没有来源页时不显示感知条(否则每一屏都挂一条"从 undefined 页过来"的假上下文);
 *  - 有来源页与记录号时显示完整标签「订单 #12345」(记录号是 AI 直接查记录的唯一凭据);
 *  - 点感知条把 buildPageAssistPrompt 的产物写进输入框,**且不自动发送** ——
 *    是否发给 AI 必须由用户自己决定(与 Web / 插件同一口径)。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MasterScreen } from '../MasterScreen'

const baseProps = {
  messages: [],
  sending: false,
  onSend: vi.fn(),
  onNewSession: vi.fn(),
}

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe('MasterScreen 来源页感知', () => {
  it('没有来源页时不渲染感知条,也不在空态提"从哪页来"', () => {
    render(<MasterScreen {...baseProps} />)
    expect(screen.queryByLabelText(/^接着.*聊$/)).toBeNull()
    expect(document.body.textContent).not.toContain('我看见你从')
  })

  it('有来源页与记录号时显示「接着「订单 #12345」聊」', () => {
    render(
      <MasterScreen
        {...baseProps}
        originPageName="订单"
        originEntityId="12345"
        originPathname="/orders/12345"
      />,
    )
    expect(screen.getByLabelText('接着订单 #12345聊')).toBeTruthy()
    expect(document.body.textContent).toContain('接着「订单 #12345」聊')
  })

  it('只有页名没有记录号时不带空 # 号', () => {
    render(<MasterScreen {...baseProps} originPageName="钱包" />)
    expect(screen.getByLabelText('接着钱包聊')).toBeTruthy()
    expect(document.body.textContent).not.toContain('#')
  })

  it('空态欢迎写明从哪一页进来', () => {
    render(<MasterScreen {...baseProps} originPageName="订单" />)
    expect(document.body.textContent).toContain('我看见你从「订单」页进来')
  })

  it('点感知条把页面名/路由/记录号写进输入框,且不自动发送', () => {
    render(
      <MasterScreen
        {...baseProps}
        originPageName="订单"
        originEntityId="12345"
        originPathname="/orders/12345"
      />,
    )
    fireEvent.click(screen.getByLabelText('接着订单 #12345聊'))
    const input = screen.getByLabelText('跟总管说点什么…') as HTMLInputElement
    expect(input.value).toContain('「订单」')
    expect(input.value).toContain('/orders/12345')
    expect(input.value).toContain('12345')
    expect(baseProps.onSend).not.toHaveBeenCalled()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
