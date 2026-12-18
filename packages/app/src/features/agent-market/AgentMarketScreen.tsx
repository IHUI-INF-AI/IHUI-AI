// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { Bot } from 'lucide-react-native'
import { FlatList, Text, View, StyleSheet } from 'react-native'
import { SearchInput } from '../../components/SearchInput'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { AgentMarketScreenProps } from '../../types'

import {
  ICON_SIZES,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  FONT_WEIGHTS,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { BrandHero } from '../../components/BrandHero'
import { SectionHeader } from '../../components/SectionHeader'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'

import { badgeBox, badgeTextStyle, cardSurfaceRaised, Button } from '@ihui/ui-native'
/** Agent 市场共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */
export type { AgentMarketScreenProps }

export function AgentMarketScreen({
  t,
  items,
  keyword,
  loading,
  error,
  onKeywordChange,
  onSearch,
  onPressItem,
  onBack,
  onRetry,
  colorScheme = 'light',
  /** 2026-11-25:tab 宿主(小程序底部第 1 位)不该画返回键 —— 根 tab 无处可返。
   *  默认 true 保持 RN stack 屏原行为,零回归。 */
  showBack = true,
}: AgentMarketScreenProps & { onRetry?: () => void; showBack?: boolean }) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading && items.length === 0) {
    return (
      <View style={[styles.container, styles.screenPad]}>
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </View>
    )
  }
  if (error && items.length === 0) {
    return (
      <ErrorState
        message={error}
        onRetry={onRetry}
        retryLabel={t('common.retry')}
        colorScheme={colorScheme}
      />
    )
  }

  return (
    <PageShell
      header={
        <PageShell.Header inset={0}>
          {showBack ? (
            <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          ) : null}
          <Text style={styles.title}>{t('agentMarket.title')}</Text>
        </PageShell.Header>
      }
    >
      <View style={styles.container}>
        {/* 2026-12-17 品牌化:市场首屏用共享 BrandHero 建立暖金纸感品牌语言,
          数量主指标一眼可见;列表前用 SectionHeader 品牌竖条收束检索区。 */}
        <View style={styles.heroWrap}>
          <BrandHero
            colorScheme={colorScheme}
            eyebrow="IHUI AGENT MARKET"
            title={t('agentMarket.title')}
            subtitle={t('agentMarket.heroSubtitle')}
            metric={{ value: String(items.length), label: t('agentMarket.heroCountLabel') }}
            icon={<Bot size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
            testID="agent-market-hero"
          />
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchGrow}>
            <SearchInput
              colorScheme={colorScheme}
              value={keyword}
              onChangeText={onKeywordChange}
              placeholder={t('agentMarket.searchPlaceholder')}
              onSubmit={onSearch}
            />
          </View>
          <Button variant="default" onPress={onSearch}>
            <Text style={styles.btnText}>{t('common.search')}</Text>
          </Button>
        </View>
        <SectionHeader
          accent
          colorScheme={colorScheme}
          title={t('agentMarket.listTitle')}
          style={styles.listHeader}
          testID="agent-market-list-header"
        />
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listBody}
          ListEmptyComponent={
            <EmptyState title={t('agentMarket.empty')} colorScheme={colorScheme} />
          }
          renderItem={({ item }) => (
            <PressableCard
              accessibilityRole="button"
              onPress={() => onPressItem(item.id)}
              style={styles.card}
              colorScheme={colorScheme}
              testID={`agent-market-card-${item.id}`}
            >
              <View style={styles.cardHead}>
                <View style={styles.cardIcon}>
                  <Text style={styles.cardIconText}>
                    {item.name.trim().charAt(0).toUpperCase() || 'A'}
                  </Text>
                </View>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.name}
                </Text>
              </View>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {item.description}
              </Text>
              <View style={styles.metaRow}>
                {/* category 可选:公开面只有 categoryId(uuid),无名称时不渲染 */}
                {item.category ? (
                  <View style={styles.metaChip}>
                    <Text style={styles.category}>{item.category}</Text>
                  </View>
                ) : null}
                <View style={styles.metaChip}>
                  <Text style={styles.meta}>
                    ★{' '}
                    {item.rating !== null && item.rating !== undefined
                      ? item.rating.toFixed(1)
                      : '—'}{' '}
                    · {item.uses}
                    {t('agentMarket.uses')}
                  </Text>
                </View>
                <View style={styles.priceBadge}>
                  <Text style={[styles.price, item.isFree ? styles.priceFree : styles.pricePaid]}>
                    {item.isFree ? t('agentMarket.free') : t('agentMarket.paid')}
                  </Text>
                </View>
              </View>
            </PressableCard>
          )}
        />
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    screenPad: { paddingHorizontal: rnSpacingFor.pagePadX },
    btnText: { color: tk.brand.ctaForeground, fontSize: rnType.title.size },
    title: {
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.md,
      fontSize: rnType.display.size,
      lineHeight: rnType.display.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    heroWrap: {
      marginBottom: rnSpacing.lg,
    },
    searchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      marginBottom: rnSpacing.md,
    },
    searchGrow: { flex: 1 },
    listHeader: {
      marginBottom: rnSpacing.md,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacingFor.cardPad,
      // 卡片面取 surface.card:暗档比页面底深约 10 级,轮廓立得起来;light 档与 bg 同为纯白,靠 stroke.subtle 立轮廓
      marginBottom: rnSpacingFor.cardGap,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    cardIcon: {
      width: 40,
      height: 40,
      flexShrink: 0,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    cardIconText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brandAccent.deep,
    },
    cardTitle: {
      flex: 1,
      minWidth: 0,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    metaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing['xs-loose'],
      marginTop: rnSpacing.md,
    },
    metaChip: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    category: {
      ...badgeTextStyle,
      color: tk.brandAccent.deep,
    },
    meta: {
      ...badgeTextStyle,
      color: tk.text.secondary,
    },
    priceBadge: {
      ...badgeBox,
      marginLeft: 'auto',
      backgroundColor: tk.surface.muted,
    },
    price: {
      ...badgeTextStyle,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    priceFree: { color: tk.success.deepText },
    pricePaid: { color: tk.brandAccent.deep },
    listBody: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
