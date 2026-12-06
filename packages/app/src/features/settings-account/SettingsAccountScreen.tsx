// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useMemo } from 'react'
import { ScrollView, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { SettingsAccountScreenProps } from '../../types'

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'
import { BackChevron } from '../../components/BackChevron'
import { GlassHeader } from '../../components/GlassHeader'
import { GlassScreen } from '../../components/GlassScreen'
import { TextField } from '../../components/TextField'
import { ScreenSkeleton } from '../../components/ScreenStates'

/** 账号设置共享屏 — props 注入式跨端组件(wrapper 负责 GET/PUT /account) */
export type { SettingsAccountScreenProps }

export function SettingsAccountScreen({
  t,
  account,
  loading,
  saving,
  error,
  toast,
  onNameChange,
  onEmailChange,
  onPhoneChange,
  onSave,
  onBack,
  colorScheme = 'light',
}: SettingsAccountScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading || !account) {
    return <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
  }

  return (
    <GlassScreen
      header={
        <GlassHeader inset={0}>
          <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
          <Text style={styles.title}>{t('settingsAccount.title')}</Text>
        </GlassHeader>
      }
    >
      <ScrollView style={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>{t('settingsAccount.name')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={account.name}
          onChangeText={onNameChange}
          placeholderTextColor={tk.text.secondary}
        />
        <Text style={styles.label}>{t('settingsAccount.email')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={account.email}
          onChangeText={onEmailChange}
          keyboardType="email-address"
          autoCapitalize="none"
          placeholderTextColor={tk.text.secondary}
        />
        <Text style={styles.label}>{t('settingsAccount.phone')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={account.phone}
          onChangeText={onPhoneChange}
          keyboardType="phone-pad"
          placeholderTextColor={tk.text.secondary}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {toast ? <Text style={styles.toast}>{toast}</Text> : null}
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.saveBtn, saving && styles.btnDisabled]}
          onPress={onSave}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={tk.brandAccent.foreground} />
          ) : (
            <Text style={styles.saveText}>{t('settingsAccount.save')}</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </GlassScreen>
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
      fontWeight: FONT_WEIGHTS.bold,
      color: tk.text.primary,
      marginBottom: rnSpacing.sm,
    },
    label: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.text.secondary },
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
    error: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.danger.deepText },
    toast: { marginTop: rnSpacing.md, fontSize: rnType.body.size, color: tk.success.deepText },
    saveBtn: {
      marginTop: rnSpacing.lg,
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      backgroundColor: tk.brandAccent.DEFAULT,
      alignItems: 'center',
    },
    btnDisabled: { opacity: 0.6 },
    saveText: {
      color: tk.brandAccent.foreground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
