// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  STROKE_WIDTH,
  ICON_SIZES,
  FONT_WEIGHTS,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'

import { useMemo, useState } from 'react'
import { View, Text, FlatList, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { HelpListItem, HelpScreenProps } from '../../types'
import { PageShell } from '../../components/PageShell'

import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { filterHelpItems } from './filter-help-items'
import { assertRequiredPort } from '../../host/ports'

import {
  cardSurface,
  Button,
  buttonForeground,
  Input,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
import { ChevronLeft, ChevronRight, LifeBuoy } from 'lucide-react-native'
import { BrandHero } from '../../components/BrandHero'
/** 帮助列表共享屏 — props 注入式跨端组件 */
export type { HelpListItem, HelpScreenProps }
export { filterHelpItems } from './filter-help-items'

export function HelpScreen({
  t,
  items,
  loading,
  refreshing,
  error,
  expandedId,
  onRefresh,
  onRetry = onRefresh,
  onToggle,
  onBack,
  colorScheme = 'light',
  searchValue,
  onSearchChange,
  searchPlaceholder,
  feedbackName,
  feedbackContact,
  feedbackContent,
  feedbackStatus = 'idle',
  feedbackError,
  onFeedbackNameChange,
  onFeedbackContactChange,
  onFeedbackContentChange,
  onSubmitFeedback,
  onToast,
  onOpenArticle,
  articleDetail,
  onCloseArticle,
  onOpenNeighbor,
  formatArticleDate,
  subtitle,
  showSummary = false,
  metaOf,
  footerText,
  onPressFooter,
}: HelpScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [searchFocused, setSearchFocused] = useState(false)

  // 过滤住在共享屏:两端(以及以后从手写页转过来的端)拿到同一套判定,不在壳里各写一份。
  const visibleItems = useMemo(() => filterHelpItems(items, searchValue), [items, searchValue])
  // 首屏失败(无任何数据)走整屏 ErrorState;已有数据时仍保留列表 + 内联错误条,不清空用户已看到的内容
  const firstLoadFailed = Boolean(error) && items.length === 0 && !loading

  // slug 详情态:与 web `help/[slug]` 同一组信息(category/updatedAt/viewCount/prev/next),
  // 但渲染仍在共享屏内,RN/小程序同一套;返回键回列表而不是退出帮助。
  if (articleDetail) {
    const a = articleDetail.article
    const dateText = a.updatedAt && formatArticleDate ? formatArticleDate(a.updatedAt) : a.updatedAt
    return (
      <PageShell
        style={styles.container}
        title={t('help.title')}
        onBack={onCloseArticle ?? onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        <ScrollView contentContainerStyle={styles.articleBody}>
          <Text style={styles.articleTitle}>{a.title}</Text>
          <View style={styles.articleMetaRow}>
            {a.categoryName || a.category ? (
              <Text style={styles.articleMeta}>{a.categoryName ?? a.category}</Text>
            ) : null}
            {dateText ? <Text style={styles.articleMeta}>{dateText}</Text> : null}
            {typeof a.viewCount === 'number' ? (
              <Text style={styles.articleMeta}>{a.viewCount}</Text>
            ) : null}
          </View>
          <Text style={styles.articleContent} selectable>
            {a.content}
          </Text>
          {articleDetail.prev || articleDetail.next ? (
            <View style={styles.neighborRow}>
              {articleDetail.prev && onOpenNeighbor ? (
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={articleDetail.prev.title}
                  style={styles.neighborBtn}
                  onPress={() => onOpenNeighbor(articleDetail.prev!.slug)}
                >
                  <ChevronLeft size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
                  <Text style={styles.neighborTitle} numberOfLines={2}>
                    {articleDetail.prev.title}
                  </Text>
                </Tappable>
              ) : (
                <View style={styles.neighborBtn} />
              )}
              {articleDetail.next && onOpenNeighbor ? (
                <Tappable
                  accessibilityRole="button"
                  accessibilityLabel={articleDetail.next.title}
                  style={[styles.neighborBtn, styles.neighborBtnRight]}
                  onPress={() => onOpenNeighbor(articleDetail.next!.slug)}
                >
                  <Text style={[styles.neighborTitle, styles.neighborTitleRight]} numberOfLines={2}>
                    {articleDetail.next.title}
                  </Text>
                  <ChevronRight size={ICON_SIZES.xl} color={tk.brand.DEFAULT} />
                </Tappable>
              ) : (
                <View style={styles.neighborBtn} />
              )}
            </View>
          ) : null}
        </ScrollView>
      </PageShell>
    )
  }

  return (
    <PageShell
      style={styles.container}
      title={t('help.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <View style={styles.heroWrap}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI HELP"
          title={t('help.title')}
          subtitle={subtitle ?? t('help.heroSubtitle')}
          metric={{ value: String(visibleItems.length), label: t('help.heroCountLabel') }}
          icon={<LifeBuoy size={ICON_SIZES['2xl']} color={tk.brandAccent.deep} />}
          testID="help-hero"
        />
      </View>

      {error && items.length > 0 ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {onSearchChange ? (
        <View style={styles.searchWrap}>
          <Input
            plain
            style={[styles.searchInput, searchFocused && styles.searchInputFocused]}
            value={searchValue ?? ''}
            onChangeText={onSearchChange}
            placeholder={searchPlaceholder ?? t('help.searchPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
            testID="help-search"
          />
        </View>
      ) : null}

      <FlatList<HelpListItem>
        data={visibleItems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listBody}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={<Text style={styles.sectionTitle}>{t('webViewPortal.docs.faq')}</Text>}
        ListFooterComponent={
          <>
            {onSubmitFeedback ? (
              <View style={styles.feedbackCard}>
                <Text style={styles.sectionTitle}>{t('feedback.title')}</Text>
                <Text style={styles.fieldLabel}>{t('certApply.name')}</Text>
                <Input
                  plain
                  style={styles.fieldInput}
                  value={feedbackName ?? ''}
                  onChangeText={onFeedbackNameChange}
                  placeholder={t('feedback.namePlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.fieldLabel}>{t('feedback.contact')}</Text>
                <Input
                  plain
                  style={styles.fieldInput}
                  value={feedbackContact ?? ''}
                  onChangeText={onFeedbackContactChange}
                  placeholder={t('feedback.contactPlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.fieldLabel}>{t('courseQAAsk.question')}</Text>
                <Input
                  plain
                  style={[styles.fieldInput, styles.fieldInputMulti]}
                  value={feedbackContent ?? ''}
                  onChangeText={onFeedbackContentChange}
                  placeholder={t('feedback.contentPlaceholder')}
                  placeholderTextColor={tk.text.secondary}
                  multiline
                />
                <Text style={styles.feedbackTip}>{t('feedback.tip')}</Text>
                <Button
                  variant="default"
                  style={[
                    styles.feedbackBtn,
                    feedbackStatus === 'submitting' && styles.feedbackBtnOff,
                  ]}
                  onPress={onSubmitFeedback}
                  disabled={feedbackStatus === 'submitting'}
                >
                  <Text style={styles.feedbackBtnText}>
                    {feedbackStatus === 'submitting'
                      ? t('feedback.submitting')
                      : t('feedback.submit')}
                  </Text>
                </Button>
                {feedbackError ? <Text style={styles.errorText}>{feedbackError}</Text> : null}
                {feedbackStatus === 'success' ? (
                  <Text style={styles.feedbackOk}>{t('feedback.success')}</Text>
                ) : null}
              </View>
            ) : null}
            {footerText && onPressFooter ? (
              <Button
                variant="outline"
                size="sm"
                accessibilityLabel={footerText}
                style={styles.footerBtn}
                onPress={onPressFooter}
              >
                <Text style={styles.footerBtnText}>{footerText}</Text>
              </Button>
            ) : null}
          </>
        }
        ListEmptyComponent={
          firstLoadFailed ? (
            <ErrorState
              message={error ?? ''}
              onRetry={onRetry}
              retryLabel={t('common.retry')}
              colorScheme={colorScheme}
              testID="help-error"
            />
          ) : loading ? (
            <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
          ) : (
            <EmptyState title={t('help.empty')} colorScheme={colorScheme} testID="help-empty" />
          )
        }
        renderItem={({ item }) => (
          <View style={styles.card} testID={`help-card-${item.id}`}>
            <Tappable
              accessibilityRole="button"
              style={styles.question}
              onPress={() => {
                if (onOpenArticle && item.slug) {
                  onOpenArticle(item.slug)
                  return
                }
                onToggle(item.id)
              }}
            >
              <Text style={styles.questionText} numberOfLines={2}>
                {item.question}
              </Text>
              <Text style={styles.toggle}>
                {onOpenArticle && item.slug ? '›' : expandedId === item.id ? '−' : '+'}
              </Text>
            </Tappable>
            {showSummary && item.summary ? (
              <Text style={styles.itemSummary} numberOfLines={2}>
                {item.summary}
              </Text>
            ) : null}
            {metaOf ? <Text style={styles.itemMeta}>{metaOf(item) ?? ''}</Text> : null}
            {!onOpenArticle && expandedId === item.id ? (
              <Text style={styles.answerText}>{item.answer}</Text>
            ) : null}
          </View>
        )}
      />
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    heroWrap: { marginBottom: rnSpacing.sm },
    title: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    errorBar: { paddingVertical: rnSpacing.sm },
    errorText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    searchWrap: {
      paddingTop: rnSpacing.sm,
    },
    searchInput: {
      minHeight: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    // 聚焦态只换颜色(§4 唯一例外位),不改宽度 —— 固定高度下加粗会顶起文字
    searchInputFocused: { borderColor: tk.stroke.selected },
    listBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    separator: { height: rnSpacingFor.cardGap },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
    },
    question: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    questionText: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    subtitle: {
      paddingBottom: rnSpacing['2xs'],
      fontSize: rnType.caption.size,
      color: tk.text.medium,
    },
    itemSummary: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.bodySm.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    itemMeta: {
      marginTop: rnSpacing['2xs'],
      fontSize: rnType.badge.size,
      color: tk.text.secondary,
    },
    footerBtn: {
      alignSelf: 'center',
      marginTop: rnSpacing.md,
      paddingHorizontal: rnSpacing['sm-loose'],
    },
    footerBtnText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: buttonForeground(tk, 'outline'),
    },
    toggle: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      color: tk.success.deepText,
      marginLeft: rnSpacing.sm,
    },
    answerText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    articleBody: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    articleTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      lineHeight: rnType.heading.lineHeight,
    },
    articleMetaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: rnSpacing.md,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing['md-loose'],
    },
    articleMeta: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    articleContent: {
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.body.lineHeight,
    },
    neighborRow: {
      flexDirection: 'row',
      gap: rnSpacing.md,
      marginTop: rnSpacing['2xl'],
    },
    neighborBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.xs,
      padding: rnSpacing.md,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
    },
    neighborBtnRight: { justifyContent: 'flex-end' },
    neighborTitle: {
      flex: 1,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    neighborTitleRight: { textAlign: 'right' },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      paddingBottom: rnSpacing.xs,
    },
    feedbackCard: {
      ...cardSurface(tk),
      marginTop: rnSpacing.lg,
      padding: rnSpacing.md,
    },
    fieldLabel: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    fieldInput: {
      marginTop: rnSpacing.xs,
      minHeight: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    fieldInputMulti: { height: 88, paddingTop: rnSpacing.sm, textAlignVertical: 'top' },
    feedbackTip: {
      marginTop: rnSpacing.md,
      fontSize: rnType.label.size,
      color: tk.text.medium,
      lineHeight: rnType.label.lineHeight,
    },
    feedbackBtn: {
      marginTop: rnSpacing.md,
    },
    feedbackBtnOff: { opacity: 0.5 },
    feedbackBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    feedbackOk: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.success.deepText,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
