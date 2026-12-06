// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { RealNameAuthStatus, RealNameAuthItem, RealNameAuthScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { TextField } from '../../components/TextField'
import { ScreenSkeleton } from '../../components/ScreenStates'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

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
  colorScheme = 'light',
}: RealNameAuthScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('realNameAuth.title')}</Text>
        </GlassHeader>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  const currentStatus: RealNameAuthStatus = status?.status ?? 'unverified'
  const showForm = currentStatus !== 'verified' && currentStatus !== 'pending'

  return (
    <GlassScreen
      style={styles.container}
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('realNameAuth.title')}</Text>
        </GlassHeader>
      }
    >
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
          {status?.reason ? <Text style={styles.errorText}>{status.reason}</Text> : null}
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
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
            <TouchableOpacity
              accessibilityRole="button"
              style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
              onPress={onSubmit}
              disabled={submitting}
            >
              <Text style={styles.submitBtnText}>
                {submitting ? t('realNameAuth.submitting') : t('realNameAuth.submit')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </GlassScreen>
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
    body: { padding: rnSpacing['md-loose'] },
    card: {
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
      borderRadius: rnRadius.lg,
      backgroundColor: tk.surface.light,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    statusLabel: { fontSize: rnType.body.size, color: tk.text.secondary },
    statusValue: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.danger.deepText,
    },
    statusVerified: { color: tk.success.deepText },
    hint: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
    label: { fontSize: rnType.body.size, color: tk.text.secondary, marginTop: rnSpacing.sm },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      minHeight: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText, marginTop: rnSpacing.sm },
    submitBtn: {
      marginTop: rnSpacing.md,
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      alignItems: 'center',
      backgroundColor: tk.brand.cta,
    },
    submitBtnDisabled: { backgroundColor: tk.text.secondary },
    submitBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
