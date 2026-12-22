// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  type ImageStyle,
  type TextStyle,
  type ViewStyle,
} from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { CategoryMenu } from '../../components/category/CategoryMenu'
import type { CategoryItem } from '../../components/category/types'
import type { TFunction } from '../../types'

import {
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'

import { AppImage, Button } from '@ihui/ui-native'
export interface SetNeedScreenProps {
  t: TFunction
  form: {
    title: string
    description: string
    lowestPrice: string
    peakPrice: string
    contact: string
    cycle: string
    cycleUnit: string
    types: string
    categories: string
    closingTime: string
    imgs: string
  }
  submitting: boolean
  onFieldChange: (field: string, value: string) => void
  onSubmit: () => void
  onBack: () => void
  colorScheme?: 'light' | 'dark'
}

const TITLE_MAX = 50

/** 选项值即选中后写入字段的值,展示文案按当前语言映射,不改写提交给后端的原值。 */
const OPTION_LABEL_KEYS: Record<string, string> = {
  日: 'setNeed.options.day',
  周: 'setNeed.options.week',
  月: 'setNeed.options.month',
  年: 'setNeed.options.year',
  开发: 'setNeed.options.dev',
  设计: 'setNeed.options.design',
  运营: 'setNeed.options.operation',
  内容: 'setNeed.options.content',
  电商: 'setNeed.options.ecommerce',
  教育: 'setNeed.options.education',
  营销: 'setNeed.options.marketing',
  工具: 'setNeed.options.tools',
}

/**
 * 四个表单选择器的字段配置:key 即 onFieldChange 的 field,
 * title / placeholder / 选项集合与顺序均沿用迁移前的 pickerTitle / pickerOptions / 占位取词。
 */
const PICKERS = {
  cycle: {
    titleKey: 'setNeed.pickers.cycleTitle',
    placeholderKey: 'setNeed.pickers.cyclePlaceholder',
    values: ['1', '2', '3', '5', '7', '10'],
  },
  cycleUnit: {
    titleKey: 'setNeed.pickers.cycleUnitTitle',
    placeholderKey: 'setNeed.pickers.cycleUnitPlaceholder',
    values: ['日', '周', '月', '年'],
  },
  types: {
    titleKey: 'setNeed.pickers.typesTitle',
    placeholderKey: 'setNeed.pickers.typesPlaceholder',
    values: ['开发', '设计', '运营', '内容'],
  },
  categories: {
    titleKey: 'setNeed.pickers.categoriesTitle',
    placeholderKey: 'setNeed.pickers.categoriesPlaceholder',
    values: ['电商', '教育', '营销', '工具'],
  },
} as const

function toLocalizedItems(values: readonly string[], t: TFunction): readonly CategoryItem[] {
  return values.map((value) => ({
    id: value,
    label: OPTION_LABEL_KEYS[value] ? t(OPTION_LABEL_KEYS[value]) : value,
  }))
}

export function SetNeedScreen({
  t,
  form,
  submitting,
  onFieldChange,
  onSubmit,
  onBack,
  colorScheme = 'light',
}: SetNeedScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const imageUrls = form.imgs
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)

  return (
    <PageShell
      style={styles.container}
      title={t('setNeed.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            {t('setNeed.titleLabel')}<Text style={styles.required}>*</Text>
          </Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={form.title}
            onChangeText={(v) => onFieldChange('title', v)}
            placeholder={t('setNeed.titlePlaceholder')}
            placeholderTextColor={tk.text.secondary}
            maxLength={TITLE_MAX}
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            {t('setNeed.descLabel')}<Text style={styles.required}>*</Text>
          </Text>
          <TextField
            colorScheme={colorScheme}
            style={[styles.input, styles.textarea]}
            value={form.description}
            onChangeText={(v) => onFieldChange('description', v)}
            placeholder={t('setNeed.descPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            {t('setNeed.priceLabel')}<Text style={styles.required}>*</Text>
          </Text>
          <View style={styles.priceRow}>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.priceInput]}
              value={form.lowestPrice}
              onChangeText={(v) => onFieldChange('lowestPrice', v)}
              placeholder={t('setNeed.priceLowPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="numeric"
            />
            <Text style={styles.priceDash}>~</Text>
            <TextField
              colorScheme={colorScheme}
              style={[styles.input, styles.priceInput]}
              value={form.peakPrice}
              onChangeText={(v) => onFieldChange('peakPrice', v)}
              placeholder={t('setNeed.priceHighPlaceholder')}
              placeholderTextColor={tk.text.secondary}
              keyboardType="numeric"
            />
          </View>
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            {t('setNeed.contactLabel')}<Text style={styles.required}>*</Text>
          </Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={form.contact}
            onChangeText={(v) => onFieldChange('contact', v)}
            placeholder={t('setNeed.contactPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('setNeed.imgsLabel')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={form.imgs}
            onChangeText={(v) => onFieldChange('imgs', v)}
            placeholder={t('setNeed.imgsPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
          />
          {imageUrls.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.imageRow}
            >
              {imageUrls.slice(0, 5).map((url, index) => (
                <AppImage
                  key={`${url}-${index}`}
                  source={{ uri: url }}
                  style={styles.imagePreview}
                />
              ))}
            </ScrollView>
          ) : null}
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>
            {t('setNeed.closingTimeLabel')}<Text style={styles.required}>*</Text>
          </Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={form.closingTime}
            onChangeText={(v) => onFieldChange('closingTime', v)}
            placeholder={t('setNeed.closingTimePlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
          />
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('setNeed.cycleLabel')}</Text>
          <View style={styles.priceRow}>
            <CategoryMenu
              style={styles.priceInput}
              items={toLocalizedItems(PICKERS.cycle.values, t)}
              selectedId={form.cycle || null}
              onSelect={(id) => onFieldChange('cycle', id)}
              colorScheme={colorScheme}
              placeholder={t(PICKERS.cycle.placeholderKey)}
              panelTitle={t(PICKERS.cycle.titleKey)}
            />
            <CategoryMenu
              style={styles.priceInput}
              items={toLocalizedItems(PICKERS.cycleUnit.values, t)}
              selectedId={form.cycleUnit || null}
              onSelect={(id) => onFieldChange('cycleUnit', id)}
              colorScheme={colorScheme}
              placeholder={t(PICKERS.cycleUnit.placeholderKey)}
              panelTitle={t(PICKERS.cycleUnit.titleKey)}
            />
          </View>
        </View>
        <View style={styles.fieldGroup}>
          <Text style={styles.label}>{t('setNeed.typeCategoryLabel')}</Text>
          <CategoryMenu
            items={toLocalizedItems(PICKERS.types.values, t)}
            selectedId={form.types || null}
            onSelect={(id) => onFieldChange('types', id)}
            colorScheme={colorScheme}
            placeholder={t(PICKERS.types.placeholderKey)}
            panelTitle={t(PICKERS.types.titleKey)}
          />
          <CategoryMenu
            items={toLocalizedItems(PICKERS.categories.values, t)}
            selectedId={form.categories || null}
            onSelect={(id) => onFieldChange('categories', id)}
            colorScheme={colorScheme}
            placeholder={t(PICKERS.categories.placeholderKey)}
            panelTitle={t(PICKERS.categories.titleKey)}
          />
        </View>
        <Button style={{ marginTop: rnSpacing.lg }} onPress={onSubmit} disabled={submitting}>
          {submitting ? t('setNeed.submitting') : t('setNeed.submit')}
        </Button>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg } as ViewStyle,
    scrollContent: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
      gap: rnSpacing.sm,
    } as ViewStyle,
    fieldGroup: { gap: rnSpacing.sm } as ViewStyle,
    label: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    } as TextStyle,
    required: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.danger.deepText,
    } as TextStyle,
    input: {
      backgroundColor: tk.surface.inputBg,
      borderRadius: rnRadius.md,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      fontSize: rnType.title.size,
      color: tk.text.primary,
    } as TextStyle,
    textarea: { minHeight: 96, paddingTop: rnSpacing.md } as TextStyle,
    priceRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm } as ViewStyle,
    priceInput: { flex: 1 } as TextStyle,
    priceDash: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.medium,
    } as TextStyle,
    imageRow: { gap: rnSpacing.sm, paddingVertical: rnSpacing.xs } as ViewStyle,
    imagePreview: { width: 72, height: 72, borderRadius: rnRadiusFor.card } as ImageStyle,
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
