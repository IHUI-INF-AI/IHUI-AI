// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MasterScreen } from '../MasterScreen'

afterEach(cleanup)

const baseProps = {
  messages: [],
  sending: false,
  onSend: vi.fn(),
  onNewSession: vi.fn(),
}

describe('MasterScreen 朗读回复', () => {
  it('注入朗读能力时，总管回复下面出现「朗读」，点击把消息 id 与正文交给宿主', () => {
    const onSpeakMessage = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        messages={[
          { id: 'm1', role: 'user', content: '帮我看看今天有什么安排' },
          { id: 'm2', role: 'assistant', content: '上午两件,下午一件。' },
        ]}
        onSpeakMessage={onSpeakMessage}
      />,
    )

    const buttons = screen.getAllByRole('button', { name: '朗读' })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0])
    expect(onSpeakMessage).toHaveBeenCalledTimes(1)
    expect(onSpeakMessage).toHaveBeenCalledWith('m2', '上午两件,下午一件。')
  })

  it('正在朗读的那条改读「停止朗读」，再点交给宿主停播', () => {
    const onSpeakMessage = vi.fn()
    const onStopSpeak = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        messages={[{ id: 'm2', role: 'assistant', content: '读到一半。' }]}
        onSpeakMessage={onSpeakMessage}
        onStopSpeak={onStopSpeak}
        speakingMessageId="m2"
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '停止朗读' }))
    expect(onStopSpeak).toHaveBeenCalledTimes(1)
    expect(onSpeakMessage).not.toHaveBeenCalled()
  })

  it('没注入朗读能力就不出喇叭，宿主没接也不会多一个点不动的按钮', () => {
    render(
      <MasterScreen
        {...baseProps}
        messages={[{ id: 'm2', role: 'assistant', content: '只有正文。' }]}
      />,
    )

    expect(screen.queryByRole('button', { name: '朗读' })).toBeNull()
  })

  it('失败回执不挂朗读：那不是总管说的话，读出来会误导', () => {
    const onSpeakMessage = vi.fn()
    render(
      <MasterScreen
        {...baseProps}
        messages={[{ id: 'm3', role: 'assistant', content: '网络断了', error: true }]}
        onSpeakMessage={onSpeakMessage}
      />,
    )

    expect(screen.queryByRole('button', { name: '朗读' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
