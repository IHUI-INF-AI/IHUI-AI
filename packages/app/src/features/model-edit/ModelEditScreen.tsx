// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native'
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

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'
import { assertRequiredPort } from '../../host/ports'
import { MODEL_EDIT_READ_ONLY_FIELDS } from '@ihui/shared/constants'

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
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          {showCancel ? (
            <TouchableOpacity
              accessibilityRole="button"
              onPress={onCancel}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.backText}>{t('common.cancel')}</Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.headerSpacer} />
          )}
          <Text style={styles.headerTitle}>{t('modelEdit.headerTitle')}</Text>
          <View style={styles.headerSpacer} />
        </GlassHeader>
      }
    >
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
              <TouchableOpacity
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
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{c.label}</Text>
              </TouchableOpacity>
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
              <TouchableOpacity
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
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{d.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <Text style={styles.label}>{t('modelEdit.labelSaleType')}</Text>
        <View style={styles.chipRow}>
          {SALE_TYPE_OPTIONS.map((opt) => {
            const active = fields.saleType === opt.id
            return (
              <TouchableOpacity
                accessibilityRole="button"
                key={opt.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => onChange('saleType', opt.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {t(opt.labelKey)}
                </Text>
              </TouchableOpacity>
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
                  <TouchableOpacity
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
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {c.label}
                    </Text>
                  </TouchableOpacity>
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
                      <TouchableOpacity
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
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.chipText, active && styles.chipTextActive]}>{d}</Text>
                      </TouchableOpacity>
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
                  <TouchableOpacity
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
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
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
              <TouchableOpacity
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
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{a.label}</Text>
              </TouchableOpacity>
            )
          })}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.btn, submitting && styles.btnDisabled]}
          onPress={onSave}
          disabled={submitting}
          activeOpacity={0.8}
        >
          <Text style={styles.btnText}>
            {submitting ? t('modelEdit.submitting') : t('modelEdit.submit')}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </GlassScreen>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
    },
    backText: { fontSize: rnType.title.size, color: tk.text.secondary },
    headerTitle: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    headerSpacer: { width: 40 },
    body: { padding: rnSpacing['sm-loose'], paddingBottom: rnSpacing['3xl'] },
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
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    baseMain: { flex: 1 },
    baseName: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    baseSub: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.secondary },
    loadingRow: { alignItems: 'center', paddingVertical: rnSpacing.md },
    loadingText: { fontSize: rnType.caption.size, color: tk.text.medium },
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
      color: tk.text.medium,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing['sm-loose'] },
    chip: {
      paddingHorizontal: rnSpacing['md-loose'],
      height: rnControlHeight.regular,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.bg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipActive: { borderColor: tk.brandAccent.deep, backgroundColor: tk.surface.muted },
    chipDisabled: { opacity: 0.55 },
    chipText: { fontSize: rnType.body.size, color: tk.text.medium },
    chipTextActive: { color: tk.text.primary, fontWeight: FONT_WEIGHTS.semibold },
    paidCard: {
      marginTop: rnSpacing.md,
      padding: rnSpacing.md,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.muted,
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: tk.border.light,
      borderRadius: rnRadius.xl,
      paddingHorizontal: rnSpacing.md,
      backgroundColor: tk.surface.bg,
    },
    priceUnit: {
      fontSize: rnType.subtitle.size,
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
      marginTop: 28,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnDisabled: { opacity: 0.6 },
    btnText: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.surface.light,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
