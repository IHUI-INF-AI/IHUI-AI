// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const { copyMock } = vi.hoisted(() => ({ copyMock: vi.fn() }))

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  return {
    useTranslations: (ns = '') => (key: string) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (match) => match),
  }
})

vi.mock('@/hooks/use-clipboard', () => ({
  useClipboard: () => ({ copy: copyMock, copied: false }),
}))

import type { ChatMessage } from '@/stores/chat'
import {
  MasterFloatAssist,
  latestMasterResult,
  plainMasterResult,
  summarizeMasterResult,
} from '../master-float-assist'

afterEach(() => {
  cleanup()
  copyMock.mockReset()
})

function message(role: 'user' | 'assistant', content: string, id = `${role}-1`): ChatMessage {
  return { id, role, content, createdAt: 1 } as ChatMessage
}

describe('MasterFloatAssist（悬浮窗 2.0 结果卡与快速追问）', () => {
  it('剥离 Markdown 记号并截断摘要', () => {
    expect(plainMasterResult('## 结论\n- **已完成** `部署`')).toBe('结论\n已完成 部署')
    expect(summarizeMasterResult('## 结论\n- **已完成** `部署`')).toBe('结论 已完成 部署')
    expect(summarizeMasterResult('一二三四五六', 4)).toBe('一二三四…')
  })

  it('最后一条不是总管回答时不出结果卡', () => {
    expect(latestMasterResult([message('assistant', '回答')])).not.toBeNull()
    expect(latestMasterResult([message('assistant', '回答'), message('user', '再问')])).toBeNull()
    expect(latestMasterResult([message('assistant', '   ')])).toBeNull()
  })

  it('显示最近结果卡，支持复制、展开与收起，三枚快速追问直接发送', () => {
    const onSend = vi.fn()
    const long = '## 结论\n' + '已经完成部署并核对了健康检查。'.repeat(12) + '\n- **下一步**：观察十分钟'
    render(<MasterFloatAssist messages={[message('assistant', long)]} sending={false} onSend={onSend} />)

    expect(screen.getByTestId('master-float-result-card')).toBeTruthy()
    expect(screen.getByText('最近结果')).toBeTruthy()
    expect(screen.getByTestId('master-float-result-summary').textContent).toContain('结论')

    fireEvent.click(screen.getByTestId('master-float-result-copy'))
    expect(copyMock).toHaveBeenCalledWith(long)

    fireEvent.click(screen.getByTestId('master-float-result-toggle'))
    expect(screen.getByTestId('master-float-result-summary').textContent).toContain('观察十分钟')
    fireEvent.click(screen.getByTestId('master-float-result-toggle'))
    expect(screen.getByTestId('master-float-result-summary').className).toContain('line-clamp-2')

    fireEvent.click(screen.getByTestId('master-float-quick-continue'))
    fireEvent.click(screen.getByTestId('master-float-quick-next'))
    fireEvent.click(screen.getByTestId('master-float-quick-summarize'))
    expect(onSend.mock.calls.map((call) => call[0])).toEqual([
      '继续展开',
      '下一步怎么做',
      '整理成三条要点',
    ])
  })

  it('收起结果卡后仍保留快速追问；回答流式中整体隐藏', () => {
    const onSend = vi.fn()
    const { rerender } = render(
      <MasterFloatAssist messages={[message('assistant', '已完成')]} sending={false} onSend={onSend} />,
    )
    fireEvent.click(screen.getByTestId('master-float-result-dismiss'))
    expect(screen.queryByTestId('master-float-result-card')).toBeNull()
    expect(screen.getByTestId('master-float-quick-continue')).toBeTruthy()

    rerender(<MasterFloatAssist messages={[message('assistant', '已完成')]} sending onSend={onSend} />)
    expect(screen.queryByTestId('master-float-assist')).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
