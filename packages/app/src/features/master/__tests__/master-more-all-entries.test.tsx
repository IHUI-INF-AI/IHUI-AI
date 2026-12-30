// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'

import { MASTER_SHEET_GROUPS } from '@ihui/shared/master'
import { getTokens } from '../../../theme/tokens'
import { createMasterStyles } from '../master-styles'
import { MasterMoreSheet } from '../master-screen-more-sheet'

afterEach(cleanup)

/** 抽屉 19 项入口的展示词（每个入口给一份互不碰撞的中文词，缺一行立刻看得出是哪项）。 */
const SHEET_LABELS = {
  reports: '值班汇报',
  agents: '我的智能体',
  tasks: '我的任务',
  schedule: '定时待办',
  ledger: '经营账本',
  expand: '扩编',
  monetize: '变现路径',
  teams: '协作团队',
  approvals: '待我确认',
  health: '全员体检',
  org: '组织架构',
  memory: '记忆',
  persona: '沟通偏好',
  history: '历史对话',
  operationLog: '操作记录',
  subagents: '子智能体派单',
  orchestration: '编排监控',
  agentRuntime: '运行时',
  agentTimeline: '活动时间线',
} as const

/** 每枚入口在宿主页里必须注入的 prop 标记：漏注入 → 抽屉静默少一行（2026-12-27 小程序漏 request 实锤）。 */
const HOST_WIRING_TOKENS: Record<keyof typeof SHEET_LABELS, string> = {
  reports: 'reports={{',
  agents: 'onRefreshAgents=',
  tasks: 'onOpenTasks=',
  schedule: 'onOpenSchedule=',
  ledger: 'onOpenLedger=',
  expand: 'onOpenExpand=',
  monetize: 'onOpenMonetize=',
  teams: 'onOpenTeams=',
  approvals: 'onOpenApprovals=',
  health: 'onOpenHealth=',
  org: 'onOpenOrg=',
  memory: 'memory={{',
  persona: 'persona={{',
  history: 'onOpenSession=',
  operationLog: 'request={request}',
  subagents: 'onOpenSubagents=',
  orchestration: 'onOpenOrchestration=',
  agentRuntime: 'onOpenAgentRuntime=',
  agentTimeline: 'onOpenAgentTimeline=',
}

function renderFullSheet(overrides: Record<string, unknown> = {}) {
  const tk = getTokens('light')
  const styles = createMasterStyles(tk)
  const callbacks = Object.fromEntries(
    (Object.keys(SHEET_LABELS) as Array<keyof typeof SHEET_LABELS>).map((key) => [key, vi.fn()]),
  ) as Record<keyof typeof SHEET_LABELS, Mock<() => void>>
  render(
    <MasterMoreSheet
      open
      onClose={vi.fn()}
      styles={styles}
      tk={tk}
      agentsLabel={SHEET_LABELS.agents}
      tasksLabel={SHEET_LABELS.tasks}
      approvalsLabel={SHEET_LABELS.approvals}
      approvalsCount={0}
      historyLabel={SHEET_LABELS.history}
      scheduleLabel={SHEET_LABELS.schedule}
      scheduleTodayCount={0}
      healthLabel={SHEET_LABELS.health}
      healthCriticalCount={0}
      orgLabel={SHEET_LABELS.org}
      ledgerLabel={SHEET_LABELS.ledger}
      expandLabel={SHEET_LABELS.expand}
      monetizeLabel={SHEET_LABELS.monetize}
      teamsLabel={SHEET_LABELS.teams}
      subagentsLabel={SHEET_LABELS.subagents}
      orchestrationLabel={SHEET_LABELS.orchestration}
      agentRuntimeLabel={SHEET_LABELS.agentRuntime}
      agentTimelineLabel={SHEET_LABELS.agentTimeline}
      memoryLabel={SHEET_LABELS.memory}
      personaLabel={SHEET_LABELS.persona}
      reportsLabel={SHEET_LABELS.reports}
      reportsUnreadCount={0}
      reportsPendingCount={0}
      operationLogLabel={SHEET_LABELS.operationLog}
      groupExecLabel="执行"
      opsGroupLabel="一人公司"
      groupReviewLabel="审批与体检"
      groupAgentOpsLabel="智能体运营"
      groupObserveLabel="观察与设置"
      onOpenReports={callbacks.reports}
      onOpenAgents={callbacks.agents}
      onOpenTasks={callbacks.tasks}
      onOpenSchedule={callbacks.schedule}
      onOpenLedger={callbacks.ledger}
      onOpenExpand={callbacks.expand}
      onOpenMonetize={callbacks.monetize}
      onOpenTeams={callbacks.teams}
      onOpenApprovals={callbacks.approvals}
      onOpenHealth={callbacks.health}
      onOpenOrg={callbacks.org}
      onOpenMemory={callbacks.memory}
      onOpenPersona={callbacks.persona}
      onOpenHistory={callbacks.history}
      onOpenOperationLog={callbacks.operationLog}
      onOpenSubagents={callbacks.subagents}
      onOpenOrchestration={callbacks.orchestration}
      onOpenAgentRuntime={callbacks.agentRuntime}
      onOpenAgentTimeline={callbacks.agentTimeline}
      {...overrides}
    />,
  )
  return callbacks
}

describe('手机端「更多」抽屉全量入口（三端对账 P3）', () => {
  it('共享分组里的每个入口都有对应展示词，宿主给齐回调时 19 项一行不少', () => {
    const keys = MASTER_SHEET_GROUPS.flatMap((group) => group.keys)
    expect([...keys].sort()).toEqual([...Object.keys(SHEET_LABELS)].sort())
    expect(keys).toHaveLength(19)
    expect(keys).not.toContain('artifacts')

    renderFullSheet()
    for (const key of keys) {
      expect(screen.getByRole('button', { name: SHEET_LABELS[key as keyof typeof SHEET_LABELS] })).toBeTruthy()
    }
  })

  it('点击「操作记录」先关抽屉再打开审计面板', () => {
    const onClose = vi.fn()
    const onOpenOperationLog = vi.fn()
    renderFullSheet({ onClose, onOpenOperationLog })
    fireEvent.click(screen.getByRole('button', { name: SHEET_LABELS.operationLog }))
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onOpenOperationLog).toHaveBeenCalledTimes(1)
  })

  it('没注入 request / 回调时操作记录整行不出现，不留空按钮', () => {
    renderFullSheet({ onOpenOperationLog: undefined })
    expect(screen.queryByRole('button', { name: SHEET_LABELS.operationLog })).toBeNull()
  })

  it('RN 与小程序宿主都把 19 项入口的 prop 注入共享总管屏（防止再漏一行）', () => {
    const repoRoot = join(__dirname, '..', '..', '..', '..', '..', '..')
    const hosts = [
      join(repoRoot, 'apps', 'mobile-rn', 'src', 'screens', 'MasterScreen.tsx'),
      join(repoRoot, 'apps', 'miniapp-taro', 'src', 'pages', 'master', 'index.tsx'),
    ]
    for (const host of hosts) {
      const source = readFileSync(host, 'utf8')
      for (const key of Object.keys(SHEET_LABELS) as Array<keyof typeof SHEET_LABELS>) {
        expect(source, `${host} 缺 ${key} 入口注入`).toContain(HOST_WIRING_TOKENS[key])
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
