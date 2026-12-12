// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 技能市场交易后台（2026-11-28 立）。运营内部页面，文案走中文常量，不占多语言包。
// 后端：GET /api/admin/skills-market/purchases、POST .../:id/refund、
// GET /api/admin/skills-market/settlement、GET .../seller-accounts、
// GET .../settlement/payout-manifest（只读参考，不发起转账）。
import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Inbox,
  List,
  Loader2,
  RotateCcw,
  Search,
  Undo2,
  Wallet,
  Users,
} from 'lucide-react'

import { Button } from '@ihui/ui-react'
import { formatPrice } from '@ihui/shared/utils'
import type {
  AdminSkillRefundRequestItem,
  AdminSkillRefundRequestListResponse,
  AdminSkillRefundRequestReviewResponse,
  SkillMarketPurchaseAdminItem,
  SkillMarketPurchaseAdminListResponse,
  SkillMarketSettlementResponse,
  SkillPayoutManifestFlag,
  SkillPayoutManifestResponse,
  SkillPayoutManifestStatus,
  SkillPurchaseRefundResponse,
  SkillSellerAccountFlag,
  SkillSellerAccountsResponse,
} from '@ihui/shared/skills/market'
import { apiOrThrow, fetchRaw } from '@/lib/api'
import { ListPager } from '@/components/common'

import { PAGE_SIZE, STATUS_LABEL, shortId } from './skill-market-shared'
import { SettlementPanel } from './components/settlement-panel'
import { RefundRequestsPanel } from './components/refund-requests-panel'
import { SellerAccountsPanel } from './components/seller-accounts-panel'
import { PayoutManifestPanel } from './components/payout-manifest-panel'

