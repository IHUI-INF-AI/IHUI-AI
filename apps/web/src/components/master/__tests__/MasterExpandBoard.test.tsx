// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('next-intl', async () => {
  const { default: zh } = await import('@ihui/i18n/messages/web/zh-CN.json')
  const { default: sharedZh } = await import('@ihui/i18n/messages/shared/zh-CN.json')
  const lookup = (ns: string, key: string) => {
    const full = ns ? `${ns}.${key}` : key
    for (const dict of [zh, sharedZh]) {
      let node: unknown = dict
      for (const part of full.split('.')) {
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
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

import { MasterExpandBoard } from '../MasterExpandBoard'
import { MASTER_EXPAND_KITS } from '../master-expand-kits'

/** 花名册数据源整体替身：这一屏只负责「怎么判在位、怎么建缺岗」，用例里不发真请求。 */
const refresh = vi.fn()
const ledgerState = {
  summary: null,
  employees: [],
  staff: [] as Array<{
    id: string
    title: string
    source: string
    sourceLabel: string
    status: string
    role: string
  }>,
  roster: { registry: 2, workspace: 1, subagentRole: 1, total: 4 } as Record<string, number> | null,
  schedule: null,
  unavailable: false,
  settled: true,
  guest: false,
  refresh,
}

vi.mock('@/hooks/use-master-ledger', () => ({
  useMasterLedger: () => ledgerState,
}))
vi.mock('@/lib/login-dialog-trigger', () => ({ openLoginDialogOnce: vi.fn() }))

import { openLoginDialogOnce } from '@/lib/login-dialog-trigger'

const masterApi = vi.fn()
vi.mock('../master-api', () => ({
  masterApi: (...args: unknown[]) => masterApi(...args),
}))

const enqueue = vi.fn()
const openMaster = vi.fn()
vi.mock('@/stores/ai-panel', () => ({
  useAiPanelStore: { getState: () => ({ openMaster }) },
}))
vi.mock('@/stores/master-followup', () => ({
  useMasterFollowupStore: { getState: () => ({ enqueue }) },
}))
vi.mock('@/components/common/Toaster', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

function staffOf(title: string) {
  return {
    id: `id-${title}`,
    title,
    source: 'registry',
    sourceLabel: '注册表',
    status: 'active',
    role: 'custom',
  }
}

const CONTENT_KIT = MASTER_EXPAND_KITS.find((k) => k.id === 'content-studio')!

beforeEach(() => {
  ledgerState.staff = []
  ledgerState.roster = { registry: 2, workspace: 1, subagentRole: 1, total: 4 }
  ledgerState.settled = true
  ledgerState.guest = false
  vi.mocked(openLoginDialogOnce).mockClear()
  refresh.mockClear()
  masterApi.mockReset()
  enqueue.mockClear()
  openMaster.mockClear()
})

afterEach(() => cleanup())

describe('MasterExpandBoard', () => {
  it('列出全部班组与岗位：在编的标「在位」、缺的标「缺岗」，并给在编人数', () => {
    ledgerState.staff = [staffOf('选题策划')]

    const { container } = render(<MasterExpandBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('扩编')
    expect(text).toContain(`${MASTER_EXPAND_KITS.length} 套现成班组`)
    expect(text).toContain('在编：4 条（注册表 2 · 工作台 1 · 自定义角色 1）')
    for (const kit of MASTER_EXPAND_KITS) expect(text).toContain(kit.name)
    expect(text).toContain('选题策划')
    expect(text).toContain('在位')
    expect(text).toContain('缺岗')
    // 内容班组已在位 1 个岗，按钮写清还缺 4 个
    expect(screen.getByRole('button', { name: '补齐「内容创作工作室」缺的 4 个岗位' })).toBeTruthy()
  })

  it('整套岗位都在位时写「这套已齐」且按钮不可点', () => {
    ledgerState.staff = CONTENT_KIT.roles.map((r) => staffOf(r.displayName))

    render(<MasterExpandBoard onClose={() => {}} />)
    const btn = screen.getByRole('button', {
      name: '「内容创作工作室」岗位已齐',
    }) as HTMLButtonElement

    expect(btn.disabled).toBe(true)
    expect(btn.textContent).toContain('这套已齐')
  })

  it('补岗只建缺的岗位：走注册表定义接口、带岗位提示词与安全边界，建成后给派第一单入口', async () => {
    ledgerState.staff = CONTENT_KIT.roles.slice(0, 4).map((r) => staffOf(r.displayName))
    masterApi.mockResolvedValue({ id: 'def-new', name: 'agent-x' })
    const onClose = vi.fn()

    render(<MasterExpandBoard onClose={onClose} />)
    fireEvent.click(screen.getByRole('button', { name: '补齐「内容创作工作室」缺的 1 个岗位' }))

    await waitFor(() => expect(masterApi).toHaveBeenCalledTimes(1))
    const [path, init] = masterApi.mock.calls[0] as [string, { method: string; body: string }]
    expect(path).toBe('/api/agent-registry/definitions')
    expect(init.method).toBe('POST')
    const body = JSON.parse(init.body) as Record<string, unknown>
    expect(body.scope).toBe('personal')
    expect(body.displayName).toBe('账号运营')
    expect(body.role).toBe('custom')
    expect(String(body.systemPrompt)).toContain('对外发送')
    expect(typeof body.name).toBe('string')

    await waitFor(() => {
      expect(screen.getByText(/已建 1 个岗位：账号运营。/)).toBeTruthy()
    })
    expect(refresh).toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: '让总管给刚扩编的新岗位派第一单活' }))
    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue.mock.calls[0]?.[0]).toContain('账号运营')
    expect(enqueue.mock.calls[0]?.[0]).toContain('第一单')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('有岗位没建成时逐岗写原因，不假装建成、也不给派第一单入口', async () => {
    ledgerState.staff = CONTENT_KIT.roles.slice(0, 4).map((r) => staffOf(r.displayName))
    masterApi.mockRejectedValue(new Error('INTERNAL_ERROR: 服务端出了点问题'))

    render(<MasterExpandBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '补齐「内容创作工作室」缺的 1 个岗位' }))

    await waitFor(() => {
      expect(screen.getByText(/没建成 1 个：账号运营/)).toBeTruthy()
    })
    expect(screen.queryByRole('button', { name: /派第一单/ })).toBeNull()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('花名册读不到时不凭空的「已齐」建岗：写明读不到、补岗按钮全部不可点', () => {
    ledgerState.roster = null

    const { container } = render(<MasterExpandBoard onClose={() => {}} />)
    const text = container.textContent ?? ''

    expect(text).toContain('花名册暂时读不到')
    expect(text).toContain('在编花名册暂时读不到')
    const btn = screen.getByRole('button', {
      name: '补齐「内容创作工作室」缺的 5 个岗位',
    }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)
  })

  it('底部「不套模板」把按目标扩编的话递给总管', () => {
    const onClose = vi.fn()
    render(<MasterExpandBoard onClose={onClose} />)

    fireEvent.click(
      screen.getByRole('button', { name: '让总管按我的目标定制班子（不用现成套件）' }),
    )

    expect(openMaster).toHaveBeenCalledTimes(1)
    expect(enqueue.mock.calls[0]?.[0]).toContain('扩编数字员工团队')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('按目标拆岗位：先摆候选给人过目，点头才把缺的岗建成带安全边界的定义', async () => {
    ledgerState.staff = [staffOf('选品调研')]
    masterApi.mockImplementation(async (path: string) => {
      if (path === '/api/subagents/auto-plan') {
        return {
          agents: [
            {
              displayName: '选品调研',
              role: 'researcher',
              goal: '按预算找能卖的商品',
              systemPrompt: '你是选品调研，负责找货。',
            },
            {
              displayName: '直播口播',
              role: '主播',
              goal: '写能直接念的口播稿',
              systemPrompt: '你是直播口播，负责写口播稿。',
            },
          ],
        }
      }
      return { id: 'def-team-1', name: 'agent-team' }
    })

    render(<MasterExpandBoard onClose={() => {}} />)
    const input = screen.getByLabelText('说说你要做成的事')
    fireEvent.change(input, { target: { value: '把一个小众茶叶品牌的短视频账号做起来' } })

    const proposeBtn = screen.getByRole('button', { name: '按目标自动拆岗位' }) as HTMLButtonElement
    expect(proposeBtn.disabled).toBe(false)
    fireEvent.click(proposeBtn)

    await waitFor(() => expect(screen.getByText(/新岗位/)).toBeTruthy())
    expect(masterApi).toHaveBeenCalledTimes(1)
    const [proposePath, proposeInit] = masterApi.mock.calls[0] as [
      string,
      { method: string; body: string },
    ]
    expect(proposePath).toBe('/api/subagents/auto-plan')
    expect(proposeInit.method).toBe('POST')
    const proposeBody = JSON.parse(proposeInit.body) as Record<string, unknown>
    expect(proposeBody.purpose).toBe('team')
    expect(proposeBody.task).toContain('茶叶品牌')
    expect(proposeBody.constraints).toEqual({ maxAgents: 6 })

    // 上一个用例/在编里已有的「选品调研」标在位，不重复建；只建缺的那个
    const hireBtn = screen.getByRole('button', { name: '全部录用拆出的 1 个岗位' })
    fireEvent.click(hireBtn)

    await waitFor(() => expect(masterApi).toHaveBeenCalledTimes(2))
    const [createPath, createInit] = masterApi.mock.calls[1] as [
      string,
      { method: string; body: string },
    ]
    expect(createPath).toBe('/api/agent-registry/definitions')
    const createBody = JSON.parse(createInit.body) as Record<string, unknown>
    expect(createBody.scope).toBe('personal')
    expect(createBody.displayName).toBe('直播口播')
    // 模型写了注册表不认的「主播」角色 → 落到 custom，不拿非法 role 撞接口
    expect(createBody.role).toBe('custom')
    expect(createBody.description).toBe('写能直接念的口播稿')
    expect(String(createBody.systemPrompt)).toContain('对外发送')
    expect(String(createBody.systemPrompt)).toContain('直播口播')

    await waitFor(() => {
      expect(screen.getByText(/已建 1 个岗位：直播口播。/)).toBeTruthy()
    })
    expect(refresh).toHaveBeenCalled()
    // 建过的不再重复招：按钮收成「这些岗位都已在位」并不可点
    const doneBtn = screen.getByRole('button', { name: '拆出的岗位都已在位' }) as HTMLButtonElement
    expect(doneBtn.disabled).toBe(true)
    // 同一批新岗位也能直接让总管派第一单
    fireEvent.click(screen.getByRole('button', { name: '让总管给刚扩编的新岗位派第一单活' }))
    expect(enqueue.mock.calls[0]?.[0]).toContain('直播口播')
  })

  it('模型没拆出可用岗位时明说没拆出，不建空岗也不砸错误框', async () => {
    masterApi.mockResolvedValue({ agents: [] })

    render(<MasterExpandBoard onClose={() => {}} />)
    fireEvent.change(screen.getByLabelText('说说你要做成的事'), {
      target: { value: '开一家只卖手作咖啡的网店' },
    })
    fireEvent.click(screen.getByRole('button', { name: '按目标自动拆岗位' }))

    await waitFor(() => {
      expect(screen.getByText(/这次没拆出可用岗位/)).toBeTruthy()
    })
    expect(masterApi).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('button', { name: /全部录用/ })).toBeNull()
    expect(refresh).not.toHaveBeenCalled()
  })

  it('目标没写时「自动拆岗位」不可点', () => {
    render(<MasterExpandBoard onClose={() => {}} />)
    const btn = screen.getByRole('button', { name: '按目标自动拆岗位' }) as HTMLButtonElement
    expect(btn.disabled).toBe(true)

    fireEvent.change(screen.getByLabelText('说说你要做成的事'), {
      target: { value: '做一门线上课程' },
    })
    expect(btn.disabled).toBe(false)
  })

  it('刚建好多个岗位可一键 7×24 常驻开工：不绑钟点、合一条 team 多轮协作、立刻先跑第一轮', async () => {
    ledgerState.staff = CONTENT_KIT.roles.slice(0, 3).map((r) => staffOf(r.displayName))
    masterApi.mockImplementation(async (path: string) => {
      if (path === '/api/master/schedule') return { taskId: 'sch-1' }
      return { id: 'def-new', name: 'agent-x' }
    })

    render(<MasterExpandBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '补齐「内容创作工作室」缺的 2 个岗位' }))

    const scheduleBtn = (await screen.findByRole('button', {
      name: '让「内容创作工作室」刚建好的 2 个岗位 7×24 常驻开工',
    })) as HTMLButtonElement
    expect(scheduleBtn.disabled).toBe(false)
    fireEvent.click(scheduleBtn)

    await waitFor(() => expect(masterApi).toHaveBeenCalledTimes(3))
    const [path, init] = masterApi.mock.calls[2] as [string, { method: string; body: string }]
    expect(path).toBe('/api/master/schedule')
    expect(init.method).toBe('POST')
    const body = JSON.parse(init.body) as {
      dailyAt?: string
      everyMinutes: number
      startNow: boolean
      mode: string
      maxRounds?: number
      task: string
      text: string
      agents: Array<{ name: string; goal: string }>
    }
    expect(body.everyMinutes).toBe(5)
    expect(body.startNow).toBe(true)
    expect(body.dailyAt).toBeUndefined()
    expect(body.mode).toBe('team')
    expect(body.maxRounds).toBe(2)
    expect(body.agents.map((a) => a.name)).toEqual(['审稿编辑', '账号运营'])
    expect(body.agents[0]?.goal).toContain('挑事实错误')
    expect(body.agents[0]?.goal).toContain('7×24 常驻值班')
    expect(body.task).toContain(CONTENT_KIT.tagline)
    expect(body.text).toContain('7×24')
    expect(body.text).not.toContain('09:00')

    await waitFor(() => {
      expect(screen.getByText(/已开启 7×24 常驻运转（2 个新岗位）/)).toBeTruthy()
    })
    const doneBtn = screen.getByRole('button', {
      name: '让「内容创作工作室」刚建好的 2 个岗位 7×24 常驻开工',
    }) as HTMLButtonElement
    expect(doneBtn.disabled).toBe(true)
    expect(doneBtn.textContent).toContain('7×24 常驻运转已开启')
  })

  it('常驻开工失败把上游原因说在卡上，不假装开好、仍可重试', async () => {
    ledgerState.staff = CONTENT_KIT.roles.slice(0, 4).map((r) => staffOf(r.displayName))
    masterApi.mockImplementation(async (path: string) => {
      if (path === '/api/master/schedule') {
        throw new Error('SCHEDULE_QUOTA_REACHED: 每人最多 20 条，先撤销几条旧的再建')
      }
      return { id: 'def-new', name: 'agent-x' }
    })

    render(<MasterExpandBoard onClose={() => {}} />)
    fireEvent.click(screen.getByRole('button', { name: '补齐「内容创作工作室」缺的 1 个岗位' }))
    const scheduleBtn = await screen.findByRole('button', {
      name: '让「内容创作工作室」刚建好的 1 个岗位 7×24 常驻开工',
    })
    fireEvent.click(scheduleBtn)

    await waitFor(() => {
      expect(screen.getByText(/每人最多 20 条/)).toBeTruthy()
    })
    expect(screen.queryByText(/已开启 7×24 常驻运转/)).toBeNull()
    const retryBtn = screen.getByRole('button', {
      name: '让「内容创作工作室」刚建好的 1 个岗位 7×24 常驻开工',
    }) as HTMLButtonElement
    expect(retryBtn.disabled).toBe(false)

    // 只建了 1 个岗位：走单人常驻派活（dispatchTo + task），不再包 parallel
    await waitFor(() => expect(masterApi).toHaveBeenCalledTimes(2))
    const [, scheduleInit] = masterApi.mock.calls[1] as [string, { body: string }]
    const body = JSON.parse(scheduleInit.body) as Record<string, unknown>
    expect(body.dispatchTo).toBe('账号运营')
    expect(body.everyMinutes).toBe(5)
    expect(body.startNow).toBe(true)
    expect(body.mode).toBeUndefined()
    expect(body.agents).toBeUndefined()
  })

  it('游客不报花名册读不到，改为引导登录查看扩编', () => {
    ledgerState.guest = true
    ledgerState.roster = null
    const { container } = render(<MasterExpandBoard onClose={() => {}} />)

    expect(container.textContent).toContain('登录后查看扩编')
    expect(container.textContent).not.toContain('花名册读不到')
    expect(screen.queryByRole('button', { name: '重新读在编花名册' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '登录查看扩编' }))
    expect(vi.mocked(openLoginDialogOnce)).toHaveBeenCalledWith('/master')
  })

  it('底部动作条给左下角 AI 悬浮球让出左侧空间，避免第一行文案被盖住', () => {
    render(<MasterExpandBoard onClose={() => {}} />)
    const footer = screen.getByRole('button', { name: '让总管按我的目标定制班子（不用现成套件）' })
      .parentElement
    expect(footer?.className).toContain('pl-16')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
