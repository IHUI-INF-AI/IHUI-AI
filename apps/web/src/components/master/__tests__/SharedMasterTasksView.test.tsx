// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * Web 宿主「我的任务」契约测试（2026-12-09 立）。
 *
 * 守的是三件事，都是真出过问题的点：
 *   ① 取数必须落在 Node 既有的 /api/agent-registry/runs（ai-service 的
 *      /api/v1/ai/master/runs 在生产没有转发腿，实测 404）；
 *   ② 空账本要出共享屏的空态，而不是白屏或错误条；
 *   ③ 宿主把主题/语言这类端内真相注入共享屏，不能反过来让共享屏去读端内 API。
 */
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MasterHierarchyView, MasterRunView } from '@ihui/shared'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    for (const dict of [zh, sharedZh]) {
      let node: unknown = dict
      for (const part of (ns ? `${ns}.${key}` : key).split('.')) {
        node = (node as Record<string, unknown> | undefined)?.[part]
      }
      if (typeof node === 'string') return node
    }
    return key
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

const apiMock = vi.fn()

vi.mock('../master-api', () => ({
  masterApi: (...args: unknown[]) => apiMock(...args),
}))

// 精确控制与派单实况都是宿主侧的重组件，本用例只验取数面与空态，不把它们的依赖拖进来
vi.mock('../MasterRunControlPanel', () => ({ MasterRunControlPanel: () => null }))
vi.mock('../MasterDispatchInspector', () => ({ MasterDispatchInspector: () => null }))

import { SharedMasterTasksView } from '../SharedMasterTasksView'
import { ClearConfirmDialog } from '../shared-master-tasks-clear-dialog'

describe('SharedMasterTasksView（Web 宿主）', () => {
  beforeEach(() => {
    apiMock.mockReset()
    apiMock.mockResolvedValue({ items: [], total: 0 })
  })

  afterEach(() => {
    cleanup()
  })

  it('取数走 Node 既有的运行账本端点，且带排除隐藏项参数', async () => {
    render(<SharedMasterTasksView />)
    await waitFor(() => expect(apiMock).toHaveBeenCalled())
    const firstPath = String(apiMock.mock.calls[0]?.[0] ?? '')
    expect(firstPath).toContain('/api/agent-registry/runs')
    expect(firstPath).toContain('excludeHidden=1')
    expect(firstPath).not.toContain('/api/v1/ai/master/runs')
  })

  it('空账本渲染共享屏的空态文案，不是白屏', async () => {
    render(<SharedMasterTasksView />)
    await waitFor(() => expect(screen.getByText('还没有派出去的任务')).toBeTruthy())
  })

  it('取数失败时把可读原因带到屏幕上', async () => {
    apiMock.mockRejectedValue(new Error('network down'))
    render(<SharedMasterTasksView />)
    // 2026-12-15 起报错统一过 describeMasterError：纯英文原文不再上屏，翻成中文人话。
    await waitFor(() => expect(screen.getByText(/连不上服务/)).toBeTruthy())
  })

  /**
   * 管线的最后一公里（2026-12-15 立）。
   *
   * 病灶实录：`t` 由宿主传给共享屏，屏内 `master-tasks-hierarchy` 用它画派发层级卡。
   * 表里漏了 `masterTasks.taskCount` 时，卡右上角直接把键名印给用户（真实浏览器已拍到）。
   * 前面的调用点扫描只说"表里有这个键"，说不出"渲染出来不裸"；这里补掉这一层：
   * 真渲染一条总管派发 + 两个子任务，正文既不能出现键名，也必须出现「2 个任务」。
   */
  it('派发层级卡渲染成中文，不把键名印给用户', async () => {
    apiMock.mockImplementation(async (path: string) => {
      if (String(path).includes('/runs?')) {
        return {
          items: [
            {
              id: 'run-parent',
              definitionName: '总管',
              goal: '把这件事拆成两件',
              status: 'running',
              mode: 'multi',
              createdAt: '2026-12-15T00:00:00.000Z',
              metadata: { hierarchy: 'master' },
            },
            {
              id: 'run-child-1',
              definitionName: '子智能体',
              goal: '第一件',
              status: 'running',
              parentRunId: 'run-parent',
              createdAt: '2026-12-15T00:01:00.000Z',
            },
            {
              id: 'run-child-2',
              definitionName: '子智能体',
              goal: '第二件',
              status: 'running',
              parentRunId: 'run-parent',
              createdAt: '2026-12-15T00:02:00.000Z',
            },
          ],
        }
      }
      return { items: [] }
    })

    render(<SharedMasterTasksView />)
    await waitFor(() => expect(screen.getByText('2 个任务')).toBeTruthy())
    expect(screen.getByText(/总管派发 · 任务分解/)).toBeTruthy()
    expect(document.body.textContent ?? '').not.toMatch(/masterTasks\.[A-Za-z]/)
  })

  it('状态筛选提示与统计芯片用同一套口径，不再出现两套叫法', async () => {
    const { rerender } = render(
      <SharedMasterTasksView statusGroup="running" onClearStatusGroup={() => {}} />,
    )
    await waitFor(() => expect(screen.getByText('只看「进行中」的任务')).toBeTruthy())

    rerender(<SharedMasterTasksView statusGroup="blocked" onClearStatusGroup={() => {}} />)
    expect(screen.getByText('只看「等你确认」的任务')).toBeTruthy()

    rerender(<SharedMasterTasksView statusGroup="endedOther" onClearStatusGroup={() => {}} />)
    expect(screen.getByText('只看「取消/超时」的任务')).toBeTruthy()

    rerender(<SharedMasterTasksView statusGroup="active" onClearStatusGroup={() => {}} />)
    expect(screen.getByText('只看「在跑」的任务')).toBeTruthy()
  })
})