export default function AdminSkillMarketPage() {
  const qc = useQueryClient()
  const [view, setView] = React.useState<
    'purchases' | 'settlement' | 'sellerAccounts' | 'payoutManifest' | 'refundRequests'
  >('purchases')
  const [month, setMonth] = React.useState('')
  const [exporting, setExporting] = React.useState(false)
  const [exportError, setExportError] = React.useState<string | null>(null)
  const [status, setStatus] = React.useState<'all' | 'paid' | 'refunded'>('all')
  const [keywordInput, setKeywordInput] = React.useState('')
  const [keyword, setKeyword] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [requestStatus, setRequestStatus] = React.useState<
    'all' | 'pending' | 'approved' | 'rejected'
  >('pending')
  const [requestPage, setRequestPage] = React.useState(1)
  const [reviewTarget, setReviewTarget] = React.useState<AdminSkillRefundRequestItem | null>(null)
  const [reviewAction, setReviewAction] = React.useState<'approve' | 'reject'>('approve')
  const [reviewNote, setReviewNote] = React.useState('')
  const [reviewError, setReviewError] = React.useState<string | null>(null)
  const [target, setTarget] = React.useState<SkillMarketPurchaseAdminItem | null>(null)
  const [reason, setReason] = React.useState('')
  const [banner, setBanner] = React.useState<string | null>(null)
  const [error, setError] = React.useState<string | null>(null)

  const listQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'purchases', status, page, keyword],
    queryFn: async () => {
      const qs = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) })
      if (status !== 'all') qs.set('status', status)
      if (keyword) qs.set('keyword', keyword)
      return apiOrThrow<SkillMarketPurchaseAdminListResponse>(
        `/api/admin/skills-market/purchases?${qs.toString()}`,
      )
    },
  })

  const settlementQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'settlement', month],
    queryFn: () => {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      return apiOrThrow<SkillMarketSettlementResponse>(`/api/admin/skills-market/settlement${qs}`)
    },
    enabled: view === 'settlement',
  })

  const sellerAccountsQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'seller-accounts', month],
    queryFn: () => {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      return apiOrThrow<SkillSellerAccountsResponse>(
        `/api/admin/skills-market/seller-accounts${qs}`,
      )
    },
    enabled: view === 'sellerAccounts',
  })

  const payoutManifestQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'payout-manifest', month],
    queryFn: () => {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      return apiOrThrow<SkillPayoutManifestResponse>(
        `/api/admin/skills-market/settlement/payout-manifest${qs}`,
      )
    },
    enabled: view === 'payoutManifest',
  })

  const refundRequestsQuery = useQuery({
    queryKey: ['admin', 'skill-market', 'refund-requests', requestStatus, requestPage],
    queryFn: () => {
      const qs = new URLSearchParams({
        page: String(requestPage),
        pageSize: String(PAGE_SIZE),
      })
      if (requestStatus !== 'all') qs.set('status', requestStatus)
      return apiOrThrow<AdminSkillRefundRequestListResponse>(
        `/api/admin/skills-market/refund-requests?${qs.toString()}`,
      )
    },
    enabled: view === 'refundRequests',
  })

  const reviewMutation = useMutation({
    mutationFn: async (input: { id: string; action: 'approve' | 'reject'; note: string }) =>
      apiOrThrow<AdminSkillRefundRequestReviewResponse>(
        `/api/admin/skills-market/refund-requests/${input.id}/${input.action}`,
        {
          method: 'POST',
          body: JSON.stringify({ note: input.note.trim() || undefined }),
        },
      ),
    onSuccess: (result, input) => {
      setReviewTarget(null)
      setReviewNote('')
      setReviewError(null)
      setBanner(
        result.alreadyReviewed
          ? '该申请此前已处理，本次未重复执行。'
          : input.action === 'approve'
            ? `退款申请已通过：退回买家 ${formatPrice(result.refundedAmountCents)}，从卖家扣回 ${formatPrice(result.sellerClawbackCents)}。`
            : '退款申请已拒绝，未改动买家余额与购买状态。',
      )
      void qc.invalidateQueries({ queryKey: ['admin', 'skill-market'] })
      void qc.invalidateQueries({ queryKey: ['skills-market', 'my-purchases'] })
    },
    onError: (e: Error) => setReviewError(e.message),
  })

  const exportSettlement = async () => {
    setExporting(true)
    setExportError(null)
    try {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      const blob = await fetchRaw(`/api/admin/skills-market/settlement/export${qs}`)
      const filename = month
        ? `skill-market-settlement-${month}.csv`
        : `skill-market-settlement-all-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      link.click()
      URL.revokeObjectURL(objectUrl)
    } catch (err) {
      setExportError((err as Error).message || '结算单导出失败')
    } finally {
      setExporting(false)
    }
  }

  const exportPayoutManifest = async () => {
    setExporting(true)
    setExportError(null)
    try {
      const qs = month ? `?month=${encodeURIComponent(month)}` : ''
      const blob = await fetchRaw(`/api/admin/skills-market/settlement/payout-manifest/export${qs}`)
      const filename = month
        ? `skill-market-payout-manifest-${month}.csv`
        : `skill-market-payout-manifest-all-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}.csv`
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = filename
      link.click()
      URL.revokeObjectURL(objectUrl)
    } catch (err) {
      setExportError((err as Error).message || '出款参考清单导出失败')
    } finally {
      setExporting(false)
    }
  }

  const refundMutation = useMutation({
    mutationFn: async (input: { id: string; reason: string }) =>
      apiOrThrow<SkillPurchaseRefundResponse>(
        `/api/admin/skills-market/purchases/${input.id}/refund`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: input.reason.trim() || undefined }),
        },
      ),
    onSuccess: (result) => {
      setTarget(null)
      setReason('')
      setError(null)
      setBanner(
        result.alreadyRefunded
          ? '该笔交易此前已退款，本次未重复退钱。'
          : `已退款 ${formatPrice(result.refundedAmountCents)}；从卖家扣回 ${formatPrice(result.sellerClawbackCents)}，买家余额 ${result.buyerBalanceAfter === null ? '未知' : formatPrice(result.buyerBalanceAfter)}。`,
      )
      void qc.invalidateQueries({ queryKey: ['admin', 'skill-market'] })
    },
    onError: (e: Error) => setError(e.message),
  })

  const total = listQuery.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const items = listQuery.data?.items ?? []
  const requestTotal = refundRequestsQuery.data?.total ?? 0
  const requestTotalPages = Math.max(1, Math.ceil(requestTotal / PAGE_SIZE))
  const dateFmt = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })

  function submitSearch(e: React.FormEvent) {
    e.preventDefault()
    setKeyword(keywordInput.trim())
    setPage(1)
  }

  function openRefund(item: SkillMarketPurchaseAdminItem) {
    setTarget(item)
    setReason('')
    setError(null)
    setBanner(null)
  }

  return (
    <div className="space-y-4 px-4 py-6">
      <div>
        <h1 className="text-display font-bold tracking-tight">技能市场交易</h1>
        <p className="mt-1 text-body text-muted-foreground">
          查看单次买断流水、作者分成与退款状态；退款会回收买家的安装资格。
        </p>
      </div>

      {banner && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-body text-emerald-800">
          {banner}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 pb-3">
        <Button
          variant={view === 'purchases' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('purchases')}
        >
          <List className="mr-1 h-4 w-4" />
          交易流水
        </Button>
        <Button
          variant={view === 'settlement' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('settlement')}
        >
          <BarChart3 className="mr-1 h-4 w-4" />
          结算汇总
        </Button>
        <Button
          variant={view === 'sellerAccounts' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('sellerAccounts')}
        >
          <Wallet className="mr-1 h-4 w-4" />
          卖家账户
        </Button>
        <Button
          variant={view === 'payoutManifest' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('payoutManifest')}
        >
          <FileText className="mr-1 h-4 w-4" />
          出款参考
        </Button>
        <Button
          variant={view === 'refundRequests' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setView('refundRequests')}
        >
          <Inbox className="mr-1 h-4 w-4" />
          退款申请
        </Button>
      </div>

      {(view === 'settlement' || view === 'sellerAccounts' || view === 'payoutManifest') && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-body text-muted-foreground" htmlFor="settlement-month">
            账期
          </label>
          <input
            id="settlement-month"
            type="month"
            className="h-9 rounded-md border bg-background px-3 text-body"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value)
              setExportError(null)
            }}
          />
          {month && (
            <Button variant="outline" size="sm" onClick={() => setMonth('')}>
              全部账期
            </Button>
          )}
          {view === 'settlement' && (
            <Button size="sm" onClick={() => void exportSettlement()} disabled={exporting}>
              {exporting ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1 h-4 w-4" />
              )}
              导出 CSV
            </Button>
          )}
          {view === 'payoutManifest' && (
            <Button size="sm" onClick={() => void exportPayoutManifest()} disabled={exporting}>
              {exporting ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Download className="mr-1 h-4 w-4" />
              )}
              导出参考清单
            </Button>
          )}
          {exportError && <span className="text-body text-destructive">{exportError}</span>}
          <span className="text-label text-muted-foreground">
            {month ? '按下单时间归期' : '全部账期'}
          </span>
        </div>
      )}

      {view === 'settlement' ? (
        <SettlementPanel
          data={settlementQuery.data}
          isLoading={settlementQuery.isLoading}
          error={settlementQuery.error as Error | null}
        />
      ) : view === 'sellerAccounts' ? (
        <SellerAccountsPanel
          data={sellerAccountsQuery.data}
          isLoading={sellerAccountsQuery.isLoading}
          error={sellerAccountsQuery.error as Error | null}
        />
      ) : view === 'payoutManifest' ? (
        <PayoutManifestPanel
          data={payoutManifestQuery.data}
          isLoading={payoutManifestQuery.isLoading}
          error={payoutManifestQuery.error as Error | null}
        />
      ) : view === 'refundRequests' ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-9 rounded-md border bg-background px-3 text-body"
              value={requestStatus}
              onChange={(e) => {
                setRequestStatus(e.target.value as 'all' | 'pending' | 'approved' | 'rejected')
                setRequestPage(1)
              }}
            >
              <option value="all">全部状态</option>
              <option value="pending">待审核</option>
              <option value="approved">已退款</option>
              <option value="rejected">已拒绝</option>
            </select>
            <span className="text-body text-muted-foreground">共 {requestTotal} 条</span>
          </div>

          <RefundRequestsPanel
            data={refundRequestsQuery.data}
            isLoading={refundRequestsQuery.isLoading}
            error={refundRequestsQuery.error as Error | null}
            onReview={(item, action) => {
              setReviewTarget(item)
              setReviewAction(action)
              setReviewNote('')
              setReviewError(null)
              setBanner(null)
            }}
          />

          <div className="flex items-center justify-between">
            <span className="text-body text-muted-foreground">
              第 {requestPage} / {requestTotalPages} 页
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={requestPage <= 1}
                onClick={() => setRequestPage(Math.max(1, requestPage - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={requestPage >= requestTotalPages}
                onClick={() => setRequestPage(requestPage + 1)}
              >
                下一页
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              className="h-9 rounded-md border bg-background px-3 text-body"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as 'all' | 'paid' | 'refunded')
                setPage(1)
              }}
            >
              <option value="all">全部状态</option>
              <option value="paid">在购</option>
              <option value="refunded">已退款</option>
            </select>
            <form className="flex items-center gap-2" onSubmit={submitSearch}>
              <input
                className="h-9 w-64 rounded-md border bg-background px-3 text-body"
                placeholder="购买 ID / 技能名 / 买家 / 卖家"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
              />
              <Button type="submit" variant="outline" size="sm">
                <Search className="mr-1 h-4 w-4" />
                搜索
              </Button>
            </form>
            <span className="text-body text-muted-foreground">共 {total} 笔</span>
          </div>

          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-body">
              <thead className="bg-muted/50 text-left text-label uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">时间</th>
                  <th className="px-4 py-2.5 font-medium">技能</th>
                  <th className="px-4 py-2.5 font-medium">买家 / 卖家</th>
                  <th className="px-4 py-2.5 font-medium">金额</th>
                  <th className="px-4 py-2.5 font-medium">分成</th>
                  <th className="px-4 py-2.5 font-medium">状态</th>
                  <th className="px-4 py-2.5 text-right font-medium">操作</th>
                </tr>
              </thead>
              <tbody>
                {listQuery.isLoading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      <Loader2 className="mr-2 inline h-4 w-4 animate-spin" />
                      加载中…
                    </td>
                  </tr>
                ) : listQuery.error ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-destructive">
                      {(listQuery.error as Error).message}
                    </td>
                  </tr>
                ) : items.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">
                      <RotateCcw className="mx-auto mb-2 h-8 w-8 opacity-40" />
                      暂无交易记录
                    </td>
                  </tr>
                ) : (
                  items.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-muted/30">
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        {dateFmt.format(new Date(item.createdAt))}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="font-medium">{item.skillName}</div>
                        <div className="font-mono text-label text-muted-foreground" title={item.id}>
                          {shortId(item.id)}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div>{item.buyerNickname ?? shortId(item.buyerUserId)}</div>
                        <div className="text-label text-muted-foreground">
                          卖家：
                          {item.sellerNickname ??
                            (item.sellerUserId ? shortId(item.sellerUserId) : '平台自营')}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium">
                        {formatPrice(item.priceCents)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-muted-foreground">
                        作者 {formatPrice(item.authorShareCents)} / 平台{' '}
                        {formatPrice(item.platformShareCents)}
                      </td>
                      <td className="px-4 py-2.5">
                        <div>{STATUS_LABEL[item.status] ?? item.status}</div>
                        {item.status === 'refunded' && item.refundedAt && (
                          <div className="text-label text-muted-foreground">
                            退 {formatPrice(item.refundAmountCents)} · 扣回{' '}
                            {item.sellerClawbackCents === null
                              ? '未记录'
                              : formatPrice(item.sellerClawbackCents)}{' '}
                            · {dateFmt.format(new Date(item.refundedAt))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {item.status === 'paid' ? (
                          <Button variant="outline" size="sm" onClick={() => openRefund(item)}>
                            <Undo2 className="mr-1 h-4 w-4" />
                            退款
                          </Button>
                        ) : (
                          <span className="text-label text-muted-foreground">已退款</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <ListPager
            summary={`第 ${page} / ${totalPages} 页`}
            page={page}
            totalPages={totalPages}
            prevLabel={'上一页'}
            nextLabel={'下一页'}
            onPrev={() => setPage((p) => Math.max(1, p - 1))}
            onNext={() => setPage((p) => p + 1)}
          />
        </>
      )}

      {target && (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border bg-background p-5 shadow-elevation-xl">
            <h2 className="text-title font-semibold">确认退款</h2>
            <p className="mt-2 text-body text-muted-foreground">
              技能「{target.skillName}」将全额退回 {formatPrice(target.priceCents)}；卖家已到账的{' '}
              {formatPrice(target.authorShareCents)} 会尽量扣回，余额不足部分由平台承担。
            </p>
            <p className="mt-2 text-label text-muted-foreground">
              买家 {target.buyerNickname ?? shortId(target.buyerUserId)} · 购买 {shortId(target.id)}
            </p>
            <textarea
              className="mt-3 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-body"
              placeholder="退款原因（可选，最多 255 字）"
              maxLength={255}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
            {error && <p className="mt-2 text-body text-destructive">{error}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={refundMutation.isPending}
                onClick={() => {
                  setTarget(null)
                  setError(null)
                }}
              >
                取消
              </Button>
              <Button
                variant="destructive"
                size="sm"
                disabled={refundMutation.isPending}
                onClick={() => refundMutation.mutate({ id: target.id, reason })}
              >
                {refundMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                确认退款
              </Button>
            </div>
          </div>
        </div>
      )}

      {reviewTarget && (
        <div className="fixed inset-0 z-modal flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-lg border bg-background p-5 shadow-elevation-xl">
            <h2 className="text-title font-semibold">
              {reviewAction === 'approve' ? '通过退款申请' : '拒绝退款申请'}
            </h2>
            <p className="mt-2 text-body text-muted-foreground">
              {reviewAction === 'approve'
                ? `批准后立即退回买家 ${formatPrice(reviewTarget.priceCents)}；卖家已到账分成会尽量扣回，余额不足部分由平台承担。`
                : '拒绝只改申请状态，不改买家余额与购买状态。'}
            </p>
            <p className="mt-2 text-label text-muted-foreground">
              技能「{reviewTarget.skillName}」· 买家{' '}
              {reviewTarget.buyerNickname ?? shortId(reviewTarget.buyerUserId)} · 申请{' '}
              {shortId(reviewTarget.id)}
            </p>
            <div className="mt-2 rounded-md bg-muted/40 px-3 py-2 text-label text-muted-foreground">
              申请原因：{reviewTarget.reason}
            </div>
            <textarea
              className="mt-3 min-h-20 w-full rounded-md border bg-background px-3 py-2 text-body"
              placeholder="审核说明（可选，最多 500 字，会展示给买家）"
              maxLength={500}
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
            />
            {reviewError && <p className="mt-2 text-body text-destructive">{reviewError}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={reviewMutation.isPending}
                onClick={() => {
                  setReviewTarget(null)
                  setReviewError(null)
                }}
              >
                取消
              </Button>
              <Button
                variant={reviewAction === 'approve' ? 'destructive' : 'outline'}
                size="sm"
                disabled={reviewMutation.isPending}
                onClick={() =>
                  reviewMutation.mutate({
                    id: reviewTarget.id,
                    action: reviewAction,
                    note: reviewNote,
                  })
                }
              >
                {reviewMutation.isPending && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
                {reviewAction === 'approve' ? '确认退款' : '确认拒绝'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
