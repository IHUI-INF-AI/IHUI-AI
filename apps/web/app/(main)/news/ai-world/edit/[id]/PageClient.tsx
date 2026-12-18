// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { apiOrThrow } from '@/lib/api'
import { useTheme } from '@/hooks/use-theme'
import { AiWorldEditScreen } from '@ihui/rn-app/pilot'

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

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * AI 世界条目编辑承载器:取数 + 水合 + 提交,渲染体走共享屏 AiWorldEditScreen。
 *
 * Web 原页的 config 输入框不保留:后端 PUT 的 zod 里没有 config 字段,提交即被静默 strip
 * ⇒ 那个框填了也不生效(骗人的输入),共享屏同口径不提供(见屏头注)。
 * 词条走根翻译器(屏内用 aiWorldEditPage.*)。
 */
export default function AiWorldEditPage() {
  const t = useTranslations()
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const { resolvedTheme } = useTheme()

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
      toast.success(t('aiWorldEditPage.toastUpdated'))
      router.push(`/news/ai-world/${params.id}`)
    },
    onError: (e: Error) => setErr(e.message),
  })

  const onChange = useCallback((patch: Partial<typeof form>) => {
    setForm((f) => ({ ...f, ...patch }))
  }, [])

  const onSubmit = useCallback(() => {
    setErr('')
    if (!form.name.trim()) {
      setErr(t('aiWorldEditPage.errNameRequired'))
      return
    }
    updateMut.mutate()
  }, [form.name, t, updateMut])

  const onBack = useCallback(() => router.back(), [router])
  const onRetry = useCallback(() => void worldQ.refetch(), [worldQ])
  const onRetryCategories = useCallback(() => void catsQ.refetch(), [catsQ])

  return (
    <AiWorldEditScreen
      t={t}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
      onBack={onBack}
      loading={worldQ.isLoading}
      error={worldQ.error && !worldQ.data ? messageOf(worldQ.error) : ''}
      onRetry={onRetry}
      form={form}
      onChange={onChange}
      formError={err}
      categories={catsQ.data?.list ?? []}
      categoriesLoading={catsQ.isLoading}
      categoriesError={catsQ.error ? messageOf(catsQ.error) : ''}
      onRetryCategories={onRetryCategories}
      saving={updateMut.isPending}
      onSubmit={onSubmit}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
