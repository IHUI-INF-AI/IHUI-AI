// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { unwrapApiResult } from '@/lib/api-result'
import * as React from 'react'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { getAskById, updateAsk } from '@ihui/api-client'
import { ErrorState } from '@/components/common/ErrorState'
import { AskEditForm } from '../AskEditForm'

interface AskDetail {
  id: string
  title: string
  content: string
  tags?: string[] | null
}

export default function AskEditByIdPage() {
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const qc = useQueryClient()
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
      if (!r.success) throw new Error(r.error || 'loadFailed')
      const ask = r.data.ask as unknown as AskDetail
      setTitle(ask.title ?? '')
      setContent(ask.content ?? '')
      setTagsText((ask.tags ?? []).join(', '))
      return r.data
    },
    enabled: !!params.id,
  })

  const updateMut = useMutation({
    mutationFn: async () => {
      setFormError(null)
      if (!title.trim() || !content.trim()) {
        setFormError('标题和内容不能为空')
        throw new Error('标题和内容不能为空')
      }
      const tags = tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
      const r = await updateAsk(params.id, {
        title: title.trim(),
        content: content.trim(),
        tags,
      })
      return unwrapApiResult(r)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['asks'] })
      qc.invalidateQueries({ queryKey: ['ask', params.id] })
      router.push(`/community/asks/${params.id}`)
    },
    onError: (e: Error) => setFormError(e.message),
  })

  if (isLoading) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        加载中...
      </div>
    )
  }

  if (detailFailed) {
    return (
      <div className="mx-auto w-full max-w-3xl px-4 py-4">
        <ErrorState
          message="问题内容加载失败"
          hint="为避免用空内容覆盖原问题，已停止加载编辑表单"
          onRetry={() => void refetchDetail()}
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
        <ArrowLeft className="h-4 w-4" />
        返回问题详情
      </Link>
      <h1 className="page-title">编辑问题</h1>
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
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
