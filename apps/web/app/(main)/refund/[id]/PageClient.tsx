// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toFriendlyOr } from '@ihui/shared/utils/error-messages'
import { createDateFormatter, makeDateFormatter } from '@/lib/date-format'

import { useParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useLocale, useTranslations } from 'next-intl'
import { ArrowLeft, RotateCcw, Clock, CheckCircle, XCircle, Wallet } from 'lucide-react'

import { fetchApi } from '@/lib/api'
import { createCurrencyFormatter } from '@/lib/format'
import { loadRefundDetail, REFUND_FALLBACK_PAGE_SIZE } from '@/lib/refund-detail'
import { Loading, Card, CardContent } from '@ihui/ui-react'
import { cn } from '@/lib/utils'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface RefundDetail {
  id: string
  orderId: string
  orderType: string
  orderNo: string
  userId: string
  reason: string | null
  refundAmount: string
  refundType: string
  status: string
  applyTime: string | null
  processTime: string | null
  completeTime: string | null
  processMessage: string | null
  handleMessage: string | null
  createdAt: string
  updatedAt: string
}

interface AuditRecord {
  id: string
  refundId: string
  auditorId: string
  action: string
  reason: string | null
  createdAt: string
}

interface RefundFullData {
  refund: RefundDetail
  order: unknown | null
  auditRecords: AuditRecord[]
  /** W-03:详情端点 404 时由列表降级补齐;页面必须显式提示,不许静默 */
  degraded?: boolean
}

interface RefundListData {
  list: RefundDetail[]
  total: number
}

const STATUS_CONFIG: Record<string, { labelKey: string; icon: typeof Clock; cls: string }> = {
  pending: {
    labelKey: 'status.pending',
    icon: Clock,
    cls: 'bg-amber-500/10 text-amber-600 dark:text-amber-500',
  },
  approved: {
    labelKey: 'status.approved',
    icon: CheckCircle,
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
  },
  rejected: {
    labelKey: 'status.rejected',
    icon: XCircle,
    cls: 'bg-destructive/10 text-destructive',
  },
  completed: {
    labelKey: 'status.completed',
    icon: Wallet,
    cls: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-500',
  },
}

const PENDING_CLS = 'bg-amber-500/10 text-amber-600 dark:text-amber-500'

