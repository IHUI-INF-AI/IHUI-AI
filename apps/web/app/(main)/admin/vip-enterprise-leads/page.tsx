// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Loading,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  StatusPill,
} from '@ihui/ui-react'
import { LogPager, PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'
import { apiOrThrow } from '@/lib/api'
import { createDateFormatter } from '@/lib/date-format'

interface EnterpriseLead {
  id: string
  companyName: string
  contactName: string
  contactWay: string
  seats: number | null
  needs: string | null
  source: string | null
  status: number
  createdAt: string
}

interface LeadsPage {
  items: EnterpriseLead[]
  total: number
}

const STATUS_KEYS = ['statusPending', 'statusContacted', 'statusSigned', 'statusDropped']

function formatTime(value: string) {
  try {
    return createDateFormatter('zh-CN', 'yearMonthDayTime').format(new Date(value))
  } catch {
    return value
  }
}

/**
 * 企业版询价线索台账（管理员）。
 * 线索躺在库里没人看等于没收到——这个页面就是销售每天开工要打开的排队板。
 */
export default function AdminVipEnterpriseLeadsPage() {
  const t = useTranslations('admin.vipEnterpriseLeads') as unknown as (
    key: string,
    values?: Record<string, string | number>,
  ) => string
  const statusLabel = (status: number) => {
    const key = STATUS_KEYS[status]
    return key ? t(key) : t('statusUnknown', { status })
  }
  const [page, setPage] = useState(1)
  const queryClient = useQueryClient()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['vip-enterprise-leads', page],
    queryFn: () => apiOrThrow<LeadsPage>(`/api/admin/vip/enterprise/leads?page=${page}&limit=20`),
  })

  const mutation = useMutation({
    mutationFn: (params: { id: string; status: number }) =>
      apiOrThrow<{ updated: boolean }>(`/api/admin/vip/enterprise/leads/${params.id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status: params.status }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['vip-enterprise-leads'] })
    },
  })

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / 20))

  return (
    <PageShell className="space-y-sm">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>{t('title')}</CardTitle>
          <div className="font-[weight:inherit] text-body text-text-secondary">
            {t('total', { total: data?.total ?? 0 })}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-body text-text-secondary">
              <Loading iconOnly size="md" className="h-4 w-4" />
              {t('loading')}
            </div>
          ) : error ? (
            <ErrorState
              dense
              message={t('loadFailed')}
              hint={toUserFriendlyMessage(error)}
              onRetry={() => void refetch()}
            />
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="font-[weight:inherit] py-6 text-center text-body text-text-secondary">
              {t('empty')}
            </div>
          ) : (
            data?.items.map((lead) => (
              <div key={lead.id} className="space-y-2 rounded-lg p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{lead.companyName}</span>
                  <StatusPill className="font-[weight:inherit] rounded-md bg-muted px-2 py-0.5 text-label text-text-secondary">
                    {statusLabel(lead.status)}
                  </StatusPill>
                </div>
                <div className="font-[weight:inherit] text-body text-text-secondary">
                  {lead.contactName} · {lead.contactWay}
                  {lead.seats ? t('seatsEstimate', { seats: lead.seats }) : ''}
                </div>
                {lead.needs ? (
                  <div className="font-[weight:inherit] text-body text-text-medium">
                    {lead.needs}
                  </div>
                ) : null}
                <div className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label text-text-medium">
                  <span>
                    {formatTime(lead.createdAt)}
                    {lead.source ? t('sourceSuffix', { source: lead.source }) : ''}
                  </span>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3].map((next) => (
                      <Button
                        key={next}
                        size="sm"
                        variant="outline"
                        disabled={mutation.isPending || lead.status === next}
                        onClick={() => mutation.mutate({ id: lead.id, status: next })}
                      >
                        {t('markStatus', { status: statusLabel(next) })}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}

          {totalPages > 1 ? (
            <div className="pt-2">
              <LogPager
                summary=""
                page={page}
                totalPages={totalPages}
                onPrev={() => setPage(page - 1)}
                onNext={() => setPage(page + 1)}
                prevLabel={t('prevPage')}
                nextLabel={t('nextPage')}
                pageLabel={`${page} / ${totalPages}`}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </PageShell>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
