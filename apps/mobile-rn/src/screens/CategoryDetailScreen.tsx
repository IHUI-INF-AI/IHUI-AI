// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { useI18n } from '../i18n'
import { CategoryDetailScreen as SharedCategoryDetailScreen } from '@ihui/rn-app'
import { getAgents, getCategoryDetail } from '@ihui/api-client'
import { apiFailureToText, toUserFriendlyMessage } from '@ihui/shared/utils'
import { resolveWebAssetUrl } from '../lib/web-asset-url'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface AgentItem {
  id: string
  name: string
  description?: string
  cover?: string
  avatar?: string | null
  useCount?: number
}

const AGENTS_PAGE_SIZE = 20

function sortItems<T extends { useCount?: number }>(list: T[], tab: string): T[] {
  if (tab === '热门') return [...list].sort((a, b) => (b.useCount ?? 0) - (a.useCount ?? 0))
  if (tab === '最新') return [...list].reverse()
  return list
}

export default function CategoryDetailScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const route = useRoute<RouteProp<RootStackParamList, 'CategoryDetail'>>()

  const [activeTab, setActiveTab] = useState('推荐')
  const [meta, setMeta] = useState<{
    name: string
    description?: string | null
    icon?: string | null
  } | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await getCategoryDetail(route.params.categoryId)
      if (!cancelled && res.success && res.data) setMeta(res.data)
    })()
    return () => {
      cancelled = true
    }
  }, [route.params.categoryId])

  /**
   * 切 tab 的旧实现:只改 tab + 清列表 + page=1,靠 `load` 依赖 page 重跑。
   * 迁到 hook 后 `activeTab` 进 fetcher 依赖 ⇒ fetcher 换身份 ⇒ hook 重新取第 1 页
   * (initial 分支,替换而非追加),切档时旧档数据不会留在列表里。
   */
  const fetchAgents = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      try {
        const res = await getAgents({
          page,
          pageSize,
          categoryId: route.params.categoryId,
          status: 'published',
        })
        // success:false 不会抛异常,旧代码把它当空列表 ⇒ 用户看到"暂无数据"以为分类下真没智能体
        if (!res.success) {
          return {
            success: false as const,
            error: apiFailureToText(res, t('common.loadFailPullRetry')),
          }
        }
        const mapped: AgentItem[] = (res.data?.list ?? []).map((a) => ({
          id: a.agentId,
          name: a.name,
          description: a.description,
          cover: resolveWebAssetUrl(a.cover) ?? undefined,
          avatar: resolveWebAssetUrl(a.avatar) ?? undefined,
          useCount: a.usageCount,
        }))
        return { success: true as const, data: sortItems(mapped, activeTab) }
      } catch (e: unknown) {
        const detail = errorMessageOr(e, typeof e === 'string' ? e : '')
        return {
          success: false as const,
          error: detail.trim() ? toUserFriendlyMessage(e) : t('common.loadFailPullRetry'),
        }
      }
    },
    [activeTab, route.params.categoryId, t],
  )

  const list = usePaginatedList<AgentItem>(fetchAgents, AGENTS_PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  const onAgentPress = useCallback(
    (id: string) => {
      navigation.navigate('AgentDetail', { id })
    },
    [navigation],
  )

  return (
    <SharedCategoryDetailScreen
      t={t}
      items={list.items}
      activeTab={activeTab}
      loading={list.loading}
      hasMore={list.hasMore}
      error={list.error}
      onTabChange={(tab) => {
        if (tab === activeTab) return
        // 切 tab 必须回到第 1 页并清空上一档数据:旧代码只改 tab 和本地排序、page 留在
        // 上档翻到的页码,新 tab 的第 1 页从不请求,追加分支还会把两档数据拼在一起(重复+串味)
        setActiveTab(tab)
      }}
      onLoadMore={list.loadMore}
      onAgentPress={onAgentPress}
      onBack={() => navigation.goBack()}
      onRetry={list.refresh}
      colorScheme={resolvedTheme}
      title="分类详情"
      // 分类头与 web 共用同一段(CategoryHeader);详情端点补齐后展示名称/描述/图标
      header={{
        name: meta?.name || route.params.title,
        description: meta?.description,
        icon: meta?.icon,
      }}
      tabLabels={['推荐', '热门', '最新']}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
