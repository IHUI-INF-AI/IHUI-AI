// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, type ReactNode } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { CategoryInlineBar } from '../../components/category/CategoryInlineBar'
import type {
  TokenRecordType,
  TokenValueBalance,
  TokenValuePackage,
  TokenValueRecord,
  TokenValueScreenProps,
} from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { glassHeaderStyle } from '../../theme/glass-header'

/** TokenValue 共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type {
  TokenRecordType,
  TokenValueBalance,
  TokenValuePackage,
  TokenValueRecord,
  TokenValueScreenProps,
}

/** 充值套餐(产品配置,静态前端数据,非业务数据) */
const PACKAGES: TokenValuePackage[] = [
  { id: '1', tokens: 100000, price: 9.9, bonus: 0 },
  { id: '2', tokens: 500000, price: 39.9, bonus: 50000 },
  { id: '3', tokens: 1000000, price: 68, bonus: 150000, popular: true },
  { id: '4', tokens: 5000000, price: 298, bonus: 1000000 },
]

const TABS: TokenRecordType[] = ['all', 'cost', 'recharge']

function formatToken(n: number): string {
  if (Math.abs(n) >= 100000000) return `${(n / 100000000).toFixed(2)}亿`
  if (Math.abs(n) >= 10000) return `${(n / 10000).toFixed(1)}万`
  return `${n}`
}

