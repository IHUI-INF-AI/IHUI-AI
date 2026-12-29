// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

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

import { MasterReviewFailureButton } from '../master-review-failure-button'

/**
 * 任务详情里的「让总管查原因」回归锁（2026-12-14，第五轮）。
 *
 * 锁三件事：
 *  1. 只有跑砸的才给入口 —— 成功的任务给这条只会白烧一轮模型。
 *  2. 点击只预填、不发送。
 *  3. 预填里的报错已经是人话（不含 True/False 这类英文布尔）。
 */

const spies = vi.hoisted(() => ({
  setPendingAiPrompt: vi.fn(),
  openMaster: vi.fn(),
}))

vi.mock('@/lib/ai-handoff-pending', () => ({
  setPendingAiPrompt: spies.setPendingAiPrompt,
}))
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster: spies.openMaster }) },
}))

const baseRun = {
  status: 'failed',
  goal: '数一下 dependencies 有多少条依赖',
  errorMessage: '子智能体没有产出结果：True',
  startedAt: '2026-12-14T06:29:00.000Z',
  createdAt: '2026-12-14T06:28:50.000Z',
  definitionName: 'DevOps 工程师',
  metadata: { leadAgent: null },
}

beforeEach(() => {
  spies.setPendingAiPrompt.mockClear()
  spies.openMaster.mockClear()
})
afterEach(cleanup)

/** 取第一次预填的提示词：索引访问在 noUncheckedIndexedAccess 下要判空，这里收口成一处。 */
function firstPrompt(): string {
  const call = spies.setPendingAiPrompt.mock.calls[0]
  return String(call?.[0] ?? '')
}

describe('MasterReviewFailureButton', () => {
  it('跑砸的任务给入口，点一下预填并打开总管对话，不发送', () => {
    const onDone = vi.fn()
    render(<MasterReviewFailureButton run={baseRun} onDone={onDone} />)

    fireEvent.click(screen.getByRole('button', { name: /让总管查/ }))

    expect(onDone).toHaveBeenCalledTimes(1)
    expect(spies.openMaster).toHaveBeenCalledTimes(1)
    const prompt = firstPrompt()
    expect(prompt).toContain('DevOps 工程师')
    expect(prompt).toContain('数一下 dependencies 有多少条依赖')
    expect(prompt).toContain('别重跑')
    // 库里那条脏文案到输入框里必须已经是中文。
    expect(prompt).toContain('上游只回了失败标记')
    expect(prompt).not.toContain('True')
  })

  it('完成的任务不给这条入口', () => {
    render(<MasterReviewFailureButton run={{ ...baseRun, status: 'succeeded' }} />)
    expect(screen.queryByRole('button', { name: /让总管查/ })).toBeNull()
  })

  it('没有 leadAgent 时退回定义名，不出现「undefined」', () => {
    render(<MasterReviewFailureButton run={{ ...baseRun, metadata: null }} />)
    fireEvent.click(screen.getByRole('button', { name: /让总管查/ }))
    const prompt = firstPrompt()
    expect(prompt).toContain('DevOps 工程师')
    expect(prompt).not.toContain('undefined')
  })

  it('定义名是英文 slug 时换中文（实测 researcher），不把 slug 塞给用户', () => {
    render(
      <MasterReviewFailureButton
        run={{ ...baseRun, definitionName: 'researcher', metadata: null }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: /让总管查/ }))
    const prompt = firstPrompt()
    expect(prompt).toContain('调研员')
    expect(prompt).not.toContain('researcher')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
