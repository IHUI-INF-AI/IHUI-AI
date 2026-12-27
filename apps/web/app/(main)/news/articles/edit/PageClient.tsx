// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Edit } from 'lucide-react'
import { Loading } from '@ihui/ui-react'

import {
  getArticleDetail,
  listArticleCategories,
  publishArticle,
  updateArticle,
} from '@ihui/api-client'
import type { ArticleDetail } from '../types'
import { ArticleEditForm } from './ArticleEditForm'
import { ErrorState } from '@/components/common/ErrorState'
import { EMPTY_FORM } from './types'
import type { ArticleForm, ArticleCategoryOption } from './types'

export default function ArticleEditPage() {
  const t = useTranslations('articles')
  const tc = useTranslations('common')
  const router = useRouter()
  const searchParams = useSearchParams()
  const editId = searchParams.get('id')
  const isEdit = !!editId
  const qc = useQueryClient()

  const [form, setForm] = React.useState<ArticleForm>(EMPTY_FORM)
  const [err, setErr] = React.useState<string | null>(null)

  const { data: categories = [] } = useQuery({
    queryKey: ['articles', 'categories'],
    queryFn: async () => {
      const r = await listArticleCategories<{ list: ArticleCategoryOption[] }>()
      if (!r.success) throw new Error(r.error)
      return r.data.list ?? []
    },
  })

  const {
    data: existing,
    isLoading: loadingDetail,
    isError: detailFailed,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['article', 'detail', editId],
    queryFn: async () => {
      const r = await getArticleDetail<ArticleDetail>(editId as string)
      return unwrapApiResult(r)
    },
    enabled: isEdit,
  })

  React.useEffect(() => {
    if (!isEdit || !existing) return
    setForm({
      title: existing.title ?? '',
      summary: existing.summary ?? '',
      content: (existing as ArticleDetail & { content?: string }).content ?? '',
      categoryId: existing.categoryId ?? '',
      coverImage: existing.coverImage ?? '',
    })
  }, [isEdit, existing])

  const saveMut = useMutation({
    mutationFn: async () => {
      const body = {
        title: form.title.trim(),
        summary: form.summary.trim() || undefined,
        content: form.content,
        categoryId: form.categoryId || undefined,
        coverImage: form.coverImage.trim() || undefined,
      }
      const r = isEdit && editId ? await updateArticle(editId, body) : await publishArticle(body)
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['articles'] })
      qc.invalidateQueries({ queryKey: ['articles', 'my'] })
      router.push(isEdit && editId ? `/news/articles/${editId}` : '/learn/me/my-articles')
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(null)
    if (!form.title.trim()) {
      setErr(t('titleRequired'))
      return
    }
    if (!form.content.trim()) {
      setErr(t('contentRequired'))
      return
    }
    saveMut.mutate()
  }

  if (loadingDetail && isEdit) {
    return (
      <div className="flex justify-center py-8">
        <Loading iconOnly size="md" className="h-5 w-5 text-muted-foreground" />
      </div>
    )
  }

  // 原文取不到就不能给一张空表单:用户在空白稿上保存等于把已发布正文洗掉
  if (detailFailed && isEdit) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-6">
        <ErrorState
          message={tc('loadFailed')}
          hint="为避免用空稿覆盖原文，已停止加载编辑表单"
          onRetry={() => void refetchDetail()}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 px-4 py-4">
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <Edit className="h-6 w-6 text-primary" />
          <h1 className="page-heading">
            {isEdit ? t('editTitle', { default: '编辑文章' }) : t('editTitle')}
          </h1>
        </div>
        <p className="text-label text-muted-foreground">{t('editSubtitle')}</p>
      </header>

      <Link
        href={isEdit && editId ? `/news/articles/${editId}` : '/news/articles'}
        className="inline-flex items-center gap-1 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        {t('backToList')}
      </Link>

      <ArticleEditForm
        form={form}
        categories={categories}
        isEdit={isEdit}
        isPending={saveMut.isPending}
        err={err}
        onFormChange={setForm}
        onSubmit={submit}
        onCancel={() =>
          router.push(isEdit && editId ? `/news/articles/${editId}` : '/news/articles')
        }
      />
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
