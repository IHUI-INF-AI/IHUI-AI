// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { createElement } from 'react'
import { act, fireEvent, render, within } from '@testing-library/react'
import { BackHandler } from 'react-native'
import { describe, expect, it, vi } from 'vitest'
import { ChatFlowCanvas } from '../src/features/chat/ChatFlowCanvas'
import { ChatScreen } from '../src/features/chat/ChatScreen'
import type { TFunction } from '../src/types'

const t: TFunction = (key, params) => {
  if (!params) return key
  return `${key} ${JSON.stringify(params)}`
}

// assertRequiredPort 会拒绝箭头函数体为空实现的宿主端口,这里给具名实现。
const onNavigate = (_url: string) => {
  /* 测试内不需要真跳转 */
}
const onToast = (_message: string) => {
  /* 测试内不需要真提示 */
}

describe('RN 原生流式无限画布 ChatFlowCanvas', () => {
  it('空会话展示输入引导，并可切回经典消息列表', () => {
    const onShowClassic = vi.fn()
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [],
        isStreaming: false,
        onShowClassic,
      }),
    )
    expect(r.getByTestId('chat-flow-canvas').textContent).toContain('chat.flowCanvas.emptyTitle')
    fireEvent.click(r.getByTestId('flow-classic-button'))
    expect(onShowClassic).toHaveBeenCalledTimes(1)
  })

  it('把消息拆成输入 / 思考 / 工具 / 输出节点，并支持引用与复制', () => {
    const onQuote = vi.fn()
    const onCopy = vi.fn()
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '帮我写个脚本' },
          {
            id: 'a1',
            role: 'assistant',
            reasoning: '先想步骤',
            content: '```ts\nconst a = 1\n```\n\n第二段',
            toolCalls: [
              { id: 't1', toolName: 'read_file', status: 'done', args: { path: 'a.ts' } },
            ],
          },
        ],
        isStreaming: false,
        onQuote,
        onCopy,
      }),
    )

    expect(r.getByTestId('flow-node-u1-u-0').textContent).toContain('帮我写个脚本')
    expect(r.getByTestId('flow-node-a1-r').textContent).toContain('先想步骤')
    expect(r.getByTestId('flow-node-a1-t-t1').textContent).toContain('read_file')
    expect(r.getByTestId('flow-node-a1-c-0').textContent).toContain('const a = 1')
    expect(r.getByTestId('flow-node-a1-c-1').textContent).toContain('第二段')

    fireEvent.click(r.getByTestId('flow-node-quote-a1-c-1'))
    expect(onQuote).toHaveBeenCalledWith('第二段')

    fireEvent.click(r.getByTestId('flow-node-copy-a1-c-1'))
    expect(onCopy).toHaveBeenCalledWith('第二段')
  })

  it('共享聊天屏 flowCanvas 开关切换原生画布与经典消息列表', () => {
    const onFlowCanvasToggle = vi.fn()
    const baseProps = {
      t,
      messages: [{ id: 'u1', role: 'user', content: '你好' }],
      inputText: '',
      isStreaming: false,
      error: '',
      models: [],
      model: '',
      pickerOpen: false,
      navItems: [],
      showHeader: false,
      showModelBar: false,
      showInput: false,
      onInputTextChange: () => undefined,
      onSend: () => undefined,
      onStop: () => undefined,
      onModelChange: () => undefined,
      onPickerOpenChange: () => undefined,
      onLongPressMessage: () => undefined,
      onNavigate,
      onToast,
      onFlowCanvasToggle,
    }
    const canvas = render(createElement(ChatScreen, { ...baseProps, flowCanvas: true } as never))
    expect(within(canvas.container).getByTestId('chat-flow-canvas')).toBeTruthy()
    expect(within(canvas.container).queryByTestId('flow-canvas-switch')).toBeNull()

    const classic = render(createElement(ChatScreen, { ...baseProps, flowCanvas: false } as never))
    const classicView = within(classic.container)
    expect(classicView.queryByTestId('chat-flow-canvas')).toBeNull()
    fireEvent.click(classicView.getByTestId('flow-canvas-switch'))
    expect(onFlowCanvasToggle).toHaveBeenCalledTimes(1)
  })

  it('流式等待时展示思考提示节点', () => {
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [{ id: 'a1', role: 'assistant', content: '' }],
        isStreaming: true,
      }),
    )
    expect(r.getByText('chat.flowCanvas.thinkingHint')).toBeTruthy()
  })

  it('节点目录支持搜索、空结果提示、原始序号与一键复制全文', () => {
    const onCopy = vi.fn()
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '帮我写个脚本' },
          { id: 'a1', role: 'assistant', content: '第一段\n\n第二段' },
        ],
        isStreaming: false,
        onCopy,
      }),
    )

    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    expect(view.getByTestId('flow-directory-item-u1-u-0').textContent).toContain('1. 你输入')
    expect(view.getByTestId('flow-directory-item-a1-c-1').textContent).toContain('3. AI 输出')

    const search = view.getByTestId('flow-directory-search')
    fireEvent.change(search, { target: { value: '第二段' } })
    expect(view.queryByTestId('flow-directory-item-u1-u-0')).toBeNull()
    expect(view.queryByTestId('flow-directory-item-a1-c-0')).toBeNull()
    expect(view.getByTestId('flow-directory-item-a1-c-1').textContent).toContain('3. AI 输出')

    fireEvent.change(search, { target: { value: '找不到的词' } })
    expect(view.getByTestId('chat-flow-canvas').textContent).toContain(
      'chat.flowCanvas.searchEmpty',
    )
    fireEvent.click(view.getByTestId('flow-directory-search-clear'))
    expect(view.getByTestId('flow-directory-item-u1-u-0')).toBeTruthy()

    fireEvent.click(view.getByTestId('flow-directory-copy-all'))
    expect(onCopy).toHaveBeenCalledTimes(1)
    const copied = String(onCopy.mock.calls[0]?.[0] ?? '')
    expect(copied).toContain('### 你输入')
    expect(copied).toContain('### AI 输出')
    expect(copied).toContain('第二段')
    expect(view.getByTestId('chat-flow-canvas').textContent).toContain(
      'chat.flowCanvas.copyAllDone',
    )
  })

  it('节点目录支持按类型筛选,并保留原始序号', () => {
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '帮我写脚本' },
          { id: 'a1', role: 'assistant', content: '第一段\n\n第二段' },
        ],
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    fireEvent.click(view.getByTestId('flow-directory-kind-output'))
    expect(view.queryByTestId('flow-directory-item-u1-u-0')).toBeNull()
    expect(view.getByTestId('flow-directory-item-a1-c-0').textContent).toContain('2. AI 输出')
    expect(view.getByTestId('flow-directory-item-a1-c-1').textContent).toContain('3. AI 输出')
    expect(view.getByTestId('chat-flow-canvas').textContent).toContain(
      'chat.flowCanvas.searchMatches',
    )

    fireEvent.click(view.getByTestId('flow-directory-kind-error'))
    expect(view.queryByTestId('flow-directory-item-a1-c-0')).toBeNull()
    expect(view.getByTestId('chat-flow-canvas').textContent).toContain(
      'chat.flowCanvas.searchEmpty',
    )
    expect(view.getByTestId('flow-directory-empty-reset').textContent).toContain(
      'chat.voiceNote.groupAll',
    )
    fireEvent.click(view.getByTestId('flow-directory-empty-reset'))
    expect(view.getByTestId('flow-directory-item-u1-u-0')).toBeTruthy()

    fireEvent.change(view.getByTestId('flow-directory-search'), { target: { value: '找不到' } })
    expect(view.getByTestId('flow-directory-empty-reset').textContent).toContain(
      'chat.flowCanvas.clearSearch',
    )
    fireEvent.click(view.getByTestId('flow-directory-empty-reset'))
    expect(view.getByTestId('flow-directory-item-u1-u-0')).toBeTruthy()
  })

  it('长内容节点默认折叠为摘要，可展开与再次收起且复制仍拿到全文', () => {
    const longText = '```ts\n' + 'const answer = 42\n'.repeat(12) + '```'
    const onCopy = vi.fn()
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [{ id: 'u1', role: 'user', content: longText }],
        isStreaming: false,
        onCopy,
      }),
    )
    const view = within(r.container)
    expect(view.getByTestId('flow-node-toggle-u1-u-0').textContent).toContain('chat.msg.expand')

    fireEvent.click(view.getByTestId('flow-node-toggle-u1-u-0'))
    expect(view.getByTestId('flow-node-toggle-u1-u-0').textContent).toContain('chat.msg.collapse')
    fireEvent.click(view.getByTestId('flow-node-copy-u1-u-0'))
    expect(onCopy).toHaveBeenCalledWith(longText)

    fireEvent.click(view.getByTestId('flow-node-toggle-u1-u-0'))
    expect(view.getByTestId('flow-node-toggle-u1-u-0').textContent).toContain('chat.msg.expand')
  })

  it('节点目录每项可直接复制与引用，复制后目录保持打开，引用后回到输入区', () => {
    const onCopy = vi.fn()
    const onQuote = vi.fn()
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '帮我写个脚本' },
          { id: 'a1', role: 'assistant', content: '第一段\n\n第二段' },
        ],
        isStreaming: false,
        onCopy,
        onQuote,
      }),
    )

    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    expect(view.getByTestId('flow-directory-copy-a1-c-1').textContent).toContain(
      'chat.flowCanvas.copy',
    )
    expect(view.getByTestId('flow-directory-quote-u1-u-0').textContent).toContain(
      'chat.flowCanvas.quote',
    )
    fireEvent.click(view.getByTestId('flow-directory-copy-a1-c-1'))
    expect(onCopy).toHaveBeenCalledWith('第二段')
    expect(view.getByTestId('flow-directory-search')).toBeTruthy()
    fireEvent.click(view.getByTestId('flow-directory-copy-a1-c-0'))
    expect(onCopy).toHaveBeenLastCalledWith('第一段')
    expect(view.getByTestId('flow-directory-search')).toBeTruthy()

    fireEvent.click(view.getByTestId('flow-directory-quote-u1-u-0'))
    expect(onQuote).toHaveBeenCalledWith('帮我写个脚本')
    expect(view.queryByTestId('flow-directory-search')).toBeNull()
  })

  it('目录搜索把命中词移到摘要中部并高亮', () => {
    const longText = `${'铺垫内容'.repeat(20)}目标关键词${'收束内容'.repeat(20)}`
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [{ id: 'a1', role: 'assistant', content: longText }],
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    fireEvent.change(view.getByTestId('flow-directory-search'), {
      target: { value: '目标关键词' },
    })
    const item = view.getByTestId('flow-directory-item-a1-c-0')
    expect(item.textContent).toContain('…')
    expect(item.textContent).toContain('目标关键词')
    expect(within(item).getByText('目标关键词')).toBeTruthy()
  })

  it('节点目录默认最新优先,可切换最早优先并保留原始序号', () => {
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '帮我写脚本' },
          { id: 'a1', role: 'assistant', content: '第一段\n\n第二段' },
        ],
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    const itemIds = () =>
      Array.from(r.container.querySelectorAll('[data-testid^="flow-directory-item-"]')).map((el) =>
        el.getAttribute('data-testid'),
      )
    expect(itemIds()).toEqual([
      'flow-directory-item-a1-c-1',
      'flow-directory-item-a1-c-0',
      'flow-directory-item-u1-u-0',
    ])
    const orderButton = view.getByTestId('flow-directory-order')
    expect(orderButton.textContent).toContain('chat.flowCanvas.orderNewest')
    fireEvent.click(orderButton)
    expect(orderButton.textContent).toContain('chat.flowCanvas.orderOldest')
    expect(itemIds()).toEqual([
      'flow-directory-item-u1-u-0',
      'flow-directory-item-a1-c-0',
      'flow-directory-item-a1-c-1',
    ])
    expect(view.getByTestId('flow-directory-item-u1-u-0').textContent).toContain('1. 你输入')
  })

  it('目录搜索点结果后自动展开长节点，并在卡片顶部标出命中片段', () => {
    const longText =
      '```ts\n' +
      'const pad = "xxxxxxxx"\n'.repeat(30) +
      'const target = "TARGETKEY"\n' +
      'const tail = 1\n'.repeat(30) +
      '```'
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [{ id: 'a1', role: 'assistant', content: longText }],
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    expect(view.getByTestId('flow-node-toggle-a1-c-0').textContent).toContain('chat.msg.expand')

    fireEvent.click(view.getByTestId('flow-directory-button'))
    fireEvent.change(view.getByTestId('flow-directory-search'), {
      target: { value: 'TARGETKEY' },
    })
    fireEvent.click(view.getByTestId('flow-directory-item-a1-c-0'))

    expect(view.queryByTestId('flow-directory-search')).toBeNull()
    expect(view.getByTestId('flow-node-toggle-a1-c-0').textContent).toContain('chat.msg.collapse')
    const match = view.getByTestId('flow-node-match-a1-c-0')
    expect(match.textContent).toContain('chat.flowCanvas.searchHit')
    expect(match.textContent).toContain('TARGETKEY')
  })

  it('目录多命中时展示搜索导航条，可连续上一个/下一个并关闭', () => {
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '请帮我查苹果的价格' },
          { id: 'a1', role: 'assistant', content: '第一段苹果很甜\n\n第二段没有' },
          { id: 'a2', role: 'assistant', content: '第三段苹果很脆' },
        ],
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    fireEvent.change(view.getByTestId('flow-directory-search'), {
      target: { value: '苹果' },
    })
    fireEvent.click(view.getByTestId('flow-directory-item-a2-c-0'))

    expect(view.queryByTestId('flow-directory-search')).toBeNull()
    expect(view.getByTestId('flow-search-position').textContent).toContain(
      'chat.flowCanvas.searchPosition',
    )
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":1')
    expect(view.getByTestId('flow-search-position').textContent).toContain('"total":3')
    expect(view.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

    fireEvent.click(view.getByTestId('flow-search-next'))
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":2')
    expect(view.getByTestId('flow-node-match-a1-c-0').textContent).toContain('苹果')

    fireEvent.click(view.getByTestId('flow-search-next'))
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":3')
    expect(view.getByTestId('flow-node-match-u1-u-0').textContent).toContain('苹果')

    fireEvent.click(view.getByTestId('flow-search-next'))
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":1')
    expect(view.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

    fireEvent.click(view.getByTestId('flow-search-prev'))
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":3')

    fireEvent.click(view.getByTestId('flow-search-close'))
    expect(view.queryByTestId('flow-search-position')).toBeNull()
  })

  it('搜索位置可点击重新定位当前命中，且不改变序号与高亮', () => {
    vi.useFakeTimers()
    try {
      const r = render(
        createElement(ChatFlowCanvas, {
          t,
          messages: [
            { id: 'u1', role: 'user', content: '请帮我查苹果的价格' },
            { id: 'a1', role: 'assistant', content: '第一段苹果很甜\n\n第二段没有' },
            { id: 'a2', role: 'assistant', content: '第三段苹果很脆' },
          ],
          isStreaming: false,
        }),
      )
      const view = within(r.container)
      fireEvent.click(view.getByTestId('flow-directory-button'))
      fireEvent.change(view.getByTestId('flow-directory-search'), {
        target: { value: '苹果' },
      })
      fireEvent.click(view.getByTestId('flow-directory-item-a2-c-0'))
      fireEvent.click(view.getByTestId('flow-search-next'))

      const position = view.getByTestId('flow-search-position')
      expect(position.tagName).toBe('BUTTON')
      expect(position.getAttribute('aria-label')).toContain('chat.flowCanvas.searchRecenter')
      expect(position.textContent).toContain('"current":2')

      fireEvent.click(position)
      expect(view.getByTestId('flow-search-position').textContent).toContain('"current":2')
      expect(view.getByTestId('flow-node-match-a1-c-0').textContent).toContain('苹果')
      act(() => {
        vi.advanceTimersByTime(2500)
      })
      expect(view.getByTestId('flow-node-match-a1-c-0').textContent).toContain('苹果')
    } finally {
      vi.useRealTimers()
    }
  })

  it('Android 返回键优先关闭搜索导航条并清除高亮', () => {
    type BackEntry = {
      cb: () => boolean | null | undefined
      removed: boolean
    }
    const entries: BackEntry[] = []
    const addSpy = vi
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event: string, cb: () => boolean | null | undefined) => {
        const entry: BackEntry = { cb, removed: false }
        entries.push(entry)
        return {
          remove: () => {
            entry.removed = true
          },
        }
      })
    try {
      const r = render(
        createElement(ChatFlowCanvas, {
          t,
          messages: [
            { id: 'u1', role: 'user', content: '请帮我查苹果的价格' },
            { id: 'a1', role: 'assistant', content: '第一段苹果很甜\n\n第二段没有' },
            { id: 'a2', role: 'assistant', content: '第三段苹果很脆' },
          ],
          isStreaming: false,
        }),
      )
      const view = within(r.container)
      fireEvent.click(view.getByTestId('flow-directory-button'))
      fireEvent.change(view.getByTestId('flow-directory-search'), {
        target: { value: '苹果' },
      })
      fireEvent.click(view.getByTestId('flow-directory-item-a2-c-0'))

      expect(view.getByTestId('flow-search-position')).toBeTruthy()
      const active = entries[entries.length - 1]
      expect(active).toBeTruthy()
      let handled: boolean | null | undefined
      act(() => {
        handled = active?.cb()
      })
      expect(handled).toBe(true)
      expect(view.queryByTestId('flow-search-position')).toBeNull()
      expect(view.queryByTestId('flow-node-match-a2-c-0')).toBeNull()
      expect(active?.removed).toBe(true)
    } finally {
      addSpy.mockRestore()
    }
  })

  it('搜索导航条逐条查看时，计时结束后当前命中仍保持高亮和命中片段，关闭后恢复', () => {
    vi.useFakeTimers()
    try {
      const r = render(
        createElement(ChatFlowCanvas, {
          t,
          messages: [
            { id: 'u1', role: 'user', content: '请帮我查苹果的价格' },
            { id: 'a1', role: 'assistant', content: '第一段苹果很甜\n\n第二段没有' },
            { id: 'a2', role: 'assistant', content: '第三段苹果很脆' },
          ],
          isStreaming: false,
        }),
      )
      const view = within(r.container)
      fireEvent.click(view.getByTestId('flow-directory-button'))
      fireEvent.change(view.getByTestId('flow-directory-search'), {
        target: { value: '苹果' },
      })
      fireEvent.click(view.getByTestId('flow-directory-item-a2-c-0'))

      expect(view.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

      act(() => {
        vi.advanceTimersByTime(2500)
      })
      expect(view.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

      fireEvent.click(view.getByTestId('flow-search-next'))
      act(() => {
        vi.advanceTimersByTime(2500)
      })
      expect(view.getByTestId('flow-node-match-a1-c-0').textContent).toContain('苹果')
      expect(view.queryByTestId('flow-node-match-a2-c-0')).toBeNull()

      fireEvent.click(view.getByTestId('flow-search-close'))
      expect(view.queryByTestId('flow-node-match-a1-c-0')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('搜索导航条可返回结果列表并保留关键词与类型筛选', () => {
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '第一段苹果' },
          { id: 'u2', role: 'user', content: '第二段苹果' },
          { id: 'u3', role: 'user', content: '没有关键词' },
          { id: 'a1', role: 'assistant', content: '第三段苹果' },
        ],
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    fireEvent.change(view.getByTestId('flow-directory-search'), {
      target: { value: '苹果' },
    })
    fireEvent.click(view.getByTestId('flow-directory-kind-user'))
    fireEvent.click(view.getByTestId('flow-directory-item-u2-u-0'))
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":1')
    expect(view.getByTestId('flow-search-position').textContent).toContain('"total":2')

    fireEvent.click(view.getByTestId('flow-search-results'))
    expect(view.getByTestId('flow-directory-search')).toBeTruthy()
    expect(view.getAllByTestId(/^flow-directory-item-/)).toHaveLength(2)
    expect(view.getByTestId('flow-directory-current-u2-u-0')).toBeTruthy()
    expect(view.queryByTestId('flow-directory-current-u1-u-0')).toBeNull()

    fireEvent.click(view.getByTestId('flow-directory-item-u1-u-0'))
    expect(view.getByTestId('flow-search-position').textContent).toContain('"current":2')
    expect(view.getByTestId('flow-search-position').textContent).toContain('"total":2')

    fireEvent.click(view.getByTestId('flow-search-results'))
    expect(view.getByTestId('flow-directory-current-u1-u-0')).toBeTruthy()
    expect(view.queryByTestId('flow-directory-current-u2-u-0')).toBeNull()
  })

  it('新一轮流式输出自动回到最新输出，并收起上一轮搜索结果导航与高亮', () => {
    const messages = [
      { id: 'u1', role: 'user', content: '请帮我查苹果的价格' },
      { id: 'a1', role: 'assistant', content: '第一段苹果很甜\n\n第二段没有' },
      { id: 'a2', role: 'assistant', content: '第三段苹果很脆' },
    ]
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages,
        isStreaming: false,
      }),
    )
    const view = within(r.container)
    fireEvent.click(view.getByTestId('flow-directory-button'))
    fireEvent.change(view.getByTestId('flow-directory-search'), {
      target: { value: '苹果' },
    })
    fireEvent.click(view.getByTestId('flow-directory-item-a2-c-0'))
    // 搜索跳转后处于手动浏览状态：旧搜索导航条存在，「回到最新输出」露出。
    expect(view.getByTestId('flow-search-position')).toBeTruthy()
    expect(view.getByTestId('flow-node-match-a2-c-0')).toBeTruthy()
    expect(view.getByTestId('flow-follow-latest')).toBeTruthy()

    r.rerender(
      createElement(ChatFlowCanvas, {
        t,
        messages,
        isStreaming: true,
      }),
    )
    // 发新问题进入流式后：自动恢复跟随最新（按钮隐藏）、旧搜索条与命中高亮一起收起。
    expect(view.queryByTestId('flow-search-position')).toBeNull()
    expect(view.queryByTestId('flow-node-match-a2-c-0')).toBeNull()
    expect(view.queryByTestId('flow-follow-latest')).toBeNull()
  })

  it('错误节点先显示人话指引并收起原始报错，点查看详情才展开且复制仍是原文', () => {
    const raw =
      '模型 llm7/gpt-oss:20b 对应的 provider API key 未配置，请在 .env 或 ai_model_config 表中设置'
    const onCopy = vi.fn()
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [{ id: 'a1', role: 'assistant', content: '', error: raw }],
        isStreaming: false,
        onCopy,
      }),
    )
    const view = within(r.container)
    const body = view.getByTestId('flow-node-body-a1-e')
    expect(body.textContent).toContain('chat.flowCanvas.errorGuide.modelNotConfigured.title')
    expect(body.textContent).toContain('chat.flowCanvas.errorGuide.modelNotConfigured.hint')
    expect(body.textContent).not.toContain('ai_model_config')
    expect(view.queryByTestId('flow-node-error-raw-a1-e')).toBeNull()

    const toggle = view.getByTestId('flow-node-error-detail-a1-e')
    expect(toggle.textContent).toContain('chat.flowCanvas.errorShowDetail')
    fireEvent.click(toggle)
    expect(view.getByTestId('flow-node-error-raw-a1-e').textContent).toContain('ai_model_config')
    expect(toggle.textContent).toContain('chat.flowCanvas.errorHideDetail')
    fireEvent.click(toggle)
    expect(view.queryByTestId('flow-node-error-raw-a1-e')).toBeNull()
    expect(toggle.textContent).toContain('chat.flowCanvas.errorShowDetail')

    fireEvent.click(view.getByTestId('flow-node-copy-a1-e'))
    expect(onCopy).toHaveBeenCalledWith(raw)
  })

  it('错误节点支持一键重试,流式期间不显示重试按钮', () => {
    const raw = '网络连接失败，请检查网络后重试'
    const onRetry = vi.fn()
    const message = { id: 'a1', role: 'assistant' as const, content: '', error: raw }
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [message],
        isStreaming: false,
        onRetry,
      }),
    )
    const retry = r.getByTestId('flow-node-error-retry-a1-e')
    expect(retry.textContent).toContain('chatAlert.errorRetry')
    fireEvent.click(retry)
    expect(onRetry).toHaveBeenCalledWith('a1')

    r.rerender(
      createElement(ChatFlowCanvas, {
        t,
        messages: [message],
        isStreaming: true,
        onRetry,
      }),
    )
    expect(r.queryByTestId('flow-node-error-retry-a1-e')).toBeNull()
  })

  it('最新 AI 输出支持一键重新生成，旧输出和流式期间不显示', () => {
    const onRetry = vi.fn()
    const messages = [
      { id: 'u1', role: 'user' as const, content: '第一问' },
      { id: 'a1', role: 'assistant' as const, content: '旧回答' },
      { id: 'u2', role: 'user' as const, content: '第二问' },
      { id: 'a2', role: 'assistant' as const, content: '最新回答' },
    ]
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages,
        isStreaming: false,
        onRetry,
      }),
    )
    expect(r.queryByTestId('flow-node-regenerate-a1-c-0')).toBeNull()
    const btn = r.getByTestId('flow-node-regenerate-a2-c-0')
    expect(btn.textContent).toContain('chat.flowCanvas.regenerate')
    fireEvent.click(btn)
    expect(onRetry).toHaveBeenCalledWith('a2')

    r.rerender(
      createElement(ChatFlowCanvas, {
        t,
        messages,
        isStreaming: true,
        onRetry,
      }),
    )
    expect(r.queryByTestId('flow-node-regenerate-a2-c-0')).toBeNull()
  })

  it('多版本回答只在输出首块显示版本切换器，点开可切回历史版本', () => {
    const onSelectMessageVersion = vi.fn()
    const info = {
      rootId: 'a2',
      index: 1,
      total: 2,
      entries: [
        { id: 'a1', ordinal: 1, summary: '第一版回答' },
        { id: 'a2', ordinal: 2, summary: '第二版回答' },
      ],
    }
    const r = render(
      createElement(ChatFlowCanvas, {
        t,
        messages: [
          { id: 'u1', role: 'user', content: '问题' },
          { id: 'a2', role: 'assistant', content: '第一段\n\n第二段' },
        ],
        isStreaming: false,
        versionInfoByMessageId: new Map([['a2', info]]),
        onSelectMessageVersion,
      }),
    )
    const view = within(r.container)
    expect(view.getByTestId('flow-node-version-a2-c-0').textContent).toContain('2/2')
    expect(view.queryByTestId('flow-node-version-a2-c-1')).toBeNull()
    expect(view.queryByTestId('flow-node-version-u1-u-0')).toBeNull()

    fireEvent.click(view.getByTestId('flow-node-version-a2-c-0'))
    expect(view.getByText('ai.messageVersion.history')).toBeTruthy()
    fireEvent.click(view.getByTestId('flow-version-item-a1'))
    expect(onSelectMessageVersion).toHaveBeenCalledWith('a2', 'a1')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
