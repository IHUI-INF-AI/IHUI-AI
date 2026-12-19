// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { RealNameAuthStatus, RealNameAuthItem, RealNameAuthScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
  rnControlHeight,
} from '@ihui/design-tokens'
import { TextField } from '../../components/TextField'
import { ErrorState, ScreenSkeleton } from '../../components/ScreenStates'
import { FieldError } from '../../components/FieldError'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { cardSurface, Button, buttonForeground } from '@ihui/ui-native'
/** 实名认证共享屏 — props 注入式跨端组件 */
export type { RealNameAuthStatus, RealNameAuthItem, RealNameAuthScreenProps }

const REAL_NAME_STATUS_KEYS: Record<RealNameAuthStatus, string> = {
  unverified: 'realNameAuth.status_unverified',
  pending: 'realNameAuth.status_pending',
  verified: 'realNameAuth.status_verified',
  rejected: 'realNameAuth.status_rejected',
}

export function RealNameAuthScreen({
  t,
  status,
  name,
  idNumber,
  loading,
  submitting,
  error,
  onNameChange,
  onIdNumberChange,
  onSubmit,
  onBack,
  onRetry,
  colorScheme = 'light',
}: RealNameAuthScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const hero = (
    <BrandHero
      colorScheme={colorScheme}
      eyebrow="IHUI AI"
      title={t('realNameAuth.title')}
      style={{ marginBottom: rnSpacing.sm }}
      testID="real-name-auth-hero"
    />
  )

  if (loading) {
    return (
      <PageShell
        style={styles.container}
        title={t('realNameAuth.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {hero}
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </PageShell>
    )
  }

  if (!status && error) {
    return (
      <PageShell
        style={styles.container}
        title={t('realNameAuth.title')}
        onBack={onBack}
        backLabel={t('common.back')}
        colorScheme={colorScheme}
      >
        {hero}
        <View style={styles.body}>
          <ErrorState
            message={error}
            onRetry={onRetry}
            retryLabel={t('common.retry')}
            colorScheme={colorScheme}
            dense
          />
        </View>
      </PageShell>
    )
  }

  const currentStatus: RealNameAuthStatus = status?.status ?? 'unverified'
  const showForm = currentStatus !== 'verified' && currentStatus !== 'pending'

  return (
    <PageShell
      style={styles.container}
      title={t('realNameAuth.title')}
      onBack={onBack}
      backLabel={t('common.back')}
      colorScheme={colorScheme}
    >
      {hero}
      <View style={styles.body}>
        <View style={styles.card}>
          <Text style={styles.statusLabel}>{t('realNameAuth.status')}</Text>
          <Text style={[styles.statusValue, currentStatus === 'verified' && styles.statusVerified]}>
            {t(REAL_NAME_STATUS_KEYS[currentStatus])}
          </Text>
          {currentStatus === 'verified' ? (
            <Text style={styles.hint}>{t('realNameAuth.verifiedDesc')}</Text>
          ) : (
            <Text style={styles.hint}>{t('realNameAuth.unverifiedDesc')}</Text>
          )}
          {status?.reason ? <Text style={styles.reasonText}>{status.reason}</Text> : null}
        </View>
        {showForm ? (
          <View style={styles.card}>
            <Text style={styles.label}>{t('realNameAuth.name')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={name}
              onChangeText={onNameChange}
              placeholder={t('realNameAuth.namePlaceholder')}
              placeholderTextColor={tk.text.secondary}
            />
            <Text style={styles.label}>{t('user.realname.form.idCard')}</Text>
            <TextField
              colorScheme={colorScheme}
              style={styles.input}
              value={idNumber}
              onChangeText={onIdNumberChange}
              placeholder={t('user.realname.form.idCardPlaceholder')}
              placeholderTextColor={tk.text.secondary}
            />
            <View style={styles.fieldGap}>
              <FieldError message={error} colorScheme={colorScheme} />
            </View>
            <Button
              variant="default"
              style={styles.submitBtn}
              onPress={onSubmit}
              disabled={submitting}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? t('realNameAuth.submitting') : t('realNameAuth.submit')}
              </Text>
            </Button>
          </View>
        ) : null}
      </View>
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    body: {
      paddingTop: rnSpacingFor.pagePadTop,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    card: {
      ...cardSurface(tk),
      padding: rnSpacingFor.cardPad,
      marginBottom: rnSpacingFor.cardGap,
    },
    statusLabel: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    statusValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    statusVerified: { color: tk.success.deepText },
    hint: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
    label: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
    },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.line.container,
      backgroundColor: tk.surface.inputBg,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    reasonText: {
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
      marginTop: rnSpacing.sm,
    },
    fieldGap: {
      marginTop: rnSpacing.sm,
    },
    submitBtn: {
      marginTop: rnSpacing.md,
    },
    submitBtnText: {
      color: buttonForeground(tk, 'primary'),
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
