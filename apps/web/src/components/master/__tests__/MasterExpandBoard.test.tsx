// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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
  refresh,
}

vi.mock('@/hooks/use-master-ledger', () => ({
  useMasterLedger: () => ledgerState,
}))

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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
