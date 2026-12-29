// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  buildFinanceWorkflow,
  selectActionableFilingTasks,
} from '../src/services/fin-accounting/ai-workflow-service.js'
import { classifyBankStatement } from '../src/services/fin-accounting/bank-auto-voucher.js'
import { DEFAULT_CHART, resolveChart } from '../src/services/fin-accounting/chart-of-accounts.js'
import { parseInvoiceText } from '../src/services/fin-accounting/invoice-capture-service.js'

const CLIENT = {
  id: '00000000-0000-4000-8000-000000000001',
  name: '吉林省爱智汇人工智能科技有限公司',
  taxNo: '91220100MA0000000X',
  taxpayerType: 'small',
  industry: '软件和信息技术服务业',
  region: '吉林长春',
}

const PROFILES = [
  { taxType: 'VAT', status: 'active', filingCycle: 'quarterly' },
  { taxType: 'SURTAX', status: 'active', filingCycle: 'quarterly' },
  { taxType: 'CIT', status: 'active', filingCycle: 'quarterly' },
  { taxType: 'IIT', status: 'active', filingCycle: 'monthly' },
]

const TASKS = [
  {
    id: 't1',
    taxType: 'VAT',
    period: '2026-Q4',
    dueDate: '2027-01-15',
    status: 'pending',
    taxAmount: null,
    paidAmount: null,
  },
  {
    id: 't2',
    taxType: 'IIT',
    period: '2026-12',
    dueDate: '2027-01-15',
    status: 'pending',
    taxAmount: null,
    paidAmount: null,
  },
]

