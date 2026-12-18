// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { Loader2, RefreshCw, Scale, CheckCircle2, Ban, Pencil, Trash2 } from 'lucide-react'

import { apiOrThrow } from '@/lib/api'
import { toast } from '@/components/common'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  Button,
  Badge,
  DocumentImage,
} from '@ihui/ui-react'
import type { ProcurementItem, ProcurementRow, VerificationFull } from '../types'
import { PROC_KEY, VERIFY_TYPE_KEYS } from '../constants'
import { fmtAmount, fmtTime } from '../helpers'
import { StatusBadge } from './status-badge'

export function ReceiptDetailDialog({
  id,
  open,
  onOpenChange,
  onEdit,
  onAction,
}: {
  id: string
  open: boolean
  onOpenChange: (v: boolean) => void
  onEdit: (id: string) => void
  onAction: (kind: 'confirm' | 'void' | 'delete', row: ProcurementRow) => void
}) {
  const t = useTranslations('eduProcurement')
  const qc = useQueryClient()
  const detail = useQuery({
    queryKey: [PROC_KEY, 'detail', id],
    queryFn: () =>
      apiOrThrow<{ procurement: ProcurementRow; items: ProcurementItem[] }>(
        `/api/edu-canteen/procurement/${id}`,
      ),
    enabled: open,
  })

  const verifyMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ procurement: ProcurementRow; verification: VerificationFull }>(
        `/api/edu-canteen/procurement/${id}/ai-verify`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        },
      ),
    onSuccess: (data) => {
      toast.success(
        data.verification.ok
          ? t('detail.reverifyPassed')
          : t('detail.reverifyDiff', {
              count: String(data.verification.differences?.length ?? 0),
            }),
      )
      qc.invalidateQueries({ queryKey: [PROC_KEY] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const arbitrateMut = useMutation({
    mutationFn: () =>
      apiOrThrow<{ procurement: ProcurementRow; verification: VerificationFull }>(
        `/api/edu-canteen/procurement/${id}/ai-arbitrate`,
        { method: 'POST' },
      ),
    onSuccess: (data) => {
      toast.success(
        data.verification.ok ? t('detail.arbitrateDone') : t('detail.arbitrateConflict'),
      )
      qc.invalidateQueries({ queryKey: [PROC_KEY] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const p = detail.data?.procurement
  const items = detail.data?.items ?? []
  const verifications = (p?.aiVerifications ?? []) as unknown as VerificationFull[]
  const editable = p ? p.status !== 'confirmed' && p.status !== 'voided' : false
  const hasImage = p?.receiptImageUrl && p.receiptImageUrl !== '__stored__'
  const busy = verifyMut.isPending || arbitrateMut.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-3">
            <span>{t('detail.title')}</span>
            {p && <StatusBadge status={p.status} />}
          </DialogTitle>
        </DialogHeader>

        {detail.isError ? (
          <div className="space-y-2 py-8 text-center">
            <p className="text-body text-destructive">{t('detail.loadFailed')}</p>
            <Button size="sm" variant="outline" onClick={() => void detail.refetch()}>
              {t('common.retry')}
            </Button>
          </div>
        ) : detail.isLoading || !p ? (
          <div className="flex items-center justify-center py-12 text-muted-foreground">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            {t('common.loading')}
          </div>
        ) : (
          <div className="space-y-5">
            {/* 主信息 */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-md bg-muted/30 p-4 text-body md:grid-cols-3">
              <div>
                <span className="text-muted-foreground">{t('detail.dateLabel')}</span>{' '}
                {p.procurementDate}
              </div>
              <div>
                <span className="text-muted-foreground">{t('detail.supplierLabel')}</span>{' '}
                {p.supplierName ?? '—'}
              </div>
              <div>
                <span className="text-muted-foreground">{t('detail.receiptNoLabel')}</span>{' '}
                {p.receiptNo ?? '—'}
              </div>
              <div>
                <span className="text-muted-foreground">{t('detail.totalLabel')}</span>{' '}
                <span className="font-semibold tabular-nums">{fmtAmount(p.totalAmount)}</span>
              </div>
              <div>
                <span className="text-muted-foreground">{t('detail.itemsLabel')}</span>{' '}
                {t('unit.items', { count: String(p.itemCount) })}
              </div>
              <div>
                <span className="text-muted-foreground">{t('detail.aiLabel')}</span>{' '}
                {t('unit.rounds', { rounds: String(p.aiRounds) })} ·{' '}
                {p.aiConfidence !== null && p.aiConfidence !== undefined
                  ? `${Math.round(p.aiConfidence)}%`
                  : '—'}
              </div>
              {p.confirmedAt && (
                <div>
                  <span className="text-muted-foreground">{t('detail.confirmedAtLabel')}</span>{' '}
                  {fmtTime(p.confirmedAt)}
                </div>
              )}
              <div>
                <span className="text-muted-foreground">{t('detail.createdAtLabel')}</span>{' '}
                {fmtTime(p.createdAt)}
              </div>
              {p.notes && (
                <div className="col-span-2 md:col-span-3">
                  <span className="text-muted-foreground">{t('detail.notesLabel')}</span> {p.notes}
                </div>
              )}
            </div>

            {/* 明细 */}
            <div>
              <h4 className="mb-2 section-title-sm">{t('detail.itemsTitle')}</h4>
              <div className="overflow-x-auto rounded-md">
                <table className="w-full text-body">
                  <thead className="bg-muted/50">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">{t('table.itemName')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('table.category')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('table.quantity')}</th>
                      <th className="px-3 py-2 text-left font-medium">{t('table.unit')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('table.unitPrice')}</th>
                      <th className="px-3 py-2 text-right font-medium">{t('table.subtotal')}</th>
                      <th className="px-3 py-2 text-center font-medium">{t('table.check')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-3 py-5 text-center text-muted-foreground">
                          {t('detail.noItems')}
                        </td>
                      </tr>
                    ) : (
                      items.map((it) => (
                        <tr key={it.id} className="hover:bg-muted/30">
                          <td className="px-3 py-2">{it.itemName}</td>
                          <td className="px-3 py-2 text-muted-foreground">{it.category ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {it.quantity ?? '—'}
                          </td>
                          <td className="px-3 py-2">{it.unit ?? '—'}</td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {it.unitPrice !== null && it.unitPrice !== undefined
                              ? it.unitPrice.toFixed(2)
                              : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-medium tabular-nums">
                            {fmtAmount(it.amount)}
                          </td>
                          <td className="px-3 py-2 text-center">
                            {it.verifyStatus === 'edited' ? (
                              <Badge variant="outline">{t('badge.manual')}</Badge>
                            ) : (
                              <Badge variant="secondary">AI</Badge>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* AI 核对记录 */}
            {verifications.length > 0 && (
              <div>
                <h4 className="mb-2 section-title-sm">
                  {t('detail.verifyRecordsTitle', { count: String(verifications.length) })}
                </h4>
                <div className="space-y-2">
                  {verifications.map((v) => {
                    const typeKey = VERIFY_TYPE_KEYS[v.type]
                    return (
                      <div key={`${v.round}-${v.at}`} className="rounded-md p-3 text-body">
                        <div className="mb-1 flex flex-wrap items-center gap-2">
                          <span className="font-medium">{typeKey ? t(typeKey) : v.type}</span>
                          {v.ok ? (
                            <Badge className="bg-emerald-600">{t('badge.passed')}</Badge>
                          ) : (
                            <Badge variant="destructive">
                              {v.error ? t('badge.failed') : t('badge.differed')}
                            </Badge>
                          )}
                          <span className="text-label text-muted-foreground">
                            {v.model ?? '—'} · {fmtTime(v.at)} · {t('common.confidence')}{' '}
                            {v.confidence !== null && v.confidence !== undefined
                              ? `${Math.round(v.confidence)}%`
                              : '—'}
                          </span>
                        </div>
                        {v.error && <p className="text-label text-destructive">{v.error}</p>}
                        {v.checks && v.checks.length > 0 && (
                          <ul className="space-y-0.5 text-label text-muted-foreground">
                            {v.checks.map((c) => (
                              <li key={c.name} className="flex items-center gap-1.5">
                                {c.passed ? (
                                  <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Ban className="h-3 w-3 text-destructive" />
                                )}
                                {c.name}:{c.detail}
                              </li>
                            ))}
                          </ul>
                        )}
                        {v.differences && v.differences.length > 0 && (
                          <div className="mt-1 space-y-1">
                            {v.differences.map((d) => (
                              <div
                                key={d.field}
                                className="rounded bg-amber-50 px-2 py-1 text-label text-amber-800 dark:bg-amber-950 dark:text-amber-200"
                              >
                                <span className="font-medium">{d.field}</span>: 「{d.previous}」→「
                                {d.current}」
                                {d.resolution && (
                                  <span className="ml-1">
                                    {t('detail.arbitrationNote', { resolution: d.resolution })}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* 小票原图 */}
            {hasImage && (
              <div>
                <h4 className="mb-2 section-title-sm">{t('detail.imageTitle')}</h4>
                <DocumentImage
                  src={p.receiptImageUrl ?? undefined}
                  alt={t('detail.imageAlt')}
                  imageClassName="max-h-96 w-full object-contain"
                />
              </div>
            )}

            {/* 操作 */}
            <DialogFooter className="flex-wrap gap-2">
              {editable && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || !hasImage}
                    onClick={() => verifyMut.mutate()}
                  >
                    <RefreshCw className="h-4 w-4" />
                    {t('detail.reverify')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy || !hasImage}
                    onClick={() => arbitrateMut.mutate()}
                  >
                    <Scale className="h-4 w-4" />
                    {t('detail.arbitrateBtn')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onEdit(p.id)}>
                    <Pencil className="h-4 w-4" />
                    {t('action.edit')}
                  </Button>
                  <Button
                    size="sm"
                    disabled={p.itemCount === 0}
                    onClick={() => onAction('confirm', p)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {t('action.confirm')}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => onAction('void', p)}>
                    <Ban className="h-4 w-4" />
                    {t('action.void')}
                  </Button>
                </>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => onAction('delete', p)}
              >
                <Trash2 className="h-4 w-4" />
                {t('action.delete')}
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/* ─── 台账编辑 Dialog(主信息 + 明细行编辑) ─── */
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
