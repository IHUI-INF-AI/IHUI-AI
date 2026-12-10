// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan)
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useNavigation } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import { tokens } from '../theme/active-tokens'
import {
  getTokenBalance,
  getTokenFlows,
  getTopUpRecords,
  type TokenBalance,
  type TokenFlowItem,
  type TopUpOrder,
} from '@ihui/api-client'
import {
  CategoryMenu,
  TokenValueScreen as SharedTokenValueScreen,
  type TokenRecordType,
  type TokenValueBalance,
  type TokenValueRecord,
} from '@ihui/rn-app'
import { rnRadius, rnType } from '@ihui/design-tokens'
import { formatShortDateTime } from '../utils/date-utils'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rpx } from '../utils/rpx'
import { toFriendlyOr } from '@ihui/shared/utils'
import { taroSpacing } from '@ihui/design-tokens'

type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/** 记录时间范围 key(对齐 web /token-value 的 today/7d/30d/custom) */
type RangeKey = 'today' | '7d' | '30d' | 'custom'

const RANGE_ITEMS: readonly { key: RangeKey; labelKey: string }[] = [
  { key: 'today', labelKey: 'tokenValue.rangeToday' },
  { key: '7d', labelKey: 'tokenValue.range7d' },
  { key: '30d', labelKey: 'tokenValue.range30d' },
  { key: 'custom', labelKey: 'tokenValue.rangeCustom' },
]

/** 非自定义范围的起始毫秒(today 从本地零点起算,与 web 一致) */
function rangeStartMs(range: Exclude<RangeKey, 'custom'>): number {
  if (range === 'today') {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d.getTime()
  }
  const days = range === '7d' ? 7 : 30
  return Date.now() - days * 24 * 60 * 60 * 1000
}

/** 严格 YYYY-MM-DD;半截输入不送服务端,避免把 2026-1 当日期查询 */
function isDateInput(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  const date = new Date(y, m - 1, d)
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d
}

/** 单页记录条数(与端内 /token/records 的 PAGE_SIZE 对齐) */
const PAGE_SIZE = 20

/** 记录 + 原始 ISO 时间(排序/时间范围过滤的键;TokenValueRecord 不含原始时间) */
type TaggedRecord = { iso: string; rec: TokenValueRecord }

function byTimeDesc(a: { iso: string }, b: { iso: string }): number {
  return a.iso < b.iso ? 1 : a.iso > b.iso ? -1 : 0
}

