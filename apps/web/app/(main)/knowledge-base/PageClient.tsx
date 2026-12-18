// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 知识库列表页 — 承载器。
 *
 * 渲染体走共享屏 KnowledgeBaseListScreen(与 RN / 小程序同一份):横滑分类 chips + 搜索 + 卡片列表
 * + 上拉加载更多。本端只保留取数与平台门:listKnowledgeBases / getKnowledgeBaseCategories 取数、
 * 登录态门(AuthGatePrompt 是 Web 平台特有)、路由跳转。
 *
 * 形态与旧页的差异:旧页是桌面左侧分类栏 + 底部分页按钮(10 条/页);共享屏统一为移动形态
 * (横滑 chips + 无限加载,20 条/批),信息项(title/summary/分类/作者/日期)一项不少。
 */

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import { getKnowledgeBaseCategories, listKnowledgeBases } from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import {
  KnowledgeBaseListScreen,
  type KnowledgeBaseCategoryItem,
  type KnowledgeBaseListItem,
} from '@ihui/rn-app/pilot'

const PAGE_SIZE = 20

interface KBCategory {
  id: string
  name: string
  count?: number
}

interface KBArticle {
  id: string
  title: string
  summary?: string | null
  categoryName?: string | null
  authorName?: string | null
  updatedAt?: string | null
}

interface KBListData {
  list: KBArticle[]
  total: number
}

function toItem(a: KBArticle): KnowledgeBaseListItem {
  return {
    id: a.id,
    title: a.title,
    summary: a.summary ?? null,
    categoryName: a.categoryName ?? null,
    authorName: a.authorName ?? null,
    updatedAt: a.updatedAt ?? null,
  }
}

export default function KnowledgeBasePageClient() {
  const router = useRouter()
  const t = useTranslations('knowledgeBase')
  const tList = useTranslations('knowledgeBase.list')
  const tCommon = useTranslations('common')
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()

  const [search, setSearch] = React.useState('')
  const [categoryId, setCategoryId] = React.useState('all')
  const [items, setItems] = React.useState<KnowledgeBaseListItem[]>([])
  const [categories, setCategories] = React.useState<KnowledgeBaseCategoryItem[]>([])
  const [categoriesError, setCategoriesError] = React.useState(false)
  const [categoryReloadKey, setCategoryReloadKey] = React.useState(0)
  const [total, setTotal] = React.useState(0)
  const [page, setPage] = React.useState(1)
  const [loading, setLoading] = React.useState(true)
  const [refreshing, setRefreshing] = React.useState(false)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState('')

  // 分类取不到时列表仍可用，但明确提示并提供重试，不让筛选静默消失
  React.useEffect(() => {
    if (!allow) return
    let cancelled = false
    setCategoriesError(false)
    void (async () => {
      try {
        const res = await getKnowledgeBaseCategories<KBCategory>()
        if (cancelled) return
        if (!res.success) {
          setCategoriesError(true)
          return
        }
        setCategories(
          (res.data.list ?? []).map((c) => ({ id: c.id, name: c.name, count: c.count ?? 0 })),
        )
      } catch {
        if (!cancelled) setCategoriesError(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [allow, categoryReloadKey])

  const load = React.useCallback(
    async (targetPage: number, mode: 'first' | 'refresh' | 'more') => {
      if (mode === 'first') setLoading(true)
      if (mode === 'refresh') setRefreshing(true)
      if (mode === 'more') setLoadingMore(true)
      setError('')
      try {
        const res = await listKnowledgeBases({
          page: targetPage,
          pageSize: PAGE_SIZE,
          ...(categoryId !== 'all' ? { categoryId } : {}),
          ...(search ? { search } : {}),
        })
        if (!res.success) throw new Error(res.error || 'loadFailed')
        const data = res.data as KBListData
        const next = (data.list ?? []).map(toItem)
        setTotal(data.total ?? 0)
        setPage(targetPage)
        setItems((prev) => (mode === 'more' ? [...prev, ...next] : next))
      } catch (e) {
        setError((e as Error).message)
        if (mode !== 'more') setItems([])
      } finally {
        setLoading(false)
        setRefreshing(false)
        setLoadingMore(false)
      }
    },
    [categoryId, search],
  )

  React.useEffect(() => {
    if (!allow) return
    void load(1, 'first')
  }, [allow, load])

  const hasMore = items.length < total

  if (!ready) {
    return (
      <div className="empty-state-center">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {tCommon('loading')}
      </div>
    )
  }

  if (!allow) {
    return (
      <div className="px-4 py-6">
        <AuthGatePrompt message={tGate('loginRequired')} />
      </div>
    )
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      {categoriesError && (
        <div
          role="alert"
          className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-label text-destructive"
        >
          <span>{tCommon('loadFailed')}</span>
          <button
            type="button"
            onClick={() => setCategoryReloadKey((k) => k + 1)}
            className="shrink-0 underline underline-offset-2 hover:text-foreground"
          >
            {tCommon('retry')}
          </button>
        </div>
      )}
      <KnowledgeBaseListScreen
        t={t}
      titleText={tList('title')}
      subtitleText={tList('subtitle')}
      items={items}
      categories={categories}
      activeCategoryId={categoryId}
      search={search}
      total={total}
      loading={loading}
      refreshing={refreshing}
      loadingMore={loadingMore}
      hasMore={hasMore}
      error={error}
      onBack={() => router.back()}
      onSelect={(item) => router.push(`/knowledge-base/${item.id}`)}
      onCategoryChange={(next) => {
        setCategoryId(next)
        setItems([])
        setTotal(0)
      }}
      onSearchChange={(next) => {
        setSearch(next)
        setItems([])
        setTotal(0)
      }}
      onRefresh={() => void load(1, 'refresh')}
      onRetry={() => void load(1, 'first')}
      onLoadMore={() => {
          if (hasMore && !loadingMore && !loading) void load(page + 1, 'more')
        }}
      />
    </div>
  )
}
