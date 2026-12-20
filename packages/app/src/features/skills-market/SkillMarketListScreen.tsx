// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { Download, ShoppingBag, Star } from 'lucide-react-native'
import { semanticIconComponent } from '../../lib/generated/semantic-icons'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnSpacingFor,
} from '@ihui/design-tokens'
import type { SkillMarketEntryView, SkillMarketListScreenProps } from '@ihui/types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { HeaderIconButton } from '../../components/HeaderIconButton'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { SearchInput } from '../../components/SearchInput'
import {
  EmptyState,
  ErrorState,
  PressableCard,
  ScreenSkeleton,
} from '../../components/ScreenStates'

import { badgeBox, Button, buttonForeground } from '@ihui/ui-native'
import { formatPrice } from '@ihui/shared/utils/format'
export type { SkillMarketEntryView, SkillMarketListScreenProps }

/** 技能市场标题/卡片图标:语义单一真相源 packages/shared/src/icons/semantic-icons.ts */
const SkillIcon = semanticIconComponent('skill')

/**
 * SkillMarketListScreen 技能市场列表页(共享层)
 *
 * 2026-10-28 补屏立,承载 web `/skills-market`
 * (apps/web/app/(main)/skills-market/PageClient.tsx)。结构对齐基准端:
 * - 顶栏(返回 / 标题 + 总数徽章)→ 副标题 → 搜索框 + 标签筛选 → 卡片列表 → 分页
 * - 卡片:名称 / 评分(Star 图标 + 条数)/ 安装量 / 描述(2 行截断)/ 前 3 个标签 / 作者 / 版本
 * - web 卡片上的「启用 / 停用 / 一键安装」三个写动作**不搬**:它们要 `/api/skills/enabled`
 *   与 `POST /api/skills/:name/{enable,disable,install}` 三条额外端点,属另一条写链路;
 *   本屏是只读浏览,`onSelect` 交宿主 navigate 到详情屏
 * - 数据源为 `GET /api/skills/market`(`SkillMarketEntry`),**不是** `AiSkill*` 的
 *   `/api/ai-skills`,两者不同域
 * - 平台无关:取数、分页、导航全由宿主注入;标签候选与总页数也由宿主算好
 * - 样式:getTokens(colorScheme) 语义 token,零 hex,间距走 rnSpacing/rnType/rnRadius
 */
