// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * W1 总管控制台契约测试（2026-11-28 立）。
 *
 * 只验控制台与 R1 真实响应形状的接缝，不验后端业务：
 * ① 列表读 `data.items`，搜索参数是 `q` 不是 `search`；
 * ② 版本读 `data.items`；
 * ③ 删除预检 → 创建审批（只返回 approvalId）→ 再取审批详情，右侧面板才拿得到 id；
 * ④ 删除动作带 `precheckToken`，批准带 `typedName`。
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验业务筛选行为，故用总管域共用替身（search-input-stub）退化成受控 input。
vi.mock('@ihui/ui-react/search-input', async () => ({
  SearchInput: (await import('./search-input-stub')).SearchInputStub,
}))

// next-intl：真站有 provider，组件单测没有；按 zh-CN 真词条解析，断言照旧读中文。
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
  // 同一个命名空间始终返回同一个函数：否则每次渲染都生成新 t，
  // 而数据层 reload 的 useCallback 依赖 t，会让加载副作用在每次渲染后重新触发。
  const translatorCache = new Map<string, ReturnType<typeof withNs>>()
  return {
    useTranslations: (ns = '') => {
      let translator = translatorCache.get(ns)
      if (!translator) {
        translator = withNs(ns)
        translatorCache.set(ns, translator)
      }
      return translator
    },
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

import { MasterRegistryConsole } from '../MasterRegistryConsole'

// 空态里的「交给 AI」按钮依赖 next-intl provider（真站有，单测没有）；本文件只验控制台接缝。
vi.mock('@/components/ai/ai-assist', () => ({ AiAssistButton: () => null }))

// 2026-12-18：运营四屏并入工作区同一条页签；单测用替身面板验「同一抽屉原地切换」的接缝。
vi.mock('../MasterHealthBoard', () => ({
  MasterHealthBoard: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="health-board">
      体检面板
      <button type="button" onClick={onClose}>
        关体检
      </button>
    </div>
  ),
}))
vi.mock('../MasterLedgerBoard', () => ({
  MasterLedgerBoard: ({
    onClose,
    onOpenExpand,
    onOpenMonetize,
  }: {
    onClose: () => void
    onOpenExpand?: () => void
    onOpenMonetize?: () => void
  }) => (
    <div data-testid="ledger-board">
      经营账本面板
      <button type="button" onClick={onOpenExpand}>
        去扩编
      </button>
      <button type="button" onClick={onOpenMonetize}>
        去变现
      </button>
      <button type="button" onClick={onClose}>
        关账本
      </button>
    </div>
  ),
}))
vi.mock('../MasterExpandBoard', () => ({
  MasterExpandBoard: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="expand-board">
      扩编面板
      <button type="button" onClick={onClose}>
        关扩编
      </button>
    </div>
  ),
}))
vi.mock('../MasterMonetizeBoard', () => ({
  MasterMonetizeBoard: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="monetize-board">
      变现面板
      <button type="button" onClick={onClose}>
        关变现
      </button>
    </div>
  ),
}))
vi.mock('../MasterConversationArtifactsPanel', () => ({
  MasterConversationArtifactsPanel: () => <div data-testid="artifacts-board">产物面板</div>,
}))

interface Call {
  url: string
  init?: RequestInit
}

function jsonResponse(body: unknown, ok = true) {
  // 2026-12-13 对齐请求壳的两条新契约：
  // ① 门 73 归并到 @ihui/api-client 后，成功体先走 response.text() 再 JSON.parse，
  //    只给 json() 会让整屏落到「response.text is not a function」，5 条契约测试连带全红；
  // ② 壳会校验 `{ code, message, data }` 信封，缺 message 直接报「响应契约校验失败」。
  const shaped =
    body && typeof body === 'object' && !('message' in (body as Record<string, unknown>))
      ? { message: '', ...(body as Record<string, unknown>) }
      : body
  const text = JSON.stringify(shaped)
  return Promise.resolve({
    ok,
    json: () => Promise.resolve(shaped),
    text: () => Promise.resolve(text),
  } as Response)
}

function installFetch(handler: (call: Call) => Promise<Response>) {
  const calls: Call[] = []
  const mock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const call = { url: String(input), init }
    calls.push(call)
    return handler(call)
  })
  vi.stubGlobal('fetch', mock)
  return calls
}

