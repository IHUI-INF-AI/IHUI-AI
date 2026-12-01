// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import {
  FONT_WEIGHTS,
  rnRadius,
  rnRadiusFor,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'

import { useMemo, useState } from 'react'
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  RefreshControl,
  StyleSheet,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { HelpListItem, HelpScreenProps } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { EmptyState, ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { filterHelpItems } from './filter-help-items'
import { assertRequiredPort } from '../../host/ports'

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
}: HelpScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [searchFocused, setSearchFocused] = useState(false)

  // 过滤住在共享屏:两端(以及以后从手写页转过来的端)拿到同一套判定,不在壳里各写一份。
  const visibleItems = useMemo(() => filterHelpItems(items, searchValue), [items, searchValue])
  // 首屏失败(无任何数据)走整屏 ErrorState;已有数据时仍保留列表 + 内联错误条,不清空用户已看到的内容
  const firstLoadFailed = Boolean(error) && items.length === 0 && !loading

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <Text style={styles.title}>{t('help.title')}</Text>
      </View>

      {error && items.length > 0 ? (
        <View style={styles.errorBar}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {onSearchChange ? (
        <View style={styles.searchWrap}>
          <TextInput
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
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={<Text style={styles.sectionTitle}>{t('webViewPortal.docs.faq')}</Text>}
        ListFooterComponent={
          onSubmitFeedback ? (
            <View style={styles.feedbackCard}>
              <Text style={styles.sectionTitle}>{t('feedback.title')}</Text>
              <Text style={styles.fieldLabel}>{t('certApply.name')}</Text>
              <TextInput
                style={styles.fieldInput}
                value={feedbackName ?? ''}
                onChangeText={onFeedbackNameChange}
                placeholder={t('feedback.namePlaceholder')}
                placeholderTextColor={tk.text.secondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.fieldLabel}>{t('feedback.contact')}</Text>
              <TextInput
                style={styles.fieldInput}
                value={feedbackContact ?? ''}
                onChangeText={onFeedbackContactChange}
                placeholder={t('feedback.contactPlaceholder')}
                placeholderTextColor={tk.text.secondary}
                autoCapitalize="none"
                autoCorrect={false}
              />
              <Text style={styles.fieldLabel}>{t('courseQAAsk.question')}</Text>
              <TextInput
                style={[styles.fieldInput, styles.fieldInputMulti]}
                value={feedbackContent ?? ''}
                onChangeText={onFeedbackContentChange}
                placeholder={t('feedback.contentPlaceholder')}
                placeholderTextColor={tk.text.secondary}
                multiline
              />
              <Text style={styles.feedbackTip}>{t('feedback.tip')}</Text>
              <TouchableOpacity
                accessibilityRole="button"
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
              </TouchableOpacity>
              {feedbackError ? <Text style={styles.errorText}>{feedbackError}</Text> : null}
              {feedbackStatus === 'success' ? (
                <Text style={styles.feedbackOk}>{t('feedback.success')}</Text>
              ) : null}
            </View>
          ) : null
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
          <View style={styles.card}>
            <TouchableOpacity
              accessibilityRole="button"
              style={styles.question}
              onPress={() => onToggle(item.id)}
            >
              <Text style={styles.questionText} numberOfLines={2}>
                {item.question}
              </Text>
              <Text style={styles.toggle}>{expandedId === item.id ? '−' : '+'}</Text>
            </TouchableOpacity>
            {expandedId === item.id ? <Text style={styles.answerText}>{item.answer}</Text> : null}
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
    },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    errorBar: { paddingHorizontal: rnSpacing['sm-loose'], paddingVertical: rnSpacing.sm },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText },
    searchWrap: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingTop: rnSpacing.sm,
    },
    searchInput: {
      minHeight: rnControlHeight.regular,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.light,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    // 聚焦态只换颜色(§4 唯一例外位),不改宽度 —— 固定高度下加粗会顶起文字
    searchInputFocused: { borderColor: tk.brand.DEFAULT },
    listBody: { padding: rnSpacing['md-loose'] },
    separator: { height: 12 },
    card: {
      padding: rnSpacing['md-loose'],
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    question: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    questionText: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    toggle: { fontSize: rnType.heading.size, color: tk.success.deepText, marginLeft: rnSpacing.sm },
    answerText: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      color: tk.text.medium,
      lineHeight: rnType.bodySm.lineHeight,
    },
    sectionTitle: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      paddingBottom: rnSpacing.xs,
    },
    feedbackCard: {
      marginTop: rnSpacing.lg,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.light,
    },
    fieldLabel: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.medium,
      color: tk.text.primary,
    },
    fieldInput: {
      marginTop: rnSpacing.xs,
      minHeight: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.control,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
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
      height: rnControlHeight.touch,
      borderRadius: rnRadiusFor.control,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: tk.brand.cta,
    },
    feedbackBtnOff: { opacity: 0.5 },
    feedbackBtnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.ctaForeground,
    },
    feedbackOk: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.success.deepText },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
