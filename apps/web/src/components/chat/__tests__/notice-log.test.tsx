// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * ChatNoticeEntries(web 对话流内提示条)渲染单测。
 *
 * 只钉四条最容易回退的判据:
 * ① 空列表**不出图**(否则每条消息尾部都挂一条空边框);
 * ② 有记录时文案上屏,且带上类型标记(便于断言语义色走对了分支);
 * ③ 连续同文同类型折叠成一条并标 ×N(桌面桥接降级反复刷屏的根治点);
 * ④ 不连续的同文不合并(错/警交替时各说各的)。
 */
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import type { ChatNotice } from '@ihui/shared/chat/notice-log'
import { ChatNoticeEntries } from '../notice-log'

function notice(over: Partial<ChatNotice> = {}): ChatNotice {
  return { id: 'n1', kind: 'info', text: '提示', ts: 1000, ...over }
}

describe('ChatNoticeEntries', () => {
  it('空列表不出图', () => {
    const { container } = render(<ChatNoticeEntries notices={[]} />)
    expect(container.querySelector('[data-testid="chat-notice-entries"]')).toBeNull()
    expect(container.textContent).toBe('')
  })

  it('有记录时文案与类型标记都上屏', () => {
    const { getByText, container } = render(
      <ChatNoticeEntries
        notices={[
          notice({ id: 'a', kind: 'error', text: '网络异常,请稍后重试' }),
          notice({ id: 'b', kind: 'success', text: '已保存' }),
        ]}
      />,
    )
    expect(getByText('网络异常,请稍后重试')).toBeTruthy()
    expect(getByText('已保存')).toBeTruthy()
    const rows = container.querySelectorAll('[data-notice-kind]')
    expect(rows).toHaveLength(2)
    expect(rows[0]?.getAttribute('data-notice-kind')).toBe('error')
    expect(rows[1]?.getAttribute('data-notice-kind')).toBe('success')
  })

  it('连续同文同类型折叠成一条并标 ×N', () => {
    const { getByText, container } = render(
      <ChatNoticeEntries
        notices={[
          notice({ id: 'a', kind: 'warning', text: '正在重连服务', ts: 100 }),
          notice({ id: 'b', kind: 'warning', text: '正在重连服务', ts: 200 }),
          notice({ id: 'c', kind: 'warning', text: '正在重连服务', ts: 300 }),
        ]}
      />,
    )
    expect(container.querySelectorAll('[data-notice-kind]')).toHaveLength(1)
    expect(getByText('正在重连服务 ×3')).toBeTruthy()
  })

  it('历史噪声不进入对话流;真实错误照常显示', () => {
    const { queryByText, getByText } = render(
      <ChatNoticeEntries
        notices={[
          notice({
            id: 'a',
            kind: 'warning',
            text: '桌面端部分功能正在准备中，更新完成后自动可用。',
          }),
          notice({ id: 'b', kind: 'error', text: '请先完成人机验证' }),
          notice({ id: 'd', kind: 'error', text: '按模板监看 · 服务内部错误' }),
          notice({ id: 'c', kind: 'error', text: '按模板监看 · 浏览器内核已断开' }),
        ]}
      />,
    )
    expect(queryByText(/桌面端部分功能正在准备中/)).toBeNull()
    expect(queryByText('请先完成人机验证')).toBeNull()
    expect(queryByText('按模板监看 · 服务内部错误')).toBeNull()
    expect(getByText('按模板监看 · 浏览器内核已断开')).toBeTruthy()
  })

  it('不连续的同文不合并', () => {
    const { getAllByText, container } = render(
      <ChatNoticeEntries
        notices={[
          notice({ id: 'a', kind: 'warning', text: '同样的字' }),
          notice({ id: 'b', kind: 'error', text: '同样的字' }),
        ]}
      />,
    )
    expect(container.querySelectorAll('[data-notice-kind]')).toHaveLength(2)
    expect(getAllByText('同样的字')).toHaveLength(2)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