const definition = {
  id: 'd-1',
  name: 'writer',
  displayName: '写作助手',
  scope: 'personal',
  status: 'active',
  version: 3,
  role: 'general',
  tools: ['search'],
  isBuiltin: false,
  updatedAt: '2026-11-28T00:00:00.000Z',
  stats: { runs7d: 2, successRate: 0.5 },
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('MasterRegistryConsole', () => {
  it('按 R1 响应形状渲染列表，并用 q 传搜索词', async () => {
    const calls = installFetch((call) => {
      if (call.url.includes('/approvals')) return jsonResponse({ code: 0, data: { items: [] } })
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })

    render(<MasterRegistryConsole />)
    fireEvent.click(screen.getByRole('button', { name: '智能体库' }))

    await screen.findAllByText('写作助手')

    // 占位符随搜索扩维改为「名称/描述/能力」提示(03656901f);用正则只锚前缀,避免文案微调再断
    const input = screen.getByPlaceholderText(/搜名称/)
    fireEvent.change(input, { target: { value: 'writer' } })
    await waitFor(() => {
      const last = calls
        .filter((call) => call.url.includes('/definitions?') && !call.url.includes('limit=100'))
        .at(-1)
      expect(last?.url).toContain('q=writer')
      expect(last?.url).not.toContain('search=writer')
    })
  })

  it('版本侧栏读 data.items，而不是 data.versions', async () => {
    installFetch((call) => {
      if (call.url.includes('/versions')) {
        return jsonResponse({
          code: 0,
          data: {
            items: [{ version: 2, changeKind: 'update', createdAt: '2026-11-27T00:00:00.000Z' }],
          },
        })
      }
      if (call.url.includes('/approvals')) return jsonResponse({ code: 0, data: { items: [] } })
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })

    render(<MasterRegistryConsole />)
    fireEvent.click(screen.getByRole('button', { name: '智能体库' }))
    fireEvent.click(await screen.findByRole('button', { name: '详情' }))

    await screen.findByText(/v2 · update/)
  })

  it('删除先预检、再建审批、再取详情，批准提交 typedName', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/d-1/precheck-delete')) {
        return jsonResponse({ code: 0, data: { precheckToken: 'pc_token_1234567890' } })
      }
      if (call.url.endsWith('/definitions/d-1') && call.init?.method === 'DELETE') {
        return jsonResponse({
          code: 0,
          data: { approvalId: 'a-1', status: 'pending', expiresAt: '2026-12-31T01:00:00.000Z' },
        })
      }
      if (call.url.endsWith('/approvals/a-1')) {
        return jsonResponse({
          code: 0,
          data: {
            id: 'a-1',
            status: 'pending',
            definitionName: '写作助手',
            expiresAt: '2026-12-31T01:00:00.000Z',
          },
        })
      }
      if (call.url.endsWith('/approvals/a-1/approve')) {
        return jsonResponse({ code: 0, data: { approval: { id: 'a-1', status: 'consumed' } } })
      }
      if (call.url.includes('/approvals')) return jsonResponse({ code: 0, data: { items: [] } })
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })

    render(<MasterRegistryConsole />)
    fireEvent.click(screen.getByRole('button', { name: '智能体库' }))
    fireEvent.click(await screen.findByRole('button', { name: '删除' }))

    const dialog = await screen.findByRole('dialog')
    expect(screen.getByText(/将删除「写作助手」/)).toBeTruthy()
    expect(within(dialog).queryByRole('textbox')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: '确认删除' }))

    await waitFor(() => {
      const approve = calls.find((call) => call.url.endsWith('/approvals/a-1/approve'))
      expect(JSON.parse(String(approve?.init?.body))).toMatchObject({ typedName: '写作助手' })
    })
  })

  it('审批可以拒绝，拒绝走 reject 接口且不执行删除', async () => {
    const calls = installFetch((call) => {
      if (call.url.endsWith('/approvals/a-1/reject')) {
        return jsonResponse({ code: 0, data: { id: 'a-1', status: 'rejected' } })
      }
      if (call.url.includes('/approvals?status=pending')) {
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                id: 'a-1',
                status: 'pending',
                definitionId: 'd-1',
                definitionName: 'writer',
                expiresAt: '2026-12-31T01:00:00.000Z',
              },
            ],
            total: 1,
          },
        })
      }
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })

    render(<MasterRegistryConsole embedded initialView="approvals" />)
    await waitFor(() => expect(screen.getByText('去确认')).toBeTruthy())
    fireEvent.click(screen.getByText('去确认'))

    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: '拒绝删除' }))

    await waitFor(() => {
      const reject = calls.find((call) => call.url.endsWith('/approvals/a-1/reject'))
      expect(JSON.parse(String(reject?.init?.body))).toMatchObject({ reason: '控制台拒绝' })
    })
  })

  it('已处理页签保留批准、拒绝和过期记录，不再提供去确认', async () => {
    installFetch((call) => {
      if (call.url.includes('/approvals?status=pending')) {
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                id: 'a-pending',
                status: 'pending',
                definitionId: 'd-1',
                definitionName: 'writer',
                expiresAt: '2026-12-31T01:00:00.000Z',
              },
            ],
            total: 1,
          },
        })
      }
      if (call.url.includes('/approvals?limit=')) {
        return jsonResponse({
          code: 0,
          data: {
            items: [
              {
                id: 'a-consumed',
                status: 'consumed',
                definitionId: 'd-1',
                definitionName: 'writer',
                decidedAt: '2026-11-29T01:00:00.000Z',
              },
              {
                id: 'a-rejected',
                status: 'rejected',
                definitionId: 'd-1',
                definitionName: 'writer',
                decidedAt: '2026-11-29T00:30:00.000Z',
              },
            ],
            total: 2,
          },
        })
      }
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })

    render(<MasterRegistryConsole embedded initialView="approvals" />)
    await screen.findByText('去确认')
    fireEvent.click(screen.getByRole('tab', { name: '已处理' }))

    await screen.findByText('已执行')
    expect(screen.getByText('已拒绝')).toBeTruthy()
    expect(screen.queryByText('去确认')).toBeNull()
  })

  it('embedded 模式落在右侧工作区:只有面板,不出现独立页的聊天/导航', async () => {
    installFetch((call) => {
      if (call.url.includes('/approvals')) return jsonResponse({ code: 0, data: { items: [] } })
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })

    render(<MasterRegistryConsole embedded initialView="registry" />)

    await screen.findByRole('heading', { name: '我的智能体' })
    expect(screen.getAllByRole('button', { name: /当前对话产物/ }).length).toBeGreaterThan(0)
    // 2026-12-13 收敛：抽屉不再重复驾驶舱左栏的「我的智能体」，审批走 /master/approvals
    // 的三端同一份屏（带逐字输入名称闸）—— 抽屉里那份只点确认的旧列表不再给入口。
    expect(screen.queryByRole('button', { name: /我的智能体/ })).toBeNull()
    expect(screen.getAllByRole('button', { name: /我的任务/ }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /待你确认/ })).toBeNull()
    expect(screen.getAllByRole('button', { name: /协作团队/ }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: /任务运行/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /智能体与子智能体/ })).toBeNull()
  })

  it('embedded 页签把工作区与运营四屏合成一条：体检 / 经营账本 / 扩编 / 变现 原地切换', () => {
    installFetch(() => jsonResponse({ code: 0, data: { items: [], total: 0 } }))
    render(<MasterRegistryConsole embedded initialView="ledger" />)
    const nav = screen.getByRole('navigation', { name: '总管工作区页签' })

    fireEvent.click(within(nav).getByRole('button', { name: '体检' }))
    expect(screen.getByTestId('health-board')).toBeTruthy()
    fireEvent.click(within(nav).getByRole('button', { name: '经营账本' }))
    expect(screen.getByTestId('ledger-board')).toBeTruthy()
    fireEvent.click(within(nav).getByRole('button', { name: '扩编' }))
    expect(screen.getByTestId('expand-board')).toBeTruthy()
    fireEvent.click(within(nav).getByRole('button', { name: '变现' }))
    expect(screen.getByTestId('monetize-board')).toBeTruthy()
    expect(within(nav).getByRole('button', { name: '变现' }).getAttribute('aria-current')).toBe(
      'page',
    )
    // 工作区三项与运营四屏之间有一条分组分隔线。
    expect(screen.getByTestId('master-console-tab-separator')).toBeTruthy()
  })

  it('经营账本里的扩编 / 变现入口也在同一抽屉原地切换', () => {
    installFetch(() => jsonResponse({ code: 0, data: { items: [], total: 0 } }))
    render(<MasterRegistryConsole embedded initialView="ledger" />)

    fireEvent.click(screen.getByRole('button', { name: '去扩编' }))
    expect(screen.getByTestId('expand-board')).toBeTruthy()

    const nav = screen.getByRole('navigation', { name: '总管工作区页签' })
    fireEvent.click(within(nav).getByRole('button', { name: '经营账本' }))
    fireEvent.click(screen.getByRole('button', { name: '去变现' }))
    expect(screen.getByTestId('monetize-board')).toBeTruthy()
  })

  it('宿主的 initialView 变了（深链/外部入口），页签跟着换；切换还会经 onViewChange 报给宿主', () => {
    installFetch(() => jsonResponse({ code: 0, data: { items: [], total: 0 } }))
    const onViewChange = vi.fn()
    const { rerender } = render(
      <MasterRegistryConsole embedded initialView="ledger" onViewChange={onViewChange} />,
    )
    expect(screen.getByTestId('ledger-board')).toBeTruthy()

    fireEvent.click(
      within(screen.getByRole('navigation', { name: '总管工作区页签' })).getByRole('button', {
        name: '体检',
      }),
    )
    expect(onViewChange).toHaveBeenLastCalledWith('health')

    rerender(<MasterRegistryConsole embedded initialView="artifacts" onViewChange={onViewChange} />)
    expect(screen.getByTestId('artifacts-board')).toBeTruthy()
  })

  it('运营四屏各自的关闭按钮走工作区统一出口 onCloseWorkspace', () => {
    installFetch(() => jsonResponse({ code: 0, data: { items: [], total: 0 } }))
    const onCloseWorkspace = vi.fn()
    render(
      <MasterRegistryConsole embedded initialView="health" onCloseWorkspace={onCloseWorkspace} />,
    )
    fireEvent.click(screen.getByRole('button', { name: '关体检' }))
    expect(onCloseWorkspace).toHaveBeenCalledTimes(1)
  })

  it('筛选无结果时给出无匹配说明，并支持一键清空筛选', async () => {
    const calls = installFetch((call) => {
      if (call.url.includes('/approvals')) return jsonResponse({ code: 0, data: { items: [] } })
      if (call.url.includes('status=deleted')) {
        return jsonResponse({ code: 0, data: { items: [], total: 0 } })
      }
      return jsonResponse({ code: 0, data: { items: [definition], total: 1 } })
    })
    render(<MasterRegistryConsole />)
    await screen.findByRole('button', { name: '删除' })

    fireEvent.change(screen.getByRole('combobox', { name: '按状态筛选智能体' }), {
      target: { value: 'deleted' },
    })
    await screen.findByText('没有符合筛选条件的智能体')
    expect(screen.queryByText('这里还没有智能体')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '清空筛选' }))
    await screen.findByRole('button', { name: '删除' })
    expect(screen.getByRole('combobox', { name: '按状态筛选智能体' })).toHaveProperty(
      'value',
      'active',
    )
    expect(calls.some((call) => call.url.includes('status=active'))).toBe(true)
  })

  it('顶栏「菜单」可收起并重新展开左侧栏，aria-expanded 同步状态', () => {
    installFetch(() => jsonResponse({ code: 0, data: { items: [], total: 0 } }))
    render(<MasterRegistryConsole />)

    const toggle = screen.getByRole('button', { name: '菜单' })
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.getAttribute('aria-controls')).toBe('master-console-sidebar')
    expect(screen.getByRole('button', { name: '智能体库' })).toBeTruthy()

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('button', { name: '智能体库' })).toBeNull()

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('button', { name: '智能体库' })).toBeTruthy()
  })

  it('顶栏「搜索」切到智能体库后直接打开唯一搜索面板', async () => {
    installFetch(() => jsonResponse({ code: 0, data: { items: [definition], total: 1 } }))
    const { container } = render(<MasterRegistryConsole />)

    await screen.findAllByText('写作助手')
    const panel = container.querySelector('[data-search-open]')
    expect(panel?.getAttribute('data-search-open')).toBe('false')

    fireEvent.click(screen.getByRole('button', { name: '搜索' }))
    expect(container.querySelector('[data-search-open]')?.getAttribute('data-search-open')).toBe(
      'true',
    )
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
