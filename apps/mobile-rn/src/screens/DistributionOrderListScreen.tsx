// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { useCallback, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getCommissionList, type CommissionRecord } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { DistributionOrderListScreen as SharedDistributionOrderListScreen } from '@ihui/rn-app'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

type TabValue = 'all' | '0' | '1' | '2'

const PAGE_SIZE = 10

function statusText(status: string): string {
  switch (status) {
    case '0':
    case 'pending':
      return '待结算'
    case '1':
    case 'refunded':
      return '退单'
    case '2':
    case 'settled':
    case 'finished':
      return '已完成'
    default:
      return status || '未知'
  }
}

export default function DistributionOrderListScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [keyword, setKeyword] = useState('')
  const [activeTab, setActiveTab] = useState<TabValue>('all')

  /**
   * 后端 `/api/distribution/commissions` 不回 total,所以 fetcher 必须回**数组形态**
   * (而不是 `{ list, total: 0 }`):回 total=0 会让 hook 认定"总数为 0 ⇒ 没有更多",
   * 第二页永远取不到。走数组分支后 hasMore 按"本页是否取满"自守,与改造前
   * `list.length >= PAGE_SIZE` 同一判据。
   *
   * 切 tab 时 `activeTab` 进依赖 ⇒ fetcher 换身份 ⇒ hook 重新取第 1 页,
   * 与改造前 `useEffect(..., [loadPage])` 同效。
   */
  const fetchOrders = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const statusParam = activeTab === 'all' ? undefined : statusText(activeTab)
      try {
        const res = await getCommissionList({ page, pageSize, status: statusParam })
        if (!res.success) {
          return { success: false as const, error: apiFailureToText(res, t('common.loadFailed')) }
        }
        return { success: true as const, data: res.data?.list ?? [] }
      } catch {
        // 网络异常不能静默留空/留旧数据,否则用户以为订单被删了
        return { success: false as const, error: t('common.loadFailed') }
      }
    },
    [activeTab, t],
  )

  const list = usePaginatedList<CommissionRecord>(fetchOrders, PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  return (
    <SharedDistributionOrderListScreen
      t={t}
      orders={list.items.map((o) => ({
        id: o.id,
        orderId: o.orderId,
        userNickname: o.userNickname,
        orderAmount: o.orderAmount,
        commissionAmount: o.commissionAmount,
        rate: o.rate,
        createdAt: o.createdAt,
        status: o.status,
      }))}
      keyword={keyword}
      activeTab={activeTab}
      loading={list.loading}
      loadingMore={list.loadingMore}
      hasMore={list.hasMore}
      errorText={list.error}
      onRetry={list.refresh}
      onSearch={list.refresh}
      onKeywordChange={setKeyword}
      onTabChange={(tab) => setActiveTab(tab as TabValue)}
      onEndReached={list.loadMore}
      onBack={() => navigation.goBack()}
      onPressItem={(orderId) => navigation.navigate('OrderDetail', { id: orderId })}
      colorScheme={resolvedTheme}
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
