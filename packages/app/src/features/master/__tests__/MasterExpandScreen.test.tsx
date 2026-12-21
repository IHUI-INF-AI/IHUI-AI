// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 扩编共享屏回归（2026-12-17）：
 * 在位判据、一键补岗建请求体、一句话自动拆岗位并全部录用、花名册读不到先拦住不重复建。
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AlwaysOnSchedulePayload, MasterLedger, RoleDefinitionBody } from '@ihui/shared/master'
import { MasterExpandScreen } from '../MasterExpandScreen'

vi.mock('../../../components/ErrorToast', () => ({
  ErrorToast: ({ message }: { message?: string | null }) =>
    message && message.trim() ? <div>{message}</div> : null,
}))

const LEDGER: MasterLedger = {
  summary: null,
  employees: [],
  staff: [
    {
      id: 'r1',
      title: '文案撰稿',
      source: 'registry',
      sourceLabel: '注册表',
      status: 'active',
      role: 'custom',
    },
  ],
  roster: { registry: 1, workspace: 0, subagentRole: 0, total: 1 },
  schedule: null,
  unavailable: true,
  staffAvailable: true,
  settled: true,
}

afterEach(cleanup)

const LIGHT: 'light' = 'light'

describe('MasterExpandScreen', () => {
  it('已在位的岗位不重复建，一键补齐缺的岗位，建完可递给总管派第一单', async () => {
    const bodies: RoleDefinitionBody[] = []
    const onHireRole = vi.fn(async (body: RoleDefinitionBody) => {
      bodies.push(body)
      return { ok: true }
    })
    const onRefresh = vi.fn()
    const onAskMaster = vi.fn()
    render(
      <MasterExpandScreen
        colorScheme={LIGHT}
        ledger={LEDGER}
        onHireRole={onHireRole}
        onProposeTeam={vi.fn()}
        onRefresh={onRefresh}
        onAskMaster={onAskMaster}
      />,
    )

    expect(screen.getByText('已配 1 / 5 个岗')).toBeTruthy()
    const buttons = screen.getAllByRole('button', { name: '补齐缺的 4 个岗位' })
    expect(buttons).toHaveLength(1)
    fireEvent.click(buttons[0]!)

    await waitFor(() => expect(onHireRole).toHaveBeenCalledTimes(4))
    expect(bodies.map((b) => b.displayName)).toEqual([
      '选题策划',
      '短视频脚本',
      '审稿编辑',
      '账号运营',
    ])
    expect(bodies.every((b) => b.scope === 'personal')).toBe(true)
    expect(bodies.every((b) => b.systemPrompt.includes('交老板在页面上确认'))).toBe(true)
    expect(onRefresh).toHaveBeenCalledTimes(1)

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: '让总管给刚建好的 4 个新岗位派第一单' }),
      ).toBeTruthy(),
    )
    fireEvent.click(screen.getByRole('button', { name: '让总管给刚建好的 4 个新岗位派第一单' }))
    const sent = onAskMaster.mock.calls[0]?.[0] ?? ''
    expect(sent).toContain('选题策划')
    expect(sent).toContain('账号运营')
  })

  it('一句话说目标：自动拆岗位，已在位的标已在位，只录用新岗位', async () => {
    const onHireRole = vi.fn(async (_body: RoleDefinitionBody) => ({ ok: true }))
    const onProposeTeam = vi.fn(async () => [
      { displayName: '文案撰稿', role: 'custom', goal: '写稿', systemPrompt: '写稿' },
      { displayName: '数据整理员', role: 'custom', goal: '整理数据', systemPrompt: '整理数据' },
    ])
    render(
      <MasterExpandScreen
        colorScheme={LIGHT}
        ledger={LEDGER}
        onHireRole={onHireRole}
        onProposeTeam={onProposeTeam}
      />,
    )

    const submit = screen.getByRole('button', { name: '自动拆岗位' })
    expect(submit.hasAttribute('disabled')).toBe(true)
    fireEvent.change(screen.getByLabelText('扩编目标'), {
      target: { value: '帮我把账号从 0 做到能接单' },
    })
    fireEvent.click(screen.getByRole('button', { name: '自动拆岗位' }))

    await waitFor(() => expect(screen.getByText('拆出 2 个岗位 · 缺 1 个')).toBeTruthy())
    expect(onProposeTeam).toHaveBeenCalledWith('帮我把账号从 0 做到能接单')
    expect(screen.getAllByText('已在位').length).toBeGreaterThan(0)
    expect(screen.getByText('新岗位')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: '全部录用（建 1 个岗）' }))
    await waitFor(() => expect(onHireRole).toHaveBeenCalledTimes(1))
    expect(onHireRole.mock.calls[0]?.[0]).toMatchObject({
      displayName: '数据整理员',
      scope: 'personal',
    })
  })

  it('花名册读不到：拦住手动补岗并给重试，不让盲建重复岗', () => {
    const onRefresh = vi.fn()
    render(
      <MasterExpandScreen
        colorScheme={LIGHT}
        ledger={{ ...LEDGER, staff: [], staffAvailable: false }}
        onHireRole={vi.fn()}
        onProposeTeam={vi.fn()}
        onRefresh={onRefresh}
      />,
    )
    expect(screen.getByText('在编花名册暂时读不到，先别建岗，免得重复建。')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '再试一次' }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('建岗失败把原因说在卡上，不静默吞掉', async () => {
    const onHireRole = vi.fn(async () => ({ ok: false, error: '配额不够' }))
    render(
      <MasterExpandScreen
        colorScheme={LIGHT}
        ledger={{ ...LEDGER, staff: [] }}
        onHireRole={onHireRole}
        onProposeTeam={vi.fn()}
      />,
    )
    fireEvent.click(screen.getAllByRole('button', { name: '补齐缺的 5 个岗位' })[0]!)
    await waitFor(() => expect(onHireRole).toHaveBeenCalledTimes(5))
    await waitFor(() => expect(screen.getAllByText(/配额不够/).length).toBeGreaterThan(0))
  })

  it('刚建好多个岗位可一键 7×24 常驻开工：不绑钟点、合一条 team 工作流并展示结果', async () => {
    const payloads: AlwaysOnSchedulePayload[] = []
    const onStartAlwaysOn = vi.fn(async (payload: AlwaysOnSchedulePayload) => {
      payloads.push(payload)
      return { ok: true }
    })
    render(
      <MasterExpandScreen
        colorScheme={LIGHT}
        ledger={LEDGER}
        onHireRole={vi.fn(async () => ({ ok: true }))}
        onProposeTeam={vi.fn()}
        onStartAlwaysOn={onStartAlwaysOn}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '补齐缺的 4 个岗位' }))
    const scheduleBtn = await screen.findByRole('button', {
      name: '7×24 常驻开工（4 个新岗位）',
    })
    fireEvent.click(scheduleBtn)

    await waitFor(() => expect(onStartAlwaysOn).toHaveBeenCalledTimes(1))
    const payload = payloads[0]!
    expect(payload.everyMinutes).toBe(5)
    expect(payload.startNow).toBe(true)
    expect((payload as { dailyAt?: string }).dailyAt).toBeUndefined()
    expect(payload.mode).toBe('team')
    expect(payload.agents?.map((a) => a.name)).toEqual([
      '选题策划',
      '短视频脚本',
      '审稿编辑',
      '账号运营',
    ])
    expect(payload.agents?.[0]?.goal).toContain('7×24 常驻值班')
    expect(payload.task).toContain('涨粉')
    await waitFor(() => expect(screen.getByText(/已开启 7×24 常驻运转（4 个新岗位）/)).toBeTruthy())
    const doneBtn = screen.getByRole('button', { name: '7×24 常驻运转已开启' })
    expect(doneBtn.hasAttribute('disabled')).toBe(true)
  })

  it('常驻开工失败把原因说清，不假装开好、仍可重试', async () => {
    const onStartAlwaysOn = vi.fn(async () => ({
      ok: false,
      error: '定时任务满了，先撤销几条',
    }))
    render(
      <MasterExpandScreen
        colorScheme={LIGHT}
        ledger={LEDGER}
        onHireRole={vi.fn(async () => ({ ok: true }))}
        onProposeTeam={vi.fn()}
        onStartAlwaysOn={onStartAlwaysOn}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: '补齐缺的 4 个岗位' }))
    const scheduleBtn = await screen.findByRole('button', {
      name: '7×24 常驻开工（4 个新岗位）',
    })
    fireEvent.click(scheduleBtn)

    await waitFor(() => expect(screen.getByText('定时任务满了，先撤销几条')).toBeTruthy())
    expect(screen.queryByText(/已开启 7×24 常驻运转/)).toBeNull()
    expect(
      screen.getByRole('button', { name: '7×24 常驻开工（4 个新岗位）' }).hasAttribute('disabled'),
    ).toBe(false)
  })
})
