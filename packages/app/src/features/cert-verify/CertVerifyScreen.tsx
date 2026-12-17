// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo, useState } from 'react'
import { ScrollView, Text, View, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import { ScreenSkeleton } from '../../components/ScreenStates'
import type { CertVerifyScreenProps } from '../../types'

import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnType,
  rnRadiusFor,
  rnSpacingFor,
} from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { PageShell } from '../../components/PageShell'
import { BrandHero } from '../../components/BrandHero'

import { TextField } from '../../components/TextField'

import { Button } from '@ihui/ui-native'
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
    <PageShell
      header={
        <PageShell.Header inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('certVerify.title')}</Text>
        </PageShell.Header>
      }
    >
      <BrandHero
        colorScheme={colorScheme}
        eyebrow="IHUI AI"
        title={t('certVerify.title')}
        style={{ marginBottom: rnSpacing.sm }}
        testID="cert-verify-hero"
      />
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
        <Button
          style={{ marginTop: rnSpacing.lg }}
          onPress={() => canSubmit && onVerify(certNo.trim())}
          disabled={!canSubmit}
        >
          {loading ? t('common.loading') : t('certVerify.verify')}
        </Button>
        {loading ? <ScreenSkeleton variant="list" count={2} colorScheme={colorScheme} /> : null}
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
    </PageShell>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: tk.surface.bg,
      paddingBottom: rnSpacingFor.pageBottom,
    },
    title: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.heading.size,
      lineHeight: rnType.heading.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    label: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
    },
    input: {
      marginTop: rnSpacing.sm,
      paddingHorizontal: rnSpacing.md,
      paddingVertical: rnSpacing['md-loose'],
      borderRadius: rnRadius.md,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
      fontSize: rnType.title.size,
      color: tk.text.primary,
      backgroundColor: tk.surface.inputBg,
    },
    muted: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.secondary,
      textAlign: 'center',
    },
    error: {
      marginTop: rnSpacing.md,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.danger.deepText,
    },
    resultCard: {
      marginTop: rnSpacing.lg,
      padding: rnSpacing.md,
      borderRadius: rnRadiusFor.card,
      borderWidth: STROKE_WIDTH.base,
      borderColor: tk.stroke.default,
    },
    validCard: { borderColor: tk.stroke.success, backgroundColor: tk.stroke.success },
    invalidCard: { borderColor: tk.stroke.danger, backgroundColor: tk.stroke.danger },
    resultTitle: {
      fontSize: rnType.subtitle.size,
      lineHeight: rnType.subtitle.lineHeight,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    validText: { color: tk.success.deepText },
    invalidText: { color: tk.danger.deepText },
    resultName: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
    },
    resultLine: {
      marginTop: rnSpacing.sm,
      fontSize: rnType.body.size,
      lineHeight: rnType.body.lineHeight,
      color: tk.text.medium,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
