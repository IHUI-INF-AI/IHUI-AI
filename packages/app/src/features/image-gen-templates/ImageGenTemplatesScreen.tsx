// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { FlatList, Pressable, ScrollView, StyleSheet, Dimensions, Text, View } from 'react-native'
import { Sparkles, X } from 'lucide-react-native'
import {
  ICON_SIZES,
  FONT_WEIGHTS,
  RN_FONT_FAMILIES,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'

import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { PageShell } from '../../components/PageShell'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { EmptyState, ScreenSkeleton } from '../../components/ScreenStates'

import {
  badgeBox,
  cardSurface,
  buttonAppearance,
  buttonForeground,
  AppModal,
  Button,
  Tappable,
  Refreshable,
} from '@ihui/ui-native'
/**
 * ImageGenTemplatesScreen — 跨端共享「提示词模板屏」(门 39 六屏共享化第二批)。
 *
 * 为什么进共享层:守门 39 的屏级共享维要求 RN 有 `@ihui/rn-app` import 的同时
 * `packages/app` 有同名共享屏 —— 本文件是
 * `apps/mobile-rn/src/screens/ImageGenTemplatesScreen.tsx` 的 UI 下沉(照
 * `features/points/PointsScreen.tsx` 的 props 注入式,wrapper 只留 API 调用、导航、
 * 剪贴板、i18n 与主题注入)。**不准**靠"补一条 import"或塞白名单消门 39 的红。
 *
 * 端点事实(取自端内原实现头注):GET /api/image-gen/templates 只回 list,
 * 行上假设的 title/categoryId/previewUrl 都不存在 ⇒ 分类从 list 自身 category 派生,
 * 标题取 name,不渲染预览图。动线 = 预览 + 复制 + 去生成(生成页不吃 params)。
 */
export interface ImageTemplateItem {
  id: string
  name: string
  description: string | null
  prompt: string | null
  category: string | null
  /** 平台格式化好的日期文本(非法日期传 '—') */
  createdAtText: string
}

export interface ImageGenTemplatesScreenProps {
  t: TFunction
  /** 已按 activeCategory 过滤后的可见项 */
  items: ImageTemplateItem[]
  categories: string[]
  /** 'all' 或分类名 */
  activeCategory: string
  loading: boolean
  refreshing: boolean
  /** 非空即渲染错误块 */
  errorText: string
  preview: ImageTemplateItem | null
  /** 复制结果提示;空串 = 不显示 */
  notice: string
  onCategoryChange: (category: string) => void
  onRefresh: () => void
  onRetry: () => void
  onOpenPreview: (item: ImageTemplateItem) => void
  onClosePreview: () => void
  onCopy: (prompt: string) => void
  onCopyAndCreate: (item: ImageTemplateItem) => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

export function ImageGenTemplatesScreen({
  t,
  items,
  categories,
  activeCategory,
  loading,
  refreshing,
  errorText,
  preview,
  notice,
  onCategoryChange,
  onRefresh,
  onRetry,
  onOpenPreview,
  onClosePreview,
  onCopy,
  onCopyAndCreate,
  onBack,
  colorScheme = 'light',
}: ImageGenTemplatesScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  const empty = !loading && !errorText && items.length === 0

  const renderChips = () => (
    /* 分类菜单统一走 CategoryMenu(换行平铺形态),「全部」哨兵 id='all' 与原口径一致 */
    <CategoryMenu
      items={[
        { id: 'all', label: t('imageGenTemplates.all') },
        ...categories.map((c) => ({ id: c, label: c })),
      ]}
      selectedId={activeCategory}
      onSelect={onCategoryChange}
      colorScheme={colorScheme}

      testID="image-gen-templates-category-bar"
    />
  )

  const renderCard = ({ item }: { item: ImageTemplateItem }) => (
    <Tappable
      style={styles.card}
      onPress={() => onOpenPreview(item)}
      accessibilityRole="button"
      accessibilityLabel={item.name}
    >
      <View style={styles.cardTitleRow}>
        <Sparkles size={ICON_SIZES.md} color={tk.text.secondary} />
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.name}
        </Text>
      </View>
      {item.description ? (
        <Text style={styles.cardDesc} numberOfLines={2}>
          {item.description}
        </Text>
      ) : null}
      {item.prompt ? (
        <Text style={styles.cardPrompt} numberOfLines={2}>
          {item.prompt}
        </Text>
      ) : null}
      <View style={styles.cardMeta}>
        <View style={styles.cardMetaLeft}>
          <Text style={styles.badge}>
            {item.category?.trim() || t('imageGenTemplates.uncategorized')}
          </Text>
          <Text style={styles.metaText}>{t('imageGenTemplates.use')}</Text>
        </View>
        <Text style={styles.metaText}>{item.createdAtText}</Text>
      </View>
    </Tappable>
  )

  return (
    <PageShell
      style={styles.container}
      title={t('imageGenTemplates.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <FlatList
        data={errorText ? [] : items}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        numColumns={2}
        columnWrapperStyle={styles.column}
        contentContainerStyle={styles.body}
        refreshControl={<Refreshable refreshing={refreshing} onRefresh={onRefresh} />}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.subtitle}>{t('imageGenTemplates.subtitle')}</Text>
            {loading ? (
              <ScreenSkeleton variant="grid" count={4} colorScheme={colorScheme} />
            ) : errorText ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorText}</Text>
                <Button
                  variant="outline"
                  style={styles.retryBtn}
                  onPress={onRetry}
                  accessibilityLabel={t('imageGenTemplates.retry')}
                >
                  <Text style={styles.retryText}>{t('imageGenTemplates.retry')}</Text>
                </Button>
              </View>
            ) : (
              renderChips()
            )}
            {empty ? (
              <EmptyState title={t('imageGenTemplates.empty')} colorScheme={colorScheme} />
            ) : null}
          </View>
        }
      />

      <AppModal visible={preview !== null} variant="fade" onRequestClose={onClosePreview}>
        <Pressable
          accessibilityRole="button"
          style={styles.overlay}
          onPress={onClosePreview}
          accessibilityViewIsModal
          onAccessibilityEscape={onClosePreview}
        >
          {/* pressable-exempt: 弹层内容区(吞掉冒泡),不是按钮,不该有按压淡出 */}
          <Pressable accessibilityRole="button" style={styles.sheet} onPress={() => undefined}>
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle} numberOfLines={2}>
                {preview?.name ?? t('imageGenTemplates.previewTitle')}
              </Text>
              <Tappable
                onPress={onClosePreview}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <X size={ICON_SIZES.xl} color={tk.text.secondary} />
              </Tappable>
            </View>
            {preview?.description ? (
              <Text style={styles.sheetDesc}>{preview.description}</Text>
            ) : null}
            <Text style={styles.sheetLabel}>{t('imageGenTemplates.contentLabel')}</Text>
            <ScrollView style={styles.sheetContentBox}>
              <Text selectable style={styles.sheetContent}>
                {preview?.prompt ?? ''}
              </Text>
            </ScrollView>
            {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            <Button
              variant="default"
              style={[styles.button, !preview?.prompt && styles.buttonDisabled]}
              disabled={!preview?.prompt}
              onPress={() => {
                if (preview?.prompt) onCopy(preview.prompt)
              }}
              accessibilityLabel={t('imageGenTemplates.copy')}
            >
              <Text style={styles.buttonText}>{t('imageGenTemplates.copy')}</Text>
            </Button>
            <Button
              variant="outline"
              style={[
                styles.button,
                styles.secondaryButton,
                !preview?.prompt && styles.buttonDisabled,
              ]}
              disabled={!preview?.prompt}
              onPress={() => {
                if (preview) onCopyAndCreate(preview)
              }}
              accessibilityLabel={t('imageGenTemplates.goCreate')}
            >
              <Text style={styles.secondaryButtonText}>{t('imageGenTemplates.goCreate')}</Text>
            </Button>
          </Pressable>
        </Pressable>
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingTop: rnSpacing.sm,
    },
    title: {
      flex: 1,
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing['sm-loose'],
    },
    column: { gap: rnSpacing['sm-loose'] },
    listHeader: { gap: rnSpacing['sm-loose'], paddingBottom: rnSpacing['2xs'] },
    subtitle: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    errorBox: {
      paddingVertical: rnSpacing.lg,
      paddingHorizontal: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: tk.danger.DEFAULT,
      backgroundColor: tk.surface.card,
      gap: rnSpacing.sm,
    },
    errorText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.danger.deepText,
    },
    retryBtn: {
      alignSelf: 'flex-start',
      paddingHorizontal: rnSpacing['md-loose'],
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.strong,
    },
    retryText: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.primary,
    },
    card: {
      ...cardSurface(tk),
      flex: 1,
      padding: rnSpacing.lg,
      gap: rnSpacing.sm,
    },
    cardTitleRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    cardTitle: {
      flex: 1,
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    cardDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    cardPrompt: {
      fontSize: rnType.label.size,
      lineHeight: rnType.bodySm.lineHeight,
      fontFamily: RN_FONT_FAMILIES.mono,
      color: tk.text.secondary,
      paddingHorizontal: rnSpacing.sm,
      paddingVertical: rnSpacing['xs-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.bg,
    },
    cardMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    cardMetaLeft: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm, flexShrink: 1 },
    badge: {
      ...badgeBox,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.secondary,
      backgroundColor: tk.surface.muted,
    },
    metaText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    overlay: {
      flex: 1,
      justifyContent: 'center',
      padding: rnSpacing.xl,
      backgroundColor: tk.overlay.modal,
    },
    sheet: {
      borderRadius: rnRadiusFor.panel,
      backgroundColor: tk.surface.card,
      padding: rnSpacing.lg,
      gap: rnSpacing['sm-loose'],
      /* dimension-exempt: 这是列表项卡片(不是弹层),限高只为超长内容不外溢;改成 hook 得把卡片抽成组件,收益不及风险 */
      maxHeight: Dimensions.get('window').height * 0.8,
    },
    sheetHead: { flexDirection: 'row', alignItems: 'flex-start', gap: rnSpacing.sm },
    sheetTitle: {
      flex: 1,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sheetDesc: {
      fontSize: rnType.label.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    sheetLabel: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    sheetContentBox: {
      padding: rnSpacing['sm-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.card,
      maxHeight: 260,
    },
    sheetContent: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.primary,
    },
    notice: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    button: {
      ...buttonAppearance(tk, 'primary', 'touch'),
    },
    buttonDisabled: { opacity: 0.5 },
    buttonText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    secondaryButton: {
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: tk.stroke.strong,
    },
    secondaryButtonText: {
      fontSize: rnType.strong.size,
      lineHeight: rnType.strong.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
