// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigation } from '@react-navigation/native'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { fetchApi } from '@ihui/api-client'
import { BrandHero, getTokens, PageShell, TextField } from '@ihui/rn-app'
import {
  STROKE_WIDTH,
  FONT_WEIGHTS,
  rnRadius,
  rnSpacing,
  rnSpacingFor,
  rnType,
} from '@ihui/design-tokens'
import { Tappable } from '@ihui/ui-native'

import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'

export function ForgotPasswordScreen() {
  const navigation = useNavigation()
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const tk = useMemo(() => getTokens(resolvedTheme), [resolvedTheme])
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [countdown, setCountdown] = useState(0)
  const [sending, setSending] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (countdown <= 0) return
    const timer = setTimeout(() => setCountdown((n) => n - 1), 1000)
    return () => clearTimeout(timer)
  }, [countdown])

  const validPhone = /^1[3-9]\d{9}$/.test(phone.trim())

  const sendCode = useCallback(async () => {
    if (!validPhone || sending || countdown > 0) return
    setSending(true)
    setError('')
    setMessage('')
    try {
      const res = await fetchApi('/api/auth/send-code', {
        method: 'POST',
        body: JSON.stringify({ phone: phone.trim(), scene: 'reset' }),
      })
      if (!res.success) throw new Error(res.error || t('forgotPassword.sendFailed'))
      setCountdown(60)
      setMessage(t('forgotPassword.codeSent'))
    } catch (e) {
      setError(e instanceof Error ? e.message : t('forgotPassword.sendFailed'))
    } finally {
      setSending(false)
    }
  }, [countdown, phone, sending, t, validPhone])

  const submit = useCallback(async () => {
    if (!validPhone || code.trim().length !== 6 || newPassword.length < 8 || submitting) return
    setSubmitting(true)
    setError('')
    setMessage('')
    try {
      const res = await fetchApi('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({
          phone: phone.trim(),
          code: code.trim(),
          newPassword,
        }),
      })
      if (!res.success) throw new Error(res.error || t('forgotPassword.resetFailed'))
      setMessage(t('forgotPassword.resetSuccess'))
      setTimeout(() => navigation.goBack(), 600)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('forgotPassword.resetFailed'))
    } finally {
      setSubmitting(false)
    }
  }, [code, navigation, newPassword, phone, submitting, t, validPhone])

  return (
    <PageShell
      style={[styles.container, { backgroundColor: tk.surface.bg }]}
      title={t('auth.forgotPassword')}
      onBack={() => navigation.goBack()}
      backLabel={t('common.back')}
      colorScheme={resolvedTheme}
    >
      <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent}>
        <BrandHero
          colorScheme={resolvedTheme}
          eyebrow="IHUI AI"
          title={t('auth.forgotPassword')}
          style={{ marginBottom: rnSpacing.sm }}
        />
        <Text style={[styles.hint, { color: tk.text.secondary }]}>
          {t('forgotPassword.description')}
        </Text>
        <TextField
          value={phone}
          onChangeText={setPhone}
          placeholder={t('forgotPassword.phone')}
          keyboardType="phone-pad"
          autoCapitalize="none"
          colorScheme={resolvedTheme}
        />
        <View style={styles.codeRow}>
          <TextField
            value={code}
            onChangeText={setCode}
            placeholder={t('forgotPassword.code')}
            keyboardType="number-pad"
            maxLength={6}
            colorScheme={resolvedTheme}
            style={styles.codeInput}
          />
          <Tappable
            accessibilityRole="button"
            disabled={!validPhone || sending || countdown > 0}
            onPress={() => void sendCode()}
            style={[
              styles.codeButton,
              {
                borderWidth: STROKE_WIDTH.base,
                borderColor: tk.stroke.strong,
                opacity: !validPhone || sending || countdown > 0 ? 0.45 : 1,
              },
            ]}
          >
            <Text style={[styles.codeButtonText, { color: tk.text.primary }]}>
              {countdown > 0
                ? `${countdown}s`
                : sending
                  ? t('forgotPassword.sending')
                  : t('forgotPassword.sendCode')}
            </Text>
          </Tappable>
        </View>
        <TextField
          value={newPassword}
          onChangeText={setNewPassword}
          placeholder={t('forgotPassword.newPassword')}
          secureTextEntry
          autoCapitalize="none"
          colorScheme={resolvedTheme}
        />
        {error ? <Text style={[styles.message, { color: tk.danger.DEFAULT }]}>{error}</Text> : null}
        {message ? (
          <Text style={[styles.message, { color: tk.text.secondary }]}>{message}</Text>
        ) : null}
        <Tappable
          accessibilityRole="button"
          disabled={!validPhone || code.trim().length !== 6 || newPassword.length < 8 || submitting}
          onPress={() => void submit()}
          style={[
            styles.primary,
            {
              backgroundColor: tk.brand.cta,
              opacity:
                !validPhone || code.trim().length !== 6 || newPassword.length < 8 || submitting
                  ? 0.45
                  : 1,
            },
          ]}
        >
          <Text style={[styles.primaryText, { color: tk.brand.ctaForeground }]}>
            {submitting ? t('forgotPassword.resetting') : t('forgotPassword.resetAction')}
          </Text>
        </Tappable>
      </ScrollView>
    </PageShell>
  )
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  body: { flex: 1 },
  bodyContent: {
    paddingTop: rnSpacingFor.pagePadTop,
    paddingBottom: rnSpacingFor.pageBottom,
    gap: rnSpacing.sm,
  },
  hint: { fontSize: rnType.bodySm.size, lineHeight: rnType.bodySm.lineHeight },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.xs },
  codeInput: { flex: 1 },
  codeButton: {
    borderRadius: rnRadius.md,
    paddingVertical: rnSpacing.sm,
    minWidth: 88,
    alignItems: 'center',
  },
  codeButtonText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
  message: { fontSize: rnType.bodySm.size },
  primary: { alignItems: 'center', borderRadius: rnRadius.md, paddingVertical: rnSpacing.sm },
  primaryText: {
    fontSize: rnType.bodySm.size,
    lineHeight: rnType.bodySm.lineHeight,
    fontWeight: FONT_WEIGHTS.semibold,
  },
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
