// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useI18n, t as tStatic } from '../i18n'

/**
 * EarningsStatisticsCard 收益统计卡片 (mobile-rn 端)
 *
 * 对齐历史项目 EarningsStatisticsCard/index.vue:
 * - Tab 切换(今日/本月/累计) + 数据行(收益/待结算/已结算) + 底部统计(推广订单/团队新增/提现金额)
 * - props: dayStatistics/monthStatistics/sumStatistics 三组统计对象(对齐原项目)
 * - 向后兼容:label/title/todayAmount/monthAmount/totalAmount 旧 API 保留,
 *   未传三组对象时降级为「今日=主金额 + 今日/本月/累计」静态展示。
 * - 浅色优雅风,主题 token 入口;圆角守门;无渐变遮罩。
 */
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from 'react-native'
import { tokens } from '../theme/active-tokens'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'

export type EarningsTrendDirection = 'up' | 'down'

export interface EarningsTrend {
  direction: EarningsTrendDirection
  percent: number
}

/** 单期统计(对齐原项目 dayStatistics/monthStatistics/sumStatistics 6 字段) */
export interface EarningsStat {
  amount: number
  incomplete: number
  finish: number
  order: number
  strength: number
  endAmount: number
}

export type EarningsTab = 'today' | 'month' | 'total'

export interface EarningsStatisticsCardProps {
  label: string
  title: number
  todayAmount: number
  monthAmount: number
  totalAmount: number
  trend?: EarningsTrend
  currency?: string
  /** 今日统计(对齐原项目 dayStatistics);缺省用 todayAmount 映射 amount */
  dayStatistics?: EarningsStat
  /** 本月统计(对齐原项目 monthStatistics) */
  monthStatistics?: EarningsStat
  /** 累计统计(对齐原项目 sumStatistics) */
  sumStatistics?: EarningsStat
  /** Tab 切换回调(对齐原项目 tab-change emit) */
  onTabChange?: (tab: EarningsTab) => void
}

const TREND_ARROW: Record<EarningsTrendDirection, string> = {
  up: '↑',
  down: '↓',
}

const TABS: ReadonlyArray<{ key: EarningsTab; label: string; tabLabel: string }> = [
  { key: 'today', label: 'earn.tabToday', tabLabel: 'earn.tabDayShort' },
  { key: 'month', label: 'earn.tabMonth', tabLabel: 'earn.tabMonthShort' },
  { key: 'total', label: 'earn.tabTotal', tabLabel: 'earn.tabTotalShort' },
]

const EMPTY_STAT: EarningsStat = {
  amount: 0,
  incomplete: 0,
  finish: 0,
  order: 0,
  strength: 0,
  endAmount: 0,
}

function formatAmount(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00'
}

