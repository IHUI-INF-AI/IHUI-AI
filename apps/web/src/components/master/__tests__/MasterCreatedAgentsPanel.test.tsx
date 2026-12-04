// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { mergeMessages } from '@ihui/i18n/loader'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { NextIntlClientProvider } from 'next-intl'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { MasterCreatedAgentsPanel } from '../MasterCreatedAgentsPanel'

// 单聊抽屉里的输入框依赖 App Router 上下文；这里只验证"抽屉开没开"，用同款替身。
vi.mock('@/components/chat/message-input', async () => {
  const React = await import('react')
  return {
    MessageInput: ({
      onSend,
      placeholder,
      sendLabel,
    }: {
      onSend: (content: string) => Promise<boolean> | boolean
      placeholder: string
      sendLabel: string
    }) => {
      const [value, setValue] = React.useState('')
      return React.createElement(
        'div',
        null,
        React.createElement('textarea', {
          placeholder,
          value,
          onChange: (event: React.ChangeEvent<HTMLTextAreaElement>) => setValue(event.target.value),
        }),
        React.createElement('button', {
          type: 'button',
          'aria-label': sendLabel,
          'data-testid': 'send-button',
          onClick: async () => {
            const accepted = await onSend(value)
            if (accepted) setValue('')
          },
        }),
        sendLabel,
      )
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

/** 单聊抽屉内部要国际化上下文，包层与真实页面一致。 */
function renderPanel() {
  return render(
    <NextIntlClientProvider locale="zh-CN" messages={messages}>
      <TooltipProvider>
        <MasterCreatedAgentsPanel />
      </TooltipProvider>
    </NextIntlClientProvider>,
  )
}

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
  unifiedPayload = { ...unifiedPayload, degraded: [] }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      calls.push({ url, init })
      if (url.endsWith('/api/agent-registry/unified')) {
        return ok(unifiedPayload)
      }
      if (url.includes('/definitions?mine=1')) {
        return ok({ items: definitionItems, total: definitionItems.length })
      }
      if (url.endsWith('/precheck-delete')) {
        return ok({ precheckToken: 'pc_token_1234567890' })
      }
      if (url.includes('/definitions/d-active') && init?.method === 'DELETE') {
        return ok({ approvalId: 'a-1', status: 'pending' })
      }
      if (url.endsWith('/definitions/d-active')) {
        return ok(activeDefinition)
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
})

describe('MasterCreatedAgentsPanel', () => {
  it('只列当前账号创建的全部智能体定义，不把运行混进来', async () => {
    renderPanel()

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
    renderPanel()

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.getByRole('button', { name: /停用/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /启用/ })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /删除/ }).length).toBe(2)
  })

  it('删除只需要屏中确认一次，不再要求用户输入英文标识', async () => {
    renderPanel()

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
    renderPanel()

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    expect(screen.queryByText('e2e-delete-ui-1795958520')).toBeNull()
    expect(screen.getByText('我创建的智能体').parentElement?.textContent).not.toContain('e2e')
  })

  it('回收站按 status=deleted 取数，恢复按钮调 restore 接口', async () => {
    renderPanel()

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
    renderPanel()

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
    renderPanel()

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
    // 写动作不在这里做，只如实告诉用户能去哪做
    expect(screen.getByText(/可做：对话 \/ 编辑 \/ 停用\/启用/)).toBeTruthy()
  })

  it('某一套读不到时明确说哪一套缺了，而不是假装全都在', async () => {
    unifiedPayload = { ...unifiedPayload, degraded: ['workspace'] }
    renderPanel()

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))

    expect(await screen.findByText(/工作台\s*暂时读不到/)).toBeTruthy()
  })

  it('全部（三套）里点对话，先取完整定义再打开单聊抽屉', async () => {
    renderPanel()

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    expect(await screen.findByText('共 3 个')).toBeTruthy()

    const chatButtons = await screen.findAllByRole('button', { name: '对话' })
    fireEvent.click(chatButtons[0]!)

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

  it('子智能体角色在统一清单里原地确认一次就能删', async () => {
    renderPanel()

    await waitFor(() => expect(screen.getAllByText('内容策划助手').length).toBeGreaterThan(0))
    fireEvent.click(screen.getByRole('button', { name: '全部（三套）' }))
    expect(await screen.findByText('审稿人')).toBeTruthy()

    const roleCard = screen.getByText('审稿人').closest('li')
    expect(roleCard).toBeTruthy()
    fireEvent.click(within(roleCard!).getByRole('button', { name: '删除' }))
    expect(within(roleCard!).getByText(/确认删除？/)).toBeTruthy()

    fireEvent.click(within(roleCard!).getByRole('button', { name: '确认删除' }))
    await waitFor(() => {
      expect(
        calls.some(
          (call) =>
            call.url === '/api/subagents/roles/custom/role-1' && call.init?.method === 'DELETE',
        ),
      ).toBe(true)
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
