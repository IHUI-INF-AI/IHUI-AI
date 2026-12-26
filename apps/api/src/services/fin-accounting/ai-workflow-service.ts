// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * AI 财税工作流（2026-12-25 补）。
 *
 * 目标：把「看税种、看申报任务、看票据/流水/凭证进度」合成一条每个客户
 * 都能看懂的个性化步骤链，并明确当前该做什么、缺什么、下一步点哪里。
 *
 * 设计边界：
 *   · 纯函数 buildFinanceWorkflow 只做确定性分析与排序，不依赖模型；
 *   · 税额计算仍由既有规则服务负责，本文件只给引导与完成度，不生成税额结论；
 *   · 流程按真实状态解锁，不把“没票据/没流水”误报成已完成。
 */

import { and, eq, isNull, sql } from 'drizzle-orm'

import { db } from '../../db/index.js'
import { finBankStatement, finFilingReturn, finInvoice, finVoucher } from '@ihui/database'
import { taxTypeLabel } from './filing-prep-guide.js'
import { listFilingClosurePending } from './ai-closure-service.js'
import { readReconcile } from './filing-reconcile-service.js'
import { getClient, listLedgers } from './ledger-service.js'
import { getPeriodStatus } from './balance-service.js'
import { listFilingTasks, listTaxProfiles } from './tax-service.js'
import { ymd } from '../../utils/ymd.js'

export type WorkflowStepStatus = 'done' | 'active' | 'todo' | 'warning'
export type WorkflowTargetTab =
  'clients' | 'ledger' | 'vouchers' | 'docs' | 'reports' | 'taxprofile' | 'tax' | 'gap'

export interface WorkflowTaxProfile {
  taxType: string
  status: string
  filingCycle?: string | null
  collectionMethod?: string | null
}

export interface WorkflowFilingTask {
  id: string
  taxType: string
  period: string
  dueDate: string
  status: string
  taxAmount?: string | null
  paidAmount?: string | null
  draftRef?: string | null
}

export interface WorkflowClosureSummary {
  paymentReadyCount: number
  paymentBlockedCount: number
  paymentReadyAmount: string
  certificateReadyCount: number
  certificateBlockedCount: number
  certificateArchivedCount: number
}

export interface FinanceWorkflowInput {
  client: {
    id: string
    name: string
    taxNo?: string | null
    taxpayerType?: string | null
    industry?: string | null
    region?: string | null
  }
  profiles: WorkflowTaxProfile[]
  tasks: WorkflowFilingTask[]
  ledgers: Array<{ id: string; name: string; currentPeriod: string }>
  selectedLedger?: { id: string; name: string; currentPeriod: string } | null
  invoiceCount: number
  inPeriodInvoiceCount: number
  bankStatementCount: number
  inPeriodBankStatementCount?: number
  voucherCount: number
  inPeriodVoucherCount?: number
  draftVoucherCount?: number
  periodClose?: {
    currentPeriod: string
  }
  returnStatusCounts?: {
    draft: number
    submitted: number
    approved: number
    rejected: number
    filed: number
  }
  pendingPrefillCount?: number
  closure?: WorkflowClosureSummary | null
  today: string
}

export interface FinanceWorkflowStep {
  key:
    'profile' | 'ledger' | 'bank' | 'invoice' | 'reconcile' | 'close' | 'return' | 'submit' | 'pay'
  title: string
  description: string
  status: WorkflowStepStatus
  actionLabel: string
  targetTab?: WorkflowTargetTab
}

export interface FinanceWorkflowView {
  clientId: string
  clientName: string
  taxpayerLabel: string
  period: string | null
  headline: string
  profileBadges: string[]
  metrics: {
    activeTaxCount: number
    pendingTaskCount: number
    currentTaskCount: number
    currentDraftTaskCount: number
    pendingReviewReturnCount: number
    pendingPrefillCount: number
    approvedReturnCount: number
    filedReturnCount: number
    currentDueDate: string | null
    overdueTaskCount: number
    acceptedTaskCount: number
    paymentReadyCount: number
    paymentBlockedCount: number
    paymentReadyAmount: string
    certificateReadyCount: number
    certificateBlockedCount: number
    certificateArchivedCount: number
    invoiceCount: number
    inPeriodInvoiceCount: number
    bankStatementCount: number
    inPeriodBankStatementCount: number
    voucherCount: number
    inPeriodVoucherCount: number
    draftVoucherCount: number
  }
  insights: string[]
  steps: FinanceWorkflowStep[]
  nextStepKey: FinanceWorkflowStep['key'] | null
  selectedLedgerId: string | null
}

