// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import * as React from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ArrowLeft, Loader2 } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { apiOrThrow } from '@/lib/api'
import { Button, Card, CardContent, Input, Textarea } from '@ihui/ui-react'
import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { PageShell } from '@/components/common'
import { useAuth } from '@/hooks/use-auth'
import { LoginRequiredCard } from '../../_shared/ui'

/** 创建圈子（Web 原生版）。 */
export default function CircleCreatePage() {
  const t = useTranslations('circleCreate')
  const tc = useTranslations('common')
  const router = useRouter()
  const qc = useQueryClient()
  const { isAuthenticated } = useAuth()

  const [name, setName] = React.useState('')
  const [description, setDescription] = React.useState('')
  const [error, setError] = React.useState<string | null>(null)

  const createMut = useMutation({
    mutationFn: async () => {
      setError(null)
      if (!name.trim()) {
        const msg = t('nameRequired')
        setError(msg)
        throw new Error(msg)
      }
      return apiOrThrow<{ circle: { id: string } }>('/api/circles', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || undefined,
        }),
      })
    },
    onSuccess: (res) => {
      toast.success(t('created'))
      void qc.invalidateQueries({ queryKey: ['circles'] })
      const id = res?.circle?.id
      router.push(id ? `/community/circles/${id}` : '/community/circles')
    },
    onError: (e: Error) => setError(toUserFriendlyMessage(e)),
  })

  return (
    <PageShell backFallbackHref="/community/circles" className="mx-auto w-full max-w-2xl space-y-5">
      <div className="space-y-2">
        <Link
          href="/community/circles"
          className="inline-flex items-center gap-1.5 text-body text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {tc('back')}
        </Link>
        <h1 className="text-display font-semibold tracking-tight">{t('title')}</h1>
      </div>

      {!isAuthenticated ? (
        <LoginRequiredCard title={t('loginTitle')} hint={t('loginHint')} actionLabel={tc('login')} />
      ) : (
        <Card>
          <CardContent className="space-y-4 p-4 min-[640px]:p-5">
            <div className="space-y-2">
              <label htmlFor="circle-name" className="text-label font-medium text-muted-foreground">
                {t('name')}
              </label>
              <Input
                id="circle-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('namePlaceholder')}
                maxLength={100}
              />
            </div>
            <div className="space-y-2">
              <label htmlFor="circle-desc" className="text-label font-medium text-muted-foreground">
                {t('description')}
              </label>
              <Textarea
                id="circle-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('descPlaceholder')}
                rows={4}
                maxLength={2000}
              />
            </div>
            {error ? (
              <div className="rounded-xl bg-destructive/10 p-3 text-body text-destructive">
                {error}
              </div>
            ) : null}
            <div className="flex flex-wrap gap-2 pt-1">
              <Button disabled={createMut.isPending} onClick={() => createMut.mutate()}>
                {createMut.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : null}
                {t('submit')}
              </Button>
              <Button variant="tertiary" onClick={() => router.push('/community/circles')}>
                {tc('cancel')}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </PageShell>
  )
}