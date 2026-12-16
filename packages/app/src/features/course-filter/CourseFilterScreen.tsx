// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, Text, View, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CourseFilterScreenProps } from '../../types'

import { ICON_SIZES, FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { ErrorToast } from '../../components/ErrorToast'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { cardSurface, Button, Loading, Refreshable } from '@ihui/ui-native'
/** 课程筛选共享屏 — props 注入式跨端组件(纯 UI,不依赖平台 API) */

export type { CourseFilterScreenProps }

const PRICE_TABS = ['all', 'free', 'paid'] as const

/**
 * 难度档位取自服务端取值域(lessons.difficulty,迁移 20260928050000)。
 * 这张表**只是档位**,不是"当前有数据的档位" —— 现网全部行为 NULL 时选了照样是空列表,
 * 那由列表空态如实说明,不得在这里删档位去假装"这一根轴有货"。
 */
const DIFFICULTY_TABS = ['all', 'beginner', 'intermediate', 'advanced'] as const

const COURSE_PRICE_KEYS: Record<(typeof PRICE_TABS)[number], string> = {
  all: 'courseFilter.price_all',
  free: 'courseFilter.price_free',
  paid: 'courseFilter.price_paid',
}

const COURSE_DIFFICULTY_KEYS: Record<(typeof DIFFICULTY_TABS)[number], string> = {
  all: 'courseFilter.difficulty_all',
  beginner: 'courseFilter.difficulty_beginner',
  intermediate: 'courseFilter.difficulty_intermediate',
  advanced: 'courseFilter.difficulty_advanced',
}

/** 分类轴的"未选"哨兵(与 usePaginatedList 的 categoryId:undefined 由调用方互转)。 */
const ALL_CATEGORIES = 'all'

export function CourseFilterScreen({
  t,
  items,
  loading,
  refreshing,
  loadingMore,
  error,
  priceTab,
  onPriceTabChange,
  difficultyTab,
  onDifficultyTabChange,
  categories,
  categoryId,
  onCategoryChange,
  onLoadMore,
  onApply,
  onReset,
  onRefresh,
  onBack,
  colorScheme = 'light',
}: CourseFilterScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron
            onPress={onBack}
            label={t('common.back')}
            colorScheme={colorScheme}
            style={styles.backBtn}
          />
          <Text style={styles.title}>{t('courseFilter.title')}</Text>
          <Text style={styles.subtitle}>{t('courseFilter.subtitle')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('courseFilter.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="course-filter-hero"
      />
      <View style={styles.filterSection}>
        {/* 分类轴:选项一律来自服务端真实分类(中文 name + UUID id),端内不得硬编码。 */}
        <Text style={styles.filterLabel}>{t('courseFilter.categoryRange')}</Text>
        {categories.length === 0 ? (
          <Text style={styles.axisNotice}>{t('courseFilter.noCategories')}</Text>
        ) : (
          /* 三根过滤轴统一走 CategoryMenu(换行平铺),不再手搓 chip */
          <CategoryMenu
            items={[
              { id: ALL_CATEGORIES, label: t('courseFilter.price_all') },
              ...categories.map((c) => ({ id: c.id, label: c.name })),
            ]}
            selectedId={categoryId}
            onSelect={onCategoryChange}
            colorScheme={colorScheme}

            testID="course-filter-category-bar"
          />
        )}

        <Text style={styles.filterLabel}>{t('courseFilter.difficultyRange')}</Text>
        <CategoryMenu
          items={DIFFICULTY_TABS.map((d) => ({ id: d, label: t(COURSE_DIFFICULTY_KEYS[d]) }))}
          selectedId={difficultyTab}
          onSelect={(id) => onDifficultyTabChange(id as (typeof DIFFICULTY_TABS)[number])}
          colorScheme={colorScheme}

          testID="course-filter-difficulty-bar"
        />

        <Text style={styles.filterLabel}>{t('courseFilter.priceRange')}</Text>
        <CategoryMenu
          items={PRICE_TABS.map((p) => ({ id: p, label: t(COURSE_PRICE_KEYS[p]) }))}
          selectedId={priceTab}
          onSelect={(id) => onPriceTabChange(id as (typeof PRICE_TABS)[number])}
          colorScheme={colorScheme}

          testID="course-filter-price-bar"
        />

        <View style={styles.actionRow}>
          <Button variant="secondary" size="regular" style={styles.actionBtn} onPress={onReset}>
            <Text style={styles.resetText}>{t('courseFilter.reset')}</Text>
          </Button>
          <Button style={{ flex: 1 }} onPress={onApply}>
            {t('courseFilter.apply')}
          </Button>
        </View>
      </View>

      <ErrorToast message={error && items.length > 0 ? error : null} />
      {error && items.length === 0 ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
          <Button variant="ghost" size="sm" onPress={onRefresh}>
            <Text style={styles.retryText}>{t('courseFilter.retry')}</Text>
          </Button>
        </View>
      ) : null}

      {loading && items.length === 0 ? (
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{
            paddingTop: rnSpacingFor.pagePadTop,
            paddingBottom: rnSpacingFor.pageBottom,
          }}
          ItemSeparatorComponent={() => <View style={{ height: rnSpacingFor.cardGap }} />}
          refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
          // 分页由服务端取下一页:触底即取,不再"只拿第一页然后在端内过滤"
          onEndReached={onLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.center}>
                <Loading size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
                <Text style={styles.emptyText}>{t('courseFilter.loadingMore')}</Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState title={t('courseFilter.empty')} colorScheme={colorScheme} />
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.cardTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.cardMeta}>
                {t('courseFilter.instructor')}：{item.instructor}
              </Text>
              {/* NULL(未标注)就整行不渲染 —— 不得用任何默认档把"未标注"洗成"入门" */}
              {item.difficulty ? (
                <Text style={styles.cardMeta}>
                  {t('courseFilter.difficultyRange')}：{t(COURSE_DIFFICULTY_KEYS[item.difficulty])}
                </Text>
              ) : null}
              {item.categoryName ? (
                <Text style={styles.cardMeta}>
                  {t('courseFilter.categoryRange')}：{item.categoryName}
                </Text>
              ) : null}
              <View style={styles.cardMetaRow}>
                <Text style={styles.priceText}>
                  {item.price === 0 ? t('courseFilter.free') : `¥${item.price}`}
                </Text>
              </View>
            </View>
          )}
        />
      )}
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    backBtn: { marginBottom: rnSpacing.sm },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    subtitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    filterSection: {
      paddingVertical: rnSpacing.sm,
    },
    filterLabel: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing['xs-loose'],
    },
    // 某一轴在服务端当前没有可选值时的如实提示(不是错误态,故用 tertiary 而非 danger)
    axisNotice: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
      marginBottom: rnSpacing['xs-loose'],
    },
    actionRow: { flexDirection: 'row', gap: rnSpacing.sm, marginTop: rnSpacing.md },
    actionBtn: {
      flex: 1,
      paddingVertical: rnSpacing.sm,
      alignItems: 'center',
    },
    resetText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    errorBar: {
      paddingVertical: rnSpacing.sm,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    retryText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.brand.DEFAULT,
    },
    center: { alignItems: 'center', paddingVertical: rnSpacing['3xl'] },
    emptyText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
      marginTop: rnSpacing.sm,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardMetaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginTop: rnSpacing['xs-loose'],
    },
    priceText: {
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
