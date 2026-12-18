// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE).
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 买家“我的购买”页（2026-11-28 立）：查看已购 Skill、提交退款申请、跟踪审核结果。
// 申请只创建待审记录；真正退款由运营在后台审核通过后执行。
import * as React from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { Button, Textarea } from '@ihui/ui-react'
import Link from 'next/link'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Receipt,
  ShoppingBag,
  Undo2,
  XCircle,
} from 'lucide-react'

import type { SkillMyPurchaseItem } from '@ihui/shared/skills/market'
import { AuthGatePrompt, Empty, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { AiAssistButton } from '@/components/ai/ai-assist'
import { fetchMySkillPurchases, requestSkillRefund } from '@/lib/skills-market-api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { formatPrice } from '@ihui/shared/utils'

const REQUEST_STATUS_KEY: Record<string, string> = {
  pending: 'statusPending',
  approved: 'statusApproved',
  rejected: 'statusRejected',
  cancelled: 'statusCancelled',
}

export default function MySkillPurchasesPage() {
  const t = useTranslations('skillPurchases')
  const locale = useLocale()
  const { allow } = useAuthGate()
  const qc = useQueryClient()
  const [target, setTarget] = React.useState<SkillMyPurchaseItem | null>(null)
  const [reason, setReason] = React.useState('')
  const [banner, setBanner] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const query = useQuery({
    queryKey: ['skills-market', 'my-purchases'],
    queryFn: fetchMySkillPurchases,
    enabled: allow,
  })

  const requestMutation = useMutation({
    mutationFn: (input: { purchaseId: string; reason: string }) =>
      requestSkillRefund(input.purchaseId, input.reason),
    onSuccess: (result) => {
      setTarget(null)
      setReason('')
      setError(null)
      setBanner(
        result.alreadyRequested ? t('bannerAlready') : t('bannerSubmitted'),
      )
      void qc.invalidateQueries({ queryKey: ['skills-market', 'my-purchases'] })
    },
    onError: (e: Error) => setError(e.message),
  })

  const items = query.data?.items ?? []
  const dateFmt = React.useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      }),
    [locale],
  )

  function openRequest(item: SkillMyPurchaseItem) {
    setTarget(item)
    setReason('')
    setError(null)
    setBanner(null)
  }

  return (
    <PageShell className="mx-auto w-full max-w-5xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Receipt className="h-6 w-6 text-primary" />
            <h1 className="page-title">{t('title')}</h1>
          </div>
          <p className="text-label text-muted-foreground">
            {t('subtitle')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-label">
          <Link
            href="/skills/market"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t('backMarket')}
          </Link>
          <Link
            href="/skills/market/earnings"
            className="inline-flex items-center gap-1 text-primary hover:underline"
          >
            {t('earnings')}
          </Link>
        </div>
      </header>

      {banner && (
        <div className="rounded-lg bg-emerald-50 px-4 py-3 text-body text-emerald-800">
          {banner}
        </div>
      )}

      {!allow ? (
        <AuthGatePrompt message={t('authPrompt')} />
      ) : query.isLoading ? (
        <div className="flex items-center justify-center gap-2 rounded-lg py-12 text-body text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('loading')}
        </div>
      ) : query.error ? (
        <ErrorState
          message={(query.error as Error).message || t('loadFailed')}
          onRetry={() => void query.refetch()}
          retryLabel={t('retry')}
        />
      ) : items.length === 0 ? (
        <Empty
          icon={ShoppingBag}
          title={t('emptyTitle')}
          description={t('emptyDesc')}
          action={
            <>
              <Link
                href="/skills/market"
                className="inline-flex items-center gap-1 text-label text-primary hover:underline"
              >
                {t('browseMarket')}
              </Link>
              <AiAssistButton ctx={{ channel: 'list', errorCode: 'skills.purchases_empty' }} />
            </>
          }
        />
      ) : (
        <div className="table-shell">
          <table className="w-full text-body">
            <thead className="bg-muted/50 text-left text-label text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 font-medium">{t('colSkill')}</th>
                <th className="px-4 py-2.5 font-medium">{t('colPrice')}</th>
                <th className="px-4 py-2.5 font-medium">{t('colTime')}</th>
                <th className="px-4 py-2.5 font-medium">{t('colStatus')}</th>
                <th className="px-4 py-2.5 text-right font-medium">{t('colActions')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const request = item.refundRequest
                const requestStatusKey = request ? REQUEST_STATUS_KEY[request.status] : undefined
                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-muted/30 even:bg-muted/20"
                  >
                    <td className="px-4 py-3">
                      <div className="font-medium">{item.skillName}</div>
                      {request && (
                        <div className="mt-1 text-label text-muted-foreground">
                          {requestStatusKey ? t(requestStatusKey) : request.status}
                          {request.reason ? ` · ${request.reason}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium">
                      {formatPrice(item.priceCents)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {dateFmt.format(new Date(item.createdAt))}
                    </td>
                    <td className="px-4 py-3">
                      {item.status === 'refunded' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-label text-slate-700">
                            <CheckCircle2 className="h-3 w-3" />
                            {t('refundedWithAmount', { amount: formatPrice(item.refundAmountCents) })}
                          </span>
                          {item.refundedAt && (
                            <div className="mt-1 text-label text-muted-foreground">
                              {dateFmt.format(new Date(item.refundedAt))}
                            </div>
                          )}
                        </div>
                      ) : request?.status === 'pending' ? (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-label text-amber-700">
                          <Clock className="h-3 w-3" />
                          {t('refundReviewing')}
                        </span>
                      ) : request?.status === 'rejected' ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded bg-red-50 px-2 py-0.5 text-label text-red-700">
                            <XCircle className="h-3 w-3" />
                            {t('requestRejected')}
                          </span>
                          {request.reviewNote && (
                            <div className="mt-1 text-label text-muted-foreground">
                              {t('reviewNote', { note: request.reviewNote })}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="rounded bg-emerald-50 px-2 py-0.5 text-label text-emerald-700">
                          {t('purchased')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.canRequestRefund ? (
                        <Button
                          variant="bare"
                          type="button"
                          onClick={() => openRequest(item)}
                          className="h-auto inline-flex items-center gap-1 rounded-md border border-line-container px-3 py-1.5 text-label font-medium hover:bg-muted/40"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          {request?.status === 'rejected' ? t('reapply') : t('requestRefund')}
                        </Button>
                      ) : (
                        <span className="text-label text-muted-foreground">
                          {request?.status === 'pending'
                            ? t('waitingReview')
                            : item.status === 'refunded'
                              ? t('refunded')
                              : '—'}
                        </span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {target && (
        // 2026-11-28:z-50 → z-modal(低于 AI 面板 z-sticky=990 会被盖住),对齐项目手搓 dialog 惯例
        // (connectors/hooks-manager 同形):role/aria-modal + 遮罩点击关闭
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过取消按钮提供等价交互
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('requestRefund')}
          className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4"
          onClick={() => {
            setTarget(null)
            setError(null)
          }}
        >
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 仅阻止冒泡,避免点击面板内部触发遮罩关闭 */}
          <div
            className="w-full max-w-md rounded-lg border border-line-container bg-background p-5 shadow-elevation-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-title font-semibold">{t('dialogTitle')}</h2>
            <p className="mt-2 text-body text-muted-foreground">
              {t('dialogSummary', { name: target.skillName, price: formatPrice(target.priceCents) })}
            </p>
            <Textarea
              aria-label={t('reasonAria')}
              className="mt-3 min-h-24 w-full rounded-md border border-line-container bg-background px-3 py-2 text-body"
              placeholder={t('reasonPlaceholder')}
              maxLength={500}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            {error && <p className="mt-2 text-body text-destructive">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="xs"
                disabled={requestMutation.isPending}
                onClick={() => {
                  setTarget(null)
                  setError(null)
                }}
              >
                {t('cancel')}
              </Button>
              <Button
                type="button"
                className="inline-flex items-center gap-1 rounded-md bg-cta px-3 py-1.5 text-label font-medium text-cta-foreground disabled:opacity-60"
                disabled={requestMutation.isPending || reason.trim().length < 5}
                onClick={() =>
                  requestMutation.mutate({ purchaseId: target.id, reason: reason.trim() })
                }
              >
                {requestMutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {t('submit')}
              </Button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  )
}
