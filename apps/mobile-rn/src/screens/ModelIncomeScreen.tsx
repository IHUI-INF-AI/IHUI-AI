// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useState } from 'react'
import { useTheme } from '../context/ThemeContext'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  getOverview,
  getCommissionList,
  getDayMonthSummary,
  type CommissionOverview,
  type CommissionRecord,
  type DayMonthSummary,
} from '@ihui/api-client'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import {
  ModelIncomeScreen as SharedModelIncomeScreen,
  type ModelIncomeItem,
  type ModelIncomeSummary,
  type ModelIncomeTab,
} from '@ihui/rn-app'
import { formatDateByTemplate } from '../utils/date-utils'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 每页条数(触底续取,对齐端内 income 的分页单位) */
const PAGE_SIZE = 20

function toItems(list: CommissionRecord[]): ModelIncomeItem[] {
  return list.map((r) => ({
    id: r.id,
    orderId: r.orderId,
    status: r.status,
    createdAt: formatDateByTemplate(r.createdAt, 'YYYY-MM-DD HH:mm'),
    userNickname: r.userNickname,
    orderAmount: r.orderAmount,
    rate: r.rate,
    commissionAmount: r.commissionAmount,
  }))
}

export default function ModelIncomeScreen() {
  const { resolvedTheme } = useTheme()
  const { t } = useI18n()
  const navigation = useNavigation<NavigationProp>()
  const [tab, setTab] = useState<ModelIncomeTab>('all')
  const [showWithdraw, setShowWithdraw] = useState(false)
  const [overview, setOverview] = useState<CommissionOverview | null>(null)
  const [dayMonth, setDayMonth] = useState<DayMonthSummary | null>(null)
  const [summaryError, setSummaryError] = useState('')

  /** 列表分页走统一 hook;总览与日月汇总不是分页数据,单独取 */
  const fetchRecords = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      try {
        const res = await getCommissionList({ page, pageSize })
        if (!res.success) {
          return { success: false as const, error: res.error || t('modelIncome.loadListFailed') }
        }
        return {
          success: true as const,
          data: { list: toItems(res.data.list), total: res.data.total },
        }
      } catch {
        return { success: false as const, error: t('modelIncome.networkError') }
      }
    },
    [t],
  )

  const list = usePaginatedList<ModelIncomeItem>(fetchRecords, PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  const loadSummary = useCallback(async () => {
    try {
      const [overviewRes, dayMonthRes] = await Promise.all([getOverview(), getDayMonthSummary()])
      if (overviewRes.success) setOverview(overviewRes.data)
      else setSummaryError(overviewRes.error || t('modelIncome.loadOverviewFailed'))
      if (dayMonthRes.success) setDayMonth(dayMonthRes.data)
    } catch {
      setSummaryError(t('modelIncome.networkError'))
    }
  }, [t])

  useEffect(() => {
    void loadSummary()
  }, [loadSummary])

  /** 下拉刷新要三样一起刷:只刷列表会让总览与日月额度停在旧值 */
  const handleRefresh = useCallback(() => {
    setSummaryError('')
    list.refresh()
    void loadSummary()
  }, [list, loadSummary])

  const summary: ModelIncomeSummary | null =
    overview || dayMonth
      ? {
          totalCommission: overview?.totalCommission ?? 0,
          availableCommission: overview?.availableCommission ?? 0,
          withdrawnCommission: overview?.withdrawnCommission ?? 0,
          pendingCommission: overview?.pendingCommission ?? 0,
          day: dayMonth?.day ?? 0,
        }
      : null

  return (
    <SharedModelIncomeScreen
      t={t}
      items={list.items}
      summary={summary}
      loading={list.loading}
      refreshing={list.refreshing}
      error={list.error || summaryError}
      activeTab={tab}
      onSelectTab={setTab}
      onRefresh={handleRefresh}
      showWithdrawModal={showWithdraw}
      onOpenWithdraw={() => setShowWithdraw(true)}
      onCloseWithdraw={() => setShowWithdraw(false)}
      onConfirmWithdraw={() => setShowWithdraw(false)}
      withdrawDisabled={(overview?.availableCommission ?? 0) <= 0}
      loadingMore={list.loadingMore}
      hasMore={list.hasMore}
      onLoadMore={list.loadMore}
      onBack={() => navigation.goBack()}
      onRetry={handleRefresh}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
