// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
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

import { MasterAgentEditor } from '../MasterAgentEditor'
import { popOverlay, pushOverlay } from '@/lib/overlay-stack'
import { __resetOverlayStack } from '@ihui/ui-react'

afterEach(() => {
  cleanup()
  __resetOverlayStack()
  vi.restoreAllMocks()
})

function detailView(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'def-1',
    name: 'reviewer',
    displayName: '评审员',
    description: '',
    role: 'custom',
    status: 'published',
    version: 3,
    scope: 'user',
    temperature: 0.7,
    concurrencyLimit: 2,
    isDispatchable: true,
    tools: [],
    skills: [],
    budget: { maxTurns: 12 },
    permissions: {},
    memoryPolicy: {},
    updatedAt: '2026-12-09T00:00:00Z',
    ...overrides,
  }
}

function mockFetch(
  patchSink: Array<Record<string, unknown>>,
  getDetail: Record<string, unknown> = {},
) {
  return vi
    .spyOn(globalThis, 'fetch')
    .mockImplementation(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      if (method === 'PATCH') {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>
        patchSink.push(body)
        return {
          ok: true,
          status: 200,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: detailView({
              version: 4,
              budget: body.budget,
              permissions: body.permissions,
              memoryPolicy: body.memoryPolicy,
            }),
          }),
        } as Response
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          code: 0,
          message: 'ok',
          data: url.includes('/versions') ? { items: [] } : detailView(getDetail),
        }),
      } as Response
    })
}

function renderEditor() {
  return render(
    <MasterAgentEditor
      definitionId="def-1"
      knownTools={[]}
      knownSkills={[]}
      onClose={vi.fn()}
      onSaved={vi.fn()}
    />,
  )
}

