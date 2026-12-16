// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 商用须遵守 LICENSE（源码开放；生产使用与对外服务需商业授权）。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// i18n-content-exempt-file: 多语言常量数据定义(label/title/description等选项值,内容体系定为中文单语,产品决策2026-11-15) until 2027-05-31

// ai-entry-exempt: 空态由共享 OrderScreen 的 EmptyState 渲染,AI 出口在该组件 until 2027-03-08
import { useCallback, useEffect, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { getDailyCreditsUsage, getOrders, type OrderStatus } from '@ihui/api-client'
import {
  CreditsHeatmapCard,
  OrderScreen as SharedOrderScreen,
  type OrderItem,
  type OrderTab,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import { useTheme } from '../context/ThemeContext'
import { formatDateByTemplate } from '../utils/date-utils'
import { useWechatPayment } from '../hooks/useWechatPayment'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { resolveOrderTitle } from '../utils/order-title'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 分页大小(对齐 Uniapp user_order_list/index.vue pageSize: 20) */
const PAGE_SIZE = 20

/**
 * payAmount 的可显示取值:后端 `numeric(10,2)` 经 Drizzle 回来是字符串,并且可能整体缺失。
 * `Number(null)` = 0 会把它渲染成「¥0.00」(屏幕上就是"免费"),`Number(undefined)` = NaN 会渲染成
 * 「¥NaN」—— 两者都是把"没有金额"谎报成一个数。取不到可显示的数字一律落 `null`,由共享屏渲染 `—`。
 */
function parsePayAmount(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null
  const n = Number(raw)
  return Number.isFinite(n) ? n : null
}

/**
 * 对齐 Uniapp pages/user_order_list/index.vue(我的订单)的文案覆盖:
 * - order.title「我的订单」:mobile-rn zh-CN override 为「订单」,恢复 Uniapp 导航标题
 * - order.tab.shipped「待收货」:Uniapp tab3 待收货筛 status 1|2(已支付+已发货),
 *   RN 该 tab 经 tabToStatus 降级查询 'paid',查询语义一致 → 文案对齐为「待收货」
 * - order.empty「暂无订单信息」:Uniapp 空态文案按行为规格
 */
const UNIAPP_TEXT: Record<string, string> = {
  'order.title': '我的订单',
  'order.tab.shipped': '待收货',
  'order.empty': '暂无订单信息',
  'order.pay': '去支付',
}

/**
 * 将前端 tab 映射为后端 OrderStatus 查询参数。
 * - 'all' → 不过滤(返回全部)
 * - 'shipped' → 后端无 'shipped' 状态,降级为 'paid'(对齐 Uniapp「待收货」tab 筛 status 1|2 的已支付生命周期)
 * - 其他 → 直接作为 OrderStatus 传递
 */
function tabToStatus(tab: OrderTab): OrderStatus | undefined {
  if (tab === 'all') return undefined
  if (tab === 'shipped') return 'paid'
  return tab as OrderStatus
}

/** 对齐 Uniapp formatTimestamp:`YYYY-MM-DD HH:mm` */
function formatOrderTime(input: string | null | undefined): string {
  return formatDateByTemplate(input, 'YYYY-MM-DD HH:mm')
}

export function OrderScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [activeTab, setActiveTab] = useState<OrderTab>('all')
  const [heatmapDayCounts, setHeatmapDayCounts] = useState<Record<string, number> | null>(null)
  const [heatmapSessionCounts, setHeatmapSessionCounts] = useState<Record<string, number>>({})

  // t 包装:Uniapp 对齐文案优先,其余回落 i18n
  const uniappT = useCallback(
    (key: string, params?: Record<string, string | number>) => UNIAPP_TEXT[key] ?? t(key, params),
    [t],
  )

  /**
   * 取数器:tab 进依赖 —— 换 tab 时 hook 自动重取首屏(替换语义),不再靠 pageRef 手工翻页。
   * 后端给 total 就交 PageData 形态(到底判据走累计条数),不给就回数组形态
   * (按"本页是否取满"自守)—— 与原实现的两分支逐条等价。
   */
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      try {
        const status = tabToStatus(activeTab)
        const res = await getOrders({ status, page: q.page, pageSize: q.pageSize })
        if (!res.success) throw new Error()
        const list = (res.data?.list ?? []).map((o) => ({
          id: o.id,
          orderNo: o.orderNo,
          title: resolveOrderTitle(o),
          image: o.image ?? undefined,
          // payAmount 是 numeric(10,2),Drizzle 回来是**字符串**;共享屏按 `item.amount.toFixed(2)`
          // 渲染 ⇒ 只要账号下有一枚订单,首帧就抛 TypeError 整页白屏。web 侧一律 Number(...) 取值。
          // 但 `Number(null)` = 0、`Number(undefined)` = NaN:前者把"没有金额"显示成「¥0.00」
          // (屏幕上就是"免费"),后者把「¥NaN」直接上屏 ⇒ 取不到可显示的数字一律落 null(渲染 `—`)。
          amount: parsePayAmount(o.payAmount),
          status: o.status,
          // Uniapp「下单时间:YYYY-MM-DD HH:mm」
          createdAt: formatOrderTime(o.createdAt),
        }))
        const rawTotal = res.data?.total
        const data =
          typeof rawTotal === 'number' && Number.isFinite(rawTotal)
            ? { list, total: rawTotal }
            : list
        return { success: true as const, data }
      } catch {
        return { success: false as const, error: uniappT('order.loadFailed') }
      }
    },
    [activeTab, uniappT],
  )

  const list = usePaginatedList<OrderItem>(fetcher, PAGE_SIZE, { dedupeBy: (item) => item.id })

  // 热力图只在真有消耗时展示:90 天全 0 时它是一屏 100 个灰格子,对"看订单"的人只有噪音
  // (2026-12-15 真机:空账号进订单页,半屏被一张全 0 的热力卡占掉)。
  const heatmapTotal = heatmapDayCounts
    ? Object.values(heatmapDayCounts).reduce((sum, n) => sum + n, 0)
    : 0

  // 积分消耗热力图(对齐 web billing 页 90 天 daily-usage 卡);取不到就不渲染,不阻断订单主链路。
  useEffect(() => {
    let cancelled = false
    void getDailyCreditsUsage({ days: 90 })
      .then((res) => {
        if (cancelled || !res.success || !res.data) return
        const buckets = res.data.buckets ?? []
        setHeatmapDayCounts(Object.fromEntries(buckets.map((b) => [b.date, b.count])))
        setHeatmapSessionCounts(
          Object.fromEntries(
            buckets.filter((b) => b.sessions > 0).map((b) => [b.date, b.sessions]),
          ),
        )
      })
      .catch(() => {
        // 热力图是附加卡,失败静默收起
      })
    return () => {
      cancelled = true
    }
  }, [])

  const onSelectTab = (tab: OrderTab) => {
    if (tab === activeTab) return
    setActiveTab(tab)
  }

  // Uniapp 订单卡片无点击跳转;RN 保留 → OrderDetail 详情(增强,路由已注册)
  const onPressItem = (item: OrderItem) => {
    navigation.navigate('OrderDetail', { id: item.id })
  }

  // 列表「去支付」:复用端内微信 APP 支付链路(与 OrderDetailScreen 同一套),
  // 共享屏只负责渲染操作区,支付回调完全留在 RN 端。
  const { pay } = useWechatPayment({
    orderType: 1,
    onSuccess: () => {
      list.refresh()
    },
  })
  const onPay = (item: OrderItem) => {
    if (item.amount === null) return
    void pay(Math.round(item.amount * 100), item.title)
  }

  return (
    <SharedOrderScreen
      t={uniappT}
      items={list.items}
      activeTab={activeTab}
      onSelectTab={onSelectTab}
      loading={list.loading}
      refreshing={list.refreshing}
      error={list.error}
      onRefresh={list.refresh}
      onPressItem={onPressItem}
      onPay={onPay}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
      onLoadMore={list.loadMore}
      loadingMore={list.loadingMore}
      hasMore={list.hasMore}
      listHeader={
        heatmapDayCounts && heatmapTotal > 0 ? (
          <CreditsHeatmapCard
            t={t}
            colorScheme={resolvedTheme}
            dayCounts={heatmapDayCounts}
            sessionCounts={heatmapSessionCounts}
          />
        ) : null
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
