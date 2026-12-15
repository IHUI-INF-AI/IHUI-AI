// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 交易员共享屏（App 原生）—— 对齐 web `app/(main)/traders/page.tsx`：
 * 申请表单（佣金比例 / 专长 / 简介）+ 已通过审核的交易员列表 + 单条详情。
 *
 * 纯 UI：数据与提交都走注入回调，端壳负责 `GET /api/trader`、`GET /api/trader/:id`、
 * `POST /api/trader/apply`。详情用本屏内 Modal 承载，不新开路由（避免多一张 rn-only 屏）。
 */
import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { FONT_WEIGHTS, rnSpacing, rnType } from '@ihui/design-tokens'
import {
  AppModal,
  Button,
  badgeBox,
  badgeTextStyle,
  cardSurfaceRaised,
  Tappable,
} from '@ihui/ui-native'

import type { TFunction } from '../../types'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { EmptyState } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { TextField } from '../../components/TextField'

export interface TraderItem {
  id: string
  commissionRate: number
  specialties: string[]
  intro?: string | null
  /** 端壳已按本地化格式化的日期文案 */
  createdAt: string
}

export interface TraderApplyForm {
  commissionRate: string
  specialties: string
  intro: string
}

export interface TraderScreenProps {
  t: TFunction
  colorScheme?: 'light' | 'dark'
  onBack: () => void
  traders: TraderItem[]
  loading: boolean
  loadError: string
  onRetry: () => void
  form: TraderApplyForm
  onFormChange: (patch: Partial<TraderApplyForm>) => void
  onSubmit: () => void
  submitting: boolean
  formError: string
  submitError: string
  submitSuccess: boolean
  detail: TraderItem | null
  detailLoading: boolean
  detailError: string
  onOpenDetail: (id: string) => void
  onCloseDetail: () => void
}

