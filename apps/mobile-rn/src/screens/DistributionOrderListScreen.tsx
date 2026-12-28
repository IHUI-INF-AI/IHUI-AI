// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

import { statusParam } from '@ihui/rn-app/features/distribution-order-list/distribution-order-status'
import { useCallback, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getDistributionOrders, type DistributionOrderRecord } from '@ihui/api-client'
import { apiFailureToText } from '@ihui/shared/utils'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { DistributionOrderListScreen as SharedDistributionOrderListScreen } from '@ihui/rn-app'
import type { RootStackParamList } from '../navigation/RootNavigator'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

type TabValue =
  | 'all'
  | 'pending'
  | 'paid'
  | 'shipped'
  | 'completed'
  | 'cancelled'
  | 'refunding'
  | 'refunded'
  | 'failed'

const PAGE_SIZE = 10

export default function DistributionOrderListScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [keyword, setKeyword] = useState('')
  const [activeTab, setActiveTab] = useState<TabValue>('all')

  /**
   * 与 web /distribution/orders 同源:GET /api/distribution/orders 返回「我作为受益人
   * 产生佣金流水的订单」分页 {list,total,page,pageSize};金额单位分,由共享屏 formatPrice 转元。
   * 切 tab 时 activeTab 进依赖 ⇒ fetcher 换身份 ⇒ hook 重新取第 1 页。
   */
  const fetchOrders = useCallback(
    async ({ page, pageSize }: { page: number; pageSize: number }) => {
      const status = statusParam(activeTab)
      try {
        const res = await getDistributionOrders({ page, pageSize, status })
        if (!res.success || !res.data) {
          return { success: false as const, error: apiFailureToText(res, t('common.loadFailed')) }
        }
        return { success: true as const, data: res.data }
      } catch {
        // 网络异常不能静默留空/留旧数据,否则用户以为订单被删了
        return { success: false as const, error: t('common.loadFailed') }
      }
    },
    [activeTab, t],
  )

  const list = usePaginatedList<DistributionOrderRecord>(fetchOrders, PAGE_SIZE, {
    dedupeBy: (item) => item.id,
  })

  return (
    <SharedDistributionOrderListScreen
      t={t}
      orders={list.items.map((o) => ({
        id: o.id,
        orderId: o.orderId,
        orderNo: o.orderNo,
        userNickname: o.buyerNickname || o.product || '-',
        orderAmount: o.amount,
        commissionAmount: o.commission,
        rate: o.amount > 0 ? Math.round((o.commission / o.amount) * 1000) / 10 : 0,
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