describe('AI 财税工作流', () => {
  it('按企业画像和当前数据给出个性化步骤与下一步', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: TASKS,
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 0,
      inPeriodInvoiceCount: 0,
      bankStatementCount: 0,
      voucherCount: 0,
      today: '2026-12-25',
    })

    expect(view.taxpayerLabel).toBe('小规模纳税人')
    expect(view.metrics.activeTaxCount).toBe(4)
    expect(view.nextStepKey).toBe('bank')
    expect(view.headline).toContain('当前先做：导入本期银行流水')
    expect(view.steps.find((s) => s.key === 'invoice')?.status).toBe('active')
    expect(view.insights.join('\n')).toContain('30 万元')
    expect(view.insights.join('\n')).toContain('银行流水')
  })

  it('有草稿申报表时优先提示复核，并标出逾期任务', () => {
    const view = buildFinanceWorkflow({
      client: { ...CLIENT, taxpayerType: 'general' },
      profiles: PROFILES,
      tasks: [
        { ...TASKS[0]!, status: 'drafted', dueDate: '2026-12-20', taxAmount: '100.00' },
        { ...TASKS[1]!, status: 'submitted' },
      ],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 2,
      inPeriodInvoiceCount: 2,
      bankStatementCount: 5,
      voucherCount: 2,
      today: '2026-12-25',
    })

    expect(view.taxpayerLabel).toBe('一般纳税人')
    expect(view.metrics.overdueTaskCount).toBe(1)
    expect(view.steps.find((s) => s.key === 'submit')?.status).toBe('warning')
    expect(view.nextStepKey).toBe('submit')
    expect(view.insights.join('\n')).toContain('已过截止日')
    expect(view.insights.join('\n')).toContain('销项税额减进项税额')
  })

  it('全部资料完成时没有强制待办', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'accepted' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 3,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 4,
      voucherCount: 3,
      today: '2026-12-25',
    })

    expect(view.nextStepKey).toBeNull()
    expect(view.headline).toContain('当前没有待办')
  })

  it('复核通过后提示就地正式报送，正式报送成功后提示继续缴款和保存完税凭证', () => {
    const base = {
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'accepted' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 3,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 4,
      voucherCount: 3,
      today: '2026-12-25',
    }
    const approved = buildFinanceWorkflow({
      ...base,
      returnStatusCounts: { draft: 0, submitted: 0, approved: 1, rejected: 0, filed: 0 },
    })
    expect(approved.metrics.approvedReturnCount).toBe(1)
    expect(approved.metrics.filedReturnCount).toBe(0)
    expect(approved.steps.find((s) => s.key === 'submit')?.description).toContain('确认正式报送')
    expect(approved.insights.join('\n')).toContain('不会自动报送')

    const filed = buildFinanceWorkflow({
      ...base,
      returnStatusCounts: { draft: 0, submitted: 0, approved: 0, rejected: 0, filed: 1 },
    })
    expect(filed.metrics.filedReturnCount).toBe(1)
    expect(filed.steps.find((s) => s.key === 'submit')?.status).toBe('done')
    expect(filed.steps.find((s) => s.key === 'submit')?.description).toContain('完税凭证')
    expect(filed.insights.join('\n')).toContain('正式报送成功')
  })

  it('本期申报窗口只取逾期和最近一个截止日，不提前纳入后续周期', () => {
    const tasks = [
      { id: 'overdue', status: 'pending', dueDate: '2026-12-20' },
      { id: 'current-vat', status: 'drafted', dueDate: '2027-01-15' },
      { id: 'current-iit', status: 'pending', dueDate: '2027-01-15' },
      { id: 'later-iit', status: 'pending', dueDate: '2027-02-15' },
      { id: 'later-vat', status: 'pending', dueDate: '2027-04-15' },
      { id: 'done', status: 'accepted', dueDate: '2026-10-15' },
      { id: 'submitted', status: 'submitted', dueDate: '2027-01-15' },
    ]
    const window = selectActionableFilingTasks(tasks, '2026-12-25')
    expect(window.tasks.map((t) => t.id)).toEqual(['overdue', 'current-vat', 'current-iit'])
    expect(window.dueDate).toBe('2027-01-15')
    expect(window.laterCount).toBe(2)
  })

  it('工作流本期待办不再把后续季度任务算进当前待办', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [
        { ...TASKS[0]!, status: 'drafted', taxAmount: '0.00' },
        { ...TASKS[1]!, status: 'pending' },
        {
          id: 'future',
          taxType: 'IIT',
          period: '2027-02',
          dueDate: '2027-03-15',
          status: 'pending',
          taxAmount: null,
          paidAmount: null,
        },
      ],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 2,
      inPeriodInvoiceCount: 2,
      bankStatementCount: 5,
      voucherCount: 2,
      today: '2026-12-25',
    })

    expect(view.metrics.currentTaskCount).toBe(2)
    expect(view.metrics.pendingTaskCount).toBe(2)
    expect(view.metrics.currentDraftTaskCount).toBe(1)
    expect(view.metrics.currentDueDate).toBe('2027-01-15')
    expect(view.steps.find((s) => s.key === 'return')?.description).toContain(
      '本期已有 1 项申报表草稿',
    )
    expect(view.steps.find((s) => s.key === 'submit')?.description).toContain('AI 复核草稿申报表')
  })

  it('提交复核后工作流提示待复核审批，不再当作待生成草稿', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'submitted' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 2,
      inPeriodInvoiceCount: 2,
      bankStatementCount: 5,
      voucherCount: 2,
      returnStatusCounts: { draft: 0, submitted: 1, approved: 0, rejected: 0, filed: 0 },
      today: '2026-12-25',
    })

    expect(view.metrics.currentTaskCount).toBe(0)
    expect(view.metrics.currentDraftTaskCount).toBe(0)
    expect(view.metrics.pendingReviewReturnCount).toBe(1)
    expect(view.metrics.approvedReturnCount).toBe(0)
    expect(view.steps.find((s) => s.key === 'return')?.description).toContain('已提交复核')
    const submitStep = view.steps.find((s) => s.key === 'submit')
    expect(submitStep?.status).toBe('active')
    expect(submitStep?.description).toContain('AI 复核审批')
    expect(submitStep?.actionLabel).toBe('去复核审批')
    expect(view.insights.join('\n')).toContain('AI 复核审批')
  })

  it('已提交复核但未完成税局预填比对时先引导补比对，不能直接复核通过', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'submitted' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 2,
      inPeriodInvoiceCount: 2,
      bankStatementCount: 5,
      voucherCount: 2,
      returnStatusCounts: { draft: 0, submitted: 1, approved: 0, rejected: 0, filed: 0 },
      pendingPrefillCount: 1,
      today: '2026-12-25',
    })

    expect(view.metrics.pendingReviewReturnCount).toBe(1)
    expect(view.metrics.pendingPrefillCount).toBe(1)
    const submitStep = view.steps.find((s) => s.key === 'submit')
    expect(submitStep?.status).toBe('active')
    expect(submitStep?.description).toContain('还没完成税局预填数比对')
    expect(submitStep?.description).toContain('再点「AI 复核审批」')
    expect(view.insights.join('\n')).toContain('税局预填数比对')
  })

  it('申报表复核通过后工作流提示正式报送并保留当前步骤', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'submitted' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 2,
      inPeriodInvoiceCount: 2,
      bankStatementCount: 5,
      voucherCount: 3,
      returnStatusCounts: { draft: 0, submitted: 0, approved: 1, rejected: 0, filed: 0 },
      today: '2026-12-25',
    })

    expect(view.metrics.pendingReviewReturnCount).toBe(0)
    expect(view.metrics.approvedReturnCount).toBe(1)
    const submitStep = view.steps.find((s) => s.key === 'submit')
    expect(submitStep?.status).toBe('active')
    expect(submitStep?.description).toContain('就地确认正式报送')
    expect(submitStep?.actionLabel).toBe('去正式报送')
    expect(view.insights.join('\n')).toContain('已复核通过')
  })

  it('已受理任务有可缴款项与待取回凭证时，工作流把缴款步骤列为当前待办', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'accepted', taxAmount: '100.00', paidAmount: '0.00' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 3,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 4,
      voucherCount: 3,
      returnStatusCounts: { draft: 0, submitted: 0, approved: 0, rejected: 0, filed: 1 },
      closure: {
        paymentReadyCount: 1,
        paymentBlockedCount: 0,
        paymentReadyAmount: '100.00',
        certificateReadyCount: 1,
        certificateBlockedCount: 0,
        certificateArchivedCount: 1,
      },
      today: '2026-12-25',
    })

    expect(view.nextStepKey).toBe('pay')
    expect(view.metrics.paymentReadyCount).toBe(1)
    expect(view.metrics.certificateReadyCount).toBe(1)
    expect(view.metrics.certificateArchivedCount).toBe(1)
    const payStep = view.steps.find((s) => s.key === 'pay')
    expect(payStep?.status).toBe('active')
    expect(payStep?.actionLabel).toBe('去核对缴款')
    expect(payStep?.description).toContain('待缴款')
    expect(payStep?.description).toContain('¥100.00')
    expect(payStep?.description).toContain('勾选确认缴款')
    expect(payStep?.description).toContain('不会自动扣款')
    expect(view.insights.join('\n')).toContain('待取回完税凭证')
    expect(view.insights.join('\n')).toContain('不会自动扣款')
  })

  it('缴款或凭证被阻塞时给出警告并说明不冒充可办理', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'accepted', taxAmount: '100.00', paidAmount: '0.00' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 3,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 4,
      voucherCount: 3,
      closure: {
        paymentReadyCount: 0,
        paymentBlockedCount: 1,
        paymentReadyAmount: '0.00',
        certificateReadyCount: 0,
        certificateBlockedCount: 1,
        certificateArchivedCount: 0,
      },
      today: '2026-12-25',
    })

    const payStep = view.steps.find((s) => s.key === 'pay')
    expect(payStep?.status).toBe('warning')
    expect(payStep?.actionLabel).toBe('查看申报与完税')
    expect(payStep?.description).toContain('暂被阻塞')
    expect(view.insights.join('\n')).toContain('先补齐再缴款')
  })

  it('完税凭证全部归档后缴款步骤标为完成', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: [{ ...TASKS[0]!, status: 'accepted', taxAmount: '100.00', paidAmount: '100.00' }],
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 3,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 4,
      voucherCount: 3,
      closure: {
        paymentReadyCount: 0,
        paymentBlockedCount: 0,
        paymentReadyAmount: '0.00',
        certificateReadyCount: 0,
        certificateBlockedCount: 0,
        certificateArchivedCount: 2,
      },
      today: '2026-12-25',
    })

    const payStep = view.steps.find((s) => s.key === 'pay')
    expect(payStep?.status).toBe('done')
    expect(payStep?.description).toContain('已归档 2 份完税凭证')
    expect(view.nextStepKey).toBeNull()
    expect(view.insights.join('\n')).toContain('完税凭证完成归档')
  })

  it('本期没有流水、票据或凭证时，历史期间的数据不冒充本期已完成', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: TASKS,
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 5,
      inPeriodInvoiceCount: 0,
      bankStatementCount: 10,
      inPeriodBankStatementCount: 0,
      voucherCount: 8,
      inPeriodVoucherCount: 0,
      draftVoucherCount: 0,
      today: '2026-12-25',
    })

    const bankStep = view.steps.find((s) => s.key === 'bank')
    const invoiceStep = view.steps.find((s) => s.key === 'invoice')
    const reconcileStep = view.steps.find((s) => s.key === 'reconcile')
    expect(bankStep?.status).toBe('active')
    expect(bankStep?.description).toContain('本期还没有银行流水')
    expect(bankStep?.description).toContain('历史已导入 10 笔')
    expect(invoiceStep?.status).toBe('active')
    expect(invoiceStep?.description).toContain('本期还没有票据')
    expect(invoiceStep?.description).toContain('历史已有 5 张')
    expect(reconcileStep?.status).toBe('todo')
    expect(view.nextStepKey).toBe('bank')
    expect(view.metrics.inPeriodBankStatementCount).toBe(0)
    expect(view.metrics.inPeriodVoucherCount).toBe(0)
  })

  it('本期只有草稿凭证时提示核对过账，全部过账后核对步骤才算完成', () => {
    const base = {
      client: CLIENT,
      profiles: PROFILES,
      tasks: TASKS,
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 1,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 2,
      inPeriodBankStatementCount: 2,
      voucherCount: 2,
      inPeriodVoucherCount: 2,
      today: '2026-12-25',
    }
    const draft = buildFinanceWorkflow({ ...base, draftVoucherCount: 2 })
    const draftStep = draft.steps.find((s) => s.key === 'reconcile')
    expect(draftStep?.status).toBe('active')
    expect(draftStep?.description).toContain('2 张草稿待核对过账')
    expect(draftStep?.actionLabel).toBe('去核对并过账')
    expect(draft.metrics.draftVoucherCount).toBe(2)
    expect(draft.insights.join('\n')).toContain('草稿不会自动进入总账')

    const posted = buildFinanceWorkflow({ ...base, draftVoucherCount: 0 })
    const postedStep = posted.steps.find((s) => s.key === 'reconcile')
    expect(postedStep?.status).toBe('done')
    expect(postedStep?.description).toContain('已全部过账')
    expect(postedStep?.actionLabel).toBe('查看凭证')
  })

  it('提供结账状态时，本期凭证全部过账后引导先做月末结账并结转损益', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: TASKS,
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 1,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 2,
      inPeriodBankStatementCount: 2,
      voucherCount: 2,
      inPeriodVoucherCount: 2,
      draftVoucherCount: 0,
      periodClose: { currentPeriod: '2026-12' },
      today: '2026-12-25',
    })

    expect(view.steps.map((s) => s.key)).toContain('close')
    expect(view.steps).toHaveLength(9)
    const closeStep = view.steps.find((s) => s.key === 'close')
    expect(closeStep?.status).toBe('active')
    expect(closeStep?.actionLabel).toBe('去结账')
    expect(closeStep?.targetTab).toBe('reports')
    expect(closeStep?.description).toContain('损益结转凭证')
    expect(closeStep?.description).toContain('推进到下个月')
    expect(view.nextStepKey).toBe('close')
    expect(view.insights.join('\n')).toContain('做完月末结账后')
  })

  it('账期比本月落后且本期没有凭证时，保留补录步骤并提示结账推进账期', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: TASKS,
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-10' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-10' },
      invoiceCount: 0,
      inPeriodInvoiceCount: 0,
      bankStatementCount: 0,
      inPeriodBankStatementCount: 0,
      voucherCount: 0,
      inPeriodVoucherCount: 0,
      draftVoucherCount: 0,
      periodClose: { currentPeriod: '2026-10' },
      today: '2026-12-26',
    })

    const closeStep = view.steps.find((s) => s.key === 'close')
    expect(closeStep?.status).toBe('todo')
    expect(closeStep?.description).toContain('确认没有业务')
    expect(closeStep?.description).toContain('早于本月 2026-12')
    expect(view.nextStepKey).toBe('bank')
    expect(view.insights.join('\n')).toContain('账套当前账期 2026-10 早于本月 2026-12')
  })

  it('本期有草稿凭证时，结账步骤提示先核对过账再结账', () => {
    const view = buildFinanceWorkflow({
      client: CLIENT,
      profiles: PROFILES,
      tasks: TASKS,
      ledgers: [{ id: 'l1', name: '默认账套', currentPeriod: '2026-12' }],
      selectedLedger: { id: 'l1', name: '默认账套', currentPeriod: '2026-12' },
      invoiceCount: 1,
      inPeriodInvoiceCount: 1,
      bankStatementCount: 1,
      inPeriodBankStatementCount: 1,
      voucherCount: 1,
      inPeriodVoucherCount: 1,
      draftVoucherCount: 1,
      periodClose: { currentPeriod: '2026-12' },
      today: '2026-12-25',
    })

    const closeStep = view.steps.find((s) => s.key === 'close')
    expect(closeStep?.status).toBe('todo')
    expect(closeStep?.description).toContain('草稿凭证未过账')
    expect(closeStep?.description).toContain('再回来结账')
  })
})

