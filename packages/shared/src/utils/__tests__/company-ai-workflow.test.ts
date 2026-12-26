// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
  companyFinanceStepHref,
  companyFlowNextAction,
  companyFlowPriority,
  financeDueStatus,
  financeWorkflowTargetTab,
  financeWorkflowView,
  hrOverviewView,
  pickPrimaryFinanceClient,
  workflowTodoSummaryView,
} from '../company-ai-workflow'

describe('company-ai-workflow 共享整理层', () => {
  it('选出第一个未归档客户，兼容裸数组与 rows 形状', () => {
    expect(
      pickPrimaryFinanceClient({
        rows: [
          { id: 'a', status: 'archived' },
          { id: 'b', name: '爱智汇' },
        ],
      }),
    ).toEqual({ id: 'b', name: '爱智汇', status: undefined })
    expect(pickPrimaryFinanceClient([{ id: 'c' }])).toEqual({
      id: 'c',
      name: 'c',
      status: undefined,
    })
    expect(pickPrimaryFinanceClient({ list: [] })).toBeNull()
    expect(pickPrimaryFinanceClient(null)).toBeNull()
  })

  it('提取财务 AI 流程的账期、截止日、当前步骤进度、下一步动作与关键指标', () => {
    expect(
      financeWorkflowView({
        clientId: 'client-1',
        selectedLedgerId: 'ledger-9',
        period: '2026-10',
        headline: ' 导入本期银行流水 ',
        nextStepKey: ' bank ',
        steps: [
          { key: 'profile', title: '核对税种', status: 'done', targetTab: 'taxprofile' },
          {
            key: 'bank',
            title: '导入本期银行流水',
            status: 'active',
            actionLabel: ' 去导入流水 ',
            targetTab: 'docs',
          },
        ],
        metrics: {
          currentDueDate: '2027-01-15',
          activeTaxCount: 2,
          overdueTaskCount: 1,
        },
      }),
    ).toEqual({
      clientId: 'client-1',
      selectedLedgerId: 'ledger-9',
      period: '2026-10',
      dueDate: '2027-01-15',
      nextStepKey: 'bank',
      nextStepTitle: '导入本期银行流水',
      nextStepActionLabel: '去导入流水',
      nextStepTargetTab: 'docs',
      headline: '导入本期银行流水',
      currentStepNumber: 2,
      doneSteps: 1,
      totalSteps: 2,
      activeTaxCount: 2,
      overdueTaskCount: 1,
    })
    expect(financeWorkflowView({ steps: [] })).toEqual({
      clientId: null,
      selectedLedgerId: null,
      period: null,
      dueDate: null,
      nextStepKey: null,
      nextStepTitle: null,
      nextStepActionLabel: null,
      nextStepTargetTab: null,
      headline: null,
      currentStepNumber: null,
      doneSteps: 0,
      totalSteps: 0,
      activeTaxCount: 0,
      overdueTaskCount: 0,
    })
    expect(
      financeWorkflowView({
        nextStepKey: 'bank',
        steps: [{ key: 'bank', title: '导入流水', status: 'active', targetTab: 'evil-tab' }],
      }).nextStepTargetTab,
    ).toBeNull()
    expect(financeWorkflowTargetTab('docs')).toBe('docs')
    expect(financeWorkflowTargetTab('evil-tab')).toBeNull()
    expect(financeWorkflowTargetTab(null)).toBeNull()
  })

  it('提取人事总览四类待办数量，异常值归零', () => {
    expect(
      hrOverviewView({
        contracts: { expired: 1, expiring: 2 },
        probationDue: { count: 3 },
        recruitment: { openings: { openGap: 4 } },
      }),
    ).toEqual({ expiredContracts: 1, expiringContracts: 2, probationDue: 3, hiringGap: 4 })
    expect(hrOverviewView({ contracts: { expired: -1, expiring: 'x' } })).toEqual({
      expiredContracts: 0,
      expiringContracts: 0,
      probationDue: 0,
      hiringGap: 0,
    })
  })

  it('提取流程待办摘要并兼容异常值', () => {
    expect(workflowTodoSummaryView({ open: 5, blocker: 2, warn: 1, info: 2 })).toEqual({
      open: 5,
      blocker: 2,
      warn: 1,
      info: 2,
    })
    expect(workflowTodoSummaryView({ open: 'x', blocker: -1 })).toEqual({
      open: 0,
      blocker: 0,
      warn: 0,
      info: 0,
    })
    expect(workflowTodoSummaryView(null)).toEqual({ open: 0, blocker: 0, warn: 0, info: 0 })
  })

  it('按统一优先级选出今天先办，阻断待办优先且非管理员忽略人事与待办', () => {
    const finance = {
      clientId: 'client-1',
      selectedLedgerId: 'ledger-9',
      period: '2026-10',
      dueDate: '2027-01-15',
      nextStepKey: 'bank',
      nextStepTitle: '导入本期银行流水',
      nextStepActionLabel: '去导入流水',
      nextStepTargetTab: 'docs' as const,
      headline: null,
      currentStepNumber: 3,
      doneSteps: 2,
      totalSteps: 9,
      activeTaxCount: 2,
      overdueTaskCount: 0,
    }
    const emptyHr = {
      expiredContracts: 0,
      expiringContracts: 0,
      probationDue: 0,
      hiringGap: 0,
    }
    expect(
      companyFlowPriority({
        finance,
        hr: { ...emptyHr, expiredContracts: 2 },
        todos: { open: 3, blocker: 1, warn: 1, info: 0 },
        isAdmin: true,
        hasFinanceClient: true,
      }),
    ).toEqual({ kind: 'todo-blocker', count: 1 })
    expect(
      companyFlowPriority({
        finance: { ...finance, overdueTaskCount: 2 },
        hr: { ...emptyHr, expiredContracts: 2 },
        todos: { open: 3, blocker: 0, warn: 1, info: 0 },
        isAdmin: true,
        hasFinanceClient: true,
      }),
    ).toEqual({ kind: 'finance-overdue', count: 2 })
    expect(
      companyFlowPriority({
        finance,
        hr: { ...emptyHr, expiringContracts: 1, hiringGap: 2 },
        todos: { open: 0, blocker: 0, warn: 0, info: 0 },
        isAdmin: true,
        hasFinanceClient: true,
      }),
    ).toEqual({ kind: 'hr-alerts', count: 3 })
    expect(
      companyFlowPriority({
        finance,
        hr: emptyHr,
        todos: { open: 0, blocker: 0, warn: 0, info: 0 },
        isAdmin: true,
        hasFinanceClient: true,
      }),
    ).toEqual({ kind: 'finance-next', step: '导入本期银行流水' })
    expect(
      companyFlowPriority({
        finance: null,
        hr: emptyHr,
        todos: { open: 2, blocker: 0, warn: 1, info: 1 },
        isAdmin: true,
        hasFinanceClient: true,
      }),
    ).toEqual({ kind: 'todo-open', count: 2 })
    expect(
      companyFlowPriority({
        finance: null,
        hr: { ...emptyHr, expiredContracts: 1 },
        todos: { open: 2, blocker: 2, warn: 0, info: 0 },
        isAdmin: false,
        hasFinanceClient: true,
      }),
    ).toEqual({ kind: 'none' })
  })

  it('新用户还没有财务客户时优先引导建档，不误报没有紧急事项', () => {
    const emptyHr = {
      expiredContracts: 0,
      expiringContracts: 0,
      probationDue: 0,
      hiringGap: 0,
    }
    expect(
      companyFlowPriority({
        finance: null,
        hr: emptyHr,
        todos: { open: 2, blocker: 0, warn: 0, info: 0 },
        isAdmin: true,
        hasFinanceClient: false,
      }),
    ).toEqual({ kind: 'finance-setup' })
    expect(
      companyFlowPriority({
        finance: null,
        hr: emptyHr,
        todos: null,
        isAdmin: false,
        hasFinanceClient: false,
      }),
    ).toEqual({ kind: 'finance-setup' })
    expect(
      companyFlowPriority({
        finance: null,
        hr: { ...emptyHr, expiredContracts: 1 },
        todos: { open: 0, blocker: 0, warn: 0, info: 0 },
        isAdmin: true,
        hasFinanceClient: false,
      }),
    ).toEqual({ kind: 'hr-alerts', count: 1 })
  })

  it('财务截止倒计时按日历日计算，逾期、当天与无效日期都有确定结果', () => {
    const now = new Date(2026, 11, 26, 23, 30)
    expect(financeDueStatus('2027-01-15', now)).toEqual({ days: 20, overdue: false })
    expect(financeDueStatus('2026-12-26', now)).toEqual({ days: 0, overdue: false })
    expect(financeDueStatus('2026-12-25', now)).toEqual({ days: -1, overdue: true })
    expect(financeDueStatus('2027/01/15', now)).toBeNull()
    expect(financeDueStatus(null, now)).toBeNull()
  })

  it('财务下一步会生成带筛选条件的财务页签链接', () => {
    const finance = financeWorkflowView({
      clientId: 'c1',
      selectedLedgerId: 'l1',
      period: '2026-10',
      nextStepKey: 'bank',
      steps: [{ key: 'bank', title: '导入本期银行流水', status: 'active', targetTab: 'docs' }],
    })
    expect(companyFinanceStepHref(finance)).toBe(
      '/finance-accounting?tab=docs&client=c1&ledger=l1&period=2026-10',
    )
    expect(companyFinanceStepHref({ ...finance, nextStepTargetTab: null })).toBeNull()
    expect(
      companyFinanceStepHref({ ...finance, clientId: null, selectedLedgerId: null, period: null }),
    ).toBe('/finance-accounting?tab=docs')
  })

  it('把优先级结果翻成总管可直接转述的下一步动作与链接', () => {
    const finance = financeWorkflowView({
      clientId: 'c1',
      selectedLedgerId: 'l1',
      period: '2026-10',
      nextStepKey: 'bank',
      steps: [
        {
          key: 'bank',
          title: '导入本期银行流水',
          status: 'active',
          actionLabel: '去导入流水',
          targetTab: 'docs',
        },
      ],
    })
    expect(
      companyFlowNextAction({ kind: 'finance-next', step: '导入本期银行流水' }, finance),
    ).toEqual({
      label: '去导入流水',
      href: '/finance-accounting?tab=docs&client=c1&ledger=l1&period=2026-10',
    })
    expect(companyFlowNextAction({ kind: 'finance-setup' }, null)).toEqual({
      label: '去建立公司档案',
      href: '/finance-accounting',
    })
    expect(companyFlowNextAction({ kind: 'hr-alerts', count: 2 }, finance)).toEqual({
      label: '处理人事提醒',
      href: '/admin/hr-lifecycle',
    })
    expect(companyFlowNextAction({ kind: 'todo-blocker', count: 1 }, finance)).toEqual({
      label: '去处理流程待办',
      href: '/admin/hr-data#todo',
    })
    expect(companyFlowNextAction({ kind: 'finance-overdue', count: 1 }, finance)).toEqual({
      label: '去导入流水',
      href: '/finance-accounting?tab=docs&client=c1&ledger=l1&period=2026-10',
    })
    expect(companyFlowNextAction({ kind: 'none' }, finance)).toBeNull()
  })
})
