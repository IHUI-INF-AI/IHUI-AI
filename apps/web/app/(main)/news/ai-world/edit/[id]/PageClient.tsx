// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { toUserFriendlyMessage } from '@ihui/shared/utils'
import { errorMessageWithFallback } from '@/lib/error-message'
import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { ChevronLeft } from 'lucide-react'
import { toast } from '@/components/common/Toaster'

import { apiOrThrow } from '@/lib/api'
import { navigateBackOr } from '@/lib/browser-back'
import { Loading, Button, Card, CardContent, Input, NativeSelect, Textarea } from '@ihui/ui-react'
import { PageShell } from '@/components/common'
import { ErrorState } from '@/components/common/ErrorState'

interface AiWorldItem {
  id: string
  categoryId: string | null
  title: string
  content: string | null
  coverImage: string | null
}
interface Category {
  id: string
  name: string
}
interface CategoriesData {
  list: Category[]
}


/** AI 世界条目编辑（Web 原生版，2026-12-20 收口）。 */
export default function AiWorldEditPage() {
  const t = useTranslations('aiWorldEditPage')
  const params = useParams<{ id: string }>()
  const router = useRouter()

  const worldQ = useQuery({
    queryKey: ['ai-world', 'detail', params.id],
    queryFn: () =>
      apiOrThrow<{ world: AiWorldItem }>(`/api/ai-world/${params.id}`).then((d) => d.world),
    enabled: Boolean(params.id),
  })

  const catsQ = useQuery({
    queryKey: ['ai-world', 'categories'],
    queryFn: () => apiOrThrow<CategoriesData>('/api/ai-world/categories'),
  })

  const [form, setForm] = useState({
    name: '',
    description: '',
    categoryId: '',
    coverImage: '',
  })
  const [err, setErr] = useState('')
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    if (worldQ.data && !hydrated) {
      const w = worldQ.data
      setForm({
        name: w.title ?? '',
        description: w.content ?? '',
        categoryId: w.categoryId ?? '',
        coverImage: w.coverImage ?? '',
      })
      setHydrated(true)
    }
  }, [worldQ.data, hydrated])

  const updateMut = useMutation({
    mutationFn: () => {
      const body = {
        title: form.name.trim(),
        content: form.description.trim() || undefined,
        categoryId: form.categoryId || undefined,
        coverImage: form.coverImage.trim() || undefined,
      }
      return apiOrThrow<unknown>(`/api/ai-world/${params.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      })
    },
    onSuccess: () => {
      toast.success(t('toastUpdated'))
      router.push(`/news/ai-world/${params.id}`)
    },
    onError: (e: Error) => setErr(toUserFriendlyMessage(e)),
  })

  const onChange = useCallback((patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }))
  }, [])

  const onSubmit = useCallback(() => {
    setErr('')
    if (!form.name.trim()) {
      setErr(t('errNameRequired'))
      return
    }
    updateMut.mutate()
  }, [form.name, t, updateMut])

  if (worldQ.isLoading) {
    return (
      <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-2xl space-y-5">
        <Button variant="ghost" size="sm" onClick={() => navigateBackOr(router, '/news/ai-world')}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {t('back')}
        </Button>
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loading iconOnly size="md" className="mr-2 h-4 w-4" />
          {t('loading')}
        </div>
      </PageShell>
    )
  }

  if (worldQ.error && !worldQ.data) {
    return (
      <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-2xl space-y-5">
        <Button variant="ghost" size="sm" onClick={() => navigateBackOr(router, '/news/ai-world')}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {t('back')}
        </Button>
        <ErrorState
          message={errorMessageWithFallback(worldQ.error)}
          onRetry={() => void worldQ.refetch()}
          retryLabel={t('save')}
        />
      </PageShell>
    )
  }

  return (
    <PageShell backFallbackHref="/news/ai-world" className="mx-auto w-full max-w-2xl space-y-5">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" onClick={() => navigateBackOr(router, '/news/ai-world')}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          {t('back')}
        </Button>
      </div>

      <header className="space-y-1">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          {t('subtitle')}
        </p>
        <h1 className="text-display font-semibold tracking-tight">{t('title')}</h1>
      </header>

      <Card>
        <CardContent className="space-y-4 p-4 min-[640px]:p-5">
          <div className="space-y-2">
            <label htmlFor="aw-name" className="text-label font-medium text-muted-foreground">
              {t('nameLabel')}
            </label>
            <Input
              id="aw-name"
              value={form.name}
              onChange={(e) => onChange({ name: e.target.value })}
              placeholder={t('namePlaceholder')}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="aw-desc" className="text-label font-medium text-muted-foreground">
              {t('descLabel')}
            </label>
            <Textarea
              id="aw-desc"
              value={form.description}
              onChange={(e) => onChange({ description: e.target.value })}
              placeholder={t('descPlaceholder')}
              rows={5}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="aw-cat" className="text-label font-medium text-muted-foreground">
              {t('categoryLabel')}
            </label>
            <NativeSelect
              id="aw-cat"
              value={form.categoryId}
              onChange={(e) => onChange({ categoryId: e.target.value })}
              disabled={catsQ.isLoading}
            >
              <option value="">{t('noCategory')}</option>
              {(catsQ.data?.list ?? []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
            {catsQ.error ? (
              <div className="flex flex-wrap items-center gap-2 text-label text-destructive">
                <span>{errorMessageWithFallback(catsQ.error)}</span>
                <Button size="xs" variant="outline" onClick={() => void catsQ.refetch()}>
                  {t('save')}
                </Button>
              </div>
            ) : null}
          </div>

          <div className="space-y-2">
            <label htmlFor="aw-cover" className="text-label font-medium text-muted-foreground">
              {t('coverLabel')}
            </label>
            <Input
              id="aw-cover"
              value={form.coverImage}
              onChange={(e) => onChange({ coverImage: e.target.value })}
              placeholder={t('coverPlaceholder')}
            />
          </div>

          {err ? (
            <div className="rounded-xl bg-destructive-soft p-3 text-body text-destructive">{err}</div>
          ) : null}

          <div className="flex flex-wrap gap-2 pt-1">
            <Button disabled={updateMut.isPending} onClick={onSubmit}>
              {updateMut.isPending ? (
                <Loading iconOnly size="md" className="h-4 w-4" />
              ) : null}
              {updateMut.isPending ? t('submitting') : t('save')}
            </Button>
            <Button variant="outline" onClick={() => navigateBackOr(router, '/news/ai-world')}>
              {t('cancel')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  )
}
