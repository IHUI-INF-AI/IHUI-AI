// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { mergeMessages } from '@ihui/i18n/loader'
import { ICON_BUTTON_SIZES } from '@ihui/design-tokens'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    let node: unknown = zh
    for (const part of `${ns}.${key}`.split('.')) {
      node = (node as Record<string, unknown> | undefined)?.[part]
    }
    return typeof node === 'string' ? node : key
  }
  const nsCache = new Map<string, (key: string, values?: Record<string, unknown>) => string>()
  const withNs = (ns: string) => {
    const cached = nsCache.get(ns)
    if (cached) return cached
    const fn = (key: string, values?: Record<string, unknown>) =>
      lookup(ns, key).replace(/\{(\w+)\}/g, (m, k) =>
        values && k in values ? String(values[k]) : m,
      )
    nsCache.set(ns, fn)
    return fn
  }
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

vi.mock('next-themes', () => ({
  useTheme: () => ({ resolvedTheme: 'light' }),
}))
vi.mock('next/dynamic', async () => {
  const React = await import('react')
  return {
    default: () =>
      function DynamicMock(props: Record<string, unknown>) {
        if (!props.open) return null
        return React.createElement('div', {
          'data-testid': 'realtime-voice-dialog',
          'data-autostart': String(Boolean(props.autoStart)),
        })
      },
  }
})