export function TraderScreen({
  t,
  colorScheme = 'light',
  onBack,
  traders,
  loading,
  loadError,
  onRetry,
  form,
  onFormChange,
  onSubmit,
  submitting,
  formError,
  submitError,
  submitSuccess,
  detail,
  detailLoading,
  detailError,
  onOpenDetail,
  onCloseDetail,
}: TraderScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  return (
    <PageShell
      title={t('trader.title')}
      subtitle={t('trader.subtitle')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <Text style={styles.cardTitle}>{t('trader.apply')}</Text>

          <Text style={styles.label}>{t('trader.commissionRate')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={form.commissionRate}
            onChangeText={(v) => onFormChange({ commissionRate: v })}
            keyboardType="number-pad"
            placeholder="0 - 100"
            placeholderTextColor={tk.text.tertiary}
          />

          <Text style={styles.label}>{t('trader.specialties')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={styles.input}
            value={form.specialties}
            onChangeText={(v) => onFormChange({ specialties: v })}
            placeholder={t('trader.specialtiesHint')}
            placeholderTextColor={tk.text.tertiary}
          />

          <Text style={styles.label}>{t('trader.intro')}</Text>
          <TextField
            colorScheme={colorScheme}
            style={[styles.input, styles.textarea]}
            value={form.intro}
            onChangeText={(v) => onFormChange({ intro: v })}
            placeholder={t('trader.intro')}
            placeholderTextColor={tk.text.tertiary}
            multiline
            maxLength={500}
          />

          {submitSuccess ? <Text style={styles.success}>{t('trader.applySuccess')}</Text> : null}
          {formError ? <Text style={styles.warn}>{formError}</Text> : null}
          {submitError ? <Text style={styles.error}>{submitError}</Text> : null}

          <Button
            style={styles.submit}
            onPress={onSubmit}
            disabled={submitting}
            loading={submitting}
          >
            {submitting ? t('trader.submitting') : t('trader.submit')}
          </Button>
        </View>

        <Text style={styles.sectionTitle}>{t('trader.listTitle')}</Text>

        {loading ? (
          <Text style={styles.hint}>{t('common.loading')}</Text>
        ) : loadError ? (
          <Tappable onPress={onRetry} accessibilityRole="button">
            <Text style={styles.error}>{loadError}</Text>
          </Tappable>
        ) : traders.length === 0 ? (
          <EmptyState
            title={t('trader.noTraders')}
            desc={t('trader.empty')}
            colorScheme={colorScheme}
            dense
          />
        ) : (
          traders.map((item) => (
            <Tappable
              key={item.id}
              onPress={() => onOpenDetail(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`${t('trader.viewDetail')} ${item.createdAt}`}
            >
              <View style={styles.card}>
                <View style={styles.rowBetween}>
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {t('trader.commission')}: {item.commissionRate}%
                    </Text>
                  </View>
                  <Text style={styles.hint}>{item.createdAt}</Text>
                </View>
                {item.specialties.length > 0 ? (
                  <View style={styles.chipRow}>
                    {item.specialties.map((s, i) => (
                      <View key={`${i}-${s}`} style={styles.chip}>
                        <Text style={styles.chipText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {item.intro ? (
                  <Text style={styles.intro} numberOfLines={2}>
                    {item.intro}
                  </Text>
                ) : null}
                <Text style={styles.more}>{t('trader.viewDetail')} ›</Text>
              </View>
            </Tappable>
          ))
        )}
      </ScrollView>

      <AppModal
        visible={detail !== null || detailLoading || detailError !== ''}
        onRequestClose={onCloseDetail}
        variant="fade"
      >
        <View style={styles.modalRoot}>
          <Tappable
            style={styles.backdrop}
            feedback={false}
            onPress={onCloseDetail}
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
          />
          <View style={styles.sheet}>
            <Text style={styles.cardTitle}>{t('trader.detailTitle')}</Text>
            {detailLoading ? <Text style={styles.hint}>{t('common.loading')}</Text> : null}
            {detailError ? <Text style={styles.error}>{detailError}</Text> : null}
            {detail ? (
              <>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {t('trader.commission')}: {detail.commissionRate}%
                  </Text>
                </View>
                <Text style={styles.hint}>
                  {t('trader.joinedAt')}: {detail.createdAt}
                </Text>
                <Text style={styles.label}>{t('trader.specialties')}</Text>
                {detail.specialties.length > 0 ? (
                  <View style={styles.chipRow}>
                    {detail.specialties.map((s, i) => (
                      <View key={`${i}-${s}`} style={styles.chip}>
                        <Text style={styles.chipText}>{s}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.hint}>{t('trader.empty')}</Text>
                )}
                {detail.intro ? (
                  <>
                    <Text style={styles.label}>{t('trader.intro')}</Text>
                    <Text style={styles.intro}>{detail.intro}</Text>
                  </>
                ) : null}
              </>
            ) : null}
            <Button style={styles.submit} onPress={onCloseDetail}>
              {t('common.close')}
            </Button>
          </View>
        </View>
      </AppModal>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    content: {
      paddingTop: rnSpacing.sm,
      paddingBottom: rnSpacing['3xl'],
      gap: rnSpacing.md,
    },
    card: {
      ...cardSurfaceRaised(tk, 'subtle'),
      padding: rnSpacing.md,
      gap: rnSpacing.sm,
    },
    cardTitle: {
      fontSize: rnType.title.size,
      lineHeight: rnType.title.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    sectionTitle: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    label: {
      marginTop: rnSpacing.xs,
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      backgroundColor: tk.surface.inputBg,
      color: tk.text.primary,
      fontSize: rnType.body.size,
    },
    textarea: {
      minHeight: 96,
      paddingTop: rnSpacing.sm,
      textAlignVertical: 'top',
    },
    submit: { marginTop: rnSpacing.sm },
    hint: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.text.secondary,
    },
    intro: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    error: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.danger.deepText,
    },
    warn: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.warning.amberText,
    },
    success: {
      fontSize: rnType.bodySm.size,
      lineHeight: rnType.bodySm.lineHeight,
      color: tk.success.deepText,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: rnSpacing.sm,
    },
    badge: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    badgeText: {
      ...badgeTextStyle,
      color: tk.text.primary,
    },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: rnSpacing.xs },
    chip: {
      ...badgeBox,
      backgroundColor: tk.surface.muted,
    },
    chipText: {
      ...badgeTextStyle,
      color: tk.text.secondary,
    },
    more: {
      alignSelf: 'flex-end',
      fontSize: rnType.label.size,
      lineHeight: rnType.label.lineHeight,
      color: tk.brandAccent.deep,
    },
    modalRoot: {
      flex: 1,
      justifyContent: 'center',
      padding: rnSpacing.lg,
    },
    backdrop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: tk.overlay.modal,
    },
    sheet: {
      ...cardSurfaceRaised(tk, 'default'),
      padding: rnSpacing.lg,
      gap: rnSpacing.sm,
      maxHeight: '80%',
    },
  })
}
