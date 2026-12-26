// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import { useMutation } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { eduApi } from '@/lib/edu'
import { toast } from '@/components/common/Toaster'
import { confirmDialog } from '@/components/feedback'
import type { Section, SectionForm } from './types'
import { EMPTY_SEC, sectionDurationMinutes } from './helpers'

export function parseNonNegInt(raw: string): number | null {
  const s = raw.trim()
  if (!/^\d+$/.test(s)) return null
  const n = Number(s)
  return Number.isSafeInteger(n) ? n : null
}

export function useSectionCrud(lessonId: string, onChanged: () => void) {
  const t = useTranslations('admin.edu.course.chapters')
  const [secOpen, setSecOpen] = React.useState(false)
  const [secChapterId, setSecChapterId] = React.useState('')
  const [editingSec, setEditingSec] = React.useState<Section | null>(null)
  const [secForm, setSecForm] = React.useState<SectionForm>(EMPTY_SEC)
  const [secErr, setSecErr] = React.useState<string | null>(null)

  function closeSecDialog() {
    if (saveMut.isPending) return
    setSecOpen(false)
    setEditingSec(null)
    setSecErr(null)
  }

  React.useEffect(() => {
    setSecOpen(false)
    setEditingSec(null)
    setSecErr(null)
  }, [lessonId])

  const saveMut = useMutation({
    mutationFn: () => {
      const title = secForm.title.trim()
      const minutes = parseNonNegInt(secForm.durationMinutes)
      const sortOrder = parseNonNegInt(secForm.sortOrder)
      const videoUrl = secForm.videoUrl.trim()
      if (!title) throw new Error(t('titleRequired'))
      if (minutes === null) throw new Error(t('durationInvalid'))
      if (sortOrder === null) throw new Error(t('sortOrderInvalid'))
      if (videoUrl.length > 512) throw new Error(t('videoUrlTooLong'))
      const body = JSON.stringify({
        title,
        duration: minutes * 60,
        sortOrder,
        isFree: secForm.isFree,
        videoUrl: videoUrl || null,
      })
      const base = `/api/admin/learn/lessons/${encodeURIComponent(lessonId)}/chapters/${encodeURIComponent(secChapterId)}/sections`
      return editingSec
        ? eduApi(`${base}/${encodeURIComponent(editingSec.id)}`, { method: 'PUT', body })
        : eduApi(base, { method: 'POST', body })
    },
    onSuccess: () => {
      toast.success(editingSec ? t('updateSuccess') : t('createSuccess'))
      onChanged()
      closeSecDialog()
    },
    onError: (e: Error) => setSecErr(toUserFriendlyMessage(e)),
  })

  const deleteMut = useMutation({
    mutationFn: ({ chapterId, sectionId }: { chapterId: string; sectionId: string }) =>
      eduApi(
        `/api/admin/learn/lessons/${encodeURIComponent(lessonId)}/chapters/${encodeURIComponent(chapterId)}/sections/${encodeURIComponent(sectionId)}`,
        { method: 'DELETE' },
      ),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      onChanged()
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openCreateSec(chapterId: string) {
    setSecChapterId(chapterId)
    setEditingSec(null)
    setSecForm(EMPTY_SEC)
    setSecErr(null)
    setSecOpen(true)
  }

  function openEditSec(chapterId: string, s: Section) {
    setSecChapterId(chapterId)
    setEditingSec(s)
    setSecForm({
      title: s.title,
      durationMinutes: String(sectionDurationMinutes(s.duration)),
      sortOrder: String(s.sortOrder ?? 0),
      videoUrl: s.videoUrl ?? '',
      isFree: !!s.isFree,
    })
    setSecErr(null)
    setSecOpen(true)
  }

  function submitSec(e: React.FormEvent) {
    e.preventDefault()
    setSecErr(null)
    if (!secForm.title.trim()) return setSecErr(t('titleRequired'))
    if (parseNonNegInt(secForm.durationMinutes) === null) return setSecErr(t('durationInvalid'))
    if (parseNonNegInt(secForm.sortOrder) === null) return setSecErr(t('sortOrderInvalid'))
    if (secForm.videoUrl.trim().length > 512) return setSecErr(t('videoUrlTooLong'))
    saveMut.mutate()
  }

  function deleteSection(chapterId: string, s: Section) {
    void confirmDialog({ title: t('confirmDeleteSection') }).then((ok) => {
      if (ok) deleteMut.mutate({ chapterId, sectionId: s.id })
    })
  }

  return {
    secOpen,
    editingSec,
    secForm,
    secErr,
    setSecForm,
    openCreateSec,
    openEditSec,
    closeSecDialog,
    submitSec,
    deleteSection,
    savePending: saveMut.isPending,
    deletePending: deleteMut.isPending,
  }
}