describe('MasterAgentEditor 轮次上限（O73 预算维）', () => {
  it('从 budget.maxTurns 回读轮次上限', async () => {
    mockFetch([])
    renderEditor()
    const input = (await screen.findByPlaceholderText('留空按默认轮次')) as HTMLInputElement
    await waitFor(() => expect(input.value).toBe('12'))
  })

  it('保存把轮次上限写进 budget.maxTurns 并保留其余 budget 键', async () => {
    const patchSink: Array<Record<string, unknown>> = []
    mockFetch(patchSink)
    renderEditor()
    const input = (await screen.findByPlaceholderText('留空按默认轮次')) as HTMLInputElement
    await waitFor(() => expect(input.value).toBe('12'))
    fireEvent.change(input, { target: { value: '20' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(patchSink.length).toBe(1))
    const budget = (patchSink[0]?.budget ?? {}) as Record<string, unknown>
    expect(budget.maxTurns).toBe(20)
  })

  it('留空保存＝删掉 maxTurns 键，执行层回落默认轮次', async () => {
    const patchSink: Array<Record<string, unknown>> = []
    mockFetch(patchSink)
    renderEditor()
    const input = (await screen.findByPlaceholderText('留空按默认轮次')) as HTMLInputElement
    await waitFor(() => expect(input.value).toBe('12'))
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(patchSink.length).toBe(1))
    const budget = (patchSink[0]?.budget ?? {}) as Record<string, unknown>
    expect('maxTurns' in budget).toBe(false)
  })
})

describe('MasterAgentEditor 权限档（O73 权限维）', () => {
  it('从 permissions.mode 回读权限档', async () => {
    mockFetch([], { permissions: { mode: 'plan' } })
    renderEditor()
    await screen.findByDisplayValue('只读（禁止写操作）')
  })

  it('保存把权限档写进 permissions.mode 并保留其余策略键', async () => {
    const patchSink: Array<Record<string, unknown>> = []
    mockFetch(patchSink, { permissions: { mode: 'plan', fs: 'read' } })
    renderEditor()
    const select = await screen.findByDisplayValue('只读（禁止写操作）')
    fireEvent.change(select, { target: { value: 'acceptEdits' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(patchSink.length).toBe(1))
    const permissions = (patchSink[0]?.permissions ?? {}) as Record<string, unknown>
    expect(permissions.mode).toBe('acceptEdits')
    expect(permissions.fs).toBe('read')
  })

  it('选「跟随默认」保存＝删掉 mode 键，回落派发/环境默认', async () => {
    const patchSink: Array<Record<string, unknown>> = []
    mockFetch(patchSink, { permissions: { mode: 'plan' } })
    renderEditor()
    const select = await screen.findByDisplayValue('只读（禁止写操作）')
    fireEvent.change(select, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(patchSink.length).toBe(1))
    const permissions = (patchSink[0]?.permissions ?? {}) as Record<string, unknown>
    expect('mode' in permissions).toBe(false)
  })
})

describe('MasterAgentEditor 记忆开关（O73 记忆维）', () => {
  it('从 memoryPolicy.enabled 回读记忆开关', async () => {
    mockFetch([], { memoryPolicy: { enabled: false } })
    renderEditor()
    const box = (await screen.findByRole('checkbox', { name: /启用记忆闭环/ })) as HTMLInputElement
    await waitFor(() => expect(box.checked).toBe(false))
  })

  it('关掉记忆保存＝写 memoryPolicy.enabled=false 并保留其余策略键', async () => {
    const patchSink: Array<Record<string, unknown>> = []
    mockFetch(patchSink, { memoryPolicy: { scope: 'run' } })
    renderEditor()
    const box = (await screen.findByRole('checkbox', { name: /启用记忆闭环/ })) as HTMLInputElement
    await waitFor(() => expect(box.checked).toBe(true))
    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(patchSink.length).toBe(1))
    const memoryPolicy = (patchSink[0]?.memoryPolicy ?? {}) as Record<string, unknown>
    expect(memoryPolicy.enabled).toBe(false)
    expect(memoryPolicy.scope).toBe('run')
  })

  it('开启记忆保存＝删掉 enabled 键，回落默认开', async () => {
    const patchSink: Array<Record<string, unknown>> = []
    mockFetch(patchSink, { memoryPolicy: { enabled: false } })
    renderEditor()
    const box = (await screen.findByRole('checkbox', { name: /启用记忆闭环/ })) as HTMLInputElement
    await waitFor(() => expect(box.checked).toBe(false))
    fireEvent.click(box)
    fireEvent.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(patchSink.length).toBe(1))
    const memoryPolicy = (patchSink[0]?.memoryPolicy ?? {}) as Record<string, unknown>
    expect('enabled' in memoryPolicy).toBe(false)
  })
})

describe('MasterAgentEditor 只读查看（内置定义）', () => {
  it('把「名字:技术栈」拆成显示名与一句话描述，不重复展示', async () => {
    mockFetch([], {
      name: 'frontend-dev',
      displayName: '前端开发专家:React/Next.js/Tailwind/shadcn 组件开发',
      description: '前端开发专家:React/Next.js/Tailwind/shadcn 组件开发',
    })
    render(
      <MasterAgentEditor
        definitionId="def-1"
        knownTools={[]}
        knownSkills={[]}
        readOnly
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )
    const display = (await screen.findByDisplayValue('前端开发专家')) as HTMLInputElement
    const description = (await screen.findByDisplayValue(
      'React/Next.js/Tailwind/shadcn 组件开发',
    )) as HTMLInputElement
    // 只读是靠外层 fieldset disabled 实现的，输入框自身的 disabled 属性仍为 false。
    expect(display.closest('fieldset')?.disabled).toBe(true)
    expect(description.closest('fieldset')?.disabled).toBe(true)
  })

  it('按 Esc 关闭只读查看', async () => {
    mockFetch([], { name: 'frontend-dev', displayName: '前端开发专家' })
    const onClose = vi.fn()
    render(
      <MasterAgentEditor
        definitionId="def-1"
        knownTools={[]}
        knownSkills={[]}
        readOnly
        onClose={onClose}
        onSaved={vi.fn()}
      />,
    )
    await screen.findByDisplayValue('前端开发专家')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  /**
   * Esc 互斥（2026-12-14）：编辑器叠在驾驶舱工作区之上时，
   * 上面再压一层（如履历抽屉）按 Esc 只退最上面那层，
   * 不能一次把编辑器和底下的工作区一起关掉。
   */
  it('打开即聚焦抽屉内关闭按钮，卸载后焦点归还触发元素', async () => {
    mockFetch([])
    const trigger = document.createElement('button')
    trigger.textContent = '打开编辑'
    document.body.appendChild(trigger)
    trigger.focus()

    const view = renderEditor()
    await screen.findByDisplayValue('评审员')
    const close = screen.getByRole('button', { name: '关闭' })
    await waitFor(() => expect(document.activeElement).toBe(close))

    view.unmount()
    expect(document.activeElement).toBe(trigger)
    trigger.remove()
  })

  it('版本回滚确认自己进栈：Esc 只关确认框，再按一次才关编辑器', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/versions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            code: 0,
            message: 'ok',
            data: {
              items: [{ version: 2, changeSummary: '旧版', createdAt: '2026-12-08T00:00:00Z' }],
            },
          }),
        } as Response
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ code: 0, message: 'ok', data: detailView() }),
      } as Response
    })
    const onClose = vi.fn()
    render(
      <MasterAgentEditor
        definitionId="def-1"
        knownTools={[]}
        knownSkills={[]}
        onClose={onClose}
        onSaved={vi.fn()}
      />,
    )
    await screen.findByDisplayValue('评审员')
    fireEvent.click(screen.getByRole('button', { name: '版本历史' }))
    const back = await screen.findByRole('button', { name: /回到这版/ })
    back.focus()
    fireEvent.click(back)

    const dialog = await screen.findByRole('dialog', { name: '回到 v2？' })
    await waitFor(() =>
      expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: '取消' })),
    )
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog', { name: '回到 v2？' })).toBeNull()
    expect(onClose).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(back)

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('上面还压着一层时 Esc 不关自己', async () => {
    mockFetch([], { name: 'frontend-dev', displayName: '前端开发专家' })
    const onClose = vi.fn()
    render(
      <MasterAgentEditor
        definitionId="def-1"
        knownTools={[]}
        knownSkills={[]}
        readOnly
        onClose={onClose}
        onSaved={vi.fn()}
      />,
    )
    await screen.findByDisplayValue('前端开发专家')

    pushOverlay('agent-brief:above')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).not.toHaveBeenCalled()

    popOverlay('agent-brief:above')
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

/**
 * 2026-12-13：只读抽屉曾被用户看成「能改」——
 * 工具/技能芯片带叉、下面还留「输名字后回车添加」，即使 fieldset 统一禁用，
 * 人第一眼仍以为可以删/可以加。只读态收成纯展示，编辑态保持原样（成对留对照）。
 */
describe('MasterAgentEditor 只读态不冒充可编辑', () => {
  it('只读查看不渲染芯片移除叉号，也不留添加入口', async () => {
    mockFetch([], { tools: ['read_file'], skills: ['web-search'] })
    render(
      <MasterAgentEditor
        definitionId="def-1"
        knownTools={[]}
        knownSkills={[]}
        readOnly
        onClose={vi.fn()}
        onSaved={vi.fn()}
      />,
    )
    await screen.findByDisplayValue('评审员')
    expect(screen.queryAllByRole('button', { name: /^移除 / })).toHaveLength(0)
    expect(screen.queryAllByRole('button', { name: /^添加/ })).toHaveLength(0)
    expect(screen.queryByPlaceholderText('输名字后回车添加')).toBeNull()
  })

  it('编辑态仍保留移除叉号与添加入口（正向对照）', async () => {
    mockFetch([], { tools: ['read_file'] })
    renderEditor()
    await screen.findByDisplayValue('评审员')
    expect(screen.getAllByRole('button', { name: '移除 read_file' })).toHaveLength(1)
    // 工具区与技能区各有一个同类芯片字段（同一共享组件），添加入口按区块各留一个。
    expect(screen.getAllByPlaceholderText('输名字后回车添加').length).toBeGreaterThan(0)
  })
})

describe('MasterAgentEditor 中文输入法组字保护', () => {
  it('工具输入组字时按回车只确认候选，落字后再按才落成芯片', async () => {
    mockFetch([])
    renderEditor()
    await screen.findByDisplayValue('评审员')
    const input = screen.getAllByLabelText(/输名字后回车添加/)[0]!
    fireEvent.change(input, { target: { value: 'read_file' } })
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true })
    expect(screen.queryByRole('button', { name: '移除 read_file' })).toBeNull()

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('button', { name: '移除 read_file' })).toBeTruthy()
  })
})

describe('MasterAgentEditor 读取失败可重试', () => {
  it('详情读失败时给「重新读取」，重试拿到详情后正常进入编辑态', async () => {
    let calls = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/versions')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({ code: 0, message: 'ok', data: { items: [] } }),
        } as Response
      }
      calls += 1
      if (calls === 1) {
        return {
          ok: false,
          status: 503,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ detail: '暂时读不到' }),
          text: async () => JSON.stringify({ detail: '暂时读不到' }),
        } as Response
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ code: 0, message: 'ok', data: detailView() }),
      } as Response
    })

    renderEditor()
    const retry = await screen.findByRole('button', { name: '重新读取' })
    expect(screen.queryByText('正在读取…')).toBeNull()

    fireEvent.click(retry)
    expect(await screen.findByDisplayValue('评审员')).toBeTruthy()
    expect(screen.queryByRole('button', { name: '重新读取' })).toBeNull()
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
