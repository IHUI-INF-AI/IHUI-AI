// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { financeDueStatus } from '@ihui/shared/utils/company-ai-workflow'
import * as React from 'react'
import Image from 'next/image'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Circle,
  Lightbulb,
  RefreshCw,
  Rocket,
  Save,
  Sparkles,
  Wallet,
} from 'lucide-react'

import { Button, Input, NativeSelect, StatusPill } from '@ihui/ui-react'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { api, FIN_RESOURCE, type FinClient, type FinLedger } from './types'
import { Card, Empty, field } from './tabs'

type WorkflowStatus = 'done' | 'active' | 'todo' | 'warning'
type WorkflowTabKey =
  'clients' | 'ledger' | 'vouchers' | 'docs' | 'reports' | 'taxprofile' | 'tax' | 'gap'

type WorkflowNavContext = {
  clientId?: string | null
  ledgerId?: string | null
  period?: string | null
}

interface WorkflowStep {
  key: string
  title: string
  description: string
  status: WorkflowStatus
  actionLabel: string
  targetTab?: WorkflowTabKey
}

interface FinanceWorkflow {
  clientId: string
  clientName: string
  taxpayerLabel: string
  period: string | null
  headline: string
  profileBadges: string[]
  metrics: {
    activeTaxCount: number
    pendingTaskCount: number
    currentTaskCount?: number
    currentDraftTaskCount?: number
    pendingReviewReturnCount?: number
    pendingPrefillCount?: number
    approvedReturnCount?: number
    filedReturnCount?: number
    paymentReadyCount?: number
    paymentBlockedCount?: number
    paymentReadyAmount?: string
    certificateReadyCount?: number
    certificateBlockedCount?: number
    certificateArchivedCount?: number
    currentDueDate?: string | null
    overdueTaskCount: number
    acceptedTaskCount: number
    invoiceCount: number
    inPeriodInvoiceCount: number
    bankStatementCount: number
    inPeriodBankStatementCount?: number
    voucherCount: number
    inPeriodVoucherCount?: number
    draftVoucherCount?: number
  }
  insights: string[]
  steps: WorkflowStep[]
  nextStepKey: string | null
  selectedLedgerId: string | null
}

interface InvoiceDraft {
  direction: 'input' | 'output'
  invoiceType: 'special' | 'general' | 'electronic' | 'electronic_special'
  invoiceCode: string | null
  invoiceNo: string
  invoiceDate: string
  period: string
  sellerName: string | null
  sellerTaxNo: string | null
  buyerName: string | null
  buyerTaxNo: string | null
  amountExclTax: string
  taxRate: string
  taxAmount: string
  totalAmount: string
  deductible: boolean
  confidence: number
  warnings: string[]
  looksLikeInvoice: boolean
}

interface AnalyzeResponse {
  draft: InvoiceDraft
  engine: string
}

interface BankVoucherItem {
  statementId: string
  voucherId: string
  voucherNo: string | null
  category: string
  confidence: string
  note: string
}

interface BankAutoVoucherResult {
  period: string
  scanned: number
  created: BankVoucherItem[]
  reused: BankVoucherItem[]
  failed: Array<{ statementId: string; message: string }>
}

interface ReturnGenerateItem {
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  returnId: string
  formCode: string
  formName: string
  version: number
  status: string
  autoCheck?: { ok: boolean; errorCount: number; warningCount: number } | null
}

interface ReturnGenerateResult {
  today: string
  dueDate: string | null
  scanned: number
  generated: ReturnGenerateItem[]
  reused: ReturnGenerateItem[]
  failed: Array<{
    taskId: string
    taxType: string
    taxTypeName: string
    period: string
    errorCode?: string
    message: string
  }>
  laterCount: number
}

interface ReturnReviewFinding {
  code: string
  severity: 'error' | 'warning'
  message: string
  lineCode?: string
}

interface ReturnReviewItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formCode: string
  formName: string
  version: number
  status: string
  ok: boolean
  errorCount: number
  warningCount: number
  manualFilled: number
  manualTotal: number
  findings: ReturnReviewFinding[]
  note?: string
}

interface ReturnReviewResult {
  today: string
  dueDate: string | null
  scanned: number
  passed: number
  warned: number
  failed: number
  items: ReturnReviewItem[]
}

interface ReturnSubmitFailureItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formName: string
  version: number
  errorCode?: string
  message: string
}

interface ReturnSubmitResult {
  today: string
  dueDate: string | null
  scanned: number
  submitted: ReturnGenerateItem[]
  failed: ReturnSubmitFailureItem[]
}

interface ReturnApproveResult {
  today: string
  scanned: number
  approved: ReturnGenerateItem[]
  failed: ReturnSubmitFailureItem[]
}

interface PrefillReturnItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formCode: string
  formName: string
  taxAmount: string | null
  status: string
  reconcileOk: boolean
  reconcile: {
    ok: boolean
    mode: 'amount' | 'manual_attest'
    systemAmountCents: number | null
    platformAmountCents: number | null
    diffCents: number | null
    note: string | null
  } | null
}

interface PrefillPendingResult {
  total: number
  pendingCount: number
  items: PrefillReturnItem[]
}

interface OfficialReturnItem {
  returnId: string
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  formCode: string
  formName: string
  taxAmount: string | null
  status: string
  ready: boolean
  code?: string
  message?: string
}

interface OfficialPendingResult {
  total: number
  readyCount: number
  blockedCount: number
  items: OfficialReturnItem[]
}

interface OfficialBatchResult {
  ok: boolean
  total: number
  runnable: number
  attempted: number
  succeeded: number
  failed: number
  remaining: number
  results: Array<{
    returnId: string
    ok: boolean
    officialRef?: string | null
    summary?: string | null
    code?: string
    message?: string
  }>
  skipped: Array<{
    returnId: string
    formName: string
    taxType: string
    code: string
    message: string
  }>
  stoppedAt: { returnId: string; code: string; message: string } | null
}

interface ClosureTaskItem {
  taskId: string
  taxType: string
  taxTypeName: string
  period: string
  taxAmount: string | null
  paidAmount: string | null
  status: string
  ready: boolean
  code?: string
  message?: string
}

interface ClosurePendingResult {
  payment: {
    total: number
    readyCount: number
    readyAmount: string
    items: ClosureTaskItem[]
  }
  certificate: {
    total: number
    readyCount: number
    archivedCount: number
    items: ClosureTaskItem[]
  }
}

interface PaymentBatchResult {
  ok: boolean
  total: number
  runnable: number
  attempted: number
  succeeded: number
  failed: number
  remaining: number
  totalAmount: string
  expectedTotalTaxAmount: string
  results: Array<{
    taskId: string
    ok: boolean
    taxType?: string
    period?: string
    paidAmount?: string
    officialRef?: string | null
    paymentVoucherWarning?: string | null
    certificateWarning?: string | null
    code?: string
    message?: string
  }>
  skipped: Array<{
    taskId: string
    taxType: string
    period: string
    code: string
    message: string
  }>
  stoppedAt: { taskId: string; code: string; message: string } | null
}

interface CertificateBatchResult {
  ok: boolean
  total: number
  runnable: number
  attempted: number
  succeeded: number
  failed: number
  results: Array<{
    taskId: string
    ok: boolean
    taxType?: string
    period?: string
    officialRef?: string | null
    summary?: string | null
    attachmentWarning?: string | null
    code?: string
    message?: string
  }>
  skipped: Array<{
    taskId: string
    taxType: string
    period: string
    code: string
    message: string
  }>
}

const STATUS_STYLE: Record<WorkflowStatus, string> = {
  done: 'border-success/30 bg-success/5',
  active: 'border-primary/40 bg-primary/5',
  todo: 'border-line-container bg-muted/20',
  warning: 'border-warning/40 bg-warning/5',
}

const STATUS_LABEL: Record<WorkflowStatus, string> = {
  done: '已完成',
  active: '当前步骤',
  todo: '待开始',
  warning: '需优先处理',
}

function StepIcon({ status }: { status: WorkflowStatus }) {
  if (status === 'done') return <CheckCircle2 className="h-4 w-4 text-success" />
  if (status === 'warning') return <AlertTriangle className="h-4 w-4 text-warning" />
  if (status === 'active') return <Sparkles className="h-4 w-4 text-primary" />
  return <Circle className="h-4 w-4 text-muted-foreground" />
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error('读取图片失败，请重试'))
    reader.readAsDataURL(file)
  })
}

async function compressImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('请选择图片文件（PNG、JPG、WebP）')
  }
  if (file.size > 20 * 1024 * 1024) {
    throw new Error('图片不要超过 20MB，请压缩后再试')
  }
  const raw = await readFileAsDataUrl(file)
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new window.Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('图片无法打开，请换一张'))
    image.src = raw
  })
  const maxSide = 1800
  const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale))
  const ctx = canvas.getContext('2d')
  if (!ctx) return raw
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.86)
}

