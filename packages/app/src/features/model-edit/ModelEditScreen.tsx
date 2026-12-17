// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type {
  ModelEditAudience,
  ModelEditBaseInfo,
  ModelEditFieldValues,
  ModelEditOption,
  ModelEditPayCycle,
  ModelEditScreenProps,
  ModelEditSaleType,
} from '../../types'

import {
  STROKE_WIDTH,
  rnSpacingFor,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnControlHeight,
  rnRadiusFor,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { assertRequiredPort } from '../../host/ports'
import { MODEL_EDIT_READ_ONLY_FIELDS } from '@ihui/shared/constants'

import { cardSurface, Button, buttonForeground, Tappable } from '@ihui/ui-native'
/** 模型编辑共享屏 — props 注入式表单型跨端组件 */
export type {
  ModelEditAudience,
  ModelEditBaseInfo,
  ModelEditFieldValues,
  ModelEditOption,
  ModelEditPayCycle,
  ModelEditScreenProps,
  ModelEditSaleType,
}

/** 售卖方式选项(label 通过 i18n 注入) */
const SALE_TYPE_OPTIONS: { id: ModelEditSaleType; labelKey: string }[] = [
  { id: 'free', labelKey: 'modelEdit.saleFree' },
  { id: 'limited', labelKey: 'modelEdit.saleLimited' },
  { id: 'paid', labelKey: 'modelEdit.salePaid' },
]

/** 收费周期与面向群体选项由宿主显式注入(两端取值口径不同,共享屏不内建) */

export function ModelEditScreen({
  t,
  baseInfo,
  fields,
  categoryOptions,
  deptOptions,
  freeDurations,
  discountOptions,
  cycleOptions,
  audienceOptions,
  loading,
  showCancel,
  submitting,
  onChange,
  onToggleCategory,
  onSave,
  onCancel,
  colorScheme = 'light',
  onToast,
}: ModelEditScreenProps) {
  assertRequiredPort('onToast', onToast)

  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  // 置灰判定与数据层同一份清单:这些字段的改动不会进入 PUT /agents/:agentId 的 body。
  const isCategoryReadOnly = MODEL_EDIT_READ_ONLY_FIELDS.includes('categories')
  const isDeptReadOnly = MODEL_EDIT_READ_ONLY_FIELDS.includes('dept')
  const isCycleReadOnly = MODEL_EDIT_READ_ONLY_FIELDS.includes('cycle')
  const isFreeDurReadOnly = MODEL_EDIT_READ_ONLY_FIELDS.includes('freeDur')
  const isAudienceReadOnly = MODEL_EDIT_READ_ONLY_FIELDS.includes('audience')
  const isDiscountReadOnly = MODEL_EDIT_READ_ONLY_FIELDS.includes('discount')

  const cycleLabel =
    cycleOptions.find((option) => option.value === fields.cycle)?.label ?? fields.cycle

  return (
    <PageShell
      style={styles.container}
      header={
        <PageShell.Header>
          {showCancel ? (
            <Tappable
              accessibilityRole="button"
              onPress={onCancel}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.backText}>{t('common.cancel')}</Text>
            </Tappable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
          <Text>{t('modelEdit.headerTitle')}</Text>
          <View style={styles.headerSpacer} />
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('modelEdit.headerTitle')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="model-edit-hero"
      />
      <ScrollView
        contentContainerStyle={styles.body}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.baseCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{baseInfo.name.charAt(0)}</Text>
          </View>
          <View style={styles.baseMain}>
            <Text style={styles.baseName} numberOfLines={1}>
              {baseInfo.name}
            </Text>
            <Text style={styles.baseSub} numberOfLines={2}>
              {baseInfo.prologue}
            </Text>
          </View>
        </View>

        {loading ? (
          <View style={styles.loadingRow}>
            <Text style={styles.loadingText}>{t('common.loading')}</Text>
          </View>
        ) : null}

        <Text style={styles.label}>{t('modelEdit.labelCategory')}</Text>
        {isCategoryReadOnly ? (
          <Text style={styles.readOnlyHint}>{t('modelEdit.readOnlyHint')}</Text>
        ) : null}
        <View style={styles.chipRow}>
          {categoryOptions.map((c) => {
            const active = fields.categories.includes(c.id)
            return (
              <Tappable
                accessibilityRole="button"
                key={c.id}
                style={[
                  styles.chip,
                  active && styles.chipActive,
                  isCategoryReadOnly && styles.chipDisabled,
                ]}
                onPress={isCategoryReadOnly ? undefined : () => onToggleCategory(c.id)}
                disabled={isCategoryReadOnly}
                accessibilityState={{ disabled: isCategoryReadOnly }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
              </Tappable>
            )
          })}
        </View>

        <Text style={styles.label}>{t('modelEdit.labelDept')}</Text>
        {isDeptReadOnly ? (
          <Text style={styles.readOnlyHint}>{t('modelEdit.readOnlyHint')}</Text>
        ) : null}
        <View style={styles.chipRow}>
          {deptOptions.map((d) => {
            const active = fields.dept === d.id
            return (
              <Tappable
                accessibilityRole="button"
                key={d.id}
                style={[
                  styles.chip,
                  active && styles.chipActive,
                  isDeptReadOnly && styles.chipDisabled,
                ]}
                onPress={isDeptReadOnly ? undefined : () => onChange('dept', d.id)}
                disabled={isDeptReadOnly}
                accessibilityState={{ disabled: isDeptReadOnly }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{d.label}</Text>
              </Tappable>
            )
          })}
        </View>

        <Text style={styles.label}>{t('modelEdit.labelSaleType')}</Text>
        <View style={styles.chipRow}>
          {SALE_TYPE_OPTIONS.map((opt) => {
            const active = fields.saleType === opt.id
            return (
              <Tappable
                accessibilityRole="button"
                key={opt.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => onChange('saleType', opt.id)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {t(opt.labelKey)}
                </Text>
              </Tappable>
            )
          })}
        </View>

        {fields.saleType !== 'free' ? (
          <View style={styles.paidCard}>
            <Text style={styles.label}>{t('modelEdit.labelCycle')}</Text>
            {isCycleReadOnly ? (
              <Text style={styles.readOnlyHint}>{t('modelEdit.readOnlyHint')}</Text>
            ) : null}
            <View style={styles.chipRow}>
              {cycleOptions.map((c) => {
                const active = fields.cycle === c.value
                return (
                  <Tappable
                    accessibilityRole="button"
                    key={c.value}
                    style={[
                      styles.chip,
                      active && styles.chipActive,
                      isCycleReadOnly && styles.chipDisabled,
                    ]}
                    onPress={isCycleReadOnly ? undefined : () => onChange('cycle', c.value)}
                    disabled={isCycleReadOnly}
                    accessibilityState={{ disabled: isCycleReadOnly }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.label}
                    </Text>
                  </Tappable>
                )
              })}
            </View>
            <Text style={styles.label}>{t('modelEdit.labelPrice', { cycle: cycleLabel })}</Text>
            <View style={styles.priceRow}>
              <Text style={styles.priceUnit}>¥</Text>
              <TextField
                colorScheme={colorScheme}
                style={styles.priceInput}
                value={fields.price}
                onChangeText={(v) => onChange('price', v)}
                placeholder={t('modelEdit.pricePlaceholder')}
                placeholderTextColor={tk.text.secondary}
                keyboardType="numeric"
              />
            </View>
            {fields.saleType === 'limited' ? (
              <>
                <Text style={styles.label}>{t('modelEdit.labelFreeDur')}</Text>
                {isFreeDurReadOnly ? (
                  <Text style={styles.readOnlyHint}>{t('modelEdit.readOnlyHint')}</Text>
                ) : null}
                <View style={styles.chipRow}>
                  {freeDurations.map((d) => {
                    const active = fields.freeDur === d
                    return (
                      <Tappable
                        accessibilityRole="button"
                        key={d}
                        style={[
                          styles.chip,
                          active && styles.chipActive,
                          isFreeDurReadOnly && styles.chipDisabled,
                        ]}
                        onPress={isFreeDurReadOnly ? undefined : () => onChange('freeDur', d)}
                        disabled={isFreeDurReadOnly}
                        accessibilityState={{ disabled: isFreeDurReadOnly }}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{d}</Text>
                      </Tappable>
                    )
                  })}
                </View>
              </>
            ) : null}
            <Text style={styles.label}>{t('modelEdit.labelDiscount')}</Text>
            {isDiscountReadOnly ? (
              <Text style={styles.readOnlyHint}>{t('modelEdit.readOnlyHint')}</Text>
            ) : null}
            <View style={styles.chipRow}>
              {discountOptions.map((d) => {
                const active = fields.discount === d.id
                return (
                  <Tappable
                    accessibilityRole="button"
                    key={d.id}
                    style={[
                      styles.chip,
                      active && styles.chipActive,
                      isDiscountReadOnly && styles.chipDisabled,
                    ]}
                    onPress={
                      isDiscountReadOnly
                        ? undefined
                        : () => onChange('discount', active ? '' : d.id)
                    }
                    disabled={isDiscountReadOnly}
                    accessibilityState={{ disabled: isDiscountReadOnly }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {d.label}
                    </Text>
                  </Tappable>
                )
              })}
            </View>
          </View>
        ) : null}

        <Text style={styles.label}>{t('modelEdit.labelAudience')}</Text>
        {isAudienceReadOnly ? (
          <Text style={styles.readOnlyHint}>{t('modelEdit.readOnlyHint')}</Text>
        ) : null}
        <View style={styles.chipRow}>
          {audienceOptions.map((a) => {
            const active = fields.audience === a.value
            return (
              <Tappable
                accessibilityRole="button"
                key={a.value}
                style={[
                  styles.chip,
                  active && styles.chipActive,
                  isAudienceReadOnly && styles.chipDisabled,
                ]}
                onPress={isAudienceReadOnly ? undefined : () => onChange('audience', a.value)}
                disabled={isAudienceReadOnly}
                accessibilityState={{ disabled: isAudienceReadOnly }}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{a.label}</Text>
              </Tappable>
            )
          })}
        </View>

        <Button
          variant="default"
          style={[styles.btn, submitting && styles.btnDisabled]}
          onPress={onSave}
          disabled={submitting}
        >
          <Text style={styles.btnText}>
            {submitting ? t('modelEdit.submitting') : t('modelEdit.submit')}
          </Text>
        </Button>
      </ScrollView>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    backText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      color: tk.text.secondary,
    },
    headerSpacer: { width: 40 },
    body: { paddingTop: rnSpacingFor.pagePadTop, paddingBottom: rnSpacingFor.pageBottom },
    baseCard: { flexDirection: 'row', marginBottom: rnSpacing.sm },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: rnRadius['2xl'],
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: rnSpacing.md,
    },
    avatarText: {
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    baseMain: { flex: 1 },
    baseName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    baseSub: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    loadingRow: { alignItems: 'center', paddingVertical: rnSpacing.md },
    loadingText: {
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    label: {
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.medium,
      marginTop: rnSpacing.lg,
      marginBottom: rnSpacing.sm,
    },
    readOnlyHint: {
      marginTop: -rnSpacing.xs,
      marginBottom: rnSpacing.sm,
      fontSize: rnType.caption.size,
      lineHeight: rnType.caption.lineHeight,
      color: tk.text.medium,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['sm-loose'] },
    chip: {
      paddingHorizontal: rnSpacing['md-loose'],
      height: rnControlHeight.regular,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      backgroundColor: tk.surface.inputBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipActive: { borderColor: tk.stroke.selected, backgroundColor: tk.surface.muted },
    chipDisabled: { opacity: 0.55 },
    chipText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    chipTextActive: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.semibold },
    paidCard: {
      ...cardSurface(tk),
      marginTop: rnSpacing.md,
      padding: rnSpacing.md,
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      borderRadius: rnRadiusFor.panel,
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.surface.inputBg,
    },
    priceUnit: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.brand.DEFAULT,
      marginRight: rnSpacing.sm,
    },
    priceInput: {
      flex: 1,
      paddingVertical: rnSpacing['md-loose'],
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    btn: {
      marginTop: rnSpacing['3xl'],
    },
    btnDisabled: { opacity: 0.6 },
    btnText: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: buttonForeground(tk, 'primary'),
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