export default function EarningsStatisticsCard({
  label,
  title,
  todayAmount,
  monthAmount,
  totalAmount,
  trend,
  currency = '¥',
  dayStatistics,
  monthStatistics,
  sumStatistics,
  onTabChange,
}: EarningsStatisticsCardProps) {
  const { t } = useI18n()
  const [currentTab, setCurrentTab] = useState<EarningsTab>('today')

  const trendColor = trend?.direction === 'up' ? tokens.success.deepText : tokens.danger.DEFAULT
  const trendText = trend ? `${TREND_ARROW[trend.direction]} ${trend.percent}%` : ''

  // 三组统计(优先结构化对象;缺省降级:主金额 → today amount)
  const statMap: Record<EarningsTab, EarningsStat> = {
    today: dayStatistics ?? { ...EMPTY_STAT, amount: todayAmount },
    month: monthStatistics ?? { ...EMPTY_STAT, amount: monthAmount },
    total: sumStatistics ?? { ...EMPTY_STAT, amount: totalAmount },
  }
  const current = statMap[currentTab]
  const tabLabelKey = TABS.find((x) => x.key === currentTab)?.tabLabel ?? 'earn.tabDayShort'

  const switchTab = (tab: EarningsTab) => {
    setCurrentTab(tab)
    onTabChange?.(tab)
  }

  return (
    <View style={styles.card}>
      {/* Tab 切换(对齐原项目 tab-switcher) */}
      <View style={styles.tabSwitcher}>
        {TABS.map((tab) => (
          <View key={tab.key} style={styles.tabItemWrap}>
            {/* 按压态不得写成「函数形态 style」挂在 Pressable 上:Pressable 注册过 cssInterop,
                interop 对非数组声明执行「展开函数」得到空对象 ⇒ 整份内联 style 静默消失(守门 131
                那一型)。外框拿盒/圆角/选中底色,面层撑满内容盒并只拿 pressed。 */}
            <Pressable
              style={[styles.tabItem, currentTab === tab.key ? styles.tabItemActive : null]}
              onPress={() => switchTab(tab.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: currentTab === tab.key }}
              accessibilityLabel={tab.label}
            >
              {({ pressed }) => (
                <View style={[styles.tabFace, pressed ? styles.tabItemPressed : null]}>
                  <Text
                    style={[styles.tabText, currentTab === tab.key ? styles.tabTextActive : null]}
                  >
                    {tab.label}
                  </Text>
                </View>
              )}
            </Pressable>
          </View>
        ))}
      </View>

      {/* 数据行:收益 / 待结算 / 已结算 */}
      <View style={styles.dataRow}>
        <View style={styles.dataItem}>
          <Text style={styles.dataValue}>
            {currency}
            {formatAmount(current.amount)}
          </Text>
          <Text style={styles.dataLabel}>{tStatic('income.title')}</Text>
        </View>
        <View style={styles.dataItem}>
          <Text style={styles.dataValue}>
            {currency}
            {formatAmount(current.incomplete)}
          </Text>
          <Text style={styles.dataLabel}>{tStatic('modelIncome.pending')}</Text>
        </View>
        <View style={styles.dataItem}>
          <Text style={styles.dataValue}>
            {currency}
            {formatAmount(current.finish)}
          </Text>
          <Text style={styles.dataLabel}>{tStatic('modelIncome.tab.settled')}</Text>
        </View>
      </View>

      {/* 底部统计:推广订单 / 团队新增人数 / 提现金额 */}
      <View style={styles.bottomStats}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{String(current.order)}</Text>
          <Text
            style={styles.statLabel}
          >{`${t('earn.promoOrders', { tab: t(tabLabelKey) })}`}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>{String(current.strength)}</Text>
          <Text style={styles.statLabel}>{`${t('earn.teamNew', { tab: t(tabLabelKey) })}`}</Text>
        </View>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>
            {currency}
            {formatAmount(current.endAmount)}
          </Text>
          <Text
            style={styles.statLabel}
          >{`${t('earn.withdrawAmount', { tab: t(tabLabelKey) })}`}</Text>
        </View>
      </View>

      {/* 顶部小标签(旧 API 保留) */}
      {label ? <Text style={styles.label}>{label}</Text> : null}
      {/* 主数字 + 趋势(旧 API 保留) */}
      {title !== undefined ? (
        <View style={styles.titleRow}>
          <Text style={styles.title}>
            {currency}
            {formatAmount(title)}
          </Text>
          {trend ? <Text style={[styles.trend, { color: trendColor }]}>{trendText}</Text> : null}
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    padding: rnSpacing.lg,
    borderRadius: rnRadius.lg,
    backgroundColor: tokens.surface.card,
  } as ViewStyle,
  label: {
    fontSize: rnType.label.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.secondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  } as TextStyle,
  titleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: rnSpacing.sm,
  } as ViewStyle,
  title: {
    fontSize: rnType.display.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  } as TextStyle,
  trend: {
    fontSize: rnType.label.size,
    marginLeft: rnSpacing.sm,
  } as TextStyle,
  // ── Tab 切换(对齐原项目 tab-switcher) ──
  tabSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: rnSpacing.lg,
  } as ViewStyle,
  tabItemWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  } as ViewStyle,
  tabItem: {
    paddingHorizontal: rnSpacing['md-loose'],
    paddingVertical: rnSpacing['xs-loose'],
    borderRadius: rnRadius.lg,
  } as ViewStyle,
  // 面层:撑满外框内容盒(外框的 padding/圆角/选中底色逐字未动),只承载按压态。
  tabFace: {
    width: '100%',
    height: '100%',
  } as ViewStyle,
  tabItemActive: {
    backgroundColor: tokens.brand.cta,
  } as ViewStyle,
  tabItemPressed: {
    opacity: 0.7,
  } as ViewStyle,
  tabText: {
    fontSize: rnType.bodySm.size,
    color: tokens.text.secondary,
  } as TextStyle,
  tabTextActive: {
    color: tokens.brand.ctaForeground,
    fontWeight: FONT_WEIGHTS.semibold,
  } as TextStyle,
  // ── 数据行 ──
  dataRow: {
    flexDirection: 'row',
    marginBottom: rnSpacing.md,
  } as ViewStyle,
  dataItem: {
    flex: 1,
    alignItems: 'center',
  } as ViewStyle,
  dataValue: {
    fontSize: rnType.title.size,
    fontWeight: FONT_WEIGHTS.bold,
    color: tokens.text.primary,
  } as TextStyle,
  dataLabel: {
    fontSize: rnType.label.size,
    color: tokens.text.secondary,
    marginTop: rnSpacing['2xs'],
  } as TextStyle,
  // ── 底部统计 ──
  bottomStats: {
    flexDirection: 'row',
    paddingTop: rnSpacing.md,
  } as ViewStyle,
  statItem: {
    flex: 1,
    alignItems: 'center',
  } as ViewStyle,
  statValue: {
    fontSize: rnType.body.size,
    fontWeight: FONT_WEIGHTS.semibold,
    color: tokens.text.primary,
  } as TextStyle,
  statLabel: {
    fontSize: rnType.caption.size,
    color: tokens.text.medium,
    marginTop: rnSpacing['2xs'],
  } as TextStyle,
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
