// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'
import { ChevronDown } from '@/components/icons/lucide-safe'
import { useQuery } from '@tanstack/react-query'
import { Edit, ListOrdered, ChevronRight, Plus } from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import { useTranslations } from 'next-intl'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { eduApi } from '@/lib/edu'
import { Tooltip } from '@/components/feedback'
import { ErrorState } from '@/components/common/ErrorState'
import type { Chapter, Section } from './types'
import { sectionDurationMinutes } from './helpers'
import { RowDeleteButton } from '@/components/common/row-delete-button'

interface Props {
  rows: Chapter[]
  isLoading: boolean
  error: unknown
  lessonId: string
  expanded: Set<string>
  onToggleExpand: (id: string) => void
  onEdit: (c: Chapter) => void
  onDelete: (c: Chapter) => void
  onCreateSection: (chapterId: string) => void
  onEditSection: (chapterId: string, section: Section) => void
  onDeleteSection: (chapterId: string, section: Section) => void
  onRetry: () => void
  deletePending: boolean
  sectionDeletePending: boolean
}

interface SectionProps {
  lessonId: string
  chapterId: string
  onCreateSection: (chapterId: string) => void
  onEditSection: (chapterId: string, section: Section) => void
  onDeleteSection: (chapterId: string, section: Section) => void
  deletePending: boolean
}

function ChapterSections({
  lessonId,
  chapterId,
  onCreateSection,
  onEditSection,
  onDeleteSection,
  deletePending,
}: SectionProps) {
  const t = useTranslations('admin.edu.course.chapters')
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['edu', 'course', 'chapters', lessonId, chapterId, 'sections'],
    queryFn: async () => {
      const res = await eduApi<{ list?: Section[] } | Section[]>(
        `/api/admin/learn/lessons/${encodeURIComponent(lessonId)}/chapters/${encodeURIComponent(chapterId)}/sections`,
      )
      return Array.isArray(res) ? res : (res.list ?? [])
    },
    retry: false,
  })
  const sections = data ?? []

  return (
    <div className="bg-muted/20 px-4 py-2">
      <div className="flex items-center justify-between py-1">
        <span className="text-label text-muted-foreground">{t('sectionsTitle')}</span>
        <Button variant="ghost" size="sm" onClick={() => onCreateSection(chapterId)}>
          <Plus className="h-4 w-4" />
          {t('createSection')}
        </Button>
      </div>
      {isLoading ? (
        <p role="status" className="py-2 text-label text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
          {t('loading')}
        </p>
      ) : error ? (
        <ErrorState
          dense
          message={t('sectionsLoadFailed')}
          hint={toUserFriendlyMessage(error)}
          onRetry={() => void refetch()}
          retryLabel={t('retry')}
        />
      ) : sections.length === 0 ? (
        <p className="py-2 text-label text-muted-foreground">{t('noSections')}</p>
      ) : (
        sections.map((s) => (
          <div key={s.id} className="flex items-center gap-2 py-1.5 text-body">
            <span className="text-muted-foreground">└</span>
            <span>{s.title}</span>
            <span className="text-label text-muted-foreground">
              {t('minutes', { count: sectionDurationMinutes(s.duration) })}
            </span>
            {s.isFree && (
              <span className="rounded bg-sky-500/10 px-1.5 py-0.5 text-label text-sky-600 dark:text-sky-400">
                {t('free')}
              </span>
            )}
            <div className="ml-auto flex items-center gap-1">
              <Tooltip content={t('edit')}>
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={t('edit')}
                  onClick={() => onEditSection(chapterId, s)}
                >
                  <Edit className="h-4 w-4" />
                </Button>
              </Tooltip>
              <Tooltip content={t('delete')}>
                <span className="inline-flex">
                  <RowDeleteButton
                    aria-label={t('delete')}
                    onClick={() => onDeleteSection(chapterId, s)}
                    disabled={deletePending}
                  />
                </span>
              </Tooltip>
            </div>
          </div>
        ))
      )}
    </div>
  )
}

export function ChapterList({
  rows,
  isLoading,
  error,
  lessonId,
  expanded,
  onToggleExpand,
  onEdit,
  onDelete,
  onCreateSection,
  onEditSection,
  onDeleteSection,
  onRetry,
  deletePending,
  sectionDeletePending,
}: Props) {
  const t = useTranslations('admin.edu.course.chapters')
  if (!lessonId) {
    return (
      <div className="rounded-lg border border-line-container empty-state">
        <ListOrdered className="empty-state-icon" />
        {t('selectCourseFirst')}
      </div>
    )
  }
  if (isLoading) {
    return (
      <div role="status" className="rounded-lg border border-line-container empty-state">
        <Loading iconOnly size="md" className="mr-2 inline h-4 w-4" />
        {t('loading')}
      </div>
    )
  }
  if (error) {
    return (
      <ErrorState
        dense
        message={t('loadFailed')}
        hint={toUserFriendlyMessage(error)}
        onRetry={onRetry}
        retryLabel={t('retry')}
      />
    )
  }
  if (rows.length === 0) {
    return (
      <div className="rounded-lg border border-line-container empty-state">
        <ListOrdered className="empty-state-icon" />
        {t('noChapters')}
      </div>
    )
  }
  return (
    <div className="space-y-2">
      {rows.map((ch) => {
        const isExp = expanded.has(ch.id)
        return (
          <div key={ch.id} className="rounded-lg border border-line-container">
            <div className="flex items-center gap-2 px-4 py-3 hover:bg-muted/30">
              <Button
                aria-label={t('expand')}
                variant="ghost"
                size="icon-xs"
                onClick={() => onToggleExpand(ch.id)}
              >
                {isExp ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
              </Button>
              <span className="font-medium">{ch.title}</span>
              <span className="text-label text-muted-foreground">
                {t('sortOrder', { value: ch.sortOrder })}
              </span>
              <div className="ml-auto flex items-center gap-1">
                <Tooltip content={t('edit')}>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t('edit')}
                    onClick={() => onEdit(ch)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                </Tooltip>
                <Tooltip content={t('delete')}>
                  <span className="inline-flex">
                    <RowDeleteButton
                      aria-label={t('delete')}
                      onClick={() => onDelete(ch)}
                      disabled={deletePending}
                    />
                  </span>
                </Tooltip>
              </div>
            </div>
            {isExp && (
              <ChapterSections
                lessonId={lessonId}
                chapterId={ch.id}
                onCreateSection={onCreateSection}
                onEditSection={onEditSection}
                onDeleteSection={onDeleteSection}
                deletePending={sectionDeletePending}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
