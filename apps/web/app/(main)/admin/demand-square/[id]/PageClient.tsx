// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'
import { ArrowLeft, CheckCircle2, Trash2, XCircle } from 'lucide-react'

import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { Textarea } from '@/components/form'
import { apiOrThrow } from '@/lib/api'
import { cn } from '@/lib/utils'
import { PageHeader } from '@/components/layout/PageHeader'

import { STATUS_CLASS, STATUS_KEY, fmtDate, fmtPrice } from '../helpers'
import type { DemandRow } from '../types'

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b py-2 last:border-b-0">
      <span className="font-[weight:inherit] shrink-0 text-body text-muted-foreground">
        {label}
      </span>
      <span className="font-[weight:inherit] min-w-0 break-words text-right text-body">
        {value}
      </span>
    </div>
  )
}

export default function DemandSquareDetailPage() {
  const t = useTranslations('admin.demandSquare')
  const tc = useTranslations('common')
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()

  const [reason, setReason] = React.useState('')
  const [confirmDelete, setConfirmDelete] = React.useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'demandSquare', 'detail', params.id],
    queryFn: () => apiOrThrow<{ demand: DemandRow }>(`/api/admin/demand-square/${params.id}`),
  })

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin', 'demandSquare'] })
  }

  const reviewMut = useMutation({
    mutationFn: (action: 'approve' | 'reject') =>
      apiOrThrow(`/api/admin/demand-square/${params.id}/review`, {
        method: 'POST',
        body: JSON.stringify(action === 'reject' ? { action, reason: reason.trim() } : { action }),
      }),
    onSuccess: (_data, action) => {
      toast.success(action === 'approve' ? t('approveSuccess') : t('rejectSuccess'))
      setReason('')
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const statusMut = useMutation({
    mutationFn: (status: 'approved' | 'offline') =>
      apiOrThrow(`/api/admin/demand-square/${params.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      }),
    onSuccess: () => {
      toast.success(t('statusChanged'))
      invalidate()
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const deleteMut = useMutation({
    mutationFn: () => apiOrThrow(`/api/admin/demand-square/${params.id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      router.push('/admin/demand-square')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const demand = data?.demand

  if (isLoading) {
    return (
      <div className="space-y-4 px-4 py-4">
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-48 animate-pulse rounded-lg bg-muted" />
      </div>
    )
  }

  if (error || !demand) {
    return (
      <div className="space-y-4 px-4 py-4">
        <Link
          href="/admin/demand-square"
          className="font-[weight:inherit] inline-flex items-center gap-1 text-body text-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          {tc('back')}
        </Link>
        <p className="font-[weight:inherit] rounded-lg border border-destructive/25 bg-destructive/5 px-3 py-2 text-body text-destructive">
          {error?.message ?? t('empty')}
        </p>
      </div>
    )
  }

  const pending = demand.status === 'pending'

  return (
    <div className="space-y-4 px-4 py-4">
      <Link
        href="/admin/demand-square"
        className="font-[weight:inherit] inline-flex items-center gap-1 text-body text-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <PageHeader
        title={demand.title}
        subtitle={t('detailTitle')}
        actions={
          <Badge className={cn('border-0', STATUS_CLASS[demand.status] ?? 'bg-muted')}>
            {t(STATUS_KEY[demand.status] ?? 'statusPending')}
          </Badge>
        }
      />

      <div className="grid gap-4 min-[1024px]:grid-cols-[2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('description')}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-[weight:inherit] whitespace-pre-wrap text-body leading-6">
              {demand.description?.trim() || t('noDescription')}
            </p>
            {demand.rejectReason && (
              <div className="mt-4 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
                <p className="text-label font-medium text-destructive">{t('rejectTitle')}</p>
                <p className="font-[weight:inherit] mt-1 whitespace-pre-wrap text-body">
                  {demand.rejectReason}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('basicInfo')}</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <Field label={t('colType')} value={demand.type || '-'} />
            <Field
              label={t('colSubmitter')}
              value={
                <span className="font-[weight:inherit] font-mono text-label">
                  {demand.userId || '-'}
                </span>
              }
            />
            <Field label={t('colPrice')} value={fmtPrice(demand.lowestPrice, demand.peakPrice)} />
            <Field label={t('contact')} value={demand.contact || '-'} />
            <Field label={t('colCreatedAt')} value={fmtDate(demand.createdAt)} />
            <Field label={t('reviewedAt')} value={fmtDate(demand.reviewedAt)} />
            <Field label={t('reviewedBy')} value={demand.reviewedBy || '-'} />
          </CardContent>
        </Card>
      </div>

      {pending && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t('review')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                disabled={reviewMut.isPending}
                onClick={() => reviewMut.mutate('approve')}
              >
                <CheckCircle2 className="mr-1 h-4 w-4" />
                {t('approve')}
              </Button>
            </div>
            <Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t('reasonPlaceholder')}
              rows={3}
              maxLength={500}
            />
            <Button
              size="sm"
              variant="destructive"
              disabled={reviewMut.isPending}
              onClick={() => {
                if (!reason.trim()) {
                  toast.error(t('reasonRequired'))
                  return
                }
                reviewMut.mutate('reject')
              }}
            >
              <XCircle className="mr-1 h-4 w-4" />
              {t('reject')}
            </Button>
          </CardContent>
        </Card>
      )}

      {(demand.status === 'approved' || demand.status === 'featured') && (
        <Button
          size="sm"
          variant="outline"
          disabled={statusMut.isPending}
          onClick={() => statusMut.mutate('offline')}
        >
          {t('offline')}
        </Button>
      )}
      {demand.status === 'offline' && (
        <Button
          size="sm"
          variant="outline"
          disabled={statusMut.isPending}
          onClick={() => statusMut.mutate('approved')}
        >
          {t('online')}
        </Button>
      )}

      <div className="border-t pt-4">
        {!confirmDelete ? (
          <Button
            size="sm"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 className="mr-1 h-4 w-4" />
            {tc('delete')}
          </Button>
        ) : (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-destructive/25 bg-destructive/5 p-3">
            <span className="font-[weight:inherit] text-body">{t('deleteConfirm')}</span>
            <Button
              size="sm"
              variant="destructive"
              disabled={deleteMut.isPending}
              onClick={() => deleteMut.mutate()}
            >
              {tc('confirm')}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirmDelete(false)}>
              {tc('cancel')}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
