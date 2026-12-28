// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'

import {
  api,
  PAGE_SIZE,
  EMPTY_DETAIL,
  type ListData,
  type WithdrawalItem,
  type WithdrawalReceiptAiResult,
} from './types'
import { useConfirm } from '@/hooks/use-confirm'

function fileToDataUrl(file: File, failMessage: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result ?? ''))
    reader.onerror = () => reject(new Error(failMessage))
    reader.readAsDataURL(file)
  })
}

export function useWithdrawalDetail(
  enabled: boolean,
  t: (key: string, params?: Record<string, string | number>) => string,
) {
  const qc = useQueryClient()
  const { confirm, ConfirmDialogRenderer } = useConfirm()

  const [dStatus, setDStatus] = React.useState('all')
  const [dSearch, setDSearch] = React.useState({
    user: '',
    outBillNo: '',
    reviewer: '',
    userName: '',
  })
  const [dDebounced, setDDebounced] = React.useState(dSearch)
  const [dAmountRange, setDAmountRange] = React.useState({ min: '', max: '' })
  const [dPage, setDPage] = React.useState(1)
  const [dOpen, setDOpen] = React.useState(false)
  const [dEditing, setDEditing] = React.useState<WithdrawalItem | null>(null)
  const [dForm, setDForm] = React.useState(EMPTY_DETAIL)
  const [dErr, setDErr] = React.useState<string | null>(null)
  const [reviewOpen, setReviewOpen] = React.useState(false)
  const [reviewForm, setReviewForm] = React.useState<WithdrawalItem | null>(null)
  const [reviewErr, setReviewErr] = React.useState<string | null>(null)
  const [completeOpen, setCompleteOpen] = React.useState(false)
  const [completeForm, setCompleteForm] = React.useState<WithdrawalItem | null>(null)
  const [completeErr, setCompleteErr] = React.useState<string | null>(null)
  const [failOpen, setFailOpen] = React.useState(false)
  const [failForm, setFailForm] = React.useState<WithdrawalItem | null>(null)
  const [failReason, setFailReason] = React.useState('')
  const [failReference, setFailReference] = React.useState('')
  const [failErr, setFailErr] = React.useState<string | null>(null)
  const [failAiLoading, setFailAiLoading] = React.useState(false)
  const [failAiResult, setFailAiResult] = React.useState<WithdrawalReceiptAiResult | null>(null)
  const [failAiErr, setFailAiErr] = React.useState<string | null>(null)

  React.useEffect(() => {
    const timer = setTimeout(() => setDDebounced(dSearch), 400)
    return () => clearTimeout(timer)
  }, [dSearch])

  const dQs = React.useMemo(() => {
    const q = new URLSearchParams({ page: String(dPage), pageSize: String(PAGE_SIZE) })
    if (dStatus !== 'all') q.set('status', dStatus)
    if (dDebounced.user) q.set('user', dDebounced.user)
    if (dDebounced.outBillNo) q.set('outBillNo', dDebounced.outBillNo)
    if (dDebounced.reviewer) q.set('reviewer', dDebounced.reviewer)
    if (dDebounced.userName) q.set('userName', dDebounced.userName)
    if (dAmountRange.min) q.set('minAmount', dAmountRange.min)
    if (dAmountRange.max) q.set('maxAmount', dAmountRange.max)
    return q.toString()
  }, [dStatus, dDebounced, dAmountRange, dPage])

  const { data: dData, isLoading: dLoading } = useQuery({
    queryKey: ['admin', 'shop', 'withdrawals', dQs],
    queryFn: () => api<ListData<WithdrawalItem>>(`/api/admin/shop/withdrawals?${dQs}`),
    enabled,
  })

  const dSaveMut = useMutation({
    mutationFn: () => {
      const body = {
        user: dForm.user.trim(),
        amount: Number(dForm.amount) || 0,
        channel: dForm.channel,
        account: dForm.account.trim(),
        status: dForm.status,
      }
      return dEditing
        ? api(`/api/admin/shop/withdrawals/${dEditing.id}`, {
            method: 'PUT',
            body: JSON.stringify(body),
          })
        : api('/api/admin/shop/withdrawals', { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(
        dEditing ? t('withdrawals.detail.toast.updated') : t('withdrawals.detail.toast.created'),
      )
      qc.invalidateQueries({ queryKey: ['admin', 'shop', 'withdrawals'] })
      closeDetail()
    },
    onError: (e: Error) => setDErr(toUserFriendlyMessage(e)),
  })

  const dDeleteMut = useMutation({
    mutationFn: (id: string) => api(`/api/admin/shop/withdrawals/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('withdrawals.detail.toast.deleted'))
      qc.invalidateQueries({ queryKey: ['admin', 'shop', 'withdrawals'] })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  const auditMut = useMutation({
    mutationFn: (p: { id: string; action: 'approve' | 'reject' }) =>
      api(`/api/admin/shop/withdrawals/${p.id}/${p.action}`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'shop', 'withdrawals'] }),
  })

  const reviewMut = useMutation({
    mutationFn: (p: { id: string; action: 'approve' | 'reject'; notes?: string }) => {
      const body: Record<string, unknown> = {}
      if (p.notes) body.notes = p.notes
      return api(`/api/admin/shop/withdrawals/${p.id}/${p.action}`, {
        method: 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(t('withdrawals.detail.toast.reviewed'))
      qc.invalidateQueries({ queryKey: ['admin', 'shop', 'withdrawals'] })
      setReviewOpen(false)
      setReviewForm(null)
    },
    onError: (e: Error) => setReviewErr(toUserFriendlyMessage(e)),
  })

  const completeMut = useMutation({
    mutationFn: (p: { id: string; paymentNo: string }) =>
      api(`/api/admin/shop/withdrawals/${p.id}/complete`, {
        method: 'POST',
        body: JSON.stringify({ paymentNo: p.paymentNo }),
      }),
    onSuccess: () => {
      toast.success(t('withdrawals.detail.toast.completed'))
      qc.invalidateQueries({ queryKey: ['admin', 'shop', 'withdrawals'] })
      setCompleteOpen(false)
      setCompleteForm(null)
    },
    onError: (e: Error) => setCompleteErr(toUserFriendlyMessage(e)),
  })

  const failMut = useMutation({
    mutationFn: (p: { id: string; reason: string; returnReference?: string }) =>
      api(`/api/admin/shop/withdrawals/${p.id}/fail`, {
        method: 'POST',
        body: JSON.stringify({
          reason: p.reason,
          ...(p.returnReference ? { returnReference: p.returnReference } : {}),
        }),
      }),
    onSuccess: () => {
      toast.success(t('withdrawals.detail.toast.failed'))
      qc.invalidateQueries({ queryKey: ['admin', 'shop', 'withdrawals'] })
      setFailOpen(false)
      setFailForm(null)
      setFailReason('')
      setFailReference('')
    },
    onError: (e: Error) => setFailErr(toUserFriendlyMessage(e)),
  })

  function openCreateDetail() {
    setDEditing(null)
    setDForm(EMPTY_DETAIL)
    setDErr(null)
    setDOpen(true)
  }
  function openEditDetail(w: WithdrawalItem) {
    setDEditing(w)
    setDForm({
      user: w.user,
      amount: String(w.amount),
      channel: w.channel,
      account: w.account,
      status: w.status,
    })
    setDErr(null)
    setDOpen(true)
  }
  function closeDetail() {
    if (dSaveMut.isPending) return
    setDOpen(false)
    setDEditing(null)
    setDErr(null)
  }
  function submitDetail(e: React.FormEvent) {
    e.preventDefault()
    setDErr(null)
    if (!dForm.user.trim()) {
      setDErr(t('withdrawals.detail.validation.userRequired'))
      return
    }
    dSaveMut.mutate()
  }
  async function handleDeleteDetail(w: WithdrawalItem) {
    if (
      !(await confirm({
        title: t('withdrawals.detail.confirmDelete', { id: w.id }),
        variant: 'destructive',
      }))
    )
      return
    dDeleteMut.mutate(w.id)
  }
  function openReview(w: WithdrawalItem) {
    setReviewForm(w)
    setReviewErr(null)
    setReviewOpen(true)
  }
  function openComplete(w: WithdrawalItem) {
    setCompleteForm({ ...w, paymentNo: '' })
    setCompleteErr(null)
    setCompleteOpen(true)
  }
  function closeComplete() {
    if (completeMut.isPending) return
    setCompleteOpen(false)
    setCompleteForm(null)
    setCompleteErr(null)
  }
  function submitComplete(e: React.FormEvent) {
    e.preventDefault()
    setCompleteErr(null)
    if (!completeForm) return
    const paymentNo = (completeForm.paymentNo ?? '').trim()
    if (paymentNo.length < 4) {
      setCompleteErr(t('withdrawals.detail.complete.receiptRequired'))
      return
    }
    completeMut.mutate({ id: completeForm.id, paymentNo })
  }
  async function analyzeFailReceipt(file: File) {
    if (!failForm || failAiLoading) return
    setFailAiErr(null)
    setFailAiResult(null)
    if (file.size > 8 * 1024 * 1024) {
      setFailAiErr(t('withdrawals.detail.fail.aiFileTooLarge'))
      return
    }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setFailAiErr(t('withdrawals.detail.fail.aiFileType'))
      return
    }
    setFailAiLoading(true)
    try {
      const dataUrl = await fileToDataUrl(file, t('imageReadFailed'))
      const result = await api<WithdrawalReceiptAiResult>(
        `/api/admin/shop/withdrawals/${failForm.id}/ai-return-receipt`,
        { method: 'POST', body: JSON.stringify({ image: dataUrl }) },
      )
      setFailAiResult(result)
      if (result.extraction.returnReference) {
        setFailReference(result.extraction.returnReference)
      }
      if (!failReason.trim()) {
        const extractedReason = result.extraction.failureReason?.trim()
        setFailReason(
          extractedReason && extractedReason.length >= 4
            ? extractedReason.slice(0, 200)
            : t('withdrawals.detail.fail.aiReasonFallback'),
        )
      }
    } catch (e) {
      setFailAiErr(toUserFriendlyMessage(e))
    } finally {
      setFailAiLoading(false)
    }
  }

  function openFail(w: WithdrawalItem) {
    setFailForm(w)
    setFailReason('')
    setFailReference('')
    setFailErr(null)
    setFailAiResult(null)
    setFailAiErr(null)
    setFailOpen(true)
  }
  function closeFail() {
    if (failMut.isPending || failAiLoading) return
    setFailOpen(false)
    setFailForm(null)
    setFailReason('')
    setFailReference('')
    setFailErr(null)
    setFailAiResult(null)
    setFailAiErr(null)
  }
  function submitFail(e: React.FormEvent) {
    e.preventDefault()
    setFailErr(null)
    if (!failForm) return
    const reason = failReason.trim()
    if (reason.length < 4) {
      setFailErr(t('withdrawals.detail.reasonRequired'))
      return
    }
    const returnReference = failReference.trim()
    if (returnReference && (returnReference.length < 4 || returnReference.length > 64)) {
      setFailErr(t('withdrawals.detail.fail.returnReferenceInvalid'))
      return
    }
    if (
      returnReference &&
      failAiResult?.checks.duplicate &&
      failAiResult.extraction.returnReference === returnReference
    ) {
      setFailErr(t('withdrawals.detail.fail.aiDuplicateBlock'))
      return
    }
    failMut.mutate({
      id: failForm.id,
      reason,
      ...(returnReference ? { returnReference } : {}),
    })
  }
  function submitReview(action: 'approve' | 'reject') {
    if (!reviewForm) return
    reviewMut.mutate({ id: reviewForm.id, action, notes: reviewForm.notes })
  }
  function handleResetDetail() {
    setDSearch({ user: '', outBillNo: '', reviewer: '', userName: '' })
    setDAmountRange({ min: '', max: '' })
    setDStatus('all')
    setDPage(1)
  }

  const dList = dData?.list ?? []
  const dTotal = dData?.total ?? 0
  const dTotalPages = Math.max(1, Math.ceil(dTotal / PAGE_SIZE))

  return {
    dStatus,
    setDStatus,
    dSearch,
    setDSearch,
    dAmountRange,
    setDAmountRange,
    dPage,
    setDPage,
    dList,
    dTotal,
    dTotalPages,
    dLoading,
    dOpen,
    setDOpen,
    dEditing,
    dForm,
    setDForm,
    dErr,
    reviewOpen,
    setReviewOpen,
    reviewForm,
    setReviewForm,
    reviewErr,
    completeOpen,
    setCompleteOpen,
    completeForm,
    setCompleteForm,
    completeErr,
    failOpen,
    setFailOpen,
    failForm,
    setFailForm,
    failReason,
    setFailReason,
    failReference,
    setFailReference,
    failErr,
    failAiLoading,
    failAiResult,
    failAiErr,
    analyzeFailReceipt,
    dSaveMut,
    dDeleteMut,
    auditMut,
    reviewMut,
    completeMut,
    failMut,
    openCreateDetail,
    openEditDetail,
    closeDetail,
    submitDetail,
    handleDeleteDetail,
    openReview,
    submitReview,
    openComplete,
    closeComplete,
    submitComplete,
    openFail,
    closeFail,
    submitFail,
    handleResetDetail,
    confirm,
    ConfirmDialogRenderer,
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