// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getKnowledgeBaseCategories, listKnowledgeBases } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  KnowledgeBaseListScreen as SharedKnowledgeBaseListScreen,
  type KnowledgeBaseCategoryItem,
  type KnowledgeBaseListItem,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { resolveContentCoverUrl } from '../lib/api-asset-url'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 10

/**
 * `GET /api/knowledge-base` 的裸行(apps/api/src/routes/other/knowledge-base-routes.ts:33-83):
 * 左连 category 与 users 后回 `{ id, title, summary, viewCount, updatedAt, categoryId,
 * categoryName, authorName }` —— 后两者可空(左连不到就是 null),端上按「没有就不渲染」处理。
 */
interface KbRawRow {
  id?: string | number
  title?: string | null
  summary?: string | null
  coverImage?: string | null
  updatedAt?: string | null
  categoryName?: string | null
  authorName?: string | null
}

interface KbListPayload {
  list?: KbRawRow[] | null
  total?: number
}

function toItem(raw: KbRawRow): KnowledgeBaseListItem {
  return {
    id: String(raw.id ?? ''),
    title: raw.title ?? '',
    summary: raw.summary ?? null,
    coverImage: resolveContentCoverUrl(raw.coverImage) ?? null,
    categoryName: raw.categoryName ?? null,
    authorName: raw.authorName ?? null,
    updatedAt: raw.updatedAt ?? null,
  }
}

/**
 * 知识库文章列表 —— RN 宿主壳,对齐 web `/knowledge-base`。
 *
 * 取数 / 分页 / 搜索去抖后的重取在此,渲染全在共享屏 `@ihui/rn-app` 的 KnowledgeBaseListScreen;
 * 点卡进 `KnowledgeEntryReading`(同域详情,`GET /api/knowledge-base/:id`)。
 *
 * ⚠️ 与 `KnowledgeBaseScreen`(路由 `KnowledgeBase`)**不是同一物**:那个屏列的是
 * `/api/knowledge/docs` 的 RAG 文档(`knowledge_docs` 表),本屏列 `knowledge_base` 表;
 * 两表 id 各自独立,把一边的 id 传给另一边只会 404,不要合并。
 *
 * `categoryId` 的 `'all'` 是后端哨兵值(见 knowledge-base-routes.ts 的 categoryFilterSchema:
 * 非 'all' 时必须是 uuid,畸形值会被 400 直接挡下)⇒ 除 'all' 外一律原样回传后端给的 uuid。
 */
export function KnowledgeBaseListScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()

  const [categories, setCategories] = useState<KnowledgeBaseCategoryItem[]>([])
  const [activeCategoryId, setActiveCategoryId] = useState('all')
  const [search, setSearch] = useState('')

  /**
   * 分类/搜索都进 fetcher 依赖 ⇒ 任一变化即重新取第 1 页(替换语义),与改造前
   * `useEffect(..., [load])` 同效;竞态守卫(切分类连点时只认最后一次结果)由
   * hook 的 requestSeq 承担,本屏不再自建。
   */
  const fetchItems = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      try {
        const res = await listKnowledgeBases<KbListPayload>({
          page,
          pageSize,
          ...(activeCategoryId !== 'all' ? { categoryId: activeCategoryId } : {}),
          ...(search ? { search } : {}),
        })
        if (!res.success) {
          return {
            success: false as const,
            error: apiFailureToText(res, t('knowledgeBase.loadFailed')),
          }
        }
        const rows = (res.data?.list ?? []).map(toItem).filter((item) => item.id.length > 0)
        // 后端 total 缺失时按本页条数兜底;回 0 会让 hasMore 恒 false、第二页永远取不到
        const total = typeof res.data?.total === 'number' ? res.data.total : rows.length
        return { success: true as const, data: { list: rows, total } }
      } catch {
        return { success: false as const, error: t('knowledgeBase.loadFailed') }
      }
    },
    [activeCategoryId, search, t],
  )

  const list = usePaginatedList<KnowledgeBaseListItem>(fetchItems, PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  /** 分类失败不顶整屏:筛选项少一排 ≠ 列表不可用,静默留空(与 web 的 useQuery 默认值同效) */
  useEffect(() => {
    let cancelled = false
    void (async () => {
      try {
        const res = await getKnowledgeBaseCategories()
        if (cancelled || !res.success) return
        setCategories(
          (res.data?.list ?? [])
            .map((c) => ({
              id: String(c.id ?? ''),
              name: c.name ?? '',
              count: typeof c.count === 'number' ? c.count : 0,
            }))
            .filter((c) => c.id.length > 0),
        )
      } catch {
        // 见上:静默
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <SharedKnowledgeBaseListScreen
      t={t}
      items={list.items}
      categories={categories}
      activeCategoryId={activeCategoryId}
      search={search}
      total={list.total}
      loading={list.loading}
      refreshing={list.refreshing}
      loadingMore={list.loadingMore}
      hasMore={list.hasMore}
      error={list.error}
      onBack={() => navigation.goBack()}
      onSelect={(item) => navigation.navigate('KnowledgeEntryReading', { id: item.id })}
      onCategoryChange={(id) => setActiveCategoryId(id)}
      onSearchChange={setSearch}
      onRefresh={list.refresh}
      onRetry={list.refresh}
      onLoadMore={list.loadMore}
      colorScheme={resolvedTheme}
    />
  )
}

export default KnowledgeBaseListScreen
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
