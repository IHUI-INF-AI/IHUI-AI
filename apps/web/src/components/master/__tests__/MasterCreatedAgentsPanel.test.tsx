// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// 唯一搜索框已收口到共享 SearchInput（点击展开面板，输入本体在面板里），面板本体由该组件
// 自己的单测覆盖；本文件只验业务筛选行为，故用总管域共用替身（search-input-stub）退化成受控 input。
vi.mock('@ihui/ui-react/search-input', async () => ({
  SearchInput: (await import('./search-input-stub')).SearchInputStub,
}))

import { MasterCreatedAgentsPanel } from '../MasterCreatedAgentsPanel'
import { resetPendingAiPrompt, takePendingAiPrompt } from '@/lib/ai-handoff-pending'
import { useAiPanelStore } from '@/stores/ai-panel'
import { useMasterFollowupStore } from '@/stores/master-followup'

// 空态里的「交给 AI」按钮依赖 next-intl provider（真站有，单测没有）；本文件只验列表与接口接缝。
vi.mock('@/components/ai/ai-assist', () => ({ AiAssistButton: () => null }))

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
  return {
    useTranslations: (ns = '') => withNs(ns),
    useLocale: () => 'zh-CN',
    NextIntlClientProvider: ({ children }: { children: unknown }) => children,
  }
})

// O71 只验「建完即派活」的接缝：派活抽屉替身只回显对准的智能体，不跑真聊天流。
vi.mock('../MasterAgentChatDrawer', () => ({
  MasterAgentChatDrawer: ({
    agent,
    manageItems,
  }: {
    agent: { id: string; displayName?: string; name?: string }
    manageItems?: Array<{ key: string; label: string; testId: string; onSelect: () => void }>
  }) => (
    <div role="dialog" aria-label="派活对话抽屉">
      {agent.displayName || agent.name || agent.id}
      {manageItems?.map((item) => (
        <button key={item.key} type="button" data-testid={item.testId} onClick={item.onSelect}>
          {item.label}
        </button>
      ))}
    </div>
  ),
}))

interface FetchCall {
  url: string
  init?: RequestInit
}

function ok(data: unknown) {
  // 2026-12-12 门 73 把总管请求壳归并到 @ihui/api-client 后，成功体也走 response.text()
  // 再 JSON.parse；mock 只给 json() 会报 "response.text is not a function"，18 例全红。
  const body = JSON.stringify({ code: 0, message: 'ok', data })
  return {
    ok: true,
    status: 200,
    headers: new Headers({ 'content-type': 'application/json' }),
    json: async () => JSON.parse(body),
    text: async () => body,
  }
}

const activeDefinition = {
  id: 'd-active',
  name: 'content-planner',
  displayName: '内容策划助手',
  description: '按热点拆选题，给出可拍的口播结构。',
  scope: 'personal',
  role: 'custom',
  status: 'active',
  version: 2,
  tools: ['web_search', 'image_search'],
  isBuiltin: false,
  updatedAt: '2026-11-28T02:00:00.000Z',
  // 体检角标要读的四个数：近 7 天 5 次只成 4 成，判「需关注」。
  stats: {
    runs7d: 5,
    runsTotal: 9,
    successRate: 0.4,
    lastRunAt: '2026-12-07T02:00:00.000Z',
    lastRunStatus: 'failed',
    costPoints7d: '12',
  },
}

const disabledDefinition = {
  ...activeDefinition,
  id: 'd-disabled',
  name: 'data-reviewer',
  displayName: '数据复盘助手',
  description: '汇总发布数据，指出异常。',
  status: 'disabled',
  version: 1,
  tools: ['web_search'],
  updatedAt: '2026-11-27T02:00:00.000Z',
}

let calls: FetchCall[] = []
let definitionItems = [activeDefinition, disabledDefinition]
let unifiedFail = false
// 复现“定义曾被停用”：第二次点接进调度时服务端返回 reactivated，而不是 created。
let linkReactivated = false
let failDisableIds: string[] = []
// 切页签竞态回归用：把回收站请求挂在门外，等断言完再放行。
let holdDeletedDefinitions = false
let releaseDeletedDefinitions: (() => void) | null = null
let emptyDeletedDefinitions = false
let unifiedPayload = {
  items: [
    {
      id: 'd-active',
      source: 'registry',
      sourceLabel: '注册表',
      name: 'content-planner',
      displayName: '内容策划助手',
      description: '按热点拆选题',
      status: 'active',
      role: 'custom',
      updatedAt: '2026-12-04T02:00:00.000Z',
      tools: ['web_search'],
      actions: ['chat', 'edit', 'toggle', 'delete', 'restore'],
    },
    {
      id: 'ws-1',
      source: 'workspace',
      sourceLabel: '工作台',
      name: '上架机器人',
      displayName: '上架机器人',
      description: '在智能体市场里',
      status: 'published',
      role: '',
      updatedAt: '2026-12-03T02:00:00.000Z',
      tools: [],
      actions: ['open'],
    },
    {
      id: 'role-1',
      source: 'subagent-role',
      sourceLabel: '子智能体角色',
      name: 'reviewer',
      displayName: '审稿人',
      description: '看合同、挑错',
      status: 'active',
      role: 'reviewer',
      updatedAt: '2026-12-02T02:00:00.000Z',
      tools: [],
      actions: ['open', 'delete'],
    },
  ],
  counts: { registry: 1, workspace: 1, subagentRole: 1, total: 3 },
  degraded: [] as string[],
  note: '统一入口，不是第二份数据；写动作仍回各自端点执行。',
}

// 基线条目单独留一份：某个用例往 unifiedPayload.items 里追加系统样例后，
// beforeEach 若只展开上一轮的 payload，会把追加项带进后续用例（复制按钮变多匹配）。
const baseUnifiedItems = unifiedPayload.items
const baseUnifiedCounts = unifiedPayload.counts

