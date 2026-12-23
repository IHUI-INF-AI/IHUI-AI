// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi } from '@ihui/api-client'
import {
  LiveListScreen as SharedLiveListScreen,
  type LiveListItem,
  type LiveListTab,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { usePaginatedList } from '../hooks'
import { formatShortDateTime } from '../utils/date-utils'
import { buildLiveListQuery, LIVE_LIST_TABS } from '../lib/live-list-query'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { useHostPorts } from '../host/use-host-ports'
import { resolveContentCoverUrl } from '../lib/api-asset-url'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

interface LivePage {
  list: Array<{
    id: string
    title: string
    lecturer: string
    status: 'upcoming' | 'ongoing' | 'ended'
    startAt: string
    viewerCount: number
    cover: string | null
  }>
  total: number
}

const PAGE_SIZE = 20

export function LiveListScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [statusTab, setStatusTab] = useState<LiveListTab>('all')

  const fetcher = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      // `status` 是启用位,阶段走 isLive;直传 tab 字符串会 NaN ⇒ 400(见 lib/live-list-query.ts)
      const res = await fetchApi<LivePage>(
        `/live/list?${buildLiveListQuery(statusTab, page, pageSize)}`,
      )
      if (!res.success) return { success: false as const, error: t('liveList.loadFailed') }
      const list: LiveListItem[] = (res.data?.list ?? []).map((i) => ({
        id: i.id,
        title: i.title,
        lecturer: i.lecturer,
        status: i.status,
        startAt: formatShortDateTime(i.startAt),
        viewerCount: i.viewerCount,
        cover: resolveContentCoverUrl(i.cover) ?? null,
      }))
      return { success: true as const, data: { list, total: res.data?.total ?? list.length } }
    },
    [statusTab, t],
  )

  const { items, loading, refreshing, loadingMore, hasMore, error, refresh, loadMore } =
    usePaginatedList<LiveListItem>(fetcher, PAGE_SIZE)

  const onSelectTab = (tab: LiveListTab) => {
    if (tab === statusTab) return
    setStatusTab(tab)
    // fetcher 已随 statusTab 变化触发 usePaginatedList 的自动重取;这里再 refresh 一次
    // 调的是**上一次渲染**的闭包(绑旧 tab)⇒ 两个请求竞速,旧结果后到会覆盖新 tab 的列表。
  }

  const { onNavigate } = useHostPorts()

  return (
    <SharedLiveListScreen
      t={t}
      items={items}
      activeTab={statusTab}
      onSelectTab={onSelectTab}
      tabs={LIVE_LIST_TABS}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={refresh}
      onEndReached={hasMore ? loadMore : undefined}
      loadingMore={loadingMore}
      onPressItem={(item: LiveListItem) => onNavigate('LiveDetail', { id: item.id })}
      onBack={() => navigation.goBack()}
      onRetry={() => {
        void refresh()
      }}
      colorScheme={resolvedTheme}
      onNavigate={onNavigate}
      quickActions={{
        labels: {
          host: t('liveHost.startLive'),
          calendar: '',
          subscriptions: t('subscriptions.title'),
        },
        onPressHost: () => onNavigate('LiveHost'),
        // RN 无直播日历屏(PublishCalendar 是发布日历,语义不同)⇒ 不传 onPressCalendar,不进桶②冒充
        onPressSubscriptions: () => onNavigate('Subscriptions'),
        colorScheme: resolvedTheme,
      }}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