function nonNegativeInt(value: number | null | undefined): number {
  return Number.isFinite(value) && Number(value) > 0 ? Math.floor(Number(value)) : 0
}

export interface ActionableFilingWindow<T> {
  tasks: T[]
  dueDate: string | null
  laterCount: number
}

/**
 * 纯函数：挑出「当前该处理」的申报任务。
 * 规则：已提交/已受理的不再编表；逾期未办的全部纳入，再加最近一个未来截止日的那一组，
 * 后续周期的任务只在到期前才会进入当前待办，避免把明年的一堆任务误算成本期欠办。
 */
export function selectActionableFilingTasks<T extends { status: string; dueDate: string }>(
  tasks: T[],
  today: string,
): ActionableFilingWindow<T> {
  const open = tasks.filter((t) => t.status !== 'submitted' && t.status !== 'accepted')
  if (open.length === 0) return { tasks: [], dueDate: null, laterCount: 0 }
  const nextDue =
    open
      .map((t) => t.dueDate)
      .filter((d): d is string => typeof d === 'string' && d >= today)
      .sort()[0] ?? null
  const picked = nextDue ? open.filter((t) => !t.dueDate || t.dueDate <= nextDue) : open
  return { tasks: picked, dueDate: nextDue, laterCount: open.length - picked.length }
}

function isPayableTask(task: WorkflowFilingTask): boolean {
  const amount = Number(task.taxAmount ?? 0)
  const paid = Number(task.paidAmount ?? 0)
  return Number.isFinite(amount) && amount > 0 && (!Number.isFinite(paid) || paid + 0.005 < amount)
}

/**
 * 纯函数：按企业画像、税种核定、申报任务和实际业务数据，生成个性化步骤链。
 * 所有输入都是调用方现读的数据库快照，便于单测与复盘当时判断依据。
 */
export function buildFinanceWorkflow(input: FinanceWorkflowInput): FinanceWorkflowView {
  const activeProfiles = input.profiles.filter((p) => p.status === 'active')
  const taxpayerType = input.client.taxpayerType === 'general' ? 'general' : 'small'
  const taxpayerLabel = taxpayerType === 'general' ? '一般纳税人' : '小规模纳税人'
  const selectedLedger = input.selectedLedger ?? input.ledgers[0] ?? null

  const tasks = input.tasks
  const acceptedTasks = tasks.filter((t) => t.status === 'accepted')
  const filingWindow = selectActionableFilingTasks(tasks, input.today)
  // 「本期待办」只算逾期未办 + 最近一个截止日的一组，不把后续周期任务算成当期欠办。
  const pendingTasks = filingWindow.tasks
  const overdueTasks = pendingTasks.filter((t) => !!t.dueDate && t.dueDate < input.today)
  const draftedTasks = pendingTasks.filter((t) => t.status === 'computed' || t.status === 'drafted')
  const submittedTasks = tasks.filter((t) => t.status === 'submitted')
  const pendingReviewReturnCount = nonNegativeInt(input.returnStatusCounts?.submitted)
  const pendingPrefillCount = nonNegativeInt(input.pendingPrefillCount)
  const approvedReturnCount = nonNegativeInt(input.returnStatusCounts?.approved)
  const filedReturnCount = nonNegativeInt(input.returnStatusCounts?.filed)
  const unpaidAccepted = acceptedTasks.filter(isPayableTask)
  const paymentReadyCount = nonNegativeInt(input.closure?.paymentReadyCount)
  const paymentBlockedCount = nonNegativeInt(input.closure?.paymentBlockedCount)
  const paymentReadyAmount = input.closure?.paymentReadyAmount?.trim() || '0.00'
  const certificateReadyCount = nonNegativeInt(input.closure?.certificateReadyCount)
  const certificateBlockedCount = nonNegativeInt(input.closure?.certificateBlockedCount)
  const certificateArchivedCount = nonNegativeInt(input.closure?.certificateArchivedCount)
  const hasClosureAction = paymentReadyCount > 0 || certificateReadyCount > 0
  const hasClosureBlocked = paymentBlockedCount > 0 || certificateBlockedCount > 0
  const activeTaxTypes = activeProfiles.map((p) => taxTypeLabel(p.taxType))

  const invoiceCount = nonNegativeInt(input.invoiceCount)
  const inPeriodInvoiceCount = nonNegativeInt(input.inPeriodInvoiceCount)
  const bankStatementCount = nonNegativeInt(input.bankStatementCount)
  const inPeriodBankStatementCount =
    input.inPeriodBankStatementCount === undefined
      ? bankStatementCount
      : nonNegativeInt(input.inPeriodBankStatementCount)
  const voucherCount = nonNegativeInt(input.voucherCount)
  const inPeriodVoucherCount =
    input.inPeriodVoucherCount === undefined
      ? voucherCount
      : nonNegativeInt(input.inPeriodVoucherCount)
  const draftVoucherCount = nonNegativeInt(input.draftVoucherCount)

  const hasProfile = Boolean(input.client.taxNo) && activeProfiles.length > 0
  const hasLedger = Boolean(selectedLedger)
  // 各步骤的“已完成”一律按本会计期间判断，历史期间的票据/流水/凭证不能冒充本期已办。
  const hasBank = inPeriodBankStatementCount > 0
  const hasInvoice = inPeriodInvoiceCount > 0
  const hasVoucher = inPeriodVoucherCount > 0
  const hasPendingDraftVoucher = hasVoucher && draftVoucherCount > 0
  const currentMonth = input.today.slice(0, 7)
  const periodLagsMonth = Boolean(
    selectedLedger &&
    /^\d{4}-\d{2}$/.test(selectedLedger.currentPeriod) &&
    selectedLedger.currentPeriod < currentMonth,
  )

  let payDescription: string
  if (paymentReadyCount > 0) {
    const certHint =
      certificateReadyCount > 0 ? `；缴清后可自动取回 ${certificateReadyCount} 项完税凭证` : ''
    const blockedHint = paymentBlockedCount > 0 ? `；另有 ${paymentBlockedCount} 项暂被阻塞` : ''
    payDescription = `有 ${paymentReadyCount} 项已受理申报待缴款，合计 ¥${paymentReadyAmount}${certHint}${blockedHint}；核对后在下方勾选确认缴款，系统不会自动扣款`
  } else if (paymentBlockedCount > 0) {
    payDescription = `有 ${paymentBlockedCount} 项待缴款任务暂被阻塞，请查看下方逐项原因并补齐后再缴款`
  } else if (certificateReadyCount > 0) {
    payDescription = `已有 ${certificateReadyCount} 项税款缴清，可在下方自动取回并归档完税凭证${certificateArchivedCount > 0 ? `（已归档 ${certificateArchivedCount} 份）` : ''}`
  } else if (certificateBlockedCount > 0) {
    payDescription = `有 ${certificateBlockedCount} 项完税凭证暂不能取回，请查看下方逐项原因`
  } else if (certificateArchivedCount > 0) {
    payDescription = `本期已归档 ${certificateArchivedCount} 份完税凭证，暂无待缴款或待取回凭证`
  } else if (unpaidAccepted.length > 0) {
    payDescription = `有 ${unpaidAccepted.length} 项已受理但似乎尚未缴清，请核对缴款和完税凭证`
  } else if (acceptedTasks.length > 0) {
    payDescription = `已受理 ${acceptedTasks.length} 项，保存申报表和完税凭证留档`
  } else {
    payDescription = '申报成功后保存回执和完税凭证，完成本期闭环'
  }
  const payStatus: WorkflowStepStatus = hasClosureAction
    ? 'active'
    : hasClosureBlocked || unpaidAccepted.length > 0
      ? 'warning'
      : certificateArchivedCount > 0 || acceptedTasks.length > 0
        ? 'done'
        : 'todo'
  const payActionLabel =
    paymentReadyCount > 0
      ? '去核对缴款'
      : certificateReadyCount > 0
        ? '去取回凭证'
        : '查看申报与完税'

  const lagNote = periodLagsMonth
    ? `（当前账期 ${selectedLedger!.currentPeriod} 早于本月 ${currentMonth}）`
    : ''
  const closeStep: FinanceWorkflowStep | null = input.periodClose
    ? {
        key: 'close',
        title: '月末结账并结转损益',
        description: !hasLedger
          ? '建好账套后再结账'
          : hasPendingDraftVoucher
            ? `本期还有 ${draftVoucherCount} 张草稿凭证未过账，先到「凭证与复核」核对过账，再回来结账`
            : hasVoucher
              ? `本期 ${inPeriodVoucherCount} 张凭证已全部过账，请到「报表与结账」核对利润表后结账；结账会生成本期损益结转凭证，并把账期推进到下个月${lagNote}`
              : `本期暂无凭证；确认没有业务可直接在「报表与结账」结账推进账期，有业务则先补录流水和票据${lagNote}`,
        status: !hasLedger ? 'todo' : hasVoucher && !hasPendingDraftVoucher ? 'active' : 'todo',
        actionLabel: '去结账',
        targetTab: 'reports',
      }
    : null

  const steps: FinanceWorkflowStep[] = [
    {
      key: 'profile',
      title: '确认企业画像与税种认定',
      description: hasProfile
        ? `已核定 ${activeProfiles.length} 个税种：${activeTaxTypes.join('、') || '待补充'}`
        : '还缺企业税号或税种核定，先补全纳税人类型、行业和税种核定，后续流程才不会漏项',
      status: hasProfile ? 'done' : 'active',
      actionLabel: hasProfile ? '查看税种核定' : '去补企业档案',
      targetTab: 'taxprofile',
    },
    {
      key: 'ledger',
      title: '建立账套并绑定申报',
      description: hasLedger
        ? `已建账套「${selectedLedger!.name}」，当前期间 ${selectedLedger!.currentPeriod}`
        : '先建一个账套，把凭证、发票、银行流水和申报任务串起来',
      status: hasLedger ? 'done' : 'active',
      actionLabel: hasLedger ? '查看账套' : '去建账套',
      targetTab: 'ledger',
    },
    {
      key: 'bank',
      title: '导入本期银行流水',
      description: !hasLedger
        ? '建好账套后再导入银行流水'
        : hasBank
          ? `本期已导入 ${inPeriodBankStatementCount} 笔银行流水${
              bankStatementCount > inPeriodBankStatementCount
                ? `（账套累计 ${bankStatementCount} 笔）`
                : ''
            }，可与票据逐笔核对`
          : bankStatementCount > 0
            ? `本期还没有银行流水（账套历史已导入 ${bankStatementCount} 笔）；请导入本期对公账户流水，用来核对收入、社保和费用`
            : '还没有银行流水，先导出对公账户流水并导入，用来核对收入、社保和费用',
      status: !hasLedger ? 'todo' : hasBank ? 'done' : 'active',
      actionLabel: hasBank ? '查看流水' : '去导入流水',
      targetTab: 'docs',
    },
    {
      key: 'invoice',
      title: '拍照或导入本期票据',
      description: !hasLedger
        ? '建好账套后再录入票据'
        : hasInvoice
          ? `本期已有 ${inPeriodInvoiceCount} 张发票${
              invoiceCount > inPeriodInvoiceCount ? `（账套累计 ${invoiceCount} 张）` : ''
            }，可继续拍照补录`
          : invoiceCount > 0
            ? `本期还没有票据（账套历史已有 ${invoiceCount} 张）；有本期成本票、费用票或销项票就拍照补录，确实没有可先做后面步骤`
            : '把本期成本票、费用票或销项票拍照录入；没有票据也可以先做后面步骤，后续有票随时补',
      status: !hasLedger ? 'todo' : hasInvoice ? 'done' : 'active',
      actionLabel: hasInvoice ? '继续拍照录入' : '拍照/上传票据',
    },
    {
      key: 'reconcile',
      title: '核对票据与流水，生成草稿凭证',
      description: !hasLedger
        ? '建好账套后再核对凭证'
        : hasPendingDraftVoucher
          ? `本期已有 ${inPeriodVoucherCount} 张凭证，其中 ${draftVoucherCount} 张草稿待核对过账；核对科目和金额后过账，报表与后续申报取数才完整`
          : hasVoucher
            ? `本期已有 ${inPeriodVoucherCount} 张凭证且已全部过账，可核对收入、社保和费用是否入账`
            : hasInvoice || hasBank
              ? '本期票据或流水已录入；可点「AI 生成草稿凭证」按流水自动分类制单，再到凭证页核对科目；草稿不会自动过账'
              : '先录入本期票据或银行流水，再核对并生成草稿凭证',
      status: !hasLedger
        ? 'todo'
        : hasVoucher && !hasPendingDraftVoucher
          ? 'done'
          : hasInvoice || hasBank
            ? 'active'
            : 'todo',
      actionLabel: hasPendingDraftVoucher ? '去核对并过账' : hasVoucher ? '查看凭证' : '去核对凭证',
      targetTab: 'vouchers',
    },
    ...(closeStep ? [closeStep] : []),
    {
      key: 'return',
      title: '生成本期申报表',
      description:
        tasks.length === 0
          ? '当前还没有申报任务，先在税种核定里生成申报日历'
          : draftedTasks.length > 0
            ? `本期已有 ${draftedTasks.length} 项申报表草稿，可点「AI 生成草稿申报表」补齐其余待办，再核对数据是否完整`
            : pendingTasks.length > 0
              ? `本期有 ${pendingTasks.length} 项待申报任务${filingWindow.dueDate ? `（最近截止 ${filingWindow.dueDate}）` : ''}，可点「AI 生成草稿申报表」自动取数`
              : submittedTasks.length > 0
                ? `本期有 ${submittedTasks.length} 项已提交复核，等待复核结果`
                : '本期申报任务已全部完成',
      status:
        tasks.length === 0
          ? 'todo'
          : draftedTasks.length > 0 || acceptedTasks.length > 0 || submittedTasks.length > 0
            ? 'done'
            : pendingTasks.length > 0
              ? 'active'
              : 'done',
      actionLabel: draftedTasks.length > 0 ? '查看申报表' : '去生成申报表',
      targetTab: 'tax',
    },
    {
      key: 'submit',
      title: '复核并提交申报',
      description:
        overdueTasks.length > 0
          ? `有 ${overdueTasks.length} 项已过截止日，请优先核对并处理`
          : draftedTasks.length > 0
            ? `有 ${draftedTasks.length} 项草稿待复核提交，可点「AI 复核草稿申报表」逐表检查，提交前确认收入、成本和税额`
            : pendingReviewReturnCount > 0
              ? pendingPrefillCount > 0
                ? `有 ${pendingReviewReturnCount} 张申报表已提交复核，其中 ${pendingPrefillCount} 张还没完成税局预填数比对；先填写预填比对并保存，再点「AI 复核审批」`
                : `有 ${pendingReviewReturnCount} 张申报表已完成税局预填数比对，可点「AI 复核审批」确认通过；通过后再到税务申报页正式报送`
              : approvedReturnCount > 0
                ? `有 ${approvedReturnCount} 张申报表已复核通过，可在下方核对后就地确认正式报送并保存回执`
                : filedReturnCount > 0
                  ? `已有 ${filedReturnCount} 张申报表正式报送成功，下一步核对缴款并保存完税凭证`
                  : submittedTasks.length > 0
                    ? `有 ${submittedTasks.length} 项已提交复核，等待复核结果`
                    : pendingTasks.length > 0
                      ? '申报表生成后，先人工复核再提交，AI 不会替你直接扣款'
                      : '暂无待提交任务',
      status:
        overdueTasks.length > 0
          ? 'warning'
          : draftedTasks.length > 0 ||
              pendingReviewReturnCount > 0 ||
              approvedReturnCount > 0 ||
              submittedTasks.length > 0
            ? 'active'
            : pendingTasks.length > 0
              ? 'todo'
              : 'done',
      actionLabel:
        draftedTasks.length > 0
          ? '查看申报表'
          : pendingReviewReturnCount > 0
            ? '去复核审批'
            : approvedReturnCount > 0
              ? '去正式报送'
              : filedReturnCount > 0
                ? '查看报送结果'
                : '查看申报任务',
      targetTab: 'tax',
    },
    {
      key: 'pay',
      title: '缴款并归档完税凭证',
      description: payDescription,
      status: payStatus,
      actionLabel: payActionLabel,
      targetTab: 'tax',
    },
  ]

  const next = steps.find((s) => s.status === 'warning' || s.status === 'active') ?? null
  const period = selectedLedger?.currentPeriod ?? null
  const profileBadges = [
    taxpayerLabel,
    input.client.region?.trim() || null,
    activeProfiles.length > 0 ? `${activeProfiles.length} 个税种` : '税种待核定',
    selectedLedger ? `账套 ${selectedLedger.name}` : null,
  ].filter((v): v is string => Boolean(v))

  const insights: string[] = []
  if (taxpayerType === 'small') {
    insights.push(
      '小规模纳税人：季度不含税销售额不超过 30 万元时，普通发票收入通常可享增值税免税；开具专票的部分要单独看，不能混在免税里。',
    )
  } else {
    insights.push('一般纳税人：增值税按销项税额减进项税额计算，重点核对专票勾选和本期进项抵扣。')
  }
  if (activeProfiles.length === 0) {
    insights.push(
      '还没有有效税种核定，建议先核对税务登记里的税（费）种认定，避免系统漏生成申报任务。',
    )
  }
  if (hasLedger && !hasBank && !hasInvoice) {
    insights.push(
      '还没看到票据和银行流水；没有票据的支出不要直接当成本，先把社保缴费凭证和真实费用票收齐。',
    )
  }
  if (hasLedger && !hasInvoice) {
    insights.push(
      '本期还没有录入发票；如果只是还没拍照，可以直接在下方拍照录入，已有票据不用再手工敲一遍。',
    )
  }
  if (hasPendingDraftVoucher) {
    insights.push(
      `本期有 ${draftVoucherCount} 张草稿凭证待核对过账；草稿不会自动进入总账，请到「凭证与复核」核对科目和金额后过账。`,
    )
  }
  if (input.periodClose && hasLedger) {
    if (periodLagsMonth) {
      insights.push(
        `账套当前账期 ${selectedLedger!.currentPeriod} 早于本月 ${currentMonth}；如果各期业务已经核对完，可到「报表与结账」按顺序结账把账期推进到本月。`,
      )
    } else if (hasVoucher && !hasPendingDraftVoucher) {
      insights.push(
        '本期凭证已全部过账；做完月末结账后，系统会结转损益并把账期推进到下个月，再继续下期流水和票据。',
      )
    }
  }
  if (draftedTasks.length > 0) {
    insights.push(
      `有 ${draftedTasks.length} 项申报表草稿已生成，可先点「AI 复核草稿申报表」检查金额与表体一致，提交前请重点确认收入、成本费用和税额。`,
    )
  }
  if (pendingReviewReturnCount > 0) {
    insights.push(
      pendingPrefillCount > 0
        ? `有 ${pendingReviewReturnCount} 张申报表已提交复核，其中 ${pendingPrefillCount} 张未完成税局预填数比对；请先核对税局预填应纳税额并保存比对结果，再复核通过。`
        : `有 ${pendingReviewReturnCount} 张申报表已完成税局预填数比对，可点「AI 复核审批」逐表确认通过，通过后再正式报送。`,
    )
  }
  if (approvedReturnCount > 0) {
    insights.push(
      `有 ${approvedReturnCount} 张申报表已复核通过，可在流程页核对后就地确认正式报送；系统不会自动报送或自动扣款。`,
    )
  }
  if (filedReturnCount > 0) {
    insights.push(
      `已有 ${filedReturnCount} 张申报表正式报送成功，请继续核对缴款并保存完税凭证留档。`,
    )
  }
  if (overdueTasks.length > 0) {
    insights.push(`有 ${overdueTasks.length} 项申报任务已过截止日，请优先处理，避免逾期风险。`)
  }
  if (paymentReadyCount > 0) {
    insights.push(
      `有 ${paymentReadyCount} 项已受理申报待缴款，合计 ¥${paymentReadyAmount}；请在流程页核对后勾选确认，系统不会自动扣款。`,
    )
  } else if (paymentBlockedCount > 0) {
    insights.push(
      `有 ${paymentBlockedCount} 项待缴款任务暂被阻塞，请查看流程页逐项原因，先补齐再缴款。`,
    )
  }
  if (certificateReadyCount > 0) {
    insights.push(
      `有 ${certificateReadyCount} 项已缴清税款待取回完税凭证，可在流程页自动查询、下载并归档。`,
    )
  } else if (certificateBlockedCount > 0) {
    insights.push(`有 ${certificateBlockedCount} 项完税凭证暂不能取回，请查看流程页逐项原因。`)
  } else if (certificateArchivedCount > 0) {
    insights.push(`已有 ${certificateArchivedCount} 份完税凭证完成归档，可随时留档查看。`)
  }
  if (unpaidAccepted.length > 0 && paymentReadyCount === 0 && paymentBlockedCount === 0) {
    insights.push(
      `有 ${unpaidAccepted.length} 项已受理任务尚未显示缴清，请核对缴款记录并保存完税凭证。`,
    )
  }
  if (insights.length === 0) {
    insights.push('当前基础资料已齐，按步骤推进即可；每次提交前系统都会先让你确认。')
  }

  return {
    clientId: input.client.id,
    clientName: input.client.name,
    taxpayerLabel,
    period,
    headline: next
      ? `已为「${input.client.name}」生成 ${steps.length} 步流程，当前先做：${next.title}`
      : `「${input.client.name}」当前没有待办，资料已齐可留档`,
    profileBadges,
    metrics: {
      activeTaxCount: activeProfiles.length,
      pendingTaskCount: pendingTasks.length,
      currentTaskCount: pendingTasks.length,
      currentDraftTaskCount: draftedTasks.length,
      pendingReviewReturnCount,
      pendingPrefillCount,
      approvedReturnCount,
      filedReturnCount,
      currentDueDate: filingWindow.dueDate,
      overdueTaskCount: overdueTasks.length,
      acceptedTaskCount: acceptedTasks.length,
      paymentReadyCount,
      paymentBlockedCount,
      paymentReadyAmount,
      certificateReadyCount,
      certificateBlockedCount,
      certificateArchivedCount,
      invoiceCount,
      inPeriodInvoiceCount,
      bankStatementCount,
      inPeriodBankStatementCount,
      voucherCount,
      inPeriodVoucherCount,
      draftVoucherCount,
    },
    insights,
    steps,
    nextStepKey: next?.key ?? null,
    selectedLedgerId: selectedLedger?.id ?? null,
  }
}

async function scalarCount(query: Promise<Array<{ n: number }>>): Promise<number> {
  const rows = await query
  return nonNegativeInt(rows[0]?.n)
}

/**
 * 服务入口：按客户现读企业、税种、账套、申报任务与票据/流水/凭证数量。
 * 归属校验由路由 finGuard 负责；列表查询这里只传 clientId。
 */
export async function getFinanceAiWorkflow(
  clientId: string,
  options?: { ledgerId?: string | null; today?: string },
): Promise<FinanceWorkflowView> {
  const client = await getClient(clientId)
  const [profiles, taskResult, ledgerRows, closurePending] = await Promise.all([
    listTaxProfiles(clientId),
    listFilingTasks({ clientId, includeCompleted: true, limit: 200 }),
    listLedgers(clientId),
    listFilingClosurePending(clientId),
  ])

  const ledgers = ledgerRows.map((l) => ({
    id: l.id,
    name: l.name,
    currentPeriod: l.currentPeriod,
  }))
  const selectedLedger =
    (options?.ledgerId ? ledgers.find((l) => l.id === options.ledgerId) : null) ??
    ledgers[0] ??
    null

  const closeStatus = selectedLedger ? await getPeriodStatus(selectedLedger.id) : null

  const [
    invoiceCount,
    inPeriodInvoiceCount,
    bankStatementCount,
    inPeriodBankStatementCount,
    voucherCount,
    inPeriodVoucherCount,
    draftVoucherCount,
  ] = selectedLedger
    ? await Promise.all([
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finInvoice)
            .where(and(eq(finInvoice.ledgerId, selectedLedger.id), isNull(finInvoice.deletedAt))),
        ),
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finInvoice)
            .where(
              and(
                eq(finInvoice.ledgerId, selectedLedger.id),
                eq(finInvoice.period, selectedLedger.currentPeriod),
                isNull(finInvoice.deletedAt),
              ),
            ),
        ),
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finBankStatement)
            .where(
              and(
                eq(finBankStatement.ledgerId, selectedLedger.id),
                isNull(finBankStatement.deletedAt),
              ),
            ),
        ),
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finBankStatement)
            .where(
              and(
                eq(finBankStatement.ledgerId, selectedLedger.id),
                eq(finBankStatement.period, selectedLedger.currentPeriod),
                isNull(finBankStatement.deletedAt),
              ),
            ),
        ),
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finVoucher)
            .where(and(eq(finVoucher.ledgerId, selectedLedger.id), isNull(finVoucher.deletedAt))),
        ),
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finVoucher)
            .where(
              and(
                eq(finVoucher.ledgerId, selectedLedger.id),
                eq(finVoucher.period, selectedLedger.currentPeriod),
                isNull(finVoucher.deletedAt),
              ),
            ),
        ),
        scalarCount(
          db
            .select({ n: sql<number>`count(*)::int` })
            .from(finVoucher)
            .where(
              and(
                eq(finVoucher.ledgerId, selectedLedger.id),
                eq(finVoucher.period, selectedLedger.currentPeriod),
                eq(finVoucher.status, 'draft'),
                isNull(finVoucher.deletedAt),
              ),
            ),
        ),
      ])
    : [0, 0, 0, 0, 0, 0, 0]

  const returnCountRows = await db
    .select({ status: finFilingReturn.status, n: sql<number>`count(*)::int` })
    .from(finFilingReturn)
    .where(eq(finFilingReturn.clientId, clientId))
    .groupBy(finFilingReturn.status)
  const returnStatusCounts = { draft: 0, submitted: 0, approved: 0, rejected: 0, filed: 0 }
  for (const row of returnCountRows) {
    if (row.status in returnStatusCounts) {
      returnStatusCounts[row.status as keyof typeof returnStatusCounts] = row.n
    }
  }
  const submittedPayloadRows = await db
    .select({ payload: finFilingReturn.payload })
    .from(finFilingReturn)
    .where(and(eq(finFilingReturn.clientId, clientId), eq(finFilingReturn.status, 'submitted')))
  // 税局预填数比对未通过（缺失或差额超容差）的待审批表不能直接复核通过，先引导用户补比对。
  const pendingPrefillCount = submittedPayloadRows.filter(
    (row) => readReconcile(row.payload)?.ok !== true,
  ).length

  return buildFinanceWorkflow({
    client: {
      id: client.id,
      name: client.name,
      taxNo: client.taxNo,
      taxpayerType: client.taxpayerType,
      industry: client.industry,
      region: client.region,
    },
    profiles: profiles
      .filter((p) => p.status === 'active')
      .map((p) => ({
        taxType: p.taxType,
        status: p.status,
        filingCycle: p.filingCycle,
        collectionMethod: p.collectionMethod,
      })),
    tasks: taskResult.list.map((t) => ({
      id: t.id,
      taxType: t.taxType,
      period: t.period,
      dueDate: t.dueDate,
      status: t.status,
      taxAmount: t.taxAmount,
      paidAmount: t.paidAmount,
      draftRef: t.draftRef,
    })),
    ledgers,
    selectedLedger,
    invoiceCount,
    inPeriodInvoiceCount,
    bankStatementCount,
    inPeriodBankStatementCount,
    voucherCount,
    inPeriodVoucherCount,
    draftVoucherCount,
    periodClose: closeStatus ? { currentPeriod: closeStatus.currentPeriod } : undefined,
    returnStatusCounts,
    pendingPrefillCount,
    closure: {
      paymentReadyCount: closurePending.payment.readyCount,
      paymentBlockedCount: closurePending.payment.items.filter((item) => !item.ready).length,
      paymentReadyAmount: closurePending.payment.readyAmount,
      certificateReadyCount: closurePending.certificate.readyCount,
      certificateBlockedCount: closurePending.certificate.items.filter((item) => !item.ready)
        .length,
      certificateArchivedCount: closurePending.certificate.archivedCount,
    },
    today: options?.today ?? ymd(new Date()),
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
