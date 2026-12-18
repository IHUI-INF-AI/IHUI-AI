// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getAsks } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { AskListScreen as SharedAskListScreen, type AskListItem } from '@ihui/rn-app'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * GET /api/asks 列表行 —— 后端权威形状逐字段现读自
 * `apps/api/src/db/community-queries.ts` 的 `findAsks()` cols(id/title/answerCount/viewCount/
 * createdAt/authorName 六列本屏用到);handler 在 `apps/api/src/routes/community/asks.ts`
 * (`server.get('/asks')` → `success({ list, total, page, pageSize })`),经
 * `routes/community.ts` 的 `register(asksRoutes)`(不加前缀)+ `routes/index.ts` 的
 * `register(communityRoutes, { prefix: '/api' })` 挂上 ⇒ 真端点 = `/api/asks`。
 * 消费侧同形态读法见 web `apps/web/app/(main)/community/asks/types.ts` 的 `AsksData`。
 */
interface AskRow {
  id: string
  title: string
  answerCount: number
  viewCount: number
  createdAt: string
  authorName: string | null
}

/** 后端 success() 信封里 data 的真形状(整包不是数组) */
interface AsksPage {
  list: AskRow[]
  total: number
  page: number
  pageSize: number
}

/** 后端 `listAsksQuery` 默认档 page=1/pageSize=20,与 web `PAGE_SIZE` 同值 */
const ASKS_PAGE_SIZE = 20

/** 后端真名 → 共享屏 AskListItem(字段名两侧不同形,必须显式映射) */
function toAskListItem(row: AskRow): AskListItem {
  return {
    id: row.id,
    title: row.title,
    // 后端 authorName = users.nickname,leftJoin 可为 null ⇒ 空串,不编造昵称
    author: row.authorName ?? '',
    answerCount: row.answerCount,
    views: row.viewCount,
    createdAt: row.createdAt,
  }
}

export function AskListScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()

  /**
   * 取第 page 页。page=1 替换、>1 追加 —— 这段语义交给 `usePaginatedList`,
   * 本函数只负责"把后端信封翻译成共享类型"。
   *
   * 手写版缺的三道防护现在由 hook 兜住:过期响应丢弃(下拉刷新与上拉追页并发时
   * 旧页后到不得拼到新列表后面)、上拉连点锁、以及取数抛错时必收尾 —— 原实现
   * `await fetchPage(1)` 外面没有 try/catch,网络异常会让 loading 永远停在 true
   * (屏幕卡在骨架屏上出不来)。
   */
  const fetchAsks = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const res = await getAsks({ page, pageSize })
      if (!res.success) {
        return { success: false as const, error: apiFailureToText(res, t('askList.loadFailed')) }
      }
      const data = res.data as unknown as AsksPage
      return {
        success: true as const,
        data: { list: (data?.list ?? []).map(toAskListItem), total: data?.total ?? 0 },
      }
    },
    [t],
  )

  const list = usePaginatedList<AskListItem>(fetchAsks, ASKS_PAGE_SIZE, {
    // 后端页边界因数据插入回退时,同一条问答会出现在相邻两页
    dedupeBy: (item) => item.id,
  })

  return (
    <SharedAskListScreen
      t={t}
      items={list.items}
      loading={list.loading}
      refreshing={list.refreshing}
      error={list.error}
      onRefresh={list.refresh}
      onRetry={list.refresh}
      onLoadMore={list.loadMore}
      onPressItem={(id) => navigation.navigate('AskDetail', { id })}
      onCreate={() => navigation.navigate('AskCreate')}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
