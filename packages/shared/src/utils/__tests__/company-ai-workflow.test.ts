// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, expect, it } from 'vitest'

import {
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

  it('提取财务 AI 流程的账期、截止日、下一步与摘要', () => {
    expect(
      financeWorkflowView({
        period: '2026-10',
        headline: ' 导入本期银行流水 ',
        nextStepKey: 'bank',
        steps: [{ key: 'bank', title: '导入本期银行流水' }],
        metrics: { currentDueDate: '2027-01-15' },
      }),
    ).toEqual({
      period: '2026-10',
      dueDate: '2027-01-15',
      nextStepTitle: '导入本期银行流水',
      headline: '导入本期银行流水',
    })
    expect(financeWorkflowView({ steps: [] })).toEqual({
      period: null,
      dueDate: null,
      nextStepTitle: null,
      headline: null,
    })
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
})