const webMessages = JSON.parse(
  readFileSync(join(process.cwd(), '../../packages/i18n/messages/web/zh-CN.json'), 'utf8'),
) as Record<string, unknown>
const sharedMessages = JSON.parse(
  readFileSync(join(process.cwd(), '../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
) as Record<string, unknown>
const messages = mergeMessages(sharedMessages as never, webMessages as never) as unknown as Record<
  string,
  unknown
>

import { WebMasterComposer } from '../web-master-composer'
import { MASTER_VOICE_DIALOG_EVENT } from '../MasterVoiceButton'
import {
  resetPendingAiPrompt,
  setPendingAiPrompt,
  takePendingAiPrompt,
} from '@/lib/ai-handoff-pending'

afterEach(() => {
  cleanup()
  resetPendingAiPrompt()
  vi.restoreAllMocks()
})

function renderComposer(overrides: Partial<React.ComponentProps<typeof WebMasterComposer>> = {}) {
  const onSend = vi.fn(() => true)
  const onStop = vi.fn()
  const utils = render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <WebMasterComposer
        placeholder="给总管发消息"
        isStreaming={false}
        onSend={onSend}
        onStop={onStop}
        {...overrides}
      />
    </NextIntlClientProvider>,
  )
  return { ...utils, onSend, onStop }
}

describe('WebMasterComposer（跨端共享 MasterComposer 的 Web 薄壳）', () => {
  it('通过 react-native-web 渲染共享输入卡，可输入并点击发送', () => {
    const { onSend } = renderComposer()
    const input = screen.getByPlaceholderText('给总管发消息') as HTMLTextAreaElement
    expect(screen.getByTestId('master-composer-plus')).toBeTruthy()
    expect(screen.getByTestId('master-composer-voice')).toBeTruthy()
    fireEvent.change(input, { target: { value: '  你好总管  ' } })
    const send = screen.getByTestId('master-composer-send')
    fireEvent.click(send)
    expect(onSend).toHaveBeenCalledWith('你好总管', undefined)
  })

  it('发送与停止按钮走共享图标按钮 icon-xs 档（28×28，图标 16px，不另写尺寸）', () => {
    renderComposer()
    const send = screen.getByTestId('master-composer-send')
    // 尺寸判据只认共享 token（ICON_BUTTON_SIZES.xs.box = h-7 w-7），不写死旧像素值
    expect(send.className).toContain(ICON_BUTTON_SIZES.xs.box)
    // 图标尺寸由 Button 基座的 [&_svg]:size-4 统一决定，图标自身不得再带 h-3.5
    expect(send.className).toContain('[&_svg]:size-4')
    expect(send.querySelector('svg')?.getAttribute('class') ?? '').not.toContain('h-3.5')
    cleanup()
    renderComposer({ isStreaming: true })
    const stop = screen.getByTestId('master-composer-stop')
    expect(stop.className).toContain(ICON_BUTTON_SIZES.xs.box)
    expect(stop.className).toContain('[&_svg]:size-4')
    expect(stop.querySelector('svg')?.getAttribute('class') ?? '').not.toContain('h-3.5')
  })

  it('Enter 发送、Shift+Enter 换行，发送成功后清空草稿', () => {
    const { onSend } = renderComposer()
    const input = screen.getByPlaceholderText('给总管发消息') as HTMLTextAreaElement
    fireEvent.change(input, { target: { value: '第一条' } })
    fireEvent.keyDown(input, { key: 'Enter', shiftKey: true })
    expect(onSend).not.toHaveBeenCalled()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSend).toHaveBeenCalledTimes(1)
    expect((input as HTMLTextAreaElement).value).toBe('')
  })

  it('流式态只保留一枚停止按钮，草稿不新增长出按钮，Enter 走排队跟进', () => {
    const onQueueFollowUp = vi.fn(() => true)
    const { onStop } = renderComposer({ isStreaming: true, onQueueFollowUp })
    const input = screen.getByPlaceholderText('给总管发消息') as HTMLTextAreaElement
    expect(screen.getByTestId('master-composer-stop')).toBeTruthy()
    expect(screen.queryByTestId('master-composer-send')).toBeNull()
    expect(screen.queryByTestId('master-composer-interrupt')).toBeNull()
    fireEvent.change(input, { target: { value: '换个问题' } })
    // 李总二次收口:流式草稿非空也不得并排长出第二枚发送按钮
    expect(screen.queryByTestId('master-composer-send')).toBeNull()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onQueueFollowUp).toHaveBeenCalledWith('换个问题', undefined)
    expect((input as HTMLTextAreaElement).value).toBe('')
    fireEvent.click(screen.getByTestId('master-composer-stop'))
    expect(onStop).toHaveBeenCalledTimes(1)
  })

  it('没有新会话入口时加号仍可打开菜单添加附件', () => {
    renderComposer()
    const plus = screen.getByTestId('master-composer-plus') as HTMLButtonElement
    expect(plus.disabled).toBe(false)
    fireEvent.click(plus)
    expect(screen.getByRole('menuitem', { name: '添加附件' })).toBeTruthy()
  })

  it('面板首次展开时取走挂起的交接提示词并预填', () => {
    setPendingAiPrompt('总管，请统一协调我的协作团队')
    renderComposer()
    const input = screen.getByPlaceholderText('给总管发消息') as HTMLTextAreaElement
    expect(input.value).toBe('总管，请统一协调我的协作团队')
    expect(takePendingAiPrompt()).toBeNull()
  })

  it('面板已打开时实时接收交接提示词，且关闭重开不重复回填', () => {
    renderComposer()
    const input = screen.getByPlaceholderText('给总管发消息') as HTMLTextAreaElement
    fireEvent.change(input, { target: { value: '旧草稿' } })
    act(() => setPendingAiPrompt('新的协调提示词'))
    expect(input.value).toBe('新的协调提示词')
    expect(takePendingAiPrompt()).toBeNull()
  })

  it('悬浮窗顶栏语音入口派发事件后打开实时语音胶囊并直接开录；工具栏入口保持先弹胶囊', () => {
    renderComposer()
    act(() => {
      window.dispatchEvent(new CustomEvent(MASTER_VOICE_DIALOG_EVENT))
    })
    expect(screen.getByTestId('realtime-voice-dialog').getAttribute('data-autostart')).toBe('true')

    cleanup()
    renderComposer()
    fireEvent.click(screen.getByTestId('master-composer-voice'))
    expect(screen.getByTestId('realtime-voice-dialog').getAttribute('data-autostart')).toBe('false')
  })
})