export default function RefundDetailPage() {
  const params = useParams<{ id: string }>()
  const locale = useLocale()
  const t = useTranslations('refundDetailPage')
  const tc = useTranslations('common')
  // 登录态门:未就绪/未登录不发注定 401 的请求,改显登录引导
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['refund', params.id],
    queryFn: async (): Promise<RefundFullData> => {
      // W-03:仅详情 404 才允许列表降级;5xx/401/网络错误原样抛出,不再静默兜底
      // 详情成功时必须整份透传,order / auditRecords 不能在此被丢成空值
      const full: { data: RefundFullData | null } = { data: null }
      const loaded = await loadRefundDetail<RefundDetail>({
        id: params.id,
        notFoundMessage: t('notFound'),
        detail: async (id) => {
          const r = await fetchApi<RefundFullData>(`/api/refunds/${id}`)
          if (!r.success) return { ok: false, status: r.status, error: r.error }
          full.data = r.data
          return { ok: true, data: r.data }
        },
        list: async (page) => {
          const r = await fetchApi<RefundListData>(
            `/api/refunds/me?page=${page}&pageSize=${REFUND_FALLBACK_PAGE_SIZE}`,
          )
          if (!r.success || !r.data) return { ok: false, error: r.error }
          return {
            ok: true,
            data: { list: r.data.list ?? [], total: r.data.total ?? 0 },
          }
        },
      })
      // 详情成功:原样返回(含订单与审核记录);只有 404 降级路径才只剩退款主体
      if (full.data) return full.data
      return {
        refund: loaded.refund,
        order: null,
        auditRecords: [],
        degraded: loaded.degraded,
      }
    },
    enabled: allow && !!params.id,
  })

  const dateFmt = createDateFormatter(locale, 'yearMonthDayTime')
  const fmt = makeDateFormatter(dateFmt)
  const currencyFmt = createCurrencyFormatter()

  const refund = data?.refund
  const auditRecords = data?.auditRecords ?? []
  const statusKey = refund ? (STATUS_CONFIG[refund.status] ?? STATUS_CONFIG.pending) : null
  const StatusIcon = statusKey?.icon

  if (!ready) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }

  if (!allow) {
    return <AuthGatePrompt message={tGate('loginRequired')} />
  }

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )
  }

  if (error || !refund) {
    return (
      <div className="mx-auto w-full max-w-3xl space-y-4">
        <Link
          href="/refund"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('back')}
        </Link>
        <ErrorState
          message={error ? tc('loadFailed') : t('notFound')}
          hint={toFriendlyOr(error, undefined)}
          onRetry={error ? () => void refetch() : undefined}
          retryLabel={tc('retry')}
        />
      </div>
    )
  }

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-3xl space-y-4">
      <Link
        href="/refund"
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('back')}
      </Link>

      <div className="space-y-1">
        <h1 className="flex items-center gap-2 page-title">
          <RotateCcw className="h-6 w-6 text-primary" />
          {t('title')}
        </h1>
        <p className="font-mono text-body text-muted-foreground">{refund.orderNo}</p>
      </div>

      {statusKey && StatusIcon && (
        <div
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-body font-medium',
            statusKey.cls,
          )}
        >
          <StatusIcon className="h-4 w-4" />
          {t(statusKey.labelKey)}
        </div>
      )}

      {data?.degraded && (
        <div className="rounded-lg bg-amber-500/10 p-3 text-body text-amber-700 dark:text-amber-500">
          {t('degradedNotice')}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <dl className="space-y-2">
            <Row label={t('fields.refundNo')} value={refund.id} mono />
            <Row label={t('fields.orderNo')} value={refund.orderNo} mono />
            <Row label={t('fields.orderType')} value={refund.orderType} />
            <Row
              label={t('fields.refundAmount')}
              value={
                <span className="font-semibold text-primary">
                  {currencyFmt.format(Number(refund.refundAmount))}
                </span>
              }
            />
            <Row
              label={t('fields.refundType')}
              value={
                refund.refundType === 'original' ? t('refundType.original') : refund.refundType
              }
            />
            <Row label={t('fields.applyTime')} value={fmt(refund.applyTime ?? refund.createdAt)} />
            <Row label={t('fields.processTime')} value={fmt(refund.processTime)} />
            <Row label={t('fields.completeTime')} value={fmt(refund.completeTime)} />
            {refund.reason && <Row label={t('fields.reason')} value={refund.reason} />}
            {refund.processMessage && (
              <Row label={t('fields.processMessage')} value={refund.processMessage} />
            )}
            {refund.handleMessage && (
              <Row label={t('fields.handleMessage')} value={refund.handleMessage} />
            )}
          </dl>
        </CardContent>
      </Card>

      {auditRecords.length > 0 && (
        <div className="space-y-3">
          <h2 className="section-title">{t('auditRecords')}</h2>
          <div className="space-y-2">
            {auditRecords.map((record: AuditRecord) => {
              const cfg =
                record.action === 'approve'
                  ? STATUS_CONFIG.approved
                  : record.action === 'reject'
                    ? STATUS_CONFIG.rejected
                    : (STATUS_CONFIG.pending ?? null)
              const RecIcon = cfg?.icon
              return (
                <div key={record.id} className="flex items-start gap-3 rounded-lg p-3">
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                      cfg?.cls ?? PENDING_CLS,
                    )}
                  >
                    {RecIcon && <RecIcon className="h-4 w-4" />}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-body font-medium">
                        {record.action === 'approve'
                          ? t('auditAction.approve')
                          : record.action === 'reject'
                            ? t('auditAction.reject')
                            : record.action}
                      </span>
                      <span className="text-label text-muted-foreground">
                        {fmt(record.createdAt)}
                      </span>
                    </div>
                    {record.reason && (
                      <p className="text-body text-muted-foreground">{record.reason}</p>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

function Row({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex justify-between px-4 py-3 text-body">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={cn('text-right', mono && 'font-mono text-label')}>{value}</dd>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
