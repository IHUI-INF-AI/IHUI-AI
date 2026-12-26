// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { confirmDialog } from '@/components/feedback'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { toast } from '@/components/common/Toaster'
import { useTranslations } from 'next-intl'
import { Plus, ChevronLeft } from 'lucide-react'
import { eduApi, buildQs, selectClass } from '@/lib/edu'
import {
  Button,
  Select,
  SelectTrigger,
  SelectContent,
  SelectItem,
  SelectValue,
} from '@ihui/ui-react'
import { toggleSetValue } from '@ihui/shared/utils/toggle-set'
import { AdminPageContainer } from '@/components/common'
import { AdminPageHeading } from '@/components/admin/admin-page-heading'
import { ErrorState } from '@/components/common/ErrorState'
import { EMPTY_CH } from './helpers'
import type { Lesson, Chapter, ChForm } from './types'
import { ChapterList } from './ChapterList'
import { ChapterDialog } from './ChapterDialog'
import { SectionDialog } from './SectionDialog'
import { useSectionCrud } from './useSectionCrud'

export default function EduCourseChaptersPage() {
  const t = useTranslations('admin.edu.course.chapters')
  const qc = useQueryClient()
  const [lessonId, setLessonId] = React.useState('')
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set())
  const [chOpen, setChOpen] = React.useState(false)
  const [editingCh, setEditingCh] = React.useState<Chapter | null>(null)
  const [chForm, setChForm] = React.useState<ChForm>(EMPTY_CH)
  const [err, setErr] = React.useState<string | null>(null)

  React.useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('lessonId')
    if (id) setLessonId(id)
  }, [])

  React.useEffect(() => {
    setExpanded(new Set())
    setChOpen(false)
    setEditingCh(null)
  }, [lessonId])

  const {
    data: lessonsData,
    error: lessonsError,
    refetch: refetchLessons,
  } = useQuery({
    queryKey: ['edu', 'course', 'chapters', 'lessons'],
    queryFn: async () => {
      const all: Lesson[] = []
      for (let page = 1; page <= 50; page++) {
        const d = await eduApi<{ list?: Lesson[]; total?: number }>(
          `/api/admin/learn/lessons${buildQs({ page, pageSize: 100 })}`,
        )
        const rows = d.list ?? []
        all.push(...rows)
        if (rows.length < 100 || (d.total && all.length >= d.total)) break
      }
      return { list: all }
    },
    retry: false,
  })
  const lessons = lessonsData?.list ?? []

  const {
    data: chapters,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ['edu', 'course', 'chapters', lessonId],
    queryFn: async () => {
      const res = await eduApi<{ list?: Chapter[] } | Chapter[]>(
        `/api/admin/learn/lessons/${encodeURIComponent(lessonId)}/chapters`,
      )
      return Array.isArray(res) ? res : (res.list ?? [])
    },
    enabled: !!lessonId,
    retry: false,
  })

  const chaptersKey = ['edu', 'course', 'chapters', lessonId]
  const sectionCrud = useSectionCrud(lessonId, () =>
    qc.invalidateQueries({ queryKey: chaptersKey }),
  )

  const saveChMut = useMutation({
    mutationFn: () => {
      const body = { title: chForm.title.trim(), sortOrder: Number(chForm.sortOrder) || 0 }
      const base = `/api/admin/learn/lessons/${encodeURIComponent(lessonId)}/chapters`
      return editingCh
        ? eduApi(`${base}/${encodeURIComponent(editingCh.id)}`, { method: 'PUT', body: JSON.stringify(body) })
        : eduApi(base, { method: 'POST', body: JSON.stringify(body) })
    },
    onSuccess: () => {
      toast.success(editingCh ? t('updateSuccess') : t('createSuccess'))
      qc.invalidateQueries({ queryKey: chaptersKey })
      closeChDialog()
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })
  const deleteChMut = useMutation({
    mutationFn: (id: string) =>
      eduApi(`/api/admin/learn/lessons/${encodeURIComponent(lessonId)}/chapters/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success(t('deleteSuccess'))
      qc.invalidateQueries({ queryKey: chaptersKey })
    },
    onError: (e: Error) => toast.error(toUserFriendlyMessage(e)),
  })

  function openCreateCh() {
    setEditingCh(null)
    setChForm(EMPTY_CH)
    setErr(null)
    setChOpen(true)
  }
  function openEditCh(c: Chapter) {
    setEditingCh(c)
    setChForm({ title: c.title, sortOrder: String(c.sortOrder) })
    setErr(null)
    setChOpen(true)
  }
  function closeChDialog() {
    if (saveChMut.isPending) return
    setChOpen(false)
    setEditingCh(null)
    setErr(null)
  }
  function submitCh(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!chForm.title.trim()) return setErr(t('titleRequired'))
    saveChMut.mutate()
  }

  const rows = chapters ?? []

  return (
    <AdminPageContainer>
      <AdminPageHeading title={t('title')} subtitle={t('subtitle')} />
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/admin/edu/learn">
            <ChevronLeft className="h-4 w-4" />
            {t('backToLearn')}
          </Link>
        </Button>
        <div className="w-full max-w-xs">
          <Select
            value={lessonId || 'none'}
            onValueChange={(v) => setLessonId(v === 'none' ? '' : v)}
          >
            <SelectTrigger className={selectClass} aria-label={t('course')}>
              <SelectValue placeholder={t('selectCoursePlaceholder')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">{t('pleaseSelectCourse')}</SelectItem>
              {lessons.map((l) => (
                <SelectItem key={l.id} value={l.id}>
                  {l.title}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {lessonId && (
          <Button onClick={openCreateCh} size="sm" className="ml-auto">
            <Plus className="h-4 w-4" />
            {t('createChapter')}
          </Button>
        )}
      </div>
      {lessonsError && !lessonId ? (
        <ErrorState
          dense
          message={t('lessonsLoadFailed')}
          hint={toUserFriendlyMessage(lessonsError)}
          onRetry={() => void refetchLessons()}
          retryLabel={t('retry')}
        />
      ) : (
        <ChapterList
          rows={rows}
          isLoading={isLoading}
          error={error}
          lessonId={lessonId}
          expanded={expanded}
          onToggleExpand={(id) => setExpanded((prev) => toggleSetValue(prev, id))}
          onEdit={openEditCh}
          onDelete={(c) => {
            void confirmDialog({ title: t('confirmDelete') }).then((ok) => {
              if (ok) deleteChMut.mutate(c.id)
            })
          }}
          onCreateSection={sectionCrud.openCreateSec}
          onEditSection={sectionCrud.openEditSec}
          onDeleteSection={sectionCrud.deleteSection}
          onRetry={() => void refetch()}
          deletePending={deleteChMut.isPending}
          sectionDeletePending={sectionCrud.deletePending}
        />
      )}
      <ChapterDialog
        open={chOpen}
        editing={editingCh}
        form={chForm}
        onFormChange={(patch) => setChForm({ ...chForm, ...patch })}
        onClose={closeChDialog}
        onSubmit={submitCh}
        pending={saveChMut.isPending}
        err={err}
      />
      <SectionDialog
        open={sectionCrud.secOpen}
        editing={sectionCrud.editingSec}
        form={sectionCrud.secForm}
        onFormChange={(patch) => sectionCrud.setSecForm({ ...sectionCrud.secForm, ...patch })}
        onClose={sectionCrud.closeSecDialog}
        onSubmit={sectionCrud.submitSec}
        pending={sectionCrud.savePending}
        err={sectionCrud.secErr}
      />
    </AdminPageContainer>
  )
}