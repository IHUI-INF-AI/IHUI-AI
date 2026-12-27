// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useTranslations } from 'next-intl'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Edit } from 'lucide-react'
import { Loading } from '@ihui/ui-react'

import { getKnowledgeBase, getKnowledgeBaseCategories, updateKnowledgeBase } from '@ihui/api-client'
import { KBArticleForm } from '../KBArticleForm'
import { EMPTY_KB_FORM, type KBCategory, type KBArticle, type KBForm } from '../helpers'
import { Empty } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

export default function KBEditByIdPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const qc = useQueryClient()
  const t = useTranslations('kbEditPage')
  const tCommon = useTranslations('common')

  const [form, setForm] = React.useState<KBForm>(EMPTY_KB_FORM)
  const [tagInput, setTagInput] = React.useState('')
  const [err, setErr] = React.useState<string | null>(null)
  const [loaded, setLoaded] = React.useState(false)

  const { data: categories = [] } = useQuery({
    queryKey: ['kb', 'categories'],
    queryFn: async () => {
      const res = await getKnowledgeBaseCategories<KBCategory>()
      if (!res.success) throw new Error(res.error || tCommon('loadFailed'))
      return res.data.list ?? []
    },
  })
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['kb', 'detail', id],
    queryFn: async (): Promise<{ article: KBArticle }> => {
      const res = await getKnowledgeBase<{ article: KBArticle }>(id)
      if (!res.success) throw new Error(res.error || tCommon('loadFailed'))
      return res.data
    },
  })

  React.useEffect(() => {
    if (data && !loaded) {
      const a = data.article
      setForm({
        title: a.title,
        summary: a.summary ?? '',
        content: a.content,
        categoryId: a.categoryId ?? '',
        tags: a.tags ?? [],
      })
      setLoaded(true)
    }
  }, [data, loaded])

  const saveMut = useMutation({
    mutationFn: async () => {
      const res = await updateKnowledgeBase(id, {
        title: form.title.trim(),
        summary: form.summary.trim() || undefined,
        content: form.content,
        categoryId: form.categoryId || undefined,
        tags: form.tags.length > 0 ? form.tags : undefined,
      })
      if (!res.success) throw new Error(res.error || tCommon('saveFailed'))
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['kb'] })
      router.push(`/knowledge-base/${id}`)
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  function addTag() {
    const t = tagInput.trim()
    if (t && !form.tags.includes(t)) setForm({ ...form, tags: [...form.tags, t] })
    setTagInput('')
  }
  function removeTag(t: string) {
    setForm({ ...form, tags: form.tags.filter((x) => x !== t) })
  }
  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.title.trim()) return setErr(t('titleRequired'))
    if (!form.content.trim()) return setErr(t('contentRequired'))
    saveMut.mutate()
  }

  if (isLoading)
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {t('loading')}
      </div>
    )

  if (error || !data)
    return (
      <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
        <Link
          href="/knowledge-base"
          className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          {t('backToList')}
        </Link>
        {error ? (
          <ErrorState
            message={toUserFriendlyMessage(error) || tCommon('loadFailed')}
            onRetry={() => void refetch()}
            retryLabel={tCommon('retry')}
          />
        ) : (
          <Empty icon={Edit} title={t('notFound')} />
        )}
      </div>
    )

  return (
    <div className="px-4 py-4 mx-auto w-full max-w-4xl space-y-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Edit className="h-6 w-6 text-primary" />
          <h1 className="page-heading">
            {t('title')}
          </h1>
        </div>
        <p className="text-label text-muted-foreground">{t('subtitle')}</p>
      </header>

      <Link
        href={`/knowledge-base/${id}`}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToArticle')}
      </Link>

      <KBArticleForm
        form={form}
        categories={categories}
        tagInput={tagInput}
        err={err}
        submitting={saveMut.isPending}
        submitLabel={t('submitLabel')}
        onFormChange={setForm}
        onTagInputChange={setTagInput}
        onAddTag={addTag}
        onRemoveTag={removeTag}
        onSubmit={submit}
        onCancel={() => router.push(`/knowledge-base/${id}`)}
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
