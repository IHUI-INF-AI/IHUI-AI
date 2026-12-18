// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// ai-entry-exempt: 空态由 AiWorldCollectionScreen 的 EmptyState 渲染,AI 出口在该组件 until 2027-03-08
import { useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { useTranslations } from 'next-intl'

import { apiOrThrow } from '@/lib/api'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { useTheme } from '@/hooks/use-theme'
import { AiWorldCollectionScreen } from '@ihui/rn-app/pilot'

interface AiWorldItem {
  id: string
  title: string
  coverImage: string | null
  viewCount: number
  createdAt: string
}
interface ListData {
  list: AiWorldItem[]
}

const messageOf = (e: unknown) => (e instanceof Error ? e.message : e ? String(e) : '')

/**
 * AI 世界「我的收藏」承载器:登录门 + 取数 + 导航注入,渲染体走共享屏
 * AiWorldCollectionScreen(variant=favorites)。
 * 文案沿用旧页的中文字面量(该页从未走 i18n,收编不新增 i18n 债务);
 * 空态里的 AiAssistButton(问 AI 为什么空)未保留 —— 屏的空态无自定义槽,属已定档形态降级。
 */
export default function AiWorldFavoritesPage() {
  const router = useRouter()
  const t = useTranslations()
  const { allow } = useAuthGate()
  const { resolvedTheme } = useTheme()

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['ai-world', 'favorites'],
    queryFn: () => apiOrThrow<ListData>('/api/ai-world/favorites'),
    enabled: allow,
  })

  const items = useMemo(
    () =>
      (data?.list ?? []).map((item) => ({
        id: item.id,
        title: item.title,
        coverImage: item.coverImage,
        viewCount: item.viewCount,
        date: item.createdAt,
      })),
    [data],
  )

  const onBack = useCallback(() => router.push('/news/ai-world'), [router])
  const onLogin = useCallback(() => router.push('/login'), [router])
  const onPressItem = useCallback((id: string) => router.push(`/news/ai-world/${id}`), [router])
  const onRefresh = useCallback(() => void refetch(), [refetch])

  return (
    <AiWorldCollectionScreen
      t={t}
      onBack={onBack}
      variant="favorites"
      title="收藏的项目"
      subtitle="你收藏的 AI 世界项目"
      emptyText="暂无收藏"
      loginRequiredText={allow ? '' : '请先登录后查看收藏的项目'}
      loginLabel="去登录"
      onLogin={onLogin}
      loading={allow && isLoading}
      refreshing={false}
      error={allow && error ? messageOf(error) : ''}
      onRetry={() => {
        onRefresh()
      }}
<<<<<<<< HEAD:apps/web/app/(main)/news/ai-world/favorites/page.tsx
      onRefresh={onRefresh}
      items={items}
      onPressItem={onPressItem}
      colorScheme={resolvedTheme === 'dark' ? 'dark' : 'light'}
    />
========
    >
      <DialogContent>
        <form onSubmit={onSubmit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{editing ? t('editTitle') : t('createTitle')}</DialogTitle>
          </DialogHeader>
          {FIELDS.map((f) => (
            <div key={f.key} className="space-y-2">
              <Label htmlFor={`f-${f.key}`}>{t(f.label)}</Label>
              {f.type === 'textarea' ? (
                <Textarea
                  id={`f-${f.key}`}
                  value={form[f.key]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  className={TEXTAREA_CLASS}
                  rows={3}
                  placeholder={t('placeholderEnter', { field: t(f.label) })}
                />
              ) : (
                <Input
                  id={`f-${f.key}`}
                  value={form[f.key]}
                  onChange={(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
                    setForm({ ...form, [f.key]: e.target.value })
                  }
                  placeholder={t('placeholderEnter', { field: t(f.label) })}
                />
              )}
            </div>
          ))}
          <DialogFooter>
            <Button type="button" variant="tertiary" onClick={onClose} disabled={savePending}>
              {t('cancel')}
            </Button>
            <Button type="submit" disabled={savePending}>
              {savePending && <Loader2 className="h-4 w-4 animate-spin" />}
              {t('save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
>>>>>>>> origin/main:apps/web/app/(main)/admin/about-us/AboutUsDialog.tsx
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
