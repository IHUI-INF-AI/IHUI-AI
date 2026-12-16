// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, FlatList, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CourseEnrollItem, CourseEnrollScreenProps } from '../../types'

import { FONT_WEIGHTS, rnSpacing, rnSpacingFor, rnType } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'
import { SearchInput } from '../../components/SearchInput'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { badgeBox, cardSurface, Button, Refreshable, badgeTextStyle } from '@ihui/ui-native'
/** 课程报名共享屏 — props 注入式跨端组件 */
export type { CourseEnrollItem, CourseEnrollScreenProps }

function formatPrice(item: CourseEnrollItem): string {
  if (item.isFree || item.price === 0) return ''
  return `\u00a5${item.price.toFixed(2)}`
}

export function CourseEnrollScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  keyword,
  enrollingId,
  toast,
  userNickname,
  onKeywordChange,
  onSearch,
  onRefresh,
  onEnroll,
  onBack,
  colorScheme = 'light',
}: CourseEnrollScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('courseEnroll.title')}</Text>
          <Text style={styles.subtitle}>{t('courseEnroll.subtitle')}</Text>
          {userNickname ? <Text style={styles.userText}>{userNickname}</Text> : null}
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('courseEnroll.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="course-enroll-hero"
      />
      <View style={styles.searchRow}>
        <View style={styles.searchGrow}>
          <SearchInput
            colorScheme={colorScheme}
            value={keyword}
            onChangeText={onKeywordChange}
            placeholder={t('courseEnroll.searchPlaceholder')}
            onSubmit={onSearch}
          />
        </View>
        <Button onPress={onSearch}>{t('common.search')}</Button>
      </View>

      {toast ? <Text style={styles.toastText}>{toast}</Text> : null}
      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      <FlatList<CourseEnrollItem>
        style={styles.list}
        data={items}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={
          loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('courseEnroll.empty')} colorScheme={colorScheme} />
          )
        }
        renderItem={({ item }) => {
          const isEnrolling = enrollingId === item.id
          const isDisabled = item.isEnrolled || isEnrolling
          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                {item.isEnrolled ? (
                  <View style={styles.badgeEnrolled}>
                    <Text style={styles.badgeText}>{t('courseEnroll.enrolled')}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardMeta}>
                {t('courseEnroll.instructor')}:{item.instructor}
              </Text>
              <View style={styles.cardMetaRow}>
                <Text style={styles.cardMetaText}>
                  {t('courseEnroll.level')}:{item.level}
                </Text>
                <Text style={styles.cardMetaText}>
                  {t('courseEnroll.lessons')}:{item.lessonCount}
                </Text>
                <Text style={styles.cardMetaText}>
                  {t('courseEnroll.students')}:{item.studentCount}
                </Text>
              </View>
              <View style={styles.cardFooter}>
                <Text style={styles.priceText}>
                  {item.isFree ? t('courseEnroll.free') : formatPrice(item)}
                </Text>
                <Button disabled={isDisabled} onPress={() => onEnroll(item)}>
                  {isEnrolling
                    ? t('common.loading')
                    : item.isEnrolled
                      ? t('courseEnroll.enrolled')
                      : t('courseEnroll.enroll')}
                </Button>
              </View>
            </View>
          )
        }}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    title: {
      marginTop: rnSpacing.sm,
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
    userText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    searchRow: {
      flexDirection: 'row',
      paddingVertical: rnSpacing.sm,
      gap: rnSpacing.sm,
    },
    searchGrow: { flex: 1 },
    toastText: {
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
    errorText: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.xs,
      fontSize: rnType.body.size,
      color: tk.danger.deepText,
    },
    list: { flex: 1 },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
    },
    cardTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginRight: rnSpacing.sm,
    },
    badgeEnrolled: {
      ...badgeBox,
      backgroundColor: tk.success.lighter,
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.success.deepText,
    },
    cardMeta: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardMetaRow: { flexDirection: 'row', gap: rnSpacing.md, marginTop: rnSpacing.sm },
    cardMetaText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: rnSpacing['sm-loose'],
    },
    priceText: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.brand.DEFAULT,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
