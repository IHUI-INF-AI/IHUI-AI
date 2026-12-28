// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft } from 'lucide-react'
import { toast } from '@/components/common/Toaster'
import { createAsk } from '@ihui/api-client'
import { apiFailureToError, toUserFriendlyMessage } from '@ihui/shared/utils'
import { useAuth } from '@/hooks/use-auth'
import { LoginRequiredCard } from '../../_shared/ui'
import { parseTagsInput } from '../../_shared/format'
import { AskEditForm } from './AskEditForm'

export default function AskCreatePage() {
  const t = useTranslations('asksEditFormPage')
  const tc = useTranslations('common')
  const router = useRouter()
  const qc = useQueryClient()
  const { isAuthenticated } = useAuth()
  const [title, setTitle] = React.useState('')
  const [content, setContent] = React.useState('')
  const [tagsText, setTagsText] = React.useState('')
  const [formError, setFormError] = React.useState<string | null>(null)

  const createMut = useMutation({
    mutationFn: async () => {
      setFormError(null)
      if (!title.trim() || !content.trim()) {
        throw new Error(t('required'))
      }
      const r = await createAsk({
        title: title.trim(),
        content: content.trim(),
        tags: parseTagsInput(tagsText),
      })
      if (!r.success) throw apiFailureToError(r)
      return r.data as unknown as { ask: { id: string } }
    },
    onSuccess: (data) => {
      toast.success(t('created'))
      void qc.invalidateQueries({ queryKey: ['asks'] })
      const newId = data?.ask?.id
      router.push(newId ? `/community/asks/${newId}` : '/community/asks')
    },
    onError: (e: Error) => setFormError(toUserFriendlyMessage(e)),
  })

  return (
    <div className="mx-auto w-full max-w-3xl space-y-4 px-4 py-4">
      <Link
        href="/community/asks"
        className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        {t('backToList')}
      </Link>
      <h1 className="page-title">{t('publishTitle')}</h1>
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
          pending={createMut.isPending}
          onSubmit={() => createMut.mutate()}
          onCancel={() => router.push('/community/asks')}
          isEdit={false}
        />
      )}
    </div>
  )
}