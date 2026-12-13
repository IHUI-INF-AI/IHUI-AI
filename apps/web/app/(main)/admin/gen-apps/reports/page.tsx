// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, RefreshCw, ShieldOff, Undo2 } from 'lucide-react'
import { toast } from 'sonner'

import { fetchApi } from '@/lib/api'
import { Button, SelectableChip } from '@ihui/ui-react'
import { ListPager, AdminTable } from '@/components/common'
import { useConfirm } from '@/hooks/use-confirm'
import { AdminPageTitle } from '@/components/common/AdminPageTitle'

const PAGE_SIZE = 20

type ReportStatus = 'pending' | 'resolved' | 'all'

interface ReportItem {
  id: string
  appId: string
  appName: string
  shortCode: string
  listed: boolean
  status: string
  reason: string
  reporterName: string | null
  result: { action?: string; note?: string | null; handledAt?: string } | null
  createdAt: string
  finishedAt: string | null
}

interface ReportList {
  items: ReportItem[]
  total: number
}

const STATUS_TABS: Array<{ value: ReportStatus; label: string }> = [
  { value: 'pending', label: '待处置' },
  { value: 'resolved', label: '已处置' },
  { value: 'all', label: '全部' },
]

function fmt(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString('zh-CN', { hour12: false })
}

export default function GenAppReportsPage() {
  const [status, setStatus] = React.useState<ReportStatus>('pending')
  const [page, setPage] = React.useState(1)
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  // 切换「待处置/已处置/全部」后回到第一页，避免停在筛选结果的空页。
  React.useEffect(() => {
    setPage(1)
  }, [status])

  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ['admin', 'gen-app-reports', status, page],
    queryFn: async () => {
      const res = await fetchApi<ReportList>(
        `/api/admin/gen-apps/reports?status=${status}&page=${page}&pageSize=${PAGE_SIZE}`,
      )
      if (!res.success) throw new Error(res.error)
      return res.data as ReportList
    },
    retry: false,
  })

  const resolve = useMutation({
    mutationFn: async (input: {
      reportId: string
      action: 'dismiss' | 'takedown'
      note?: string
    }) => {
      const res = await fetchApi<{ reportId: string; action: string; listed: boolean }>(
        `/api/admin/gen-apps/reports/${input.reportId}/resolve`,
        {
          method: 'POST',
          body: JSON.stringify({ action: input.action, note: input.note }),
        },
      )
      if (!res.success) throw new Error(res.error)
      return res.data
    },
    onSuccess: (result) => {
      toast.success(result.action === 'takedown' ? '已强制下架' : '已驳回举报')
      void qc.invalidateQueries({ queryKey: ['admin', 'gen-app-reports'] })
    },
    onError: (err: Error) => toast.error(err.message || '处置失败'),
  })

  const handleResolve = async (item: ReportItem, action: 'dismiss' | 'takedown') => {
    const ok = await confirm({
      title: action === 'takedown' ? '强制从广场下架？' : '驳回这条举报？',
      description:
        action === 'takedown'
          ? `「${item.appName}」将从应用广场移除，已分享链接仍可访问，应用创建者会收到站内通知。`
          : '举报将被标记为已处置，应用继续保留在广场。',
      confirmText: action === 'takedown' ? '强制下架' : '驳回举报',
      variant: action === 'takedown' ? 'destructive' : 'default',
    })
    if (!ok) return
    resolve.mutate({ reportId: item.id, action })
  }

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6">
      <ConfirmDialogRenderer />

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <AdminPageTitle>应用广场举报</AdminPageTitle>
          <p className="font-[weight:inherit] mt-1 text-body text-slate-500">
            核实用户举报内容，驳回无效举报或强制下架违规应用。下架只影响广场曝光，不删除应用与已分享链接。
          </p>
        </div>
        <Button variant="outline" onClick={() => void refetch()} disabled={isFetching}>
          <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          刷新
        </Button>
      </header>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <SelectableChip
            key={tab.value}
            variant="cta"
            selected={status === tab.value}
            onClick={() => setStatus(tab.value)}
            className="rounded-full px-3.5 text-body"
          >
            {tab.label}
          </SelectableChip>
        ))}
      </div>

      {error ? (
        <div className="font-[weight:inherit] rounded-xl border border-red-200 bg-red-50 p-4 text-body text-red-700">
          举报列表加载失败：{(error as Error).message}
        </div>
      ) : null}

      {isLoading ? (
        <div className="font-[weight:inherit] rounded-xl border border-slate-200 bg-white p-8 text-body text-slate-500">
          加载中…
        </div>
      ) : (data?.items.length ?? 0) === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-slate-300" />
          <p className="font-[weight:inherit] mt-3 text-body text-slate-500">
            当前没有{status === 'pending' ? '待处置' : ''}举报。
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <AdminTable className="font-[weight:inherit] w-full min-w-[640px] text-left text-body">
              <thead className="font-[weight:inherit] bg-slate-50 text-label text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">应用</th>
                  <th className="px-4 py-3 font-medium">举报原因</th>
                  <th className="px-4 py-3 font-medium">举报人 / 时间</th>
                  <th className="px-4 py-3 font-medium">状态</th>
                  <th className="px-4 py-3 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {data?.items.map((item) => (
                  <tr key={item.id} className="align-top">
                    <td className="px-4 py-4">
                      <div className="font-medium text-slate-900">{item.appName}</div>
                      <div className="font-[weight:inherit] mt-1 text-label text-slate-500">
                        短码 {item.shortCode}
                      </div>
                      <div className="font-[weight:inherit] mt-1 text-label text-slate-500">
                        {item.listed ? '广场展示中' : '已不在广场'}
                      </div>
                    </td>
                    <td className="max-w-[220px] px-4 py-4 text-slate-700">
                      {item.reason || '未填写原因'}
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      <div>{item.reporterName ?? '匿名 / 已注销'}</div>
                      <div className="font-[weight:inherit] mt-1 text-label text-slate-500">
                        {fmt(item.createdAt)}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      {item.status === 'pending' ? (
                        <span className="font-[weight:inherit] whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-label text-amber-700">
                          待处置
                        </span>
                      ) : (
                        <span className="font-[weight:inherit] whitespace-nowrap rounded-full bg-emerald-50 px-2.5 py-1 text-label text-emerald-700">
                          {item.result?.action === 'takedown' ? '已下架' : '已驳回'}
                        </span>
                      )}
                      {item.result?.note ? (
                        <div className="font-[weight:inherit] mt-2 text-label text-slate-500">
                          说明：{item.result.note}
                        </div>
                      ) : null}
                    </td>
                    <td className="px-4 py-4">
                      {item.status === 'pending' ? (
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={resolve.isPending}
                            onClick={() => void handleResolve(item, 'dismiss')}
                          >
                            <Undo2 className="mr-1.5 h-3.5 w-3.5" />
                            驳回
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            disabled={resolve.isPending}
                            onClick={() => void handleResolve(item, 'takedown')}
                          >
                            <ShieldOff className="mr-1.5 h-3.5 w-3.5" />
                            下架
                          </Button>
                        </div>
                      ) : (
                        <div className="font-[weight:inherit] text-right text-label text-slate-500">
                          {fmt(item.finishedAt)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </AdminTable>
          </div>
          <ListPager
            summary={`共 ${total} 条`}
            page={page}
            totalPages={totalPages}
            pageLabel={`${page} / ${totalPages}`}
            prevLabel="上一页"
            nextLabel="下一页"
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => Math.min(totalPages, p + 1))}
          />
        </>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
