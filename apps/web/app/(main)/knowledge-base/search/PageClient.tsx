// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * 知识库搜索结果页 — 承载器。
 *
 * 渲染体走共享屏 KnowledgeBaseListScreen(与列表页、RN、小程序同一份);与列表页的差别只在取数端点
 * 与 URL 驱动:本页走 searchKnowledgeBase(关键词 + 分类都来自 URL),搜索词/分类变了只改 URL,
 * 由 useSearchParams 回流触发重查。旧页的关键词高亮(<mark>)在共享屏形态下不保留 —— 标题与摘要
 * 仍是原文,信息不减,只少了黄底标记。
 */

import * as React from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Loader2 } from 'lucide-react'

import { searchKnowledgeBase } from '@ihui/api-client'
import { useAuthGate } from '@/hooks/use-auth-gate'
import { AuthGatePrompt } from '@/components/common'
import {
  KnowledgeBaseListScreen,
  type KnowledgeBaseListItem,
} from '@ihui/rn-app/pilot'

const PAGE_SIZE = 50

interface KBArticle {
  id: string
  title: string
  summary?: string | null
  categoryName?: string | null
  authorName?: string | null
  updatedAt?: string | null
}

interface KBSearchData {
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

function SearchContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const t = useTranslations('knowledgeBase')
  const tSearch = useTranslations('knowledgeBase.search')
  const tGate = useTranslations('chatHistory')
  const { ready, allow } = useAuthGate()

  const q = searchParams.get('q') ?? ''
  const category = searchParams.get('category') ?? 'all'

  const [items, setItems] = React.useState<KnowledgeBaseListItem[]>([])
  const [total, setTotal] = React.useState(0)
  const [loading, setLoading] = React.useState(false)
  const [refreshing, setRefreshing] = React.useState(false)
  const [error, setError] = React.useState('')

  const load = React.useCallback(
    async (mode: 'first' | 'refresh') => {
      if (!q.trim()) {
        setItems([])
        setTotal(0)
        setError('')
        return
      }
      if (mode === 'first') setLoading(true)
      else setRefreshing(true)
      setError('')
      try {
        const res = await searchKnowledgeBase<KBSearchData>(
          q,
          category !== 'all' ? { categoryId: category, pageSize: PAGE_SIZE } : { pageSize: PAGE_SIZE },
        )
        if (!res.success) throw new Error(res.error || 'searchFailed')
        const data = res.data
        setItems((data.list ?? []).map(toItem))
        setTotal(data.total ?? 0)
      } catch (e) {
        setError((e as Error).message)
        setItems([])
        setTotal(0)
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [q, category],
  )

  React.useEffect(() => {
    if (!allow) return
    void load('first')
  }, [allow, load])

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-8 text-muted-foreground">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        {tSearch('searching')}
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
    <KnowledgeBaseListScreen
      t={t}
      titleText={tSearch('title')}
      subtitleText={q ? tSearch('resultSummary', { q, count: total }) : undefined}
      emptyText={q ? tSearch('noResult') : tSearch('inputKeyword')}
      items={items}
      categories={[]}
      activeCategoryId={category}
      search={q}
      total={total}
      loading={loading}
      refreshing={refreshing}
      loadingMore={false}
      hasMore={false}
      error={error}
      onBack={() => router.push('/knowledge-base')}
      onSelect={(item) => router.push(`/knowledge-base/${item.id}`)}
      onCategoryChange={() => undefined}
      onSearchChange={(next) => {
        const kw = next.trim()
        router.replace(
          kw
            ? `/knowledge-base/search?q=${encodeURIComponent(kw)}${category !== 'all' ? `&category=${encodeURIComponent(category)}` : ''}`
            : '/knowledge-base/search',
        )
      }}
      onRefresh={() => void load('refresh')}
      onRetry={() => void load('first')}
      onLoadMore={() => undefined}
    />
  )
}

export default function KBSearchPage() {
  return (
    <React.Suspense
      fallback={
        <div className="py-10 text-center text-muted-foreground">
          <Loader2 className="inline h-4 w-4 animate-spin" />
        </div>
      }
    >
      <SearchContent />
    </React.Suspense>
  )
}
