// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan)
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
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
import { STROKE_WIDTH, rnRadiusFor, rnSpacing, rnType } from '@ihui/design-tokens'
import { Input } from '@ihui/ui-native'
import { formatShortDateTime } from '../utils/date-utils'
import { useTheme } from '../context/ThemeContext'
import { useI18n } from '../i18n'
import { usePaginatedList } from '@ihui/shared/hooks/use-paginated-list'
import type { RootStackParamList } from '../navigation/RootNavigator'
import { rpx } from '../utils/rpx'
import { toFriendlyOr } from '@ihui/shared/utils'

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

  /** 余额卡单独取:记录翻页时不必重复拉余额,只有首屏与下拉刷新要(与原实现一致) */
  const loadBalance = useCallback(async () => {
    try {
      const balRes = await getTokenBalance()
      if (!balRes.success) return
      const bal: TokenBalance = balRes.data
      // TokenBalance API 不返回 frozen 字段,占位 0(保留 UI 结构)
      setBalance({
        balance: bal.balanceCents,
        frozen: bal.frozenCents,
        totalUsed: bal.totalSpentCents,
      })
    } catch {
      // 余额卡取不到不阻断记录列表
    }
  }, [])

  /**
   * 取一页记录:「消耗流水」与「充值记录」两套分页并成一条时间线。
   * 到底判据跨两源(任一源还有下一页就得继续取),合并后的条数与任一源 total 都对不上
   * ⇒ 交给 options.hasMore 读这个 ref,而不是拿 total 猜。
   */
  const pageHasMoreRef = useRef(false)
  const fetcher = useCallback(
    async (q: { page: number; pageSize: number }) => {
      try {
        const flowQuery = {
          range,
          page: q.page,
          pageSize: q.pageSize,
          ...(range === 'custom' && isDateInput(appliedFrom) ? { from: appliedFrom } : {}),
          ...(range === 'custom' && isDateInput(appliedTo) ? { to: appliedTo } : {}),
        }
        const [flowRes, topUpRes] = await Promise.all([
          getTokenFlows(flowQuery),
          getTopUpRecords({ page: q.page, pageSize: q.pageSize }),
        ])
        const flowItems = flowRes.success ? (flowRes.data.list ?? []) : []
        const topUpItems = topUpRes.success ? (topUpRes.data.list ?? []) : []
        const flowTotal = flowRes.success ? (flowRes.data.total ?? 0) : 0
        const topUpTotal = topUpRes.success ? (topUpRes.data.total ?? 0) : 0
        pageHasMoreRef.current = flowTotal > q.page * q.pageSize || topUpTotal > q.page * q.pageSize
        return { success: true as const, data: tagPage(flowItems, topUpItems) }
      } catch (e) {
        return { success: false as const, error: toFriendlyOr(e, t('tokenValue.loadFailed')) }
      }
    },
    [appliedFrom, appliedTo, range, tagPage, t],
  )

  const list = usePaginatedList<TaggedRecord>(fetcher, PAGE_SIZE, {
    dedupeBy: (item) => `${item.rec.type}:${item.rec.id}`,
    hasMore: () => pageHasMoreRef.current,
  })

  useEffect(() => {
    void loadBalance()
  }, [loadBalance])

  /** 下拉刷新:余额与记录一起对齐(与原 load() 一次拉两样一致) */
  const onRefresh = () => {
    void loadBalance()
    list.refresh()
  }

  // 套餐卡片只落到统一购买页充值 Tab(Purchase{tab:'topup'},对齐 Web /purchase?tab=topup);
  // 端内不再保留旧充值页,不按套餐伪造选中态(后端无在册套餐下单端点)
  const handleRecharge = () => navigation.navigate('Purchase', { tab: 'topup' })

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
    return [...list.items]
      .filter((item) => {
        const ms = new Date(item.iso).getTime()
        return Number.isFinite(ms) && ms >= fromMs && ms <= toMs
      })
      .sort(byTimeDesc)
      .map((item) => item.rec)
  }, [appliedFrom, appliedTo, list.items, range])

  return (
    <View style={styles.container}>
      <View style={styles.sharedWrap}>
        <SharedTokenValueScreen
          t={t}
          // 时间范围/自定义区间属「交易记录」的筛选,必须落在页壳正文里;
          // 旧写法挂在页壳之外,会被悬浮页头顶上去(真机实测压到状态栏下)。
          filtersSlot={
            <View>
              <CategoryMenu
                items={RANGE_ITEMS.map((item) => ({ id: item.key, label: t(item.labelKey) }))}
                selectedId={range}
                onSelect={(id) => setRange(id as RangeKey)}
                colorScheme={resolvedTheme}
              />
              {range === 'custom' ? (
                <View style={styles.customRangeRow}>
                  <Input
                    plain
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
                  <Input
                    plain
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
          }
          balance={balance}
          records={records}
          loading={list.loading}
          refreshing={list.refreshing}
          error={list.error}
          activeTab={tab}
          onSelectTab={setTab}
          onRefresh={onRefresh}
          onRecharge={handleRecharge}
          onBack={() => navigation.goBack()}
          onLoadMore={list.loadMore}
          loadingMore={list.loadingMore}
          hasMore={list.hasMore}
          colorScheme={resolvedTheme}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: tokens.surface.bg },
  customRangeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: rnSpacing.xs,
    gap: rnSpacing.xs,
  },
  dateInput: {
    flex: 1,
    height: rpx(40),
    borderWidth: STROKE_WIDTH.base,
    borderColor: tokens.line.containerStrong,
    borderRadius: rnRadiusFor.control,
    backgroundColor: tokens.surface.inputBg,
    paddingHorizontal: rnSpacing['xs-loose'],
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
  },
  dateInputFocused: { borderColor: tokens.line.selected },
  rangeTilde: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    paddingHorizontal: rnSpacing['2xs'],
  },
  sharedWrap: { flex: 1 },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
