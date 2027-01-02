// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment jsdom
// 号池通道(api pool-chat-stream)不发 plan_updated:步骤由本轮 toolCalls 经共享层
// planStepsFromToolCalls 折算。本用例钉住 Web 端选择器认 toolCalls 消息,能长出
// 「步骤 x / y」计数与可展开的步骤详情清单(与 Qoder 同形态)。
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { formatIcu, hasIcuSyntax } from '@ihui/i18n'
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const harness = vi.hoisted(() => ({
  chat: {
    conversationId: 1,
    isStreaming: true,
    messages: [
      {
        id: 'assistant-1',
        role: 'assistant',
        content: '',
        toolCalls: [
          { id: 'c1', toolName: 'web_search', args: { query: '长春天气' }, status: 'success' },
          { id: 'c2', toolName: 'web_search', args: { query: '穿衣建议' }, status: 'running' },
        ],
      },
    ] as unknown[],
  },
  agent: {
    isStreaming: false,
    planSteps: [] as unknown[],
    changes: [] as unknown[],
    overview: { status: 'idle' },
    currentTask: { kind: 'idle', toolName: '', label: '' },
  },
}))

vi.mock('@/stores/chat', () => ({
  useChatStore: (selector: (s: typeof harness.chat) => unknown) => selector(harness.chat),
}))

vi.mock('@/hooks/use-agent-progress', () => ({
  useAgentProgress: () => harness.agent,
}))

vi.mock('next-intl', async () => {
  const { readFileSync: readFile } = await import('node:fs')
  const { dirname: dir, join: cat } = await import('node:path')
  const { fileURLToPath: toPath } = await import('node:url')
  const { formatIcu: renderIcu, hasIcuSyntax: hasIcu } = await import('@ihui/i18n')
  const pack = cat(
    dir(toPath(import.meta.url)),
    '../../../../../../packages/i18n/messages/shared/zh-CN.json',
  )
  const taskStatus = (JSON.parse(readFile(pack, 'utf8')) as { taskStatus: Record<string, string> })
    .taskStatus
  return {
    useTranslations:
      (ns: string) =>
      (key: string, values?: Record<string, string | number>): string => {
        if (ns !== 'taskStatus') return key
        const raw = taskStatus[key] ?? key
        return hasIcu(raw) ? renderIcu(raw, values ?? {}, { locale: 'zh-CN' }) : raw
      },
  }
})

import { TaskStatusBar } from '../task-status-bar'

const here = dirname(fileURLToPath(import.meta.url))
const taskStatusPack = (
  JSON.parse(
    readFileSync(join(here, '../../../../../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
  ) as { taskStatus: Record<string, string> }
).taskStatus

function msg(key: string): string {
  const value = taskStatusPack[key]
  if (typeof value !== 'string' || value === '') throw new Error(`zh-CN 语言包缺键 ${key}`)
  return value
}

function renderKey(key: string, values: Record<string, string | number>): string {
  const raw = msg(key)
  return hasIcuSyntax(raw) ? formatIcu(raw, values, { locale: 'zh-CN' }) : raw
}

describe('任务状态条 - 号池通道 toolCalls 折算步骤', () => {
  afterEach(() => cleanup())

  it('无 planSteps 时从 toolCalls 长出「第 N / M 个任务:标题」,流式默认展开步骤明细', () => {
    const { container } = render(<TaskStatusBar />)
    const text = container.textContent ?? ''
    // 摘要行直接报当前第几个任务与任务名(2027-01-02 李总:计划了 10 个任务要能看到做到哪了)
    expect(text).toContain(
      renderKey('taskCurrent', { current: 2, total: 2, title: '搜索网页: 穿衣建议' }),
    )
    // 摘要行已带序号与总数,不再并排重复「步骤 x / y」完成度计数
    expect(text).not.toContain(renderKey('stepsProgress', { completed: 1, total: 2 }))
    // 默认展开:两条步骤行都在,标题里的英文码名被 humanize 成本地化功能名
    expect(container.querySelector('[data-testid="task-status-bar-step-c1"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="task-status-bar-step-c2"]')).not.toBeNull()
    expect(
      container.querySelector('[data-testid="task-status-bar-step-c1"]')?.textContent,
    ).toContain('长春天气')
    expect(text).not.toContain('web_search')
  })

  it('点头行可收起/再展开步骤明细', () => {
    const { container } = render(<TaskStatusBar />)
    const button = container.querySelector('button')!
    fireEvent.click(button)
    expect(container.querySelector('[data-testid="task-status-bar-step-c1"]')).toBeNull()
    fireEvent.click(button)
    expect(container.querySelector('[data-testid="task-status-bar-step-c1"]')).not.toBeNull()
  })

  it('一轮跑完、toolCalls 被收口清空后仍留「已完成 · 步骤 x / y」,点开能回看步骤清单', () => {
    const { container, rerender } = render(<TaskStatusBar />)
    expect(container.textContent).toContain(
      renderKey('taskCurrent', { current: 2, total: 2, title: '搜索网页: 穿衣建议' }),
    )

    // 流结束:isStreaming=false,消息里的 toolCalls 被收口(实时 derive 得到 null)
    harness.chat.isStreaming = false
    harness.chat.messages = [{ id: 'assistant-2', role: 'assistant', content: '查到了' }]
    rerender(<TaskStatusBar />)

    const text = container.textContent ?? ''
    expect(text).toContain(msg('statusSuccess'))
    expect(text).not.toContain(msg('waiting'))
    // 流式中没来得及收口的 running 步按已完成看待 ⇒ 2 / 2
    expect(text).toContain(renderKey('stepsProgress', { completed: 2, total: 2 }))
    // 收尾后默认收起,点开仍可回看步骤清单
    expect(container.querySelector('[data-testid="task-status-bar-step-c1"]')).toBeNull()
    fireEvent.click(container.querySelector('button')!)
    expect(container.querySelector('[data-testid="task-status-bar-step-c1"]')).not.toBeNull()
    expect(container.querySelector('[data-testid="task-status-bar-step-c2"]')).not.toBeNull()
  })
})