export function TokenValueScreen({
  t,
  balance,
  records,
  loading,
  refreshing,
  error,
  activeTab,
  onSelectTab,
  onRefresh,
  onRecharge,
  onBack,
  onLoadMore,
  loadingMore,
  hasMore,
  rangeBar,
  colorScheme = 'light',
}: TokenValueScreenProps & { rangeBar?: ReactNode }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const tabItems = useMemo(
    () => TABS.map((tab) => ({ id: tab, label: t(`tokenValue.tab.${tab}`) })),
    [t],
  )

  const balanceValue = balance?.balance ?? 0
  const frozen = balance?.frozen ?? 0
  const totalCost = balance?.totalUsed ?? 0

  const list = records.filter((r) => (activeTab === 'all' ? true : r.type === activeTab))

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <Text style={styles.headerTitle}>{t('tokenValue.title')}</Text>
      </View>

      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListHeaderComponent={
          <View>
            <View style={styles.balanceCard}>
              <Text style={styles.balanceLabel}>{t('tokenValue.balanceLabel')}</Text>
              <Text style={styles.balanceValue}>{formatToken(balanceValue)}</Text>
              <View style={styles.balanceMeta}>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>{t('tokenValue.frozen')}</Text>
                  <Text style={styles.metaValue}>{formatToken(frozen)}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>{t('tokenValue.totalCost')}</Text>
                  <Text style={styles.metaValue}>{formatToken(totalCost)}</Text>
                </View>
              </View>
            </View>

            <Text style={styles.sectionTitle}>{t('tokenValue.packagesTitle')}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pkgScroll}
            >
              {PACKAGES.map((p) => (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.pkgCard, p.popular && styles.pkgCardPopular]}
                  onPress={() => onRecharge(p)}
                  activeOpacity={0.85}
                >
                  {p.popular ? (
                    <View style={styles.popularBadge}>
                      <Text style={styles.popularText}>{t('tokenValue.popular')}</Text>
                    </View>
                  ) : null}
                  <Text style={styles.pkgTokens}>{formatToken(p.tokens)}</Text>
                  <Text style={styles.pkgUnit}>{t('tokenValue.tokenUnit')}</Text>
                  {p.bonus > 0 ? (
                    <Text style={styles.pkgBonus}>
                      {t('tokenValue.bonus')} {formatToken(p.bonus)}
                    </Text>
                  ) : null}
                  <View style={styles.pkgPriceBox}>
                    <Text style={styles.pkgPrice}>¥{p.price}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={styles.sectionTitle}>{t('tokenValue.recordsTitle')}</Text>
            {/* 2026-11-30 真机:记录时间范围条被宿主放在整屏最上方、压住页头。
                改成宿主注入槽位,固定落在「交易记录」标题下,与类型 Tab 同组。 */}
            {rangeBar ? <View style={styles.rangeBarWrap}>{rangeBar}</View> : null}
            <CategoryInlineBar
              items={tabItems}
              selectedId={activeTab}
              onSelect={onSelectTab}
              colorScheme={colorScheme}
              contentPaddingHorizontal={0}
              itemGap={8}
              style={styles.tabRow}
            />
            {error ? (
              <View style={{ paddingHorizontal: rnSpacing.xs, paddingBottom: rnSpacing.xs }}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        }
        contentContainerStyle={{
          paddingHorizontal: rnSpacing['sm-loose'],
          paddingBottom: rnSpacing['3xl'],
        }}
        ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('tokenValue.empty')} colorScheme={colorScheme} />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <Text style={styles.footerText}>{t('common.loading')}</Text>
          ) : hasMore === false && list.length > 0 ? (
            <Text style={styles.footerText}>{t('common.noMore')}</Text>
          ) : null
        }
        renderItem={({ item }) => (
          <View style={styles.recordItem}>
            <View
              style={[
                styles.recordIcon,
                item.type === 'recharge' ? styles.recordIconGreen : styles.recordIconGray,
              ]}
            >
              <Text style={styles.recordIconText}>
                {item.type === 'recharge' ? t('tokenValue.tab.recharge') : t('tokenValue.tab.cost')}
              </Text>
            </View>
            <View style={styles.recordMain}>
              <Text style={styles.recordTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.recordTime}>{item.time}</Text>
            </View>
            <Text
              style={[styles.recordAmount, item.amount > 0 ? styles.amountGreen : styles.amountRed]}
            >
              {item.amount > 0 ? '+' : ''}
              {formatToken(item.amount)}
            </Text>
          </View>
        )}
      />
    </View>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    
      ...glassHeaderStyle(tk),
    },
    headerTitle: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.semibold, color: tk.text.primary },
    balanceCard: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      backgroundColor: tk.brand.cta,
    },
    balanceLabel: { fontSize: rnType.body.size, color: tk.brand.ctaForeground },
    balanceValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.displayLg.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    balanceMeta: { flexDirection: 'row', marginTop: rnSpacing.md, gap: rnSpacing['2xl'] },
    metaItem: {},
    metaLabel: { fontSize: rnType.caption.size, color: tk.brand.ctaForeground },
    metaValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    sectionTitle: {
      marginTop: rnSpacing.xl,
      marginBottom: rnSpacing.md,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    rangeBarWrap: { marginBottom: rnSpacing.md },
    pkgScroll: { gap: rnSpacing['sm-loose'], paddingVertical: rnSpacing.xs },
    pkgCard: {
      width: 130,
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1.5,
      borderColor: 'transparent',
      backgroundColor: tk.surface.bg,
      alignItems: 'center',
    },
    pkgCardPopular: { borderColor: tk.brandAccent.deep, backgroundColor: tk.surface.muted },
    popularBadge: {
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    popularText: { fontSize: rnType.badge.size, fontWeight: FONT_WEIGHTS.semibold, color: tk.brand.ctaForeground },
    pkgTokens: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    pkgUnit: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.secondary },
    pkgBonus: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.brandAccent.deep,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    pkgPriceBox: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      height: 28,
      borderRadius: rnRadius.xl,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pkgPrice: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold, color: tk.brand.ctaForeground },
    tabRow: { flexDirection: 'row', gap: rnSpacing.sm, marginBottom: rnSpacing.md },
    errorText: { color: tk.brandAccent.deep, fontSize: rnType.body.size },
    footerText: {
      paddingVertical: rnSpacing.md,
      textAlign: 'center',
      fontSize: rnType.label.size,
      color: tk.text.medium,
    },
    recordItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius['2xl'],
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    recordIcon: {
      width: 32,
      height: 32,
      borderRadius: rnRadius.xl,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing['sm-loose'],
    },
    recordIconGreen: { backgroundColor: tk.success.light },
    recordIconGray: { backgroundColor: tk.surface.muted },
    recordIconText: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold, color: tk.text.secondary },
    recordMain: { flex: 1 },
    recordTitle: { fontSize: rnType.body.size, fontWeight: FONT_WEIGHTS.semibold, color: tk.text.primary },
    recordTime: { marginTop: rnSpacing.sm, fontSize: rnType.caption.size, color: tk.text.medium },
    recordAmount: { fontSize: rnType.title.size, fontWeight: FONT_WEIGHTS.bold },
    amountGreen: { color: tk.success.deepText },
    amountRed: { color: tk.brandAccent.deep },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
