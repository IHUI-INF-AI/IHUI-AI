// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ReferrerInfo, ReferrerScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { ScreenSkeleton } from '../../components/ScreenStates'
import { TextField } from '../../components/TextField'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'

export type { ReferrerInfo, ReferrerScreenProps }

/**
 * 推荐人共享屏 — props 注入式跨端组件
 *
 * 平台无关:渲染 header + 当前推荐人卡片 + 绑定表单(若未绑定)。
 * 平台特定(导航 / API 调用)由 wrapper 通过 props 注入。
 */
export function ReferrerScreen({
  t,
  info,
  code,
  loading,
  submitting,
  error,
  success,
  onCodeChange,
  onSubmit,
  onBack,
  colorScheme = 'light',
  ownCodeLabel,
  onRetry,
  retryLabel,
}: ReferrerScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="card" count={3} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <GlassScreen
      header={
        <GlassHeader>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('referrer.title')}</Text>
        </GlassHeader>
      }
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.body}>
          {!info && error ? (
            <View style={styles.card}>
              <Text style={styles.muted}>{error}</Text>
              {onRetry && retryLabel ? (
                <TouchableOpacity
                  accessibilityRole="button"
                  style={styles.retryBtn}
                  onPress={onRetry}
                >
                  <Text style={styles.retryText}>{retryLabel}</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.label}>{t('referrer.current')}</Text>
                {info?.referrerCode ? (
                  <Text style={styles.value}>{info.referrerName || info.referrerCode}</Text>
                ) : (
                  <Text style={styles.muted}>{t('referrer.noReferrer')}</Text>
                )}
                <Text style={styles.desc}>{t('referrer.desc')}</Text>
                {info?.ownCode && ownCodeLabel ? (
                  <Text style={styles.ownCode}>
                    {ownCodeLabel}: {info.ownCode}
                  </Text>
                ) : null}
              </View>
              {info?.referrerCode ? null : (
                <View style={styles.card}>
                  <Text style={styles.label}>{t('referrer.codeLabel')}</Text>
                  <TextField
                    colorScheme={colorScheme}
                    style={styles.input}
                    value={code}
                    onChangeText={onCodeChange}
                    placeholder={t('referrer.codePlaceholder')}
                    placeholderTextColor={tk.text.secondary}
                    autoCapitalize="none"
                  />
                  {error ? <Text style={styles.errorText}>{error}</Text> : null}
                  {success ? <Text style={styles.successText}>{success}</Text> : null}
                  <TouchableOpacity
                    accessibilityRole="button"
                    style={[styles.submitBtn, submitting && styles.submitDisabled]}
                    onPress={onSubmit}
                    disabled={submitting}
                  >
                    <Text style={styles.submitText}>
                      {submitting ? t('referrer.submitting') : t('referrer.bindBtn')}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>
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
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.md,
      gap: rnSpacing.md,
    },
    title: {
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    body: { padding: rnSpacing['md-loose'] },
    card: {
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
      borderRadius: rnRadius.lg,
      borderWidth: 1,
      borderColor: 'transparent',
      backgroundColor: tk.surface.bg,
    },
    label: { fontSize: rnType.body.size, color: tk.text.secondary },
    value: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.subtitle.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.success.deepText,
    },
    desc: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
    ownCode: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.caption.size,
      color: tk.text.secondary,
    },
    muted: { fontSize: rnType.body.size, color: tk.text.secondary, marginTop: rnSpacing.sm },
    retryBtn: {
      marginTop: rnSpacing.md,
      height: rnControlHeight.compact,
      justifyContent: 'center',
      alignItems: 'center',
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.stroke.default,
    },
    retryText: { fontSize: rnType.body.size, color: tk.text.primary },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.surface.muted,
      borderWidth: 1,
      borderColor: tk.border.light,
      fontSize: rnType.title.size,
      color: tk.text.primary,
    },
    errorText: { fontSize: rnType.body.size, color: tk.danger.deepText, marginTop: rnSpacing.sm },
    successText: {
      fontSize: rnType.body.size,
      color: tk.success.deepText,
      marginTop: rnSpacing.sm,
    },
    submitBtn: {
      marginTop: rnSpacing.md,
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    },
    submitDisabled: { backgroundColor: tk.text.secondary },
    submitText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
