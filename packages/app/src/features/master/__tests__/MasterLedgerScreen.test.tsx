// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
/**
 * 经营账本共享屏回归（2026-12-17）：
 * 三格/四格真数、员工摘要、读不到写读不到不画 0、下一步按钮把话递给总管。
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { EMPTY_MASTER_LEDGER, LEDGER_PROMPT, type MasterLedger } from '@ihui/shared/master'
import { MasterLedgerScreen } from '../MasterLedgerScreen'

const READY: MasterLedger = {
  summary: {
    windowDays: 7,
    since: '2026-12-10T00:00:00.000Z',
    total: 12,
    succeeded: 10,
    failed: 1,
    canceled: 1,
    inFlight: 0,
    successRate: 0.83,
    avgDurationMs: 1200,
    p90DurationMs: 3000,
    totalTokens: 23000,
    totalCostPoints: 12.5,
    byMode: [
      {
        mode: 'single',
        total: 12,
        succeeded: 10,
        failed: 1,
        successRate: 0.83,
        avgDurationMs: 1200,
      },
    ],
  },
  employees: [
    {
      id: 'r1',
      title: '行业研究员',
      sourceLabel: '注册表',
      status: 'active',
      runs7d: 5,
      runsTotal: 9,
      successRate: 0.8,
      costPoints7d: 8,
      lastRunStatus: 'succeeded',
      lastRunAt: null,
    },
  ],
  staff: [
    {
      id: 'r1',
      title: '行业研究员',
      source: 'registry',
      sourceLabel: '注册表',
      status: 'active',
      role: 'researcher',
    },
  ],
  roster: { registry: 1, workspace: 0, subagentRole: 0, total: 1 },
  schedule: { total: 1, enabled: 1, nextRunAt: '2026-12-18T20:00:00Z' },
  unavailable: false,
  staffAvailable: true,
  settled: true,
}

afterEach(cleanup)

const LIGHT: 'light' = 'light'

describe('MasterLedgerScreen', () => {
  it('账本真数上屏：四格、按活种、员工摘要、下一次定时，读不到不画 0', () => {
    render(<MasterLedgerScreen colorScheme={LIGHT} ledger={READY} />)
    expect(screen.getByText('12')).toBeTruthy()
    expect(screen.getByText('83%')).toBeTruthy()
    expect(screen.getByText('12.5')).toBeTruthy()
    expect(screen.getByText('2.3 万')).toBeTruthy()
    expect(screen.getByText('单任务')).toBeTruthy()
    expect(screen.getByText('派 5 次 · 成功率 80% · 消耗 8 智汇值')).toBeTruthy()
    expect(screen.getByText('下一次定时任务：2026-12-18 20:00')).toBeTruthy()
  })

  it('总账读不到：四格写「—」并给重试，不写 0', () => {
    const onRefresh = vi.fn()
    const ledger: MasterLedger = {
      ...READY,
      summary: null,
      unavailable: true,
      employees: [],
    }
    render(<MasterLedgerScreen colorScheme={LIGHT} ledger={ledger} onRefresh={onRefresh} />)
    expect(screen.getAllByText('—')).toHaveLength(4)
    expect(screen.getByText('账本暂时读不到，再试一次。')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '再试一次' }))
    expect(onRefresh).toHaveBeenCalledTimes(1)
  })

  it('还没读完写「正在翻经营账本…」', () => {
    render(<MasterLedgerScreen colorScheme={LIGHT} ledger={EMPTY_MASTER_LEDGER} />)
    expect(screen.getByText('正在翻经营账本…')).toBeTruthy()
  })

  it('下一步：递账本话术给总管、打开扩编、打开变现', () => {
    const onAskMaster = vi.fn()
    const onOpenExpand = vi.fn()
    const onOpenMonetize = vi.fn()
    render(
      <MasterLedgerScreen
        colorScheme={LIGHT}
        ledger={READY}
        onAskMaster={onAskMaster}
        onOpenExpand={onOpenExpand}
        onOpenMonetize={onOpenMonetize}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: '让总管读账本给下一步' }))
    expect(onAskMaster).toHaveBeenCalledWith(LEDGER_PROMPT)
    fireEvent.click(screen.getByRole('button', { name: '打开扩编套件' }))
    expect(onOpenExpand).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: '打开变现路径' }))
    expect(onOpenMonetize).toHaveBeenCalledTimes(1)
  })

  it('近 7 天没派过活给出去向，不把 0 画成失败结论', () => {
    const ledger: MasterLedger = {
      ...READY,
      summary: {
        ...READY.summary!,
        total: 0,
        succeeded: 0,
        failed: 0,
        canceled: 0,
        successRate: 0,
        byMode: [],
      },
      employees: [],
    }
    render(<MasterLedgerScreen colorScheme={LIGHT} ledger={ledger} />)
    expect(screen.getByText(/近 7 天还没派过活/)).toBeTruthy()
  })

  it('有近 7 天没派过活的员工时，可一键把真实空闲名单递给总管叫醒派第一单', () => {
    const onAskMaster = vi.fn()
    const ledger: MasterLedger = {
      ...READY,
      employees: [
        ...READY.employees,
        {
          id: 'r-idle',
          title: '冷板凳',
          sourceLabel: '注册表',
          status: 'active',
          runs7d: 0,
          runsTotal: 0,
          successRate: 0,
          costPoints7d: 0,
          lastRunStatus: null,
          lastRunAt: null,
        },
      ],
    }
    render(<MasterLedgerScreen colorScheme={LIGHT} ledger={ledger} onAskMaster={onAskMaster} />)
    fireEvent.click(screen.getByRole('button', { name: '叫醒空闲员工派第一单（1 人）' }))
    expect(onAskMaster).toHaveBeenCalledWith(expect.stringContaining('《冷板凳》'))
    expect(onAskMaster).toHaveBeenCalledWith(expect.stringContaining('不要替我停用、删除或改配置'))
  })

  it('全员都在产出时不出「叫醒空闲员工」按钮', () => {
    render(<MasterLedgerScreen colorScheme={LIGHT} ledger={READY} onAskMaster={vi.fn()} />)
    expect(screen.queryByRole('button', { name: /叫醒空闲员工/ })).toBeNull()
  })
})
