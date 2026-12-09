// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// i18n-content-exempt-file: 管理员内部线索台账单语言交付(中文),豁免至 2027-06-30

'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { Button, Card, CardContent, CardHeader, CardTitle } from '@ihui/ui-react'
import { BackButton } from '@/components/common'
import { apiOrThrow } from '@/lib/api'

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

const STATUS_LABEL = ['待跟进', '已联系', '已签约', '已放弃']

function formatTime(value: string) {
  try {
    return new Intl.DateTimeFormat('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(value))
  } catch {
    return value
  }
}

/**
 * 企业版询价线索台账（管理员）。
 * 线索躺在库里没人看等于没收到——这个页面就是销售每天开工要打开的排队板。
 */
export default function AdminVipEnterpriseLeadsPage() {
  const [page, setPage] = useState(1)
  const queryClient = useQueryClient()

  const { data, isLoading, error } = useQuery({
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
    <div className="mx-auto w-full max-w-3xl space-y-4 p-4">
      <BackButton />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle>企业版询价线索</CardTitle>
          <div className="font-[weight:inherit] text-body text-text-secondary">共 {data?.total ?? 0} 条</div>
        </CardHeader>
        <CardContent className="space-y-3">
          {isLoading ? (
            <div className="font-[weight:inherit] flex items-center gap-2 text-body text-text-secondary">
              <Loader2 className="h-4 w-4 animate-spin" />
              读取中
            </div>
          ) : error ? (
            <div className="font-[weight:inherit] text-body text-danger">{(error as Error).message}</div>
          ) : (data?.items.length ?? 0) === 0 ? (
            <div className="font-[weight:inherit] py-6 text-center text-body text-text-secondary">
              还没有线索。企业版询价页上线后，客户留资会排在这里。
            </div>
          ) : (
            data?.items.map((lead) => (
              <div
                key={lead.id}
                className="space-y-2 rounded-lg border border-stroke-default p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{lead.companyName}</span>
                  <span className="font-[weight:inherit] rounded-md bg-muted px-2 py-0.5 text-label text-text-secondary">
                    {STATUS_LABEL[lead.status] ?? `状态 ${lead.status}`}
                  </span>
                </div>
                <div className="font-[weight:inherit] text-body text-text-secondary">
                  {lead.contactName} · {lead.contactWay}
                  {lead.seats ? ` · 预计 ${lead.seats} 人` : ''}
                </div>
                {lead.needs ? (
                  <div className="font-[weight:inherit] text-body text-text-medium">{lead.needs}</div>
                ) : null}
                <div className="font-[weight:inherit] flex flex-wrap items-center justify-between gap-2 text-label text-text-medium">
                  <span>
                    {formatTime(lead.createdAt)}
                    {lead.source ? ` · 来源 ${lead.source}` : ''}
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
                        标记{STATUS_LABEL[next]}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>
            ))
          )}

          {totalPages > 1 ? (
            <div className="flex items-center justify-center gap-2 pt-2">
              <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                上一页
              </Button>
              <span className="font-[weight:inherit] text-body text-text-secondary">
                {page} / {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                下一页
              </Button>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
