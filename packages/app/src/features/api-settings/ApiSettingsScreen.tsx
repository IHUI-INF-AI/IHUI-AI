// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { FONT_WEIGHTS, rnRadius, rnSpacing, rnType, rnControlHeight } from '@ihui/design-tokens'

import { useMemo } from 'react'
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native'
import { getTokens, type AppThemeTokens } from '../../theme/tokens'
import type { ApiSettingsConfig, ApiSettingsScreenProps, ApiSettingsTestState } from '../../types'
import { Eye, EyeOff, Check, X } from 'lucide-react-native'
import { BackChevron } from '../../components/BackChevron'
import { TextField } from '../../components/TextField'
import { ScreenSkeleton } from '../../components/ScreenStates'

/** API 设置共享屏 — props 注入式跨端组件 */
export type { ApiSettingsConfig, ApiSettingsScreenProps, ApiSettingsTestState }

export function ApiSettingsScreen({
  t,
  config,
  showToken,
  saving,
  testing,
  testMsg,
  toast,
  loading,
  defaultBaseUrl,
  defaultTimeout,
  onConfigChange,
  onToggleShowToken,
  onSave,
  onReset,
  onTest,
  onBack,
  colorScheme = 'light',
}: ApiSettingsScreenProps) {
  const tk = getTokens(colorScheme)
  const styles = useMemo(() => createStyles(tk), [tk])

  if (loading) {
    return (
      <View style={styles.container}>
        <ScreenSkeleton variant="list" count={4} colorScheme={colorScheme} />
      </View>
    )
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <BackChevron onPress={onBack} label={t('common.back')} colorScheme={colorScheme} />
        <Text style={styles.title}>{t('apiSettings.title')}</Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('apiSettings.capabilitiesTitle')}</Text>

        <Text style={styles.label}>{t('apiSettings.apiToken')}</Text>
        <View style={styles.inputRow}>
          <TextField
            colorScheme={colorScheme}
            style={[styles.input, styles.inputFlex]}
            value={config.token}
            secureTextEntry={!showToken}
            placeholder={t('apiSettings.tokenPlaceholder')}
            placeholderTextColor={tk.text.secondary}
            autoCapitalize="none"
            autoCorrect={false}
            onChangeText={(v) => onConfigChange({ token: v })}
          />
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.eyeBtn}
            accessibilityLabel={showToken ? t('common.hide') : t('common.show')}
            onPress={onToggleShowToken}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            {showToken ? (
              <EyeOff size={16} color={tk.text.medium} />
            ) : (
              <Eye size={16} color={tk.text.medium} />
            )}
          </TouchableOpacity>
        </View>

        <Text style={styles.label}>{t('apiSettings.baseUrl')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={config.baseUrl}
          placeholder={defaultBaseUrl}
          placeholderTextColor={tk.text.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          onChangeText={(v) => onConfigChange({ baseUrl: v })}
        />

        <Text style={styles.label}>{t('apiSettings.botId')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={config.botId}
          placeholder={t('apiSettings.botIdPlaceholder')}
          placeholderTextColor={tk.text.secondary}
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={(v) => onConfigChange({ botId: v })}
        />

        <Text style={styles.label}>{t('apiSettings.timeout')}</Text>
        <TextField
          colorScheme={colorScheme}
          style={styles.input}
          value={String(config.timeout)}
          placeholder={String(defaultTimeout)}
          placeholderTextColor={tk.text.secondary}
          keyboardType="numeric"
          onChangeText={(v) => onConfigChange({ timeout: Number(v) || 0 })}
        />

        <Text style={styles.hint}>{t('apiSettings.tokenHint')}</Text>
      </View>

      <View style={styles.btnRow}>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.btn, styles.btnPrimary, saving && styles.btnDisabled]}
          onPress={onSave}
          disabled={saving}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        >
          <Text style={styles.btnTextPrimary}>
            {saving ? t('common.loading') : t('apiSettings.save')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          accessibilityRole="button"
          style={[styles.btn, styles.btnGhost]}
          onPress={onReset}
          hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
        >
          <Text style={styles.btnTextGhost}>{t('apiSettings.reset')}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>{t('apiSettings.diagnoseTitle')}</Text>
        <View style={styles.testRow}>
          <Text style={styles.testLabel}>{t('apiSettings.diagnose')}</Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={[styles.testBtn, testing === 'testing' && styles.testBtnRunning]}
            onPress={onTest}
            disabled={testing === 'testing'}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Text style={styles.testBtnText}>
              {testing === 'testing' ? t('common.loading') : t('apiSettings.test')}
            </Text>
          </TouchableOpacity>
        </View>
        {testing === 'success' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Check size={14} color={tk.success.deepText} strokeWidth={2.5} />
            <Text style={styles.statusOk}>{testMsg || t('apiSettings.testSuccess')}</Text>
          </View>
        ) : null}
        {testing === 'failed' ? (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <X size={14} color={tk.danger.deepText} strokeWidth={2.5} />
            <Text style={styles.statusErr}>{testMsg || t('apiSettings.testFailed')}</Text>
          </View>
        ) : null}
      </View>

      {toast ? <Text style={styles.toast}>{toast}</Text> : null}
    </ScrollView>
  )
}