export function SkillMarketListScreen({
  t,
  items,
  tags,
  keyword,
  tag,
  total,
  page,
  totalPages,
  loading,
  error,
  onKeywordChange,
  onSearch,
  onTagChange,
  onPageChange,
  onSelect,
  onOpenPurchases,
  numColumns = 1,
  renderCardActions,
  onBack,
  onRetry,
  colorScheme = 'light',
}: SkillMarketListScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const filters = (
    <View>
      <View style={styles.searchRow}>
        <View style={styles.searchGrow}>
          <SearchInput
            colorScheme={colorScheme}
            value={keyword}
            onChangeText={onKeywordChange}
            placeholder={t('skillsMarket.searchPlaceholder')}
            onSubmit={onSearch}
          />
        </View>
        <Button variant="default" onPress={onSearch}>
          <Text style={styles.searchBtnText}>{t('common.search')}</Text>
        </Button>
      </View>
    </View>
  )

  if (loading && items.length === 0) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('skillsMarket.title')}
        subtitle={t('skillsMarket.subtitle')}
        actions={
          <View style={styles.headerActions}>
            {!loading && !error ? (
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{t('skillsMarket.count', { count: total })}</Text>
              </View>
            ) : null}
            {tags.length > 0 ? (
              <CategoryMenu
                items={[
                  { id: '', label: t('skillsMarket.allTags') },
                  ...tags.map((item) => ({ id: item, label: item })),
                ]}
                selectedId={tag}
                onSelect={(v) => onTagChange(v)}
                colorScheme={colorScheme}
                testID="skills-market-tag-filter"
              />
            ) : null}
            {onOpenPurchases ? (
              <HeaderIconButton
                icon={ShoppingBag}
                onPress={onOpenPurchases}
                accessibilityLabel={t('skillsMarket.myPurchases')}
                colorScheme={colorScheme}
              />
            ) : null}
          </View>
        }
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('skillsMarket.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="skills-market-hero"
        />
        <ScreenSkeleton variant="card" count={4} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error && items.length === 0) {
    return (
      <PageShell
        style={styles.container}
        onBack={onBack}
        backLabel={t('common.back')}
        title={t('skillsMarket.title')}
        subtitle={t('skillsMarket.subtitle')}
        actions={
          <View style={styles.headerActions}>
            {!loading && !error ? (
              <View style={styles.countBadge}>
                <Text style={styles.countText}>{t('skillsMarket.count', { count: total })}</Text>
              </View>
            ) : null}
            {tags.length > 0 ? (
              <CategoryMenu
                items={[
                  { id: '', label: t('skillsMarket.allTags') },
                  ...tags.map((item) => ({ id: item, label: item })),
                ]}
                selectedId={tag}
                onSelect={(v) => onTagChange(v)}
                colorScheme={colorScheme}
                testID="skills-market-tag-filter"
              />
            ) : null}
            {onOpenPurchases ? (
              <HeaderIconButton
                icon={ShoppingBag}
                onPress={onOpenPurchases}
                accessibilityLabel={t('skillsMarket.myPurchases')}
                colorScheme={colorScheme}
              />
            ) : null}
          </View>
        }
        colorScheme={colorScheme}
      >
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('skillsMarket.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="skills-market-hero"
        />
        <ErrorState
          message={error}
          onRetry={onRetry}
          retryLabel={t('common.retry')}
          colorScheme={colorScheme}
        />
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      onBack={onBack}
      backLabel={t('common.back')}
      title={t('skillsMarket.title')}
      subtitle={t('skillsMarket.subtitle')}
      actions={
        <View style={styles.headerActions}>
          {!loading && !error ? (
            <View style={styles.countBadge}>
              <Text style={styles.countText}>{t('skillsMarket.count', { count: total })}</Text>
            </View>
          ) : null}
          {tags.length > 0 ? (
            <CategoryMenu
              items={[
                { id: '', label: t('skillsMarket.allTags') },
                ...tags.map((item) => ({ id: item, label: item })),
              ]}
              selectedId={tag}
              onSelect={(v) => onTagChange(v)}
              colorScheme={colorScheme}
              testID="skills-market-tag-filter"
            />
          ) : null}
          {onOpenPurchases ? (
            <HeaderIconButton
              icon={ShoppingBag}
              onPress={onOpenPurchases}
              accessibilityLabel={t('skillsMarket.myPurchases')}
              colorScheme={colorScheme}
            />
          ) : null}
        </View>
      }
      colorScheme={colorScheme}
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('skillsMarket.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="skills-market-hero"
      />
      {filters}
      <FlatList
        data={items}
        key={`market-cols-${numColumns}`}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        keyExtractor={(item) => item.name}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <EmptyState
            title={t('skillsMarket.empty')}
            desc={t('skillsMarket.emptyHint')}
            colorScheme={colorScheme}
          />
        }
        renderItem={({ item }) => (
          <View style={numColumns > 1 ? styles.gridCell : undefined}>
            <PressableCard
              onPress={() => onSelect(item)}
              style={styles.card}
              colorScheme={colorScheme}
            >
              <View style={styles.cardHead}>
                <View style={styles.cardIcon}>
                  <SkillIcon size={ICON_SIZES.md} color={tk.brandAccent.deep} strokeWidth={2} />
                </View>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {item.name}
                </Text>
              </View>
              <Text style={styles.cardDesc} numberOfLines={2}>
                {item.description}
              </Text>
              <View style={styles.metaRow}>
                <View style={styles.rating}>
                  <Star
                    size={ICON_SIZES.xs}
                    color={tk.warning.amberText}
                    fill={tk.warning.amberText}
                    strokeWidth={2}
                  />
                  <Text style={styles.ratingValue}>{item.rating.toFixed(1)}</Text>
                </View>
                <Text style={styles.meta}>
                  {item.ratingCount > 0
                    ? t('skillsMarket.ratingCount', { count: item.ratingCount })
                    : t('skillsMarket.noRatings')}
                </Text>
                <Download size={ICON_SIZES.xs} color={tk.text.secondary} strokeWidth={2} />
                <Text style={styles.meta}>
                  {t('skillsMarket.installs', { count: item.installCount })}
                </Text>
              </View>
              {item.tags.length > 0 || item.author || item.version ? (
                <View style={styles.footRow}>
                  {item.tags.slice(0, 3).map((tg) => (
                    <View key={tg} style={styles.tagPill}>
                      <Text style={styles.tagPillText}>{tg}</Text>
                    </View>
                  ))}
                  {item.author ? (
                    <Text style={styles.foot} numberOfLines={1}>
                      {item.author}
                    </Text>
                  ) : null}
                  {item.version ? <Text style={styles.foot}>v{item.version}</Text> : null}
                  {typeof item.priceCents === 'number' && item.priceCents > 0 ? (
                    <Text style={styles.price}>¥{formatPrice(item.priceCents)}</Text>
                  ) : null}
                </View>
              ) : null}
              {renderCardActions ? renderCardActions(item) : null}
            </PressableCard>
          </View>
        )}
        ListFooterComponent={
          totalPages > 1 ? (
            <View style={styles.pager}>
              <Button
                variant="secondary"
                size="regular"
                style={page <= 1 ? styles.pagerBtnDisabled : null}
                onPress={() => onPageChange(page - 1)}
                disabled={page <= 1}
                accessibilityRole="button"
              >
                <Text style={styles.pagerText}>{t('skillsMarket.prevPage')}</Text>
              </Button>
              <Text style={styles.pagerInfo}>
                {t('skillsMarket.pageIndicator', { page, total: totalPages })}
              </Text>
              <Button
                variant="secondary"
                size="regular"
                style={page >= totalPages ? styles.pagerBtnDisabled : null}
                onPress={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                accessibilityRole="button"
              >
                <Text style={styles.pagerText}>{t('skillsMarket.nextPage')}</Text>
              </Button>
            </View>
          ) : null
        }
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      flexShrink: 0,
    },
    /* 标题让位给徽章:长标题先截断,计数恒完整 */
    title: {
      flexShrink: 1,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    countBadge: {
      ...badgeBox,
      flexShrink: 0,
      backgroundColor: tk.surface.muted,
    },
    countText: {
      fontSize: rnType.caption.size,
      color: tk.brandAccent.deep,
    },
    subtitle: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    searchRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    searchGrow: { flex: 1 },
    searchBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    listContent: {
      paddingBottom: rnSpacingFor.pageBottom,
    },
    gridRow: {
      gap: rnSpacing.md,
    },
    gridCell: {
      flex: 1,
    },
    card: {
      marginTop: rnSpacing.sm,
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
    },
    cardIcon: {
      width: 28,
      height: 28,
      borderRadius: rnRadius.md,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.surface.muted,
    },
    cardTitle: {
      flexShrink: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    metaRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    rating: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
    },
    ratingValue: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.warning.amberText,
    },
    meta: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    footRow: {
      marginTop: rnSpacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: rnSpacing.xs,
    },
    tagPill: {
      paddingHorizontal: rnSpacing.xs,
      paddingVertical: rnSpacing['2xs'],
      borderRadius: rnRadiusFor.chip,
      backgroundColor: tk.surface.muted,
    },
    tagPillText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
    },
    foot: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    price: {
      marginLeft: 'auto',
      fontSize: rnType.caption.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.warning.amberText,
    },
    pager: {
      marginTop: rnSpacing.lg,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: rnSpacing.md,
    },

    pagerBtnDisabled: {
      opacity: 0.4,
    },
    pagerText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.primary,
    },
    pagerInfo: {
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