const CLEAR_PARENT: MasterRunView = {
  id: 'run-parent',
  definitionName: '总管',
  goal: '把这件事拆成两件',
  status: 'succeeded',
  mode: 'multi',
  createdAt: '2026-12-15T00:00:00.000Z',
  startedAt: null,
  endedAt: null,
  artifactCount: 0,
  errorMessage: null,
}

const CLEAR_HIERARCHY: MasterHierarchyView = {
  parent: CLEAR_PARENT,
  children: [
    {
      run: {
        ...CLEAR_PARENT,
        id: 'run-child-1',
        definitionName: '子智能体',
        goal: '第一件',
        parentRunId: 'run-parent',
      },
      steps: [],
    },
  ],
}

function ClearHarness({ busy = false }: { busy?: boolean }) {
  const [open, setOpen] = useState(false)
  const [dismissed, setDismissed] = useState(0)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        打开清除确认
      </button>
      <span data-testid="dismissed">{dismissed}</span>
      {open ? (
        <ClearConfirmDialog
          hierarchy={CLEAR_HIERARCHY}
          busy={busy}
          onDismiss={() => {
            setDismissed((count) => count + 1)
            setOpen(false)
          }}
          onConfirm={() => {}}
        />
      ) : null}
    </>
  )
}

describe('ClearConfirmDialog（浮层焦点与 Esc）', () => {
  afterEach(() => {
    cleanup()
  })

  it('打开后焦点进确认框，Esc 只关这一层并把焦点还给触发按钮', () => {
    render(<ClearHarness />)
    const trigger = screen.getByText('打开清除确认')
    trigger.focus()
    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog')
    expect(dialog.contains(document.activeElement)).toBe(true)

    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('dismissed').textContent).toBe('1')
    expect(document.activeElement).toBe(trigger)
  })

  it('焦点掉到弹框外时，Tab / Shift+Tab 会把焦点拉回框内首尾', () => {
    render(<ClearHarness />)
    const trigger = screen.getByText('打开清除确认')
    trigger.focus()
    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog')
    const buttons = dialog.querySelectorAll('button')
    const first = buttons[0]!
    const last = buttons[buttons.length - 1]!

    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Tab' })
    expect(document.activeElement).toBe(first)

    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'Tab', shiftKey: true })
    expect(document.activeElement).toBe(last)
  })

  it('清除进行中按 Esc 不打断、不丢确认框', () => {
    render(<ClearHarness busy />)
    fireEvent.click(screen.getByText('打开清除确认'))
    const dialog = screen.getByRole('dialog')
    fireEvent.keyDown(dialog, { key: 'Escape' })
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByTestId('dismissed').textContent).toBe('0')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