describe('票据 OCR 文本解析', () => {
  const SAMPLE = `增值税专用发票
发票代码：011002300111
发票号码：12345678
开票日期：2026年12月20日
购买方信息
名称：吉林省爱智汇人工智能科技有限公司
纳税人识别号：91220100MA0000000X
销售方信息
名称：长春云服务有限公司
纳税人识别号：91220100MA1111111Y
项目名称 规格型号 数量 单价 金额 税率 税额
*信息技术服务*云服务费 1 100.00 100.00 6% 6.00
合计 ¥100.00 ¥6.00
价税合计（大写）壹佰零陆元整 （小写）¥106.00`

  it('识别专票关键字段并判断为进项可抵扣', () => {
    const draft = parseInvoiceText(SAMPLE, { today: '2026-12-25' })
    expect(draft.looksLikeInvoice).toBe(true)
    expect(draft.direction).toBe('input')
    expect(draft.invoiceType).toBe('special')
    expect(draft.invoiceCode).toBe('011002300111')
    expect(draft.invoiceNo).toBe('12345678')
    expect(draft.invoiceDate).toBe('2026-12-20')
    expect(draft.period).toBe('2026-12')
    expect(draft.buyerName).toBe('吉林省爱智汇人工智能科技有限公司')
    expect(draft.sellerName).toBe('长春云服务有限公司')
    expect(draft.buyerTaxNo).toBe('91220100MA0000000X')
    expect(draft.sellerTaxNo).toBe('91220100MA1111111Y')
    expect(draft.amountExclTax).toBe('100.00')
    expect(draft.taxAmount).toBe('6.00')
    expect(draft.totalAmount).toBe('106.00')
    expect(draft.taxRate).toBe('0.0600')
    expect(draft.deductible).toBe(true)
    expect(draft.warnings).toEqual([])
  })

  it('按公司税号识别为销项发票', () => {
    const draft = parseInvoiceText(SAMPLE, {
      companyTaxNo: '91220100MA1111111Y',
      today: '2026-12-25',
    })
    expect(draft.direction).toBe('output')
    expect(draft.deductible).toBe(false)
  })

  it('小规模纳税人取得的专票不标记为可抵扣', () => {
    const draft = parseInvoiceText(SAMPLE, { taxpayerType: 'small', today: '2026-12-25' })
    expect(draft.direction).toBe('input')
    expect(draft.invoiceType).toBe('special')
    expect(draft.deductible).toBe(false)
  })

  it('非发票图片不冒充发票，缺失字段明确提醒', () => {
    const draft = parseInvoiceText('银行电子回单 交易金额 100.00 付款方 某公司', {
      today: '2026-12-25',
    })
    expect(draft.looksLikeInvoice).toBe(false)
    expect(draft.confidence).toBeLessThan(50)
    expect(draft.warnings.join('\n')).toContain('可能不是发票')
    expect(draft.warnings.join('\n')).toContain('未识别到发票号码')
  })

  it('税额与税率算不平时给出核对提醒', () => {
    const draft = parseInvoiceText(
      `电子普通发票
发票号码：87654321
开票日期：2026-12-21
名称：购买方公司
名称：销售方公司
合计 ¥100.00 ¥3.00
价税合计（小写）¥103.00
税率 6%`,
      { today: '2026-12-25' },
    )
    expect(draft.invoiceType).toBe('electronic')
    expect(draft.amountExclTax).toBe('100.00')
    expect(draft.taxAmount).toBe('3.00')
    expect(draft.warnings.join('\n')).toContain('不一致')
  })

  it('银行流水自动制单按用途分流，且所有科目都是科目表末级科目', () => {
    const cases = [
      [
        { direction: 'out', summary: '社保医保缴费', counterparty: '税务局' },
        '5502',
        '1002',
        'high',
      ],
      [
        { direction: 'out', summary: '代扣个人所得税', counterparty: '国库' },
        '222112',
        '1002',
        'high',
      ],
      [
        { direction: 'out', summary: '采购货款', counterparty: '长春办公用品有限公司' },
        '2202',
        '1002',
        'medium',
      ],
      [{ direction: 'out', summary: '不明转账', counterparty: '个人账户' }, '1221', '1002', 'low'],
      [{ direction: 'in', summary: '季度结息', counterparty: '银行' }, '1002', '5503', 'high'],
      [
        { direction: 'in', summary: '项目服务费回款', counterparty: '某客户' },
        '1002',
        '1122',
        'medium',
      ],
      [{ direction: 'in', summary: '股东投资款', counterparty: '李春川' }, '1002', '3001', 'high'],
      [{ direction: 'in', summary: '一笔来款', counterparty: '未知' }, '1002', '2241', 'low'],
    ] as const
    const chart = new Map(resolveChart(DEFAULT_CHART).map((a) => [a.code, a]))

    for (const [statement, debit, credit, confidence] of cases) {
      const result = classifyBankStatement(statement)
      expect(result.debitAccount).toBe(debit)
      expect(result.creditAccount).toBe(credit)
      expect(result.confidence).toBe(confidence)
      expect(result.category.length).toBeGreaterThan(0)
      expect(result.note.length).toBeGreaterThan(8)
      for (const code of [result.debitAccount, result.creditAccount]) {
        const account = chart.get(code)
        expect(account, `科目 ${code} 不存在`).toBeTruthy()
        expect(account!.isLeaf, `科目 ${code} 必须是末级科目`).toBe(true)
      }
    }
  })

  it('银行流水未识别支出挂往来并提示无票不要直接计入成本费用', () => {
    const result = classifyBankStatement({
      direction: 'out',
      summary: '不明转账',
      counterparty: '个人账户',
    })
    expect(result.category).toBe('未识别支出')
    expect(result.debitAccount).toBe('1221')
    expect(result.note).toContain('无票支出不要直接计入成本费用')
  })

  it('本机 OCR 子进程强制 UTF-8，避免 Windows 服务环境中文乱码丢字段', () => {
    const root = path.resolve(import.meta.dirname, '../../..')
    const worker = readFileSync(
      path.join(root, 'apps/ai-service/scripts/ocr_receipt_worker.py'),
      'utf8',
    )
    const adapter = readFileSync(path.join(root, 'apps/api/src/services/receipt-ocr.ts'), 'utf8')
    expect(worker).toContain('sys.stdout.reconfigure(encoding="utf-8")')
    expect(adapter).toContain("PYTHONUTF8: '1'")
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
