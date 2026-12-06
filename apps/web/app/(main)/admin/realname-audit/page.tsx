// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { ChevronLeft, ChevronRight, Info, ShieldCheck, Sparkles } from 'lucide-react'
import { Button } from '@ihui/ui-react'
import { HasPermi } from '@/components/auth/HasPermi'
import { BackButton } from '@/components/common'
import { apiOrThrow } from '@/lib/api'
import {
  AUTO_AUDIT_RESOURCE,
  AUDIT_RESOURCE,
  PAGE_SIZE,
  PERM,
  RESOURCE,
  STATUS_LABEL,
  type StatusValue,
} from './helpers'
import { RealnameAuditFilter } from './RealnameAuditFilter'
import { RealnameAuditTable } from './RealnameAuditTable'
import {
  RealnameAutoAuditDialog,
  RealnameAutoAuditResultDialog,
  RealnameRejectDialog,
} from './RealnameAuditDialog'
import type { AuthItem, AutoAuditResult, ListData } from './types'

export default function RealnameAuditPage() {
  const qc = useQueryClient()
  const [status, setStatus] = React.useState<StatusValue | 'all'>('pending')
  const [keyword, setKeyword] = React.useState('')
  const [appliedKeyword, setAppliedKeyword] = React.useState('')
  const [page, setPage] = React.useState(1)
  const [rejectItem, setRejectItem] = React.useState<AuthItem | null>(null)
  const [rejectReason, setRejectReason] = React.useState('')
  const [autoOpen, setAutoOpen] = React.useState(false)
  const [autoResult, setAutoResult] = React.useState<AutoAuditResult | null>(null)

  const params = React.useMemo(() => {
    const qs = new URLSearchParams({
      page: String(page),
      pageSize: String(PAGE_SIZE),
    })
    if (status !== 'all') qs.set('status', status)
    if (appliedKeyword.trim()) qs.set('keyword', appliedKeyword.trim())
    return qs.toString()
  }, [page, status, appliedKeyword])

  const { data, isLoading, error } = useQuery({
    queryKey: ['admin', 'realname-audit', params],
    queryFn: () => apiOrThrow<ListData>(`${RESOURCE}?${params}`),
  })

  const auditMut = useMutation({
    mutationFn: (vars: { userUuid: string; action: 'approve' | 'reject'; rejectReason?: string }) =>
      apiOrThrow(`${AUDIT_RESOURCE}/${vars.userUuid}/audit`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: vars.action, rejectReason: vars.rejectReason }),
      }),
    onSuccess: (_data, vars) => {
      toast.success(vars.action === 'approve' ? '已通过（人工审核）' : '已拒绝实名认证')
      setRejectItem(null)
      setRejectReason('')
      qc.invalidateQueries({ queryKey: ['admin', 'realname-audit'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const autoMut = useMutation({
    mutationFn: () =>
      apiOrThrow<AutoAuditResult>(AUTO_AUDIT_RESOURCE, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ limit: 500 }),
      }),
    onSuccess: (result) => {
      setAutoOpen(false)
      setAutoResult(result)
      toast.success(`格式预审完成：通过 ${result.approved} 条，跳过 ${result.skipped} 条`)
      qc.invalidateQueries({ queryKey: ['admin', 'realname-audit'] })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const list = data?.list ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function handleStatusChange(value: StatusValue | 'all') {
    setStatus(value)
    setPage(1)
  }

  function handleReset() {
    setKeyword('')
    setAppliedKeyword('')
    setStatus('pending')
    setPage(1)
  }

  return (
    <div className="space-y-4 px-4 py-4">
      <BackButton />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-display font-bold tracking-tight">
            <ShieldCheck className="h-6 w-6 text-primary" />
            实名认证审核
          </h1>
          <p className="mt-1 text-body text-muted-foreground">
            审核用户提交的真实姓名与身份证信息。当前只做身份证号格式预审，不等于公安联网核验。
          </p>
        </div>
        <HasPermi code={`${PERM}:edit`}>
          <Button variant="outline" size="sm" onClick={() => setAutoOpen(true)}>
            <Sparkles className="h-4 w-4" />
            格式预审
          </Button>
        </HasPermi>
      </div>

      <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 px-3 py-2.5 text-label text-amber-800 dark:text-amber-300">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          “格式预审”只校验身份证号格式、出生日期和校验位，不连接公安人口库，不能证明姓名与号码属于同一人。国家网络身份认证公共服务（公安联网核验）通道申请已提交，等待平台分配
          orgID、businessID 与接入证书；接入后会在“来源 / 核验”里单独标注。
        </span>
      </div>

      <RealnameAuditFilter
        status={status}
        onStatusChange={handleStatusChange}
        keyword={keyword}
        onKeywordChange={setKeyword}
        onSearch={() => {
          setAppliedKeyword(keyword)
          setPage(1)
        }}
        onReset={handleReset}
      />

      <RealnameAuditTable
        list={list}
        isLoading={isLoading}
        error={error as Error | null}
        auditPending={auditMut.isPending}
        onApprove={(item) => auditMut.mutate({ userUuid: item.userUuid, action: 'approve' })}
        onReject={(item) => {
          setRejectItem(item)
          setRejectReason('')
        }}
      />

      <div className="flex items-center justify-between gap-3 text-body">
        <span className="shrink-0 whitespace-nowrap tabular-nums text-muted-foreground">
          共 {total} 条 · 当前 {STATUS_LABEL[status] ?? '全部'} · {page}/{totalPages}
        </span>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft className="h-4 w-4" />
            上一页
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            下一页
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      <RealnameRejectDialog
        item={rejectItem}
        reason={rejectReason}
        onReasonChange={setRejectReason}
        pending={auditMut.isPending}
        onConfirm={() => {
          if (!rejectItem) return
          auditMut.mutate({
            userUuid: rejectItem.userUuid,
            action: 'reject',
            rejectReason: rejectReason.trim() || undefined,
          })
        }}
        onClose={() => {
          if (auditMut.isPending) return
          setRejectItem(null)
          setRejectReason('')
        }}
      />

      <RealnameAutoAuditDialog
        open={autoOpen}
        pending={autoMut.isPending}
        onConfirm={() => autoMut.mutate()}
        onClose={() => {
          if (autoMut.isPending) return
          setAutoOpen(false)
        }}
      />

      <RealnameAutoAuditResultDialog result={autoResult} onClose={() => setAutoResult(null)} />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