function createStyles(tk: AppThemeTokens) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: tk.surface.bg },
    content: { padding: rnSpacing['md-loose'], paddingBottom: rnSpacing['3xl'] },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: rnSpacing.md,
      marginBottom: rnSpacing.lg,
    },
    title: { fontSize: rnType.heading.size, fontWeight: FONT_WEIGHTS.bold, color: tk.text.primary },
    card: {
      backgroundColor: tk.surface.light,
      borderRadius: rnRadius.lg,
      padding: rnSpacing['md-loose'],
      marginBottom: rnSpacing.md,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    sectionTitle: {
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
      color: tk.text.primary,
      marginBottom: rnSpacing.md,
    },
    label: {
      fontSize: rnType.body.size,
      color: tk.text.secondary,
      marginTop: rnSpacing.sm,
      marginBottom: rnSpacing.sm,
    },
    input: {
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
      fontSize: rnType.body.size,
      color: tk.text.primary,
    },
    inputRow: { flexDirection: 'row', alignItems: 'center', gap: rnSpacing.sm },
    inputFlex: { flex: 1 },
    eyeBtn: {
      paddingHorizontal: rnSpacing.md,
      height: rnControlHeight.touch,
      borderRadius: rnRadius.md,
      borderWidth: 1,
      borderColor: tk.border.light,
      backgroundColor: tk.surface.muted,
      alignItems: 'center',
      justifyContent: 'center',
    },
    eyeText: { fontSize: rnType.title.size },
    hint: { fontSize: rnType.caption.size, color: tk.text.medium, marginTop: rnSpacing.md },
    btnRow: { flexDirection: 'row', gap: rnSpacing.md, marginBottom: rnSpacing.md },
    btn: {
      flex: 1,
      height: rnControlHeight.touch,
      justifyContent: 'center',
      borderRadius: rnRadius.md,
      alignItems: 'center',
    },
    btnPrimary: { backgroundColor: tk.brand.cta },
    btnGhost: {
      backgroundColor: tk.surface.bg,
      borderWidth: 1,
      borderColor: tk.border.light,
    },
    btnDisabled: { opacity: 0.6 },
    btnTextPrimary: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    btnTextGhost: {
      color: tk.text.medium,
      fontSize: rnType.title.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    testRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    testLabel: { fontSize: rnType.body.size, color: tk.text.medium },
    testBtn: {
      paddingHorizontal: rnSpacing['sm-loose'],
      paddingVertical: rnSpacing.sm,
      borderRadius: rnRadius.md,
      backgroundColor: tk.brand.cta,
    },
    testBtnRunning: { opacity: 0.6 },
    testBtnText: {
      color: tk.brand.ctaForeground,
      fontSize: rnType.body.size,
      fontWeight: FONT_WEIGHTS.semibold,
    },
    statusOk: { fontSize: rnType.body.size, color: tk.success.deepText, marginTop: rnSpacing.sm },
    statusErr: { fontSize: rnType.body.size, color: tk.danger.deepText, marginTop: rnSpacing.sm },
    toast: {
      fontSize: rnType.body.size,
      color: tk.success.deepText,
      textAlign: 'center',
      marginTop: rnSpacing.sm,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
