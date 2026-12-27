// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 交易员共享屏（App 原生）—— 对齐 web `app/(main)/traders/page.tsx`：
 * 申请表单（佣金比例 / 专长 / 简介）+ 已通过审核的交易员列表 + 单条详情。
 *
 * 纯 UI：数据与提交都走注入回调，端壳负责 `GET /api/trader`、`GET /api/trader/:id`、
 * `POST /api/trader/apply`。详情用本屏内 Modal 承载，不新开路由（避免多一张 rn-only 屏）。
 */
import { useMemo } from 'react'
import { ScrollView, Text, View } from 'react-native'
import { ICON_SIZES } from '@ihui/design-tokens'
import { ChevronRight } from 'lucide-react-native'
import {
  AppModal,
  Button,
  DIALOG_HEIGHT_RATIOS,
  Tappable,
  useDialogMaxHeightStyle,
} from '@ihui/ui-native'

import { getTokens } from '../../theme/tokens'
import { EmptyState, ErrorState } from '../../components/ScreenStates'
import { PageShell } from '../../components/PageShell'
import { TextField } from '../../components/TextField'
import { createStyles } from './TraderScreen.styles'
import type { TraderScreenProps } from './TraderScreen.types'
import { ErrorToast } from '../../components/ErrorToast'
import { FieldError } from '../../components/FieldError'

export type { TraderApplyForm, TraderItem } from './TraderScreen.types'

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
  const sheetMaxStyle = useDialogMaxHeightStyle(DIALOG_HEIGHT_RATIOS.tall)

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
          {submitError ? <FieldError colorScheme={colorScheme} message={submitError} /> : null}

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
          <ErrorState message={loadError} onRetry={onRetry} colorScheme={colorScheme} dense />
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
                <View style={styles.moreRow}>
                  <Text style={styles.more}>{t('trader.viewDetail')}</Text>
                  <ChevronRight size={ICON_SIZES.xs} color={tk.brandAccent.deep} />
                </View>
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
          <View style={[styles.sheet, sheetMaxStyle]}>
            <Text style={styles.cardTitle}>{t('trader.detailTitle')}</Text>
            {detailLoading ? <Text style={styles.hint}>{t('common.loading')}</Text> : null}
            {detailError ? <ErrorToast message={detailError} /> : null}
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
                  <EmptyState
                    bare
                    title={t('trader.empty')}
                    colorScheme={colorScheme}
                    barePadding="sm"
                  />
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
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
