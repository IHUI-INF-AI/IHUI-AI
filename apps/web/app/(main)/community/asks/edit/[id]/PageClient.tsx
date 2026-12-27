// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { Loading } from '@ihui/ui-react'
import { toast } from '@/components/common/Toaster'
import { getAskById, updateAsk } from '@ihui/api-client'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { ErrorState } from '@/components/common/ErrorState'
import { useAuth } from '@/hooks/use-auth'
import { LoginRequiredCard } from '../../../_shared/ui'
import { parseTagsInput } from '../../../_shared/format'
import { AskEditForm } from '../AskEditForm'

interface AskDetail {
  id: string
  title: string
  content: string
  tags?: string[] | null
}

export default function AskEditByIdPage() {
  const t = useTranslations('asksEditFormPage')
  const tc = useTranslations('common')
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()
  const { isAuthenticated } = useAuth()
  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [tagsText, setTagsText] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  const {
    isLoading,
    isError: detailFailed,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['ask', 'edit', params.id],
    queryFn: async () => {
      const r = await getAskById(params.id)
      // 原文取不到绝不能再给空表单:那样保存会把原问题标题与正文洗掉
      if (!r.success) throw apiFailureToError(r)
      const ask = r.data.ask as unknown as AskDetail
      setTitle(ask.title ?? '')
      setContent(ask.content ?? '')
      setTagsText((ask.tags ?? []).join(', '))
      return r.data
    },
    enabled: !!params.id && isAuthenticated,
  })

  const updateMut = useMutation({
    mutationFn: async () => {
      setFormError(null)
      if (!title.trim() || !content.trim()) {
        throw new Error(t('required'))
      }
      const r = await updateAsk(params.id, {
        title: title.trim(),
        content: content.trim(),
        tags: parseTagsInput(tagsText),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['asks'] })
      void qc.invalidateQueries({ queryKey: ['ask', params.id] })
      void qc.invalidateQueries({ queryKey: ['ask-answers', params.id] })
      toast.success(tc('saved'))
      router.push(`/community/asks/${params.id}`)
    },
    onError: (e: Error) => setFormError(toUserFriendlyMessage(e)),
  })

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loading iconOnly size="md" className="mr-2 h-5 w-5" />
        {tc('loading')}
      </div>
    )
  }

  if (detailFailed) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-4">
        <ErrorState
          message={t('loadFailed')}
          hint={t('loadFailedHint')}
          onRetry={() => void refetchDetail()}
          retryLabel={tc('retry')}
        />
      </div>
    )
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <Link
        href={`/community/asks/${params.id}`}
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('backToDetail')}
      </Link>
      <h1 className="page-title">{t('editTitle')}</h1>
      {!isAuthenticated ? (
        <LoginRequiredCard title={t('loginTitle')} hint={t('loginHint')} actionLabel={tc('login')} />
      ) : (
        <AskEditForm
          title={title}
          setTitle={setTitle}
          content={content}
          setContent={setContent}
          tagsText={tagsText}
          setTagsText={setTagsText}
          formError={formError}
          pending={updateMut.isPending}
          onSubmit={() => updateMut.mutate()}
          onCancel={() => router.push(`/community/asks/${params.id}`)}
          isEdit={true}
        />
      )}
    </div>
  )
}