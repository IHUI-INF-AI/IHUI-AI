// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// @vitest-environment jsdom
/**
 * ChatFlowCanvas · 流式无限画布契约(2026-12-17 立)
 *
 * 钉住用户要的形态:AI 面板不是死消息流,而是无限画布里一个一个框往下流式输出。
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage } from '@/stores/chat'
import { copyTextToClipboard } from '@/lib/clipboard'

vi.mock('@/lib/clipboard', () => ({ copyTextToClipboard: vi.fn(async () => true) }))

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const withNs = (ns: string) => (key: string, values?: Record<string, unknown>) =>
    lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) => (values && k in values ? String(values[k]) : m))
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

const markdownRenderCounts = vi.hoisted(() => new Map<string, number>())

vi.mock('@/components/ai/markdown-stream', () => ({
  MarkdownStream: (props: { content: string; isStreaming?: boolean }) => {
    markdownRenderCounts.set(props.content, (markdownRenderCounts.get(props.content) ?? 0) + 1)
    return (
      <div data-testid="flow-markdown" data-streaming={props.isStreaming ? '1' : '0'}>
        {props.content}
      </div>
    )
  },
}))

vi.mock('@/components/chat/ChatEmptyState', () => ({
  ChatEmptyState: (props: { emptyTitle: string; emptyHint: string }) => (
    <div data-testid="flow-empty">
      {props.emptyTitle}:{props.emptyHint}
    </div>
  ),
}))

import {
  ChatFlowCanvas,
  buildFlowNodes,
  splitFlowContentBlocks,
  type FlowBuildCache,
} from '@/components/chat/chat-flow-canvas'

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', ResizeObserverStub)
  Object.defineProperty(window, 'requestAnimationFrame', {
    configurable: true,
    value: (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    },
  })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function assistantMessage(overrides: Omit<Partial<ChatMessage>, 'error'> & { error?: boolean | string } = {}): ChatMessage {
  return {
    id: 'a1',
    role: 'assistant',
    content: '',
    createdAt: 1_700_000_000_000,
    ...overrides,
  } as ChatMessage
}

describe('splitFlowContentBlocks · 文本拆框', () => {
  it('空行分段 → 每段一个输出框', () => {
    expect(splitFlowContentBlocks('第一段\n\n第二段\n\n第三段')).toEqual([
      '第一段',
      '第二段',
      '第三段',
    ])
  })

  it('长段落按句子边界切块,流式增长时切点稳定', () => {
    const sentence = '这是一个用来验证流式拆框的句子。'
    const content = sentence.repeat(12)
    const blocks = splitFlowContentBlocks(content)
    expect(blocks.length).toBeGreaterThan(1)
    expect(blocks.every((block) => block.length <= 160)).toBe(true)
    // 再追加内容不会改动已经落成的框
    const grown = splitFlowContentBlocks(`${content}后续追加的新内容。`)
    expect(grown.slice(0, blocks.length - 1)).toEqual(blocks.slice(0, -1))
  })

  it('围栏代码块整体保留,不在代码中间拆框', () => {
    const code = '```ts\nconst a = 1\n\nconst b = 2\n```'
    expect(splitFlowContentBlocks(`说明\n\n${code}`)).toEqual(['说明', code])
  })
})

describe('buildFlowNodes · 消息 → 节点框', () => {
  it('输入、思考、工具、输出依次成框,流式标记落在最后一个输出框', () => {
    const messages: ChatMessage[] = [
      { id: 'u1', role: 'user', content: '帮我分析一下', createdAt: 1 } as ChatMessage,
      assistantMessage({
        reasoning: '先读取文件',
        toolCalls: [
          {
            id: 'tc1',
            toolName: 'read_file',
            args: { path: 'README.md' },
            status: 'success',
            result: 'ok',
          } as never,
        ],
        content: '结论第一段\n\n结论第二段',
      }),
    ]
    const nodes = buildFlowNodes(messages, true)
    expect(nodes.map((node) => node.kind)).toEqual([
      'user',
      'reasoning',
      'tool',
      'output',
      'output',
    ])
    expect(nodes.at(-1)?.streaming).toBe(true)
    expect(nodes.find((node) => node.kind === 'tool')?.title).toBe('read_file')
  })

  it('助手内容为空且正在流式时出现等待框', () => {
    const nodes = buildFlowNodes([assistantMessage({ content: '' })], true)
    expect(nodes).toHaveLength(1)
    expect(nodes[0]?.kind).toBe('pending')
  })
})

describe('ChatFlowCanvas · 无限画布渲染与交互', () => {
  it('空会话渲染欢迎态', () => {
    render(<ChatFlowCanvas messages={[]} isStreaming={false} emptyTitle="开始" emptyHint="提问" />)
    expect(screen.getByTestId('flow-empty').textContent).toContain('开始:提问')
  })

  it('画布全态透明透出面板画布底，不叠第二层背景色与点阵', () => {
    const { container, rerender } = render(
      <ChatFlowCanvas messages={[]} isStreaming={false} emptyTitle="开始" emptyHint="提问" />,
    )
    let box: HTMLElement | null = screen.getByTestId('chat-flow-canvas-empty')
    expect(box.className).not.toContain('bg-background')
    expect(box.getAttribute('style')).toBeNull()

    rerender(
      <ChatFlowCanvas
        messages={[]}
        isStreaming={false}
        emptyTitle="开始"
        emptyHint="提问"
        compact
      />,
    )
    box = container.firstElementChild as HTMLElement | null
    expect(box?.className).not.toContain('bg-background')
    expect(box?.getAttribute('style')).toBeNull()

    const user = { id: 'u1', role: 'user', content: '你好', createdAt: 1 } as ChatMessage
    rerender(<ChatFlowCanvas messages={[user]} isStreaming={false} />)
    const canvas = screen.getByTestId('chat-flow-canvas')
    expect(canvas.className).not.toContain('bg-background')
    expect(canvas.style.backgroundImage).toBe('')
  })

  it('流式新增内容会多落出一个框,最后一个框保持流式态', () => {
    const user = { id: 'u1', role: 'user', content: '写一段话', createdAt: 1 } as ChatMessage
    const { rerender } = render(
      <ChatFlowCanvas
        messages={[user, assistantMessage({ content: '第一段正在输出' })]}
        isStreaming
      />,
    )
    expect(screen.getByTestId('chat-flow-canvas').getAttribute('data-flow-node-count')).toBe('2')
    let outputs = Array.from(
      document.querySelectorAll('[data-flow-node-kind="output"] [data-testid="flow-markdown"]'),
    )
    expect(outputs).toHaveLength(1)
    expect(outputs[0]?.getAttribute('data-streaming')).toBe('1')

    rerender(
      <ChatFlowCanvas
        messages={[user, assistantMessage({ content: '第一段正在输出\n\n第二段继续流出' })]}
        isStreaming
      />,
    )
    expect(screen.getByTestId('chat-flow-canvas').getAttribute('data-flow-node-count')).toBe('3')
    outputs = Array.from(
      document.querySelectorAll('[data-flow-node-kind="output"] [data-testid="flow-markdown"]'),
    )
    expect(outputs).toHaveLength(2)
    expect(outputs[1]?.textContent).toBe('第二段继续流出')
    expect(outputs[1]?.getAttribute('data-streaming')).toBe('1')
  })

  it('画布工具栏可缩放并显示百分比', () => {
    render(
      <ChatFlowCanvas
        messages={[{ id: 'u1', role: 'user', content: '你好', createdAt: 1 } as ChatMessage]}
        isStreaming={false}
      />,
    )
    expect(screen.getByTestId('chat-flow-canvas').getAttribute('data-flow-scale')).toBe('1.00')
    fireEvent.click(screen.getByRole('button', { name: '放大画布' }))
    expect(screen.getByTestId('chat-flow-canvas').getAttribute('data-flow-scale')).toBe('1.20')
    fireEvent.click(screen.getByRole('button', { name: '缩小画布' }))
    expect(screen.getByTestId('chat-flow-canvas').getAttribute('data-flow-scale')).toBe('1.00')
  })

  it('缩放后出现「回到最新输出」悬浮按钮,点击后恢复跟随并可一键重置 100%', () => {
    render(
      <ChatFlowCanvas
        messages={[{ id: 'u1', role: 'user', content: '你好', createdAt: 1 } as ChatMessage]}
        isStreaming={false}
      />,
    )
    expect(screen.queryByRole('button', { name: '回到最新输出' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '放大画布' }))
    expect(screen.getByRole('button', { name: '回到最新输出' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '回到最新输出' }))
    expect(screen.queryByRole('button', { name: '回到最新输出' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '重置缩放为百分之百' }))
    expect(screen.getByTestId('chat-flow-canvas').getAttribute('data-flow-scale')).toBe('1.00')
  })

  it('超长会话默认只铺开最近 80 个框,可一键展开更早节点', () => {
    const messages = Array.from({ length: 90 }, (_, index) => ({
      id: `u${index}`,
      role: 'user',
      content: `第 ${index} 条`,
      createdAt: index + 1,
    })) as ChatMessage[]
    render(<ChatFlowCanvas messages={messages} isStreaming={false} />)
    const canvas = screen.getByTestId('chat-flow-canvas')
    expect(canvas.getAttribute('data-flow-node-count')).toBe('90')
    expect(canvas.getAttribute('data-flow-visible-count')).toBe('80')
    const expand = screen.getByRole('button', { name: /显示更早.*10.*个框/ })
    fireEvent.click(expand)
    expect(canvas.getAttribute('data-flow-visible-count')).toBe('90')
    expect(screen.queryByRole('button', { name: /显示更早的/ })).toBeNull()
  })

  it('节点框支持一键引用回输入框', () => {
    const onQuote = vi.fn()
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '把这段引用回去', createdAt: 1 } as ChatMessage,
        ]}
        isStreaming={false}
        onQuote={onQuote}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '引用到输入框' }))
    expect(onQuote).toHaveBeenCalledWith('把这段引用回去')
  })

  it('节点目录可打开并跳转高亮目标框', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一个问题', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    const jump = screen.getByRole('button', { name: /跳转到第 2 个框/ })
    fireEvent.click(jump)
    expect(screen.queryByRole('button', { name: /跳转到第 2 个框/ })).toBeNull()
    const target = document.querySelector('[data-flow-node="a1-c-0"]')
    expect(target?.getAttribute('data-flow-highlighted')).toBe('1')
  })

  it('节点目录支持搜索过滤、空结果提示、保留原始序号与一键复制全文', async () => {
    vi.mocked(copyTextToClipboard).mockClear()
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一个问题', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答\n\n第二段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    const search = screen.getByPlaceholderText('搜索节点内容…')
    fireEvent.change(search, { target: { value: '第二段' } })
    expect(screen.queryByRole('button', { name: /跳转到第 1 个框/ })).toBeNull()
    expect(screen.getByRole('button', { name: /跳转到第 3 个框/ })).toBeTruthy()
    expect(screen.getByText('匹配 1 个')).toBeTruthy()

    fireEvent.change(search, { target: { value: '不存在的关键词' } })
    expect(screen.getByText('没有匹配的节点')).toBeTruthy()
    fireEvent.click(screen.getByTestId('flow-directory-empty-reset'))
    expect(screen.getByRole('button', { name: /跳转到第 1 个框/ })).toBeTruthy()

    fireEvent.change(search, { target: { value: '' } })
    expect(screen.getByRole('button', { name: /跳转到第 1 个框/ })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '复制全文' }))
    await waitFor(() => expect(copyTextToClipboard).toHaveBeenCalledTimes(1))
    const copied = vi.mocked(copyTextToClipboard).mock.calls[0]?.[0] ?? ''
    expect(copied).toContain('### 你输入')
    expect(copied).toContain('第一段回答')
    expect(copied).toContain('第二段回答')
    await waitFor(() => expect(screen.getByRole('button', { name: '已复制全文' })).toBeTruthy())

    fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), { target: { value: '第二段' } })
    fireEvent.click(screen.getByRole('button', { name: /跳转到第 3 个框/ }))
    expect(screen.queryByRole('button', { name: /跳转到第 3 个框/ })).toBeNull()
    expect(
      document.querySelector('[data-flow-node="a1-c-1"]')?.getAttribute('data-flow-highlighted'),
    ).toBe('1')
  })

  it('画布聚焦后支持键盘 + / 0 快速缩放与复位', () => {
    render(
      <ChatFlowCanvas
        messages={[{ id: 'u1', role: 'user', content: '你好', createdAt: 1 } as ChatMessage]}
        isStreaming={false}
      />,
    )
    const canvas = screen.getByTestId('chat-flow-canvas')
    fireEvent.keyDown(canvas, { key: '+' })
    expect(canvas.getAttribute('data-flow-scale')).toBe('1.20')
    fireEvent.keyDown(canvas, { key: '0' })
    expect(canvas.getAttribute('data-flow-scale')).toBe('1.00')
  })

  it('节点目录支持按节点类型筛选并与关键词组合', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一个问题', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答\n\n第二段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.click(screen.getByRole('button', { name: '输出' }))
    expect(screen.queryByRole('button', { name: /跳转到第 1 个框/ })).toBeNull()
    expect(screen.getByRole('button', { name: /跳转到第 2 个框/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /跳转到第 3 个框/ })).toBeTruthy()
    expect(screen.getByText('匹配 2 个')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '错误' }))
    expect(screen.getByText('没有匹配的节点')).toBeTruthy()
    fireEvent.click(screen.getByTestId('flow-directory-empty-reset'))
    expect(screen.getByRole('button', { name: /跳转到第 1 个框/ })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '全部' }))
    expect(screen.getByRole('button', { name: /跳转到第 1 个框/ })).toBeTruthy()
  })

  it('长内容节点默认折叠为摘要，可展开与再次收起', () => {
    const longCode = '```ts\n' + 'const answer = 42\n'.repeat(12) + '```'
    render(
      <ChatFlowCanvas
        messages={[assistantMessage({ id: 'a1', content: longCode })]}
        isStreaming={false}
      />,
    )
    const node = document.querySelector('[data-flow-node="a1-c-0"]')
    expect(node?.getAttribute('data-flow-collapsed')).toBe('1')
    const expand = screen.getByRole('button', { name: '展开' })
    fireEvent.click(expand)
    expect(node?.getAttribute('data-flow-collapsed')).toBeNull()
    expect(screen.getByRole('button', { name: '收起' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '收起' }))
    expect(node?.getAttribute('data-flow-collapsed')).toBe('1')
  })

  it('节点目录每项可直接复制与引用,不用先跳转到节点', async () => {
    vi.mocked(copyTextToClipboard).mockClear()
    const onQuote = vi.fn()
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一个问题', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答\n\n第二段回答' }),
        ]}
        isStreaming={false}
        onQuote={onQuote}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.click(screen.getByTestId('flow-directory-copy-a1-c-1'))
    await waitFor(() => expect(copyTextToClipboard).toHaveBeenCalledWith('第二段回答'))
    expect(screen.getByPlaceholderText('搜索节点内容…')).toBeTruthy()
    await waitFor(() =>
      expect(screen.getByTestId('flow-directory-copy-a1-c-1').textContent).toBe('已复制'),
    )

    fireEvent.click(screen.getByTestId('flow-directory-quote-u1-u-0'))
    expect(onQuote).toHaveBeenCalledWith('第一个问题')
    expect(screen.queryByPlaceholderText('搜索节点内容…')).toBeNull()
  })

  it('目录搜索把命中词移到摘要中部并用 mark 高亮', () => {
    const longText = `${'铺垫内容'.repeat(20)}目标关键词${'收束内容'.repeat(20)}`
    render(
      <ChatFlowCanvas
        messages={[assistantMessage({ id: 'a1', content: longText })]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), {
      target: { value: '目标关键词' },
    })
    const item = screen.getByTestId('flow-directory-item-a1-c-0')
    expect(item.textContent).toContain('…')
    expect(item.textContent).toContain('目标关键词')
    expect(item.querySelector('mark')?.textContent).toBe('目标关键词')
  })

  it('节点目录默认最新优先,可切换最早优先并保留原始序号,搜索支持一键清空', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一个问题', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答\n\n第二段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    const orderIds = () =>
      screen.getAllByTestId(/^flow-directory-item-/).map((el) => el.getAttribute('data-testid'))
    expect(orderIds()).toEqual([
      'flow-directory-item-a1-c-1',
      'flow-directory-item-a1-c-0',
      'flow-directory-item-u1-u-0',
    ])
    const toggle = screen.getByTestId('flow-directory-order')
    expect(toggle.textContent).toBe('最新优先')
    fireEvent.click(toggle)
    expect(toggle.textContent).toBe('最早优先')
    expect(orderIds()).toEqual([
      'flow-directory-item-u1-u-0',
      'flow-directory-item-a1-c-0',
      'flow-directory-item-a1-c-1',
    ])
    expect(screen.getByTestId('flow-directory-item-u1-u-0').textContent).toContain('1. [输入]')

    const search = screen.getByPlaceholderText('搜索节点内容…') as HTMLInputElement
    fireEvent.change(search, { target: { value: '第二段' } })
    expect(orderIds()).toEqual(['flow-directory-item-a1-c-1'])
    fireEvent.click(screen.getByTestId('flow-directory-search-clear'))
    expect(search.value).toBe('')
    expect(orderIds()).toHaveLength(3)
  })

  it('目录搜索回车直达命中节点,自动展开长节点并在卡片标出命中片段', () => {
    const longText =
      '```ts\n' +
      'const pad = "xxxxxxxx"\n'.repeat(30) +
      'const target = "TARGETKEY"\n' +
      'const tail = 1\n'.repeat(30) +
      '```'
    render(
      <ChatFlowCanvas
        messages={[assistantMessage({ id: 'a1', content: longText })]}
        isStreaming={false}
      />,
    )
    const node = () => document.querySelector('[data-flow-node="a1-c-0"]')
    expect(node()?.getAttribute('data-flow-collapsed')).toBe('1')

    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    const search = screen.getByPlaceholderText('搜索节点内容…')
    fireEvent.change(search, { target: { value: 'TARGETKEY' } })
    fireEvent.keyDown(search, { key: 'Enter' })

    expect(screen.queryByPlaceholderText('搜索节点内容…')).toBeNull()
    expect(node()?.getAttribute('data-flow-highlighted')).toBe('1')
    expect(node()?.getAttribute('data-flow-collapsed')).toBeNull()
    const match = screen.getByTestId('flow-node-match-a1-c-0')
    expect(match.textContent).toContain('命中片段')
    expect(match.textContent).toContain('TARGETKEY')
    expect(match.querySelector('mark')?.textContent).toBe('TARGETKEY')
  })

  it('目录多命中时展示搜索导航条,可连续上一个/下一个并关闭', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '请帮我查苹果的价格', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段苹果很甜\n\n第二段没有' }),
          assistantMessage({ id: 'a2', content: '第三段苹果很脆' }),
        ]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), {
      target: { value: '苹果' },
    })
    fireEvent.click(screen.getByTestId('flow-directory-item-a2-c-0'))

    expect(screen.queryByPlaceholderText('搜索节点内容…')).toBeNull()
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 1 / 3 个')
    expect(
      document.querySelector('[data-flow-node="a2-c-0"]')?.getAttribute('data-flow-highlighted'),
    ).toBe('1')
    expect(screen.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

    fireEvent.click(screen.getByTestId('flow-search-next'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 2 / 3 个')
    expect(
      document.querySelector('[data-flow-node="a1-c-0"]')?.getAttribute('data-flow-highlighted'),
    ).toBe('1')
    expect(screen.getByTestId('flow-node-match-a1-c-0').textContent).toContain('苹果')

    fireEvent.click(screen.getByTestId('flow-search-next'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 3 / 3 个')
    expect(
      document.querySelector('[data-flow-node="u1-u-0"]')?.getAttribute('data-flow-highlighted'),
    ).toBe('1')

    fireEvent.click(screen.getByTestId('flow-search-next'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 1 / 3 个')

    fireEvent.click(screen.getByTestId('flow-search-prev'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 3 / 3 个')

    fireEvent.click(screen.getByTestId('flow-search-close'))
    expect(screen.queryByTestId('flow-search-position')).toBeNull()
  })

  it('搜索导航条逐条查看时，计时结束后当前命中仍保持高亮和命中片段，关闭后恢复普通卡片', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      render(
        <ChatFlowCanvas
          messages={[
            { id: 'u1', role: 'user', content: '请帮我查苹果的价格', createdAt: 1 } as ChatMessage,
            assistantMessage({ id: 'a1', content: '第一段苹果很甜\n\n第二段没有' }),
            assistantMessage({ id: 'a2', content: '第三段苹果很脆' }),
          ]}
          isStreaming={false}
        />,
      )
      const node = (id: string) => document.querySelector(`[data-flow-node="${id}"]`)
      fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
      fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), {
        target: { value: '苹果' },
      })
      fireEvent.click(screen.getByTestId('flow-directory-item-a2-c-0'))

      expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')
      expect(screen.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

      act(() => {
        vi.advanceTimersByTime(2500)
      })
      expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')
      expect(screen.getByTestId('flow-node-match-a2-c-0').textContent).toContain('苹果')

      fireEvent.click(screen.getByTestId('flow-search-next'))
      act(() => {
        vi.advanceTimersByTime(2500)
      })
      expect(node('a1-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')
      expect(screen.getByTestId('flow-node-match-a1-c-0').textContent).toContain('苹果')
      expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBeNull()
      expect(screen.queryByTestId('flow-node-match-a2-c-0')).toBeNull()

      fireEvent.click(screen.getByTestId('flow-search-close'))
      expect(node('a1-c-0')?.getAttribute('data-flow-highlighted')).toBeNull()
      expect(screen.queryByTestId('flow-node-match-a1-c-0')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })

  it('搜索导航条可返回结果列表并保留关键词、类型筛选与排序', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一段苹果', createdAt: 1 } as ChatMessage,
          { id: 'u2', role: 'user', content: '第二段苹果', createdAt: 2 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第三段苹果' }),
        ]}
        isStreaming={false}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), {
      target: { value: '苹果' },
    })
    fireEvent.click(screen.getByRole('button', { name: '输入' }))
    fireEvent.click(screen.getByTestId('flow-directory-item-u2-u-0'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 1 / 2 个')

    fireEvent.click(screen.getByTestId('flow-search-results'))
    expect((screen.getByPlaceholderText('搜索节点内容…') as HTMLInputElement).value).toBe('苹果')
    expect(screen.getAllByTestId(/^flow-directory-item-/)).toHaveLength(2)
    expect(screen.getByRole('button', { name: '输入' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByTestId('flow-directory-current-u2-u-0')).toBeTruthy()
    expect(screen.queryByTestId('flow-directory-current-u1-u-0')).toBeNull()

    fireEvent.click(screen.getByTestId('flow-directory-item-u1-u-0'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 2 / 2 个')

    fireEvent.click(screen.getByTestId('flow-search-results'))
    expect(screen.getByTestId('flow-directory-current-u1-u-0')).toBeTruthy()
    expect(screen.queryByTestId('flow-directory-current-u2-u-0')).toBeNull()
  })

  it('搜索导航条支持回车与方向键逐条切换、Esc 退出和点击位置回到当前命中', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '请帮我查苹果的价格', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段苹果很甜\n\n第二段没有' }),
          assistantMessage({ id: 'a2', content: '第三段苹果很脆' }),
        ]}
        isStreaming={false}
      />,
    )
    const node = (id: string) => document.querySelector(`[data-flow-node="${id}"]`)
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), {
      target: { value: '苹果' },
    })
    fireEvent.click(screen.getByTestId('flow-directory-item-a2-c-0'))

    const position = screen.getByTestId('flow-search-position')
    expect(position.tagName).toBe('BUTTON')
    expect(position.getAttribute('aria-label')).toBe('回到当前搜索结果')
    expect(position.textContent).toBe('第 1 / 3 个')

    fireEvent.keyDown(document.body, { key: 'Enter' })
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 2 / 3 个')
    expect(node('a1-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')

    fireEvent.keyDown(document.body, { key: 'ArrowDown' })
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 3 / 3 个')
    expect(node('u1-u-0')?.getAttribute('data-flow-highlighted')).toBe('1')

    fireEvent.keyDown(document.body, { key: 'ArrowUp' })
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 2 / 3 个')

    fireEvent.keyDown(document.body, { key: 'Enter', shiftKey: true })
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 1 / 3 个')
    expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')

    // 点击位置文本不会改变当前序号，只是把当前命中重新居中并恢复高亮
    fireEvent.click(screen.getByTestId('flow-search-position'))
    expect(screen.getByTestId('flow-search-position').textContent).toBe('第 1 / 3 个')
    expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')

    fireEvent.keyDown(document.body, { key: 'Escape' })
    expect(screen.queryByTestId('flow-search-position')).toBeNull()
    expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBeNull()
  })

  it('新一轮流式输出开始时退出上一轮搜索导航并清除命中高亮', () => {
    const messages = [
      { id: 'u1', role: 'user', content: '请帮我查苹果的价格', createdAt: 1 } as ChatMessage,
      assistantMessage({ id: 'a1', content: '第一段苹果很甜\n\n第二段没有' }),
      assistantMessage({ id: 'a2', content: '第三段苹果很脆' }),
    ]
    const { rerender } = render(<ChatFlowCanvas messages={messages} isStreaming={false} />)
    const node = (id: string) => document.querySelector(`[data-flow-node="${id}"]`)
    fireEvent.click(screen.getByRole('button', { name: '节点目录' }))
    fireEvent.change(screen.getByPlaceholderText('搜索节点内容…'), {
      target: { value: '苹果' },
    })
    fireEvent.click(screen.getByTestId('flow-directory-item-a2-c-0'))
    expect(screen.getByTestId('flow-search-position')).toBeTruthy()
    expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBe('1')

    rerender(<ChatFlowCanvas messages={messages} isStreaming />)
    expect(screen.queryByTestId('flow-search-position')).toBeNull()
    expect(screen.queryByTestId('flow-node-match-a2-c-0')).toBeNull()
    expect(node('a2-c-0')?.getAttribute('data-flow-highlighted')).toBeNull()
  })

  it('错误节点默认显示人话指引并收起原始报错，点查看详情才展开', () => {
    const raw =
      '模型 llm7/gpt-oss:20b 对应的 provider API key 未配置，请在 .env 或 ai_model_config 表中设置'
    render(
      <ChatFlowCanvas
        messages={[assistantMessage({ id: 'a1', content: '', error: raw })]}
        isStreaming={false}
      />,
    )
    const node = document.querySelector('[data-flow-node="a1-e"]')
    expect(node?.textContent).toContain('当前模型还没有配置好')
    expect(node?.textContent).toContain('请换一个可用模型再试')
    expect(node?.textContent).not.toContain('ai_model_config')
    expect(screen.queryByTestId('flow-node-error-raw-a1-e')).toBeNull()

    const toggle = screen.getByTestId('flow-node-error-detail-a1-e')
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByTestId('flow-node-error-raw-a1-e').textContent).toContain('ai_model_config')
    expect(toggle.textContent).toBe('收起详情')

    fireEvent.click(toggle)
    expect(screen.queryByTestId('flow-node-error-raw-a1-e')).toBeNull()
    expect(toggle.textContent).toBe('查看详情')
  })

  it('错误节点支持一键重试,流式期间不显示重试按钮', () => {
    const onRetry = vi.fn()
    const message = assistantMessage({ id: 'a1', content: '', error: '网络连接失败' })
    const { rerender } = render(
      <ChatFlowCanvas messages={[message]} isStreaming={false} onRetry={onRetry} />,
    )
    const retryButton = screen.getByTestId('flow-node-error-retry-a1-e')
    expect(retryButton.textContent).toBe('重试')
    fireEvent.click(retryButton)
    expect(onRetry).toHaveBeenCalledWith('a1')

    rerender(<ChatFlowCanvas messages={[message]} isStreaming onRetry={onRetry} />)
    expect(screen.queryByTestId('flow-node-error-retry-a1-e')).toBeNull()
  })

  it('最新 AI 输出支持一键重新生成，旧输出和流式期间不显示', () => {
    const onRetry = vi.fn()
    const messages = [
      assistantMessage({ id: 'u1', role: 'user', content: '第一问' }),
      assistantMessage({ id: 'a1', content: '旧回答' }),
      assistantMessage({ id: 'u2', role: 'user', content: '第二问' }),
      assistantMessage({ id: 'a2', content: '最新回答' }),
    ]
    const { rerender } = render(
      <ChatFlowCanvas messages={messages} isStreaming={false} onRetry={onRetry} />,
    )
    expect(screen.queryByTestId('flow-node-regenerate-a1-c-0')).toBeNull()
    const regen = screen.getByTestId('flow-node-regenerate-a2-c-0')
    expect(regen.getAttribute('aria-label')).toBe('重新生成')
    expect(regen.querySelector('svg')).toBeTruthy()
    fireEvent.click(regen)
    expect(onRetry).toHaveBeenCalledWith('a2')

    rerender(<ChatFlowCanvas messages={messages} isStreaming onRetry={onRetry} />)
    expect(screen.queryByTestId('flow-node-regenerate-a2-c-0')).toBeNull()
  })

  it('输入与输出框对标 Qoder：不再渲染类型徽章/标题行/时间,输出保留圆角气泡,正文字号 14px', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一问', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    const user = document.querySelector('[data-flow-node="u1-u-0"]')
    expect(user?.textContent).not.toContain('你输入')
    expect(user?.className).toContain('rounded-2xl')
    expect(user?.className).toContain('bg-muted-soft')
    const output = document.querySelector('[data-flow-node="a1-c-0"]')
    expect(output?.textContent).not.toContain('AI 输出')
    expect(output?.className).toContain('rounded-2xl')
    expect(output?.className).toContain('border-line-container')
    expect(output?.className).toContain('bg-card')
    const outputBody = output?.querySelector('[data-flow-selectable="true"]')
    expect(outputBody?.getAttribute('style')).toContain('--text-strong: 14px')
  })

  it('思考框默认折叠成「深度思考」一行,点开显示浅色圆角框正文,再点收起', () => {
    render(
      <ChatFlowCanvas
        messages={[assistantMessage({ id: 'a1', reasoning: '先读取文件再回答', content: '结论' })]}
        isStreaming={false}
      />,
    )
    const node = document.querySelector('[data-flow-node="a1-r"]')
    expect(node?.getAttribute('data-flow-collapsed')).toBe('1')
    expect(node?.textContent).toContain('深度思考')
    expect(node?.textContent).not.toContain('先读取文件再回答')
    fireEvent.click(screen.getByRole('button', { name: '深度思考' }))
    expect(node?.getAttribute('data-flow-collapsed')).toBeNull()
    expect(node?.textContent).toContain('先读取文件再回答')
    expect(node?.querySelector('.rounded-2xl')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '深度思考' }))
    expect(node?.getAttribute('data-flow-collapsed')).toBe('1')
  })

  it('AI 输出气泡带点赞/点踩(与消息流同组件)，用户气泡与流式中不显示', () => {
    const { rerender } = render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一问', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    expect(document.querySelector('[data-testid="message-feedback-like-a1"]')).toBeTruthy()
    expect(document.querySelector('[data-testid="message-feedback-dislike-a1"]')).toBeTruthy()
    expect(document.querySelector('[data-testid="message-feedback-like-u1"]')).toBeNull()
    rerender(
      <ChatFlowCanvas messages={[assistantMessage({ id: 'a1', content: '第一段回答' })]} isStreaming />,
    )
    expect(document.querySelector('[data-testid="message-feedback-like-a1"]')).toBeNull()
  })

  it('用户气泡带「编辑」按钮(复用消息编辑弹窗)，AI 输出气泡没有', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一问', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    const userNode = document.querySelector('[data-flow-node="u1-u-0"]')
    const outputNode = document.querySelector('[data-flow-node="a1-c-0"]')
    expect(userNode?.querySelector('button[aria-label="编辑"]')).toBeTruthy()
    expect(outputNode?.querySelector('button[aria-label="编辑"]')).toBeNull()
  })

  it('气泡底部带「更多」菜单(与经典流同一份 moreItems)：点开后出现钉选/收藏/回复/评论/删除', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一问', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    const more = document.querySelector('[data-testid="flow-node-more-u1-u-0"]')
    expect(more).toBeTruthy()
    fireEvent.click(more as Element)
    expect(document.querySelector('[data-testid="message-pin-u1"]')).toBeTruthy()
    expect(document.querySelector('[data-testid="message-reply-u1"]')).toBeTruthy()
    expect(document.querySelector('[data-testid="message-delete-u1"]')).toBeTruthy()
  })

  it('输出气泡支持可见性收起(眼睛按钮)与消息样式菜单，用户气泡也带样式菜单', () => {
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一问', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    expect(document.querySelector('[data-testid="message-style-u1"]')).toBeTruthy()
    expect(document.querySelector('[data-testid="message-style-a1"]')).toBeTruthy()
    const eye = document.querySelector('[data-testid="flow-node-visibility-a1-c-0"]')
    expect(eye).toBeTruthy()
    const body = document.querySelector('[data-flow-node="a1-c-0"] [data-flow-selectable="true"]')
    expect(body?.className).not.toContain('max-h-20')
    fireEvent.click(eye as Element)
    expect(body?.className).toContain('max-h-20')
    fireEvent.click(eye as Element)
    expect(body?.className).not.toContain('max-h-20')
  })

  it('节点支持右键菜单与多选：全选选中全部节点，复制所选拿到拼接正文，取消选择清空', async () => {
    vi.mocked(copyTextToClipboard).mockClear()
    render(
      <ChatFlowCanvas
        messages={[
          { id: 'u1', role: 'user', content: '第一问', createdAt: 1 } as ChatMessage,
          assistantMessage({ id: 'a1', content: '第一段回答' }),
        ]}
        isStreaming={false}
      />,
    )
    const userNode = document.querySelector('[data-flow-node="u1-u-0"]') as Element
    fireEvent.contextMenu(userNode)
    expect(document.querySelector('[data-testid="flow-context-menu"]')).toBeTruthy()
    fireEvent.click(document.querySelector('[data-testid="flow-context-select-all"]') as Element)
    expect(document.querySelectorAll('[data-flow-node-selected="1"]').length).toBeGreaterThanOrEqual(2)

    const outputNode = document.querySelector('[data-flow-node="a1-c-0"]') as Element
    fireEvent.contextMenu(outputNode)
    fireEvent.click(document.querySelector('[data-testid="flow-context-copy"]') as Element)
    await waitFor(() => expect(copyTextToClipboard).toHaveBeenCalledTimes(1))
    const copiedText = vi.mocked(copyTextToClipboard).mock.calls[0]?.[0] ?? ''
    expect(copiedText).toContain('第一问')
    expect(copiedText).toContain('第一段回答')

    fireEvent.contextMenu(userNode)
    fireEvent.click(document.querySelector('[data-testid="flow-context-clear"]') as Element)
    expect(document.querySelectorAll('[data-flow-node-selected="1"]').length).toBe(0)
  })
})

describe('流式画布性能 · 节点复用(2026-12-17 对标 Chrome)', () => {
  it('流式增量只改最后一块时,未变节点对象引用保持不变', () => {
    const cache: FlowBuildCache = { byMessageId: new Map() }
    const user = { id: 'u1', role: 'user', content: '问题', createdAt: 1 } as ChatMessage
    const first = buildFlowNodes(
      [user, assistantMessage({ content: '第一段\n\n第二段' })],
      true,
      cache,
    )
    const second = buildFlowNodes(
      [user, assistantMessage({ content: '第一段\n\n第二段继续增长' })],
      true,
      cache,
    )
    // 用户框 + 第一段输出框都没变 → 复用同一对象,下游 React.memo 直接跳过重渲染
    expect(second[0]).toBe(first[0])
    expect(second[1]).toBe(first[1])
    expect(second[2]).not.toBe(first[2])
    expect(second[2]?.text).toBe('第二段继续增长')
  })

  it('完全没变的旧消息直接命中缓存,不再重新拆块', () => {
    const cache: FlowBuildCache = { byMessageId: new Map() }
    const messages = [
      { id: 'u1', role: 'user', content: '问题', createdAt: 1 } as ChatMessage,
      assistantMessage({ content: '回答' }),
    ]
    const first = buildFlowNodes(messages, true, cache)
    const second = buildFlowNodes(messages, true, cache)
    expect(second).toEqual(first)
    second.forEach((node, index) => expect(node).toBe(first[index]))
  })

  it('流式每来一个 token 只重渲染最后一块,已落成的前序输出框不重渲染', () => {
    markdownRenderCounts.clear()
    const first = assistantMessage({ content: '第一段\n\n第二段' })
    const { rerender } = render(<ChatFlowCanvas messages={[first]} isStreaming />)
    expect(markdownRenderCounts.get('第一段')).toBe(1)
    expect(markdownRenderCounts.get('第二段')).toBe(1)

    markdownRenderCounts.clear()
    const grown = assistantMessage({ content: '第一段\n\n第二段继续增长' })
    rerender(<ChatFlowCanvas messages={[grown]} isStreaming />)
    expect(markdownRenderCounts.get('第一段') ?? 0).toBe(0)
    expect(markdownRenderCounts.get('第二段继续增长')).toBe(1)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