export default function TokenValueScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const navigation = useNavigation<NavigationProp>()
  const [tab, setTab] = useState<TokenRecordType>('all')
  const [balance, setBalance] = useState<TokenValueBalance | null>(null)
  // 记录与原始 ISO 时间同行(分类条按时间范围过滤用;TokenValueRecord 类型不含原始时间)
  const [tagged, setTagged] = useState<TaggedRecord[]>([])
  // 已加载到第几页 + 是否还有下一页(触底分页状态)
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  // 时间范围(对齐 web 默认 7d) + 自定义 from/to
  const [range, setRange] = useState<RangeKey>('7d')
  const [fromFocused, setFromFocused] = useState(false)
  const [toFocused, setToFocused] = useState(false)
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  // 输入框草稿与已生效区间分离:RN TextInput 每次按键都触发 onChangeText,
  // 若直接进查询会打出一串半截日期的请求;失焦/提交时才把完整值落到查询。
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  /** 把一页「消耗流水 + 充值记录」并成按时间倒序的记录行 */
  const tagPage = useCallback(
    (flowItems: TokenFlowItem[], topUpItems: TopUpOrder[]): TaggedRecord[] => {
      const rows: TaggedRecord[] = []
      for (const f of flowItems) {
        rows.push({
          iso: f.createdAt,
          rec: {
            id: f.id,
            type: 'cost',
            title: `${f.agentName} · ${f.modelName}`,
            amount: -f.token,
            time: formatShortDateTime(f.createdAt),
          },
        })
      }
      for (const r of topUpItems) {
        rows.push({
          iso: r.createdAt,
          rec: {
            id: r.orderId,
            type: 'recharge',
            title: `${t('tokenValue.rechargeLabel')} ¥${r.amount}`,
            amount: r.amount,
            time: formatShortDateTime(r.createdAt),
          },
        })
      }
      return rows.sort(byTimeDesc)
    },
    [t],
  )

  /** 取第 p 页记录;时间区间走服务端,充值记录按同区间在前端过滤 */
  const fetchPage = useCallback(
    async (p: number) => {
      const flowQuery = {
        range,
        page: p,
        pageSize: PAGE_SIZE,
        ...(range === 'custom' && isDateInput(appliedFrom) ? { from: appliedFrom } : {}),
        ...(range === 'custom' && isDateInput(appliedTo) ? { to: appliedTo } : {}),
      }
      const [flowRes, topUpRes] = await Promise.all([
        getTokenFlows(flowQuery),
        getTopUpRecords({ page: p, pageSize: PAGE_SIZE }),
      ])
      const flowItems = flowRes.success ? (flowRes.data.list ?? []) : []
      const topUpItems = topUpRes.success ? (topUpRes.data.list ?? []) : []
      const flowTotal = flowRes.success ? (flowRes.data.total ?? 0) : 0
      const topUpTotal = topUpRes.success ? (topUpRes.data.total ?? 0) : 0
      return {
        rows: tagPage(flowItems, topUpItems),
        hasMore: flowTotal > p * PAGE_SIZE || topUpTotal > p * PAGE_SIZE,
      }
    },
    [appliedFrom, appliedTo, range, tagPage],
  )

  const load = useCallback(async () => {
    setError('')
    try {
      const [balRes, first] = await Promise.all([getTokenBalance(), fetchPage(1)])

      if (balRes.success) {
        const bal: TokenBalance = balRes.data
        // TokenBalance API 不返回 frozen 字段,占位 0(保留 UI 结构)
        setBalance({ balance: bal.balance, frozen: 0, totalUsed: bal.totalUsed })
      }

      setTagged(first.rows)
      setPage(1)
      setHasMore(first.hasMore)
    } catch (e) {
      setError(toFriendlyOr(e, t('tokenValue.loadFailed')))
    } finally {
      setLoading(false)
      setRefreshing(false)
      setLoadingMore(false)
    }
  }, [fetchPage, t])

  // 触底加载下一页(共享屏 FlatList 的 onEndReached 由此接上)
  const loadMore = useCallback(async () => {
    if (loading || loadingMore || !hasMore) return
    setLoadingMore(true)
    try {
      const next = page + 1
      const res = await fetchPage(next)
      setTagged((prev) => [...prev, ...res.rows].sort(byTimeDesc))
      setPage(next)
      setHasMore(res.hasMore)
    } catch {
      // 下一页取失败时保留已加载的分页,由下拉刷新重新对齐
    } finally {
      setLoadingMore(false)
    }
  }, [fetchPage, hasMore, loading, loadingMore, page])

  useEffect(() => {
    void load()
  }, [load])

  const onRefresh = () => {
    setRefreshing(true)
    void load()
  }

  // 套餐卡片只落到统一充值页(AppTopup 真实支付链;Recharge 别名已合并);
  // 端内同样只跳 /pkg-shop/wallet/recharge/index,不按套餐伪造选中态(后端无在册套餐下单端点)
  const handleRecharge = () => navigation.navigate('AppTopup')

  // 时间范围过滤:消耗流水由服务端 range/from/to 拉取;充值记录没有区间参数,
  // 与流水合并后在这里按同一时间窗过滤,避免自定义区间里混进区间外充值。
  const records = useMemo(() => {
    const fromMs =
      range === 'custom'
        ? isDateInput(appliedFrom)
          ? new Date(`${appliedFrom}T00:00:00`).getTime()
          : Number.NEGATIVE_INFINITY
        : rangeStartMs(range)
    const toMs =
      range === 'custom' && isDateInput(appliedTo)
        ? new Date(`${appliedTo}T23:59:59.999`).getTime()
        : Number.POSITIVE_INFINITY
    return tagged
      .filter((item) => {
        const ms = new Date(item.iso).getTime()
        return Number.isFinite(ms) && ms >= fromMs && ms <= toMs
      })
      .map((item) => item.rec)
  }, [appliedFrom, appliedTo, range, tagged])

  return (
    <View style={styles.container}>
      {/* 记录时间范围切换 + 自定义 from/to(对齐 web TokenValueFilters) */}
      <View style={styles.studyBarWrap}>
        <CategoryMenu
          items={RANGE_ITEMS.map((item) => ({ id: item.key, label: t(item.labelKey) }))}
          selectedId={range}
          onSelect={(id) => setRange(id as RangeKey)}
          colorScheme={resolvedTheme}
        />
        {range === 'custom' ? (
          <View style={styles.customRangeRow}>
            {/* input-exempt: 数值面板日期格(紧凑宽 + 品牌色聚焦档,换件会改版式与聚焦取色) */}
            <TextInput
              style={[
                styles.dateInput,
                fromFocused && styles.dateInputFocused,
                { color: tokens.text.primary },
              ]}
              value={customFrom}
              onChangeText={setCustomFrom}
              onFocus={() => setFromFocused(true)}
              onBlur={() => setFromFocused(false)}
              onEndEditing={() => setAppliedFrom(customFrom.trim())}
              accessibilityLabel={t('tokenValue.fromDate')}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={tokens.text.medium}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
            />
            <Text style={[styles.rangeTilde, { color: tokens.text.secondary }]}>~</Text>
            {/* input-exempt: 数值面板日期格(紧凑宽 + 品牌色聚焦档,换件会改版式与聚焦取色) */}
            <TextInput
              style={[
                styles.dateInput,
                toFocused && styles.dateInputFocused,
                { color: tokens.text.primary },
              ]}
              value={customTo}
              onChangeText={setCustomTo}
              onFocus={() => setToFocused(true)}
              onBlur={() => setToFocused(false)}
              onEndEditing={() => setAppliedTo(customTo.trim())}
              onSubmitEditing={() => setAppliedTo(customTo.trim())}
              accessibilityLabel={t('tokenValue.toDate')}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={tokens.text.medium}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="numbers-and-punctuation"
            />
          </View>
        ) : null}
      </View>
      <View style={styles.sharedWrap}>
        <SharedTokenValueScreen
          t={t}
          balance={balance}
          records={records}
          loading={loading}
          refreshing={refreshing}
          error={error}
          activeTab={tab}
          onSelectTab={setTab}
          onRefresh={onRefresh}
          onRecharge={handleRecharge}
          onBack={() => navigation.goBack()}
          onLoadMore={loadMore}
          loadingMore={loadingMore}
          hasMore={hasMore}
          colorScheme={resolvedTheme}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  studyBarWrap: { paddingHorizontal: rpx(taroSpacing.lg), paddingTop: rpx(16) },
  customRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: rpx(8),
    gap: rpx(8),
  },
  dateInput: {
    flex: 1,
    height: rpx(40),
    borderWidth: 1,
    borderColor: tokens.border.medium,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.inputBg,
    paddingHorizontal: rpx(12),
    fontSize: rnType.bodySm.size,
  },
  dateInputFocused: { borderColor: tokens.brand.cta },
  rangeTilde: { fontSize: rnType.bodySm.size, paddingHorizontal: rpx(2) },
  sharedWrap: { flex: 1 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
