// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useMemo } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { fetchApi, zhihuiValueSourceLabel } from '@ihui/api-client'
import { PointHistoryScreen as SharedPointHistoryScreen, type PointHistoryItem } from '@ihui/rn-app'
import { usePaginatedList } from '../hooks'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { createDateFormatter } from '@ihui/shared/utils/date-format'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

const PAGE_SIZE = 20

/**
 * GET /api/zhihui-value/transactions 的权威形状：
 * 统一智汇值流水，金额/变动后余额均为「分」，amountCents 为带符号整数（入账正、出账负）。
 */
interface PointTransactionRow {
  id: string
  /** 'earn' | 'spend' | 'refund' | 'adjust' | 'expire' | 'transfer' */
  type: string
  /** 业务来源机器键（由 zhihuiValueSourceLabel 映射业务中文） */
  source: string
  /** 带符号「分」 */
  amountCents: number
  /** 变动后余额「分」 */
  balanceAfterCents: number
  /** varchar(255) 可空 */
  description: string | null
  createdAt: string
}

interface PointTransactionsResponse {
  list: PointTransactionRow[]
  total: number
  page: number
  pageSize: number
}

/** 后端行 → 本屏 PointHistoryItem(逐字段映射,不把后端行整体当本屏类型用) */
function toPointHistoryItem(
  row: PointTransactionRow,
  formatTime: (iso: string) => string,
): PointHistoryItem {
  return {
    id: row.id,
    // description 可空 ⇒ 回落统一来源业务中文;两端都不读成空串
    action: row.description ?? zhihuiValueSourceLabel(row.source),
    points: row.amountCents,
    balance: row.balanceAfterCents,
    createdAt: formatTime(row.createdAt),
  }
}

export function PointHistoryScreen() {
  const { t, locale } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()

  const formatTime = useMemo(() => {
    const formatter = createDateFormatter(locale, 'yearMonthDayTime')
    return (iso: string): string => {
      const date = new Date(iso)
      return Number.isNaN(date.getTime()) ? iso : formatter.format(date)
    }
  }, [locale])

  // 后端 gamification.ts 回 success({ list, total, page, pageSize }) ⇒ 走 usePaginatedList 的
  // total 支;行映射留在 fetcher 里(不把后端行整体当本屏类型用)。
  const fetcher = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      try {
        const res = await fetchApi<PointTransactionsResponse>(
          `/api/zhihui-value/transactions?page=${page}&pageSize=${pageSize}`,
        )
        if (!res.success) return { success: false as const, error: t('pointHistory.loadFailed') }
        return {
          success: true as const,
          data: {
            list: (res.data?.list ?? []).map((row) => toPointHistoryItem(row, formatTime)),
            total: res.data?.total ?? 0,
          },
        }
      } catch {
        return { success: false as const, error: t('pointHistory.loadFailed') }
      }
    },
    [t, formatTime],
  )
  const { items, loading, refreshing, loadingMore, error, refresh, loadMore } =
    usePaginatedList<PointHistoryItem>(fetcher, PAGE_SIZE)

  return (
    <SharedPointHistoryScreen
      t={t}
      items={items}
      loading={loading}
      refreshing={refreshing}
      error={error}
      onRefresh={refresh}
      onEndReached={loadMore}
      loadingMore={loadingMore}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
