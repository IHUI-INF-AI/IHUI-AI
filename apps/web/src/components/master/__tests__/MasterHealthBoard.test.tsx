// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { MasterHealthBoard } from '../MasterHealthBoard'

/** 体检数据源整体替身：这一屏只负责「怎么展示结论」，不该在用例里真发请求。 */
const healthState = {
  rows: [] as Array<Record<string, unknown>>,
  counts: { agents: 0, healthy: 0, watch: 0, critical: 0, idle: 0 },
  windowDays: 7,
  unavailable: false,
  settled: true,
}

vi.mock('@/hooks/use-master-health', () => ({
  useMasterHealth: () => healthState,
  refreshMasterHealth: vi.fn(),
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

function row(over: Record<string, unknown>) {
  return {
    definitionId: 'def-1',
    displayName: '测试智能体',
    name: 'tester',
    scope: 'registry',
    definitionStatus: 'active',
    total: 10,
    succeeded: 4,
    failed: 6,
    inFlight: 0,
    successRate: 0.4,
    avgDurationMs: 120_000,
    lastRunAt: new Date().toISOString(),
    lastFailedAt: new Date().toISOString(),
    lastErrorCode: null,
    lastErrorMessage: null,
    verdict: 'healthy',
    reason: '一切正常',
    ...over,
  }
}

beforeEach(() => {
  healthState.rows = []
  healthState.counts = { agents: 0, healthy: 0, watch: 0, critical: 0, idle: 0 }
  healthState.unavailable = false
  healthState.settled = true
  enqueue.mockClear()
  openMaster.mockClear()
})

describe('MasterHealthBoard', () => {
  it('需处置那一行的失败原文走统一清洗：不留英文布尔、不留内部编号', () => {
    healthState.rows = [
      row({
        verdict: 'critical',
        reason: '最近 10 次里失败 6 次',
        lastErrorMessage: '子智能体没有产出结果：True 0f3c2a9e-1111-2222-3333-444455556666',
      }),
    ]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 1, idle: 0 }

    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    const text = container.textContent ?? ''
    expect(text).toContain('上游只回了失败标记')
    expect(text).not.toContain('True')
    expect(text).not.toContain('0f3c2a9e')
  })

  it('「未参战」不挂红条，也不许被算成正常', () => {
    healthState.rows = [
      row({ verdict: 'idle', reason: '这个窗口里没有派过活', lastErrorMessage: '老的脏报错' }),
    ]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 0, idle: 1 }

    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    expect(container.textContent).toContain('不代表它坏了')
    expect(container.textContent).not.toContain('老的脏报错')
  })

  it('读不到数据时说读不到，不把 0 画成结论', () => {
    healthState.unavailable = true
    const { container } = render(<MasterHealthBoard onClose={() => {}} />)
    expect(container.textContent).toContain('不是「一切正常」')
    // 四档数字位必须是「—」而不是 0。
    expect(container.textContent).not.toMatch(/\b0\b/)
  })

  it('点一行就把这只递进总管面板，且带上它的结论', async () => {
    healthState.rows = [row({ displayName: '调试助手', verdict: 'critical', reason: '最近 10 次里失败 6 次' })]
    healthState.counts = { agents: 1, healthy: 0, watch: 0, critical: 1, idle: 0 }

    const onClose = vi.fn()
    render(<MasterHealthBoard onClose={onClose} />)
    await userEvent.click(screen.getByRole('button', { name: /让总管诊断「调试助手」/ }))

    expect(openMaster).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
    const sent = String(enqueue.mock.calls[0]?.[0] ?? '')
    expect(sent).toContain('调试助手')
    expect(sent).toContain('最近 10 次里失败 6 次')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
