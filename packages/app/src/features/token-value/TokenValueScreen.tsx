// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import type {
  TokenRecordType,
  TokenValueBalance,
  TokenValuePackage,
  TokenValueRecord,
  TokenValueScreenProps,
} from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
  rnRadius,
} from '@ihui/design-tokens'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, cardSurface, cardSurfaceRaised, Tappable, Refreshable } from '@ihui/ui-native'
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
  filtersSlot,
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
  colorScheme = 'light',
}: TokenValueScreenProps) {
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
    <PageShell
      style={styles.container}
      title={t('tokenValue.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('tokenValue.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="token-value-hero"
      />
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        ListHeaderComponent={
          <View>
            <View style={styles.balanceCard}>
              <Text style={styles.balanceLabel}>{t('tokenValue.balanceLabel')}</Text>
              <Text style={styles.balanceValue}>{formatToken(balanceValue)}</Text>
              <View style={styles.balanceMeta}>
                <View>
                  <Text style={styles.metaLabel}>{t('tokenValue.frozen')}</Text>
                  <Text style={styles.metaValue}>{formatToken(frozen)}</Text>
                </View>
                <View>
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
                <Tappable
                  accessibilityRole="button"
                  key={p.id}
                  style={[styles.pkgCard, p.popular && styles.pkgCardPopular]}
                  onPress={() => onRecharge(p)}
                >
                  {p.popular ? (
                    <View style={styles.popularBadge}>
                      <Text style={styles.popularText} numberOfLines={1}>
                        {t('tokenValue.popular')}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={styles.pkgTokens}>{formatToken(p.tokens)}</Text>
                  <Text style={styles.pkgUnit}>{t('tokenValue.tokenUnit')}</Text>
                  {/* 奖励行:无奖励的档也渲染一行空白占位(2026-12-15)。
                      横向 ScrollView 默认 alignItems:stretch 会把所有卡拉成最高那张的高度,
                      若不占位,无奖励的卡会空出一大块、价格靠 auto 贴底后中间留白;
                      占位后各卡行数一致 ⇒ 卡高等、价格基线自然对齐,不需要 marginTop:auto。 */}
                  <Text style={[styles.pkgBonus, p.bonus > 0 ? null : styles.pkgBonusPlaceholder]}>
                    {p.bonus > 0 ? `${t('tokenValue.bonus')} ${formatToken(p.bonus)}` : ' '}
                  </Text>
                  <View style={styles.pkgPriceBox}>
                    <Text style={styles.pkgPrice}>¥{p.price}</Text>
                  </View>
                </Tappable>
              ))}
            </ScrollView>

            <Text style={styles.sectionTitle}>{t('tokenValue.recordsTitle')}</Text>
            {/* 两个筛选器(时间范围 + 类型)排同一行:此前顺序直排会各占一行,
                真机上是两个孤立的小盒子上下错位(2026-12-15 截图 dl7/tab-shequ.png)。
                用 flexWrap 兜住「自定义日期区间」展开时的换行,而不是把行高锁死。 */}
            <View style={styles.filterRow}>
              {filtersSlot}
              <CategoryMenu
                items={tabItems}
                selectedId={activeTab}
                onSelect={onSelectTab}
                colorScheme={colorScheme}

                style={styles.tabRow}
              />
            </View>
            {error ? (
              <View style={{ paddingBottom: rnSpacing.xs }}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        }
        contentContainerStyle={{
          paddingBottom: rnSpacingFor.pageBottom,
        }}
        ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />}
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
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    balanceCard: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadiusFor.card,
      backgroundColor: tk.brand.cta,
    },
    balanceLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.ctaForeground,
    },
    balanceValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.displayLg.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.ctaForeground,
    },
    balanceMeta: { flexDirection: 'row', marginTop: rnSpacing.md, gap: rnSpacing['2xl'] },
    metaLabel: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brand.ctaForeground,
    },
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
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    pkgScroll: { gap: rnSpacing['sm-loose'], paddingVertical: rnSpacing.xs },
    pkgCard: {
      ...cardSurface(tk),
      // 2026-12-15 真机:130 宽时第三张卡只露出约 60dp、把「挑」字切在中间,读起来像排版坏了。
      // 收到 118 后仍能露出 84dp,足够表达"还能往左滑",又不会切断正文。
      width: 118,
      padding: rnSpacing['md-loose'],
      alignItems: 'center',
      // 各档内容行数不同(有的带"奖励"行),价格必须贴底对齐,否则两卡价格基线差一行。
      justifyContent: 'flex-start',
    },
    // 推荐档只加中性 1px 描边,不再改底色:旧写法「1.5px 无描边色 + muted 底」在亮暗两档
    // 都会落到 RN 默认黑描边(muted 在暗档还比卡片亮),真机看是两片黑框。
    pkgCardPopular: { ...cardSurfaceRaised(tk, 'default') },
    popularBadge: {
      ...badgeBox,
      backgroundColor: tk.brand.cta,
    },
    popularText: {
      fontSize: rnType.badge.size,
      lineHeight: rnType.badge.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    pkgTokens: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    pkgUnit: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    pkgBonus: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.brandAccent.deep,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    /** 无奖励档的占位:保住同一行高(见 JSX 注释),任何颜色都不可见 */
    pkgBonusPlaceholder: { opacity: 0 },
    pkgPriceBox: {
      // 2026-12-15 真机:奖励行已用占位行补齐(见 JSX),各卡行数一致、卡高等,
      // 价格不再需要 auto 贴底,回到常规上间距即可同基线。
      marginTop: rnSpacing.sm,
      // 此前价格是 brand.cta 黑底胶囊(28 高 + panel 圆角),四张卡各一枚,
      // 读起来像"四个黑色按钮",还把套餐金额压在下面成了配角。价格是信息不是动作,
      // 整卡本身已是可点区(Tappable),故改为无底色纯文字,抬到标题字号当卡片重心。
      paddingHorizontal: rnSpacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pkgPrice: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    tabRow: { flexDirection: 'row', gap: rnSpacing.sm },
    /** 筛选器同排:换了类型/范围都留在这一行;自定义日期展开时靠 flexWrap 自然换行 */
    filterRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.md,
    },
    errorText: { color: tk.brandAccent.deep, fontSize: rnType.body.size },
    footerText: {
      paddingVertical: rnSpacing.md,
      textAlign: 'center',
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    recordItem: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius['2xl'],
      borderWidth: STROKE_WIDTH.base,
      borderColor: 'transparent',
      backgroundColor: tk.surface.card,
    },
    recordIcon: {
      width: 32,
      height: 32,
      borderRadius: rnRadiusFor.panel,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing['sm-loose'],
    },
    recordIconGreen: { backgroundColor: tk.success.light },
    recordIconGray: { backgroundColor: tk.surface.muted },
    recordIconText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.secondary,
    },
    recordMain: { flex: 1 },
    recordTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    recordTime: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    recordAmount: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
    },
    amountGreen: { color: tk.success.deepText },
    amountRed: { color: tk.brandAccent.deep },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
