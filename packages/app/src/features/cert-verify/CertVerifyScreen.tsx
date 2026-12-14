// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ScrollView, Text, View, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { CertVerifyScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnRadiusFor } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassPage } from '../../components/GlassPage'

import { TextField } from '../../components/TextField'

import { Tappable } from '@ihui/ui-native'
/** 证书验证共享屏 — props 注入式跨端组件 */
export type { CertVerifyScreenProps }

export function CertVerifyScreen({
  t,
  initialCertNo,
  result,
  loading,
  error,
  onVerify,
  onBack,
  colorScheme = 'light',
}: CertVerifyScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])
  const [certNo, setCertNo] = useState(initialCertNo)

  const canSubmit = certNo.trim().length > 0 && !loading

  return (
    <GlassPage
      header={
        <GlassPage.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('certVerify.title')}</Text>
        </GlassPage.Header>
      }
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>{t('certVerify.certNo')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={certNo}
          onChangeText={setCertNo}
          placeholder={t('certVerify.placeholder')}
          placeholderTextColor={tk.text.secondary}
          returnKeyType="search"
          onSubmitEditing={() => canSubmit && onVerify(certNo.trim())}
        />
        <Tappable
          accessibilityRole="button"
          style={[styles.verifyBtn, !canSubmit && styles.btnDisabled]}
          onPress={() => canSubmit && onVerify(certNo.trim())}
          disabled={!canSubmit}
        >
          <Text style={styles.verifyText}>
            {loading ? t('common.loading') : t('certVerify.verify')}
          </Text>
        </Tappable>
        {loading ? <Text style={styles.muted}>{t('common.loading')}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {result ? (
          <View style={[styles.resultCard, result.valid ? styles.validCard : styles.invalidCard]}>
            <Text
              style={[styles.resultTitle, result.valid ? styles.validText : styles.invalidText]}
            >
              {result.valid ? t('certVerify.valid') : t('certVerify.invalid')}
            </Text>
            {result.valid ? (
              <>
                <Text style={styles.resultName}>{result.title}</Text>
                {result.certNo ? (
                  <Text style={styles.resultLine}>
                    {t('certVerify.certNo')}: {result.certNo}
                  </Text>
                ) : null}
                {result.holder ? (
                  <Text style={styles.resultLine}>
                    {t('certVerify.holder')}: {result.holder}
                  </Text>
                ) : null}
                {result.issuer ? (
                  <Text style={styles.resultLine}>
                    {t('certVerify.issuer')}: {result.issuer}
                  </Text>
                ) : null}
                {result.issuedAt ? (
                  <Text style={styles.resultLine}>
                    {t('certVerify.issuedAt')}: {result.issuedAt}
                  </Text>
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </GlassPage>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingBottom: rnSpacing['3xl'],
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    label: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.text.secondary },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.muted,
    },
    verifyBtn: {
      marginTop: rnSpacing.lg,
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
      alignItems: 'center',
    },
    btnDisabled: { backgroundColor: tk.text.secondary },
    verifyText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    muted: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    error: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.danger.deepText },
    resultCard: {
      marginTop: rnSpacing.lg,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    validCard: { borderColor: tk.success.DEFAULT, backgroundColor: tk.success.light },
    invalidCard: { borderColor: tk.danger.DEFAULT, backgroundColor: tk.danger.light },
    resultTitle: { fontSize: rnType.subtitle.size, fontWeight: FONT_WEIGHTS.semibold },
    validText: { color: tk.success.deepText },
    invalidText: { color: tk.danger.deepText },
    resultName: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    resultLine: { marginTop: rnSpacing.sm, fontSize: rnType.body.size, color: tk.text.medium },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
