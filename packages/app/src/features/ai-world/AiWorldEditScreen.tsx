// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import type { TextStyle, ViewStyle } from 'react-native'
import { Globe2, Save } from 'lucide-react-native'
import {
  STROKE_WIDTH,
  ICON_SIZES,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import type { AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { getTokens } from '../../theme/tokens'
import type { TFunction } from '../../types'
import { BackChevron } from '../../components/BackChevron'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'
import { CategoryMenu } from '../../components/category/CategoryMenu'

import { cardSurface, Button, buttonForeground, Loading } from '@ihui/ui-native'
/** 编辑表单受控值(与 web ai-world/edit/[id] 表单字段对齐;config 后端 zod 不存在,不提供) */
export interface AiWorldEditFormState {
  name: string
  description: string
  categoryId: string
  coverImage: string
}

/** 分类选项(GET /api/ai-world/categories 行) */
export interface AiWorldEditCategoryOption {
  id: string
  name: string
}

export interface AiWorldEditScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  /** 条目首次加载中(水合前) */
  loading: boolean
  /** 条目加载/保存错误(非空显示整屏错误+重试) */
  error: string
  onRetry: () => void
  form: AiWorldEditFormState
  onChange: (patch: Partial<AiWorldEditFormState>) => void
  /** 表单内联校验错误(名称必填等) */
  formError: string
  categories: AiWorldEditCategoryOption[]
  categoriesLoading: boolean
  categoriesError: string
  onRetryCategories: () => void
  saving: boolean
  onSubmit: () => void
}

/**
 * AiWorldEditScreen AI 世界条目编辑(共享层)
 *
 * 2026-10-26 Wave2 补屏立,承载 web `/ai-world/edit/[id]`(apps/web/app/(main)/ai-world/edit/[id]/PageClient.tsx):
 * 表单结构沿用本域 AiWorldCreateScreen 的字段布局(名称/描述/分类 chips/封面),
 * 提交改走 PUT /api/ai-world/:id。web 表单的 config 字段后端 zod 不存在(静默 strip),
 * 与 RN 创建屏同口径不提供。取数、水合、导航由 wrapper 注入。
 */
export function AiWorldEditScreen({
  t,
  colorScheme = 'light',
  onBack,
  loading,
  error,
  onRetry,
  form,
  onChange,
  formError,
  categories,
  categoriesLoading,
  categoriesError,
  onRetryCategories,
  saving,
  onSubmit,
}: AiWorldEditScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createAiWorldEditStyles(tk), [tk])

  const header = (
    <PageShell.Header>
      <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
      <Text>{t('aiWorldEditPage.title')}</Text>
    </PageShell.Header>
  )

  if (loading) {
    return (
      <PageShell style={styles.container} header={header}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('aiWorldEditPage.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="ai-world-hero"
        />
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (error && !form.name) {
    return (
      <PageShell style={styles.container} header={header}>
        <BrandHero
          colorScheme={colorScheme}
          eyebrow="IHUI AI"
          title={t('aiWorldEditPage.title')}
          style={{ marginBottom: rnSpacing.sm }}
          testID="ai-world-hero"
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
    <PageShell style={styles.container} header={header}>
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('aiWorldEditPage.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="ai-world-hero"
      />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <Text style={styles.subtitle}>{t('aiWorldEditPage.subtitle')}</Text>

        <View style={styles.card}>
          <View style={styles.cardHead}>
            <Globe2 size={ICON_SIZES.lg} color={tk.brandAccent.deep} />
            <Text style={styles.cardTitle}>{t('aiWorldEditPage.formTitle')}</Text>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldEditPage.nameLabel')}</Text>
            <TextField
              colorScheme={colorScheme}
              value={form.name}
              onChangeText={(v) => onChange({ name: v })}
              placeholder={t('aiWorldEditPage.namePlaceholder')}
              maxLength={200}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldEditPage.descLabel')}</Text>
            <TextField
              colorScheme={colorScheme}
              value={form.description}
              onChangeText={(v) => onChange({ description: v })}
              placeholder={t('aiWorldEditPage.descPlaceholder')}
              multiline
              textAlignVertical="top"
              style={[styles.input, styles.textarea]}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldEditPage.categoryLabel')}</Text>
            {categoriesLoading ? (
              <Loading
                size={ICON_SIZES.xl}
                style={styles.categoriesLoading}
                color={tk.text.secondary}
              />
            ) : categoriesError ? (
              <View style={styles.inlineError}>
                <Text style={styles.errorText}>{categoriesError}</Text>
                <Button variant="ghost" size="sm" onPress={onRetryCategories}>
                  <Text style={styles.retryText}>{t('common.retry')}</Text>
                </Button>
              </View>
            ) : (
              <>
                {/* 分类选择统一走 CategoryMenu(换行平铺);''=无分类 */}
                <CategoryMenu
                  items={[
                    { id: '', label: t('aiWorldEditPage.noCategory') },
                    ...categories.map((category) => ({ id: category.id, label: category.name })),
                  ]}
                  selectedId={form.categoryId}
                  onSelect={(id) => onChange({ categoryId: id })}
                  colorScheme={colorScheme}

                  testID="ai-world-edit-category-bar"
                />
                {categories.length === 0 ? (
                  <EmptyState
                    bare
                    title={t('aiWorldEditPage.categoryEmpty')}
                    colorScheme={colorScheme}
                    barePadding="sm"
                  />
                ) : null}
              </>
            )}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>{t('aiWorldEditPage.coverLabel')}</Text>
            <TextField
              colorScheme={colorScheme}
              value={form.coverImage}
              onChangeText={(v) => onChange({ coverImage: v })}
              placeholder={t('aiWorldEditPage.coverPlaceholder')}
              autoCapitalize="none"
              maxLength={500}
              style={styles.input}
            />
          </View>

          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

          <Button
            variant="default"
            style={[styles.primaryBtn, saving && styles.disabled]}
            onPress={onSubmit}
            disabled={saving}
          >
            {saving ? (
              <Loading size={ICON_SIZES.xl} color={tk.brand.ctaForeground} />
            ) : (
              <Save size={ICON_SIZES.md} color={tk.brand.ctaForeground} />
            )}
            <Text style={styles.primaryBtnText}>
              {saving ? t('aiWorldEditPage.submitting') : t('aiWorldEditPage.save')}
            </Text>
          </Button>
        </View>
      </ScrollView>
    </PageShell>
  )
}

function createAiWorldEditStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    headerTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
    },
    scroll: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing['sm-loose'],
    },
    subtitle: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.medium,
    },
    muted: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    card: {
      ...cardSurface(tk),
      gap: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
    },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['xs-loose'] },
    cardTitle: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    field: { gap: rnSpacing['xs-loose'] },
    label: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      minHeight: rnControlHeight.medium,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.strong,
      color: tk.text.primary,
      fontSize: rnType.body.size,
      backgroundColor: tk.surface.inputBg,
    },
    textarea: { minHeight: 120, lineHeight: 21 },
    categoriesLoading: { alignSelf: 'flex-start', paddingVertical: rnSpacing.xs },
    inlineError: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing['sm-loose'] },
    errorText: {
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.danger.deepText,
    },
    retryText: {
      fontSize: rnType.label.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    primaryBtn: {
      gap: rnSpacing['xs-loose'],
    },
    primaryBtnText: {
      fontSize: rnType.strong.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
    disabled: { opacity: 0.5 },
  } satisfies Record<string, ViewStyle | TextStyle>)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