beforeEach(() => {
  calls = []
  resetPendingAiPrompt()
  useMasterFollowupStore.setState({ pending: null })
  definitionItems = [activeDefinition, disabledDefinition]
  unifiedFail = false
  linkReactivated = false
  failDisableIds = []
  holdDeletedDefinitions = false
  releaseDeletedDefinitions = null
  emptyDeletedDefinitions = false
  unifiedPayload = {
    ...unifiedPayload,
    items: [...baseUnifiedItems],
    counts: { ...baseUnifiedCounts },
    degraded: [],
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.endsWith('/api/agent-registry/unified')) {
        if (unifiedFail) {
          const body = JSON.stringify({ code: 500, message: '服务开小差' })
          return {
            ok: false,
            status: 500,
            headers: new Headers({ 'content-type': 'application/json' }),
            json: async () => JSON.parse(body),
            text: async () => body,
          }
        }
        return ok(unifiedPayload)
      }
      if (url.includes('/definitions?mine=1')) {
        if (url.includes('status=deleted')) {
          if (holdDeletedDefinitions) {
            await new Promise<void>((resolve) => {
              releaseDeletedDefinitions = resolve
            })
          }
          if (emptyDeletedDefinitions) return ok({ items: [], total: 0 })
          return ok({
            items: [
              {
                ...activeDefinition,
                id: 'd-deleted',
                name: 'deleted-agent',
                displayName: '已删除助手',
                status: 'deleted',
              },
            ],
            total: 1,
          })
        }
        return ok({ items: definitionItems, total: definitionItems.length })
      }
      // 工作台条目「接进总管调度」：成功后同一条目变成已接、并给出定义名。
      if (url.endsWith('/workspace-agents/ws-1/link') && init?.method === 'POST') {
        unifiedPayload = {
          ...unifiedPayload,
          items: unifiedPayload.items.map((item) =>
            item.id === 'ws-1'
              ? {
                  ...item,
                  dispatchable: true,
                  definitionId: 'def-ws-1',
                  definitionName: 'shelf-bot',
                }
              : item,
          ),
        }
        return ok({
          created: !linkReactivated,
          reactivated: linkReactivated,
          definitionId: 'def-ws-1',
          definitionName: 'shelf-bot',
          definitionStatus: 'active',
          isDispatchable: true,
        })
      }
      // 工作台条目「编辑提示词与模型」按 definitionId 拉详情，走的是这条
      if (url.endsWith('/definitions/def-ws-1')) {
        return ok({
          ...activeDefinition,
          id: 'def-ws-1',
          name: 'shelf-bot',
          displayName: '上架机器人',
        })
      }
      // 单聊抽屉「管理」入口用：按定义 id 拉 d-active 详情。
      if (url.endsWith('/definitions/d-active') && (!init?.method || init.method === 'GET')) {
        return ok(activeDefinition)
      }
      // 2026-12-17：命令面板「智能体直达」——?talk= 按 id 拉定义详情后直接开单聊抽屉。
      if (url.endsWith('/definitions/d-talk')) {
        return ok({
          ...activeDefinition,
          id: 'd-talk',
          name: 'script-writer',
          displayName: '口播写手',
          description: '按选题写口播稿。',
        })
      }
      // 系统内置定义不在 mine 清单里，补齐详情后才应出现可点的操作按钮。
      if (url.endsWith('/definitions/d-system')) {
        return ok({
          ...activeDefinition,
          id: 'd-system',
          name: 'sys-sample',
          displayName: '系统样例',
          scope: 'system',
          isBuiltin: true,
          version: 1,
        })
      }
      if (url.endsWith('/definitions/d-master')) {
        return ok({
          ...activeDefinition,
          id: 'd-master',
          name: 'master',
          displayName: '总管',
          description: '总管:唯一有管理权限的常驻主智能体人格(不可被派发为 worker)',
          scope: 'system',
          isBuiltin: true,
          version: 12,
        })
      }
      // 克隆：接口回的是新定义本身，前端拿它给「立即派活」直达。
      if (url.includes('/clone')) {
        return ok({
          ...activeDefinition,
          id: 'd-copy-1',
          name: 'content-planner-copy',
          displayName: '内容策划助手 副本',
          status: 'active',
          version: 1,
        })
      }
      if (url.endsWith('/precheck-delete')) {
        return ok({ precheckToken: 'pc_token_1234567890' })
      }
      if (url.includes('/subagents/roles/custom/role-1') && init?.method === 'PUT') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
        return ok({ role: { id: 'role-1', ...body } })
      }
      if (
        url.includes('/subagents/roles/custom/role-1') &&
        (!init?.method || init.method === 'GET')
      ) {
        return ok({
          role: {
            id: 'role-1',
            role: 'reviewer',
            displayName: '审稿人',
            systemPrompt: '你是审稿人，逐条挑错。',
            skills: ['校对', '审稿'],
            recommendedTasks: ['帮你审一遍稿子'],
          },
        })
      }
      if (url.includes('/subagents/roles/custom/role-1') && init?.method === 'DELETE') {
        return ok({ deleted: true })
      }
      if (url.includes('/definitions/d-active') && init?.method === 'DELETE') {
        return ok({ approvalId: 'a-1', status: 'pending' })
      }
      if (url.endsWith('/approvals/a-1/approve')) {
        definitionItems = definitionItems.filter((item) => item.id !== 'd-active')
        return ok({ approval: { id: 'a-1', status: 'consumed' } })
      }
      // O71：创建成功回的就是新定义本身，前端拿它的 id 给「立即派活」直达用。
      if (url.endsWith('/api/agent-registry/definitions') && init?.method === 'POST') {
        const body = JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown>
        return ok({
          id: 'd-new',
          name: body.name,
          displayName: body.displayName,
          description: body.description ?? '',
          role: body.role ?? 'custom',
          scope: body.scope ?? 'personal',
          status: 'active',
          version: 1,
          tools: body.tools ?? [],
          isBuiltin: false,
          updatedAt: '2026-12-09T02:00:00.000Z',
        })
      }
      if (url.includes('/definitions/') && url.endsWith('/disable') && init?.method === 'POST') {
        const id = url.match(/definitions\/([^/]+)\/disable/)?.[1] ?? ''
        if (failDisableIds.includes(id)) {
          const body = JSON.stringify({ code: 409, message: '版本已被别处改过，请刷新后重试' })
          return {
            ok: false,
            status: 409,
            headers: new Headers({ 'content-type': 'application/json' }),
            json: async () => JSON.parse(body),
            text: async () => body,
          }
        }
        return ok({ id, status: 'disabled' })
      }
      if (url.includes('/definitions/') && url.endsWith('/restore') && init?.method === 'POST') {
        return ok({ status: 'active' })
      }
      if (url.includes('/definitions/') && url.endsWith('/enable') && init?.method === 'POST') {
        return ok({ status: 'active' })
      }
      return ok({ items: [] })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

describe('MasterCreatedAgentsPanel', () => {
  it('只列当前账号创建的全部智能体定义，不把运行混进来', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.getAllByText('数据复盘助手').length).toBeGreaterThan(0)
    expect(screen.getByText('我创建的智能体')).toBeTruthy()
    expect(screen.queryByText('我发起过的运行')).toBeNull()
    expect(screen.queryByRole('heading', { name: '进行中' })).toBeNull()
    expect(screen.queryByRole('heading', { name: '已完成' })).toBeNull()
    // 页头那条“跑过的任务去「我的任务」看”不能只是死文字，也不能被两行截断。
    expect(
      screen.getByRole('link', { name: /跑过的任务去「我的任务」看/ }).getAttribute('href'),
    ).toBe('/master?view=tasks')

    const definitionsCall = calls.find((call) => call.url.includes('/definitions?mine=1'))
    expect(definitionsCall?.url).toContain('mine=1')
    expect(calls.some((call) => call.url.includes('/runs'))).toBe(false)
  })

  it('头部常驻三套总账读数：不用切到「全部（三套）」也能看到一共多少只手', async () => {
    render(<MasterCreatedAgentsPanel />)

    const line = await screen.findByTestId('master-counts-line')
    expect(line.textContent).toContain('共 3 个')
    expect(line.textContent).toContain('注册表 1')
    expect(line.textContent).toContain('工作台 1')
    expect(line.textContent).toContain('子智能体角色 1')
    // 「在用的」页签也要拉 /unified，否则页头总账会缺数
    expect(calls.some((call) => call.url.endsWith('/api/agent-registry/unified'))).toBe(true)
  })

  it('每个自建智能体都能停用、启用和删除', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.getByRole('button', { name: /停用/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /启用/ })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /派活/ }).length).toBe(2)
    expect(screen.getAllByRole('button', { name: /删除/ }).length).toBe(2)
    // 操作区必须挂在卡片根节点下，而不是缩在“复选框+头像”后的内容列里；
    // 否则 260px 宽的卡片上 6 个按钮会被挤成三行。
    const card = screen
      .getAllByRole('listitem')
      .find((node) => node.textContent?.includes('内容策划助手'))
    expect(card).toBeTruthy()
    expect(within(card!).getByTestId('agent-card-actions').parentElement).toBe(card)
  })

  it('批量停用失败时逐项点名是哪只、为什么没成，失败项保持勾选可重试', async () => {
    // 两只都是可用状态：只勾已停用的智能体不会看到「停用所选」（见上一组用例）。
    definitionItems = [activeDefinition, { ...disabledDefinition, status: 'active' }]
    failDisableIds = ['d-disabled']
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))

    fireEvent.click(screen.getByRole('checkbox', { name: '选择 内容策划助手' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '选择 数据复盘助手' }))
    fireEvent.click(screen.getByRole('button', { name: '停用所选' }))

    const receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('成功 1 个')
    expect(receipt.textContent).toContain('没成 1 个')
    expect(receipt.textContent).toContain('内容策划助手')
    expect(receipt.textContent).toContain('数据复盘助手')
    expect(receipt.textContent).toContain('版本已被别处改过')
    expect(screen.getByText('已选 1 个')).toBeTruthy()
    // 有失败项时不提供整批撤回，先让用户决定重试失败项。
    expect(screen.queryByRole('button', { name: /撤回本次/ })).toBeNull()
  })

  it('批量停用全部成功后可以一键撤回，撤回结果不再出现撤回按钮', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))

    fireEvent.click(screen.getByRole('checkbox', { name: '选择 内容策划助手' }))
    fireEvent.click(screen.getByRole('button', { name: '停用所选' }))
    const receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('全部完成')

    fireEvent.click(await screen.findByRole('button', { name: '撤回本次停用（1）' }))
    await waitFor(() =>
      expect(screen.getByTestId('created-agents-bulk-receipt').textContent).toContain(
        '批量启用回执',
      ),
    )
    const after = screen.getByTestId('created-agents-bulk-receipt')
    expect(after.textContent).toContain('成功 1 个')
    expect(screen.queryByRole('button', { name: /撤回本次/ })).toBeNull()
    const enableCall = calls.find((call) => call.url.endsWith('/definitions/d-active/enable'))
    expect(enableCall?.init?.method).toBe('POST')
    expect(JSON.parse(String(enableCall?.init?.body ?? '{}'))).toEqual({ ifVersion: 2 })
    expect(screen.getByText(/已撤回刚才的批量停用：重新启用 1 个/)).toBeTruthy()
  })

  it('批量回执支持只重试失败项，不重复处理已成功的智能体', async () => {
    definitionItems = [activeDefinition, { ...disabledDefinition, status: 'active' }]
    failDisableIds = ['d-disabled']
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))

    fireEvent.click(screen.getByRole('checkbox', { name: '选择 内容策划助手' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '选择 数据复盘助手' }))
    fireEvent.click(screen.getByRole('button', { name: '停用所选' }))

    const retry = await screen.findByRole('button', { name: '只重试失败项（1）' })
    failDisableIds = []
    fireEvent.click(retry)

    await waitFor(() => expect(screen.queryByRole('button', { name: /只重试失败项/ })).toBeNull())
    const receipt = screen.getByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('成功 1 个')
    expect(receipt.textContent).toContain('全部完成')
    expect(receipt.textContent).toContain('数据复盘助手')
    expect(
      calls.filter(
        (call) =>
          call.url.endsWith('/definitions/d-active/disable') && call.init?.method === 'POST',
      ),
    ).toHaveLength(1)
    expect(
      calls.filter(
        (call) =>
          call.url.endsWith('/definitions/d-disabled/disable') && call.init?.method === 'POST',
      ),
    ).toHaveLength(2)
  })

  it('只勾已停用的智能体时批量条只给启用所选，并带上当前版本调用启用接口', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('数据复盘助手').length).toBeGreaterThan(0))

    fireEvent.click(screen.getByRole('checkbox', { name: '选择 数据复盘助手' }))
    expect(screen.queryByRole('button', { name: '停用所选' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '启用所选' }))

    const receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('批量启用回执')
    expect(receipt.textContent).toContain('成功 1 个')
    const enableCall = calls.find((call) => call.url.endsWith('/definitions/d-disabled/enable'))
    expect(enableCall?.init?.method).toBe('POST')
    expect(JSON.parse(String(enableCall?.init?.body ?? '{}'))).toEqual({ ifVersion: 1 })
    expect(calls.some((call) => call.url.endsWith('/definitions/d-disabled/disable'))).toBe(false)
  })

  it('混合勾选可用与已停用的智能体时只操作对应状态的那一拨', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))

    fireEvent.click(screen.getByRole('checkbox', { name: '选择 内容策划助手' }))
    fireEvent.click(screen.getByRole('checkbox', { name: '选择 数据复盘助手' }))
    expect(screen.getByRole('button', { name: '停用所选' })).toBeTruthy()
    expect(screen.getByRole('button', { name: '启用所选' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '停用所选' }))
    const receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('成功 1 个')
    expect(receipt.textContent).toContain('共 1 个')
    expect(calls.some((call) => call.url.endsWith('/definitions/d-active/disable'))).toBe(true)
    expect(calls.some((call) => call.url.endsWith('/definitions/d-disabled/disable'))).toBe(false)
  })

  it('全部（三套）批量停用成功后清掉勾选，失败项才保留', async () => {
    // 两只都是可用状态：只勾已停用的条目不会看到「全部停用」。
    definitionItems = [activeDefinition, { ...disabledDefinition, status: 'active' }]
    failDisableIds = ['d-disabled']
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        ...unifiedPayload.items,
        {
          id: 'd-disabled',
          source: 'registry',
          sourceLabel: '注册表',
          name: 'data-reviewer',
          displayName: '数据复盘助手',
          description: '汇总发布数据',
          status: 'disabled',
          role: 'custom',
          updatedAt: '2026-12-01T02:00:00.000Z',
          tools: [],
          actions: ['chat', 'edit', 'toggle', 'delete', 'restore'],
        },
      ],
      counts: { ...unifiedPayload.counts, registry: 2, total: 4 },
    }
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText('共 4 个')

    const activePick = await screen.findByRole('checkbox', {
      name: '选中「内容策划助手」，用于批量启停',
    })
    const disabledPick = screen.getByRole('checkbox', {
      name: '选中「数据复盘助手」，用于批量启停',
    })
    fireEvent.click(activePick)
    fireEvent.click(disabledPick)
    expect(screen.getByText('已选 2 个')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /全部停用/ }))
    const receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('成功 1 个')
    expect(receipt.textContent).toContain('没成 1 个')
    await waitFor(() => expect(screen.getByText('已选 1 个')).toBeTruthy())
    expect(
      (
        screen.getByRole('checkbox', { name: '选中「内容策划助手」，用于批量启停' }) as HTMLElement
      ).getAttribute('data-state'),
    ).not.toBe('checked')
    expect(
      (
        screen.getByRole('checkbox', { name: '选中「数据复盘助手」，用于批量启停' }) as HTMLElement
      ).getAttribute('data-state'),
    ).toBe('checked')

    failDisableIds = []
    fireEvent.click(screen.getByRole('button', { name: '只重试失败项（1）' }))
    await waitFor(() => expect(screen.queryByText(/已选 \d+ 个/)).toBeNull())
    expect(screen.getByTestId('created-agents-bulk-receipt').textContent).toContain('全部完成')
  })

  it('全部（三套）混合勾选时，批量停用只动可用项、批量启用只动已停用项', async () => {
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        ...unifiedPayload.items,
        {
          id: 'd-disabled',
          source: 'registry',
          sourceLabel: '注册表',
          name: 'data-reviewer',
          displayName: '数据复盘助手',
          description: '汇总发布数据',
          status: 'disabled',
          role: 'custom',
          updatedAt: '2026-12-01T02:00:00.000Z',
          tools: [],
          actions: ['chat', 'edit', 'toggle', 'delete', 'restore'],
        },
      ],
      counts: { ...unifiedPayload.counts, registry: 2, total: 4 },
    }
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText('共 4 个')

    const pickBoth = async () => {
      fireEvent.click(
        await screen.findByRole('checkbox', { name: '选中「内容策划助手」，用于批量启停' }),
      )
      fireEvent.click(screen.getByRole('checkbox', { name: '选中「数据复盘助手」，用于批量启停' }))
    }

    await pickBoth()
    expect(screen.getByRole('button', { name: /全部启用（1）/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: /全部停用（1）/ }))
    let receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('批量停用回执：成功 1 个')
    expect(receipt.textContent).toContain('共 1 个')
    expect(calls.some((call) => call.url.endsWith('/definitions/d-active/disable'))).toBe(true)
    expect(calls.some((call) => call.url.endsWith('/definitions/d-disabled/disable'))).toBe(false)

    await waitFor(() => expect(screen.queryByText(/已选 \d+ 个/)).toBeNull())
    await pickBoth()
    fireEvent.click(screen.getByRole('button', { name: /全部启用（1）/ }))
    receipt = await screen.findByTestId('created-agents-bulk-receipt')
    expect(receipt.textContent).toContain('批量启用回执：成功 1 个')
    expect(receipt.textContent).toContain('共 1 个')
    expect(calls.some((call) => call.url.endsWith('/definitions/d-disabled/enable'))).toBe(true)
    expect(calls.some((call) => call.url.endsWith('/definitions/d-active/enable'))).toBe(false)
  })

  it('卡片显示近 7 天消耗积分，消耗为 0 时不展示', async () => {
    definitionItems = [
      {
        ...activeDefinition,
        id: 'd-cost',
        displayName: '花钱助手',
        stats: { ...activeDefinition.stats, costPoints7d: '8.5' },
      },
      {
        ...disabledDefinition,
        id: 'd-free',
        displayName: '省钱助手',
        stats: { ...disabledDefinition.stats, costPoints7d: '0' },
      },
    ]
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getByText('花钱助手')).toBeTruthy())
    expect(screen.getByText(/近 7 天用 8\.5 智汇值/)).toBeTruthy()
    expect(screen.queryByText(/近 7 天用 0/)).toBeNull()
  })

  it('页头「全选当前」一键勾选当前清单并支持取消全选', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))

    fireEvent.click(screen.getByRole('button', { name: '全选当前 2 个' }))
    expect(screen.getByText('已选 2 个')).toBeTruthy()
    expect(
      screen.getByRole('checkbox', { name: '选择 内容策划助手' }).getAttribute('aria-checked'),
    ).toBe('true')
    expect(
      screen.getByRole('checkbox', { name: '选择 数据复盘助手' }).getAttribute('aria-checked'),
    ).toBe('true')

    fireEvent.click(screen.getByRole('button', { name: '取消全选当前' }))
    expect(screen.queryByText('已选 2 个')).toBeNull()
    expect(
      screen.getByRole('checkbox', { name: '选择 内容策划助手' }).getAttribute('aria-checked'),
    ).toBe('false')
  })

  it('删除只需要屏中确认一次，不再要求用户输入英文标识', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    const cards = screen.getAllByRole('listitem')
    const firstCard = cards.find((card) => card.textContent?.includes('内容策划助手'))
    expect(firstCard).toBeTruthy()
    const deleteButton = within(firstCard!).getByRole('button', { name: /删除/ })
    fireEvent.click(deleteButton)

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).queryByRole('textbox')).toBeNull()
    fireEvent.click(within(dialog).getByRole('button', { name: '确认删除' }))

    await waitFor(() => {
      const precheck = calls.find((call) => call.url.endsWith('/precheck-delete'))
      const create = calls.find(
        (call) => call.url.includes('/definitions/d-active') && call.init?.method === 'DELETE',
      )
      const approve = calls.find((call) => call.url.endsWith('/approvals/a-1/approve'))
      expect(JSON.parse(String(create?.init?.body))).toMatchObject({
        precheckToken: 'pc_token_1234567890',
      })
      expect(JSON.parse(String(approve?.init?.body))).toMatchObject({
        typedName: 'content-planner',
      })
      expect(precheck).toBeTruthy()
    })

    await waitFor(() => expect(screen.queryByText('内容策划助手')).toBeNull())
  })

  it('把 e2e 测试定义从“我的智能体”列表隐藏', async () => {
    definitionItems = [
      ...definitionItems,
      {
        ...activeDefinition,
        id: 'd-e2e',
        name: 'e2e-delete-ui-1795958520',
        displayName: 'e2e-delete-ui-1795958520',
      },
    ]
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.queryByText('e2e-delete-ui-1795958520')).toBeNull()
    expect(screen.getByText('我创建的智能体').parentElement?.textContent).not.toContain('e2e')
  })

  it('回收站按 status=deleted 取数，恢复按钮调 restore 接口', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '回收站' }))

    await waitFor(() => {
      expect(calls.some((call) => call.url.includes('status=deleted'))).toBe(true)
    })
    const restoreButtons = await screen.findAllByRole('button', { name: /恢复/ })
    expect(restoreButtons.length).toBeGreaterThan(0)
    // 回收站页签的总账要跟列表数量同口径，不能再拿在用的 /unified 总账出来摆。
    const countLine = await screen.findByTestId('master-counts-line')
    expect(countLine.textContent).toContain('回收站 1 个')
    expect(countLine.textContent).not.toContain('共 3 个')

    fireEvent.click(restoreButtons[0]!)
    await waitFor(() => {
      expect(calls.some((call) => call.url.includes('/restore'))).toBe(true)
    })
  })

  it('切到回收站先收起在用的清单并显示读取骨架，不让旧数据串页签', async () => {
    holdDeletedDefinitions = true
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '回收站' }))

    // 回收站回包还没到，旧页签的卡片必须先让位给读取骨架。
    expect(screen.queryByText('内容策划助手')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('正在读取你创建的智能体')
    await waitFor(() => expect(releaseDeletedDefinitions).not.toBeNull())
    releaseDeletedDefinitions?.()

    await waitFor(() => expect(screen.getAllByText('已删除助手').length).toBeGreaterThan(0))
    expect(screen.queryByText('内容策划助手')).toBeNull()
    expect(screen.getByRole('button', { name: /恢复/ })).toBeTruthy()
  })

  it('回收站为空时给出「在用的」恢复入口，点击回到在用清单', async () => {
    emptyDeletedDefinitions = true
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '回收站' }))

    const emptyTitle = await screen.findByText('回收站是空的')
    const empty = emptyTitle.parentElement!
    const back = within(empty).getByRole('button', { name: '在用的' })
    fireEvent.click(back)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.queryByText('回收站是空的')).toBeNull()
  })

  it('点编辑会先拉定义详情，再把编辑抽屉打开', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByRole('button', { name: /编辑/ })[0]!)

    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.url.endsWith('/definitions/d-active') && (call.init?.method ?? 'GET') === 'GET',
        ),
      ).toBe(true)
    })
    expect(await screen.findByRole('dialog')).toBeTruthy()
  })

  it('跑不动的智能体在列表里直接挂体检角标', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    // 判据在 master-agent-health.ts，命中后角标文案自带关键数字。
    expect((await screen.findAllByText(/需关注 · 成功率 40%/)).length).toBeGreaterThan(0)
  })

  it('全部（三套）视图一次列全注册表、工作台和子智能体角色', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    await waitFor(() => {
      expect(calls.some((call) => call.url.endsWith('/api/agent-registry/unified'))).toBe(true)
    })
    expect(await screen.findByText('共 3 个')).toBeTruthy()
    // 分组标题改按「能不能直接派活」说人话（2026-12-13）：后端来源词不再当标题，
    // 用户不需要知道数据存在注册表还是工作台，只需要知道这一组能不能立刻用。
    expect(screen.getAllByText('能直接派活的').length).toBeGreaterThan(0)
    expect(screen.getAllByText('工作台上的').length).toBeGreaterThan(0)
    expect(screen.getAllByText('备用角色').length).toBeGreaterThan(0)
    expect(screen.getByText('上架机器人')).toBeTruthy()
    expect(screen.getByText('审稿人')).toBeTruthy()
    // 注册表那套直接在这里就能操作；工作台仍只写清能去哪做，子智能体角色可以就地删除。
    expect(screen.getAllByRole('button', { name: /对话/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /编辑/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: /去工作台/ }).length).toBeGreaterThan(0)
    // 2026-12-16：角色不再外链到 /subagents（那是派单页、不是角色管理），改成就地「编辑角色」。
    expect(screen.getByRole('button', { name: /编辑角色/ })).toBeTruthy()
    expect(screen.queryByRole('link', { name: /去子智能体/ })).toBeNull()
    expect(screen.getByRole('button', { name: /删除角色/ })).toBeTruthy()
  })

  it('子智能体角色能就地编辑：读详情、改完 PUT 回去并刷新清单', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 \d+ 个/)

    fireEvent.click(screen.getByRole('button', { name: /编辑角色/ }))
    const dialog = await screen.findByRole('dialog', { name: /编辑角色「审稿人」/ })
    const nameInput = (await within(dialog).findByLabelText('角色显示名称')) as HTMLInputElement
    await waitFor(() => expect(nameInput.value).toBe('审稿人'))

    fireEvent.change(nameInput, { target: { value: '资深审稿人' } })
    fireEvent.change(within(dialog).getByLabelText('角色系统提示词'), {
      target: { value: '你是资深审稿人，逐条挑错并给改法。' },
    })
    fireEvent.click(within(dialog).getByRole('button', { name: '保存修改' }))

    await waitFor(() => {
      const put = calls.find(
        (call) =>
          call.url.includes('/subagents/roles/custom/role-1') && call.init?.method === 'PUT',
      )
      expect(put).toBeTruthy()
      expect(JSON.parse(String(put?.init?.body))).toMatchObject({
        role: 'reviewer',
        displayName: '资深审稿人',
        systemPrompt: '你是资深审稿人，逐条挑错并给改法。',
        skills: ['校对', '审稿'],
        recommendedTasks: ['帮你审一遍稿子'],
      })
    })
    // 保存成功后弹层收起，并给一条人话确认
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: /编辑角色「审稿人」/ })).toBeNull(),
    )
    expect(screen.getByText(/已更新角色「资深审稿人」/)).toBeTruthy()
  })

  it('全部清单能按名字/描述筛条目，清空后恢复全量', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    const search = await screen.findByLabelText('搜索全部智能体')
    fireEvent.change(search, { target: { value: '审稿' } })
    expect(screen.getByText('审稿人')).toBeTruthy()
    expect(screen.queryByText('内容策划助手')).toBeNull()
    expect(screen.getByText('筛出 1/3 个')).toBeTruthy()

    fireEvent.keyDown(search, { key: 'Escape' })
    expect(screen.getByText('内容策划助手')).toBeTruthy()
    expect(screen.getByText('审稿人')).toBeTruthy()
  })

  it('搜索词跨页签保留：在「在用的」搜过的词，切到「全部（三套）」仍然生效', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.change(screen.getByLabelText('搜索智能体'), { target: { value: '拆选题' } })
    await waitFor(() => expect(screen.queryByText('数据复盘助手')).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    const search = (await screen.findByLabelText('搜索全部智能体')) as HTMLInputElement
    expect(search.value).toBe('拆选题')
    expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0)
    expect(screen.queryByText('审稿人')).toBeNull()
    expect(screen.getByText('筛出 1/3 个')).toBeTruthy()
  })

  it('我的智能体搜索无结果时就地一键清空搜索', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    const search = screen.getByLabelText('搜索智能体') as HTMLInputElement
    fireEvent.change(search, { target: { value: '没有这个人' } })
    const empty = screen.getByText(/没有匹配「没有这个人」的智能体/).parentElement!
    fireEvent.click(within(empty).getByRole('button', { name: '清空搜索' }))
    expect(search.value).toBe('')
    expect(document.activeElement).toBe(search)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
  })

  it('我的智能体按关键字筛选时计数徽章写出「筛出」含义，不只显示裸分数', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.change(screen.getByLabelText('搜索智能体'), { target: { value: '拆选题' } })
    expect(screen.getByText('筛出 1/2 个')).toBeTruthy()
  })

  it('工作台条目先显示 24 条，点「再显示」继续展开', async () => {
    const base = baseUnifiedItems[1]!
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        baseUnifiedItems[0]!,
        ...Array.from({ length: 30 }, (_, i) => ({
          ...base,
          id: `ws-page-${i}`,
          name: `批量${i}`,
          displayName: `批量${i}`,
          description: `批量条目 ${i}`,
        })),
      ],
      counts: { registry: 1, workspace: 30, subagentRole: 0, total: 31 },
    }
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    expect(await screen.findByText('批量23')).toBeTruthy()
    expect(screen.queryByText('批量24')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /再显示 6 个/ }))
    expect(await screen.findByText('批量24')).toBeTruthy()
  })

  it('组织视图每个角色组先显示 12 个，126 条不会一次全铺开', async () => {
    const base = baseUnifiedItems[1]!
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        baseUnifiedItems[0]!,
        ...Array.from({ length: 30 }, (_, i) => ({
          ...base,
          id: `ws-org-${i}`,
          name: `组织${i}`,
          displayName: `组织${i}`,
          description: `组织条目 ${i}`,
        })),
      ],
      counts: { registry: 1, workspace: 30, subagentRole: 0, total: 31 },
    }
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 31 个/)
    fireEvent.click(screen.getByRole('button', { name: '组织' }))

    expect(await screen.findByText('组织11')).toBeTruthy()
    expect(screen.queryByText('组织12')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /再显示 18 个/ }))
    expect(await screen.findByText('组织12')).toBeTruthy()
  })

  it('组织视图每行都能直接打开履历，不用切回清单', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 \d+ 个/)
    fireEvent.click(screen.getByRole('button', { name: '组织' }))

    fireEvent.click(
      await screen.findByRole('button', { name: '查看内容策划助手的详情、派活或单聊' }),
    )
    expect(await screen.findByRole('dialog', { name: '内容策划助手的履历' })).toBeTruthy()
  })

  it('卡片动作主次收口：卡面只留派活/对话，其余收进「管理」菜单，Esc 收起并还焦点', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 \d+ 个/)

    const row = await screen.findByTestId('unified-row-registry-d-active')
    // 卡面不再铺一排同款按钮：除主操作外，其它动作只在菜单里出现。
    expect(within(row).getByRole('button', { name: '对话' })).toBeTruthy()
    expect(within(row).queryByRole('button', { name: '复制' })).toBeNull()
    expect(within(row).queryByRole('button', { name: '停用' })).toBeNull()

    const more = within(row).getByRole('button', { name: '管理' })
    expect(more.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(more)
    expect(more.getAttribute('aria-expanded')).toBe('true')
    expect(within(row).getByRole('menuitem', { name: '复制' })).toBeTruthy()
    expect(within(row).getByRole('menuitem', { name: '停用' })).toBeTruthy()
    expect(within(row).getByRole('menuitem', { name: '编辑' })).toBeTruthy()

    // Esc 收起菜单并把焦点还给触发钮（与单聊抽屉「管理」菜单同一手感）。
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(more.getAttribute('aria-expanded')).toBe('false'))
    expect(document.activeElement).toBe(more)

    // 焦点在菜单里时点空白处收起，同样把焦点还给触发钮。
    fireEvent.click(more)
    const copyItem = within(row).getByRole('menuitem', { name: '复制' })
    copyItem.focus()
    fireEvent.pointerDown(document.body)
    await waitFor(() => expect(more.getAttribute('aria-expanded')).toBe('false'))
    expect(document.activeElement).toBe(more)
  })

  it('全部（三套）里能派活的行就地弹输入框，写完回车交给总管派发', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 \d+ 个/)

    const row = await screen.findByTestId('unified-row-registry-d-active')
    fireEvent.click(within(row).getByRole('button', { name: /派活/ }))

    // 先弹输入框问「要它做什么」，此刻还没有打开总管、也没有发任何消息
    expect(useAiPanelStore.getState().masterMode).not.toBe(true)
    const input = screen.getByTestId('master-dispatch-input')
    fireEvent.change(input, { target: { value: '整理一份这周的内容排期' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() =>
      expect(useMasterFollowupStore.getState().consume()).toBe(
        '@内容策划助手 整理一份这周的内容排期',
      ),
    )
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    // 旧预填槽不再使用
    expect(takePendingAiPrompt()).toBeNull()
    // 派活≠单独对话：不该顺手把对话抽屉也打开。
    expect(screen.queryByRole('dialog', { name: '派活对话抽屉' })).toBeNull()
    // 未接调度的工作台智能体不能派，不给点不动的入口。
    expect(
      within(screen.getByTestId('unified-row-workspace-ws-1')).queryByRole('button', {
        name: /派活/,
      }),
    ).toBeNull()
  })

  /**
   * 组织视图看的是编制，不按状态筛（2026-12-14）。
   * 档位条若留在组织视图里，点了画面不变 —— 那是骗点击，所以整条收起。
   */
  it('组织视图不摆状态档，切回清单才出现', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 \d+ 个/)

    expect(screen.getByRole('button', { name: /^能派活/ })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '组织' }))
    await waitFor(() => expect(screen.queryByRole('button', { name: /^能派活/ })).toBeNull())

    fireEvent.click(screen.getByRole('button', { name: '清单' }))
    expect(await screen.findByRole('button', { name: /^能派活/ })).toBeTruthy()
  })

  it('内置定义在“在用的”卡片上也不给编辑死入口', async () => {
    definitionItems = [
      {
        ...activeDefinition,
        id: 'd-builtin',
        name: 'builtin-agent',
        displayName: '内置助手',
        isBuiltin: true,
      },
    ]
    render(<MasterCreatedAgentsPanel />)

    const title = await screen.findByText('内置助手')
    const card = title.closest('li')
    expect(card).toBeTruthy()
    expect(within(card as HTMLElement).queryByRole('button', { name: /编辑/ })).toBeNull()
    expect(within(card as HTMLElement).getByRole('button', { name: /对话/ })).toBeTruthy()
  })

  it('全部视图里系统内置定义能对话/只读查看，编辑与删除不给死入口', async () => {
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        ...unifiedPayload.items,
        {
          id: 'd-system',
          source: 'registry',
          sourceLabel: '注册表',
          name: 'sys-sample',
          displayName: '系统样例',
          description: '系统预置',
          status: 'active',
          role: 'custom',
          updatedAt: '2026-12-05T02:00:00.000Z',
          tools: [],
          actions: ['chat', 'edit', 'toggle', 'delete'],
        },
      ],
    } as typeof unifiedPayload
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    const label = await screen.findByText('系统样例')
    const row = label.closest('li')
    expect(row).toBeTruthy()
    await waitFor(() => {
      expect(within(row as HTMLElement).getByRole('button', { name: '对话' })).toBeTruthy()
    })
    // 卡面只常驻「派活 / 对话」，查看/复制/停用/删除都收进「管理」菜单（2026-12-18 主次收口）。
    expect(within(row as HTMLElement).queryByRole('button', { name: '停用' })).toBeNull()
    fireEvent.click(within(row as HTMLElement).getByRole('button', { name: '管理' }))
    // 内置定义后端只允许启停；「编辑」不给入口，避免点了必失败。
    expect(within(row as HTMLElement).queryByRole('menuitem', { name: '编辑' })).toBeNull()
    expect(within(row as HTMLElement).getByRole('menuitem', { name: '停用' })).toBeTruthy()
    // 内置定义可以看、可以聊，但不给删不掉的「删除」死按钮；
    // 2026-12-14 提密度后这句说明从每张卡挪到分组抬头，只讲一次。
    expect(within(row as HTMLElement).queryByRole('menuitem', { name: '删除' })).toBeNull()
    expect(screen.getAllByText(/内置定义不可删/).length).toBe(1)
    expect(calls.some((call) => call.url.endsWith('/definitions/d-system'))).toBe(true)

    // 「查看」打开同一抽屉的只读态：标题可读、字段禁用、没有保存。
    fireEvent.click(within(row as HTMLElement).getByRole('menuitem', { name: '查看' }))
    const dialog = await screen.findByRole('dialog')
    await waitFor(() => expect(within(dialog).getByText('查看「系统样例」')).toBeTruthy())
    expect(within(dialog).queryByRole('button', { name: '保存' })).toBeNull()
    // 顶部 X 与页脚「关闭」都在；只读不应出现「保存」。
    expect(within(dialog).getAllByRole('button', { name: '关闭' })).toHaveLength(2)
  })

  it('总管本人标出常驻不可停，组织视图不把它算成自己的下属', async () => {
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        ...baseUnifiedItems,
        {
          id: 'd-master',
          source: 'registry',
          sourceLabel: '注册表',
          name: 'master',
          displayName: '总管',
          description: '总管:唯一有管理权限的常驻主智能体人格(不可被派发为 worker)',
          status: 'active',
          role: 'custom',
          updatedAt: '2026-12-05T02:00:00.000Z',
          tools: [],
          actions: ['chat', 'view', 'toggle', 'delete'],
        },
      ],
      counts: { registry: 2, workspace: 1, subagentRole: 1, total: 4 },
    }
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 4 个/)

    const row = await screen.findByTestId('unified-row-registry-d-master')
    expect(within(row).getByText('总管本人')).toBeTruthy()
    expect(within(row).getByTestId('master-permanent').textContent).toContain('常驻不可停')
    fireEvent.click(within(row).getByRole('button', { name: '管理' }))
    expect(within(row).queryByRole('menuitem', { name: '停用' })).toBeNull()
    expect(within(row).queryByRole('menuitem', { name: '删除' })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: '组织' }))
    expect(await screen.findByText(/手下一共 3 个/)).toBeTruthy()
    // 页头那张「总管 · 统一调度」卡还会显示一次「总管」；下属里不应再出现第二行。
    expect(screen.getAllByText('总管')).toHaveLength(1)
    expect(screen.queryByText(/唯一有管理权限/)).toBeNull()
  })

  it('全部视图里角色可以就地删除，确认弹层把不可恢复说在前面', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    expect(await screen.findByText('审稿人')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /删除角色/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText(/没有回收站，删掉不能恢复/)).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('button', { name: '确认删除角色' }))

    await waitFor(() => {
      const call = calls.find(
        (item) =>
          item.url.includes('/subagents/roles/custom/role-1') && item.init?.method === 'DELETE',
      )
      expect(call).toBeTruthy()
    })
    expect(await screen.findByText(/已删除角色「审稿人」/)).toBeTruthy()
  })

  it('某一套读不到时明确说哪一套缺了，而不是假装全都在', async () => {
    unifiedPayload = { ...unifiedPayload, degraded: ['workspace'] }
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    expect(await screen.findByText(/工作台\s*暂时读不到/)).toBeTruthy()
  })

  it('子智能体角色读不到时也用人话点名，不把 subagent-role 露给用户', async () => {
    unifiedPayload = { ...unifiedPayload, degraded: ['subagent-role'] }
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    expect(await screen.findByText(/子智能体角色\s*暂时读不到/)).toBeTruthy()
    expect(screen.queryByText(/subagent-role/)).toBeNull()
  })

  it('全部视图点“刷新”会连三套清单一起重拉，不是只转一圈旧数据', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 3 个/)

    const unifiedCalls = () =>
      calls.filter((call) => call.url.endsWith('/api/agent-registry/unified')).length
    const before = unifiedCalls()
    fireEvent.click(screen.getByRole('button', { name: /刷新/ }))

    await waitFor(() => expect(unifiedCalls()).toBeGreaterThan(before))
  })

  it('刷新失败但已有清单时保留旧清单并标明未刷新，不把整页换成错误', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 3 个/)

    unifiedFail = true
    fireEvent.click(screen.getByRole('button', { name: /刷新/ }))

    expect(await screen.findByText(/这次没刷新成功，下面是上次读到的清单/)).toBeTruthy()
    expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0)
    expect(screen.queryByText(/三套体系这次没汇到一起/)).toBeNull()
  })

  it('组织视图复用清单的标题拆分，长技术栈不再顶在标题位', async () => {
    unifiedPayload = {
      ...unifiedPayload,
      items: [
        ...baseUnifiedItems,
        {
          ...baseUnifiedItems[0]!,
          id: 'd-long-name',
          name: '前端开发专家:React/Next.js/Tailwind',
          displayName: '',
          description: '',
        },
      ],
      counts: { registry: 2, workspace: 1, subagentRole: 1, total: 4 },
    }
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 4 个/)
    fireEvent.click(screen.getByRole('button', { name: '组织' }))

    expect(await screen.findByText('前端开发专家')).toBeTruthy()
    expect(screen.queryByText('前端开发专家:React/Next.js/Tailwind')).toBeNull()
    expect(screen.getByText('React/Next.js/Tailwind')).toBeTruthy()
  })

  it('全部（三套）视图也能直接新建，不用先切回“在用的”', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 3 个/)

    fireEvent.click(screen.getByRole('button', { name: /新建智能体/ }))
    expect(await screen.findByRole('button', { name: '收起新建' })).toBeTruthy()
  })

  it('组织视图把工作台的 published 翻成“已上架”，不把英文状态码露给用户', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    await screen.findByText(/共 3 个/)
    fireEvent.click(screen.getByRole('button', { name: '组织' }))

    expect(await screen.findByText('已上架')).toBeTruthy()
    expect(screen.queryByText('published')).toBeNull()
  })

  it('有来源读不到且读到的是空时，不谎称“三套体系一个都没有”', async () => {
    unifiedPayload = {
      ...unifiedPayload,
      items: [],
      counts: { registry: 0, workspace: 0, subagentRole: 0, total: 0 },
      degraded: ['registry', 'workspace', 'subagent-role'],
    }
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    expect(await screen.findByText('读到的部分里还没有智能体')).toBeTruthy()
    expect(screen.queryByText('三套体系里都还没有智能体')).toBeNull()
  })

  it('全部视图里工作台条目用 definitionId 打开真编辑器，不再跳市场资料页', async () => {
    unifiedPayload = {
      ...unifiedPayload,
      items: unifiedPayload.items.map((item) =>
        item.id === 'ws-1'
          ? { ...item, dispatchable: true, definitionName: 'shelf-bot', definitionId: 'def-ws-1' }
          : item,
      ),
    } as typeof unifiedPayload
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    expect(await screen.findByText('上架机器人')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /编辑提示词与模型/ }))

    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.url.endsWith('/definitions/def-ws-1') && (call.init?.method ?? 'GET') === 'GET',
        ),
      ).toBe(true)
    })
    expect(await screen.findByRole('dialog')).toBeTruthy()
    // 市场资料编辑页是按 agentId 拼的，这里出现就等于又跳错了页
    expect(
      screen
        .queryAllByRole('link')
        .filter((el) => (el.getAttribute('href') ?? '').includes('/agents/edit/')),
    ).toHaveLength(0)
  })

  it('三套接口挂了时说人话并给重试，不是只甩一串错误码', async () => {
    unifiedFail = true
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    expect(await screen.findByText(/三套体系这次没汇到一起/)).toBeTruthy()
    expect(screen.getByRole('button', { name: '重试' })).toBeTruthy()
  })

  /**
   * 新建入口必须落在总管主路径（这一页），而不是只藏在不 embedded 的旧控制台里。
   * 同时钉住「新建表单与编辑抽屉同一套字段」：角色、描述、工具、技能都在，不再是逗号手输。
   */
  it('在用视图里直接能新建，表单带角色、描述、工具与技能', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: /新建智能体/ }))

    expect(screen.getByPlaceholderText('例如：周报整理员')).toBeTruthy()
    expect(screen.getByText('角色（决定总管怎么用它）')).toBeTruthy()
    expect(screen.getByText('一句话说清它能干什么（选填，但很值）')).toBeTruthy()
    expect(screen.getAllByText('工具').length).toBeGreaterThan(0)
    expect(screen.getAllByText('技能').length).toBeGreaterThan(0)
  })

  it('新建提交把角色、描述与多选值一起发给注册表', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: /新建智能体/ }))

    fireEvent.change(screen.getByPlaceholderText('例如：周报整理员'), {
      target: { value: '周报整理员' },
    })
    fireEvent.change(screen.getByPlaceholderText('例如：把一周的群消息和文档整理成一份周报'), {
      target: { value: '把一周消息整理成周报' },
    })
    fireEvent.click(screen.getByRole('button', { name: '创建' }))

    await waitFor(() => {
      const post = calls.find(
        (call) =>
          call.url.endsWith('/api/agent-registry/definitions') && call.init?.method === 'POST',
      )
      expect(post).toBeTruthy()
      const body = JSON.parse(String(post?.init?.body ?? '{}')) as Record<string, unknown>
      expect(body.displayName).toBe('周报整理员')
      expect(body.role).toBe('custom')
      expect(body.description).toBe('把一周消息整理成周报')
      expect(body.tools).toEqual([])
      expect(body.skills).toEqual([])
      // 机器名由 masterAgentSlug 统一生成，不是让用户起英文名
      expect(String(body.name)).toMatch(/^agent-/)
    })
  })

  it('O71 建完即派活：成功条就地弹输入框，写完回车交给总管对话，不打开单独对话', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: /新建智能体/ }))
    fireEvent.change(screen.getByPlaceholderText('例如：周报整理员'), {
      target: { value: '周报整理员' },
    })
    fireEvent.click(screen.getByRole('button', { name: '创建' }))

    // 2026-12-16 再进一步：不再只预填「@名字 」，成功条上点「派活」就地弹输入框，
    // 填完任务回车一步交给总管派发（旧预填槽不再走）。
    const banner = (await screen.findByText(/「周报整理员」建好了，交给总管就能派第一件活/))
      .parentElement as HTMLElement
    const dispatch = within(banner).getByRole('button', { name: /派活/ })

    fireEvent.click(dispatch)
    const input = screen.getByTestId('master-dispatch-input')
    fireEvent.change(input, { target: { value: '每周五整理一份本周工作周报' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() =>
      expect(useMasterFollowupStore.getState().consume()).toBe(
        '@周报整理员 每周五整理一份本周工作周报',
      ),
    )
    expect(useAiPanelStore.getState().masterMode).toBe(true)
    expect(takePendingAiPrompt()).toBeNull()
    // 成功条收掉，不再重复引导。
    await waitFor(() => expect(screen.queryByText(/「周报整理员」建好了/)).toBeNull())
    // 单独对话抽屉不该被这条路径打开。
    expect(screen.queryByRole('dialog', { name: '派活对话抽屉' })).toBeNull()
  })

  it('复制出副本后同样交给总管派活，不用回列表里再找它', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getAllByRole('button', { name: /复制/ })[0]!)

    await waitFor(() => {
      const clone = calls.find((call) => call.url.endsWith('/definitions/d-active/clone'))
      expect(clone).toBeTruthy()
      // 展示名交给后端生成并去重，前端不再自己拼死名字。
      expect(JSON.parse(String(clone?.init?.body))).toMatchObject({
        reason: '从我的智能体列表复制',
      })
    })

    const banner = (await screen.findByText(/「内容策划助手 副本」建好了/))
      .parentElement as HTMLElement
    fireEvent.click(within(banner).getByRole('button', { name: /派活/ }))
    const input = screen.getByTestId('master-dispatch-input')
    fireEvent.change(input, { target: { value: '照着原版再做一版' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    await waitFor(() =>
      expect(useMasterFollowupStore.getState().consume()).toBe(
        '@内容策划助手 副本 照着原版再做一版',
      ),
    )
    await waitFor(() => expect(screen.queryByText(/「内容策划助手 副本」建好了/)).toBeNull())
  })

  it('全部（三套）视图里注册表项也能一键复制', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    expect(await screen.findByText('共 3 个')).toBeTruthy()

    // 注册表那组卡片此前只有对话/编辑/停用/删除，复制入口缺一条腿，这里补上并钉住
    // （2026-12-18 起复制收在「管理」菜单里）。
    const target = await screen.findByTestId('unified-row-registry-d-active')
    fireEvent.click(within(target).getByRole('button', { name: '管理' }))
    fireEvent.click(within(target).getByRole('menuitem', { name: '复制' }))

    await waitFor(() => {
      expect(calls.some((call) => call.url.endsWith('/definitions/d-active/clone'))).toBe(true)
    })
    expect(await screen.findByText(/已复制「内容策划助手」/)).toBeTruthy()
  })

  it('工作台智能体在清单里能直接接进总管调度，接上后原地变成已接状态', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    const linkButton = await screen.findByRole('button', { name: /接进总管调度/ })
    fireEvent.click(linkButton)

    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.url.endsWith('/workspace-agents/ws-1/link') && call.init?.method === 'POST',
        ),
      ).toBe(true)
    })
    expect(await screen.findByText(/已把「上架机器人」接进总管调度/)).toBeTruthy()
    // 刷新后同一条目应变成已接状态，不再给第二个「接进」按钮；
    // 角标不暴露 ws_ 机器名，机器名只留在定义详情里。
    await waitFor(() => expect(screen.getByText('已接调度')).toBeTruthy())
    expect(screen.queryByText(/shelf-bot/)).toBeNull()
    expect(screen.queryByRole('button', { name: /接进总管调度/ })).toBeNull()

    // 已接条目自己也要能直接开对话，不必回到上面注册表分组找同一个智能体。
    const workspaceRow = screen.getByTestId('unified-row-workspace-ws-1')
    await waitFor(() =>
      expect(within(workspaceRow).getByRole('button', { name: /对话/ })).toBeTruthy(),
    )
    fireEvent.click(within(workspaceRow).getByRole('button', { name: /对话/ }))
    const drawer = await screen.findByRole('dialog', { name: '派活对话抽屉' })
    expect(within(drawer).getByText('上架机器人')).toBeTruthy()
  })

  it('定义被停用后再点接进调度，提示“重新接回”而不是“早就接上了”', async () => {
    linkReactivated = true
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    fireEvent.click(await screen.findByRole('button', { name: /接进总管调度/ }))

    expect(await screen.findByText(/已把「上架机器人」重新接回总管调度/)).toBeTruthy()
    expect(screen.queryByText(/早就接进调度了/)).toBeNull()
    await waitFor(() => expect(screen.getByText('已接调度')).toBeTruthy())
  })

  it('搜索框按名字/描述过滤，清空后恢复全量', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    const input = screen.getByLabelText('搜索智能体')

    // 描述里带「复盘」的只剩数据复盘助手；名字不匹配的被滤掉。
    fireEvent.change(input, { target: { value: '复盘' } })
    await waitFor(() => expect(screen.queryByText('内容策划助手')).toBeNull())
    expect(screen.queryAllByText('数据复盘助手').length).toBeGreaterThan(0)

    // 搜不到时给一句人话，不把「没匹配」渲染成「一个都没有」。
    fireEvent.change(input, { target: { value: '不存在的关键词' } })
    expect(await screen.findByText(/没有匹配「不存在的关键词」的智能体/)).toBeTruthy()

    // 清空恢复全量。
    fireEvent.change(input, { target: { value: '' } })
    await waitFor(() => expect(screen.getByText('内容策划助手')).toBeTruthy())

    // 与「全部（三套）」共用命中口径：按角色名（这里「自定义」）也能搜到。
    fireEvent.change(input, { target: { value: '自定义' } })
    await waitFor(() => expect(screen.getByText('内容策划助手')).toBeTruthy())
    expect(screen.getByText('数据复盘助手')).toBeTruthy()

    // Escape 一键清空（与「全部（三套）」的搜索框同一手感）。
    fireEvent.change(input, { target: { value: '复盘' } })
    await waitFor(() => expect(screen.queryByText('内容策划助手')).toBeNull())
    fireEvent.keyDown(input, { key: 'Escape' })
    await waitFor(() => expect((input as HTMLInputElement).value).toBe(''))
    expect(screen.getByText('内容策划助手')).toBeTruthy()
  })

  it('直达单聊：/master?talk=<定义 id> 进页自动打开这只智能体的单聊抽屉，并摘掉地址上的 talk', async () => {
    window.history.replaceState(null, '', '/master?talk=d-talk')
    render(<MasterCreatedAgentsPanel />)

    const drawer = await screen.findByRole('dialog', { name: '派活对话抽屉' })
    expect(drawer.textContent).toContain('口播写手')
    // 地址栏上的 talk 用完即摘：刷新或关掉抽屉之后不会又弹回来。
    expect(window.location.search).not.toContain('talk=')
  })

  it('2026-12-18 对话流里的智能体名（master:talk-definition）就地叫起单聊抽屉', async () => {
    render(<MasterCreatedAgentsPanel />)
    await screen.findByRole('button', { name: /新建智能体/ })
    fireEvent(window, new CustomEvent('master:talk-definition', { detail: { id: 'd-talk' } }))
    const drawer = await screen.findByRole('dialog', { name: '派活对话抽屉' })
    expect(drawer.textContent).toContain('口播写手')
  })

  it('2026-12-18 单聊抽屉「管理」入口：看履历/编辑配置/复制一份/停用/删除，删除先关抽屉再弹确认框', async () => {
    render(<MasterCreatedAgentsPanel />)
    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent(window, new CustomEvent('master:talk-definition', { detail: { id: 'd-active' } }))
    const drawer = await screen.findByRole('dialog', { name: '派活对话抽屉' })
    expect(within(drawer).getByTestId('agent-chat-manage-brief').textContent).toBe('看履历')
    expect(within(drawer).getByTestId('agent-chat-manage-config').textContent).toBe('编辑配置')
    expect(within(drawer).getByTestId('agent-chat-manage-copy').textContent).toBe('复制一份')
    expect(within(drawer).getByTestId('agent-chat-manage-toggle').textContent).toBe('停用')
    expect(within(drawer).getByTestId('agent-chat-manage-delete').textContent).toBe('删除')
    // 复制与启停走抽屉时不换页、不关抽屉，直接调动作接口并当场回执。
    fireEvent.click(within(drawer).getByTestId('agent-chat-manage-copy'))
    await waitFor(() =>
      expect(
        calls.some(
          (call) =>
            call.url.includes('/definitions/d-active/clone') && call.init?.method === 'POST',
        ),
      ).toBe(true),
    )
    fireEvent.click(within(drawer).getByTestId('agent-chat-manage-toggle'))
    await waitFor(() => {
      const disable = calls.find(
        (call) =>
          call.url.includes('/definitions/d-active/disable') && call.init?.method === 'POST',
      )
      expect(disable).toBeTruthy()
      expect(JSON.parse(String(disable?.init?.body ?? '{}'))).toMatchObject({ ifVersion: 2 })
    })
    fireEvent.click(within(drawer).getByTestId('agent-chat-manage-delete'))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: '派活对话抽屉' })).toBeNull())
    const confirm = await screen.findByRole('dialog')
    expect(within(confirm).getByRole('button', { name: '确认删除' })).toBeTruthy()
  })

  it('首帧先说明正在读取，不把还没取数误报成“一个智能体都没有”', () => {
    const html = renderToStaticMarkup(<MasterCreatedAgentsPanel />)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-busy="true"')
    expect(html).toContain('正在读取你创建的智能体')
    expect(html).toContain('animate-pulse')
    expect(html).not.toContain('还没有你自己的智能体')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