function draftToPayload(draft: InvoiceDraft) {
  return {
    direction: draft.direction,
    invoiceType: draft.invoiceType,
    invoiceCode: draft.invoiceCode?.trim() || undefined,
    invoiceNo: draft.invoiceNo.trim(),
    invoiceDate: draft.invoiceDate,
    period: draft.invoiceDate.slice(0, 7),
    sellerName: draft.sellerName?.trim() || undefined,
    sellerTaxNo: draft.sellerTaxNo?.trim() || undefined,
    buyerName: draft.buyerName?.trim() || undefined,
    buyerTaxNo: draft.buyerTaxNo?.trim() || undefined,
    amountExclTax: draft.amountExclTax,
    taxRate: draft.taxRate,
    taxAmount: draft.taxAmount,
    totalAmount: draft.totalAmount,
    deductible: draft.deductible,
  }
}

/**
 * AI 财税工作流页签：把个性化步骤、AI 引导、票据拍照识别和草稿凭证串成一条线。
 */
export function AiWorkflowTab({
  clients,
  ledgers,
  onNavigate,
}: {
  clients: FinClient[]
  ledgers: FinLedger[]
  onNavigate?: (tab: WorkflowTabKey, context?: WorkflowNavContext) => void
}) {
  const qc = useQueryClient()
  const [clientId, setClientId] = React.useState(clients[0]?.id ?? '')
  const [ledgerId, setLedgerId] = React.useState('')
  const [preview, setPreview] = React.useState<string | null>(null)
  const [draft, setDraft] = React.useState<InvoiceDraft | null>(null)
  const [captureMessage, setCaptureMessage] = React.useState<string | null>(null)
  const [bankVoucherResult, setBankVoucherResult] = React.useState<BankAutoVoucherResult | null>(
    null,
  )
  const [returnResult, setReturnResult] = React.useState<ReturnGenerateResult | null>(null)
  const [returnReviewResult, setReturnReviewResult] = React.useState<ReturnReviewResult | null>(
    null,
  )
  const [returnSubmitResult, setReturnSubmitResult] = React.useState<ReturnSubmitResult | null>(
    null,
  )
  const [returnApproveResult, setReturnApproveResult] = React.useState<ReturnApproveResult | null>(
    null,
  )
  const [confirmReturnSubmit, setConfirmReturnSubmit] = React.useState(false)
  const [confirmReturnApprove, setConfirmReturnApprove] = React.useState(false)
  const [confirmOfficial, setConfirmOfficial] = React.useState(false)
  const [officialChecked, setOfficialChecked] = React.useState(false)
  const [officialResult, setOfficialResult] = React.useState<OfficialBatchResult | null>(null)
  const [confirmPayment, setConfirmPayment] = React.useState(false)
  const [paymentChecked, setPaymentChecked] = React.useState(false)
  const [paymentResult, setPaymentResult] = React.useState<PaymentBatchResult | null>(null)
  const [certificateResult, setCertificateResult] = React.useState<CertificateBatchResult | null>(
    null,
  )
  const [prefillOpenId, setPrefillOpenId] = React.useState<string | null>(null)
  const [prefillAmount, setPrefillAmount] = React.useState('')
  const [prefillManual, setPrefillManual] = React.useState(false)
  const [prefillNote, setPrefillNote] = React.useState('')
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)
  const closureRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (!clientId && clients.length > 0) setClientId(clients[0]!.id)
  }, [clientId, clients])

  const clientLedgers = React.useMemo(
    () => ledgers.filter((l) => l.clientId === clientId),
    [ledgers, clientId],
  )

  React.useEffect(() => {
    if (ledgerId && !clientLedgers.some((l) => l.id === ledgerId)) setLedgerId('')
  }, [clientLedgers, ledgerId])

  const workflowQ = useQuery({
    queryKey: ['fin', 'ai-workflow', clientId, ledgerId],
    queryFn: () => {
      const qs = ledgerId ? `?ledgerId=${encodeURIComponent(ledgerId)}` : ''
      return api<FinanceWorkflow>(`${FIN_RESOURCE}/clients/${clientId}/ai-workflow${qs}`)
    },
    enabled: Boolean(clientId),
  })
  const workflow = workflowQ.data
  const activeLedgerId = workflow?.selectedLedgerId ?? ledgerId
  const goToTab = React.useCallback(
    (target: WorkflowTabKey) => {
      onNavigate?.(target, {
        clientId: clientId || workflow?.clientId || null,
        ledgerId: activeLedgerId || null,
        period: workflow?.period ?? null,
      })
    },
    [onNavigate, clientId, activeLedgerId, workflow?.clientId, workflow?.period],
  )
  const pendingPrefillCount = workflow?.metrics.pendingPrefillCount ?? 0
  const approvedReturnCount = workflow?.metrics.approvedReturnCount ?? 0
  const filedReturnCount = workflow?.metrics.filedReturnCount ?? 0
  const acceptedTaskCount = workflow?.metrics.acceptedTaskCount ?? 0

  const prefillQ = useQuery({
    queryKey: ['fin', 'returnPrefillPending', clientId],
    queryFn: () =>
      api<PrefillPendingResult>(`${FIN_RESOURCE}/clients/${clientId}/returns/prefill-pending`),
    enabled: Boolean(clientId) && (workflow?.metrics.pendingReviewReturnCount ?? 0) > 0,
  })

  const officialQ = useQuery({
    queryKey: ['fin', 'returnOfficialPending', clientId],
    queryFn: () =>
      api<OfficialPendingResult>(`${FIN_RESOURCE}/clients/${clientId}/returns/official-pending`),
    enabled: Boolean(clientId) && approvedReturnCount > 0,
  })

  const closureQ = useQuery({
    queryKey: ['fin', 'filingClosurePending', clientId],
    queryFn: () =>
      api<ClosurePendingResult>(`${FIN_RESOURCE}/clients/${clientId}/filing-closure-pending`),
    enabled: Boolean(clientId) && (acceptedTaskCount > 0 || filedReturnCount > 0),
  })
  const closurePanelVisible = Boolean(
    closureQ.data &&
    (closureQ.data.payment.total > 0 ||
      closureQ.data.certificate.total > 0 ||
      closureQ.data.certificate.archivedCount > 0),
  )

  React.useEffect(() => {
    if (approvedReturnCount === 0) {
      setConfirmOfficial(false)
      setOfficialChecked(false)
    }
  }, [approvedReturnCount])

  const analyzeMutation = useMutation({
    mutationFn: (image: string) =>
      api<AnalyzeResponse>(
        `${FIN_RESOURCE}/ledgers/${workflow?.selectedLedgerId ?? ledgerId}/invoices/analyze`,
        {
          method: 'POST',
          body: JSON.stringify({ image }),
          timeoutMs: 100_000,
        },
      ),
    onSuccess: (res) => {
      setDraft(res.draft)
      setCaptureMessage(null)
      toast.success(
        res.draft.looksLikeInvoice ? '识别完成，请核对后保存' : '已提取文字，请确认是否为发票',
      )
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const saveMutation = useMutation({
    mutationFn: (next: InvoiceDraft) =>
      api<{
        invoice: { id: string; invoiceNo: string }
        voucherId: string | null
        voucherError: string | null
      }>(`${FIN_RESOURCE}/ledgers/${workflow?.selectedLedgerId ?? ledgerId}/invoices/capture`, {
        method: 'POST',
        body: JSON.stringify(draftToPayload(next)),
      }),
    onSuccess: (res) => {
      setCaptureMessage(
        res.voucherId
          ? `发票 ${res.invoice.invoiceNo} 已保存，并生成草稿凭证。`
          : `发票 ${res.invoice.invoiceNo} 已保存${res.voucherError ? '，但草稿凭证暂未生成：' + res.voucherError : '。'}`,
      )
      setDraft(null)
      setPreview(null)
      toast.success('票据已保存归档')
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'invoices'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const bankAutoMutation = useMutation({
    mutationFn: () => {
      if (!activeLedgerId) throw new Error('请先建立账套')
      return api<BankAutoVoucherResult>(
        `${FIN_RESOURCE}/ledgers/${activeLedgerId}/bank-statements/auto-voucher`,
        {
          method: 'POST',
          body: JSON.stringify({ period: workflow?.period ?? undefined }),
        },
      )
    },
    onSuccess: (res) => {
      setBankVoucherResult(res)
      if (res.created.length > 0) {
        toast.success(`已生成 ${res.created.length} 张草稿凭证`)
      } else if (res.reused.length > 0) {
        toast.success(`已有 ${res.reused.length} 张凭证，无需重复生成`)
      } else if (res.failed.length > 0) {
        toast.error('流水暂未生成凭证，请查看原因')
      } else {
        toast.success('本期没有需要生成凭证的未匹配流水')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'vouchers'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'bank-statements'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const returnGenerateMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      return api<ReturnGenerateResult>(
        `${FIN_RESOURCE}/clients/${clientId}/returns/generate-current`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
      )
    },
    onSuccess: (res) => {
      setReturnResult(res)
      setReturnReviewResult(null)
      setReturnSubmitResult(null)
      setReturnApproveResult(null)
      setConfirmReturnSubmit(false)
      setConfirmReturnApprove(false)
      setPrefillOpenId(null)
      setPrefillAmount('')
      setPrefillManual(false)
      setPrefillNote('')
      if (res.generated.length > 0) {
        toast.success(`已生成 ${res.generated.length} 张草稿申报表`)
      } else if (res.reused.length > 0) {
        toast.success(`本期 ${res.reused.length} 张申报表已有草稿，无需重复生成`)
      } else if (res.failed.length > 0) {
        toast.error('本期申报表暂未生成，请查看原因')
      } else {
        toast.success('本期没有需要生成的申报表')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const returnReviewMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      return api<ReturnReviewResult>(`${FIN_RESOURCE}/clients/${clientId}/returns/review-current`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    },
    onSuccess: (res) => {
      setReturnReviewResult(res)
      setReturnSubmitResult(null)
      setReturnApproveResult(null)
      setConfirmReturnSubmit(false)
      setConfirmReturnApprove(false)
      setPrefillOpenId(null)
      if (res.scanned === 0) {
        toast.success('本期暂无需要复核的草稿申报表')
      } else if (res.failed > 0) {
        toast.error(`复核发现 ${res.failed} 张申报表有错误需修改`)
      } else if (res.warned > 0) {
        toast.success(`复核通过 ${res.passed} 张，其中 ${res.warned} 张有提醒事项`)
      } else {
        toast.success(`已复核通过 ${res.passed} 张草稿申报表`)
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const returnSubmitMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      return api<ReturnSubmitResult>(`${FIN_RESOURCE}/clients/${clientId}/returns/submit-current`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
    },
    onSuccess: (res) => {
      setConfirmReturnSubmit(false)
      setConfirmReturnApprove(false)
      setPrefillOpenId(null)
      setReturnReviewResult(null)
      setReturnApproveResult(null)
      setReturnSubmitResult(res)
      if (res.submitted.length > 0) {
        toast.success(`已提交 ${res.submitted.length} 张申报表复核`)
      } else if (res.failed.length > 0) {
        toast.error('申报表暂未提交复核，请查看原因')
      } else {
        toast.success('本期没有可提交复核的草稿申报表')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const returnApproveMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      return api<ReturnApproveResult>(
        `${FIN_RESOURCE}/clients/${clientId}/returns/approve-current`,
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
      )
    },
    onSuccess: (res) => {
      setConfirmReturnApprove(false)
      setPrefillOpenId(null)
      setReturnSubmitResult(null)
      setReturnApproveResult(res)
      if (res.approved.length > 0) {
        toast.success(`已复核通过 ${res.approved.length} 张申报表`)
      } else if (res.failed.length > 0) {
        toast.error('申报表暂未复核通过，请查看原因')
      } else {
        toast.success('本期暂无待复核审批的申报表')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'returnOfficialPending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const officialMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      if (!officialChecked) throw new Error('请先勾选确认已核对申报表和应纳税额')
      return api<OfficialBatchResult>(`${FIN_RESOURCE}/filing/returns/official/batch-run`, {
        method: 'POST',
        body: JSON.stringify({ clientId, confirm: true }),
        timeoutMs: 180_000,
      })
    },
    onSuccess: (res) => {
      setConfirmOfficial(false)
      setOfficialChecked(false)
      setOfficialResult(res)
      if (res.succeeded > 0 && !res.stoppedAt) {
        toast.success(`已正式报送成功 ${res.succeeded} 张申报表`)
      } else if (res.stoppedAt || res.failed > 0) {
        toast.error('正式报送已停止，请查看下方原因')
      } else {
        toast.error('当前没有满足正式报送条件的申报表，请查看原因')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'returnOfficialPending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingClosurePending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => {
      toast.error(toUserFriendlyMessage(e))
      void qc.invalidateQueries({ queryKey: ['fin', 'returnOfficialPending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
    },
  })

  const paymentMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      if (!paymentChecked) throw new Error('请先勾选确认已核对缴款任务和合计金额')
      const plan = closureQ.data?.payment
      if (!plan || plan.readyCount === 0) throw new Error('当前没有满足自动缴款条件的任务')
      return api<PaymentBatchResult>(`${FIN_RESOURCE}/filing-tasks/payment-official/batch-run`, {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          confirm: true,
          expectedTotalTaxAmount: plan.readyAmount,
        }),
        timeoutMs: 300_000,
      })
    },
    onSuccess: (res) => {
      setConfirmPayment(false)
      setPaymentChecked(false)
      setPaymentResult(res)
      if (res.succeeded > 0 && !res.stoppedAt) {
        toast.success(`已完成缴款 ${res.succeeded} 项，合计 ¥${res.expectedTotalTaxAmount}`)
      } else if (res.stoppedAt || res.failed > 0) {
        toast.error('自动缴款已停止，请查看下方原因，不要盲目重复缴款')
      } else {
        toast.error('当前没有满足自动缴款条件的任务，请查看原因')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingClosurePending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => {
      toast.error(toUserFriendlyMessage(e))
      void qc.invalidateQueries({ queryKey: ['fin', 'filingClosurePending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
    },
  })

  const certificateMutation = useMutation({
    mutationFn: () => {
      if (!clientId) throw new Error('请先选择客户')
      return api<CertificateBatchResult>(
        `${FIN_RESOURCE}/filing-tasks/certificate-official/batch-run`,
        {
          method: 'POST',
          body: JSON.stringify({ clientId }),
          timeoutMs: 300_000,
        },
      )
    },
    onSuccess: (res) => {
      setCertificateResult(res)
      if (res.succeeded > 0) {
        toast.success(`已取回并归档 ${res.succeeded} 份完税凭证`)
      } else {
        toast.error('没有成功取回完税凭证，请查看下方原因')
      }
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingClosurePending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingTasks'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns'] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary'] })
    },
    onError: (e: Error) => {
      toast.error(toUserFriendlyMessage(e))
      void qc.invalidateQueries({ queryKey: ['fin', 'filingClosurePending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
    },
  })

  const prefillMutation = useMutation({
    mutationFn: (returnId: string) => {
      const manual = prefillManual
      const body = manual
        ? {
            manualChecked: true,
            note: prefillNote.trim(),
            source: 'ai-workflow',
          }
        : {
            amount: prefillAmount.trim(),
            source: 'ai-workflow',
          }
      if (!manual && !prefillAmount.trim()) throw new Error('请填写电子税务局预填的应纳税额')
      if (manual && prefillNote.trim().length < 4) {
        throw new Error('勾选“平台无预填、已人工核对”时请填写至少 4 个字的核对说明')
      }
      return api<{ ok: boolean }>(`${FIN_RESOURCE}/filing/returns/${returnId}/prefill-compare`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success('税局预填比对通过，可以继续复核审批')
      setPrefillOpenId(null)
      setPrefillAmount('')
      setPrefillManual(false)
      setPrefillNote('')
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'returnPrefillPending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturns', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'filingReturnsSummary', clientId] })
    },
    onError: (e: Error) => {
      toast.error(toUserFriendlyMessage(e))
      // 差额不一致也会落痕，刷新让用户看到最新比对状态与差额提示。
      void qc.invalidateQueries({ queryKey: ['fin', 'returnPrefillPending', clientId] })
      void qc.invalidateQueries({ queryKey: ['fin', 'ai-workflow', clientId] })
    },
  })

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setCaptureMessage(null)
    setDraft(null)
    try {
      const image = await compressImage(file)
      setPreview(image)
      if (!workflow?.selectedLedgerId && !ledgerId) {
        toast.error('请先在「客户与账套」里建立账套，再到「税务申报」绑定账套')
        return
      }
      await analyzeMutation.mutateAsync(image)
    } catch (e) {
      toast.error(toUserFriendlyMessage(e))
    }
  }

  const scanning = analyzeMutation.isPending
  const saving = saveMutation.isPending
  const nextStep = workflow?.steps.find((s) => s.key === workflow.nextStepKey) ?? null
  const overdueCount = workflow?.metrics.overdueTaskCount ?? 0
  const dueDate = workflow?.metrics.currentDueDate ?? null
  const dueStatus = financeDueStatus(dueDate)
  let dueInfo: { text: string; overdue: boolean } | null = null
  if (dueDate) {
    if (dueStatus) {
      const days = dueStatus.days
      dueInfo = {
        text:
          days < 0
            ? `最近截止 ${dueDate}（已逾期 ${-days} 天）`
            : days === 0
              ? `今天截止 ${dueDate}`
              : `最近截止 ${dueDate}（还剩 ${days} 天）`,
        overdue: days < 0,
      }
    } else {
      dueInfo = { text: `最近截止 ${dueDate}`, overdue: false }
    }
  }

  const updateDraft = <K extends keyof InvoiceDraft>(key: K, value: InvoiceDraft[K]) => {
    setDraft((prev) => (prev ? { ...prev, [key]: value } : prev))
  }

  return (
    <div className="space-y-3">
      <Card
        title="AI 财税流程"
        actions={
          <Button
            size="sm"
            variant="outline"
            disabled={!clientId || workflowQ.isFetching}
            onClick={() => void workflowQ.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            刷新分析
          </Button>
        }
      >
        <div className="flex flex-wrap items-center gap-2">
          <NativeSelect
            className={field}
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
          >
            {clients.length === 0 && <option value="">暂无客户</option>}
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
          {clientLedgers.length > 1 && (
            <NativeSelect
              className={field}
              value={ledgerId}
              onChange={(e) => setLedgerId(e.target.value)}
            >
              <option value="">默认账套</option>
              {clientLedgers.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </NativeSelect>
          )}
        </div>

        {!clientId ? (
          <div className="mt-3">
            <Empty text="先在「客户与账套」里建立客户档案" />
          </div>
        ) : workflowQ.isLoading ? (
          <div className="py-6 text-center text-sm text-muted-foreground">正在分析企业情况…</div>
        ) : workflowQ.error ? (
          <div className="py-6 text-center text-sm text-destructive">
            {toUserFriendlyMessage(workflowQ.error)}
          </div>
        ) : workflow ? (
          <div className="mt-3 space-y-3">
            <div className="rounded-lg border border-line-container bg-muted/20 p-3">
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{workflow.headline}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {workflow.profileBadges.map((badge) => (
                      <StatusPill
                        key={badge}
                        className="rounded-md bg-background px-2 py-0.5 text-size-caption text-muted-foreground"
                      >
                        {badge}
                      </StatusPill>
                    ))}
                    {overdueCount > 0 && (
                      <StatusPill className="rounded-md bg-destructive/10 px-2 py-0.5 text-size-caption font-medium text-destructive">
                        有 {overdueCount} 项申报已逾期
                      </StatusPill>
                    )}
                    {dueInfo && (
                      <StatusPill
                        className={`rounded-md px-2 py-0.5 text-size-caption font-medium ${
                          dueInfo.overdue
                            ? 'bg-destructive/10 text-destructive'
                            : 'bg-primary/10 text-primary'
                        }`}
                      >
                        {dueInfo.text}
                      </StatusPill>
                    )}
                  </div>
                </div>
                {nextStep && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() =>
                      document
                        .getElementById(`fin-workflow-step-${nextStep.key}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
                    }
                  >
                    定位当前步骤
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                [
                  '本期待办',
                  (workflow.metrics.currentTaskCount ?? workflow.metrics.pendingTaskCount) +
                    (workflow.metrics.pendingReviewReturnCount ?? 0) +
                    (workflow.metrics.approvedReturnCount ?? 0) +
                    (workflow.metrics.paymentReadyCount ?? 0) +
                    (workflow.metrics.paymentBlockedCount ?? 0) +
                    (workflow.metrics.certificateReadyCount ?? 0) +
                    (workflow.metrics.certificateBlockedCount ?? 0) +
                    (workflow.metrics.draftVoucherCount ?? 0),
                ],
                ['本期票据', workflow.metrics.inPeriodInvoiceCount],
                [
                  '本期流水',
                  workflow.metrics.inPeriodBankStatementCount ??
                    workflow.metrics.bankStatementCount,
                ],
                [
                  '本期凭证',
                  workflow.metrics.inPeriodVoucherCount ?? workflow.metrics.voucherCount,
                ],
              ].map(([label, value]) => (
                <div key={String(label)} className="rounded-md border border-line-container p-2">
                  <div className="text-size-caption text-muted-foreground">{label}</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
                </div>
              ))}
            </div>

            {returnResult && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-size-caption">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    AI 申报表生成结果（最近截止 {returnResult.dueDate ?? '待确认'}）
                  </span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="text-muted-foreground underline-offset-2 hover:underline"
                    onClick={() => setReturnResult(null)}
                  >
                    关闭
                  </Button>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  扫描 {returnResult.scanned} 项本期待办：新生成 {returnResult.generated.length}{' '}
                  张草稿申报表，已有 {returnResult.reused.length} 张无需重编，失败{' '}
                  {returnResult.failed.length} 项。
                </p>
                {returnResult.generated.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-muted-foreground">
                    {returnResult.generated.slice(0, 5).map((item) => (
                      <li key={item.taskId} className="list-disc leading-relaxed">
                        <span className="font-medium text-foreground">
                          {item.taxTypeName}（{item.period}）
                        </span>
                        ：{item.formName} v{item.version}
                        {item.autoCheck
                          ? item.autoCheck.ok
                            ? item.autoCheck.warningCount > 0
                              ? `，自动复核通过但仍有 ${item.autoCheck.warningCount} 项提醒`
                              : '，自动复核通过'
                            : `，自动复核有 ${item.autoCheck.errorCount} 项错误需修改`
                          : ''}
                      </li>
                    ))}
                  </ul>
                )}
                {returnResult.generated.length > 5 && (
                  <p className="mt-1 text-muted-foreground">
                    其余 {returnResult.generated.length - 5} 张请到「申报表复核」查看。
                  </p>
                )}
                {returnResult.failed.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-destructive">
                    {returnResult.failed.slice(0, 4).map((item) => (
                      <li key={item.taskId} className="list-disc leading-relaxed">
                        {item.taxTypeName}（{item.period}）：{item.message}
                      </li>
                    ))}
                  </ul>
                )}
                {returnResult.laterCount > 0 && (
                  <p className="mt-1 text-muted-foreground">
                    另有 {returnResult.laterCount} 项后续周期任务，临近截止日再提醒处理。
                  </p>
                )}
                <p className="mt-1.5 text-muted-foreground">
                  生成的是草稿申报表，不会自动提交或缴款；请到「申报表复核」核对无误后再提交。
                </p>
              </div>
            )}

            {returnReviewResult && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-size-caption">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    AI 申报表复核结果（最近截止 {returnReviewResult.dueDate ?? '待确认'}）
                  </span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="text-muted-foreground underline-offset-2 hover:underline"
                    onClick={() => {
                      setReturnReviewResult(null)
                      setConfirmReturnSubmit(false)
                    }}
                  >
                    关闭
                  </Button>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  复核 {returnReviewResult.scanned} 张草稿：通过 {returnReviewResult.passed} 张
                  {returnReviewResult.warned > 0
                    ? `（其中 ${returnReviewResult.warned} 张有提醒事项）`
                    : ''}
                  ，有错误 {returnReviewResult.failed} 张。
                </p>
                {returnReviewResult.items.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-muted-foreground">
                    {returnReviewResult.items.slice(0, 5).map((item) => {
                      const shown = item.findings.slice(0, 2)
                      return (
                        <li key={item.returnId} className="list-disc leading-relaxed">
                          <span className="font-medium text-foreground">
                            {item.taxTypeName}（{item.period}）
                          </span>
                          ：{item.formName} v{item.version}，
                          {item.ok
                            ? item.warningCount > 0
                              ? `通过，有 ${item.warningCount} 项提醒`
                              : '通过'
                            : `有 ${item.errorCount} 项错误需修改`}
                          {shown.length > 0 && (
                            <span className={item.ok ? '' : ' text-destructive'}>
                              （
                              {shown
                                .map(
                                  (f) =>
                                    `${f.severity === 'error' ? '错误' : '提醒'}：${f.message}`,
                                )
                                .join('；')}
                              {item.findings.length > shown.length
                                ? `；另有 ${item.findings.length - shown.length} 项`
                                : ''}
                              ）
                            </span>
                          )}
                          {item.note && <span className="text-destructive">（{item.note}）</span>}
                        </li>
                      )
                    })}
                  </ul>
                )}
                {returnReviewResult.items.length > 5 && (
                  <p className="mt-1 text-muted-foreground">
                    其余 {returnReviewResult.items.length - 5} 张请到「申报表复核」查看。
                  </p>
                )}
                <p className="mt-1.5 text-muted-foreground">
                  复核会检查表头与表体金额、任务金额、表样锚点和预填比对，不修改申报数据、不自动提交；有错误请到「申报表复核」改正后重新复核。
                </p>
              </div>
            )}

            {returnSubmitResult && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-size-caption">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    AI 提交复核结果（最近截止 {returnSubmitResult.dueDate ?? '待确认'}）
                  </span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="text-muted-foreground underline-offset-2 hover:underline"
                    onClick={() => setReturnSubmitResult(null)}
                  >
                    关闭
                  </Button>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  扫描 {returnSubmitResult.scanned} 张草稿：已提交复核{' '}
                  {returnSubmitResult.submitted.length} 张，未提交{' '}
                  {returnSubmitResult.failed.length} 张。
                </p>
                {returnSubmitResult.submitted.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-muted-foreground">
                    {returnSubmitResult.submitted.slice(0, 5).map((item) => (
                      <li key={item.returnId} className="list-disc leading-relaxed">
                        <span className="font-medium text-foreground">
                          {item.taxTypeName}（{item.period}）
                        </span>
                        ：{item.formName} v{item.version}，已进入待复核
                      </li>
                    ))}
                  </ul>
                )}
                {returnSubmitResult.submitted.length > 5 && (
                  <p className="mt-1 text-muted-foreground">
                    其余 {returnSubmitResult.submitted.length - 5} 张请到「申报表复核」查看。
                  </p>
                )}
                {returnSubmitResult.failed.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-destructive">
                    {returnSubmitResult.failed.slice(0, 4).map((item) => (
                      <li key={item.returnId} className="list-disc leading-relaxed">
                        {item.taxTypeName}（{item.period}）：{item.formName} v{item.version}，
                        {item.message}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-1.5 text-muted-foreground">
                  提交复核只会把申报表转为待复核，不会自动向税局报送或扣款；复核通过后才可继续正式报送。
                </p>
              </div>
            )}

            {returnApproveResult && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-size-caption">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">AI 复核审批结果</span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="text-muted-foreground underline-offset-2 hover:underline"
                    onClick={() => setReturnApproveResult(null)}
                  >
                    关闭
                  </Button>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  扫描 {returnApproveResult.scanned} 张待复核申报表：复核通过{' '}
                  {returnApproveResult.approved.length} 张，未通过{' '}
                  {returnApproveResult.failed.length} 张。
                </p>
                {returnApproveResult.approved.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-muted-foreground">
                    {returnApproveResult.approved.slice(0, 5).map((item) => (
                      <li key={item.returnId} className="list-disc leading-relaxed">
                        <span className="font-medium text-foreground">
                          {item.taxTypeName}（{item.period}）
                        </span>
                        ：{item.formName} v{item.version}，已复核通过
                      </li>
                    ))}
                  </ul>
                )}
                {returnApproveResult.approved.length > 5 && (
                  <p className="mt-1 text-muted-foreground">
                    其余 {returnApproveResult.approved.length - 5} 张请到「申报表复核」查看。
                  </p>
                )}
                {returnApproveResult.failed.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-destructive">
                    {returnApproveResult.failed.slice(0, 4).map((item) => (
                      <li key={item.returnId} className="list-disc leading-relaxed">
                        {item.taxTypeName}（{item.period}）：{item.formName} v{item.version}，
                        {item.message}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-1.5 text-muted-foreground">
                  复核通过后会进入待正式报送状态，仍需到「税务申报」页确认正式报送；本操作不会自动向税局报送或扣款。
                </p>
              </div>
            )}

            {bankVoucherResult && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-size-caption">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">
                    AI 自动记账结果（期间 {bankVoucherResult.period}）
                  </span>
                  <Button
                    variant="bare"
                    size="auto"
                    type="button"
                    className="text-muted-foreground underline-offset-2 hover:underline"
                    onClick={() => setBankVoucherResult(null)}
                  >
                    关闭
                  </Button>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  扫描 {bankVoucherResult.scanned} 笔未匹配流水：新生成{' '}
                  {bankVoucherResult.created.length} 张草稿凭证，已有{' '}
                  {bankVoucherResult.reused.length} 张，失败 {bankVoucherResult.failed.length} 笔。
                </p>
                {bankVoucherResult.created.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-muted-foreground">
                    {bankVoucherResult.created.slice(0, 5).map((item) => (
                      <li key={item.statementId} className="list-disc leading-relaxed">
                        <span className="font-medium text-foreground">{item.category}</span>
                        {item.voucherNo ? `（${item.voucherNo}）` : ''}：{item.note}
                      </li>
                    ))}
                  </ul>
                )}
                {bankVoucherResult.created.length > 5 && (
                  <p className="mt-1 text-muted-foreground">
                    其余 {bankVoucherResult.created.length - 5} 张请到「凭证与复核」查看。
                  </p>
                )}
                {bankVoucherResult.failed.length > 0 && (
                  <ul className="mt-1.5 space-y-1 pl-4 text-destructive">
                    {bankVoucherResult.failed.slice(0, 3).map((item) => (
                      <li key={item.statementId} className="list-disc leading-relaxed">
                        {item.message}
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-1.5 text-muted-foreground">
                  草稿凭证不会自动过账，请到「凭证与复核」核对科目和金额后再过账。
                </p>
              </div>
            )}

            <div className="grid gap-2">
              {workflow.steps.map((step, index) => (
                <div
                  key={step.key}
                  id={`fin-workflow-step-${step.key}`}
                  className={`rounded-lg border p-3 ${STATUS_STYLE[step.status]}`}
                >
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-background text-size-caption text-muted-foreground">
                      {index + 1}
                    </span>
                    <StepIcon status={step.status} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium">{step.title}</span>
                        <span className="rounded bg-background px-1.5 py-0.5 text-size-caption text-muted-foreground">
                          {STATUS_LABEL[step.status]}
                        </span>
                      </div>
                      <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                    {step.key === 'invoice' ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Camera className="h-3.5 w-3.5" />
                        {step.actionLabel}
                      </Button>
                    ) : step.key === 'reconcile' && workflow.metrics.bankStatementCount > 0 ? (
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <Button
                          size="sm"
                          disabled={!activeLedgerId || bankAutoMutation.isPending}
                          onClick={() => bankAutoMutation.mutate()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {bankAutoMutation.isPending ? '正在制单…' : 'AI 生成草稿凭证'}
                        </Button>
                        {step.targetTab && onNavigate && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => goToTab(step.targetTab!)}
                          >
                            {step.actionLabel}
                          </Button>
                        )}
                      </div>
                    ) : step.key === 'return' &&
                      (workflow.metrics.currentTaskCount ?? workflow.metrics.pendingTaskCount) >
                        0 ? (
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <Button
                          size="sm"
                          disabled={!clientId || returnGenerateMutation.isPending}
                          onClick={() => returnGenerateMutation.mutate()}
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          {returnGenerateMutation.isPending ? '正在生成…' : 'AI 生成草稿申报表'}
                        </Button>
                        {step.targetTab && onNavigate && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => goToTab(step.targetTab!)}
                          >
                            {step.actionLabel}
                          </Button>
                        )}
                      </div>
                    ) : step.key === 'submit' &&
                      ((workflow.metrics.currentDraftTaskCount ?? 0) > 0 ||
                        (workflow.metrics.pendingReviewReturnCount ?? 0) > 0 ||
                        approvedReturnCount > 0) ? (
                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        {(workflow.metrics.currentDraftTaskCount ?? 0) > 0 && (
                          <Button
                            size="sm"
                            disabled={!clientId || returnReviewMutation.isPending}
                            onClick={() => returnReviewMutation.mutate()}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {returnReviewMutation.isPending ? '正在复核…' : 'AI 复核草稿申报表'}
                          </Button>
                        )}
                        {(workflow.metrics.currentDraftTaskCount ?? 0) > 0 &&
                          returnReviewResult &&
                          returnReviewResult.scanned > 0 &&
                          returnReviewResult.failed === 0 && (
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={!clientId || returnSubmitMutation.isPending}
                              onClick={() => setConfirmReturnSubmit(true)}
                            >
                              提交复核
                            </Button>
                          )}
                        {(workflow.metrics.pendingReviewReturnCount ?? 0) > 0 &&
                          pendingPrefillCount === 0 && (
                            <Button
                              size="sm"
                              disabled={!clientId || returnApproveMutation.isPending}
                              onClick={() => setConfirmReturnApprove(true)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {returnApproveMutation.isPending ? '正在审批…' : 'AI 复核审批'}
                            </Button>
                          )}
                        {approvedReturnCount > 0 && (
                          <Button
                            size="sm"
                            disabled={!clientId}
                            onClick={() => {
                              setConfirmOfficial(true)
                              setOfficialChecked(false)
                            }}
                          >
                            <Rocket className="h-3.5 w-3.5" />
                            去正式报送
                          </Button>
                        )}
                        {step.targetTab && onNavigate && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => goToTab(step.targetTab!)}
                          >
                            {step.actionLabel}
                          </Button>
                        )}
                      </div>
                    ) : step.key === 'pay' && closurePanelVisible ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          closureRef.current?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'center',
                          })
                        }
                      >
                        {step.actionLabel}
                      </Button>
                    ) : step.targetTab && onNavigate ? (
                      <Button size="sm" variant="outline" onClick={() => goToTab(step.targetTab!)}>
                        {step.actionLabel}
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            {confirmReturnSubmit && (
              <div className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-size-caption">
                <p className="font-medium">确认提交复核？</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  将把本期 {workflow.metrics.currentDraftTaskCount ?? 0}{' '}
                  张草稿申报表提交复核，提交后进入待复核状态。此操作不会直接向税局报送，也不会扣款；提交后如需修改，需等复核驳回后再改。
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={!clientId || returnSubmitMutation.isPending}
                    onClick={() => returnSubmitMutation.mutate()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {returnSubmitMutation.isPending ? '正在提交…' : '确认提交复核'}
                  </Button>
                  <Button
                    size="sm"
                    variant="tertiary"
                    disabled={returnSubmitMutation.isPending}
                    onClick={() => setConfirmReturnSubmit(false)}
                  >
                    取消
                  </Button>
                </div>
              </div>
            )}

            {(workflow.metrics.pendingReviewReturnCount ?? 0) > 0 && (
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3 text-size-caption">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">税局预填数比对</span>
                  <span className={pendingPrefillCount > 0 ? 'text-warning' : 'text-success'}>
                    {pendingPrefillCount > 0
                      ? `还有 ${pendingPrefillCount} 张待比对，完成后才能复核通过`
                      : '已全部比对通过，可以继续复核审批'}
                  </span>
                </div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  请到电子税务局打开对应申报表，把“本期应补（退）税额”填到下面；税局页面确实没有预填数时，可勾选“平台无预填、已人工核对”并填写核对说明。差额超过
                  0.01 元会提示不一致，未比对通过前不能复核通过。
                </p>
                {prefillQ.isLoading ? (
                  <p className="mt-2 text-muted-foreground">正在读取待审批申报表…</p>
                ) : prefillQ.data && prefillQ.data.items.length > 0 ? (
                  <div className="mt-2 space-y-2">
                    {prefillQ.data.items.map((item) => (
                      <div
                        key={item.returnId}
                        className="rounded-md border border-line-container bg-background p-2"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{item.formName}</span>
                          <span className="text-muted-foreground">
                            {item.taxTypeName} · {item.period}
                          </span>
                          <span className="text-muted-foreground">
                            应纳税额 ¥{item.taxAmount ?? '0.00'}
                          </span>
                          <span className={item.reconcileOk ? 'text-success' : 'text-warning'}>
                            {item.reconcileOk
                              ? item.reconcile?.mode === 'manual_attest'
                                ? '已人工核对'
                                : `已比对通过（税局预填 ¥${((item.reconcile?.platformAmountCents ?? 0) / 100).toFixed(2)}）`
                              : item.reconcile
                                ? `比对不一致（系统 ¥${((item.reconcile.systemAmountCents ?? 0) / 100).toFixed(2)}，税局 ¥${((item.reconcile.platformAmountCents ?? 0) / 100).toFixed(2)}）`
                                : '未比对'}
                          </span>
                          {!item.reconcileOk && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setPrefillOpenId(item.returnId)
                                setPrefillAmount('')
                                setPrefillManual(false)
                                setPrefillNote('')
                              }}
                            >
                              填写预填比对
                            </Button>
                          )}
                        </div>
                        {prefillOpenId === item.returnId && (
                          <div className="mt-2 space-y-2 rounded border border-line-container p-2">
                            <label className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={prefillManual}
                                onChange={(e) => setPrefillManual(e.target.checked)}
                              />
                              平台无预填，已人工核对
                            </label>
                            {prefillManual ? (
                              <Input
                                className={`${field} w-full`}
                                placeholder="核对说明（至少 4 个字，如：税局页面无预填，已对照申报表核对）"
                                value={prefillNote}
                                onChange={(e) => setPrefillNote(e.target.value)}
                              />
                            ) : (
                              <Input
                                className={`${field} w-full`}
                                inputMode="decimal"
                                placeholder={`税局预填应纳税额（元），例如 ${item.taxAmount ?? '0.00'}`}
                                value={prefillAmount}
                                onChange={(e) => setPrefillAmount(e.target.value)}
                              />
                            )}
                            <div className="flex flex-wrap gap-2">
                              <Button
                                size="sm"
                                disabled={prefillMutation.isPending}
                                onClick={() => prefillMutation.mutate(item.returnId)}
                              >
                                {prefillMutation.isPending ? '正在保存…' : '保存预填比对'}
                              </Button>
                              <Button
                                size="sm"
                                variant="tertiary"
                                disabled={prefillMutation.isPending}
                                onClick={() => setPrefillOpenId(null)}
                              >
                                取消
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-muted-foreground">当前没有待预填比对的申报表。</p>
                )}
              </div>
            )}

            {approvedReturnCount > 0 && (
              <div className="rounded-lg border border-line-container p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-medium">
                    <Rocket className="h-4 w-4 text-primary" />
                    正式报送（用户确认后执行）
                  </div>
                  <span className="text-size-caption text-muted-foreground">
                    已复核通过 {approvedReturnCount} 张，满足条件 {officialQ.data?.readyCount ?? 0}{' '}
                    张
                  </span>
                </div>
                <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                  只有自动复核、税局预填比对和电子税务局页面步骤脚本都通过，才会正式报送；系统不会自动报送，也不会自动扣款。
                </p>
                {officialQ.isLoading ? (
                  <p className="mt-2 text-muted-foreground">正在检查正式报送条件…</p>
                ) : officialQ.isError ? (
                  <p className="mt-2 text-destructive">
                    正式报送条件读取失败，请稍后重试：{toUserFriendlyMessage(officialQ.error)}
                  </p>
                ) : (officialQ.data?.items.length ?? 0) === 0 ? (
                  <p className="mt-2 text-muted-foreground">当前没有待正式报送的申报表。</p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {officialQ.data!.items.map((item) => (
                      <div
                        key={item.returnId}
                        className="flex flex-wrap items-center justify-between gap-2 rounded border border-line-container px-2.5 py-2 text-size-caption"
                      >
                        <div>
                          <div className="font-medium">
                            {item.formName} · {item.period}
                          </div>
                          <div className="mt-0.5 text-muted-foreground">
                            {item.taxTypeName} · 应纳税额 ¥{item.taxAmount ?? '0.00'}
                          </div>
                        </div>
                        <span className={item.ready ? 'text-success' : 'text-warning'}>
                          {item.ready
                            ? '满足条件，可正式报送'
                            : `暂不能报送：${item.message ?? '条件未满足'}`}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {(officialQ.data?.readyCount ?? 0) === 0 &&
                  !officialQ.isLoading &&
                  !officialQ.isError && (
                    <p className="mt-2 text-size-caption text-warning">
                      当前没有满足正式报送条件的申报表；请先按上方原因补齐（常见是尚未在「税务申报」页完成电子税务局页面步骤校准）。
                    </p>
                  )}
                {(officialQ.data?.readyCount ?? 0) > 0 && !confirmOfficial && (
                  <div className="mt-3">
                    <Button
                      size="sm"
                      disabled={officialQ.isFetching}
                      onClick={() => {
                        setConfirmOfficial(true)
                        setOfficialChecked(false)
                      }}
                    >
                      <Rocket className="h-3.5 w-3.5" />
                      核对并确认正式报送
                    </Button>
                  </div>
                )}
                {confirmOfficial && (
                  <div className="mt-3 rounded-lg border border-warning/40 bg-warning/5 p-3 text-size-caption">
                    <p className="font-medium">确认向电子税务局正式报送？</p>
                    <ul className="mt-1.5 space-y-1 pl-5 leading-relaxed text-muted-foreground">
                      {(officialQ.data?.items ?? [])
                        .filter((item) => item.ready)
                        .map((item) => (
                          <li key={item.returnId} className="list-disc">
                            {item.formName}（{item.taxTypeName}，所属期 {item.period}，应纳税额 ¥
                            {item.taxAmount ?? '0.00'}）
                          </li>
                        ))}
                    </ul>
                    <p className="mt-2 leading-relaxed text-muted-foreground">
                      正式报送会向电子税务局提交申报，提交成功后不能当作草稿撤回；本操作不会自动扣款，缴款仍需另行确认。
                    </p>
                    <label className="mt-2 flex items-start gap-2 leading-relaxed">
                      <input
                        type="checkbox"
                        className="mt-0.5"
                        checked={officialChecked}
                        onChange={(e) => setOfficialChecked(e.target.checked)}
                      />
                      我已核对上述申报表、所属期和应纳税额，确认正式报送
                    </label>
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={!officialChecked || officialMutation.isPending}
                        onClick={() => officialMutation.mutate()}
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        {officialMutation.isPending ? '正在正式报送…' : '确认正式报送'}
                      </Button>
                      <Button
                        size="sm"
                        variant="tertiary"
                        disabled={officialMutation.isPending}
                        onClick={() => {
                          setConfirmOfficial(false)
                          setOfficialChecked(false)
                        }}
                      >
                        取消
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {officialResult && (
              <div className="rounded-lg border border-line-container bg-muted/20 p-3 text-size-caption">
                <div className="font-medium">正式报送结果</div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  成功 {officialResult.succeeded} 张 · 失败 {officialResult.failed} 张 · 未执行{' '}
                  {officialResult.skipped.length} 张 · 剩余 {officialResult.remaining} 张
                </p>
                {officialResult.results.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-5 leading-relaxed">
                    {officialResult.results.map((item) => (
                      <li
                        key={item.returnId}
                        className={
                          item.ok ? 'list-disc text-success' : 'list-disc text-destructive'
                        }
                      >
                        {item.ok
                          ? `报送成功${item.officialRef ? `，回执号 ${item.officialRef}` : ''}${item.summary ? `（${item.summary}）` : ''}`
                          : `报送失败：${item.message ?? item.code ?? '请稍后核对申报状态'}`}
                      </li>
                    ))}
                  </ul>
                )}
                {officialResult.skipped.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-5 leading-relaxed text-warning">
                    {officialResult.skipped.map((item) => (
                      <li key={item.returnId} className="list-disc">
                        未报送：{item.formName}，{item.message}
                      </li>
                    ))}
                  </ul>
                )}
                {officialResult.stoppedAt && (
                  <p className="mt-2 leading-relaxed text-destructive">
                    已停止后续报送：{officialResult.stoppedAt.message}
                  </p>
                )}
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  正式报送完成后，请继续核对缴款并保存完税凭证留档；本操作未自动扣款。
                </p>
              </div>
            )}

            {closureQ.data &&
              (closureQ.data.payment.total > 0 ||
                closureQ.data.certificate.total > 0 ||
                closureQ.data.certificate.archivedCount > 0) && (
                <div ref={closureRef} className="rounded-lg border border-line-container p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-sm font-medium">
                      <Wallet className="h-4 w-4 text-primary" />
                      缴款并归档完税凭证（用户确认后执行）
                    </div>
                    <span className="text-size-caption text-muted-foreground">
                      可缴 {closureQ.data.payment.readyCount} 项 · 合计 ¥
                      {closureQ.data.payment.readyAmount} · 可归档完税凭证{' '}
                      {closureQ.data.certificate.readyCount} 项
                    </span>
                  </div>
                  <p className="mt-1 text-size-caption leading-relaxed text-muted-foreground">
                    系统不会自动发起缴款；只有核对任务和合计金额并勾选确认后才会缴款。缴款失败会立即停止后续任务，避免重复扣款；完税凭证只做查询、下载和归档。
                  </p>

                  <div className="mt-3 rounded-md border border-line-container bg-background p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-size-caption">
                      <span className="font-medium">1. 自动缴款</span>
                      <span className="text-muted-foreground">
                        满足条件 {closureQ.data.payment.readyCount} 项，合计应纳税额 ¥
                        {closureQ.data.payment.readyAmount}
                      </span>
                    </div>
                    {closureQ.data.payment.items.length === 0 ? (
                      <p className="mt-2 text-size-caption text-muted-foreground">
                        当前没有待缴款任务。
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {closureQ.data.payment.items.map((item) => (
                          <div
                            key={item.taskId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-line-container px-2.5 py-2 text-size-caption"
                          >
                            <div>
                              <div className="font-medium">
                                {item.taxTypeName} · {item.period}
                              </div>
                              <div className="mt-0.5 text-muted-foreground">
                                应纳税额 ¥{item.taxAmount ?? '0.00'}
                                {item.paidAmount && Number(item.paidAmount) > 0
                                  ? ` · 已登记已缴 ¥${item.paidAmount}`
                                  : ''}
                              </div>
                            </div>
                            <span className={item.ready ? 'text-success' : 'text-warning'}>
                              {item.ready
                                ? `满足条件，可缴款 ¥${item.taxAmount ?? '0.00'}`
                                : `暂不能缴款：${item.message ?? '条件未满足'}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {closureQ.data.payment.readyCount === 0 &&
                      closureQ.data.payment.items.length > 0 && (
                        <p className="mt-2 text-size-caption text-warning">
                          当前没有满足自动缴款条件的任务；请先按上方原因处理（常见为缴款脚本未校准、已部分缴款或上次缴款结果待核对）。
                        </p>
                      )}
                    {closureQ.data.payment.readyCount > 0 && !confirmPayment && (
                      <div className="mt-3">
                        <Button
                          size="sm"
                          disabled={closureQ.isFetching || paymentMutation.isPending}
                          onClick={() => {
                            setConfirmPayment(true)
                            setPaymentChecked(false)
                          }}
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          核对并确认缴款
                        </Button>
                      </div>
                    )}
                    {confirmPayment && (
                      <div className="mt-3 rounded-lg border border-warning/40 bg-warning/5 p-3 text-size-caption">
                        <p className="font-medium">确认执行自动缴款？</p>
                        <ul className="mt-1.5 space-y-1 pl-5 leading-relaxed text-muted-foreground">
                          {closureQ.data.payment.items
                            .filter((item) => item.ready)
                            .map((item) => (
                              <li key={item.taskId} className="list-disc">
                                {item.taxTypeName}（所属期 {item.period}，应纳税额 ¥
                                {item.taxAmount ?? '0.00'}）
                              </li>
                            ))}
                        </ul>
                        <p className="mt-2 font-medium text-warning">
                          本批合计缴款金额：¥{closureQ.data.payment.readyAmount}
                        </p>
                        <p className="mt-1 leading-relaxed text-muted-foreground">
                          确认后会打开电子税务局按脚本执行缴款；一旦进入缴款阶段失败，会标记为结果不确定并停止后续任务，禁止自动重试，请先到电子税务局核对缴款记录和税票。
                        </p>
                        <label className="mt-2 flex items-start gap-2 leading-relaxed">
                          <input
                            type="checkbox"
                            className="mt-0.5"
                            checked={paymentChecked}
                            onChange={(e) => setPaymentChecked(e.target.checked)}
                          />
                          我已核对上述缴款任务、所属期和应纳税额，确认合计缴纳 ¥
                          {closureQ.data.payment.readyAmount}
                        </label>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Button
                            size="sm"
                            disabled={!paymentChecked || paymentMutation.isPending}
                            onClick={() => paymentMutation.mutate()}
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            {paymentMutation.isPending ? '正在缴款…' : '确认缴款'}
                          </Button>
                          <Button
                            size="sm"
                            variant="tertiary"
                            disabled={paymentMutation.isPending}
                            onClick={() => {
                              setConfirmPayment(false)
                              setPaymentChecked(false)
                            }}
                          >
                            取消
                          </Button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 rounded-md border border-line-container bg-background p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-size-caption">
                      <span className="font-medium">2. 完税凭证归档</span>
                      <span className="text-muted-foreground">
                        可自动取回 {closureQ.data.certificate.readyCount} 项 · 已归档{' '}
                        {closureQ.data.certificate.archivedCount} 项
                      </span>
                    </div>
                    {closureQ.data.certificate.items.length === 0 ? (
                      <p className="mt-2 text-size-caption text-muted-foreground">
                        {closureQ.data.certificate.archivedCount > 0
                          ? '已缴款任务的完税凭证均已归档。'
                          : '暂无已缴款任务需要取回完税凭证；完成缴款后会自动出现。'}
                      </p>
                    ) : (
                      <div className="mt-2 space-y-2">
                        {closureQ.data.certificate.items.map((item) => (
                          <div
                            key={item.taskId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded border border-line-container px-2.5 py-2 text-size-caption"
                          >
                            <div>
                              <div className="font-medium">
                                {item.taxTypeName} · {item.period}
                              </div>
                              <div className="mt-0.5 text-muted-foreground">
                                应纳税额 ¥{item.taxAmount ?? '0.00'} · 已缴 ¥
                                {item.paidAmount ?? '0.00'}
                              </div>
                            </div>
                            <span className={item.ready ? 'text-success' : 'text-warning'}>
                              {item.ready
                                ? '满足条件，可自动取回并归档'
                                : `暂不能取回：${item.message ?? '条件未满足'}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                    {closureQ.data.certificate.readyCount > 0 && (
                      <div className="mt-3">
                        <Button
                          size="sm"
                          disabled={closureQ.isFetching || certificateMutation.isPending}
                          onClick={() => certificateMutation.mutate()}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {certificateMutation.isPending
                            ? '正在取回并归档…'
                            : 'AI 取回并归档完税凭证'}
                        </Button>
                        <p className="mt-1.5 text-size-caption text-muted-foreground">
                          只查询、下载官方完税证明并归档，不会触发缴款或申报提交。
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

            {paymentResult && (
              <div className="rounded-lg border border-line-container bg-muted/20 p-3 text-size-caption">
                <div className="font-medium">自动缴款结果</div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  成功 {paymentResult.succeeded} 项 · 失败 {paymentResult.failed} 项 · 未执行{' '}
                  {paymentResult.skipped.length} 项 · 剩余 {paymentResult.remaining} 项 · 本批合计 ¥
                  {paymentResult.expectedTotalTaxAmount}
                </p>
                {paymentResult.results.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-5 leading-relaxed">
                    {paymentResult.results.map((item) => (
                      <li
                        key={item.taskId}
                        className={
                          item.ok ? 'list-disc text-success' : 'list-disc text-destructive'
                        }
                      >
                        {item.ok
                          ? `缴款成功，实缴 ¥${item.paidAmount ?? '0.00'}${item.officialRef ? `，回执号 ${item.officialRef}` : ''}${item.paymentVoucherWarning ? `（${item.paymentVoucherWarning}）` : ''}`
                          : `缴款失败：${item.message ?? item.code ?? '请到电子税务局核对状态'}`}
                      </li>
                    ))}
                  </ul>
                )}
                {paymentResult.skipped.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-5 leading-relaxed text-warning">
                    {paymentResult.skipped.map((item) => (
                      <li key={item.taskId} className="list-disc">
                        未缴款：{item.taxType} {item.period}，{item.message}
                      </li>
                    ))}
                  </ul>
                )}
                {paymentResult.stoppedAt && (
                  <p className="mt-2 leading-relaxed text-destructive">
                    已停止后续缴款：{paymentResult.stoppedAt.message}
                  </p>
                )}
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  缴款成功后请继续检查下方完税凭证；若提示结果不确定，请先到电子税务局人工核对，不要重复缴款。
                </p>
              </div>
            )}

            {certificateResult && (
              <div className="rounded-lg border border-line-container bg-muted/20 p-3 text-size-caption">
                <div className="font-medium">完税凭证归档结果</div>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  成功 {certificateResult.succeeded} 项 · 失败 {certificateResult.failed} 项 ·
                  未执行 {certificateResult.skipped.length} 项
                </p>
                {certificateResult.results.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-5 leading-relaxed">
                    {certificateResult.results.map((item) => (
                      <li
                        key={item.taskId}
                        className={
                          item.ok ? 'list-disc text-success' : 'list-disc text-destructive'
                        }
                      >
                        {item.ok
                          ? `完税凭证已取回归档${item.officialRef ? `，凭证号 ${item.officialRef}` : ''}${item.attachmentWarning ? `（${item.attachmentWarning}）` : ''}`
                          : `取回失败：${item.message ?? item.code ?? '请稍后重试'}`}
                      </li>
                    ))}
                  </ul>
                )}
                {certificateResult.skipped.length > 0 && (
                  <ul className="mt-2 space-y-1 pl-5 leading-relaxed text-warning">
                    {certificateResult.skipped.map((item) => (
                      <li key={item.taskId} className="list-disc">
                        未取回：{item.taxType} {item.period}，{item.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {confirmReturnApprove && (
              <div className="rounded-lg border border-warning/40 bg-warning/5 p-3 text-size-caption">
                <p className="font-medium">确认复核通过？</p>
                <p className="mt-1 leading-relaxed text-muted-foreground">
                  将把本期已提交复核的 {workflow.metrics.pendingReviewReturnCount ?? 0}{' '}
                  张申报表逐张执行自动复核并标记为复核通过。通过后才能到「税务申报」页正式报送；此操作不会自动向税局报送，也不会扣款。
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={!clientId || returnApproveMutation.isPending}
                    onClick={() => returnApproveMutation.mutate()}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {returnApproveMutation.isPending ? '正在审批…' : '确认复核通过'}
                  </Button>
                  <Button
                    size="sm"
                    variant="tertiary"
                    disabled={returnApproveMutation.isPending}
                    onClick={() => setConfirmReturnApprove(false)}
                  >
                    取消
                  </Button>
                </div>
              </div>
            )}

            <div className="rounded-lg border border-line-container p-3">
              <div className="flex items-center gap-1.5 text-sm font-medium">
                <Lightbulb className="h-4 w-4 text-warning" />
                AI 提醒
              </div>
              <ul className="mt-2 space-y-1.5 pl-5 text-size-caption leading-relaxed text-muted-foreground">
                {workflow.insights.map((item) => (
                  <li key={item} className="list-disc">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </Card>

      <Card
        title="票据拍照录入"
        actions={
          <span className="text-size-caption text-muted-foreground">
            拍照或上传 → AI 识别 → 确认保存 → 自动生成草稿凭证
          </span>
        }
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            void handleFile(e.target.files?.[0])
            e.target.value = ''
          }}
        />

        {!activeLedgerId ? (
          <div className="flex flex-col items-start gap-2">
            <Empty text="当前客户还没有账套，请先在「账套」页签创建账套" />
            <AiAssistButton ctx={{ channel: 'list', errorCode: 'fin.no_ledger' }} />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" disabled={scanning} onClick={() => fileInputRef.current?.click()}>
                <Camera className="h-3.5 w-3.5" />
                {scanning ? '正在识别…' : '一键拍照 / 上传票据'}
              </Button>
              {(preview || draft) && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={scanning || saving}
                  onClick={() => {
                    setPreview(null)
                    setDraft(null)
                    setCaptureMessage(null)
                  }}
                >
                  清空重来
                </Button>
              )}
            </div>

            {captureMessage && (
              <div className="rounded-md border border-success/30 bg-success/5 p-2 text-sm text-success">
                {captureMessage}
              </div>
            )}

            {preview && (
              <div className="flex justify-center rounded-md bg-muted/20 p-2">
                <Image
                  src={preview}
                  alt="票据预览"
                  width={640}
                  height={360}
                  unoptimized
                  className="max-h-64 w-auto rounded object-contain"
                />
              </div>
            )}

            {!preview && !draft && (
              <p className="text-size-caption leading-relaxed text-muted-foreground">
                把发票或费用票据平放，避免反光、遮挡和倾斜。识别后会先给你核对，确认无误再保存；同一张发票重复拍照会被系统拦住。
              </p>
            )}

            {draft && (
              <div className="space-y-3 rounded-lg border border-line-container p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium">识别结果，请核对后保存</span>
                  <span className="rounded bg-muted px-1.5 py-0.5 text-size-caption text-muted-foreground">
                    置信度 {draft.confidence}%
                  </span>
                  {!draft.looksLikeInvoice && (
                    <span className="rounded bg-warning/10 px-1.5 py-0.5 text-size-caption text-warning">
                      可能不是发票
                    </span>
                  )}
                </div>

                {draft.warnings.length > 0 && (
                  <div className="rounded-md border border-warning/30 bg-warning/5 p-2">
                    <div className="flex items-center gap-1 text-size-caption font-medium text-warning">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      需要核对
                    </div>
                    <ul className="mt-1 space-y-1 pl-4 text-size-caption text-muted-foreground">
                      {draft.warnings.map((w) => (
                        <li key={w} className="list-disc">
                          {w}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  <label className="text-size-caption text-muted-foreground">
                    发票方向
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={draft.direction}
                      onChange={(e) =>
                        updateDraft('direction', e.target.value as InvoiceDraft['direction'])
                      }
                    >
                      <option value="input">进项（公司收到的票）</option>
                      <option value="output">销项（公司开出的票）</option>
                    </NativeSelect>
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    发票类型
                    <NativeSelect
                      className={`${field} mt-1 w-full`}
                      value={draft.invoiceType}
                      onChange={(e) =>
                        updateDraft('invoiceType', e.target.value as InvoiceDraft['invoiceType'])
                      }
                    >
                      <option value="general">普通发票</option>
                      <option value="electronic">电子普通发票</option>
                      <option value="special">增值税专用发票</option>
                      <option value="electronic_special">电子专用发票</option>
                    </NativeSelect>
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    发票号码
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.invoiceNo}
                      onChange={(e) => updateDraft('invoiceNo', e.target.value)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    开票日期
                    <Input
                      className={`${field} mt-1 w-full`}
                      type="date"
                      value={draft.invoiceDate}
                      onChange={(e) => {
                        updateDraft('invoiceDate', e.target.value)
                        updateDraft('period', e.target.value.slice(0, 7))
                      }}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    不含税金额
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.amountExclTax}
                      onChange={(e) => updateDraft('amountExclTax', e.target.value)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    税率（%）
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={String(Number(draft.taxRate) * 100)}
                      onChange={(e) => {
                        const n = Number(e.target.value)
                        updateDraft('taxRate', (Number.isFinite(n) ? n / 100 : 0).toFixed(4))
                      }}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    税额
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.taxAmount}
                      onChange={(e) => updateDraft('taxAmount', e.target.value)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    价税合计
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.totalAmount}
                      onChange={(e) => updateDraft('totalAmount', e.target.value)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    销售方名称
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.sellerName ?? ''}
                      onChange={(e) => updateDraft('sellerName', e.target.value || null)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    销售方税号
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.sellerTaxNo ?? ''}
                      onChange={(e) => updateDraft('sellerTaxNo', e.target.value || null)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    购买方名称
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.buyerName ?? ''}
                      onChange={(e) => updateDraft('buyerName', e.target.value || null)}
                    />
                  </label>
                  <label className="text-size-caption text-muted-foreground">
                    购买方税号
                    <Input
                      className={`${field} mt-1 w-full`}
                      value={draft.buyerTaxNo ?? ''}
                      onChange={(e) => updateDraft('buyerTaxNo', e.target.value || null)}
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    disabled={saving || !draft.invoiceNo.trim() || !draft.invoiceDate}
                    onClick={() => saveMutation.mutate(draft)}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? '正在保存…' : '确认保存并生成草稿凭证'}
                  </Button>
                  <span className="text-size-caption text-muted-foreground">
                    保存后会写入发票台账并生成草稿凭证，不会自动过账或自动申报。
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
