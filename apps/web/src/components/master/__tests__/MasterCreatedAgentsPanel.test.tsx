// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasterCreatedAgentsPanel } from '../MasterCreatedAgentsPanel'
import { MASTER_CHAT_PANE_ID } from '../master-utils'
import { getChatStoreForPane, resetChatPaneStores } from '@/stores/chat-panes'

interface FetchCall {
  url: string
  init?: RequestInit
}

function ok(data: unknown) {
  return {
    ok: true,
    json: async () => ({ code: 0, message: 'ok', data }),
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

beforeEach(() => {
  calls = []
  definitionItems = [activeDefinition, disabledDefinition]
  unifiedFail = false
  unifiedPayload = { ...unifiedPayload, degraded: [] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.endsWith('/api/agent-registry/unified')) {
        if (unifiedFail) {
          return {
            ok: false,
            json: async () => ({ code: 500, message: '服务开小差' }),
          }
        }
        return ok(unifiedPayload)
      }
      if (url.includes('/definitions?mine=1')) {
        return ok({ items: definitionItems, total: definitionItems.length })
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
      if (url.endsWith('/precheck-delete')) {
        return ok({ precheckToken: 'pc_token_1234567890' })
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
      return ok({ items: [] })
    }),
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  resetChatPaneStores()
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

    const definitionsCall = calls.find((call) => call.url.includes('/definitions?mine=1'))
    expect(definitionsCall?.url).toContain('mine=1')
    expect(calls.some((call) => call.url.includes('/runs'))).toBe(false)
  })

  it('每个自建智能体都能停用、启用和删除', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.getByRole('button', { name: /停用/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /启用/ })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /删除/ }).length).toBe(2)
  })

  it('按名字搜智能体，搜不到给匹配空态', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.change(screen.getByLabelText('搜索智能体'), { target: { value: '数据复盘' } })

    expect(screen.getByText('数据复盘助手')).toBeTruthy()
    expect(screen.queryByText('内容策划助手')).toBeNull()

    fireEvent.change(screen.getByLabelText('搜索智能体'), { target: { value: '不存在的角色' } })
    expect(screen.getByText('没有匹配的智能体')).toBeTruthy()
  })

  it('卡片上的派活只预填草稿、不自动发送，并收起宿主抽屉', async () => {
    const onDispatched = vi.fn()
    render(<MasterCreatedAgentsPanel onDispatched={onDispatched} />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByTestId('agent-card-dispatch-d-active'))

    expect(onDispatched).toHaveBeenCalledTimes(1)
    const state = getChatStoreForPane(MASTER_CHAT_PANE_ID).getState()
    expect(state.draftInput).toContain('内容策划助手')
    expect(state.draftAutoSend).toBe(false)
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

    fireEvent.click(restoreButtons[0]!)
    await waitFor(() => {
      expect(calls.some((call) => call.url.includes('/restore'))).toBe(true)
    })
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

  it('全部（三套）视图一次列全注册表、工作台和子智能体角色', async () => {
    render(<MasterCreatedAgentsPanel />)

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    await waitFor(() => {
      expect(calls.some((call) => call.url.endsWith('/api/agent-registry/unified'))).toBe(true)
    })
    expect(await screen.findByText('共 3 个')).toBeTruthy()
    expect(screen.getAllByText('注册表').length).toBeGreaterThan(0)
    expect(screen.getAllByText('工作台').length).toBeGreaterThan(0)
    expect(screen.getAllByText('子智能体角色').length).toBeGreaterThan(0)
    expect(screen.getByText('上架机器人')).toBeTruthy()
    expect(screen.getByText('审稿人')).toBeTruthy()
    // 注册表那套直接在这里就能操作；工作台仍只写清能去哪做，子智能体角色可以就地删除。
    expect(screen.getAllByRole('button', { name: /对话/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('button', { name: /编辑/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: /去工作台/ }).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('link', { name: /去子智能体/ }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /删除角色/ })).toBeTruthy()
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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
